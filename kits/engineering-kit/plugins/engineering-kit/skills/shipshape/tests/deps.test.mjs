import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { run, runJson, ids, get, fixtures, snapshot, script } from './helpers.mjs';
import { readPackageLock, readYarnLock, readPnpmLock, readTomlLock, readRequirements } from '../scripts/lib/lockfiles.mjs';
import { tempDir } from './fixture.mjs';

const has = (finding, re) => finding.items.some((i) => re.test(i));
const stub = fileURLToPath(new URL('./stub-fetch.mjs', import.meta.url));

function online(dir, extra = [], env = {}) {
  const log = join(tempDir('shipshape-net-'), 'requests.log');
  const r = spawnSync(process.execPath, ['--import', stub, script('deps.mjs'), dir, '--online', '--json', ...extra], { encoding: 'utf8', env: { ...process.env, STUB_FETCH_LOG: log, ...env } });
  assert.equal(r.status, 0, r.stderr);
  return { report: JSON.parse(r.stdout), requests: existsSync(log) ? readFileSync(log, 'utf8') : '' };
}

test('planted lockfile: what the files alone show', () => {
  const { planted } = fixtures();
  const r = runJson('deps.mjs', [planted.dir]);
  assert.deepEqual(ids(r, 'high').sort(), ['insecure-source', 'lockfile-drift']);
  assert.ok(has(get(r, 'lockfile-drift'), /package-lock\.json: package\.json asks for express@\^4\.18\.0; the lockfile was made for express@\^4\.17\.1/));
  assert.ok(has(get(r, 'lockfile-drift'), /coupon-codes@\^2\.1\.0; the lockfile has no entry for it/));
  assert.ok(has(get(r, 'insecure-source'), /old-mirror-pkg@0\.3\.1 from http:\/\//));
  assert.deepEqual(get(r, 'outside-registry').items.length, 1);
  assert.ok(has(get(r, 'no-integrity'), /^no-hash@1\.0\.0/));
  assert.ok(has(get(r, 'several-lockfiles'), /package-lock\.json, yarn\.lock/));
  assert.ok(has(get(r, 'install-scripts'), /^native-thing@3\.2\.1/));
  assert.ok(has(get(r, 'open-ranges'), /left-pad@"\*"/));
  assert.ok(has(get(r, 'duplicate-versions'), /^ms: 3 versions \(2\.0\.0, 2\.1\.2, 2\.1\.3\)/));
  assert.ok(r.notChecked.some((n) => /Known vulnerabilities.*need --online/.test(n)));
  assert.equal(r.facts.online, false);
});

test('clean control: nothing reported', () => {
  const { clean } = fixtures();
  assert.deepEqual(runJson('deps.mjs', [clean.dir]).findings, []);
});

test('--online: vulnerabilities, deprecated, long unreleased, major behind; withdrawn advisories dropped', () => {
  const { planted } = fixtures();
  const { report: r, requests } = online(planted.dir);
  const v = get(r, 'known-vulnerabilities');
  assert.equal(v.level, 'high');
  assert.equal(v.items.length, 2);
  assert.ok(has(v, /^lodash@4\.17\.20, direct in package-lock\.json: GHSA-test-0001 \(high, Command injection in template; fixed in 4\.17\.21\)$/));
  assert.ok(has(v, /^ms@2\.0\.0, indirect .*GHSA-test-0003.*fixed in 2\.0\.1/));
  assert.ok(!JSON.stringify(v).includes('GHSA-test-0002'));
  assert.ok(has(get(r, 'deprecated'), /^left-pad@1\.3\.0: use String\.prototype\.padStart/));
  assert.ok(has(get(r, 'long-unreleased'), /^lodash: newest release 4\.17\.21/));
  assert.ok(has(get(r, 'major-behind'), /^express: locked 4\.17\.1, latest 5\.1\.0 \(1 major version behind\)/));
  // Packages from a git URL or a private mirror are never sent anywhere.
  assert.ok(!requests.includes('internal-kit') && !requests.includes('old-mirror-pkg'));
  assert.ok(!/GET https:\/\/registry\.npmjs\.org\/(ms|native-thing|no-hash)\b/.test(requests), 'only direct dependencies go to the registry');
  const hosts = new Set(requests.trim().split('\n').map((l) => new URL(l.split(' ')[1]).host));
  assert.deepEqual([...hosts].sort(), ['api.osv.dev', 'registry.npmjs.org']);
  assert.match(r.summary.join('\n'), /Sent \d+ package names and versions to api\.osv\.dev and 3 package names to registry\.npmjs\.org/);
});

test('--online with the network down: says what it could not check, exit 0, offline findings intact', () => {
  const { planted } = fixtures();
  const { report: r } = online(planted.dir, [], { STUB_FETCH_FAIL: '1' });
  assert.ok(r.notChecked.some((n) => /request to api\.osv\.dev failed/.test(n)));
  assert.ok(r.notChecked.some((n) => /npm registry details for 3 packages: the lookup failed/.test(n)));
  assert.ok(ids(r).includes('lockfile-drift'));
  assert.ok(!ids(r).includes('known-vulnerabilities'));
});

test('offline by default: no request is made', () => {
  const { planted } = fixtures();
  const log = join(tempDir('shipshape-net-'), 'requests.log');
  const r = spawnSync(process.execPath, ['--import', stub, script('deps.mjs'), planted.dir], { encoding: 'utf8', env: { ...process.env, STUB_FETCH_LOG: log } });
  assert.equal(r.status, 0);
  assert.equal(existsSync(log), false);
});

test('package-lock v1, v2 and v3 are read; workspace links are skipped', () => {
  const v1 = readPackageLock(JSON.stringify({ lockfileVersion: 1, dependencies: { a: { version: '1.0.0', resolved: 'https://registry.npmjs.org/a/-/a-1.0.0.tgz', integrity: 'sha1-x', dependencies: { b: { version: '2.0.0', resolved: 'https://registry.npmjs.org/b/-/b-2.0.0.tgz', integrity: 'sha512-y' } } }, g: { version: 'github:acme/g#abc' } } }));
  assert.deepEqual(v1.packages.map((p) => `${p.name}@${p.version}:${p.registry}`), ['a@1.0.0:true', 'b@2.0.0:true', 'g@github:acme/g#abc:false']);
  const v3 = readPackageLock(JSON.stringify({ lockfileVersion: 3, packages: { '': { dependencies: { '@scope/x': '^1.0.0' } }, 'node_modules/@scope/x': { version: '1.2.0', resolved: 'https://registry.npmjs.org/@scope/x/-/x-1.2.0.tgz', integrity: 'sha512-z' }, 'node_modules/ws-pkg': { resolved: 'packages/ws-pkg', link: true }, 'packages/ws-pkg': { version: '0.0.1' }, 'node_modules/alias': { name: 'real-name', version: '3.0.0', resolved: 'https://registry.npmjs.org/real-name/-/real-name-3.0.0.tgz', integrity: 'sha512-q' } } }));
  assert.deepEqual(v3.packages.map((p) => `${p.name}@${p.version}:${p.direct}`), ['@scope/x@1.2.0:true', 'real-name@3.0.0:false']);
});

test('yarn.lock: classic and Berry', () => {
  const classic = readYarnLock('# yarn lockfile v1\n\n"@babel/core@^7.0.0", "@babel/core@^7.1.0":\n  version "7.24.0"\n  resolved "https://registry.yarnpkg.com/@babel/core/-/core-7.24.0.tgz#abc"\n  integrity sha512-aaa\n  dependencies:\n    ms "^2.1.0"\n\nms@^2.1.0:\n  version "2.1.3"\n  resolved "https://example.com/ms.tgz"\n');
  assert.deepEqual(classic.packages.map((p) => `${p.name}@${p.version}:${p.registry}`), ['@babel/core@7.24.0:true', 'ms@2.1.3:false']);
  assert.ok(classic.specs.has('@babel/core@^7.1.0'));
  const berry = readYarnLock('__metadata:\n  version: 8\n\n"lodash@npm:^4.17.20":\n  version: 4.17.21\n  resolution: "lodash@npm:4.17.21"\n  checksum: 10c0/abc\n\n"app@workspace:.":\n  version: 0.0.0-use.local\n  resolution: "app@workspace:."\n\n"fork@https://example.com/fork.tgz":\n  version: 1.0.0\n  resolution: "fork@https://example.com/fork.tgz"\n');
  assert.equal(berry.format, 'yarn.lock (Berry)');
  assert.deepEqual(berry.packages.map((p) => `${p.name}@${p.version}:${p.registry}`), ['lodash@4.17.21:true', 'fork@1.0.0:false']);
});

test('pnpm-lock: v9 and v6 keys, peer suffixes, tarballs, direct specifiers', () => {
  const v9 = readPnpmLock("lockfileVersion: '9.0'\n\nimporters:\n\n  .:\n    dependencies:\n      react:\n        specifier: ^18.2.0\n        version: 18.3.1\n\npackages:\n\n  react@18.3.1:\n    resolution: {integrity: sha512-abc==}\n    engines: {node: '>=0.10.0'}\n\n  '@types/node@20.1.0':\n    resolution: {integrity: sha512-def==}\n\n  fork@https://example.com/fork.tgz:\n    resolution: {tarball: https://example.com/fork.tgz}\n    version: 1.0.0\n\nsnapshots:\n\n  react@18.3.1: {}\n");
  assert.deepEqual(v9.packages.map((p) => `${p.name}@${p.version}:${p.registry}:${p.direct}`), ['react@18.3.1:true:true', '@types/node@20.1.0:true:false', 'fork@1.0.0:false:false']);
  assert.equal(v9.directSpecs.react, '^18.2.0');
  const ws = readPnpmLock("lockfileVersion: '9.0'\n\nimporters:\n\n  .:\n    devDependencies:\n      turbo:\n        specifier: ^2.0.0\n        version: 2.1.0\n\n  apps/web:\n    dependencies:\n      react:\n        specifier: ^18.2.0\n        version: 18.3.1\n\npackages:\n\n  react@18.3.1:\n    resolution: {integrity: sha512-abc==}\n\n  turbo@2.1.0:\n    resolution: {integrity: sha512-def==}\n\n  scheduler@0.23.2:\n    resolution: {integrity: sha512-ghi==}\n");
  assert.deepEqual(ws.packages.map((p) => `${p.name}:${p.direct}`), ['react:true', 'turbo:true', 'scheduler:false']);
  assert.deepEqual(Object.keys(ws.directSpecs), ['turbo']);
  const v6 = readPnpmLock("lockfileVersion: '6.0'\n\ndependencies:\n  react-dom:\n    specifier: ^18.2.0\n    version: 18.2.0(react@18.2.0)\n\npackages:\n\n  /react-dom@18.2.0(react@18.2.0):\n    resolution: {integrity: sha512-abc==}\n    requiresBuild: true\n    dev: false\n");
  assert.deepEqual(v6.packages.map((p) => `${p.name}@${p.version}:${p.installScript}:${p.direct}`), ['react-dom@18.2.0:true:true']);
});

test('Cargo.lock, uv.lock, poetry.lock and requirements.txt', () => {
  const cargo = readTomlLock('version = 3\n\n[[package]]\nname = "myapp"\nversion = "0.1.0"\ndependencies = [\n "serde",\n]\n\n[[package]]\nname = "serde"\nversion = "1.0.200"\nsource = "registry+https://github.com/rust-lang/crates.io-index"\nchecksum = "abc"\n\n[[package]]\nname = "forked"\nversion = "0.2.0"\nsource = "git+https://example.com/forked#deadbeef"\n', 'Cargo.lock');
  assert.deepEqual(cargo.packages.map((p) => `${p.name}@${p.version}:${p.ecosystem}:${p.registry}`), ['serde@1.0.200:crates.io:true', 'forked@0.2.0:crates.io:false']);
  const uv = readTomlLock('version = 1\n\n[[package]]\nname = "app"\nversion = "0.1.0"\nsource = { virtual = "." }\n\n[[package]]\nname = "Typing_Extensions"\nversion = "4.12.0"\nsource = { registry = "https://pypi.org/simple" }\nsdist = { url = "https://files.pythonhosted.org/x.tar.gz", hash = "sha256:abc" }\n', 'uv.lock');
  assert.deepEqual(uv.packages.map((p) => `${p.name}@${p.version}:${p.ecosystem}:${p.registry}`), ['typing-extensions@4.12.0:PyPI:true']);
  const poetry = readTomlLock('[[package]]\nname = "requests"\nversion = "2.31.0"\n\n[package.dependencies]\nidna = ">=2.5"\n\n[[package]]\nname = "private"\nversion = "1.0.0"\n\n[package.source]\ntype = "legacy"\nurl = "https://pypi.internal/simple"\n\n[metadata]\nlock-version = "2.0"\n', 'poetry.lock');
  assert.deepEqual(poetry.packages.map((p) => `${p.name}:${p.registry}`), ['requests:true', 'private:false']);
  const req = readRequirements('# pinned\nrequests==2.19.0 --hash=sha256:abc\nFlask_Login[extra]==0.6.3 ; python_version > "3.8"\nurllib3>=1.26\n-r base.txt\ngit+https://example.com/x.git\nnumpy==1.*\n');
  assert.deepEqual(req.packages.map((p) => `${p.name}@${p.version}`), ['requests@2.19.0', 'flask-login@0.6.3']);
  assert.equal(req.loose.length, 4);
});

test('a manifest with dependencies and no lockfile, nested projects, unread formats', () => {
  const dir = tempDir();
  mkdirSync(join(dir, 'web'), { recursive: true });
  mkdirSync(join(dir, 'api/node_modules/skip-me'), { recursive: true });
  writeFileSync(join(dir, 'web/package.json'), JSON.stringify({ dependencies: { react: '^18.0.0' } }));
  writeFileSync(join(dir, 'api/requirements.txt'), 'requests==2.19.0\nurllib3\n');
  writeFileSync(join(dir, 'api/node_modules/skip-me/package.json'), JSON.stringify({ dependencies: { x: '1' } }));
  writeFileSync(join(dir, 'Gemfile.lock'), 'GEM\n');
  writeFileSync(join(dir, 'api/package-lock.json'), '{ not json');
  const r = runJson('deps.mjs', [dir]);
  assert.deepEqual(get(r, 'no-lockfile').items, ['web/package.json (1 dependency)']);
  assert.ok(has(get(r, 'unpinned-requirements'), /api\/requirements\.txt: 1 line not pinned/));
  assert.ok(r.notChecked.some((n) => /Gemfile\.lock: this lockfile format is not read/.test(n)));
  assert.ok(r.notChecked.some((n) => /api\/package-lock\.json: could not be read/.test(n)));
  assert.ok(!JSON.stringify(r).includes('skip-me'));
  const { report } = online(dir);
  assert.ok(has(get(report, 'known-vulnerabilities'), /^requests@2\.19\.0, direct in api\/requirements\.txt: PYSEC-test-9 .*fixed in 2\.20\.0/));
});

test('bad input exits 2; running it changes nothing', () => {
  const { planted, parent } = fixtures();
  for (const args of [[join(parent, 'missing')], [join(planted.dir, 'package.json')], ['a', 'b'], ['--abandoned-years', '-1']]) {
    const r = run('deps.mjs', args);
    assert.equal(r.code, 2, args.join(' '));
    assert.match(r.err, /Usage: node deps\.mjs/);
  }
  const before = snapshot(planted.dir);
  run('deps.mjs', [planted.dir]);
  assert.equal(snapshot(planted.dir), before);
});

test('requirements that name their own index are not treated as public packages', () => {
  const own = readRequirements('--extra-index-url https://packages.internal.example/simple\ninternal-project-sdk==1.2.3\nrequests==2.32.3\n');
  assert.ok(own.packages.length === 2 && own.packages.every((p) => p.registry === false));
  assert.match(own.notes.join(' '), /names its own package index/);
  const plain = readRequirements('--index-url https://pypi.org/simple\nrequests==2.32.3\n');
  assert.ok(plain.packages.every((p) => p.registry === true));
});
