#!/usr/bin/env node
// Repository health from git and the working tree: branches, worktrees, stashes, what is in history
// that should not be, missing licence and ignore rules, configuration nothing uses.
// Reads only. Nothing is deleted, pruned, pushed or rewritten.
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { UsageError, parseArgs, runCli, finding, plural, bytes, daysAgo, age } from './lib/cli.mjs';
import { git, gitLine, gitLines, gitOk, resolveRepo, defaultBranchInfo, DiffWalker } from './lib/git.mjs';
import { findSecrets, fingerprint } from './lib/secrets.mjs';
import { isSampleFile } from './change.mjs';

const USAGE = `Usage: node repo.mjs [--repo DIR] [--stale-days 30] [--large-mb 5] [--max-commits 2000]
                     [--no-history] [--online] [--json]

  --stale-days N   A branch with no commit for this many days is called stale.
  --large-mb N     Files in history of this size or more are listed.
  --max-commits N  How many of the newest commits the secret scan reads.
  --no-history     Skip the two history scans (secrets, large files). Much faster on big repositories.
  --online         Ask GitHub, through gh, which branches were merged as pull requests. The only network use.
Offline unless --online. Reads only. Exit 0 when it ran, 2 on bad input.`;

const SENSITIVE_NAME = [
  [/(^|\/)\.env(\.(?!example$|sample$|template$|dist$|defaults?$|test$)[^/]+)?$/i, 'environment file'],
  [/(^|\/)id_(rsa|dsa|ecdsa|ed25519)$/, 'SSH private key'],
  [/\.(p12|pfx|keystore|jks)$/i, 'key store'],
  [/\.(pem|key)$/i, 'key or certificate file (possible)'],
  [/(^|\/)(\.netrc|\.htpasswd|\.pgpass)$/, 'password file'],
  [/(^|\/)(credentials|service[-_]?account[^/]*|secrets?)\.(json|ya?ml)$/i, 'credentials file (possible)'],
];
const JUNK = [/(^|\/)\.DS_Store$/, /(^|\/)Thumbs\.db$/, /(^|\/)node_modules\//, /(^|\/)__pycache__\//, /\.pyc$/, /(^|\/)\.idea\//, /\.sw[op]$/, /(^|\/)npm-debug\.log/];
const JS_LOCKS = ['package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lock', 'bun.lockb'];
const OTHER_CI = [['.travis.yml', 'Travis CI'], ['.circleci/config.yml', 'CircleCI'], ['azure-pipelines.yml', 'Azure Pipelines'], ['.gitlab-ci.yml', 'GitLab CI'], ['Jenkinsfile', 'Jenkins'], ['bitbucket-pipelines.yml', 'Bitbucket Pipelines'], ['appveyor.yml', 'AppVeyor'], ['.drone.yml', 'Drone']];
// Root config file -> the package that reads it.
const TOOL_CONFIG = [
  [/^(\.eslintrc(\.[a-z]+)?|eslint\.config\.[cm]?[jt]s)$/, ['eslint']], [/^(\.prettierrc(\.[a-z0-9]+)?|prettier\.config\.[cm]?[jt]s)$/, ['prettier']],
  [/^jest\.config\.[cm]?[jt]s(on)?$/, ['jest']], [/^vitest\.config\.[cm]?[jt]s$/, ['vitest']], [/^(\.babelrc(\.[a-z]+)?|babel\.config\.[cm]?js(on)?)$/, ['@babel/core']],
  [/^webpack\.config\.[cm]?[jt]s$/, ['webpack']], [/^rollup\.config\.[cm]?[jt]s$/, ['rollup']], [/^tailwind\.config\.[cm]?[jt]s$/, ['tailwindcss']],
  [/^playwright\.config\.[cm]?[jt]s$/, ['@playwright/test', 'playwright']], [/^cypress\.config\.[cm]?[jt]s$/, ['cypress']], [/^tsconfig\.json$/, ['typescript']],
  [/^\.mocharc(\.[a-z]+)?$/, ['mocha']], [/^(\.stylelintrc(\.[a-z]+)?|stylelint\.config\.[cm]?js)$/, ['stylelint']], [/^(\.lintstagedrc(\.[a-z]+)?|lint-staged\.config\.[cm]?js)$/, ['lint-staged']],
  [/^turbo\.json$/, ['turbo']], [/^nx\.json$/, ['nx']], [/^biome\.jsonc?$/, ['@biomejs/biome']], [/^\.swcrc$/, ['@swc/core']], [/^(\.huskyrc(\.[a-z]+)?)$/, ['husky']],
];

const RUNNERS = new Set(['node', 'bash', 'sh', 'zsh', 'python', 'python3', 'tsx', 'ts-node', 'bun']);
const real = (p) => { try { return realpathSync(p); } catch { return p; } };
const ENV_READERS = ['dotenv', 'next', 'vite', 'nuxt', 'astro', '@remix-run/dev', '@nestjs/config', 'react-scripts', 'expo', '@sveltejs/kit'];
const readJson = (path) => { try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return null; } };

