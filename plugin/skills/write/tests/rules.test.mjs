import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { analyse, parseTerms, PLAIN_WORDS, RULES, RULE_IDS, STYLE_VOCAB } from '../scripts/prose.mjs';

const long = (n) => `${Array.from({ length: n }, (_, i) => ['the', 'team', 'moved', 'each', 'small', 'file', 'into', 'place'][i % 8]).join(' ')}.`;
const same = Array.from({ length: 14 }, (_, i) => `The ${['red', 'blue', 'green', 'grey'][i % 4]} team moved ${i + 2} files into the store.`);
const TERMS = parseTerms('flag: idempotent -> safe to repeat\nallow: robust\n# a comment\nallow: DPO');

// For every rule: text that must be reported, and text that looks similar and must not be.
const CASES = {
  'denied-contrast': {
    yes: ['The dashboard is not a report, but a workspace.', 'This isn’t about speed. It’s about trust.', "This isn't about speed. It's about trust.", 'We want less ceremony, more shipping.'],
    no: ['The export is not ready, but will be by Friday.', 'It is not only fast but also cheap.', 'It costs less than 5, more than 2.', 'They wrote "it is not a tool, but a partner" on the box.'],
  },
  'staged-opener': { yes: ["Here's the thing. The cache is cold.", "Let's dive in."], no: ["In today's release we fixed the importer.", 'Here is the file you asked for.'] },
  signposting: { yes: ['It is worth noting that the cache is cold.', 'As mentioned earlier, the cache is cold.'], no: ['It is important to back up the database before you upgrade.', 'Note that the cache is cold.'] },
  'summary-closer': { yes: ['In conclusion, the cache was cold.', 'Ultimately, the cache was cold.'], no: ['Overall score is 80 out of 100.', 'The job runs at the end of the day on Friday.'] },
  'restating-closer': {
    yes: ['Small batches reduce deployment risk, which is why we use them. Each batch touches one service. Rollback takes a minute. Small batches reduce deployment risk.'],
    no: ['Small batches reduce deployment risk. Each batch touches one service. Rollback takes a minute.'],
  },
  'reflexive-triad': {
    yes: ['Good review builds clarity, consistency, and confidence. It makes code readable, maintainable, and reliable.'],
    no: ['The folder holds scripts, tests, and references. Install Node, Git, and Python.', 'Good review builds clarity, consistency, and confidence.'],
  },
  'colon-reveal': { yes: ['The result: builds finish in half the time.'], no: ['- Result: builds finish in half the time.', 'Install these: Node, Git and Python.'] },
  'question-then-answer': { yes: ['So what changed? Everything.', 'Why does it matter? Because the cache is cold.'], no: ['Do you use Windows? Run the installer first.', '## Why does it matter?\n\nThe cache is cold.'] },
  'em-dash-density': {
    yes: ['The cache — cold at start — fills slowly. The build — once warm — is quick.'],
    no: ['The cache — cold at start — fills slowly. See pages 3–5.'],
  },
  'bold-label-list': {
    yes: ['- **Speed:** builds are quick.\n- **Safety:** nothing is deleted.\n- **Cost:** it is free.'],
    no: ['- **Speed:** builds are quick.\n- **Safety:** nothing is deleted.', '1. **Plain English out.** Say what happened.\n2. **Proof you can see.** Show a number.\n3. **Ask once.** Then go.'],
  },
  'range-flourish': { yes: ['We cover everything from onboarding to offboarding.', 'From startups to enterprises, everyone benefits.'], no: ['Everything from 2019 to 2024 is archived.', 'Read it from start to finish.'] },
  'vague-attribution': { yes: ['Studies show that naps help.', 'Experts agree it works.'], no: ['Studies show that naps help (Mednick, 2002).', 'Our research shows that naps help.'] },
  'emoji-heading': { yes: ['# Getting started \u{1F680}'], no: ['# Copyright © notes'] },
  'title-case-heading': { yes: ['# How To Write Clear Release Notes'], no: ['# How to write clear release notes', '# Harnesses: Claude Code, Codex, Cursor'] },
  'long-sentence': { yes: [long(35)], no: [long(20)] },
  'plain-words': { yes: ['We utilize the cache in order to save time.'], no: ['We use the cache to save time. The utility runs daily.'] },
  nominalisation: { yes: ['The team will make a decision next week.', 'We conducted an investigation of the outage.'], no: ['Add it to the decision log. We make a decision record for each change.'] },
  'there-is-opener': { yes: ['There are checks that run every night.'], no: ['There are three steps. There is no undo.'] },
  'double-negative': { yes: ['It is not uncommon for builds to fail.'], no: ['Do not unpack the archive until the download ends. It is not only slow.'] },
  'undefined-acronym': { yes: ['Send the form to the DSAR team.'], no: ['Send it to the data protection officer (DPO). The DPO replies in a week. Use the API. See DESIGN.md.'] },
  jargon: { yes: ['The call is idempotent.'], no: ['The call is safe to repeat.'], terms: TERMS },
  'stacked-hedge': { yes: ['This may potentially reduce load.'], no: ['It could not possibly work.'] },
  intensifier: { yes: ['This is a very good result.', 'Honestly, it works.'], no: ['Read the file from the very first line.'] },
  'sales-language': { yes: ['A seamless, powerful platform.'], no: ['The estimate is robust to outliers. Unlock the door.'] },
  'style-vocabulary': { yes: ['The report delves into the data and underscores the need for change.'], no: ['Start the name with an underscore. Put the logo in the showcase.'] },
  'monotone-rhythm': { yes: [same.join(' ')], no: ['Short one here. Then a much longer sentence follows it, with several clauses and a list of things to hold in mind. Stop.'] },
  'repeated-openers': { yes: ['We built it. We tested it. We shipped it.'], no: ['- We built it.\n- We tested it.\n- We shipped it.'] },
  'uniform-paragraphs': {
    yes: [[0, 1, 2, 3].map((i) => `${same[i]} ${same[i + 4]}`).join('\n\n')],
    no: [`${same[0]} ${same[1]}\n\n${same[2]}\n\n${same[3]} ${same[4]} ${same[5]}\n\n${same[6]} ${same[7]}`],
  },
  'inconsistent-terms': {
    yes: ['Open the folder. The folder holds notes. Each directory has a file. Delete the directory.'],
    no: ['Open the folder. The folder holds notes. One directory exists.'],
  },
  'mixed-spelling': { yes: ['The color picker shows each colour.', 'We organize the list and then prioritise it.'], no: ['We organize by colour and behaviour.'] },
  'inconsistent-capitalisation': { yes: ['Push it to GitHub. Then open Github again.'], no: ['You MUST sign the form. You must also date it. Then you must print it.'] },
  'numeral-style': { yes: ['We ran 3 tests on five machines. It took 4 hours for two people.'], no: ['We ran 3 tests on 5 machines in version 2.4.'] },
  'passive-voice': { yes: ['The file was deleted.'], no: ['The file was deleted by the cleanup job. The tool is based on Node.'] },
};

