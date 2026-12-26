import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { run, runJson, ids, get, fixtures, snapshot, fakeGh } from './helpers.mjs';
import { FAKE, makeRepo, tempDir } from './fixture.mjs';

const has = (finding, re) => finding.items.some((i) => re.test(i));

test('planted repository: branches are sorted by what can be proved', () => {
  const { planted } = fixtures();
  const r = runJson('repo.mjs', ['--repo', planted.dir]);
  assert.ok(has(get(r, 'branches-merged'), /^feature\/merged /));
  assert.ok(has(get(r, 'branches-equivalent'), /^feature\/rebased /));
  assert.ok(has(get(r, 'branches-gone'), /^feature\/gone .*1 commit not on origin\/main/));
  assert.ok(has(get(r, 'branches-stale'), /^feature\/stale /));
  assert.ok(has(get(r, 'branches-local-only'), /^spike\/local-only /));
  // A branch whose upstream is gone is never listed as safe to delete.
  for (const id of ['branches-merged', 'branches-equivalent']) assert.ok(!has(get(r, id), /feature\/gone/));
  assert.equal(get(r, 'branches-gone').level, 'medium');
});

test('planted repository: worktrees, stash and working tree', () => {
  const { planted } = fixtures();
  const r = runJson('repo.mjs', ['--repo', planted.dir]);
  assert.ok(has(get(r, 'worktrees-missing'), /planted-wt-lost \(wt\/lost\)/));
  assert.ok(has(get(r, 'worktrees-dirty'), /planted-wt-dirty \(wt\/dirty\): 1 uncommitted/));
  assert.equal(get(r, 'stashes').items.length, 1);
  assert.ok(has(get(r, 'working-tree'), /notes-to-self\.txt/));
});

