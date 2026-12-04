import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plan, check } from '../scripts/experiment.mjs';
import { run, tempFile } from './helpers.mjs';

const g = (name, conversions, visitors) => ({ name, conversions, visitors });

test('plan gives the textbook sample size and turns it into whole weeks', () => {
  const p = plan({ baseline: 0.1, mde: 0.02, dailyVisitors: 1000 });
  assert.equal(p.perGroup, 3841);
  assert.equal(p.total, 7682);
  assert.equal(p.days, 8);
  assert.equal(p.weeks, 2);
});

test('plan: a relative change is converted to points, and halving it roughly quadruples the size', () => {
  const big = JSON.parse(run('experiment.mjs', ['plan', '--baseline', '0.1', '--mde-relative', '0.2', '--json']).out);
  assert.equal(big.perGroup, 3841);
  const small = plan({ baseline: 0.1, mde: 0.01 });
  assert.ok(small.perGroup / big.perGroup > 3.7 && small.perGroup / big.perGroup < 4.1);
});

test('plan refuses nonsense', () => {
  assert.throws(() => plan({ baseline: 8, mde: 0.01 }), /between 0 and 1/);
  assert.throws(() => plan({ baseline: 0.5, mde: 0.6 }), /100% or more/);
  assert.equal(run('experiment.mjs', ['plan', '--baseline', '0.1']).code, 2);
  assert.equal(run('experiment.mjs', ['plan', '--baseline', '0.1', '--mde', '0.01', '--mde-relative', '0.1']).code, 2);
});

test('check: a sample ratio mismatch overrides an apparent win', () => {
  // Kohavi, Tang and Xu (2020) chapter 3 group sizes; conversions chosen so the raw test "wins".
  const r = check({ control: g('control', 82159, 821588), treatment: g('treatment', 83180, 815482) });
  assert.ok(r.test.pValue < 0.05);
  assert.equal(r.srm.failed, true);
  assert.equal(r.srm.pValue.toExponential(1), '1.8e-6');
  assert.equal(r.verdict, 'untrustworthy');
});

test('check: a clean test with a real difference is called better, with a range that excludes zero', () => {
  const r = check({ control: g('control', 400, 5000), treatment: g('treatment', 500, 5000) });
  assert.equal(r.srm.failed, false);
  assert.equal(r.verdict, 'better');
  assert.ok(r.diff.lower > 0);
  assert.ok(Math.abs(r.diff.diff - 0.02) < 1e-12);
  assert.ok(Math.abs(r.relative - 0.25) < 1e-12);
});

test('check: a difference inside the noise is inconclusive, and a worse result is called worse', () => {
  assert.equal(check({ control: g('c', 400, 5000), treatment: g('t', 420, 5000) }).verdict, 'inconclusive');
  assert.equal(check({ control: g('c', 500, 5000), treatment: g('t', 400, 5000) }).verdict, 'worse');
});

test('check: difference range reproduces Newcombe (1998) for 48/80 against 56/70', () => {
  const r = check({ control: g('c', 48, 80), treatment: g('t', 56, 70) });
  assert.equal(r.diff.lower.toFixed(4), '0.0524');
  assert.equal(r.diff.upper.toFixed(4), '0.3339');
});

test('check: flags early stopping, implausibly large wins and small counts', () => {
  const early = check({ control: g('c', 400, 5000), treatment: g('t', 500, 5000), planned: 8000 });
  assert.ok(early.flags.includes('stopped-early'));
  const huge = check({ control: g('c', 100, 2000), treatment: g('t', 160, 2000) });
  assert.ok(huge.flags.includes('too-good'));
  const tiny = check({ control: g('c', 3, 200), treatment: g('t', 9, 200) });
  assert.ok(tiny.flags.includes('small-counts'));
});

test('check: an uneven intended split is respected', () => {
  const r = check({ control: g('c', 900, 9000), treatment: g('t', 110, 1000), split: [90, 10], splitLabel: '90/10' });
  assert.equal(r.srm.failed, false);
  const wrong = check({ control: g('c', 900, 9000), treatment: g('t', 110, 1000) });
  assert.equal(wrong.srm.failed, true);
});

test('CLI check reads a results file, finds the control row by name, and writes nothing', () => {
  const f = tempFile('ab.csv', 'variant,visitors,conversions\nnew,4790,441\ncontrol,5210,412\n');
  const r = run('experiment.mjs', ['check', '--file', f.path]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /^Do not act on this test/);
  assert.match(r.out, /chi-square 17\.64/);
  const j = JSON.parse(run('experiment.mjs', ['check', '--file', f.path, '--json']).out);
  assert.equal(j.control.name, 'control');
  assert.equal(j.verdict, 'untrustworthy');
  assert.deepEqual(f.listing(), ['ab.csv']);
});

test('CLI check takes counts inline and rejects impossible ones', () => {
  const ok = run('experiment.mjs', ['check', '--control', '400/5000', '--treatment', '500/5000']);
  assert.match(ok.out, /^treatment did better/);
  const bad = run('experiment.mjs', ['check', '--control', '600/500', '--treatment', '5/50']);
  assert.equal(bad.code, 2);
  assert.match(bad.err, /more conversions than visitors/);
  assert.equal(run('experiment.mjs', ['guess']).code, 2);
});
