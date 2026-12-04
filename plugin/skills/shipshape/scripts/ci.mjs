#!/usr/bin/env node
// CI report. Offline: reads GitHub Actions workflow files for settings that are unsafe, wasteful
// or dead. With --runs or --online: reads recent runs for what is failing, slow or flaky.
// Reads only. It never re-runs, cancels or edits anything.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { UsageError, parseArgs, runCli, finding, plural } from './lib/cli.mjs';
import { parseYaml, linesOf, YamlUnsupported } from './lib/yaml.mjs';
import { findSecrets } from './lib/secrets.mjs';

const USAGE = `Usage: node ci.mjs [DIR] [--runs FILE.json] [--online] [--limit 200] [--branch NAME]
                   [--slow-minutes 10] [--json]

  DIR              Project folder. Default: the current folder.
  --runs FILE      Read runs from a saved export of
                   gh run list --json attempt,conclusion,createdAt,event,headBranch,headSha,startedAt,status,updatedAt,workflowName
  --online         Fetch runs now with gh (the only network use): for each workflow file, runs on the
                   default branch, widening the window until a pass is found or --limit runs are read.
  --branch NAME    The branch whose latest result matters most. Default: main, or master if runs name it.
  --slow-minutes N A workflow whose typical run takes longer than this is called slow.
Offline unless --online. Exit 0 when it ran, 2 on bad input.`;

