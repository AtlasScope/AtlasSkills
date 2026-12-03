import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const script = (name) => fileURLToPath(new URL(`../scripts/${name}`, import.meta.url));

export function tempFile(name, content) {
  const dir = mkdtempSync(join(tmpdir(), 'traction-test-'));
  const path = join(dir, name);
  writeFileSync(path, content);
  return { dir, path, listing: () => readdirSync(dir) };
}

export function run(name, args, opts = {}) {
  const r = spawnSync(process.execPath, [script(name), ...args], { encoding: 'utf8', ...opts });
  return { code: r.status, out: r.stdout, err: r.stderr };
}
