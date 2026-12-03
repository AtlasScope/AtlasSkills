import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkQuestionnaire, parseQuestionnaire } from '../scripts/check-questionnaire.mjs';

const script = fileURLToPath(new URL('../scripts/check-questionnaire.mjs', import.meta.url));
const HEAD = '# Supplier questions\n\nDecision: whether to move to weekly deliveries\nOwner: Sam Reed, sam@shop.test\nReply by: 2026-12-12\nTime needed: 5 minutes\n\n';
const kinds = (text) => checkQuestionnaire(text).findings.map((f) => f.kind);
const q = (body) => HEAD + body;

test('a well-formed questionnaire has no findings', () => {
  const text = q('## 1. Which delivery day suits you?\n\nContext: We receive one delivery every two weeks, on Tuesdays.\n\n- Monday\n- Thursday\n- Other (please say)\n- Don\'t know\n\n## 2. What is the smallest order you can accept for the new box size?\n');
  assert.deepEqual(checkQuestionnaire(text).findings, []);
  assert.equal(parseQuestionnaire(text).questions[0].options.length, 4);
});

test('header: owner, a dated deadline and the decision are required', () => {
  assert.deepEqual(kinds('# T\n\n## 1. What day suits you?\n').sort(), ['no-deadline', 'no-decision', 'no-owner', 'no-time-estimate']);
  assert.ok(kinds(HEAD.replace('2026-12-12', 'ASAP') + '## 1. What day suits you?\n').includes('vague-deadline'));
  assert.ok(!kinds(HEAD.replace('2026-12-12', '12 December 2026') + '## 1. What day suits you?\n').includes('vague-deadline'));
});

test('double-barrelled questions are caught; "between X and Y" is not', () => {
  assert.ok(kinds(q('## 1. How satisfied are you with pricing and how likely are you to renew?\n')).includes('double-barrelled'));
  assert.ok(kinds(q('## 1. Is the box strong enough? Is it cheap enough?\n')).includes('double-barrelled'));
  assert.deepEqual(kinds(q('## 1. How many days pass between order and delivery?\n')), []);
});

test('leading questions are caught', () => {
  for (const t of ["Don't you agree weekly deliveries are easier?", 'Do you agree that the new box is better?', 'How much do you like our obviously improved portal?', 'We believe Thursday is best; does that work?']) {
    assert.ok(kinds(q(`## 1. ${t}\n`)).includes('leading'), t);
  }
  assert.deepEqual(kinds(q('## 1. How do weekly deliveries compare with fortnightly ones for you?\n')), []);
});

test('choice questions need "Don\'t know" and "Other"; yes/no and ranges need only "Don\'t know"', () => {
  assert.deepEqual(kinds(q('## 1. Which carrier should handle returns?\n- Royal Mail\n- DPD\n')).sort(), ['no-dont-know', 'no-other']);
  assert.deepEqual(kinds(q('## 1. Can you deliver weekly?\n- Yes\n- No\n')), ['no-dont-know']);
  assert.deepEqual(kinds(q('## 1. Can you deliver weekly?\n- Yes\n- No\n- Not sure\n')), []);
  assert.deepEqual(kinds(q('## 1. How many orders do you pack each week?\n- 0-49\n- 50-99\n- 100 or more\n- Don\'t know\n')), []);
});

test('overlapping ranges and duplicate options are caught', () => {
  const k = kinds(q('## 1. How many orders do you pack each week?\n- 0-50\n- 50-100\n- Don\'t know\n'));
  assert.deepEqual(k, ['overlapping-options']);
  assert.ok(kinds(q('## 1. Which day?\n- Monday\n- monday\n- Other\n- Don\'t know\n')).includes('duplicate-option'));
});

test('questions that need missing context are caught', () => {
  assert.ok(kinds(q('## 1. As discussed, should we go with option B?\n')).includes('needs-context'));
  assert.ok(kinds(q('## 1. What MOQ can you accept?\n')).includes('needs-context'));
  assert.deepEqual(kinds(q('## 1. What MOQ can you accept?\n\nContext: MOQ is the minimum order quantity, the smallest order you will take.\n')), []);
  assert.deepEqual(kinds(q('MOQ (minimum order quantity) is used below.\n\n## 1. What MOQ can you accept?\n')), []);
  assert.ok(kinds(q('## 1. Is this acceptable?\n')).includes('needs-context'));
});

test('CLI: exit codes and JSON', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'method-q-'));
  fs.writeFileSync(path.join(dir, 'bad.md'), '# T\n## 1. Which?\n- A\n- B\n');
  fs.writeFileSync(path.join(dir, 'good.md'), q('## 1. What day suits you?\n'));
  assert.equal(spawnSync('node', [script, path.join(dir, 'bad.md')]).status, 1);
  assert.equal(spawnSync('node', [script, path.join(dir, 'good.md')]).status, 0);
  assert.equal(spawnSync('node', [script, path.join(dir, 'missing.md')]).status, 2);
  const j = spawnSync('node', [script, path.join(dir, 'bad.md'), '--json'], { encoding: 'utf8' });
  assert.equal(JSON.parse(j.stdout).questions, 1);
});