const RUN_FIELDS = 'attempt,conclusion,createdAt,event,headBranch,headSha,startedAt,status,updatedAt,workflowName';
// GitHub's script-injection guidance: these endings of github.event values can be set by an outsider.
const UNTRUSTED = /\$\{\{[^}]*\bgithub\.(?:head_ref\b|event\.(?!repository\.|sender\.|organization\.|installation\.|inputs\.)[\w.[\]'"*-]*?\b(?:body|default_branch|email|head_ref|label|message|name|page_name|ref|title)\b)[^}]*\}\}/g;
const OTHER_CI = [['.travis.yml', 'Travis CI'], ['.circleci/config.yml', 'CircleCI'], ['azure-pipelines.yml', 'Azure Pipelines'], ['.gitlab-ci.yml', 'GitLab CI'], ['Jenkinsfile', 'Jenkins'], ['bitbucket-pipelines.yml', 'Bitbucket Pipelines']];
const TEST_COMMAND = /\b(?:test|tests|pytest|vitest|jest|mocha|rspec|phpunit|tox|playwright|cypress|ctest|check)\b/;
const INSTALL = { node: /\b(?:npm (?:ci|install|i)\b|pnpm (?:install|i)\b|yarn(?: install)?\s*(?:--|$|\n)|bun install)/, python: /\b(?:pip3? install|poetry install|uv (?:sync|pip install))\b/ };

const asList = (v) => (v === null || v === undefined ? [] : Array.isArray(v) ? v : [v]);
const isMap = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function triggers(on) {
  if (typeof on === 'string') return { [on]: null };
  if (Array.isArray(on)) return Object.fromEntries(on.map((e) => [String(e), null]));
  return isMap(on) ? on : {};
}

export function checkWorkflow(file, text, root) {
  const out = [];
  const add = (level, id, title, line) => out.push({ level, id, title, where: line ? `${file}:${line}` : file });
  let doc;
  try { doc = parseYaml(text); } catch (err) {
    if (err instanceof YamlUnsupported) return { unreadable: err.message, issues: out };
    throw err;
  }
  if (!isMap(doc) || !isMap(doc.jobs)) return { unreadable: 'It has no jobs section.', issues: out };
  const on = triggers(doc.on);
  const jobs = Object.entries(doc.jobs).filter(([, j]) => isMap(j));

  text.split(/\r?\n/).forEach((line, i) => { for (const hit of findSecrets(line)) if (hit.certain) add('high', 'workflow-secret', `${hit.name} written into the workflow file: ${hit.shown}`, i + 1); });

  const privileged = ['pull_request_target', 'workflow_run'].filter((t) => t in on);
  for (const [jobId, job] of jobs) {
    const jobLines = linesOf(doc.jobs);
    const steps = asList(job.steps).filter(isMap);
    const jl = jobLines[jobId];
    if (job['continue-on-error'] === true) add('medium', 'failure-ignored', `Job "${jobId}" sets continue-on-error, so the run passes when this job fails`, linesOf(job)['continue-on-error']);
    if (steps.length && job['timeout-minutes'] === undefined) add('low', 'no-timeout', `Job "${jobId}" has no timeout-minutes; a stuck job runs until GitHub's 360-minute default`, jl);
    let cached = { node: false, python: false };
    for (const step of steps) {
      const sl = linesOf(step);
      const uses = typeof step.uses === 'string' ? step.uses : null;
      const run = typeof step.run === 'string' ? step.run : '';
      const withMap = isMap(step.with) ? step.with : {};
      if (step['continue-on-error'] === true) add('medium', 'failure-ignored', `A step in "${jobId}" sets continue-on-error, so the job passes when the step fails`, sl['continue-on-error']);
      if (uses) {
        if (uses.startsWith('./')) {
          const dir = join(root, uses);
          if (!existsSync(dir) || !['action.yml', 'action.yaml', 'Dockerfile'].some((f) => existsSync(join(dir, f)))) add('medium', 'missing-local-action', `Job "${jobId}" uses ${uses}, which has no action file in this repository`, sl.uses);
        } else if (!uses.startsWith('docker://')) {
          const at = uses.lastIndexOf('@');
          const ref = at === -1 ? '' : uses.slice(at + 1);
          const owner = uses.split('/')[0].toLowerCase();
          if (!/^[0-9a-f]{40}$/.test(ref)) {
            const first = owner === 'actions' || owner === 'github';
            add(first ? 'low' : 'medium', first ? 'unpinned-github-action' : 'unpinned-action', `${uses} is pinned to ${ref ? `"${ref}", a name that can be moved` : 'nothing'}, not a full commit SHA`, sl.uses);
          }
        }
        const name = uses.toLowerCase();
        if (/^actions\/cache(\/restore)?@/.test(name)) cached = { node: true, python: true };
        if (/^actions\/setup-node@/.test(name) && withMap.cache) cached.node = true;
        if (/^(actions\/setup-python|astral-sh\/setup-uv)@/.test(name) && (withMap.cache || withMap['enable-cache'])) cached.python = true;
        if (/^actions\/checkout@/.test(name) && privileged.length && /github\.event\.pull_request\.head\.|github\.head_ref|github\.event\.workflow_run\.head_/.test(String(withMap.ref || ''))) {
          add('high', 'privileged-checkout', `Job "${jobId}" runs on ${privileged.join(' and ')} and checks out the pull request's own code`, sl.uses);
        }
        if (/^actions\/github-script@/.test(name) && typeof withMap.script === 'string') for (const m of withMap.script.matchAll(UNTRUSTED)) add('high', 'script-injection', `Job "${jobId}" pastes ${m[0].replace(/\s+/g, ' ')} into a script`, sl.with);
      }
      for (const m of run.matchAll(UNTRUSTED)) add('high', 'script-injection', `Job "${jobId}" pastes ${m[0].replace(/\s+/g, ' ')} into a shell command`, sl.run);
      if (/\b(?:test|lint|check|build|tsc|pytest|jest|vitest|audit)\b[^\n|&;]*\|\|\s*(?:true|:|exit 0)\b/.test(run)) add('medium', 'failure-ignored', `A command in "${jobId}" ends in "|| true", so its failure is thrown away`, sl.run);
      for (const kind of ['node', 'python']) if (INSTALL[kind].test(run) && !cached[kind]) { add('low', 'no-dependency-cache', `Job "${jobId}" installs ${kind === 'node' ? 'JavaScript' : 'Python'} packages with no cache step before it (possible: a cache may be set up another way)`, sl.run); cached[kind] = true; }
      const wd = step['working-directory'];
      if (typeof wd === 'string' && !wd.includes('${{') && !existsSync(resolve(root, wd))) add('medium', 'missing-directory', `A step in "${jobId}" runs in ${wd}, which does not exist`, sl['working-directory']);
    }
  }
  const stepJobs = jobs.filter(([, j]) => asList(j.steps).length);
  if (doc.permissions === undefined && stepJobs.some(([, j]) => j.permissions === undefined)) add('medium', 'no-permissions', 'No permissions block, so the workflow token gets the repository default (which can be read and write)', linesOf(doc).jobs);
  for (const [scope, p, line] of [['workflow', doc.permissions, linesOf(doc).permissions], ...jobs.map(([id, j]) => [`job "${id}"`, j.permissions, linesOf(j).permissions])]) {
    if (p === 'write-all') add('medium', 'write-all', `The ${scope} gives its token write access to everything`, line);
  }
  if (privileged.includes('pull_request_target') && !out.some((o) => o.id === 'privileged-checkout')) add('low', 'pull-request-target', 'Runs on pull_request_target, which has write access and secrets even for pull requests from forks; keep it away from the pull request\'s code', linesOf(doc).on);
  if (('pull_request' in on || 'push' in on) && doc.concurrency === undefined && !jobs.some(([, j]) => j.concurrency !== undefined)) add('low', 'no-concurrency', 'No concurrency group: when new commits arrive, runs for the older ones keep going', linesOf(doc).on);
  const push = on.push;
  if ('pull_request' in on && 'push' in on && !(isMap(push) && ['branches', 'branches-ignore', 'tags', 'tags-ignore', 'paths', 'paths-ignore'].some((k) => k in push))) add('low', 'double-runs', 'Runs on every push and on pull requests, so each commit to a pull request branch in this repository runs twice', linesOf(doc).on);
  const runsTests = stepJobs.some(([, j]) => asList(j.steps).filter(isMap).some((s) => typeof s.run === 'string' && TEST_COMMAND.test(s.run)));
  return { issues: out, name: typeof doc.name === 'string' ? doc.name : file, triggers: Object.keys(on), jobs: jobs.length, runsTests };
}

const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
const quantile = (a, q) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)] : null; };
const mins = (ms) => (ms === null ? 'n/a' : `${(ms / 60000).toFixed(1)} min`);
const FAILED = new Set(['failure', 'timed_out', 'startup_failure']);