function parseWorktrees(text) {
  const out = [];
  for (const block of text.split('\0\0')) {
    const w = {};
    for (const line of block.split('\0').filter(Boolean)) {
      const sp = line.indexOf(' ');
      const key = sp === -1 ? line : line.slice(0, sp);
      w[key] = sp === -1 ? true : line.slice(sp + 1);
    }
    if (w.worktree) out.push(w);
  }
  return out;
}

async function scanHistory(repo, maxCommits, headFiles) {
  const found = new Map();
  let commit = null; let commits = 0;
  const walker = new DiffWalker({
    onAdded(line, lineNo, path) {
      if (/(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$/.test(path) || /\.min\.(js|css)$|\.map$/.test(path)) return;
      for (const hit of findSecrets(line)) {
        const key = `${hit.rule}:${fingerprint(hit.value)}`;
        const prev = found.get(key);
        // Log runs newest first, so the last sighting is the oldest commit that added it. A sighting in a test
        // never replaces one in the source.
        if (prev && isSampleFile(path) && !isSampleFile(prev.path)) prev.times++;
        else found.set(key, { ...hit, path, commit: commit.id, date: commit.date, times: (prev?.times || 0) + 1 });
      }
    },
  });
  await gitLines(repo, ['log', '--all', '-p', '-U0', '--no-color', '--no-ext-diff', '--no-textconv', `--max-count=${maxCommits}`, '--format=%x01%h%x02%cs'], (line) => {
    if (line[0] === '\x01') { const [id, date] = line.slice(1).split('\x02'); commit = { id, date }; commits++; walker.left = 0; walker.right = 0; return; }
    if (commit) walker.feed(line);
  });
  const results = [];
  for (const s of found.values()) {
    let inHead = false;
    if (headFiles.has(s.path)) {
      const blob = git(repo, ['cat-file', '-p', `HEAD:${s.path}`], { allowFail: true });
      inHead = blob !== null && blob.includes(s.value);
    }
    results.push({ rule: s.rule, name: s.name, certain: s.certain, shown: s.shown, path: s.path, commit: s.commit, date: s.date, inHead });
  }
  return { results, commits };
}

function largeBlobs(repo, minBytes, headBlobs) {
  const objects = git(repo, ['rev-list', '--objects', '--all']);
  const sized = git(repo, ['cat-file', '--batch-check=%(objecttype) %(objectsize) %(objectname) %(rest)'], { input: objects });
  const seen = new Map();
  for (const line of sized.split('\n')) {
    if (!line.startsWith('blob ')) continue;
    const [, size, id, ...rest] = line.split(' ');
    if (Number(size) >= minBytes && !seen.has(id)) seen.set(id, { size: Number(size), path: rest.join(' '), inHead: headBlobs.has(id) });
  }
  return [...seen.values()].sort((a, b) => b.size - a.size);
}

async function main(argv) {
  const opt = parseArgs(argv, { repo: 'string', 'stale-days': 'number', 'large-mb': 'number', 'max-commits': 'number', 'no-history': 'boolean', online: 'boolean', json: 'boolean' });
  if (opt._.length) throw new UsageError(`Unexpected argument "${opt._[0]}". Use --repo DIR.`);
  const repo = resolveRepo(opt.repo || process.cwd());
  const staleDays = opt['stale-days'] ?? 30;
  const largeMb = opt['large-mb'] ?? 5;
  const maxCommits = Math.max(1, Math.floor(opt['max-commits'] ?? 2000));
  const now = Date.now();
  const findings = [];
  const notChecked = [];
  const add = (...a) => finding(findings, ...a);

  if (!gitOk(repo, ['rev-parse', '-q', '--verify', 'HEAD^{commit}'])) throw new UsageError('This repository has no commits yet, so there is nothing to report on.');
  const { ref: base, note: baseNote } = defaultBranchInfo(repo);
  const baseName = base ? base.replace(/^origin\//, '') : null;
  const current = gitLine(repo, ['symbolic-ref', '-q', '--short', 'HEAD']);
  const commonDir = resolve(repo, gitLine(repo, ['rev-parse', '--git-common-dir']));
  let fetchDays = null;
  try { fetchDays = Math.floor((now - statSync(join(commonDir, 'FETCH_HEAD')).mtimeMs) / 86400000); } catch { fetchDays = null; }
  const hasRemote = gitLine(repo, ['remote', 'get-url', 'origin']) !== null;
  const originUrl = gitLine(repo, ['remote', 'get-url', 'origin']) || '';

  // Branches.
  const worktrees = parseWorktrees(git(repo, ['worktree', 'list', '--porcelain', '-z']));
  const checkedOut = new Map(worktrees.filter((w) => w.branch).map((w) => [w.branch.replace('refs/heads/', ''), w.worktree]));
  const branches = git(repo, ['for-each-ref', 'refs/heads', '--format=%(refname:short)%00%(objectname)%00%(committerdate:unix)%00%(upstream:short)%00%(upstream:track)'])
    .split('\n').filter(Boolean).map((l) => { const [name, tip, date, upstream, track] = l.split('\0'); return { name, tip, days: daysAgo(Number(date), now), upstream, track }; });
  let mergedPrs = null;
  if (opt.online) {
    const r = spawnSync('gh', ['pr', 'list', '--state', 'merged', '--limit', '300', '--json', 'number,headRefName,headRefOid'], { cwd: repo, encoding: 'utf8' });
    if (r.error || r.status !== 0) notChecked.push(`Pull request state on GitHub: gh ${r.error ? 'is not installed' : `failed (${(r.stderr || '').trim().split('\n')[0]})`}.`);
    else { try { mergedPrs = JSON.parse(r.stdout); } catch { notChecked.push('Pull request state on GitHub: gh returned something unreadable.'); } }
  }
  const groups = { merged: [], equivalent: [], mergedPr: [], gone: [], stale: [], localOnly: [], unpushed: [] };
  if (base) {
    for (const b of branches) {
      if (b.name === baseName || b.name === base) continue;
      const inUse = checkedOut.has(b.name) ? `, checked out in ${checkedOut.get(b.name)}` : '';
      const label = `${b.name} (last commit ${age(b.days)}${inUse})`;
      const [behind, ahead] = (gitLine(repo, ['rev-list', '--left-right', '--count', `${base}...${b.tip}`]) || '0\t0').split(/\s+/).map(Number);
      b.ahead = ahead; b.behind = behind;
      if (ahead === 0) { if (!checkedOut.has(b.name)) groups.merged.push(label); continue; }
      const cherry = (git(repo, ['cherry', base, b.tip], { allowFail: true }) || '').split('\n').filter(Boolean);
      // git cherry compares ordinary commits only. A merge commit on the branch can carry changes of its own
      // (a conflict resolution, a file added during the merge), so a branch with one is never called equivalent.
      const ownMerges = gitLine(repo, ['rev-list', '--merges', '--count', `${base}..${b.tip}`]) || '0';
      if (cherry.length && cherry.every((l) => l.startsWith('-')) && Number(ownMerges) === 0) { groups.equivalent.push(label); continue; }
      const pr = mergedPrs && mergedPrs.find((p) => p.headRefOid === b.tip);
      if (pr) { groups.mergedPr.push(`${label}, merged as pull request #${pr.number}`); continue; }
      const prByName = mergedPrs && mergedPrs.find((p) => p.headRefName === b.name);
      const note = prByName ? `; pull request #${prByName.number} merged from a branch of this name, and this copy has different commits` : '';
      if (b.track === '[gone]') groups.gone.push(`${label}, ${plural(ahead, 'commit')} not on ${base}${note}`);
      else if (!b.upstream) groups.localOnly.push(`${label}, ${plural(ahead, 'commit')} not on ${base}${note}`);
      else if (/ahead/.test(b.track)) groups.unpushed.push(`${label}, ${b.track.replace(/[[\]]/g, '')} of ${b.upstream}`);
      if (b.days >= staleDays && b.track !== '[gone]') groups.stale.push(`${label}, ${plural(ahead, 'commit')} not on ${base}${note}`);
    }
    if (groups.merged.length) add('low', 'branches-merged', `${plural(groups.merged.length, 'local branch', 'local branches')} with nothing ${base} lacks`, 'Every commit on these is already on the default branch. Deleting them loses nothing.', groups.merged);
    if (groups.equivalent.length) add('low', 'branches-equivalent', `${plural(groups.equivalent.length, 'local branch', 'local branches')} whose every commit has a matching change on ${base}`, 'Rebased or cherry-picked across. git compares the changes, not the commit ids.', groups.equivalent);
    if (groups.mergedPr.length) add('low', 'branches-merged-pr', `${plural(groups.mergedPr.length, 'local branch', 'local branches')} merged through a pull request at exactly this commit`, null, groups.mergedPr);
    if (groups.gone.length) add('medium', 'branches-gone', `${plural(groups.gone.length, 'branch', 'branches')} whose remote copy was deleted, with commits not on ${base}`, 'A deleted remote branch does not prove the work was merged; a squash merge and an abandoned branch look the same from here. Check the pull request before deleting.', groups.gone);
    if (groups.localOnly.length) add('medium', 'branches-local-only', `${plural(groups.localOnly.length, 'branch', 'branches')} that exist only on this machine, with commits not on ${base}`, 'No remote copy. If this disk is lost, so is the work.', groups.localOnly);
    if (groups.unpushed.length) add('low', 'branches-unpushed', `${plural(groups.unpushed.length, 'branch', 'branches')} with commits not yet pushed`, null, groups.unpushed);
    if (groups.stale.length) add('medium', 'branches-stale', `${plural(groups.stale.length, 'unmerged branch', 'unmerged branches')} with no commit for ${staleDays} days or more`, 'Decide: finish, or record why it stopped and remove it.', groups.stale);
    const remoteMerged = git(repo, ['for-each-ref', 'refs/remotes', `--merged=${base}`, '--format=%(refname:short)%00%(committerdate:unix)%00%(symref)']).split('\n').filter(Boolean)
      .map((l) => l.split('\0')).filter(([name, , sym]) => !sym && name !== base && !name.endsWith('/HEAD')).map(([name, date]) => `${name} (last commit ${age(daysAgo(Number(date), now))})`);
    if (remoteMerged.length) add('low', 'remote-branches-merged', `${plural(remoteMerged.length, 'remote branch', 'remote branches')} already contained in ${base}`, `As of the last fetch${fetchDays === null ? '' : `, ${age(fetchDays)}`}. Deleting them on the remote is the owner's call.`, remoteMerged);
  } else {
    notChecked.push('Which branches are merged: no default branch could be found (no origin/HEAD, main or master).');
  }

  // Worktrees and stashes.
  // Every worktree except the one this was run from. The first listed is the main checkout, which cannot be removed.
  const here = real(repo);
  const mainTree = worktrees[0];
  const extra = worktrees.filter((w) => real(w.worktree) !== here);
  const prunable = extra.filter((w) => w.prunable || !existsSync(w.worktree));
  const dirtyTrees = []; const cleanDone = []; const detached = [];
  for (const w of extra) {
    if (prunable.includes(w)) continue;
    const status = git(w.worktree, ['status', '--porcelain=v1', '-z', '--untracked-files=all'], { allowFail: true });
    if (status === null) { notChecked.push(`Worktree ${w.worktree}: git could not read it.`); continue; }
    const n = status.split('\0').filter(Boolean).length;
    const name = w.branch ? w.branch.replace('refs/heads/', '') : null;
    const b = branches.find((x) => x.name === name);
    if (n > 0) dirtyTrees.push(`${w.worktree} (${name || 'detached'}): ${plural(n, 'uncommitted or untracked file')}`);
    else if (w !== mainTree && b && b.ahead === 0) cleanDone.push(`${w.worktree} (${name})`);
    else if (w !== mainTree && !name) detached.push(`${w.worktree} at ${String(w.HEAD).slice(0, 9)}${w.locked ? ', locked' : ''}`);
  }
  if (prunable.length) add('medium', 'worktrees-missing', `${plural(prunable.length, 'worktree record')} pointing at a folder that is gone`, 'git still reserves the branch for it. `git worktree prune` clears such records; this script does not run it.', prunable.map((w) => `${w.worktree}${w.branch ? ` (${w.branch.replace('refs/heads/', '')})` : ''}`));
  if (dirtyTrees.length) add('medium', 'worktrees-dirty', `${plural(dirtyTrees.length, 'other worktree')} with work that is not committed`, 'Removing one of these would lose that work. git refuses unless forced; do not force.', dirtyTrees);
  if (cleanDone.length) add('low', 'worktrees-finished', `${plural(cleanDone.length, 'clean worktree')} on a branch with nothing ${base} lacks`, 'Nothing would be lost by removing these.', cleanDone);
  if (detached.length) add('info', 'worktrees-detached', `${plural(detached.length, 'clean worktree')} not on any branch`, null, detached);
  const stashes = git(repo, ['stash', 'list', '--format=%ct%x00%gs']).split('\n').filter(Boolean);
  if (stashes.length) {
    const oldest = Math.max(...stashes.map((s) => daysAgo(Number(s.split('\0')[0]), now)));
    add(oldest >= staleDays ? 'medium' : 'low', 'stashes', `${plural(stashes.length, 'stash', 'stashes')}, the oldest from ${age(oldest)}`, 'Stashed work is on no branch and is easy to forget. Stashes are shared by every worktree of this repository.', stashes.map((s) => s.split('\0')[1]));
  }
  const status = git(repo, ['status', '--porcelain=v1', '-z', '--untracked-files=all']).split('\0').filter(Boolean);
  if (status.length) add('info', 'working-tree', `This checkout has ${plural(status.length, 'uncommitted or untracked file')}`, null, status.slice(0, 40).map((l) => `${l.slice(0, 2).trim()} ${l.slice(3)}`));

  // What is tracked, and what the ignore rules say.
  const tracked = git(repo, ['ls-files', '-z']).split('\0').filter(Boolean);
  const trackedSet = new Set(tracked);
  const root = (name) => trackedSet.has(name) || existsSync(join(repo, name));
  const sensitiveNow = [];
  for (const p of tracked) for (const [re, what] of SENSITIVE_NAME) if (re.test(p)) { sensitiveNow.push(`${p} (${what})`); break; }
  if (sensitiveNow.length) add('high', 'sensitive-files-tracked', `${plural(sensitiveNow.length, 'tracked file')} that usually hold${sensitiveNow.length === 1 ? 's' : ''} secrets`, 'Judged by name only. If any holds a real secret, rotate it first; removing the file later does not take it out of history.', sensitiveNow);
  const ignoredButTracked = git(repo, ['ls-files', '-c', '-i', '--exclude-standard', '-z']).split('\0').filter(Boolean);
  if (ignoredButTracked.length) add('medium', 'tracked-but-ignored', `${plural(ignoredButTracked.length, 'tracked file')} match${ignoredButTracked.length === 1 ? 'es' : ''} an ignore rule`, 'An ignore rule does nothing for a file git already tracks, so changes to these keep being committed.', ignoredButTracked);
  const junk = tracked.filter((p) => JUNK.some((re) => re.test(p)) && !ignoredButTracked.includes(p));
  if (junk.length) add('low', 'junk-tracked', `${plural(junk.length, 'tracked file')} that ${junk.length === 1 ? 'is' : 'are'} machine or editor leftovers`, null, junk);

  const pkgPaths = tracked.filter((p) => /(^|\/)package\.json$/.test(p) && !/(^|\/)node_modules\//.test(p));
  const pkgs = pkgPaths.map((p) => ({ path: p, dir: dirname(join(repo, p)), json: readJson(join(repo, p)) })).filter((p) => p.json);
  const allDeps = new Set(pkgs.flatMap((p) => ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'].flatMap((k) => Object.keys(p.json[k] || {}))));
  const rootNames = readdirSync(repo);
  if (!root('.gitignore')) add('medium', 'no-gitignore', 'No .gitignore at the top level', 'Build output, dependencies and local secrets can be committed by accident.');
  const wanted = [];
  const envHere = existsSync(join(repo, '.env')) && !trackedSet.has('.env');
  const usesEnv = envHere || tracked.some((p) => /(^|\/)\.env\.[^/]+$/.test(p)) || ENV_READERS.some((d) => allDeps.has(d));
  if (usesEnv) wanted.push('.env');
  // Beside each package.json, where an install would put it: a web app in a subfolder has its own ignore file.
  for (const p of pkgPaths) wanted.push(`${p.slice(0, -'package.json'.length)}node_modules/x`);
  if (tracked.some((p) => p.endsWith('.py'))) wanted.push('__pycache__/x.pyc');
  if (trackedSet.has('Cargo.toml')) wanted.push('target/x');
  const unignored = wanted.filter((p) => !gitOk(repo, ['check-ignore', '-q', '--no-index', p])).map((p) => p.replace(/\/x[^/]*$/, '/'));
  if (unignored.length) add(envHere && unignored.includes('.env') ? 'high' : 'medium', 'ignore-rules-missing', `Not ignored: ${unignored.join(', ')}`,
    envHere && unignored.includes('.env') ? 'A .env file is sitting in this folder and one `git add .` would commit it.' : 'Checked by asking git whether a file at each path would be ignored.');
  const licence = rootNames.find((n) => /^(licen[cs]e|copying|unlicense)(\.|-|$)/i.test(n));
  if (!licence) {
    let visibility = null;
    if (opt.online) {
      const r = spawnSync('gh', ['repo', 'view', '--json', 'visibility'], { cwd: repo, encoding: 'utf8' });
      try { visibility = r.status === 0 ? JSON.parse(r.stdout).visibility : null; } catch { visibility = null; }
    }
    if (visibility === 'PRIVATE') add('info', 'no-licence', 'No licence file at the top level; GitHub reports the repository as private', 'Add one before making it public or sharing the code.');
    else add('medium', 'no-licence', 'No licence file at the top level', `Matters if the repository is public or shared: with no licence, nobody else has permission to copy or reuse the code. ${visibility ? `GitHub reports the repository as ${visibility.toLowerCase()}.` : 'Whether it is public was not checked (--online asks GitHub).'}`);
  }
  if (!rootNames.some((n) => /^readme(\.|$)/i.test(n))) add('low', 'no-readme', 'No README at the top level');

  // Configuration nothing appears to use.
  const dead = [];
  for (const dir of new Set(pkgPaths.map((p) => dirname(p)))) {
    const locks = JS_LOCKS.filter((l) => trackedSet.has(dir === '.' ? l : `${dir}/${l}`));
    if (locks.length > 1) dead.push(`${dir === '.' ? 'top level' : dir}: ${locks.join(' and ')} are both tracked; only one package manager's file is used on install`);
  }
  for (const p of pkgs) {
    for (const [name, cmd] of Object.entries(p.json.scripts || {})) {
      if (typeof cmd !== 'string') continue;
      for (const segment of cmd.split(/&&|\|\||;/)) {
        const tokens = segment.trim().split(/\s+/).filter((t) => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(t));
        if (!tokens.length) continue;
        let target = null;
        if (RUNNERS.has(tokens[0])) target = tokens.slice(1).find((t) => !t.startsWith('-'));
        else if (/^\.{1,2}\//.test(tokens[0])) target = tokens[0];
        if (!target || !/^[\w@./-]+\.(?:[cm]?[jt]s|sh|py)$/.test(target)) continue;
        if (!existsSync(join(p.dir, target))) dead.push(`${p.path} script "${name}" runs ${target}, which does not exist`);
      }
    }
  }
  if (trackedSet.has('package.json')) {
    for (const name of tracked.filter((p) => !p.includes('/'))) {
      const hit = TOOL_CONFIG.find(([re]) => re.test(name));
      if (hit && !hit[1].some((d) => allDeps.has(d))) dead.push(`${name} configures ${hit[1][0]}, which no package.json in the repository lists (possible: it may be installed globally)`);
    }
  }
  const ciFound = OTHER_CI.filter(([p]) => trackedSet.has(p));
  const hasActions = tracked.some((p) => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(p));
  for (const [p, service] of ciFound) {
    if (hasActions || (/github\.com/.test(originUrl) && service !== 'Jenkins')) dead.push(`${p} configures ${service}${hasActions ? ' alongside GitHub Actions workflows' : ''} (possible: it only matters if that service is still connected)`);
  }
  if (trackedSet.has('.gitmodules')) {
    for (const m of readFileSync(join(repo, '.gitmodules'), 'utf8').matchAll(/^\s*path\s*=\s*(.+)$/gm)) if (!existsSync(join(repo, m[1].trim()))) dead.push(`.gitmodules lists ${m[1].trim()}, which is not in the working tree`);
  }
  if (dead.length) add('medium', 'dead-configuration', `${plural(dead.length, 'piece')} of configuration that nothing appears to use`, 'Each is a guess from what is on disk. Confirm before removing.', dead);

  // History.
  if (opt['no-history']) notChecked.push('Secrets and large files in history: skipped with --no-history.');
  else {
    const headTree = git(repo, ['ls-tree', '-r', '-z', 'HEAD']).split('\0').filter(Boolean).map((l) => { const [meta, path] = l.split('\t'); return { id: meta.split(' ')[2], path }; });
    const { results, commits } = await scanHistory(repo, maxCommits, new Set(headTree.map((e) => e.path)));
    const total = Number(gitLine(repo, ['rev-list', '--count', '--all']) || 0);
    if (results.length) {
      for (const r of results) r.inTest = isSampleFile(r.path);
      const outside = results.filter((r) => !r.inTest);
      const certain = outside.filter((r) => r.certain);
      const where = outside.length === 0 ? ' All are in test or fixture files, where made-up examples are common; confirm each is fake.' : '';
      add(certain.length ? 'high' : 'medium', 'secrets-in-history', `${plural(results.length, 'credential-shaped value')} committed at some point${outside.length < results.length ? ` (${results.length - outside.length} in test or fixture files)` : ''}`,
        `Anyone with a copy of the repository can read these, including ones since deleted. Revoke or rotate each real one first. Rewriting history is a separate, disruptive step and does not make an exposed secret safe.${where}`,
        [...outside, ...results.filter((r) => r.inTest)].map((r) => `${r.name}${r.certain ? '' : ' (possible)'} ${r.shown} in ${r.path}${r.inTest ? ' (test or fixture file)' : ''}, added in ${r.commit} on ${r.date}; ${r.inHead ? 'still in the current files' : 'no longer in the current files, still in history'}`));
    }
    if (total > commits) notChecked.push(`Secrets in commits older than the newest ${commits.toLocaleString('en-US')} of ${total.toLocaleString('en-US')}. Raise --max-commits to read further back.`);
    const everAdded = new Set(git(repo, ['log', '--all', '--diff-filter=A', '--name-only', '--format=', `--max-count=${maxCommits}`]).split('\n').filter(Boolean));
    const gone = [];
    for (const p of everAdded) if (!trackedSet.has(p)) for (const [re, what] of SENSITIVE_NAME) if (re.test(p)) { gone.push(`${p} (${what})`); break; }
    if (gone.length) add('medium', 'sensitive-files-in-history', `${plural(gone.length, 'file')} that usually hold${gone.length === 1 ? 's' : ''} secrets ${gone.length === 1 ? 'was' : 'were'} committed and later removed`, 'Still readable in history. Judged by name only.', gone);
    const big = largeBlobs(repo, largeMb * 1048576, new Set(headTree.map((e) => e.id)));
    if (big.length) {
      add(big.some((b) => b.size >= 50 * 1048576) ? 'high' : 'medium', 'large-files', `${plural(big.length, 'file')} of ${largeMb} MiB or more in history, ${bytes(big.reduce((s, b) => s + b.size, 0))} in total`,
        'Every clone downloads these, deleted or not. GitHub warns on files above 50 MiB and blocks files above 100 MiB.', big.map((b) => `${b.path} ${bytes(b.size)}; ${b.inHead ? 'still in the current files' : 'deleted, still in history'}`));
    }
  }
  notChecked.push('Whether a credential-shaped value is real or still valid. The scan knows common key formats and names; a secret in another shape is not found.');
  if (!hasRemote) notChecked.push('Anything about a remote: this repository has no origin.');
  else if (!opt.online) notChecked.push(`The remote as it is now. Remote branches are as of the last fetch${fetchDays === null ? ' (never fetched here)' : `, ${age(fetchDays)}`}. Squash-merged branches cannot be proved merged offline; --online asks GitHub.`);
  notChecked.push('Repository settings on the host: branch protection, visibility, who has access.', 'CI and dependencies: run ci.mjs and deps.mjs.');

  const counted = git(repo, ['count-objects', '-v']);
  const packKb = Number((/^size-pack: (\d+)/m.exec(counted) || [])[1] || 0) + Number((/^size: (\d+)/m.exec(counted) || [])[1] || 0);
  const tag = base ? gitLine(repo, ['describe', '--tags', '--abbrev=0', base]) : null;
  const sinceTag = tag ? Number(gitLine(repo, ['rev-list', '--count', `${tag}..${base}`]) || 0) : null;
  const summary = [
    `Default branch: ${base || 'not found'}${baseNote ? ` (${baseNote})` : ''}. On: ${current || 'no branch (detached)'}. ${plural(branches.length, 'local branch', 'local branches')}, ${plural(worktrees.length, 'worktree')}, ${plural(stashes.length, 'stash', 'stashes')}.`,
    `${plural(tracked.length, 'tracked file')}. History on disk: ${bytes(packKb * 1024)}.${tag ? ` Latest tag on ${base}: ${tag}, ${plural(sinceTag, 'commit')} since.` : ''}`,
    hasRemote ? `Last fetch: ${fetchDays === null ? 'none recorded' : age(fetchDays)}.` : 'No remote named origin.',
  ];
  return { tool: 'Repository health', target: repo, summary, findings, facts: { defaultBranch: base, defaultBranchNote: baseNote, currentBranch: current, branches, worktrees: worktrees.length, stashes: stashes.length, trackedFiles: tracked.length, historyBytes: packKb * 1024, lastFetchDays: fetchDays, latestTag: tag, commitsSinceTag: sinceTag, online: Boolean(opt.online) }, notChecked };
}

if (process.argv[1]?.endsWith('repo.mjs')) runCli(main, USAGE);
