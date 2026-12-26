import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compare, compareFacts, extractFacts, renderCompare, renderGates, run, tightenGates } from '../scripts/compare.mjs';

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

const DENSE = `# Sync notes

## What changed

The panel shows the owner; the date it was last synced; any rows that failed, with the reason; and a retry button.

- \`map\`: clicks from the entry page to every page
- **Speed.** Imports run in the background.

Every report page is built ahead of time and served from the cache to visitors and members alike, which is safe because nothing on those pages depends on who is asking for them at the time.
`;

test('tighten checks: a longer edit, a grown list item and a long sentence are listed, not failed', () => {
  const after = DENSE
    .replace('- `map`: clicks from the entry page to every page', '- `map` is the command that counts the clicks it takes to get from the entry page to every page')
    .replace('The panel shows the owner; the date it was last synced; any rows that failed, with the reason; and a retry button.', 'The panel shows the owner, the date it was last synced, any rows that failed with the reason, and a retry button.');
  const g = tightenGates(DENSE, after);
  assert.equal(g.ok, true);
  assert.deepEqual(g.shape, []);
  assert.equal(g.length.longer, true);
  assert.equal(g.check.grewItems.length, 1);
  assert.equal(g.density.length, 1);
  const text = renderGates(g);
  assert.match(text, /all clear/);
  assert.match(text, /To look at \(not failures\)/);
  assert.doesNotMatch(text, /FAIL|must|Cut \d+ words/);
  const padded = tightenGates('The job runs at night.\n', 'The job, as it happens and as we all well know, runs at night.\n');
  assert.equal(padded.length.ok, false);
  assert.equal(padded.ok, true);
});

test('tighten checks: a grown list item and a 35-word sentence do not make ok false', () => {
  const before = '- Retry: 3 attempts, then queue, admin alert\n';
  const after = '- Retry: 3 attempts, then the job goes to the queue, and an admin alert goes out straight away.\n\nThe importer reads each file in the folder one at a time, checks every row against the schema, skips the ones with no date, logs each skipped row, and writes the rest to the table.\n';
  const g = tightenGates(before, after);
  assert.ok(g.density.some((d) => d.words > 30));
  assert.equal(g.check.grewItems.length, 1);
  assert.equal(g.ok, true);
});

test('tighten checks: a dropped bold label makes ok false', () => {
  const before = '- **Speed.** Imports run in the background.\n';
  const after = '- Imports run in the background.\n';
  const g = tightenGates(before, after);
  assert.equal(g.ok, false);
  assert.deepEqual(g.shape.map((s) => s.what), ['label words']);
  assert.match(g.shape[0].text, /Speed/);
  assert.match(renderGates(g), /NOT CLEAR/);
});

test('tighten checks: a split that keeps the shape and adds no words is clear', () => {
  const after = DENSE
    .replace('The panel shows the owner; the date it was last synced; any rows that failed, with the reason; and a retry button.', 'The panel shows the owner and the date it was last synced. It lists any rows that failed, with the reason, and has a retry button.')
    .replace('to visitors and members alike, which is safe because nothing on those pages depends on who is asking for them at the time.', 'to visitors and members alike. That is safe because nothing on those pages depends on who is asking.');
  const g = tightenGates(DENSE, after);
  assert.deepEqual(g.shape, []);
  assert.deepEqual(g.density, []);
  assert.equal(g.length.ok, true);
  assert.equal(g.ok, true);
});

test('tighten checks: a list turned into prose and a vanished label fail the shape check; an added heading does not', () => {
  const after = `# Sync notes

## What changed

### Panel

The panel shows the owner and the date it was last synced. The map command counts clicks from the entry page to every page, and imports run in the background.
`;
  const g = tightenGates(DENSE, after);
  const whats = g.shape.map((s) => s.what);
  assert.ok(!whats.includes('headings'));
  assert.ok(whats.includes('list items'));
  assert.ok(whats.includes('label words'));
});

test('tighten checks: added linking words and a new person are listed to check, not failed', () => {
  const before = 'The job runs at night. The cache is cleared first.\n';
  const after = 'The job runs at night, so you clear the cache first.\n';
  const g = tightenGates(before, after);
  assert.deepEqual(g.check.links.map((x) => x.word), ['so']);
  assert.deepEqual(g.check.persons.map((x) => x.word), ['you']);
});