test('planted repository: secrets and large files in history, with nothing leaked', () => {
  const { planted } = fixtures();
  const text = run('repo.mjs', ['--repo', planted.dir]);
  const json = run('repo.mjs', ['--repo', planted.dir, '--json']);
  const r = JSON.parse(json.out);
  const s = get(r, 'secrets-in-history');
  assert.equal(s.level, 'high');
  assert.ok(has(s, /GitHub token ghp_\[redacted, 40 characters\] in config\/keys\.js.*no longer in the current files/));
  assert.ok(has(s, /AWS access key ID AKIA\[redacted.*config\/keys\.js/));
  assert.ok(has(s, /password inside a URL \[redacted, 18 characters\]/));
  assert.ok(has(s, /Stripe live key .*still in the current files/));
  assert.ok(has(s, /SESSION_SECRET.*\(possible\).*\.env/));
  assert.equal(s.items.length, 5);
  for (const out of [text.out, json.out]) for (const secret of Object.values(FAKE)) assert.ok(!out.includes(secret), 'a planted secret appeared in the output');
  assert.ok(has(get(r, 'sensitive-files-tracked'), /^\.env /));
  assert.ok(has(get(r, 'large-files'), /^recording\.bin 6\.0 MiB; deleted, still in history/));
});

test('planted repository: hygiene and dead configuration', () => {
  const { planted } = fixtures();
  const r = runJson('repo.mjs', ['--repo', planted.dir]);
  assert.ok(ids(r, 'medium').includes('no-licence'));
  assert.deepEqual(get(r, 'tracked-but-ignored').items.sort(), ['debug.log', 'dist/bundle.min.js']);
  assert.match(get(r, 'ignore-rules-missing').title, /node_modules\//);
  assert.deepEqual(get(r, 'junk-tracked').items, ['.DS_Store']);
  const dead = get(r, 'dead-configuration');
  assert.equal(dead.items.length, 4);
  assert.ok(has(dead, /package-lock\.json and yarn\.lock/));
  assert.ok(has(dead, /script "seed" runs scripts\/seed\.js/));
  assert.ok(!has(dead, /scripts\/build\.js/));
  assert.ok(has(dead, /\.eslintrc\.json configures eslint/));
  assert.ok(has(dead, /\.travis\.yml configures Travis CI/));
});

test('options: thresholds and --no-history', () => {
  const { planted } = fixtures();
  const quick = runJson('repo.mjs', ['--repo', planted.dir, '--no-history']);
  assert.ok(!ids(quick).includes('secrets-in-history') && !ids(quick).includes('large-files'));
  assert.ok(quick.notChecked.some((n) => /skipped with --no-history/.test(n)));
  const strict = runJson('repo.mjs', ['--repo', planted.dir, '--large-mb', '50', '--stale-days', '1000', '--max-commits', '3']);
  assert.ok(!ids(strict).includes('large-files'));
  assert.ok(!ids(strict).includes('branches-stale'));
  assert.ok(strict.notChecked.some((n) => /older than the newest 3 of/.test(n)));
});

test('--online uses gh to prove a squash merge, and only an exact commit match counts', () => {
  const { planted } = fixtures();
  const tips = Object.fromEntries(runJson('repo.mjs', ['--repo', planted.dir, '--no-history']).facts.branches.map((b) => [b.name, b.tip]));
  const gh = fakeGh({ 'pr list': [{ number: 41, headRefName: 'feature/gone', headRefOid: tips['feature/gone'] }, { number: 42, headRefName: 'feature/stale', headRefOid: '0'.repeat(40) }], 'repo view': { visibility: 'PRIVATE' } });
  const r = runJson('repo.mjs', ['--repo', planted.dir, '--no-history', '--online'], { env: gh.env });
  assert.ok(has(get(r, 'branches-merged-pr'), /^feature\/gone .*merged as pull request #41/));
  assert.ok(!ids(r).includes('branches-gone'));
  assert.ok(has(get(r, 'branches-stale'), /feature\/stale.*pull request #42 merged from a branch of this name, and this copy has different commits/));
  assert.equal(get(r, 'no-licence').level, 'info');
  const calls = readFileSync(gh.calls, 'utf8');
  assert.match(calls, /^pr list --state merged/m);
  assert.ok(!/delete|merge |close|edit/.test(calls));
});

test('--online with gh failing reports what it could not check and still exits 0', () => {
  const { planted } = fixtures();
  const gh = fakeGh({ 'pr list': 'FAIL', 'repo view': 'FAIL' });
  const r = runJson('repo.mjs', ['--repo', planted.dir, '--no-history', '--online'], { env: gh.env });
  assert.ok(r.notChecked.some((n) => /Pull request state on GitHub: gh failed/.test(n)));
  assert.ok(ids(r).includes('branches-gone'));
});

test('without --online, gh is never called', () => {
  const { planted } = fixtures();
  const gh = fakeGh({});
  runJson('repo.mjs', ['--repo', planted.dir, '--no-history'], { env: gh.env });
  assert.throws(() => readFileSync(gh.calls, 'utf8'), /ENOENT/);
});

test('clean control: no findings above low', () => {
  const { clean } = fixtures();
  const r = runJson('repo.mjs', ['--repo', clean.dir]);
  assert.deepEqual(ids(r, 'high'), []);
  assert.deepEqual(ids(r, 'medium'), []);
});

test('a secret-shaped remote URL is redacted wherever it would print', () => {
  const dir = tempDir();
  const r = makeRepo(`${dir}/r`);
  r.write('a.txt', 'a\n');
  r.commit('first', 3);
  r.run(['remote', 'add', 'origin', `https://deploy:${FAKE.dbPassword}@example.com/x.git`]);
  r.write(`notes ${FAKE.githubToken}.txt`, 'x\n');
  const out = run('repo.mjs', ['--repo', r.dir]);
  assert.equal(out.code, 0);
  assert.ok(!out.out.includes(FAKE.dbPassword) && !out.out.includes(FAKE.githubToken));
  assert.match(out.out, /notes ghp_\[redacted, 40 characters\]\.txt/);
});

test('secret-shaped values only in test files are reported one level lower and labelled', () => {
  const r = makeRepo(`${tempDir()}/r`);
  r.write('tests/scanner.test.js', `const sample = "${FAKE.githubToken}";\n`);
  r.write('LICENSE', 'MIT\n');
  r.commit('add scanner test', 2);
  const report = runJson('repo.mjs', ['--repo', r.dir]);
  const s = get(report, 'secrets-in-history');
  assert.equal(s.level, 'medium');
  assert.match(s.items[0], /tests\/scanner\.test\.js \(test or fixture file\)/);
  assert.match(s.detail, /All are in test or fixture files/);
  r.write('src/config.js', `export const k = "${FAKE.awsKeyId}";\n`);
  r.commit('add config', 1);
  assert.equal(get(runJson('repo.mjs', ['--repo', r.dir]), 'secrets-in-history').level, 'high');
});

test('a key that is in a test and in the source is reported in the source', () => {
  const r = makeRepo(`${tempDir()}/r`);
  r.write('LICENSE', 'MIT\n');
  r.write('src/client.js', `export const key = "${FAKE.githubToken}";\n`);
  r.write('tests/client.test.js', `const key = "${FAKE.githubToken}";\n`);
  r.commit('add client', 2);
  const s = get(runJson('repo.mjs', ['--repo', r.dir]), 'secrets-in-history');
  assert.equal(s.level, 'high');
  assert.match(s.items[0], / in src\/client\.js, /);
});

test('bad input exits 2', () => {
  const { parent } = fixtures();
  const empty = makeRepo(`${tempDir()}/empty`);
  for (const args of [['--repo', parent], ['--repo', empty.dir], ['--stale-days', 'x'], ['extra']]) {
    const r = run('repo.mjs', args);
    assert.equal(r.code, 2, args.join(' '));
    assert.match(r.err, /Usage: node repo\.mjs/);
  }
});

test('running it changes nothing: files, refs, index, stash and worktree records', () => {
  const { planted, parent } = fixtures();
  const before = snapshot(parent);
  run('repo.mjs', ['--repo', planted.dir]);
  assert.equal(snapshot(parent), before);
});

test('a branch whose merge commit carries its own change is not called equivalent', () => {
  const repo = makeRepo(tempDir());
  repo.write('a.txt', 'one\n');
  repo.commit('Start');
  repo.run(['checkout', '-q', '-b', 'feature/merge-only']);
  repo.write('b.txt', 'feature\n');
  const pick = repo.commit('Add b');
  repo.run(['checkout', '-q', 'main']);
  repo.run(['cherry-pick', pick]);
  repo.write('c.txt', 'main\n');
  repo.commit('Add c');
  repo.run(['checkout', '-q', 'feature/merge-only']);
  repo.run(['merge', '-q', '--no-ff', '--no-commit', 'main']);
  repo.write('only-in-merge.txt', 'unique\n');
  repo.commit('Merge main, with an extra file');
  repo.run(['checkout', '-q', 'main']);
  const r = runJson('repo.mjs', ['--repo', repo.dir, '--no-history']);
  const eq = get(r, 'branches-equivalent');
  assert.ok(!eq || !eq.items.some((i) => /feature\/merge-only/.test(i)));
});

test('node_modules is checked beside each package.json, not at a top level that has none', () => {
  // A Python project with its web app in a subfolder: web/.gitignore covers web/node_modules and there is no root package.json.
  const nested = makeRepo(`${tempDir()}/nested`);
  nested.write('.gitignore', '__pycache__/\n');
  nested.write('app.py', 'print(1)\n');
  nested.write('web/package.json', '{"name":"web","private":true}\n');
  nested.write('web/.gitignore', 'node_modules/\n');
  nested.commit('start');
  assert.equal(get(runJson('repo.mjs', ['--repo', nested.dir, '--no-history']), 'ignore-rules-missing'), undefined);
  // The same layout with nothing ignoring it names the folder that is exposed.
  nested.write('web/.gitignore', 'dist/\n');
  nested.commit('drop the rule');
  assert.match(get(runJson('repo.mjs', ['--repo', nested.dir, '--no-history']), 'ignore-rules-missing').title, /Not ignored: web\/node_modules\/$/);
});

test('default branch: origin/HEAD is used when it resolves; fallbacks are named', async () => {
  const { defaultBranchInfo } = await import('../scripts/lib/git.mjs');
  const parent = tempDir('shipshape-db-');
  const mk = (name) => { const r = makeRepo(`${parent}/${name}`); r.write('a.txt', 'a\n'); r.commit('first'); return r; };

  // No remote at all: local main, then whatever is checked out.
  const solo = mk('solo');
  assert.deepEqual(defaultBranchInfo(solo.dir).ref, 'main');
  assert.match(defaultBranchInfo(solo.dir).note, /origin\/HEAD is not set.*local main was used/);
  solo.run(['branch', '-m', 'main', 'trunk']);
  assert.deepEqual(defaultBranchInfo(solo.dir), { ref: 'trunk', note: 'origin/HEAD is not set and there is no main or master, so the current branch trunk was used as the default branch' });

  // A hosted remote whose origin/HEAD points at a branch that was renamed away.
  const hosted = mk('hosted');
  hosted.run(['remote', 'add', 'origin', 'https://example.com/acme/thing.git']);
  hosted.run(['update-ref', 'refs/remotes/origin/main', 'HEAD']);
  hosted.run(['symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/old-name']);
  const stale = defaultBranchInfo(hosted.dir);
  assert.equal(stale.ref, 'origin/main');
  assert.match(stale.note, /origin\/HEAD names origin\/old-name, which does not exist, so origin\/main was used/);
  hosted.run(['symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main']);
  assert.deepEqual(defaultBranchInfo(hosted.dir), { ref: 'origin/main', note: null });

  // A clone of a local folder: origin/HEAD is whatever that folder had checked out.
  const source = mk('source');
  source.run(['branch', 'feature/x']);
  source.run(['checkout', '-q', 'feature/x']);
  source.run(['clone', '-q', source.dir, `${parent}/copy`], { cwd: parent });
  const copy = `${parent}/copy`;
  assert.equal(gitHead(copy), 'origin/feature/x');
  const local = defaultBranchInfo(copy);
  assert.equal(local.ref, 'origin/main');
  assert.match(local.note, /origin is a local folder.*origin\/main was used/);

  // It is said in the report, and a change summary names it too.
  const out = JSON.parse(run('repo.mjs', ['--repo', copy, '--json']).out);
  assert.match(out.summary[0], /Default branch: origin\/main \(origin is a local folder/);
  assert.equal(out.facts.defaultBranch, 'origin/main');
});

function gitHead(dir) {
  return spawnSync('git', ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD'], { cwd: dir, encoding: 'utf8' }).stdout.trim();
}
