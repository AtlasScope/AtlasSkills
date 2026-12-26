import test from 'node:test';
import assert from 'node:assert/strict';
import { run, runJson, ids, get, fixtures, snapshot } from './helpers.mjs';
import { classify } from '../scripts/change.mjs';
import { FAKE, makeRepo, tempDir } from './fixture.mjs';

test('classify sorts paths into risk areas', () => {
  assert.deepEqual(classify('db/migrations/0002_add.sql').areas, ['migrations']);
  assert.ok(classify('src/auth/session.ts').areas.includes('auth'));
  assert.ok(classify('app/useAuthGuard.tsx').areas.includes('auth'));
  assert.ok(classify('lib/StripeWebhook.ts').areas.includes('payments'));
  assert.ok(classify('.github/workflows/ci.yml').areas.includes('config'));
  assert.deepEqual(classify('package-lock.json').areas.sort(), ['dependencies', 'generated']);
  assert.ok(classify('dist/app.min.js').isGenerated);
  assert.ok(classify('src/price.test.ts').isTest);
  assert.equal(classify('src/price.test.ts').isCode, false);
  assert.deepEqual(classify('src/widgets/list.ts').areas, ['code']);
  // Design tokens and syntax helpers are not sign-in or payments code.
  assert.deepEqual(classify('src/styles/tokens.css').areas, ['other']);
  assert.deepEqual(classify('src/syntax.ts').areas, ['code']);
});

test('planted change: every planted problem is reported', () => {
  const { planted } = fixtures();
  const r = runJson('change.mjs', ['--repo', planted.dir]);
  for (const id of ['secret-added', 'conflict-markers', 'focused-test', 'migration-edited', 'destructive-schema']) assert.ok(ids(r, 'high').includes(id), `missing high finding ${id}`);
  for (const id of ['area-migrations', 'area-auth', 'area-payments', 'new-settings', 'tests-reduced', 'debugger', 'manifest-without-lockfile', 'uncommitted']) assert.ok(ids(r, 'medium').includes(id), `missing medium finding ${id}`);
  for (const id of ['base-moved', 'unfinished-commits', 'area-dependencies']) assert.ok(ids(r, 'low').includes(id), `missing low finding ${id}`);
  assert.deepEqual(get(r, 'new-settings').items.map((i) => i.split(' ')[0]).sort(), ['DISCOUNT_PERCENT', 'DISCOUNT_SECRET']);
  assert.match(get(r, 'destructive-schema').items[0], /0002_discounts\.sql:1/);
  assert.match(get(r, 'migration-edited').items[0], /0001_create_bookings\.sql/);
  assert.equal(r.facts.behindBase, 1);
  assert.equal(r.facts.commits.length, 2);
  // The minified bundle is counted as generated and kept out of the size.
  assert.equal(r.facts.totals.files, 9);
  assert.equal(r.facts.totals.filesOutsideGenerated, 8);
  assert.ok(get(r, 'generated').items[0].startsWith('dist/bundle.min.js'));
  assert.ok(!ids(r).includes('no-test-change'));
});

test('planted change: the secret never appears in text or JSON output', () => {
  const { planted } = fixtures();
  const text = run('change.mjs', ['--repo', planted.dir]);
  const json = run('change.mjs', ['--repo', planted.dir, '--json']);
  for (const out of [text.out, json.out]) {
    assert.ok(!out.includes(FAKE.stripeKey));
    assert.ok(!out.includes(FAKE.stripeKey.slice(8)));
    assert.match(out, /sk_live_\[redacted, 32 characters\]/);
  }
});

test('source changed with no test change is reported, and only then', () => {
  const { planted } = fixtures();
  const r = runJson('change.mjs', ['--repo', planted.dir, '--head', 'change/no-tests']);
  assert.ok(ids(r, 'medium').includes('no-test-change'));
  assert.deepEqual(get(r, 'no-test-change').items, ['src/rooms.js']);
  assert.equal(r.facts.behindBase, 0);
});

test('--base and --large-lines change the comparison and the size call', () => {
  const { planted } = fixtures();
  const r = runJson('change.mjs', ['--repo', planted.dir, '--base', 'v1.4.0', '--large-lines', '5']);
  assert.equal(r.facts.base, 'v1.4.0');
  assert.ok(ids(r, 'medium').includes('large-change'));
  assert.ok(!ids(runJson('change.mjs', ['--repo', planted.dir])).includes('large-change'));
});

test('--worktree includes uncommitted edits and says what it still leaves out', () => {
  const { planted } = fixtures();
  const r = runJson('change.mjs', ['--repo', planted.dir, '--worktree']);
  assert.equal(r.facts.head, 'working tree');
  assert.ok(ids(r).includes('untracked'));
  assert.ok(!ids(r).includes('uncommitted'));
});

