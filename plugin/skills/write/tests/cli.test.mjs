import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { analyse, expandPaths, newFindings, run, score, topFixes, DISCLAIMER } from '../scripts/prose.mjs';

const PROSE = fileURLToPath(new URL('../scripts/prose.mjs', import.meta.url));
const CLEAN = 'The importer reads one file at a time. It stops at the first bad row and says which row it was.\n';
const MESSY = "Here's the thing. The importer is a very powerful tool. In conclusion, it works.\n";

function folder() {
  const dir = mkdtempSync(join(tmpdir(), 'prose-test-'));
  mkdirSync(join(dir, 'docs', 'deep'), { recursive: true });
  mkdirSync(join(dir, 'node_modules', 'x'), { recursive: true });
  writeFileSync(join(dir, 'clean.md'), CLEAN);
  writeFileSync(join(dir, 'messy.md'), MESSY);
  writeFileSync(join(dir, 'docs', 'a.txt'), CLEAN);
  writeFileSync(join(dir, 'docs', 'deep', 'b.mdx'), MESSY);
  writeFileSync(join(dir, 'docs', 'skip.js'), 'very');
  writeFileSync(join(dir, 'node_modules', 'x', 'readme.md'), MESSY);
  return dir;
}

test('exit codes: 0 clean, 1 findings, 2 usage', () => {
  const cwd = folder();
  assert.equal(run(['clean.md'], { cwd }).code, 0);
  assert.equal(run(['messy.md'], { cwd }).code, 1);
  assert.equal(run(['--nope'], { cwd }).code, 2);
  assert.equal(run(['missing.md'], { cwd }).code, 2);
  assert.equal(run(['--only', 'not-a-rule', 'clean.md'], { cwd }).code, 2);
  assert.equal(run([], { cwd, stdin: '' }).code, 2);
  assert.equal(run(['--help']).code, 0);
});

test('the report leads with three fixes and states what the score is not', () => {
  const cwd = folder();
  const { stdout } = run(['messy.md'], { cwd });
  assert.ok(stdout.includes(DISCLAIMER));
  assert.match(stdout, /Never use it to claim a text was or was not written by a person/);
  assert.match(stdout, /Fix first\n\s+1\. .+\n\s+2\. .+\n\s+3\. /);
  assert.match(stdout, /Formula score \d+\/100 = 100 - /);
  assert.match(stdout, /line 1 +"Here's the thing"/);
  assert.ok(stdout.indexOf('Fix first') < stdout.indexOf('Formula patterns.'));
});

