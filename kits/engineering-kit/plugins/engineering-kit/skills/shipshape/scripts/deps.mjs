#!/usr/bin/env node
// Dependency report read from manifests and lockfiles. Installs nothing and runs no package code.
// Offline it reports what the files themselves show. With --online it asks OSV for known
// vulnerabilities and the npm registry for deprecated, outdated and long-unreleased packages.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { UsageError, parseArgs, runCli, finding, plural } from './lib/cli.mjs';
import { LOCK_READERS, UNREAD_LOCKS, readRequirements } from './lib/lockfiles.mjs';

const USAGE = `Usage: node deps.mjs [DIR] [--online] [--abandoned-years 2] [--max-registry 60]
                     [--max-advisories 40] [--timeout-seconds 20] [--json]

  DIR                  Project folder. Default: the current folder. Nested projects are found too.
  --online             Send package names and versions to api.osv.dev (all public-registry packages)
                       and names to registry.npmjs.org (direct npm dependencies). Nothing else leaves
                       the machine; packages from private or non-registry sources are never sent.
  --abandoned-years N  A package whose newest release is older than this is listed as long unreleased.
  --max-registry N     Most direct npm packages to look up. --max-advisories N: most advisories to describe.
Reads package-lock.json, npm-shrinkwrap.json, yarn.lock, pnpm-lock.yaml, Cargo.lock, uv.lock, poetry.lock
and requirements*.txt. Offline unless --online. Exit 0 when it ran, 2 on bad input.`;

const SKIP_DIRS = new Set(['node_modules', '.git', 'vendor', 'dist', 'build', 'out', '.next', 'target', '.venv', 'venv', '__pycache__', '.worktrees', '.artifacts', 'coverage', '.turbo', '.cache']);

function findProjects(root) {
  const projects = new Map();
  const walk = (dir, depth) => {
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    const names = entries.filter((e) => e.isFile()).map((e) => e.name);
    const interesting = names.filter((n) => n in LOCK_READERS || UNREAD_LOCKS.includes(n) || n === 'package.json' || /^requirements[^/]*\.txt$/.test(n) || ['pyproject.toml', 'Cargo.toml'].includes(n));
    if (interesting.length) projects.set(dir, interesting);
    if (depth >= 5) return;
    for (const e of entries) if (e.isDirectory() && !SKIP_DIRS.has(e.name) && !(e.name.startsWith('.') && e.name !== '.')) walk(join(dir, e.name), depth + 1);
  };
  walk(root, 0);
  return projects;
}

const cmpVersion = (a, b) => {
  const pa = String(a).split(/[.+-]/).map((x) => (/^\d+$/.test(x) ? Number(x) : x));
  const pb = String(b).split(/[.+-]/).map((x) => (/^\d+$/.test(x) ? Number(x) : x));
  for (let i = 0; i < 3; i++) { const x = pa[i] ?? 0; const y = pb[i] ?? 0; if (x !== y) return typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y)); }
  return 0;
};
const major = (v) => Number(String(v).split('.')[0]) || 0;

async function fetchJson(url, options, timeoutMs) {
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs), headers: { 'user-agent': 'dependency-report', accept: 'application/json', ...(options?.headers || {}) } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function pool(items, size, fn) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) { const i = next++; try { results[i] = { ok: await fn(items[i]) }; } catch (err) { results[i] = { error: err.name === 'TimeoutError' ? 'timed out' : err.message }; } }
  }));
  return results;
}