test('strings that only look like trouble are left alone, and test-file secrets are one level lower', () => {
  const r = makeRepo(`${tempDir()}/r`);
  r.write('README.md', 'x\n');
  r.commit('first', 3);
  r.run(['checkout', '-q', '-b', 'work']);
  // A source file that talks about skipped tests and URL passwords without containing either.
  r.write('src/rules.js', 'export const SKIP = /it\\.skip\\(|@pytest\\.mark\\.skip/;\n// scheme://user:password@host is the shape\nexport const port = process.env.APP_PORT;\n');
  r.write('tests/rules.test.js', `process.env.TEST_ONLY_FLAG = "1";\nconst sample = "${FAKE.githubToken}";\nit.skip("later", () => {});\n`);
  r.commit('add rules', 1);
  const report = runJson('change.mjs', ['--repo', r.dir, '--base', 'main']);
  assert.ok(!ids(report).includes('secret-added'));
  assert.equal(get(report, 'secret-in-tests').level, 'medium');
  assert.deepEqual(get(report, 'skipped-test').items, ['tests/rules.test.js:3']);
  assert.deepEqual(get(report, 'new-settings').items.map((i) => i.split(' ')[0]), ['APP_PORT']);
});

test('a key that is in a test and in the source is reported in the source', () => {
  const r = makeRepo(`${tempDir()}/r`);
  r.write('README.md', 'x\n');
  r.commit('first', 3);
  r.run(['checkout', '-q', '-b', 'work']);
  r.write('__tests__/client.test.js', `const key = "${FAKE.githubToken}";\n`);
  r.write('src/client.js', `export const key = "${FAKE.githubToken}";\n`);
  r.write('tests/other.test.js', `const key = "${FAKE.githubToken}";\n`);
  r.commit('add client', 1);
  const report = runJson('change.mjs', ['--repo', r.dir, '--base', 'main']);
  assert.match(get(report, 'secret-added').items[0], /^src\/client\.js:1 /);
  assert.ok(!ids(report).includes('secret-in-tests'));
});

test('clean control: nothing at the two higher levels', () => {
  const { clean } = fixtures();
  const r = runJson('change.mjs', ['--repo', clean.dir]);
  assert.deepEqual(ids(r, 'high'), []);
  assert.deepEqual(ids(r, 'medium'), []);
  assert.equal(r.facts.totals.files, 2);
  assert.ok(r.notChecked.some((n) => /Whether any test was run/.test(n)));
});

test('a branch with nothing to ship says so', () => {
  const { clean } = fixtures();
  const r = runJson('change.mjs', ['--repo', clean.dir, '--head', 'main']);
  assert.deepEqual(ids(r), ['nothing-changed']);
});

test('bad input exits 2 with the reason', () => {
  const { planted, parent } = fixtures();
  for (const args of [['--repo', parent], ['--repo', planted.dir, '--base', 'no-such-branch'], ['--repo', planted.dir, '--head', 'nope'], ['--nonsense'], ['--repo'], ['--repo', planted.dir, '--worktree', '--head', 'main'], ['--large-lines', 'many']]) {
    const r = run('change.mjs', args);
    assert.equal(r.code, 2, args.join(' '));
    assert.match(r.err, /Usage: node change\.mjs/);
    assert.equal(r.out, '');
  }
});

test('running it changes nothing in the repository', () => {
  const { planted } = fixtures();
  const before = snapshot(planted.dir);
  run('change.mjs', ['--repo', planted.dir]);
  run('change.mjs', ['--repo', planted.dir, '--worktree', '--json']);
  assert.equal(snapshot(planted.dir), before);
});

test('lines appended to an existing migration, and a focused parameterized test, both stop a release', () => {
  const repo = makeRepo(tempDir());
  repo.write('db/migrations/0001_users.sql', 'CREATE TABLE users (id INT);\n');
  repo.write('calc.test.js', "test.each([[1, 1]])('adds', (a, b) => {});\n");
  repo.commit('Start');
  repo.run(['checkout', '-q', '-b', 'change/append']);
  repo.write('db/migrations/0001_users.sql', 'CREATE TABLE users (id INT);\nALTER TABLE users ADD COLUMN display_name TEXT;\n');
  repo.write('calc.test.js', "test.only.each([[1, 1]])('adds', (a, b) => {});\n");
  repo.commit('Append and focus');
  const r = runJson('change.mjs', ['--repo', repo.dir, '--base', 'main']);
  assert.ok(ids(r, 'high').includes('migration-edited'));
  assert.ok(ids(r, 'high').includes('focused-test'));
});