test('--tighten makes a failed shape check the exit code; without it the run is unchanged', () => {
  const dir = mkdtempSync(join(tmpdir(), 'write-gates-'));
  writeFileSync(join(dir, 'a.md'), '- **Speed.** Imports run at night.\n');
  writeFileSync(join(dir, 'b.md'), '- Imports run at night.\n');
  assert.equal(run(['a.md', 'b.md'], { cwd: dir }).code, 0);
  const res = run(['a.md', 'b.md', '--tighten'], { cwd: dir });
  assert.equal(res.code, 1);
  assert.match(res.stdout, /NOT CLEAR/);
});

test('tighten checks: clipped notes in running prose are listed until they are sentences; a code-led list item is left alone', () => {
  const before = 'Public pages: plain, no jargon. Exports: CSV/JSON.\n\n- `map`: clicks to every page\n';
  const g = tightenGates(before, before);
  assert.equal(g.notes.ok, false);
  assert.equal(g.ok, true);
  assert.equal(g.notes.after, 2);
  const after = 'Public pages are plain and have no jargon. Exports come as CSV or JSON.\n\n- `map`: clicks to every page\n';
  const h = tightenGates(before, after);
  assert.equal(h.notes.ok, true);
  assert.equal(h.notes.after, 0);
});

test('tighten checks: a sentence that opens like the one before is listed', () => {
  const g = tightenGates('The panel shows the owner and the date.\n', 'It shows the owner here. It shows the date there.\n');
  assert.equal(g.check.openers.length, 1);
});

test('tighten checks: added filler is listed, not failed; a long inline run of items is reported as density', () => {
  const g = tightenGates('The card is cached for a day. It says "Not live yet".\n', 'The card is cached for a day. That is because it says "Not live yet".\n');
  assert.deepEqual(g.filler.map((x) => x.word), ['that is because']);
  assert.equal(g.ok, true);
  const run = 'These pages render per request: the home page, the news index, each news post, the roadmap, the class hub, and the patch notes for the current season.\n';
  assert.equal(tightenGates(run, run).density.length, 1);
});

test('command line: with --tighten a new long sentence is listed but does not fail the run', () => {
  const dir = mkdtempSync(join(tmpdir(), 'compare-test-'));
  writeFileSync(join(dir, 'a.md'), 'The importer reads the file each night. It skips any row that has no date in it. It writes a line to the log for each row that it had to skip over.');
  writeFileSync(join(dir, 'b.md'), 'The importer reads the file each night, skips any row that has no date in it, and writes a line to the log for each one of the rows that it had to skip over.');
  const plain = run(['a.md', 'b.md'], { cwd: dir });
  const tight = run(['a.md', 'b.md', '--tighten'], { cwd: dir });
  assert.ok(JSON.parse(run(['a.md', 'b.md', '--json'], { cwd: dir }).stdout).added.some((f) => f.rule === 'long-sentence'));
  assert.equal(plain.code, 1);
  assert.equal(tight.code, 0);
  assert.match(tight.stdout, /Tighten checks: all clear/);
});

test('tighten checks: added headings pass; dropped headings fail', () => {
  const before = '# Notes\n\nImports run at night.\n';
  assert.equal(tightenGates(before, '# Notes\n\n## Imports\n\nImports run at night.\n').ok, true);
  const g = tightenGates(before, 'Imports run at night.\n');
  assert.equal(g.ok, false);
  assert.deepEqual(g.shape.map((s) => s.what), ['headings']);
});

test('tighten checks: a bold label turned into a heading passes and is listed as no longer bold', () => {
  const before = '## Guide\n\n**Limits.** Uploads stop at 2 GB.\n\n**Billing.** Invoices go out monthly.\n';
  const after = '## Guide\n\n### Limits\n\nUploads stop at 2 GB.\n\n### Billing\n\nInvoices go out monthly.\n';
  const g = tightenGates(before, after);
  assert.equal(g.ok, true);
  assert.equal(g.check.unbolded, 2);
  assert.match(renderGates(g), /bold labels no longer bold: 2/);
  const kept = tightenGates(before, before);
  assert.equal(kept.check.unbolded, 0);
});

