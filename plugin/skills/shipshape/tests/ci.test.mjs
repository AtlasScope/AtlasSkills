import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, readFileSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { run, runJson, ids, get, fixtures, fakeGh, snapshot } from './helpers.mjs';
import { checkWorkflow, analyseRuns } from '../scripts/ci.mjs';
import { plantedRuns, tempDir, FAKE } from './fixture.mjs';

const has = (finding, re) => finding.items.some((i) => re.test(i));
const issueIds = (yaml, root = '/nonexistent') => checkWorkflow('w.yml', yaml, root).issues.map((i) => i.id).sort();

test('planted workflow: every planted setting is reported with its line', () => {
  const { planted } = fixtures();
  const r = runJson('ci.mjs', [planted.dir]);
  assert.deepEqual(ids(r, 'high').sort(), ['privileged-checkout', 'script-injection']);
  assert.ok(has(get(r, 'script-injection'), /ci\.yml:19 .*github\.event\.pull_request\.title/));
  assert.ok(has(get(r, 'unpinned-action'), /ci\.yml:16 some-vendor\/deploy-helper@main/));
  assert.ok(has(get(r, 'missing-local-action'), /\.github\/actions\/notify/));
  assert.equal(get(r, 'failure-ignored').items.length, 2);
  for (const id of ['no-permissions']) assert.ok(ids(r, 'medium').includes(id));
  for (const id of ['no-timeout', 'unpinned-github-action', 'no-dependency-cache', 'no-concurrency', 'double-runs']) assert.ok(ids(r, 'low').includes(id), id);
  assert.ok(r.notChecked.some((n) => /Recent runs.*Needs --online/.test(n)));
  assert.ok(r.notChecked.some((n) => /\.travis\.yml/.test(n)));
});

test('planted runs: failing, flaky and slow are told apart', () => {
  const { planted, runsPlanted } = fixtures();
  const r = runJson('ci.mjs', [planted.dir, '--runs', runsPlanted]);
  assert.ok(has(get(r, 'failing-on-main'), /"Deploy"/));
  assert.ok(has(get(r, 'often-failing'), /"Deploy": 3 of 6/));
  assert.ok(has(get(r, 'flaky'), /"CI" looks flaky: 1 run passed only after a re-run, 1 commit got both/));
  assert.ok(has(get(r, 'slow'), /"End to end" is slow: typical run 24\.5 min/));
  assert.equal(get(r, 'flaky').items.length, 1);
  assert.equal(get(r, 'slow').items.length, 1);
  const stats = Object.fromEntries(r.facts.runs.workflows.map((w) => [w.workflow, w]));
  assert.equal(stats.CI.failed, 1);
  assert.equal(stats.CI.latestOnMain, 'success');
});

test('clean control: workflow and runs raise nothing', () => {
  const { clean, runsClean } = fixtures();
  const r = runJson('ci.mjs', [clean.dir, '--runs', runsClean]);
  assert.deepEqual(r.findings, []);
});

test('a value passed through env is not called an injection; one pasted into run is', () => {
  const safe = 'on: pull_request\njobs:\n  a:\n    runs-on: x\n    timeout-minutes: 5\n    permissions: {}\n    steps:\n      - env:\n          T: ${{ github.event.pull_request.title }}\n        run: echo "$T" && npm test\n';
  assert.ok(!issueIds(safe).includes('script-injection'));
  const unsafe = safe.replace('echo "$T"', 'echo "${{ github.head_ref }}"');
  assert.ok(issueIds(unsafe).includes('script-injection'));
  const trusted = safe.replace('echo "$T"', 'echo "${{ github.event.repository.name }} ${{ github.sha }} ${{ github.event.pull_request.number }}"');
  assert.ok(!issueIds(trusted).includes('script-injection'));
});

test('pinning: a 40-character SHA passes, tags and branches do not, local and docker are skipped', () => {
  const wf = (uses) => `on: workflow_dispatch\npermissions: read-all\njobs:\n  a:\n    runs-on: x\n    timeout-minutes: 5\n    steps:\n      - uses: ${uses}\n`;
  assert.deepEqual(issueIds(wf(`vendor/thing@${'a'.repeat(40)}`)), []);
  assert.deepEqual(issueIds(wf('vendor/thing@v3 # pinned')), ['unpinned-action']);
  assert.deepEqual(issueIds(wf('actions/checkout@v4')), ['unpinned-github-action']);
  assert.deepEqual(issueIds(wf('docker://alpine:3.20')), []);
  assert.deepEqual(issueIds(wf('./local')), ['missing-local-action']);
});

