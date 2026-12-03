import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkAgentDoc } from '../scripts/check-agent-doc.mjs';

const script = fileURLToPath(new URL('../scripts/check-agent-doc.mjs', import.meta.url));

function repo(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'method-doc-'));
  for (const [name, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), body);
  }
  return dir;
}
const kinds = (r, level) => r.findings.filter((f) => !level || f.level === level).map((f) => f.kind);

test('a doc whose paths and commands all exist has no problems', () => {
  const dir = repo({
    'AGENTS.md': '# Shop\n\n- Entry point: `src/index.js`.\n- See [notes](docs/notes.md).\n\n```bash\nnpm run build\nmake ship\nnode scripts/seed.mjs\n```\n',
    'src/index.js': '',
    'docs/notes.md': '',
    'scripts/seed.mjs': '',
    'package.json': '{"scripts":{"build":"x"}}',
    Makefile: 'ship:\n\techo ok\n',
  });
  assert.deepEqual(checkAgentDoc(path.join(dir, 'AGENTS.md'), { root: dir }).findings, []);
});

test('missing paths, link targets and script files are problems', () => {
  const dir = repo({ 'AGENTS.md': '- Deploy with `scripts/deploy.sh`.\n- [Design](docs/DESIGN.md)\n\n```\nnode tools/gen.mjs --all\n```\n' });
  const r = checkAgentDoc(path.join(dir, 'AGENTS.md'), { root: dir });
  const missing = r.findings.filter((f) => f.kind === 'missing-path' && f.level === 'problem').map((f) => f.message);
  assert.equal(missing.length, 3);
  assert.match(missing.join('\n'), /scripts\/deploy\.sh/);
  assert.match(missing.join('\n'), /docs\/DESIGN\.md/);
  assert.match(missing.join('\n'), /tools\/gen\.mjs/);
});

test('a command written as "path arguments" has its path checked', () => {
  const dir = repo({ 'AGENTS.md': '| `scripts/check.mjs <file>` | checks |\n| `scripts/gone.mjs <file> [--flag]` | gone |\n', 'scripts/check.mjs': '' });
  const r = checkAgentDoc(path.join(dir, 'AGENTS.md'), { root: dir });
  assert.deepEqual(r.findings.map((f) => f.message), ['`scripts/gone.mjs` does not exist']);
});

test('a skill reference file may name paths relative to the skill folder', () => {
  const dir = repo({
    'skills/demo/SKILL.md': '---\nname: demo\ndescription: A demo.\n---\nRead `references/how.md`.\n',
    'skills/demo/references/how.md': 'Run `node scripts/tool.mjs <file>` and `node scripts/absent.mjs`.\n',
    'skills/demo/scripts/tool.mjs': '',
  });
  const r = checkAgentDoc(path.join(dir, 'skills/demo/references/how.md'), { root: dir });
  assert.deepEqual(r.findings.map((f) => f.message), ['`scripts/absent.mjs` does not exist']);
});

test('missing npm scripts and make targets are problems', () => {
  const dir = repo({ 'AGENTS.md': 'Run `npm run lint` then `npm run build`.\n\n```\nmake release\n```\n', 'package.json': '{"scripts":{"build":"x"}}' });
  const r = checkAgentDoc(path.join(dir, 'AGENTS.md'), { root: dir });
  const cmds = r.findings.filter((f) => f.kind === 'missing-command').map((f) => f.message);
  assert.equal(cmds.length, 2);
  assert.match(cmds[0], /lint/);
  assert.match(cmds[1], /Makefile/);
});

test('placeholders, URLs, globs, branch names and examples are not treated as paths', () => {
  const dir = repo({ 'AGENTS.md': 'Use `skills/<name>/SKILL.md`, `https://x.dev/a.md`, `src/**/*.ts`, `origin/main`, `application/json`.\nName tests after the ticket, such as `checkout-142.test.js`.\nType `/deploy` and follow the target repo\'s `AGENTS.md` or `CLAUDE.md`.\n' });
  assert.deepEqual(checkAgentDoc(path.join(dir, 'AGENTS.md'), { root: dir }).findings, []);
});

test('absolute paths are noted and never checked; paths that leave the root are not followed', () => {
  const dir = repo({ 'sub/AGENTS.md': 'Settings: `/etc/hosts` and `../../outside.md`.\n' });
  const r = checkAgentDoc(path.join(dir, 'sub', 'AGENTS.md'), { root: path.join(dir, 'sub') });
  assert.deepEqual(kinds(r).sort(), ['absolute-path', 'outside-root']);
  assert.equal(kinds(r, 'problem').length, 0);
});