// `open`: names of workflows whose list may continue past what was read. Left out, every list is
// treated as possibly cut short (a saved export cannot say).
export function analyseRuns(runs, { branch, slowMinutes, open }) {
  const issues = []; const stats = [];
  const main = branch || (runs.some((r) => r.headBranch === 'main') ? 'main' : runs.some((r) => r.headBranch === 'master') ? 'master' : 'main');
  const byWorkflow = new Map();
  for (const r of runs) { const k = r.workflowName || '(unnamed)'; if (!byWorkflow.has(k)) byWorkflow.set(k, []); byWorkflow.get(k).push(r); }
  for (const [name, list] of byWorkflow) {
    const done = list.filter((r) => r.status === 'completed').sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const judged = done.filter((r) => r.conclusion === 'success' || FAILED.has(r.conclusion));
    const failed = judged.filter((r) => FAILED.has(r.conclusion));
    const durations = done.filter((r) => r.conclusion === 'success' && (r.attempt || 1) === 1 && r.updatedAt && (r.startedAt || r.createdAt)).map((r) => new Date(r.updatedAt) - new Date(r.startedAt || r.createdAt)).filter((d) => d >= 0);
    const med = median(durations); const p90 = quantile(durations, 0.9);
    const latestMain = done.find((r) => r.headBranch === main && (r.conclusion === 'success' || FAILED.has(r.conclusion)));
    let streak = 0; let streakEnded = false;
    for (const r of done.filter((x) => x.headBranch === main && (x.conclusion === 'success' || FAILED.has(x.conclusion)))) { if (FAILED.has(r.conclusion)) streak++; else { streakEnded = true; break; } }
    const streakAtLeast = streak > 0 && !streakEnded && (!open || open.has(name));
    const rerunPassed = done.filter((r) => (r.attempt || 1) > 1 && r.conclusion === 'success');
    const bySha = new Map();
    for (const r of judged) { if (!r.headSha) continue; const e = bySha.get(r.headSha) || { pass: 0, fail: 0 }; if (FAILED.has(r.conclusion)) e.fail++; else e.pass++; bySha.set(r.headSha, e); }
    const mixed = [...bySha.entries()].filter(([, e]) => e.pass && e.fail).map(([s]) => s.slice(0, 9));
    stats.push({ workflow: name, runs: list.length, completed: done.length, failed: failed.length, judged: judged.length, medianMs: med, p90Ms: p90, latestOnMain: latestMain ? latestMain.conclusion : null, failingStreak: streak, failingStreakAtLeast: streakAtLeast, passedOnlyAfterRerun: rerunPassed.length, mixedResultCommits: mixed.length });
    if (latestMain && FAILED.has(latestMain.conclusion)) issues.push({ level: 'high', id: 'failing-on-main', title: streak > 1 || streakAtLeast ? `"${name}": failing ${streakAtLeast ? 'at least ' : ''}${streak} runs in a row on ${main} (latest ${latestMain.conclusion}, ${String(latestMain.createdAt).slice(0, 10)})` : `"${name}": the latest finished run on ${main} failed (${latestMain.conclusion}, ${String(latestMain.createdAt).slice(0, 10)})`, where: name });
    if (judged.length >= 5 && failed.length / judged.length >= 0.2 && !(latestMain && FAILED.has(latestMain.conclusion) && failed.length === 1)) issues.push({ level: 'medium', id: 'often-failing', title: `"${name}": ${failed.length} of ${judged.length} finished runs failed`, where: name });
    if (rerunPassed.length || mixed.length) issues.push({ level: 'medium', id: 'flaky', title: `"${name}" looks flaky: ${plural(rerunPassed.length, 'run')} passed only after a re-run, ${plural(mixed.length, 'commit')} got both a pass and a failure`, where: name });
    if (med !== null && durations.length >= 3 && med > slowMinutes * 60000) issues.push({ level: 'medium', id: 'slow', title: `"${name}" is slow: typical run ${mins(med)}, slowest tenth ${mins(p90)} and up, over ${durations.length} first-try passes`, where: name });
  }
  return { issues, stats, main };
}