test('every rule has a positive and a false-positive case', () => {
  assert.deepEqual(Object.keys(CASES).sort(), [...RULE_IDS].sort());
});

for (const [id, { yes, no, terms }] of Object.entries(CASES)) {
  test(`rule ${id}: reports what it should`, () => {
    for (const text of yes) {
      const { findings } = analyse(text, { only: [id], terms });
      assert.ok(findings.length > 0, `expected a finding in: ${text}`);
      for (const f of findings) {
        assert.equal(f.rule, id);
        assert.ok(Number.isInteger(f.line) && f.line >= 1, 'a finding has a line number');
        assert.ok(typeof f.text === 'string' && f.text.length > 0, 'a finding carries the offending text');
      }
    }
  });
  test(`rule ${id}: leaves the look-alike alone`, () => {
    for (const text of no) {
      const { findings } = analyse(text, { only: [id], terms: id === 'jargon' ? undefined : terms });
      assert.deepEqual(findings.map((f) => f.text), [], `unexpected finding in: ${text}`);
    }
  });
}

test('rule table: every entry is complete and ids are unique', () => {
  assert.equal(new Set(RULE_IDS).size, RULE_IDS.length);
  for (const r of RULES) {
    for (const key of ['id', 'group', 'name', 'severity', 'why', 'fix', 'pattern', 'guard']) assert.ok(r[key], `${r.id} needs ${key}`);
    assert.match(r.id, /^[a-z]+(?:-[a-z]+)*$/);
    assert.ok(['fix', 'question', 'info'].includes(r.severity));
    assert.match(r.why, /\(.+\)/, `${r.id}: "why" names its source in brackets`);
    assert.equal(typeof r.detect, 'function');
  }
});

