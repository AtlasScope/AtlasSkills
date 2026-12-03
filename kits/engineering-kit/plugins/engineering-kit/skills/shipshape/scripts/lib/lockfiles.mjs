// Readers for lockfiles. Each returns { format, packages: [{ name, version, ecosystem, source,
// registry, integrity, installScript, direct, dev }], directSpecs, notes }.
// `registry` is true only when the package came from the ecosystem's public registry.
import { parseYaml } from './yaml.mjs';

const NPM_HOSTS = /^https:\/\/(registry\.npmjs\.org|registry\.yarnpkg\.com)\//;

function npmSource(resolved) {
  if (!resolved) return { source: null, registry: null };
  if (NPM_HOSTS.test(resolved)) return { source: 'npm registry', registry: true };
  return { source: resolved.replace(/#.*$/, ''), registry: false };
}

export function readPackageLock(text) {
  const lock = JSON.parse(text);
  const version = lock.lockfileVersion || 1;
  const packages = [];
  const notes = [];
  let directSpecs = null;
  if (lock.packages && typeof lock.packages === 'object') {
    const rootEntry = lock.packages[''] || {};
    directSpecs = { ...rootEntry.dependencies, ...rootEntry.devDependencies, ...rootEntry.optionalDependencies };
    for (const [key, e] of Object.entries(lock.packages)) {
      if (key === '' || e.link) continue;
      const at = key.lastIndexOf('node_modules/');
      if (at === -1) continue; // a workspace folder, not an installed package
      const name = e.name || key.slice(at + 'node_modules/'.length);
      const src = npmSource(e.resolved);
      packages.push({ name, version: e.version, ecosystem: 'npm', ...src, bundled: Boolean(e.inBundle), integrity: e.integrity || null, installScript: Boolean(e.hasInstallScript), direct: key === `node_modules/${name}` && name in directSpecs, dev: Boolean(e.dev) });
    }
  } else if (lock.dependencies) {
    notes.push('lockfileVersion 1: it does not record which packages run install scripts or what package.json asked for.');
    const walk = (deps, top) => {
      for (const [name, e] of Object.entries(deps || {})) {
        const fromVersion = /^(git|https?|file|github):/.test(e.version || '') ? e.version : null;
        const src = npmSource(e.resolved || fromVersion);
        packages.push({ name, version: e.version, ecosystem: 'npm', ...src, bundled: Boolean(e.bundled), integrity: e.integrity || null, installScript: null, direct: top ? null : false, dev: Boolean(e.dev) });
        walk(e.dependencies, false);
      }
    };
    walk(lock.dependencies, true);
  }
  return { format: `package-lock v${version}`, packages, directSpecs, notes };
}

export function readYarnLock(text) {
  const packages = [];
  const specs = new Set();
  const berry = /^__metadata:/m.test(text);
  let cur = null;
  const flush = () => { if (cur && cur.version && cur.name) packages.push(cur); cur = null; };
  for (const line of text.split(/\r?\n/)) {
    if (line === '' || line.startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      flush();
      if (line.startsWith('__metadata')) continue;
      const keys = line.replace(/:$/, '').split(/,\s*/).map((k) => k.replace(/^"|"$/g, ''));
      const first = keys[0];
      const at = first.indexOf('@', 1);
      if (at === -1) continue;
      cur = { name: first.slice(0, at), ecosystem: 'npm', source: null, registry: null, integrity: null, installScript: null, direct: null, dev: null, keys };
      for (const k of keys) specs.add(k.replace(/@npm:/, '@'));
      continue;
    }
    if (!cur) continue;
    const m = /^\s{2}(version|resolved|integrity|checksum|resolution):?\s+"?([^"]+)"?\s*$/.exec(line);
    if (!m) continue;
    if (m[1] === 'version') cur.version = m[2];
    else if (m[1] === 'resolved') Object.assign(cur, npmSource(m[2]));
    else if (m[1] === 'integrity' || m[1] === 'checksum') cur.integrity = m[2];
    else if (m[1] === 'resolution') {
      const proto = m[2].slice(m[2].indexOf('@', 1) + 1);
      if (proto.startsWith('workspace:')) cur.name = null; // the project's own package
      else if (proto.startsWith('npm:')) { cur.source = 'npm registry'; cur.registry = true; } else { cur.source = proto; cur.registry = false; }
    }
  }
  flush();
  for (const p of packages) delete p.keys;
  return { format: berry ? 'yarn.lock (Berry)' : 'yarn.lock v1', packages, directSpecs: null, specs, notes: ['yarn.lock does not record which packages run install scripts.'] };
}

