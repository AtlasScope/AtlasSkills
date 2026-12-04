import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { run, runJson, ids, get, snapshot } from './helpers.mjs';
import { makeRepo, tempDir } from './fixture.mjs';

// The shapes seen on real repositories: a squash-merged feature with a migration and a version bump,
// a later pull request that built on it (a second migration, the same files, the next version), and
// unrelated work after that.
let built = null;
function repo() {
  if (built) return built;
  const r = makeRepo(join(tempDir(), 'tallies'));
  const pkg = (v) => `${JSON.stringify({ name: 'tallyroom', version: v, private: true }, null, 2)}\n`;
  r.write('package.json', pkg('1.0.0'));
  r.write('db/migrations/0001_init.sql', 'create table rooms (id int primary key);\n');
  r.write('src/copy.js', 'export const copy = {\n  rooms: "Rooms",\n};\n');
  r.write('README.md', '# Tallyroom\n');
  r.commit('Start', 30);
  r.write('package.json', pkg('1.1.0'));
  r.write('db/migrations/0002_tallies.sql', 'create table tallies (room_id int, total int);\n');
  r.write('src/tallies.js', 'export const total = (rows) => rows.length;\n');
  r.write('src/copy.js', 'export const copy = {\n  rooms: "Rooms",\n  tallies: "Tallies",\n};\n');
  const feature = r.commit('Weekly tallies (#12)', 20);
  r.write('package.json', pkg('1.2.0'));
  r.write('db/migrations/0003_tally_history.sql', 'alter table tallies add column week int;\n');
  r.write('src/tallies.js', 'export const total = (rows) => rows.reduce((n, r) => n + r.total, 0);\n');
  const builtOn = r.commit('Tally history (#13)', 10);
  r.write('README.md', '# Tallyroom\n\nCount the rooms.\n');
  const unrelated = r.commit('Readme line (#14)', 5);
  r.run(['branch', 'side', `${feature}~1`]);
  r.run(['checkout', '-q', 'side']);
  r.write('src/side.js', 'export const side = 1;\n');
  const offBranch = r.commit('Side work', 4);
  r.run(['checkout', '-q', 'main']);
  built = { dir: r.dir, feature, builtOn, unrelated, offBranch };
  return built;
}

test('a feature that later work built on: conflicts, dependent commits, migrations and versions', () => {
  const { dir, feature, builtOn } = repo();
  const before = snapshot(dir);
  const r = runJson('revert.mjs', ['#12', '--repo', dir]);
  assert.equal(r.facts.commit, feature);
  assert.deepEqual(ids(r, 'high').sort(), ['conflicts', 'migrations']);
  assert.deepEqual(get(r, 'conflicts').items.sort(), [`package.json (changed later by ${builtOn.slice(0, 9)})`, `src/tallies.js (changed later by ${builtOn.slice(0, 9)})`]);
  assert.deepEqual(r.facts.later.map((c) => c.commit), [builtOn]);
  const m = get(r, 'migrations');
  assert.match(m.detail, /deletes 1 migration/);
  assert.deepEqual(m.items, ['db/migrations/0002_tallies.sql (added; a revert deletes it)', 'db/migrations/0003_tally_history.sql (added later)']);
  assert.deepEqual(get(r, 'versions').items, ['package.json: 1.0.0 → 1.1.0, now 1.2.0']);
  assert.match(get(r, 'versions').detail, /moved on since/);
  assert.equal(r.facts.commitsSince, 2);
  // The trial revert leaves the repository exactly as it was.
  assert.equal(snapshot(dir), before);
});

test('an unrelated recent change reverts cleanly with nothing to warn about', () => {
  const { dir, unrelated } = repo();
  const r = runJson('revert.mjs', [unrelated, '--repo', dir]);
  assert.deepEqual(r.facts.conflicts, []);
  assert.deepEqual(ids(r).filter((id) => id !== 'files'), []);
  assert.match(run('revert.mjs', [unrelated, '--repo', dir]).out, /Applies without conflicts/);
});

test('a commit that is not on the branch is called out, and a pull request number must match', () => {
  const { dir, offBranch } = repo();
  assert.ok(ids(runJson('revert.mjs', [offBranch, '--repo', dir]), 'high').includes('not-on-branch'));
  const missing = run('revert.mjs', ['#99', '--repo', dir]);
  assert.equal(missing.code, 2);
  assert.match(missing.err, /No commit on HEAD mentions pull request #99/);
  assert.equal(run('revert.mjs', ['--repo', dir]).code, 2);
});
