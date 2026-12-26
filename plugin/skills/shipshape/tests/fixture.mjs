// Builds two throwaway git repositories: one with planted problems, one clean control.
// Used by the tests. Nothing here is a real project,
// and every credential-shaped string is assembled at run time from harmless parts.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, mkdtempSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { randomBytes } from 'node:crypto';

export const FAKE = {
  githubToken: `gh${'p'}_${'a1B2c3D4e5F6g7H8i9J0'.repeat(2).slice(0, 36)}`,
  awsKeyId: `AK${'IA'}${'Q7XM2PLD9RTV4KWE'}`,
  stripeKey: `sk_${'live'}_${'Fx7'.repeat(8)}`,
  openaiKey: `sk-${'proj'}-${'aB3_dE6-gH9'.repeat(6)}`,
  dbPassword: ['hunter2', 'Zq8vT4mK1x'].join('-'),
  namedSecret: ['k9Xw2', 'Lq7Rt5', 'Vb8Nm3Zp6'].join(''),
};

const DAY = 86400;
const ENV = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C' };

export function makeRepo(dir, now = Math.floor(Date.now() / 1000)) {
  mkdirSync(dir, { recursive: true });
  let clock = now - 400 * DAY;
  const run = (args, opts = {}) => {
    const stamp = `${opts.at ?? clock} +0000`;
    const r = spawnSync('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.com', '-c', 'commit.gpgsign=false', '-c', 'init.defaultBranch=main', '-c', 'advice.detachedHead=false', '-c', 'protocol.file.allow=always', ...args],
      { cwd: opts.cwd || dir, encoding: 'utf8', env: { ...ENV, GIT_AUTHOR_DATE: stamp, GIT_COMMITTER_DATE: stamp } });
    if (r.status !== 0) throw new Error(`fixture: git ${args.join(' ')} failed: ${r.stderr}`);
    return r.stdout.trim();
  };
  const write = (path, content) => { mkdirSync(dirname(join(dir, path)), { recursive: true }); writeFileSync(join(dir, path), content); };
  const commit = (message, daysAgo) => { if (daysAgo !== undefined) clock = now - daysAgo * DAY; else clock += 3600; run(['add', '-A']); run(['commit', '-q', '-m', message]); return run(['rev-parse', 'HEAD']); };
  run(['init', '-q']);
  return { dir, run, write, commit, remove: (path) => rmSync(join(dir, path), { recursive: true, force: true }) };
}

const lockEntry = (name, version, extra = {}) => ({ version, resolved: `https://registry.npmjs.org/${name}/-/${name.split('/').pop()}-${version}.tgz`, integrity: `sha512-${Buffer.from(`${name}@${version}`).toString('base64')}==`, ...extra });

const BAD_WORKFLOW = `name: CI
on:
  push:
  pull_request:
  pull_request_target:
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          ref: \${{ github.event.pull_request.head.sha }}
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - uses: some-vendor/deploy-helper@main
      - uses: ./.github/actions/notify
      - name: Greet
        run: echo "Checking \${{ github.event.pull_request.title }}"
      - run: npm ci
      - run: npm test || true
      - name: Lint
        continue-on-error: true
        run: npx eslint .
`;

const GOOD_WORKFLOW = `name: CI
on:
  push:
    branches: [main]
  pull_request:
permissions:
  contents: read
concurrency:
  group: ci-\${{ github.ref }}
  cancel-in-progress: true
jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683
      - uses: actions/setup-node@39370e3970a6d050c480ffad4ff0ed4d3fdee5af
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - name: Title, passed safely
        env:
          TITLE: \${{ github.event.pull_request.title }}
        run: echo "$TITLE"
      - run: npm test
`;