export function readPnpmLock(text) {
  const lock = parseYaml(text);
  const packages = [];
  const importer = (lock.importers && (lock.importers['.'] || Object.values(lock.importers)[0])) || lock;
  const directSpecs = {};
  for (const group of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    for (const [name, v] of Object.entries(importer[group] || {})) directSpecs[name] = v && typeof v === 'object' ? v.specifier : (lock.specifiers || {})[name] ?? null;
  }
  // In a workspace every member has its own importer. A package is direct if any member asks for it;
  // the requested ranges are compared for the top-level member only.
  const directNames = new Set(Object.keys(directSpecs));
  for (const imp of Object.values(lock.importers || {})) for (const group of ['dependencies', 'devDependencies', 'optionalDependencies']) for (const name of Object.keys((imp && imp[group]) || {})) directNames.add(name);
  const seen = new Set();
  for (const [key, e] of Object.entries(lock.packages || {})) {
    let id = key.replace(/^\//, '').replace(/\(.*$/, '');
    let name; let version;
    const at = id.lastIndexOf('@');
    if (at > 0) { name = id.slice(0, at); version = id.slice(at + 1); } else { const slash = id.lastIndexOf('/'); name = id.slice(0, slash); version = id.slice(slash + 1).replace(/_.*$/, ''); }
    if (!name || seen.has(`${name}@${version}`)) continue;
    seen.add(`${name}@${version}`);
    const res = (e && e.resolution) || {};
    const outside = res.tarball && !NPM_HOSTS.test(res.tarball) ? res.tarball : res.repo || (/^(https?|git|file|link):/.test(version) ? version : null);
    packages.push({ name, version: (e && e.version) || version, ecosystem: 'npm', source: outside || 'npm registry', registry: !outside, integrity: res.integrity || null, installScript: e && 'requiresBuild' in e ? Boolean(e.requiresBuild) : null, direct: directNames.has(name), dev: e && 'dev' in e ? Boolean(e.dev) : null });
  }
  return { format: `pnpm-lock v${lock.lockfileVersion}`, packages, directSpecs, notes: [] };
}

// Cargo.lock, uv.lock and poetry.lock all list [[package]] tables with name, version and a source.
export function readTomlLock(text, kind) {
  const packages = [];
  const ecosystem = kind === 'Cargo.lock' ? 'crates.io' : 'PyPI';
  for (const block of text.split(/^\[\[package\]\]\s*$/m).slice(1)) {
    const body = block.split(/^\[\[(?!package\.)|^\[(?!package\.)[a-z]/m)[0];
    const name = (/^name\s*=\s*"([^"]+)"/m.exec(body) || [])[1];
    const version = (/^version\s*=\s*"([^"]+)"/m.exec(body) || [])[1];
    if (!name || !version) continue;
    let source = null; let registry = null;
    if (kind === 'Cargo.lock') {
      const s = (/^source\s*=\s*"([^"]+)"/m.exec(body) || [])[1];
      if (!s) continue; // a crate in this workspace
      registry = s.startsWith('registry+https://github.com/rust-lang/crates.io-index') || s.startsWith('sparse+https://index.crates.io');
      source = registry ? 'crates.io' : s.replace(/#.*$/, '');
    } else if (kind === 'uv.lock') {
      const s = (/^source\s*=\s*\{([^}]*)\}/m.exec(body) || [])[1] || '';
      if (/\b(editable|virtual|workspace)\s*=/.test(s)) continue; // the project itself
      registry = /registry\s*=\s*"https:\/\/pypi\.org\/simple\/?"/.test(s);
      source = registry ? 'PyPI' : s.trim();
    } else {
      const typed = (/^\[package\.source\][\s\S]*?^type\s*=\s*"([^"]+)"/m.exec(block) || [])[1];
      const url = (/^\[package\.source\][\s\S]*?^url\s*=\s*"([^"]+)"/m.exec(block) || [])[1];
      registry = !typed;
      source = typed ? `${typed} ${url || ''}`.trim() : 'PyPI';
    }
    packages.push({ name: ecosystem === 'PyPI' ? name.toLowerCase().replace(/[-_.]+/g, '-') : name, version, ecosystem, source, registry, integrity: /checksum|hash\s*=|sha256/.test(block) ? 'present' : null, installScript: null, direct: null, dev: null });
  }
  return { format: kind, packages, directSpecs: null, notes: [`${kind}: direct and indirect dependencies are not told apart here.`] };
}

