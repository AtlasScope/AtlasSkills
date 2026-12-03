// Statistics used by the traction instruments. No dependencies.
// Every function here is tested against a published worked example in tests/stats.test.mjs.

const SQRT2PI = Math.sqrt(2 * Math.PI);

export function normPdf(x) {
  return Math.exp(-0.5 * x * x) / SQRT2PI;
}

// Upper tail of the standard normal, P(Z > x). Series near the centre,
// continued fraction in the tail, so small p-values keep their precision.
export function normSf(x) {
  if (Number.isNaN(x)) return NaN;
  if (x < 0) return 1 - normSf(-x);
  if (x < 3) {
    let term = x;
    let sum = x;
    for (let i = 1; i < 200; i++) {
      term *= (x * x) / (2 * i + 1);
      sum += term;
      if (term < 1e-17 * sum) break;
    }
    return 0.5 - normPdf(x) * sum;
  }
  let f = 0;
  for (let k = 120; k >= 1; k--) f = k / (x + f);
  return normPdf(x) / (x + f);
}

export function normCdf(x) {
  return 1 - normSf(x);
}

// Inverse standard normal CDF (Acklam's rational approximation, then one Halley step).
export function normInv(p) {
  if (!(p > 0 && p < 1)) {
    if (p === 0) return -Infinity;
    if (p === 1) return Infinity;
    return NaN;
  }
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const lo = 0.02425;
  let x;
  if (p < lo) {
    const q = Math.sqrt(-2 * Math.log(p));
    x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  } else if (p <= 1 - lo) {
    const q = p - 0.5;
    const r = q * q;
    x = ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  } else {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  const e = normCdf(x) - p;
  const u = e * SQRT2PI * Math.exp((x * x) / 2);
  return x - u / (1 + (x * u) / 2);
}

function logGamma(x) {
  const g = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let y = x;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (const coef of g) ser += coef / ++y;
  return -tmp + Math.log((2.5066282746310005 * ser) / x);
}

// Regularised upper incomplete gamma Q(a, x).
function gammaQ(a, x) {
  if (x <= 0) return 1;
  if (x < a + 1) {
    let ap = a;
    let sum = 1 / a;
    let del = sum;
    for (let n = 0; n < 1000; n++) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-15) break;
    }
    return 1 - sum * Math.exp(-x + a * Math.log(x) - logGamma(a));
  }
  const tiny = 1e-300;
  let b = x + 1 - a;
  let c = 1 / tiny;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 1000; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + an / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-15) break;
  }
  return Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;
}

// P(chi-square with df degrees of freedom > x).
export function chiSquareSf(x, df) {
  if (!(x >= 0) || !(df >= 1)) return NaN;
  if (df === 1) return 2 * normSf(Math.sqrt(x));
  return gammaQ(df / 2, x / 2);
}

export function zForConfidence(confidence) {
  return normInv(1 - (1 - confidence) / 2);
}

// Wilson score interval for a proportion (Wilson 1927). No continuity correction.
export function wilson(successes, n, confidence = 0.95) {
  if (!(n > 0)) return { p: NaN, lower: NaN, upper: NaN, n };
  const z = zForConfidence(confidence);
  const p = successes / n;
  const z2 = z * z;
  const denom = 1 + z2 / n;
  const centre = (p + z2 / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
  return {
    p,
    lower: successes === 0 ? 0 : Math.max(0, centre - half),
    upper: successes === n ? 1 : Math.min(1, centre + half),
    n,
  };
}

// Interval for p2 - p1 from two independent samples: Newcombe (1998) method 10,
// which combines the two Wilson intervals. Behaves well with small counts.
export function newcombeDiff(x1, n1, x2, n2, confidence = 0.95) {
  const a = wilson(x1, n1, confidence);
  const b = wilson(x2, n2, confidence);
  const diff = b.p - a.p;
  return {
    diff,
    lower: diff - Math.sqrt((b.p - b.lower) ** 2 + (a.upper - a.p) ** 2),
    upper: diff + Math.sqrt((b.upper - b.p) ** 2 + (a.p - a.lower) ** 2),
  };
}

// Two-sided two-proportion z-test with a pooled standard error.
// Assumes independent visitors, one observation each, and counts large enough for the
// normal approximation (at least about 10 conversions and 10 non-conversions per group).
export function twoProportionTest(x1, n1, x2, n2) {
  const p1 = x1 / n1;
  const p2 = x2 / n2;
  const pooled = (x1 + x2) / (n1 + n2);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / n1 + 1 / n2));
  const z = se === 0 ? 0 : (p2 - p1) / se;
  return { p1, p2, z, pValue: se === 0 ? 1 : 2 * normSf(Math.abs(z)) };
}

// Chi-square goodness of fit of observed group sizes against the intended split.
export function sampleRatioTest(observed, weights) {
  const total = observed.reduce((s, v) => s + v, 0);
  const wsum = weights.reduce((s, v) => s + v, 0);
  const expected = weights.map((w) => (total * w) / wsum);
  const chi2 = observed.reduce((s, o, i) => s + (o - expected[i]) ** 2 / expected[i], 0);
  return { chi2, df: observed.length - 1, pValue: chiSquareSf(chi2, observed.length - 1), expected };
}

// Visitors needed in each group to detect a change from p1 to p2 with a two-sided
// two-proportion z-test (Fleiss, without continuity correction).
export function sampleSizePerGroup(p1, p2, alpha = 0.05, power = 0.8) {
  const za = normInv(1 - alpha / 2);
  const zb = normInv(power);
  const pbar = (p1 + p2) / 2;
  const top = za * Math.sqrt(2 * pbar * (1 - pbar)) + zb * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2));
  return Math.ceil((top * top) / ((p1 - p2) * (p1 - p2)) - 1e-9);
}

export function intervalsOverlap(a, b) {
  return a.lower <= b.upper && b.lower <= a.upper;
}