// A repository with one of each problem the instruments look for.
export function buildPlanted(parent, now = Math.floor(Date.now() / 1000)) {
  const r = makeRepo(join(parent, 'planted'), now);
  const { run, write, commit, remove, dir } = r;

  write('README.md', '# Tallyroom\n\nInvented booking app used as a test fixture.\n');
  write('.gitignore', '*.log\ndist/\n');
  write('package.json', `${JSON.stringify({ name: 'tallyroom', version: '1.4.0', scripts: { test: 'node --test', seed: 'node scripts/seed.js', build: 'node scripts/build.js' }, dependencies: { express: '^4.18.0', lodash: '4.17.20', 'left-pad': '*', 'internal-kit': 'git+https://example.com/acme/internal-kit.git#4f2a9c1' }, devDependencies: {} }, null, 2)}\n`);
  write('package-lock.json', `${JSON.stringify({ name: 'tallyroom', version: '1.4.0', lockfileVersion: 3, requires: true, packages: {
    '': { name: 'tallyroom', version: '1.4.0', dependencies: { express: '^4.17.1', lodash: '4.17.20', 'left-pad': '*', 'internal-kit': 'git+https://example.com/acme/internal-kit.git#4f2a9c1' } },
    'node_modules/express': lockEntry('express', '4.17.1'),
    'node_modules/lodash': lockEntry('lodash', '4.17.20'),
    'node_modules/left-pad': lockEntry('left-pad', '1.3.0'),
    'node_modules/internal-kit': { version: '2.0.0', resolved: 'git+https://example.com/acme/internal-kit.git#4f2a9c1d0b7e6a5f4c3b2a1908f7e6d5c4b3a291' },
    'node_modules/old-mirror-pkg': { version: '0.3.1', resolved: 'http://mirror.example.com/old-mirror-pkg-0.3.1.tgz', integrity: 'sha512-b2xkLW1pcnJvcg==' },
    'node_modules/no-hash': { version: '1.0.0', resolved: 'https://registry.npmjs.org/no-hash/-/no-hash-1.0.0.tgz' },
    'node_modules/native-thing': lockEntry('native-thing', '3.2.1', { hasInstallScript: true }),
    'node_modules/ms': lockEntry('ms', '2.0.0'),
    'node_modules/express/node_modules/ms': lockEntry('ms', '2.1.2'),
    'node_modules/native-thing/node_modules/ms': lockEntry('ms', '2.1.3'),
  } }, null, 2)}\n`);
  write('yarn.lock', '# yarn lockfile v1\n\n\nexpress@^4.17.1:\n  version "4.17.1"\n  resolved "https://registry.yarnpkg.com/express/-/express-4.17.1.tgz#4491fc38605cf51f8629d39c2b5d026f98a4c134"\n  integrity sha512-ZXhwcmVzcw==\n');
  write('scripts/build.js', 'console.log("build");\n');
  write('.eslintrc.json', '{ "root": true }\n');
  write('.travis.yml', 'language: node_js\n');
  write('src/app.js', 'export const app = () => "ok";\n');
  write('src/auth/session.js', 'export function readSession(req) {\n  return req.cookies.sid || null;\n}\n');
  write('src/billing/stripeWebhook.js', 'export function onEvent(event) {\n  return event.type;\n}\n');
  write('src/pricing.js', 'export const price = (plan) => (plan === "pro" ? 29 : 9);\n');
  write('tests/pricing.test.js', 'import test from "node:test";\nimport assert from "node:assert";\nimport { price } from "../src/pricing.js";\n\ntest("pro costs 29", () => assert.equal(price("pro"), 29));\ntest("basic costs 9", () => assert.equal(price("basic"), 9));\ntest("unknown plans cost 9", () => assert.equal(price("x"), 9));\n');
  write('db/migrations/0001_create_bookings.sql', 'CREATE TABLE bookings (\n  id serial PRIMARY KEY,\n  room text NOT NULL,\n  legacy_code text\n);\n');
  write('.github/workflows/ci.yml', BAD_WORKFLOW);
  write('.DS_Store', 'junk');
  commit('Initial app', 400);

  // A secret committed, then "removed". It stays in history.
  write('config/keys.js', `export const GITHUB_TOKEN = "${FAKE.githubToken}";\nexport const AWS_ACCESS_KEY_ID = "${FAKE.awsKeyId}";\nexport const databaseUrl = "postgres://app:${FAKE.dbPassword}@db.internal:5432/tally";\n`);
  commit('Add service keys', 390);
  remove('config/keys.js');
  commit('Remove keys from the repo', 389);

  // An environment file that is still tracked.
  write('.env', `SESSION_SECRET="${FAKE.namedSecret}"\nPORT=3000\n`);
  commit('Add env file', 380);

  // A large file added and deleted, and a log file tracked despite the ignore rule.
  writeFileSync(join(dir, 'recording.bin'), randomBytes(6 * 1024 * 1024));
  commit('Add demo recording', 370);
  remove('recording.bin');
  commit('Drop demo recording', 369);
  write('debug.log', 'started\n');
  run(['add', '-f', 'debug.log']);
  commit('Keep a debug log', 360);

  // A bare "remote" so branches can have upstreams.
  const remote = join(parent, 'planted-origin.git');
  run(['init', '-q', '--bare', remote], { cwd: parent });
  run(['remote', 'add', 'origin', remote]);
  run(['push', '-q', '-u', 'origin', 'main']);

  // Merged with a merge commit.
  run(['checkout', '-q', '-b', 'feature/merged']);
  write('src/rooms.js', 'export const rooms = ["blue", "green"];\n');
  commit('Add rooms', 300);
  run(['checkout', '-q', 'main']);
  run(['merge', '-q', '--no-ff', '-m', 'Merge feature/merged', 'feature/merged']);

  // Rebased across: same change, different commit id.
  run(['checkout', '-q', '-b', 'feature/rebased', 'main~1']);
  write('src/hours.js', 'export const hours = [9, 17];\n');
  const picked = commit('Add opening hours', 290);
  run(['checkout', '-q', 'main']);
  run(['cherry-pick', picked]);

  // Upstream deleted, never merged.
  run(['checkout', '-q', '-b', 'feature/gone']);
  write('src/waitlist.js', 'export const waitlist = [];\n');
  commit('Start a waitlist', 250);
  run(['push', '-q', '-u', 'origin', 'feature/gone']);
  run(['checkout', '-q', 'main']);
  run(['push', '-q', 'origin', '--delete', 'feature/gone']);

  // Old, unmerged, pushed.
  run(['checkout', '-q', '-b', 'feature/stale']);
  write('src/calendar.js', 'export const calendar = {};\n');
  commit('Sketch calendar sync', 200);
  run(['push', '-q', '-u', 'origin', 'feature/stale']);
  run(['checkout', '-q', 'main']);

  // Exists only here.
  run(['checkout', '-q', '-b', 'spike/local-only']);
  write('src/spike.js', 'export const spike = 1;\n');
  commit('Try a different room picker', 5);
  run(['checkout', '-q', 'main']);
  run(['push', '-q', 'origin', 'main']);
  run(['tag', 'v1.4.0']);

  // The change under review.
  run(['checkout', '-q', '-b', 'change/discounts']);
  write('db/migrations/0001_create_bookings.sql', 'CREATE TABLE bookings (\n  id serial PRIMARY KEY,\n  room text NOT NULL\n);\n');
  write('db/migrations/0002_discounts.sql', 'ALTER TABLE bookings DROP COLUMN legacy_code;\nALTER TABLE bookings ADD COLUMN discount_code text;\n');
  write('src/auth/session.js', 'export function readSession(req) {\n  debugger;\n  return req.cookies.sid || req.query.sid || null;\n}\n');
  write('src/billing/stripeWebhook.js', `const key = "${FAKE.stripeKey}";\nexport function onEvent(event) {\n  return [event.type, key.length];\n}\n`);
  write('src/pricing.js', 'export const price = (plan) => {\n  const base = plan === "pro" ? 29 : 9;\n  return process.env.DISCOUNT_SECRET ? base - Number(process.env.DISCOUNT_PERCENT) : base;\n};\n');
  write('tests/pricing.test.js', 'import test from "node:test";\nimport assert from "node:assert";\nimport { price } from "../src/pricing.js";\n\ntest.only("pro costs 29", () => assert.equal(price("pro"), 29));\n');
  write('package.json', `${JSON.stringify({ name: 'tallyroom', version: '1.4.0', scripts: { test: 'node --test', seed: 'node scripts/seed.js', build: 'node scripts/build.js' }, dependencies: { express: '^4.18.0', lodash: '4.17.20', 'left-pad': '*', 'internal-kit': 'git+https://example.com/acme/internal-kit.git#4f2a9c1', 'coupon-codes': '^2.1.0' }, devDependencies: {} }, null, 2)}\n`);
  write('dist/bundle.min.js', `${'var a=1;'.repeat(4000)}\n`);
  run(['add', '-f', 'dist/bundle.min.js']);
  commit('Add discount codes', 2);
  write('src/checkout.js', '<<<<<<< HEAD\nexport const total = (p) => p;\n=======\nexport const total = (p) => p * 1;\n>>>>>>> other\n');
  commit('fixup! Add discount codes', 1);

  // main moves on after the branch point.
  run(['checkout', '-q', 'main']);
  write('src/app.js', 'export const app = () => "ok!";\n');
  commit('Tweak greeting', 1);
  run(['push', '-q', 'origin', 'main']);
  run(['checkout', '-q', 'change/discounts']);

  // A second change: source only, no tests.
  run(['checkout', '-q', '-b', 'change/no-tests', 'main']);
  write('src/rooms.js', 'export const rooms = ["blue", "green", "red"];\n');
  commit('Add the red room', 1);
  run(['checkout', '-q', 'change/discounts']);

  // Worktrees: one whose folder is deleted, one with uncommitted work.
  const lost = join(parent, 'planted-wt-lost');
  const dirty = join(parent, 'planted-wt-dirty');
  run(['worktree', 'add', '-q', '-b', 'wt/lost', lost, 'main']);
  rmSync(lost, { recursive: true, force: true });
  run(['worktree', 'add', '-q', '-b', 'wt/dirty', dirty, 'main']);
  appendFileSync(join(dirty, 'src/app.js'), '// half-finished edit\n');

  // A stash, and an uncommitted file in the checkout under review.
  write('src/app.js', 'export const app = () => "stashed idea";\n');
  run(['stash', 'push', '-q', '-m', 'half an idea']);
  write('notes-to-self.txt', 'remember to tell ops about the new settings\n');
  return { dir, remote, lost, dirty };
}

