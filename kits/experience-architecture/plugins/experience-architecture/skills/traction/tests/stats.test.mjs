// Every expected value here comes from a published worked example or standard table,
// not from running the code under test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normCdf, normSf, normInv, chiSquareSf, wilson, newcombeDiff, twoProportionTest, sampleRatioTest, sampleSizePerGroup, intervalsOverlap } from '../scripts/lib/stats.mjs';

const near = (actual, expected, tol, msg) => assert.ok(Math.abs(actual - expected) <= tol, `${msg ?? ''} expected ${expected}, got ${actual}`);

test('normal distribution matches standard table values', () => {
  near(normCdf(0), 0.5, 1e-15);
  near(normCdf(1.959964), 0.975, 1e-7);
  near(normCdf(-1.644854), 0.05, 1e-7);
  near(normCdf(1), 0.8413447461, 1e-10);
  near(normSf(3), 0.0013498980316, 1e-13);
  near(normSf(6) / 9.865876450377e-10, 1, 1e-9, 'tail keeps relative precision');
});

test('inverse normal matches standard critical values', () => {
  near(normInv(0.975), 1.959963985, 1e-8);
  near(normInv(0.95), 1.644853627, 1e-8);
  near(normInv(0.8), 0.841621234, 1e-8);
  near(normInv(0.0005), -3.290526731, 1e-8);
  assert.equal(normInv(0.5), 0);
});

test('chi-square tail matches critical value tables', () => {
  near(chiSquareSf(3.841459, 1), 0.05, 1e-7);
  near(chiSquareSf(6.634897, 1), 0.01, 1e-7);
  near(chiSquareSf(5.991465, 2), 0.05, 1e-7);
  near(chiSquareSf(7.814728, 3), 0.05, 1e-7);
  near(chiSquareSf(18.307038, 10), 0.05, 1e-7);
});

test('Wilson interval reproduces the worked examples in Newcombe (1998), Statistics in Medicine 17:857-872', () => {
  const cases = [[81, 263, 0.2553, 0.3662], [15, 148, 0.0624, 0.1605], [0, 20, 0, 0.1611], [1, 29, 0.0061, 0.1718]];
  for (const [x, n, lo, hi] of cases) {
    const ci = wilson(x, n);
    near(ci.lower, lo, 0.00005, `${x}/${n} lower`);
    near(ci.upper, hi, 0.00005, `${x}/${n} upper`);
  }
});

test('Wilson interval stays inside 0 to 1 and handles the edges', () => {
  assert.equal(wilson(0, 10).lower, 0);
  assert.equal(wilson(10, 10).upper, 1);
  assert.ok(wilson(10, 10).lower > 0.69 && wilson(10, 10).lower < 0.73);
  assert.ok(Number.isNaN(wilson(0, 0).p));
});

test('difference interval reproduces Newcombe (1998) method 10: 56/70 against 48/80', () => {
  const d = newcombeDiff(48, 80, 56, 70);
  near(d.diff, 0.2, 1e-12);
  near(d.lower, 0.0524, 0.00005);
  near(d.upper, 0.3339, 0.00005);
});

test('two-proportion z-test matches a hand calculation', () => {
  // 20/100 against 30/100: pooled 0.25, se = sqrt(0.25 * 0.75 * 0.02) = 0.0612372, z = 1.632993, p = 0.102470
  const t = twoProportionTest(20, 100, 30, 100);
  near(t.z, 1.632993, 1e-6);
  near(t.pValue, 0.10247, 1e-5);
});

test('sample ratio check reproduces the example in Kohavi, Tang and Xu (2020), chapter 3', () => {
  // 821,588 control and 815,482 treatment users: ratio 0.993, p-value 1.8E-6.
  const s = sampleRatioTest([821588, 815482], [1, 1]);
  near(815482 / 821588, 0.993, 0.0005);
  assert.equal(s.df, 1);
  assert.equal(s.pValue.toExponential(1), '1.8e-6');
});

test('sample ratio check handles uneven intended splits and passes a fair split', () => {
  near(sampleRatioTest([9000, 1000], [90, 10]).chi2, 0, 1e-12);
  assert.ok(sampleRatioTest([5010, 4990], [1, 1]).pValue > 0.8);
  // 3 groups: (10 squared / 100) * 2 + 0 = 2, df 2, p = exp(-1)
  near(sampleRatioTest([110, 90, 100], [1, 1, 1]).pValue, Math.exp(-1), 1e-9);
});

test('sample size matches the textbook figure for 10% against 12%', () => {
  // (1.959964 * sqrt(2 * 0.11 * 0.89) + 0.841621 * sqrt(0.09 + 0.1056))^2 / 0.02^2 = 3840.8
  assert.equal(sampleSizePerGroup(0.1, 0.12, 0.05, 0.8), 3841);
  assert.equal(sampleSizePerGroup(0.12, 0.1, 0.05, 0.8), 3841);
});

test('sample size is close to the 16 * variance / delta squared rule of thumb', () => {
  const n = sampleSizePerGroup(0.05, 0.06, 0.05, 0.8);
  const rule = (16 * 0.055 * 0.945) / 0.01 ** 2;
  assert.ok(Math.abs(n - rule) / rule < 0.03, `${n} vs ${rule}`);
});

test('intervals overlap when they touch and not when apart', () => {
  assert.ok(intervalsOverlap({ lower: 0.1, upper: 0.2 }, { lower: 0.2, upper: 0.3 }));
  assert.ok(!intervalsOverlap({ lower: 0.1, upper: 0.2 }, { lower: 0.21, upper: 0.3 }));
});
