import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { analyse } from '../scripts/prose.mjs';
import { compare } from '../scripts/compare.mjs';

// Deliberately formulaic samples and their clean rewrites, kept beside the tests so the skill folder is self-contained.
const read = (name) => readFileSync(fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url)), 'utf8');
const EXPECT = {
  'release-note': ['sales-language', 'staged-opener', 'bold-label-list', 'summary-closer', 'denied-contrast', 'emoji-heading', 'vague-attribution'],
  explainer: ['denied-contrast', 'reflexive-triad', 'colon-reveal', 'question-then-answer', 'signposting', 'stacked-hedge', 'title-case-heading'],
  'incident-note': ['plain-words', 'nominalisation', 'there-is-opener', 'double-negative', 'passive-voice'],
};

for (const [name, rules] of Object.entries(EXPECT)) {
  test(`sample ${name}: the before shows its patterns, the rewrite keeps every fact`, () => {
    const before = read(`${name}.before.md`);
    const after = read(`${name}.after.md`);
    const b = analyse(before);
    for (const rule of rules) assert.ok(b.counts[rule] > 0, `${rule} should be found in the before`);
    const r = compare(before, after);
    assert.deepEqual(r.facts.lost, []);
    assert.deepEqual(r.facts.altered, []);
    assert.deepEqual(r.added, []);
    const a = analyse(after);
    assert.ok(a.score.total > b.score.total, `score ${b.score.total} -> ${a.score.total}`);
    assert.ok(a.score.total >= 90);
    assert.ok(a.stats.words < b.stats.words);
  });
}