export function readRequirements(text) {
  const packages = []; const loose = []; let otherIndex = false; let includes = false;
  for (const rawLine of text.replace(/\\\r?\n/g, ' ').split(/\r?\n/)) {
    const line = rawLine.replace(/(^|\s)#.*$/, '').trim();
    if (!line) continue;
    // An index or links option means some of these packages may come from a private index. Which ones cannot be told
    // from this file, so none of them is treated as public, and none is sent anywhere.
    const index = /(?:^|\s)(?:-i|--index-url|--extra-index-url|-f|--find-links)(?:\s+|=)(\S+)/.exec(line);
    if (index && !/^https:\/\/(?:pypi\.org|files\.pythonhosted\.org)\//.test(index[1])) otherIndex = true;
    if (/^(?:-r|--requirement|-c|--constraint)\b/.test(line)) includes = true;
    if (/^(-r|--requirement|-c|--constraint|-e|--editable|-i|--index-url|--extra-index-url|-f|--find-links|--hash)\b/.test(line) || /^(git\+|https?:|file:|\.{0,2}\/)/.test(line) || / @ /.test(line)) { loose.push(line.split(/\s/).slice(0, 2).join(' ')); continue; }
    const m = /^([A-Za-z0-9][A-Za-z0-9._-]*)(\[[^\]]*\])?\s*(===?)\s*([A-Za-z0-9.!+*_-]+)/.exec(line);
    if (m && !m[4].includes('*')) packages.push({ name: m[1].toLowerCase().replace(/[-_.]+/g, '-'), version: m[4], ecosystem: 'PyPI', source: 'PyPI', registry: true, integrity: /--hash=/.test(line) ? 'present' : null, installScript: null, direct: true, dev: null });
    else loose.push(line.split(/[;\s]/)[0]);
  }
  const notes = [];
  if (otherIndex) {
    for (const p of packages) { p.registry = false; p.source = 'an index named in the requirements file'; }
    notes.push('requirements.txt names its own package index, so its packages are not treated as public and are not looked up.');
  } else if (includes) notes.push('requirements.txt includes another file, which may name a private index; only this file was read.');
  return { format: 'requirements.txt', packages, directSpecs: null, loose, notes };
}

export const LOCK_READERS = {
  'package-lock.json': readPackageLock, 'npm-shrinkwrap.json': readPackageLock, 'yarn.lock': readYarnLock, 'pnpm-lock.yaml': readPnpmLock,
  'Cargo.lock': (t) => readTomlLock(t, 'Cargo.lock'), 'uv.lock': (t) => readTomlLock(t, 'uv.lock'), 'poetry.lock': (t) => readTomlLock(t, 'poetry.lock'),
};
export const UNREAD_LOCKS = ['bun.lock', 'bun.lockb', 'Gemfile.lock', 'composer.lock', 'go.sum', 'Pipfile.lock', 'packages.lock.json', 'Package.resolved', 'Podfile.lock', 'pubspec.lock', 'mix.lock', 'gradle.lockfile'];