async function main(argv) {
  const opt = parseArgs(argv, { online: 'boolean', 'abandoned-years': 'number', 'max-registry': 'number', 'max-advisories': 'number', 'timeout-seconds': 'number', json: 'boolean' });
  if (opt._.length > 1) throw new UsageError('Give one project folder.');
  const root = resolve(opt._[0] || process.cwd());
  if (!existsSync(root) || !statSync(root).isDirectory()) throw new UsageError(`${root} is not a folder.`);
  const years = opt['abandoned-years'] ?? 2;
  const timeoutMs = (opt['timeout-seconds'] ?? 20) * 1000;
  const findings = []; const notChecked = [];
  const add = (...a) => finding(findings, ...a);
  const rel = (dir, name) => relative(root, join(dir, name)) || name;

  const projects = findProjects(root);
  const all = []; const lockSummaries = [];
  const g = { drift: [], noLock: [], multiLock: [], outside: [], http: [], noIntegrity: [], weakIntegrity: [], scripts: [], loose: [], looseSpecs: [], dupes: [] };
  for (const [dir, names] of projects) {
    const here = [];
    const jsLocks = names.filter((n) => ['package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lock', 'bun.lockb'].includes(n));
    if (jsLocks.length > 1) g.multiLock.push(`${relative(root, dir) || 'top level'}: ${jsLocks.join(', ')}`);
    for (const n of names.filter((x) => UNREAD_LOCKS.includes(x))) notChecked.push(`${rel(dir, n)}: this lockfile format is not read by this script.`);
    let pkg = null;
    if (names.includes('package.json')) { try { pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')); } catch { notChecked.push(`${rel(dir, 'package.json')}: not valid JSON.`); } }
    const wanted = pkg ? { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.optionalDependencies } : {};
    for (const n of names.filter((x) => x in LOCK_READERS)) {
      let lock;
      try { lock = LOCK_READERS[n](readFileSync(join(dir, n), 'utf8')); } catch (err) { notChecked.push(`${rel(dir, n)}: could not be read (${err.message.split('\n')[0]}).`); continue; }
      const file = rel(dir, n);
      lockSummaries.push({ file, format: lock.format, packages: lock.packages.length });
      for (const note of lock.notes) notChecked.push(`${file}: ${note}`);
      for (const p of lock.packages) { p.file = file; here.push(p); }
      if (pkg) {
        if (lock.directSpecs) {
          for (const [name, spec] of Object.entries(wanted)) {
            if (!(name in lock.directSpecs)) g.drift.push(`${file}: package.json asks for ${name}@${spec}; the lockfile has no entry for it`);
            else if (lock.directSpecs[name] !== null && lock.directSpecs[name] !== spec) g.drift.push(`${file}: package.json asks for ${name}@${spec}; the lockfile was made for ${name}@${lock.directSpecs[name]}`);
          }
          for (const name of Object.keys(lock.directSpecs)) if (!(name in wanted)) g.drift.push(`${file}: the lockfile lists ${name} as a direct dependency; package.json no longer does`);
        } else if (lock.specs) {
          for (const [name, spec] of Object.entries(wanted)) {
            if (/^(workspace|file|link|portal):/.test(spec)) continue;
            if (!lock.specs.has(`${name}@${spec}`)) g.drift.push(`${file}: package.json asks for ${name}@${spec}; the lockfile has no entry for that request`);
          }
          const names2 = new Set(lock.packages.map((p) => p.name));
          for (const p of lock.packages) p.direct = p.name in wanted && names2.has(p.name);
        }
      }
    }
    if (pkg && jsLocks.length === 0 && Object.keys(wanted).length && !pkg.workspaces && !hasLockAbove(dir, root)) g.noLock.push(`${rel(dir, 'package.json')} (${plural(Object.keys(wanted).length, 'dependency', 'dependencies')})`);
    for (const [name, spec] of Object.entries(wanted)) {
      if (typeof spec !== 'string') continue;
      if (spec === '*' || spec === '' || spec === 'latest' || /^x(\.|$)/i.test(spec) || /^>=?\s*[\d.]+$/.test(spec)) g.looseSpecs.push(`${rel(dir, 'package.json')}: ${name}@"${spec}" accepts any future version`);
    }
    for (const n of names.filter((x) => /^requirements[^/]*\.txt$/.test(x))) {
      const req = readRequirements(readFileSync(join(dir, n), 'utf8'));
      lockSummaries.push({ file: rel(dir, n), format: req.format, packages: req.packages.length });
      for (const p of req.packages) { p.file = rel(dir, n); here.push(p); }
      if (req.loose.length) g.loose.push(`${rel(dir, n)}: ${plural(req.loose.length, 'line')} not pinned to one version (${req.loose.slice(0, 6).join(', ')}${req.loose.length > 6 ? ', ...' : ''})`);
    }
    all.push(...here);
  }

  const versions = new Map();
  for (const p of all) {
    if (p.registry === false && !p.bundled) (/^http:\/\//.test(p.source || '') ? g.http : g.outside).push(`${p.name}@${p.version} from ${p.source} (${p.file})`);
    if (p.ecosystem === 'npm' && p.registry && !p.bundled) {
      if (!p.integrity) g.noIntegrity.push(`${p.name}@${p.version} (${p.file})`);
      else if (/^sha1-/.test(p.integrity)) g.weakIntegrity.push(`${p.name}@${p.version} (${p.file})`);
    }
    if (p.installScript) g.scripts.push(`${p.name}@${p.version}${p.direct ? ', direct' : ''} (${p.file})`);
    const k = `${p.file}|${p.name}`;
    if (!versions.has(k)) versions.set(k, new Set());
    versions.get(k).add(p.version);
  }
  for (const [k, set] of versions) if (set.size >= 3) g.dupes.push(`${k.split('|')[1]}: ${set.size} versions (${[...set].sort(cmpVersion).join(', ')}) in ${k.split('|')[0]}`);

  if (g.drift.length) add('high', 'lockfile-drift', `The lockfile and package.json disagree: ${g.drift.length}`, 'What was tested locally is not what a clean install produces. `npm ci` stops with an error when the two do not match.', g.drift);
  if (g.http.length) add('high', 'insecure-source', `${plural(g.http.length, 'package')} downloaded over plain http`, 'Anyone on the network path can swap the contents.', g.http);
  if (g.noLock.length) add('medium', 'no-lockfile', `${plural(g.noLock.length, 'manifest')} with dependencies and no lockfile`, 'Each install picks the newest versions the ranges allow, so two installs can differ.', g.noLock);
  if (g.multiLock.length) add('medium', 'several-lockfiles', 'More than one package manager\'s lockfile in the same folder', 'Only one is used on install. The other goes stale and misleads.', g.multiLock);
  if (g.outside.length) add('medium', 'outside-registry', `${plural(g.outside.length, 'package')} from outside the public registry`, 'Git URLs, tarballs and private registries. Vulnerability databases do not cover them and they are never sent anywhere by --online.', g.outside);
  if (g.noIntegrity.length) add('medium', 'no-integrity', `${plural(g.noIntegrity.length, 'registry package')} with no integrity hash in the lockfile`, 'Nothing checks that the download matches what was locked.', g.noIntegrity);
  if (g.loose.length) add('medium', 'unpinned-requirements', 'Python requirements not pinned to exact versions', null, g.loose);
  if (g.looseSpecs.length) add('low', 'open-ranges', `${plural(g.looseSpecs.length, 'dependency', 'dependencies')} declared with an open-ended range`, 'The lockfile holds the version for now; the next lockfile refresh can jump a major version.', g.looseSpecs);
  if (g.weakIntegrity.length) add('low', 'sha1-integrity', `${plural(g.weakIntegrity.length, 'package')} locked with a SHA-1 hash only`, null, g.weakIntegrity);
  if (g.scripts.length) add('low', 'install-scripts', `${plural(g.scripts.length, 'package')} ${g.scripts.length === 1 ? 'runs' : 'run'} a script on install`, 'Install scripts run with the installing user\'s access. Usually a native build; worth knowing which.', g.scripts);
  if (g.dupes.length) add('info', 'duplicate-versions', `${plural(g.dupes.length, 'package')} present in three or more versions`, null, g.dupes);
  if (projects.size === 0 || lockSummaries.length === 0 && g.noLock.length === 0) notChecked.push('No manifest or lockfile this script reads was found under this folder.');

  // Network part. Only public-registry packages are sent.
  const facts = { lockfiles: lockSummaries, packages: all.length, direct: all.filter((p) => p.direct).length, online: Boolean(opt.online) };
  if (!opt.online) {
    notChecked.push('Known vulnerabilities, deprecated packages, packages with newer versions, packages with no recent release. All need --online; nothing in a lockfile records them.');
  } else {
    const unique = new Map();
    for (const p of all) {
      if (!p.registry || !p.version || p.bundled) continue;
      const k = `${p.ecosystem}|${p.name}|${p.version}`;
      const seen = unique.get(k);
      // The same version locked in several files is looked up once and reported against all of them.
      if (seen) { seen.files.add(p.file); seen.direct = seen.direct || p.direct; } else unique.set(k, { ...p, files: new Set([p.file]) });
    }
    const list = [...unique.values()];
    facts.sentToOsv = list.length;
    let vulnerable = []; let osvOk = true;
    try {
      for (let i = 0; i < list.length; i += 500) {
        const chunk = list.slice(i, i + 500);
        let queries = chunk.map((p) => ({ package: { name: p.name, ecosystem: p.ecosystem }, version: p.version }));
        let owners = chunk;
        for (let page = 0; queries.length && page < 5; page++) {
          const body = await fetchJson('https://api.osv.dev/v1/querybatch', { method: 'POST', body: JSON.stringify({ queries }), headers: { 'content-type': 'application/json' } }, timeoutMs * 2);
          const more = []; const moreOwners = [];
          (body.results || []).forEach((r, j) => {
            for (const v of r.vulns || []) vulnerable.push({ pkg: owners[j], id: v.id });
            if (r.next_page_token) { more.push({ ...queries[j], page_token: r.next_page_token }); moreOwners.push(owners[j]); }
          });
          queries = more; owners = moreOwners;
        }
      }
    } catch (err) { osvOk = false; notChecked.push(`Known vulnerabilities: the request to api.osv.dev failed (${err.name === 'TimeoutError' ? 'timed out' : err.message}).`); }
    if (osvOk) {
      const ids = [...new Set(vulnerable.map((v) => v.id))];
      const maxAdv = Math.floor(opt['max-advisories'] ?? 40);
      const details = new Map();
      const fetched = await pool(ids.slice(0, maxAdv), 6, (id) => fetchJson(`https://api.osv.dev/v1/vulns/${encodeURIComponent(id)}`, {}, timeoutMs));
      fetched.forEach((r, i) => { if (r.ok) details.set(ids[i], r.ok); });
      const live = vulnerable.filter((v) => !details.get(v.id)?.withdrawn);
      const byPkg = new Map();
      for (const v of live) { const k = `${v.pkg.name}@${v.pkg.version}`; if (!byPkg.has(k)) byPkg.set(k, { pkg: v.pkg, ids: [] }); byPkg.get(k).ids.push(v.id); }
      const items = [];
      for (const [k, { pkg, ids: vids }] of byPkg) {
        const parts = vids.map((id) => {
          const d = details.get(id);
          if (!d) return id;
          const fixed = new Set();
          for (const a of d.affected || []) if (a.package?.name?.toLowerCase() === pkg.name.toLowerCase()) for (const r of a.ranges || []) for (const e of r.events || []) if (e.fixed && r.type !== 'GIT') fixed.add(e.fixed);
          const label = typeof d.database_specific?.severity === 'string' ? `${d.database_specific.severity.toLowerCase()}, ` : '';
          const newer = [...fixed].filter((f) => cmpVersion(f, pkg.version) > 0).sort(cmpVersion);
          return `${id} (${label}${(d.summary || 'no summary').slice(0, 90)}${newer.length ? `; fixed in ${newer.join(' or ')}` : '; no fixed version listed'})`;
        });
        items.push(`${k}${pkg.direct ? ', direct' : pkg.direct === false ? ', indirect' : ''} in ${[...pkg.files].join(' and ')}: ${parts.join('; ')}`);
      }
      if (items.length) add('high', 'known-vulnerabilities', `${plural(byPkg.size, 'locked package version')} with published vulnerabilities (${plural(new Set(live.map((v) => v.id)).size, 'advisory', 'advisories')})`, 'From OSV for the exact locked versions. Whether the vulnerable code is reached in this project is not something a lookup can tell.', items.sort());
      facts.vulnerablePackages = byPkg.size;
      if (ids.length > maxAdv) notChecked.push(`Details for ${ids.length - maxAdv} of ${ids.length} advisories (raise --max-advisories). Their ids are listed without summaries.`);
      const failed = fetched.filter((r) => r.error).length;
      if (failed) notChecked.push(`Details for ${plural(failed, 'advisory', 'advisories')}: the lookup failed.`);
    }

    const direct = [...new Map(all.filter((p) => p.ecosystem === 'npm' && p.registry && p.direct).map((p) => [p.name, p])).values()];
    const maxReg = Math.floor(opt['max-registry'] ?? 60);
    const looked = direct.slice(0, maxReg);
    facts.sentToNpm = looked.length;
    const metas = await pool(looked, 6, (p) => fetchJson(`https://registry.npmjs.org/${encodeURIComponent(p.name).replace(/^%40/, '@')}`, {}, timeoutMs));
    const deprecated = []; const behind = []; const quiet = []; let regFailed = 0;
    metas.forEach((r, i) => {
      const p = looked[i];
      if (!r.ok) { regFailed++; return; }
      const meta = r.ok;
      const latest = meta['dist-tags']?.latest;
      const msg = meta.versions?.[p.version]?.deprecated;
      if (msg) deprecated.push(`${p.name}@${p.version}: ${String(msg).slice(0, 140)}`);
      if (latest && major(latest) > major(p.version)) behind.push(`${p.name}: locked ${p.version}, latest ${latest} (${major(latest) - major(p.version)} major ${major(latest) - major(p.version) === 1 ? 'version' : 'versions'} behind)`);
      const when = latest && meta.time?.[latest];
      if (when && Date.now() - new Date(when) > years * 365.25 * 86400000) quiet.push(`${p.name}: newest release ${latest} was published ${String(when).slice(0, 10)}`);
    });
    if (deprecated.length) add('medium', 'deprecated', `${plural(deprecated.length, 'direct dependency', 'direct dependencies')} locked at a version its publisher has deprecated`, null, deprecated);
    if (quiet.length) add('medium', 'long-unreleased', `${plural(quiet.length, 'direct dependency', 'direct dependencies')} with no release in ${years} years or more`, 'Possibly abandoned, possibly finished. A long gap means fixes are unlikely to arrive quickly if a problem is found.', quiet);
    if (behind.length) add('low', 'major-behind', `${plural(behind.length, 'direct dependency', 'direct dependencies')} behind the latest major version`, 'A major version is where a publisher is allowed to break things, so each of these is a planned piece of work.', behind);
    if (regFailed) notChecked.push(`npm registry details for ${plural(regFailed, 'package')}: the lookup failed.`);
    if (direct.length > maxReg) notChecked.push(`npm registry details for ${direct.length - maxReg} direct dependencies beyond the first ${maxReg} (raise --max-registry).`);
    notChecked.push('Deprecated, outdated and long-unreleased status for indirect dependencies and for packages outside npm.', 'Whether a vulnerable function is called by this project.');
  }
  notChecked.push('Licences of dependencies.', 'Whether the installed node_modules or virtual environment matches the lockfile: nothing installed was read.');

  const summary = [`${plural(lockSummaries.length, 'lockfile or requirements file')} read, ${plural(all.length, 'package entry', 'package entries')}${facts.direct ? `, ${facts.direct} direct` : ''}.`];
  for (const l of lockSummaries) summary.push(`  ${l.file}: ${l.format}, ${plural(l.packages, 'package')}.`);
  if (opt.online) summary.push(`Sent ${plural(facts.sentToOsv, 'package name and version', 'package names and versions')} to api.osv.dev and ${plural(facts.sentToNpm, 'package name')} to registry.npmjs.org.`);
  return { tool: 'Dependency report', target: root, summary, findings, facts, notChecked };
}

function hasLockAbove(dir, root) {
  for (let d = resolve(dir, '..'); d.startsWith(root); d = resolve(d, '..')) {
    if (['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lock', 'bun.lockb'].some((n) => existsSync(join(d, n)))) return true;
    if (d === root) break;
  }
  return false;
}

if (process.argv[1]?.endsWith('deps.mjs')) runCli(main, USAGE);