async function main(argv) {
  const opt = parseArgs(argv, { runs: 'string', online: 'boolean', limit: 'number', branch: 'string', 'slow-minutes': 'number', json: 'boolean' });
  if (opt._.length > 1) throw new UsageError('Give one project folder.');
  if (opt.runs && opt.online) throw new UsageError('Use --runs or --online, not both.');
  const root = resolve(opt._[0] || process.cwd());
  if (!existsSync(root)) throw new UsageError(`${root} does not exist.`);
  const findings = []; const notChecked = [];
  const add = (...a) => finding(findings, ...a);

  const dir = join(root, '.github', 'workflows');
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => /\.ya?ml$/.test(f)).sort() : [];
  const grouped = new Map(); const workflows = [];
  for (const f of files) {
    const rel = `.github/workflows/${f}`;
    const res = checkWorkflow(rel, readFileSync(join(dir, f), 'utf8'), root);
    if (res.unreadable) { notChecked.push(`${rel}: could not be read by this script's YAML reader (${res.unreadable}). Its settings were not checked.`); }
    else workflows.push({ file: rel, name: res.name, triggers: res.triggers, jobs: res.jobs, runsTests: res.runsTests });
    for (const i of res.issues) { const k = `${i.level}|${i.id}`; if (!grouped.has(k)) grouped.set(k, []); grouped.get(k).push(`${i.where} ${i.title}`); }
  }
  const TITLES = {
    'workflow-secret': ['A credential is written into a workflow file', 'Workflow files are readable by everyone who can read the repository. Rotate it and move it to the CI secret store.'],
    'privileged-checkout': ['A privileged workflow runs code from the pull request', 'These triggers carry write access and secrets. Checking out and running a stranger\'s branch hands both over.'],
    'script-injection': ['Text an outsider controls is pasted into a script', 'A pull request title or branch name can carry shell commands. Pass the value through an environment variable instead of ${{ }} inside the script.'],
    'failure-ignored': ['Failures that are recorded as passes', 'A green tick here does not mean the step succeeded.'],
    'unpinned-action': ['Third-party actions pinned to a tag or branch', 'Whoever controls that repository can change what the name points to. A full commit SHA cannot be moved.'],
    'no-permissions': ['No token permissions set', 'The token may be able to write to the repository. The default is a repository setting this script cannot see; a permissions block makes it explicit.'],
    'write-all': ['Token given write access to everything', null],
    'missing-local-action': ['A workflow points at a local action that is not there', 'The job fails when it reaches that step, or the workflow is dead.'],
    'missing-directory': ['A step runs in a folder that does not exist', null],
    'unpinned-github-action': ['GitHub\'s own actions pinned to a tag', 'Lower risk than third-party actions; same mechanism.'],
    'no-timeout': ['Jobs with no time limit', null],
    'no-concurrency': ['Superseded runs are not cancelled', 'Costs minutes and delays the run that matters.'],
    'double-runs': ['The same commit is run twice', null],
    'no-dependency-cache': ['Dependencies downloaded from scratch on every run', null],
    'pull-request-target': ['Uses pull_request_target', null],
  };
  for (const [k, items] of grouped) { const [level, id] = k.split('|'); const [title, detail] = TITLES[id] || [id, null]; add(level, id, `${title}: ${items.length}`, detail, items); }
  if (files.length === 0) add('medium', 'no-workflows', 'No GitHub Actions workflows found', 'Nothing here checks a change automatically before it merges, unless another CI service does.');
  else if (workflows.length && !workflows.some((w) => w.runsTests)) add('medium', 'no-test-step', 'No workflow has a step that looks like it runs tests', 'Judged from command text (test, pytest, vitest and similar). Possible: tests may run inside a script with another name.');
  for (const [p, service] of OTHER_CI) if (existsSync(join(root, p))) notChecked.push(`${p} (${service}) is present. This script reads GitHub Actions only.`);

  let runsInfo = null;
  let runs = null; let openNames = null; let runsBranch = null;
  if (opt.runs) {
    let parsed;
    try { parsed = JSON.parse(readFileSync(opt.runs, 'utf8')); } catch (err) { throw new UsageError(`Cannot read runs from ${opt.runs}: ${err.code || 'not valid JSON'}.`); }
    if (!Array.isArray(parsed)) throw new UsageError(`${opt.runs} must be a JSON list, as written by gh run list --json.`);
    runs = parsed;
  } else if (opt.online) {
    const cap = Math.max(1, Math.floor(opt.limit ?? 200));
    const gh = (args) => spawnSync('gh', args, { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    const fail = (r) => (r.error ? 'gh is not installed or not on the PATH.' : `gh failed (${(r.stderr || '').trim().split('\n')[0] || `exit ${r.status}`}).`);
    if (files.length === 0) {
      const r = gh(['run', 'list', '--limit', String(Math.min(cap, 100)), '--json', RUN_FIELDS]);
      if (r.error || r.status !== 0) notChecked.push(`Recent runs: ${fail(r)}`);
      else { try { runs = JSON.parse(r.stdout); } catch { notChecked.push('Recent runs: gh returned something unreadable.'); } }
    } else {
      // Per workflow, on the default branch only, widening the window until a pass is found or the cap is reached.
      let branch = opt.branch;
      if (!branch) {
        const v = gh(['repo', 'view', '--json', 'defaultBranchRef']);
        try { branch = JSON.parse(v.stdout).defaultBranchRef.name; } catch { branch = null; }
        if (!branch) { branch = 'main'; notChecked.push('Recent runs: the default branch could not be read from GitHub, so "main" was assumed. Pass --branch to correct it.'); }
      }
      runs = []; openNames = new Set();
      for (const f of files) {
        let limit = Math.min(30, cap); let list = null;
        for (;;) {
          const r = gh(['run', 'list', '--workflow', f, '--branch', branch, '--limit', String(limit), '--json', RUN_FIELDS]);
          if (r.error || r.status !== 0) { notChecked.push(`Recent runs for ${f}: ${fail(r)}`); list = null; break; }
          try { list = JSON.parse(r.stdout); } catch { notChecked.push(`Recent runs for ${f}: gh returned something unreadable.`); list = null; break; }
          const seenPass = list.some((x) => x.status === 'completed' && x.conclusion === 'success');
          if (seenPass || list.length < limit || limit >= cap) { if (!seenPass && list.length >= limit) for (const x of list) openNames.add(x.workflowName || '(unnamed)'); break; }
          limit = Math.min(limit < 100 ? 100 : cap, cap);
        }
        if (list) runs.push(...list);
        if (list === null && /not installed/.test(notChecked[notChecked.length - 1] || '')) break;
      }
      runsBranch = branch;
    }
  } else notChecked.push('Recent runs: what is failing, slow or flaky. Needs --online (asks GitHub through gh) or --runs with a saved export.');

  if (runs) {
    const slowMinutes = opt['slow-minutes'] ?? 10;
    runsInfo = analyseRuns(runs, { branch: opt.branch || runsBranch, slowMinutes, open: openNames || undefined });
    const byId = new Map();
    for (const i of runsInfo.issues) { const k = `${i.level}|${i.id}`; if (!byId.has(k)) byId.set(k, []); byId.get(k).push(i.title); }
    const RUN_TITLES = { 'failing-on-main': ['Failing on the main branch now', 'Runs in a row counts finished runs on that branch back to the last pass. "At least" means the list read ended before one was found.'], 'often-failing': ['Fails often', 'One in five finished runs or more, over at least five runs.'], flaky: ['Flaky', 'Same code, different result. People learn to press re-run, and real failures get re-run too.'], slow: [`Slower than ${slowMinutes} minutes`, 'Wall-clock time from start to last update, which includes waiting for a machine.'] };
    for (const [k, items] of byId) { const [level, id] = k.split('|'); add(level, id, `${RUN_TITLES[id][0]}: ${items.length}`, RUN_TITLES[id][1], items); }
    if (runs.length === 0) notChecked.push('Recent runs: the list was empty.');
    const named = new Set(runs.map((r) => r.workflowName));
    const silent = workflows.filter((w) => !named.has(w.name));
    if (runs.length && silent.length) add('info', 'no-recent-runs', `${plural(silent.length, 'workflow')} with no run among the ${runs.length} read`, 'Disabled, rarely triggered, or dead. Reading more runs (--limit) can tell which.', silent.map((w) => `${w.file} (${w.name})`));
    notChecked.push('Which test inside a failing or flaky run is at fault. That needs the run logs.');
  }
  notChecked.push('Repository settings: required checks, default token permissions, who may approve workflow runs.', 'Reusable workflows and composite actions this repository calls from elsewhere.');

  const summary = [`${plural(files.length, 'workflow file')} in .github/workflows${workflows.length ? `: ${workflows.map((w) => w.name).join(', ')}` : ''}.`];
  if (runsInfo) {
    summary.push(`${plural(runs.length, 'run')} read${opt.online ? ` from GitHub${runsBranch ? `, ${runsBranch} branch only` : ''}` : ` from ${opt.runs}`}. Main branch taken as ${runsInfo.main}.`);
    for (const s of runsInfo.stats) summary.push(`  ${s.workflow}: ${s.completed} finished, ${s.failed} failed; typical ${mins(s.medianMs)}; latest on ${runsInfo.main}: ${s.latestOnMain || 'none in this list'}.`);
  }
  return { tool: 'CI report', target: root, summary, findings, facts: { workflows, runs: runsInfo ? { count: runs.length, mainBranch: runsInfo.main, workflows: runsInfo.stats } : null }, notChecked };
}

if (process.argv[1]?.endsWith('ci.mjs')) runCli(main, USAGE);