test('opposite rules about the same thing are flagged as a possible contradiction', () => {
  const dir = repo({ 'AGENTS.md': '- Always run the full test suite before committing.\n- Use pnpm.\n- Never run the full test suite before committing; CI runs it.\n- Never use npm.\n' });
  const r = checkAgentDoc(path.join(dir, 'AGENTS.md'), { root: dir });
  const c = r.findings.filter((f) => f.kind === 'contradiction');
  assert.equal(c.length, 1);
  assert.equal(c[0].line, 3);
});

test('a repeated rule is noted once; different rules are not', () => {
  const dir = repo({ 'AGENTS.md': '- Keep pull requests small and focused on one change.\n- Write a test for each bug fix.\n- Keep pull requests small, and focused on one change.\n' });
  const r = checkAgentDoc(path.join(dir, 'AGENTS.md'), { root: dir });
  assert.deepEqual(kinds(r), ['duplicate']);
});

test('vague words are noted unless the sentence gives a criterion', () => {
  const dir = repo({ 'AGENTS.md': '- Handle errors appropriately.\n- Keep functions reasonably short: under 40 lines.\n- Follow best practices.\n- Replace words like "appropriate" with a test.\n- Source: "Skill authoring best practices". https://x.dev/best-practices\n' });
  const r = checkAgentDoc(path.join(dir, 'AGENTS.md'), { root: dir });
  assert.deepEqual(r.findings.filter((f) => f.kind === 'vague').map((f) => f.line), [1, 3]);
});

test('length: over the soft limit is a note, far over is a problem; SKILL.md counts the body only', () => {
  const body = (n) => Array.from({ length: n }, (_, i) => `Item ${i}.`).join('\n\n');
  const dir = repo({
    'AGENTS.md': body(110),
    'long/AGENTS.md': body(200),
    'skills/demo/SKILL.md': `---\nname: demo\ndescription: A demo.\n---\n${Array.from({ length: 100 }, (_, i) => `Line ${i}x${i}`).join('\n')}\n`,
  });
  const length = (file) => checkAgentDoc(path.join(dir, file), { root: dir }).findings.find((f) => f.kind === 'length');
  assert.equal(length('AGENTS.md').level, 'note');
  assert.equal(length('long/AGENTS.md').level, 'problem');
  assert.equal(checkAgentDoc(path.join(dir, 'AGENTS.md'), { root: dir, maxLines: 400 }).findings.some((f) => f.kind === 'length'), false);
  assert.deepEqual(checkAgentDoc(path.join(dir, 'skills/demo/SKILL.md'), { root: dir }).findings, []);
});

test('SKILL.md frontmatter: name must match the folder and a description must exist', () => {
  const dir = repo({ 'skills/demo/SKILL.md': '---\nname: other\n---\nBody.\n' });
  const r = checkAgentDoc(path.join(dir, 'skills/demo/SKILL.md'), { root: dir });
  assert.deepEqual(kinds(r, 'problem'), ['frontmatter', 'frontmatter']);
});

test('rules in capitals on three or more lines are noted', () => {
  const dir = repo({ 'AGENTS.md': 'IMPORTANT: read this.\n\nYou MUST test.\n\nNEVER push.\n' });
  assert.deepEqual(kinds(checkAgentDoc(path.join(dir, 'AGENTS.md'), { root: dir })), ['emphasis']);
});

test('CLI: exit 1 with problems, 0 when clean, 2 on bad usage, and --json parses', () => {
  const dir = repo({ 'bad.md': 'See `scripts/nope.sh`.\n', 'good.md': 'Nothing to see.\n' });
  assert.equal(spawnSync('node', [script, path.join(dir, 'bad.md'), '--root', dir]).status, 1);
  assert.equal(spawnSync('node', [script, path.join(dir, 'good.md'), '--root', dir]).status, 0);
  assert.equal(spawnSync('node', [script]).status, 2);
  const j = spawnSync('node', [script, path.join(dir, 'bad.md'), '--root', dir, '--json'], { encoding: 'utf8' });
  assert.equal(JSON.parse(j.stdout).findings[0].kind, 'missing-path');
});