test('stdin, --json, --only, --skip and --max', () => {
  const json = JSON.parse(run(['--json'], { stdin: MESSY }).stdout);
  assert.equal(json.tool, 'prose');
  assert.equal(json.note, DISCLAIMER);
  assert.equal(json.files[0].file, '(stdin)');
  const rules = json.files[0].findings.map((f) => f.rule);
  assert.deepEqual([...new Set(rules)].sort(), ['intensifier', 'sales-language', 'staged-opener', 'summary-closer']);
  assert.equal(json.files[0].score.parts.length, 4);
  assert.equal(json.files[0].fixFirst.length, 3);

  const only = JSON.parse(run(['--json', '--only', 'intensifier,sales-language'], { stdin: MESSY }).stdout);
  assert.deepEqual(only.files[0].findings.map((f) => f.rule), ['intensifier', 'sales-language']);
  const skip = JSON.parse(run(['--json', '--skip', 'intensifier,sales-language'], { stdin: MESSY }).stdout);
  assert.deepEqual(skip.files[0].findings.map((f) => f.rule).sort(), ['staged-opener', 'summary-closer']);

  const many = 'It is very good. It is very bad. It is very odd. It is very new.\n';
  assert.match(run(['--max', '2', '--only', 'intensifier'], { stdin: many }).stdout, /and 2 more/);
  assert.doesNotMatch(run(['--max', '0', '--only', 'intensifier'], { stdin: many }).stdout, /more \(--max/);
});

test('folders and globs: only text files, never node_modules', () => {
  const cwd = folder();
  const rel = (list) => list.map((f) => f.slice(cwd.length + 1).split('\\').join('/'));
  assert.deepEqual(rel(expandPaths(['.'], cwd)), ['clean.md', 'docs/a.txt', 'docs/deep/b.mdx', 'messy.md']);
  assert.deepEqual(rel(expandPaths(['docs/**/*.mdx'], cwd)), ['docs/deep/b.mdx']);
  assert.deepEqual(rel(expandPaths(['*.md'], cwd)), ['clean.md', 'messy.md']);
  const out = run(['docs'], { cwd });
  assert.equal(out.code, 1);
  assert.match(out.stdout, /2 files, /);
});

test('baseline: only findings that are new are reported, and moved text is not new', () => {
  const cwd = folder();
  const before = "Some notes first.\n\nHere's the thing. The importer is very quick.\n";
  writeFileSync(join(cwd, 'draft.md'), before);
  writeFileSync(join(cwd, 'base.json'), run(['--json', 'draft.md'], { cwd }).stdout);

  // Same findings on different lines: nothing new.
  writeFileSync(join(cwd, 'draft.md'), `A new first paragraph that is clean.\n\n${before}`);
  const moved = run(['--baseline', 'base.json', 'draft.md'], { cwd });
  assert.equal(moved.code, 0);
  assert.match(moved.stdout, /0 new findings \(2 before, 2 now\)/);
  assert.match(moved.stdout, /Nothing new/);

  // One finding removed, one added: only the added one is listed.
  writeFileSync(join(cwd, 'draft.md'), 'Some notes first.\n\nThe importer is very quick. In conclusion, it is a seamless tool.\n');
  const added = run(['--baseline', 'base.json', 'draft.md'], { cwd });
  assert.equal(added.code, 1);
  assert.match(added.stdout, /2 new findings \(2 before, 3 now\)/);
  assert.match(added.stdout, /"In conclusion,"/);
  assert.match(added.stdout, /"seamless"/);
  assert.doesNotMatch(added.stdout, /line \d+ +"very"/);
  const json = JSON.parse(run(['--json', '--baseline', 'base.json', 'draft.md'], { cwd }).stdout);
  assert.deepEqual(json.baseline.new.map((f) => f.rule).sort(), ['sales-language', 'summary-closer']);

  assert.equal(run(['--baseline', 'clean.md', 'draft.md'], { cwd }).code, 2);
});

test('newFindings: an old finding whose counts changed is not new; a second one is', () => {
  const openers = (n) => Array.from({ length: n }, (_, i) => `We moved the ${['red', 'blue', 'green', 'grey', 'pink'][i]} team${' today'.repeat(i)}.`).join(' ');
  const cases = [
    ['repeated-openers', openers(4), openers(3)],
    ['inconsistent-terms', 'Open the folder. Name the folder. Copy the directory. List the directory. Move the directory.', 'Open the folder. Name the folder. Lock the folder. Copy the directory. List the directory.'],
    ['numeral-style', 'We sent two or three files. We kept 4 or 5 or 6 boxes.', 'We sent two or three or four files. We kept 4 or 5 boxes.'],
    ['bold-label-list', '- **Speed:** quick.\n- **Safety:** kept.\n- **Cost:** free.\n- **Size:** small.', '- **Safety:** kept.\n- **Cost:** free.\n- **Size:** small.'],
  ];
  for (const [rule, before, after] of cases) {
    const [a, b] = [before, after].map((t) => analyse(t, { only: [rule] }).findings);
    assert.ok(a.length && b.length, rule);
    assert.notEqual(a[0].text, b[0].text, rule);
    assert.deepEqual(newFindings(b, a), [], rule);
  }
  const once = analyse(openers(3), { only: ['repeated-openers'] }).findings;
  const twice = analyse(`${openers(3)}\n\n${openers(4)}`, { only: ['repeated-openers'] }).findings;
  assert.equal(newFindings(twice, once).length, 1);
});

test('newFindings counts repeats: a second "very" is new when the baseline had one', () => {
  const a = analyse('It is very good.').findings;
  const b = analyse('It is very good. It is very bad.').findings;
  assert.equal(newFindings(b, a).length, 1);
  assert.equal(newFindings(a, b).length, 0);
});

test('score: transparent parts, capped, and unaffected by questions and notes', () => {
  const clean = analyse(CLEAN);
  assert.equal(clean.score.total, 100);
  const messy = analyse(MESSY);
  const sum = messy.score.parts.reduce((a, p) => a + p.penalty, 0);
  assert.equal(messy.score.total, Math.round(100 - sum));
  assert.deepEqual(messy.score.parts.map((p) => p.id), ['formula', 'words', 'plain', 'rhythm']);
  for (const p of messy.score.parts) assert.ok(p.penalty <= p.cap);
  // 2 formula findings in a text counted as 500 words: 5 x 2 / 0.5 = 20.
  assert.equal(messy.score.parts[0].penalty, 20);
  const notes = analyse('The form was sent to the DSAR team. The file was deleted.');
  assert.ok(notes.findings.length >= 2);
  assert.equal(notes.score.total, 100);
  assert.equal(score(clean.stats, []).note, DISCLAIMER);
});

test('topFixes ranks by how much a reader notices, not by raw count', () => {
  const { findings } = analyse("Here's the thing. It is very, very, very good.");
  assert.equal(topFixes(findings)[0].rule, 'staged-opener');
});

test('the command works as a process, with a file and with a pipe', () => {
  const cwd = folder();
  const file = spawnSync(process.execPath, [PROSE, 'messy.md'], { cwd, encoding: 'utf8' });
  assert.equal(file.status, 1);
  assert.match(file.stdout, /Fix first/);
  const pipe = spawnSync(process.execPath, [PROSE, '--only', 'intensifier', '--max', '1'], { cwd, input: MESSY, encoding: 'utf8' });
  assert.equal(pipe.status, 1);
  assert.match(pipe.stdout, /\(stdin\)/);
  const usage = spawnSync(process.execPath, [PROSE, '--max'], { cwd, encoding: 'utf8' });
  assert.equal(usage.status, 2);
  const rules = spawnSync(process.execPath, [PROSE, '--list-rules'], { cwd, encoding: 'utf8' });
  assert.equal(rules.status, 0);
  assert.match(rules.stdout, /denied-contrast/);
});

test('performance: a 50,000-word file is analysed in well under three seconds', () => {
  const para = [
    'The importer reads one file at a time and stops at the first bad row, which it names in the log.',
    "Here's the thing: it is not a tool, but a partner, and studies show that teams love it.",
    'We utilize a seamless, robust and powerful pipeline in order to deliver clarity, consistency, and confidence.',
    'There are checks that run every night \u2014 they were added last year \u2014 and each one is reported.',
    'Ultimately, the decision was made to conduct a review of the API, the SDK and the `config` file at https://example.com/x.',
  ].join(' ');
  const blocks = [];
  let words = 0;
  for (let i = 0; words < 50000; i++) {
    blocks.push(i % 9 === 0 ? `## Section ${i}\n\n- First point about item ${i}.\n- Second point.\n` : para);
    words += i % 9 === 0 ? 10 : 85;
  }
  const source = blocks.join('\n\n');
  analyse(source.slice(0, 5000)); // warm up
  const start = performance.now();
  const result = analyse(source);
  const ms = performance.now() - start;
  assert.ok(result.stats.words >= 50000, `${result.stats.words} words`);
  assert.ok(result.findings.length > 1000);
  assert.ok(ms < 3000, `took ${Math.round(ms)} ms`);
});
