import { spawnSync } from 'node:child_process';
import { readdirSync, statSync, writeFileSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPlanted, buildClean, plantedRuns, cleanRuns, tempDir } from './fixture.mjs';

export const script = (name) => fileURLToPath(new URL(`../scripts/${name}`, import.meta.url));

export function run(name, args, opts = {}) {
  const r = spawnSync(process.execPath, [script(name), ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

export function runJson(name, args, opts) {
  const r = run(name, [...args, '--json'], opts);
  if (r.code !== 0) throw new Error(`${name} exited ${r.code}: ${r.err}`);
  return JSON.parse(r.out);
}

export const ids = (report, level) => report.findings.filter((f) => !level || f.level === level).map((f) => f.id);
export const get = (report, id) => report.findings.find((f) => f.id === id);
export const has = (finding, re) => finding.items.some((i) => re.test(i));

let built = null;
// One planted repository and one clean control per test process.
export function fixtures() {
  if (built) return built;
  const parent = tempDir();
  const planted = buildPlanted(parent);
  const clean = buildClean(parent);
  const runsPlanted = join(parent, 'runs-planted.json');
  const runsClean = join(parent, 'runs-clean.json');
  writeFileSync(runsPlanted, JSON.stringify(plantedRuns()));
  writeFileSync(runsClean, JSON.stringify(cleanRuns()));
  built = { parent, planted, clean, runsPlanted, runsClean };
  return built;
}

// Every file under a folder, including .git, with size and modification time.
export function snapshot(dir) {
  const out = [];
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else { const s = statSync(p); out.push(`${p} ${s.size} ${s.mtimeMs}`); }
    }
  };
  walk(dir);
  return out.sort().join('\n');
}

// A stand-in `gh` on a private PATH, so --online can be tested with no network.
export function fakeGh(responses) {
  const dir = tempDir('shipshape-gh-');
  const file = join(dir, 'gh');
  writeFileSync(join(dir, 'responses.json'), JSON.stringify(responses));
  writeFileSync(file, `#!/usr/bin/env node
const r = JSON.parse(require('fs').readFileSync(${JSON.stringify(join(dir, 'responses.json'))}, 'utf8'));
const key = process.argv.slice(2, 4).join(' ');
require('fs').appendFileSync(${JSON.stringify(join(dir, 'calls.log'))}, process.argv.slice(2).join(' ') + '\\n');
if (!(key in r)) { console.error('unexpected gh call: ' + key); process.exit(1); }
if (r[key] === 'FAIL') { console.error('gh: not logged in'); process.exit(4); }
process.stdout.write(JSON.stringify(r[key]));
`);
  chmodSync(file, 0o755);
  return { dir, env: { ...process.env, PATH: `${dir}:${process.env.PATH}` }, calls: join(dir, 'calls.log') };
}