test('references/rules.md documents exactly the rules in the table', () => {
  const doc = readFileSync(fileURLToPath(new URL('../references/rules.md', import.meta.url)), 'utf8');
  const documented = [...doc.matchAll(/^### `([a-z-]+)`/gm)].map((m) => m[1]);
  assert.deepEqual([...documented].sort(), [...RULE_IDS].sort());
});

test('plain-language table: every entry is found and offers its replacement', () => {
  assert.ok(PLAIN_WORDS.length >= 55 && PLAIN_WORDS.length <= 90, `table has ${PLAIN_WORDS.length} entries`);
  assert.equal(new Set(PLAIN_WORDS.map((p) => p[0])).size, PLAIN_WORDS.length, 'no duplicates');
  for (const [from, to] of PLAIN_WORDS) {
    const { findings } = analyse(`We will ${from} the thing today.`, { only: ['plain-words'] });
    assert.equal(findings.length, 1, `"${from}" should be found once`);
    assert.equal(findings[0].suggest, to, `"${from}" should suggest "${to}"`);
  }
  const verb = analyse('They utilized it, were utilizing it, and it facilitates work.', { only: ['plain-words'] });
  assert.deepEqual(verb.findings.map((f) => f.suggest), ['use', 'use', 'help, make easier']);
});

test('style vocabulary stays short and every entry names where it came from', () => {
  assert.ok(STYLE_VOCAB.length <= 25);
  for (const [, note, origin] of STYLE_VOCAB) {
    assert.ok(note);
    assert.ok(['Kobak', 'Liang', 'ours'].includes(origin));
  }
});

test('terms file: allow suppresses a word, flag adds one', () => {
  const text = 'A robust and seamless call that is idempotent. Ask the DPO.';
  const plain = analyse(text).findings.map((f) => f.text.toLowerCase());
  assert.ok(plain.includes('robust') && plain.includes('dpo'));
  const withTerms = analyse(text, { terms: TERMS }).findings.map((f) => f.text.toLowerCase());
  assert.ok(!withTerms.includes('robust') && !withTerms.includes('dpo'));
  assert.ok(withTerms.includes('seamless') && withTerms.includes('idempotent'));
});

test('quoted examples of a pattern are not findings', () => {
  const { findings } = analyse('Avoid phrases such as "It is worth noting that" and "in order to" and “game-changing”.');
  assert.deepEqual(findings.filter((f) => f.severity !== 'info'), []);
});

test('a typographic apostrophe matches the same patterns as a straight one, and the quoted text is left alone', () => {
  const lines = ["Here's the thing. The cache is cold.", "It's worth noting that the cache is cold.", "We don't have nothing to say.", "There's a problem with the cache."];
  for (const line of lines) {
    const ids = (text) => analyse(text).findings.map((f) => `${f.rule}:${f.line}`);
    assert.ok(ids(line).length, line);
    assert.deepEqual(ids(line.replace(/'/g, '’')), ids(line), line);
  }
  assert.equal(analyse('They call it ‘really worth it’ here.').counts.intensifier, undefined);
  assert.equal(analyse('It’s worth noting that the cache is cold.').findings[0].text, 'It’s worth noting that');
  assert.equal(analyse('We don’t panic.', { terms: parseTerms('flag: don’t panic -> stay calm') }).counts.jargon, 1);
  for (const allow of ["it's worth noting that", 'it’s worth noting that']) for (const it of ["It's", 'It’s']) {
    assert.equal(analyse(`${it} worth noting that the cache is cold.`, { terms: parseTerms(`allow: ${allow}`) }).counts.signposting, undefined);
  }
});

test('a bold question used as a paragraph label is reported; a plain bold phrase is not', async () => {
  const { analyse } = await import('../scripts/prose.mjs');
  const hit = analyse('**Why now?** Costs rose 31% last year.\n\nPlain text follows here.');
  assert.ok(hit.findings.some((f) => f.rule === 'bold-label-list' && /Why now/.test(f.text)));
  const miss = analyse('**Costs rose.** They went up 31% last year.');
  assert.ok(!miss.findings.some((f) => f.rule === 'bold-label-list'));
});