// The control: the same kind of project with none of the problems.
export function buildClean(parent, now = Math.floor(Date.now() / 1000)) {
  const r = makeRepo(join(parent, 'clean'), now);
  const { run, write, commit, dir } = r;
  write('README.md', '# Tallyroom\n\nInvented booking app used as a clean control.\n');
  write('LICENSE', 'MIT License\n\nCopyright (c) Fixture\n');
  write('.gitignore', 'node_modules/\n.env\n*.log\ndist/\n.DS_Store\n');
  const deps = { express: '^4.21.2' };
  write('package.json', `${JSON.stringify({ name: 'tallyroom', version: '1.4.0', license: 'MIT', scripts: { test: 'node --test', build: 'node scripts/build.js' }, dependencies: deps }, null, 2)}\n`);
  write('package-lock.json', `${JSON.stringify({ name: 'tallyroom', version: '1.4.0', lockfileVersion: 3, requires: true, packages: { '': { name: 'tallyroom', version: '1.4.0', license: 'MIT', dependencies: deps }, 'node_modules/express': lockEntry('express', '4.21.2'), 'node_modules/ms': lockEntry('ms', '2.1.3') } }, null, 2)}\n`);
  write('scripts/build.js', 'console.log("build");\n');
  write('.env.example', 'PORT=3000\nSESSION_SECRET=changeme-in-production\n');
  write('src/app.js', 'export const app = () => "ok";\n');
  write('src/greeting.js', 'export const greeting = (name) => `Hello ${name}`;\n');
  write('tests/greeting.test.js', 'import test from "node:test";\nimport assert from "node:assert";\nimport { greeting } from "../src/greeting.js";\n\ntest("greets", () => assert.equal(greeting("Ana"), "Hello Ana"));\n');
  write('docs/setup.md', 'Set `SESSION_SECRET` to a long random value. Example token format: ghp_ followed by 36 characters.\n');
  write('.github/workflows/ci.yml', GOOD_WORKFLOW);
  commit('Initial app', 20);
  const remote = join(parent, 'clean-origin.git');
  run(['init', '-q', '--bare', remote], { cwd: parent });
  run(['remote', 'add', 'origin', remote]);
  run(['push', '-q', '-u', 'origin', 'main']);
  run(['checkout', '-q', '-b', 'change/greeting']);
  write('src/greeting.js', 'export const greeting = (name) => `Hello, ${name}.`;\n');
  write('tests/greeting.test.js', 'import test from "node:test";\nimport assert from "node:assert";\nimport { greeting } from "../src/greeting.js";\n\ntest("greets", () => assert.equal(greeting("Ana"), "Hello, Ana."));\ntest("greets anyone", () => assert.equal(greeting("Bo"), "Hello, Bo."));\n');
  commit('Punctuate the greeting', 1);
  run(['push', '-q', '-u', 'origin', 'change/greeting']);
  return { dir, remote };
}

