import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compare, compareFacts, extractFacts, renderCompare, run } from '../scripts/compare.mjs';

const BEFORE = `# Quarterly Update For The Team

On 12 March 2026 the Harbour team shipped version 3.1 to 4,200 customers. Revenue rose 18% to $1.2 million.
Maria Okafor said "we finally fixed the importer" and asked everyone to run \`harbour sync --all\`.
Read more at https://example.com/q1 or in [the notes](docs/notes.md). There were three open issues.
`;

test('extractFacts: each kind is found', () => {
  const f = extractFacts(BEFORE);
  assert.deepEqual([...f.date.values()], ['12 March 2026']);
  assert.deepEqual([...f.money.values()], ['$1.2 million']);
  assert.deepEqual([...f.percent.keys()], ['18%']);
  assert.deepEqual([...f.number.keys()].sort(), ['3', '3.1', '4200']);
  assert.deepEqual([...f.url.keys()].sort(), ['docs/notes.md', 'https://example.com/q1']);
  assert.deepEqual([...f.code.keys()], ['harbour sync --all']);
  assert.deepEqual([...f.quote.values()], ['we finally fixed the importer']);
  assert.deepEqual([...f.name.keys()].sort(), ['Harbour', 'Maria Okafor']);
});

test('a faithful rewrite keeps every fact, even reworded and reordered', () => {
  const after = `# Quarterly update

Maria Okafor: "we finally fixed the importer". Run \`harbour sync --all\`.

Harbour 3.1 went to 4,200 customers on 12 March 2026. Revenue is up 18 percent, to $1.2 million.
3 issues are open. Notes: [here](docs/notes.md) and https://example.com/q1.
`;
  const facts = compareFacts(BEFORE, after);
  assert.deepEqual(facts.lost, []);
  assert.deepEqual(facts.altered, []);
  assert.equal(facts.kept, 12);
});

test('lost facts are listed by kind', () => {
  const after = 'The team shipped a new version to customers. Revenue rose. Someone said the importer was fixed.';
  const { lost } = compareFacts(BEFORE, after);
  const kinds = lost.map((f) => f.kind);
  for (const kind of ['number', 'date', 'money', 'percent', 'url', 'code', 'name', 'quote']) {
    assert.ok(kinds.includes(kind), `a lost ${kind} should be reported`);
  }
  assert.equal(lost.length, 12);
});

test('altered facts are paired with what they became', () => {
  const after = BEFORE.replace('18%', '81%').replace('4,200', '4,300').replace('12 March 2026', '13 March 2026')
    .replace('https://example.com/q1', 'https://example.com/q2').replace('Maria Okafor', 'Maria Okafur')
    .replace('we finally fixed the importer', 'we finally fixed the exporter').replace('$1.2 million', '$1.3 million')
    .replace('harbour sync --all', 'harbour sync --some');
  const { lost, altered } = compareFacts(BEFORE, after);
  assert.deepEqual(lost, []);
  const pairs = Object.fromEntries(altered.map((a) => [a.before, a.after]));
  assert.deepEqual(pairs, {
    '4,200': '4,300',
    '12 March 2026': '13 March 2026',
    '$1.2 million': '$1.3 million',
    '18%': '81%',
    'https://example.com/q1': 'https://example.com/q2',
    'harbour sync --all': 'harbour sync --some',
    'Maria Okafor': 'Maria Okafur',
    'we finally fixed the importer': 'we finally fixed the exporter',
  });
});

test('facts the rewrite introduces are listed for checking', () => {
  const { added } = compareFacts('The service was slow.', 'The service was slow for 45 minutes, according to Priya Raman.');
  assert.deepEqual(added.map((f) => `${f.kind}:${f.text}`).sort(), ['name:Priya Raman', 'number:45']);
});

test('title-case headings and sentence starts are not mistaken for names', () => {
  const f = extractFacts('# Why Reviews Matter More\n\nReviews help. Fast reviews help more.\n\n- Bank imports are quick.');
  assert.deepEqual([...f.name.keys()], []);
});

test('compare: metrics, rule counts and added findings', () => {
  const before = "Here's the thing. We utilize 3 servers in order to serve 40% of traffic.";
  const after = 'We use 3 servers to serve 40% of traffic. It is a very seamless setup.';
  const r = compare(before, after);
  assert.deepEqual(r.facts.lost, []);
  const count = Object.fromEntries(r.rules.map((x) => [x.rule, [x.before, x.after]]));
  assert.deepEqual(count['staged-opener'], [1, 0]);
  assert.deepEqual(count['plain-words'], [2, 0]);
  assert.deepEqual(count.intensifier, [0, 1]);
  assert.deepEqual(r.added.map((f) => f.rule).sort(), ['intensifier', 'sales-language']);
  const words = r.metrics.find((m) => m.label === 'Words');
  assert.ok(words.after < words.before + 3);
  const text = renderCompare(r);
  assert.match(text, /Facts: all 2 kept/);
  assert.match(text, /The edit added 2 findings/);
  assert.match(text, /never|Never/);
});

test('command line: exit 0 when faithful, 1 when a fact is lost, 2 on misuse', () => {
  const dir = mkdtempSync(join(tmpdir(), 'compare-test-'));
  writeFileSync(join(dir, 'a.md'), 'We utilize 3 servers in order to serve 40% of traffic.');
  writeFileSync(join(dir, 'good.md'), 'We use 3 servers to serve 40% of traffic.');
  writeFileSync(join(dir, 'bad.md'), 'We use servers to serve most traffic.');
  const good = run(['a.md', 'good.md'], { cwd: dir });
  assert.equal(good.code, 0);
  assert.match(good.stdout, /Nothing lost or altered/);
  const bad = run(['a.md', 'bad.md'], { cwd: dir });
  assert.equal(bad.code, 1);
  assert.match(bad.stdout, /Facts: 2 lost/);
  assert.match(bad.stdout, /Numbers +3/);
  assert.match(bad.stdout, /Percentages +40%/);
  assert.equal(JSON.parse(run(['a.md', 'bad.md', '--json'], { cwd: dir }).stdout).facts.lost.length, 2);
  assert.equal(run(['a.md'], { cwd: dir }).code, 2);
  assert.equal(run(['a.md', 'nope.md'], { cwd: dir }).code, 2);
});

test('a claim in plain words that the edit removed is listed as not carried over', async () => {
  const { droppedSentences } = await import('../scripts/compare.mjs');
  const before = 'Experts agree that teams which review code ship fewer defects. Reviews take about an hour a week.';
  const dropped = droppedSentences(before, 'Reviews take about an hour a week.');
  assert.equal(dropped.length, 1);
  assert.match(dropped[0].text, /fewer defects/);
  assert.equal(droppedSentences(before, 'Teams that review code ship fewer defects. Reviews take about an hour a week.').length, 0);
});