test('permissions and privileged triggers', () => {
  const base = 'on: pull_request_target\njobs:\n  a:\n    runs-on: x\n    timeout-minutes: 5\n    steps:\n      - run: echo hi\n';
  assert.deepEqual(issueIds(base), ['no-permissions', 'pull-request-target']);
  assert.deepEqual(issueIds(base.replace('jobs:', 'permissions: write-all\njobs:')), ['pull-request-target', 'write-all']);
  assert.deepEqual(issueIds(base.replace('    runs-on: x', '    runs-on: x\n    permissions:\n      contents: read')), ['pull-request-target']);
});

test('a secret in a workflow file is reported and masked', () => {
  const yaml = `on: workflow_dispatch\npermissions: read-all\njobs:\n  a:\n    runs-on: x\n    timeout-minutes: 5\n    steps:\n      - run: curl -H "Authorization: token ${FAKE.githubToken}" https://example.com\n`;
  const res = checkWorkflow('w.yml', yaml, '/nonexistent');
  const hit = res.issues.find((i) => i.id === 'workflow-secret');
  assert.ok(hit && hit.where === 'w.yml:8');
  assert.ok(!JSON.stringify(res).includes(FAKE.githubToken));
});

test('a workflow using YAML this reader does not support is listed as unread, not guessed at', () => {
  const dir = tempDir();
  mkdirSync(join(dir, '.github/workflows'), { recursive: true });
  writeFileSync(join(dir, '.github/workflows/anchors.yml'), 'on: push\nx: &a\n  k: v\njobs:\n  a: *a\n');
  writeFileSync(join(dir, '.github/workflows/empty.yml'), 'name: nothing\n');
  const r = runJson('ci.mjs', [dir]);
  assert.equal(r.notChecked.filter((n) => /could not be read by this script's YAML reader/.test(n)).length, 2);
  assert.equal(r.facts.workflows.length, 0);
});

test('no workflows, and workflows that never run tests', () => {
  const dir = tempDir();
  assert.deepEqual(ids(runJson('ci.mjs', [dir])), ['no-workflows']);
  mkdirSync(join(dir, '.github/workflows'), { recursive: true });
  writeFileSync(join(dir, '.github/workflows/lint.yml'), 'on: workflow_dispatch\npermissions: read-all\njobs:\n  a:\n    runs-on: x\n    timeout-minutes: 5\n    steps:\n      - run: echo hello\n');
  assert.deepEqual(ids(runJson('ci.mjs', [dir])), ['no-test-step']);
});

test('analyseRuns: a single failure on a feature branch is not a main-branch failure or flakiness', () => {
  const now = Math.floor(Date.now() / 1000);
  const rows = plantedRuns(now).filter((r) => r.workflowName === 'CI' && r.attempt === 1 && r.conclusion === 'success').slice(0, 8);
  rows.push({ ...rows[1], headSha: 'f'.repeat(40), conclusion: 'failure' });
  const res = analyseRuns(rows, { slowMinutes: 10 });
  assert.deepEqual(res.issues, []);
  assert.equal(res.main, 'main');
  // In-progress and cancelled runs are not counted as passes or failures.
  const more = analyseRuns([...rows, { ...rows[0], status: 'in_progress', conclusion: '' }, { ...rows[0], conclusion: 'cancelled' }], { slowMinutes: 10 });
  assert.equal(more.stats[0].judged, 9);
});

test('--online asks gh per workflow on the default branch, read-only; failure is reported and exit stays 0', () => {
  const { planted } = fixtures();
  const gh = fakeGh({ 'run list': plantedRuns(), 'repo view': { defaultBranchRef: { name: 'main' } } });
  const r = runJson('ci.mjs', [planted.dir, '--online', '--limit', '50'], { env: gh.env });
  assert.ok(ids(r).includes('failing-on-main'));
  const calls = readFileSync(gh.calls, 'utf8').trim().split('\n');
  assert.match(calls[0], /^repo view --json defaultBranchRef/);
  assert.ok(calls.length > 1);
  for (const c of calls.slice(1)) assert.match(c, /^run list --workflow \S+\.ya?ml --branch main --limit \d+ --json attempt,conclusion/);
  for (const c of calls) assert.doesNotMatch(c, /\b(rerun|cancel|delete|edit|workflow run)\b/);
  const bad = fakeGh({ 'run list': 'FAIL', 'repo view': 'FAIL' });
  const r2 = runJson('ci.mjs', [planted.dir, '--online'], { env: bad.env });
  assert.ok(r2.notChecked.some((n) => /Recent runs for .*gh failed \(gh: not logged in\)/.test(n)));
});

// A gh that serves a long history for one workflow, newest first, honouring --limit.
function streakGh(conclusions) {
  const dir = tempDir('shipshape-gh-');
  const rows = conclusions.map((c, i) => ({ attempt: 1, conclusion: c, createdAt: new Date(Date.UTC(2026, 0, 1) - i * 3600000).toISOString(), event: 'push', headBranch: 'trunk', headSha: String(i).padStart(40, '0'), startedAt: new Date(Date.UTC(2026, 0, 1) - i * 3600000).toISOString(), status: 'completed', updatedAt: new Date(Date.UTC(2026, 0, 1) - i * 3600000 + 60000).toISOString(), workflowName: 'Build' }));
  writeFileSync(join(dir, 'rows.json'), JSON.stringify(rows));
  writeFileSync(join(dir, 'gh'), `#!/usr/bin/env node
const a = process.argv.slice(2); const fs = require('fs');
fs.appendFileSync(${JSON.stringify(join(dir, 'calls.log'))}, a.join(' ') + '\\n');
if (a[0] === 'repo') { process.stdout.write(JSON.stringify({ defaultBranchRef: { name: 'trunk' } })); process.exit(0); }
const arg = (k) => a[a.indexOf(k) + 1];
if (arg('--branch') !== 'trunk' || arg('--workflow') !== 'build.yml') { process.stdout.write('[]'); process.exit(0); }
process.stdout.write(JSON.stringify(JSON.parse(fs.readFileSync(${JSON.stringify(join(dir, 'rows.json'))}, 'utf8')).slice(0, Number(arg('--limit')))));
`);
  chmodSync(join(dir, 'gh'), 0o755);
  return { env: { ...process.env, PATH: `${dir}:${process.env.PATH}` }, calls: join(dir, 'calls.log') };
}
function workflowDir() {
  const d = tempDir('shipshape-wf-');
  mkdirSync(join(d, '.github', 'workflows'), { recursive: true });
  writeFileSync(join(d, '.github', 'workflows', 'build.yml'), 'name: Build\non: push\npermissions: read-all\njobs:\n  a:\n    runs-on: x\n    timeout-minutes: 5\n    steps:\n      - run: npm test\n');
  return d;
}

test('--online counts a streak on the default branch past the first page, back to the last pass', () => {
  // 24 failures after 6 earlier passes and 3 older failures; other branches do not enter it.
  const gh = streakGh([...Array(24).fill('failure'), ...Array(6).fill('success'), ...Array(3).fill('failure')]);
  const r = runJson('ci.mjs', [workflowDir(), '--online'], { env: gh.env });
  assert.ok(has(get(r, 'failing-on-main'), /"Build": failing 24 runs in a row on trunk/));
  assert.ok(!has(get(r, 'failing-on-main'), /at least/));
  const calls = readFileSync(gh.calls, 'utf8').trim().split('\n');
  assert.ok(calls.every((c) => c.startsWith('repo view') || /--workflow build\.yml --branch trunk/.test(c)));
});

test('--online says "at least" when the window ends with the streak still going', () => {
  const gh = streakGh(Array(80).fill('failure'));
  const r = runJson('ci.mjs', [workflowDir(), '--online', '--limit', '50'], { env: gh.env });
  assert.ok(has(get(r, 'failing-on-main'), /"Build": failing at least 50 runs in a row on trunk/));
  // A history that really is all failures, shorter than the cap, is exact.
  const short = streakGh(Array(7).fill('failure'));
  const r2 = runJson('ci.mjs', [workflowDir(), '--online'], { env: short.env });
  assert.ok(has(get(r2, 'failing-on-main'), /failing 7 runs in a row on trunk/));
  assert.ok(!has(get(r2, 'failing-on-main'), /at least/));
});

test('offline by default: gh is not called', () => {
  const { planted } = fixtures();
  const gh = fakeGh({});
  runJson('ci.mjs', [planted.dir], { env: gh.env });
  assert.throws(() => readFileSync(gh.calls, 'utf8'), /ENOENT/);
});

test('bad input exits 2', () => {
  const { planted, parent } = fixtures();
  const notList = join(parent, 'not-a-list.json');
  writeFileSync(notList, '{"runs": []}');
  for (const args of [[join(parent, 'missing')], [planted.dir, '--runs', join(parent, 'nope.json')], [planted.dir, '--runs', notList], [planted.dir, '--runs', notList, '--online'], ['a', 'b'], ['--limit']]) {
    const r = run('ci.mjs', args);
    assert.equal(r.code, 2, args.join(' '));
    assert.match(r.err, /Usage: node ci\.mjs/);
  }
});

test('running it changes nothing', () => {
  const { planted, runsPlanted } = fixtures();
  const before = snapshot(planted.dir);
  run('ci.mjs', [planted.dir, '--runs', runsPlanted]);
  assert.equal(snapshot(planted.dir), before);
});