test('tighten checks: a reworded label passes on its longest word; a label whose words vanished fails', () => {
  const before = '- **Delivery schedule.** Orders ship on Fridays.\n- **Refunds.** Paid back in five days.\n';
  const reworded = 'Each delivery goes out on Fridays, and a refund is paid back in five days.\n- Item\n- Item\n';
  assert.equal(tightenGates(before, reworded).shape.some((s) => s.what === 'label words'), false);
  const gone = tightenGates(before, '- Orders ship on Fridays.\n- Paid back in five days.\n');
  assert.equal(gone.ok, false);
  const s = gone.shape.find((x) => x.what === 'label words');
  assert.match(s.text, /Delivery schedule/);
  assert.match(s.text, /Refunds/);
});

test('tighten checks: fewer list items still fails', () => {
  const g = tightenGates('- One thing.\n- Another thing.\n- A third.\n', '- One thing and another thing.\n- A third.\n');
  assert.equal(g.ok, false);
  assert.deepEqual(g.shape.map((s) => s.what), ['list items']);
});

test('tighten checks: an added trailing "-ing" clause is listed and does not change the exit code', () => {
  const dir = mkdtempSync(join(tmpdir(), 'write-ing-'));
  writeFileSync(join(dir, 'a.md'), 'The importer reads each file at night. It logs every row it skips.\n');
  writeFileSync(join(dir, 'b.md'), 'The importer reads each file at night, making the morning totals right. It logs every row it skips, including the blank ones.\n');
  const g = tightenGates('The importer reads each file at night.\n', 'The importer reads each file at night, making the totals right.\n');
  assert.equal(g.check.trailingIng.added.length, 1);
  assert.match(renderGates(g), /trailing "-ing" clause \(0 -> 1\)/);
  assert.match(renderGates(g), /making the totals right/);
  const res = run(['a.md', 'b.md', '--tighten'], { cwd: dir });
  assert.match(res.stdout, /trailing "-ing" clause/);
  assert.doesNotMatch(res.stdout, /including the blank/);
  assert.equal(res.code, 0);
  assert.equal(tightenGates('Reads, making it fast.\n', 'Reads, making it fast.\n').check.trailingIng.added.length, 0);
});

test('facts: a bare enumeration marker is list structure, not a number', () => {
  const f = extractFacts('Checks: (1) the file exists, (2) the date parses, (3) the total matches.\n\n1. Open it.\n2) Run it.\n- 3. Then (a) wait and (iv) go.\n');
  assert.deepEqual([...f.number.keys()], []);
  const real = extractFacts('1. Wait 30 seconds, then retry (2 times) as in f(2).\n');
  assert.deepEqual([...real.number.keys()].sort(), ['2', '30']);
  const { lost } = compareFacts('The job does three things: (1) it reads the file, (2) it checks the dates, (3) it writes the totals.\n', 'The job does three things. First, it reads the file. Second, it checks the dates. Third, it writes the totals.\n');
  assert.deepEqual(lost, []);
});

test('tighten checks: a run of short subject-first sentences is located by line, listed and never failed', () => {
  const before = '# Rules\n\nSummaries are labelled and an editor approves the daily note before it goes out, while public copy stays plain.\n';
  const after = '# Rules\n\nSummaries are labelled on publication. An editor approves the daily note. It goes out after that. Public copy stays plain.\n';
  const g = tightenGates(before, after);
  assert.equal(g.ok, true);
  assert.equal(g.check.choppy.length, 1);
  assert.equal(g.check.choppy[0].line, 3);
  assert.equal(g.check.choppy[0].sentences, 4);
  assert.equal(g.check.choppy[0].inOriginal, false);
  assert.match(renderGates(g), /line 3, 4 sentences of/);
  // A sentence that opens on its condition breaks the run, and so does a long one.
  const varied = tightenGates(before, '# Rules\n\nSummaries are labelled on publication. An editor approves the daily note. Once approved, it goes out. Public copy stays plain.\n');
  assert.equal(varied.check.choppy.length, 0);
});