const iso = (now, minutesAgo) => new Date((now - minutesAgo * 60) * 1000).toISOString().replace('.000', '');
const runRow = (now, workflowName, headBranch, headSha, conclusion, startAgo, minutes, extra = {}) => ({ attempt: 1, conclusion, createdAt: iso(now, startAgo + 1), event: headBranch === 'main' ? 'push' : 'pull_request', headBranch, headSha, startedAt: iso(now, startAgo), status: 'completed', updatedAt: iso(now, startAgo - minutes), workflowName, ...extra });

// Saved `gh run list --json` exports: one with planted trouble, one healthy.
export function plantedRuns(now = Math.floor(Date.now() / 1000)) {
  const rows = [];
  const hex = (n) => n.toString(16).padStart(40, '0');
  for (let i = 0; i < 12; i++) rows.push(runRow(now, 'CI', i % 3 ? `pr-${i}` : 'main', hex(1000 + i), 'success', 600 + i * 90, 4));
  rows.push(runRow(now, 'CI', 'pr-20', hex(2000), 'failure', 500, 4), runRow(now, 'CI', 'pr-20', hex(2000), 'success', 480, 4)); // same commit, both results
  rows.push(runRow(now, 'CI', 'pr-21', hex(2001), 'success', 400, 5, { attempt: 2 })); // passed on a re-run
  for (let i = 0; i < 6; i++) rows.push(runRow(now, 'End to end', i % 2 ? `pr-${i}` : 'main', hex(3000 + i), 'success', 3000 + i * 200, 22 + i)); // slow
  for (let i = 0; i < 4; i++) rows.push(runRow(now, 'Deploy', 'main', hex(4000 + i), i < 3 ? 'failure' : 'success', 100 + i * 300, 3)); // failing on main now
  rows.push(runRow(now, 'Deploy', 'main', hex(4010), 'success', 2000, 3), runRow(now, 'Deploy', 'main', hex(4011), 'success', 2300, 3));
  return rows;
}

export function cleanRuns(now = Math.floor(Date.now() / 1000)) {
  const rows = [];
  const hex = (n) => n.toString(16).padStart(40, '0');
  for (let i = 0; i < 15; i++) rows.push(runRow(now, 'CI', i % 3 ? `pr-${i}` : 'main', hex(5000 + i), 'success', 100 + i * 120, 3));
  return rows;
}

export const tempDir = (prefix = 'shipshape-') => mkdtempSync(join(tmpdir(), prefix));