test('tighten checks: a run already in the original is marked as such', () => {
  const text = 'The desk opens at nine. The queue starts at ten. The lead signs off at noon. The board closes at five.\n';
  const g = tightenGates(text, text);
  assert.equal(g.check.choppy.length, 1);
  assert.equal(g.check.choppy[0].inOriginal, true);
});

test('tighten checks: an adverb leaned on four times is listed with its lines; three times is not', () => {
  const before = 'The audit remains open.\n\nThe second site remains unchecked.\n\nThe ledger remains partial.\n\nThe request remains unsent.\n';
  const after = 'The audit is still open.\n\nThe second site is still unchecked.\n\nThe ledger is still partial.\n\nThe request is still unsent.\n';
  const g = tightenGates(before, after);
  const still = g.check.crutch.find((c) => c.word === 'still');
  assert.equal(still.count, 4);
  assert.equal(still.before, 0);
  assert.deepEqual(still.lines, [1, 3, 5, 7]);
  assert.equal(g.ok, true);
  assert.match(renderGates(g), /one word leaned on: "still" 0 -> 4/);
  const three = tightenGates(before, after.replace('The request is still unsent.', 'Nobody has sent the request.'));
  assert.equal(three.check.crutch.length, 0);
  // An edit that thins a word the original leaned on is not listed for it.
  const thinned = tightenGates(after, before.replace('remains', 'is still'));
  assert.equal(thinned.check.crutch.find((c) => c.word === 'still'), undefined);
});

test('tighten checks: a list item grown into a paragraph is listed with its sentence counts', () => {
  const before = '- **Archive** keeps reports for a year, with the source of each.\n- **Feed** lists new items.\n';
  const after = '- **Archive** keeps reports. It keeps them for a year. Each one names its source.\n- **Feed** lists new items.\n';
  const g = tightenGates(before, after);
  const item = g.check.grewItems.find((i) => i.paragraph);
  assert.ok(item);
  assert.equal(item.sentencesBefore, 1);
  assert.equal(item.sentencesAfter, 3);
  assert.equal(item.line, 1);
  assert.equal(g.ok, true);
  assert.match(renderGates(g), /1 -> 3 sentences/);
});

test('facts: a change past the first 80 characters of a code block is caught and shown', () => {
  const block = (last) => `Run this.\n\n\`\`\`sh\n${'export SETTING=value\n'.repeat(6)}deploy --target ${last}\n\`\`\`\n`;
  const { altered, lost } = compareFacts(block('staging'), block('production'));
  assert.equal(lost.length, 0);
  assert.equal(altered.length, 1);
  assert.match(altered[0].before, /staging/);
  assert.match(altered[0].after, /production/);
  assert.equal(compareFacts(block('staging'), block('staging')).altered.length, 0);
});

test('facts: code fenced inside a list item is checked, wherever the fence opens', () => {
  for (const open of ['1. Install it:\n\n   ```sh', '- ```sh', '- Install it:\n\n\t~~~sh']) {
    const close = open.includes('~') ? '\t~~~' : '   ```';
    const doc = (cmd) => `${open}\n   ${cmd}\n${close}\n\nThen read the Harbour notes.\n`;
    const { altered, lost } = compareFacts(doc('npm install --save harbour'), doc('npm install --save-dev harbour'));
    assert.deepEqual([...altered, ...lost].map((x) => x.kind), ['code'], open);
    assert.deepEqual([...extractFacts(doc('npm ci')).name.keys()], ['Harbour'], open);
  }
});

test('inline code in three backticks at the start of a list item does not open a block', () => {
  const doc = (prose) => `- \`\`\`npm i\`\`\` installs the tools\n\n${prose}\n\n\`\`\`sh\nnpm test\n\`\`\`\n`;
  const { lost } = compareFacts(doc('Backups run every night. The store keeps 7 of them.'), doc('Backups run every night. The store keeps 9 of them.'));
  assert.deepEqual(lost.map((x) => [x.kind, x.value ?? x.text]).map(([k]) => k), ['number']);
});
