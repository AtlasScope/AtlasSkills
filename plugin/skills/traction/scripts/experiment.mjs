#!/usr/bin/env node
// Experiment planner and checker for a two-group conversion test.
//   plan:  how many people each group needs before the test starts.
//   check: what a finished test can and cannot support, after a sample-ratio check.
// Reads at most one file, writes nothing.
import { existsSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { wilson, newcombeDiff, twoProportionTest, sampleRatioTest, sampleSizePerGroup } from './lib/stats.mjs';
import { UsageError, csvObjects, readText, pickColumn, parseArgs, wholeNumber, pct, num, table, runCli } from './lib/io.mjs';

const USAGE = `Usage:
  node experiment.mjs plan --baseline 0.08 (--mde 0.01 | --mde-relative 0.125)
                           [--alpha 0.05] [--power 0.8] [--daily-visitors 400] [--json]
  node experiment.mjs check (--control 412/5210 --treatment 441/4790 | --file results.csv)
                           [--split 50/50] [--alpha 0.05] [--srm-alpha 0.001]
                           [--planned 12000] [--mde 0.01] [--json]

Rates are fractions: 0.08 means 8 in 100. --mde is the smallest change worth detecting, in
absolute terms (0.01 = one percentage point); --mde-relative is the same as a share of the baseline.
--control and --treatment are conversions/visitors. A results CSV has columns variant, visitors,
conversions; the control row is the one named control, a or baseline, otherwise the first row.
--planned is the visitors per group the plan called for; give it to find a test stopped early.`;

export function plan({ baseline, mde, alpha = 0.05, power = 0.8, dailyVisitors }) {
  if (!(baseline > 0 && baseline < 1)) throw new UsageError('--baseline must be a rate between 0 and 1, for example 0.08.');
  if (!(mde > 0)) throw new UsageError('The smallest change worth detecting must be above zero.');
  if (!(alpha > 0 && alpha < 0.5)) throw new UsageError('--alpha must be between 0 and 0.5.');
  if (!(power > 0.5 && power < 1)) throw new UsageError('--power must be between 0.5 and 1.');
  const target = baseline + mde;
  if (!(target < 1)) throw new UsageError('Baseline plus the change is 100% or more.');
  const perGroup = sampleSizePerGroup(baseline, target, alpha, power);
  const down = baseline - mde > 0 ? sampleSizePerGroup(baseline, baseline - mde, alpha, power) : null;
  const result = { baseline, mde, target, alpha, power, perGroup, total: perGroup * 2, perGroupToDetectDrop: down };
  if (dailyVisitors > 0) {
    result.dailyVisitors = dailyVisitors;
    result.days = Math.ceil((perGroup * 2) / dailyVisitors);
    result.weeks = Math.max(1, Math.ceil(result.days / 7));
  }
  return result;
}

export function formatPlan(p) {
  const out = [];
  out.push(`Each group needs ${num(p.perGroup)} visitors, ${num(p.total)} in total.`);
  out.push(`That is enough to detect a move from ${pct(p.baseline, 2)} to ${pct(p.target, 2)} (${pct(p.mde / p.baseline, 0)} better than today) ${Math.round(p.power * 100)} times in 100 if the change is real, while calling a win ${pct(p.alpha, 0)} of the time when nothing changed.`);
  if (p.days) {
    out.push(`At ${num(p.dailyVisitors)} visitors a day that is ${num(p.days)} days. Run it for ${p.weeks} whole week${p.weeks === 1 ? '' : 's'} so every weekday is counted equally.`);
    if (p.weeks > 8) out.push(`That is too long for one test. Either test a bolder change, pick a step with more traffic or a higher rate, or skip the split test and learn another way (interviews, a before and after with its limits stated).`);
  } else out.push('Give --daily-visitors to turn this into a number of days.');
  out.push(`A smaller change than ${(p.mde * 100).toFixed(2)} points will usually go unseen at this size. Halving the change you want to see needs about four times the visitors.`);
  out.push('');
  out.push('Decide before starting: the one number that counts, this sample size, and what you will do on a win, a loss and a result too close to call. Do not stop early because the numbers look good; checking daily and stopping at the first win finds wins that are not there.');
  out.push('');
  out.push(`Assumptions: two groups of equal size, each visitor counted once, a yes or no outcome, a two-sided two-proportion z-test, no continuity correction.`);
  return out.join('\n');
}

function parsePair(text, name) {
  const m = /^\s*([\d,]+)\s*\/\s*([\d,]+)\s*$/.exec(text ?? '');
  if (!m) throw new UsageError(`--${name} must look like conversions/visitors, for example 412/5210.`);
  const conversions = wholeNumber(m[1], 'Conversions');
  const visitors = wholeNumber(m[2], 'Visitors');
  if (conversions > visitors) throw new UsageError(`--${name}: more conversions than visitors.`);
  if (visitors === 0) throw new UsageError(`--${name}: no visitors.`);
  return { conversions, visitors };
}

export function loadResults(path) {
  const { header, records } = csvObjects(readText(path));
  const vc = pickColumn(header, null, ['variant', 'group', 'arm', 'name'], 'variant');
  const nc = pickColumn(header, null, ['visitors', 'users', 'n', 'exposed', 'sessions'], 'visitors');
  const cc = pickColumn(header, null, ['conversions', 'converted', 'conversion', 'successes'], 'conversions');
  if (records.length !== 2) throw new UsageError(`This checker compares two groups; the file has ${records.length}. Compare each variant with the control in separate runs, and expect more false wins the more variants you compare.`);
  const rows = records.map((r) => ({ name: r[vc], visitors: wholeNumber(r[nc], `Visitors on line ${r._line}`), conversions: wholeNumber(r[cc], `Conversions on line ${r._line}`) }));
  for (const r of rows) {
    if (r.visitors === 0) throw new UsageError(`Group "${r.name}" has no visitors.`);
    if (r.conversions > r.visitors) throw new UsageError(`Group "${r.name}" has more conversions than visitors.`);
  }
  const ci = rows.findIndex((r) => /^(control|a|baseline)$/i.test(r.name));
  const control = rows[ci === -1 ? 0 : ci];
  const treatment = rows[ci === -1 ? 1 : 1 - ci];
  return { control, treatment };
}

export function check({ control, treatment, split = [1, 1], splitLabel = '50/50', alpha = 0.05, srmAlpha = 0.001, planned, mde }) {
  const confidence = 1 - alpha;
  const c = wilson(control.conversions, control.visitors, confidence);
  const t = wilson(treatment.conversions, treatment.visitors, confidence);
  const diff = newcombeDiff(control.conversions, control.visitors, treatment.conversions, treatment.visitors, confidence);
  const test = twoProportionTest(control.conversions, control.visitors, treatment.conversions, treatment.visitors);
  const srm = sampleRatioTest([control.visitors, treatment.visitors], split);
  srm.failed = srm.pValue < srmAlpha;
  const minCell = Math.min(control.conversions, control.visitors - control.conversions, treatment.conversions, treatment.visitors - treatment.conversions);
  const relative = c.p > 0 ? diff.diff / c.p : null;
  const flags = [];
  if (srm.failed) flags.push('srm');
  if (minCell < 10) flags.push('small-counts');
  if (planned && Math.min(control.visitors, treatment.visitors) < planned) flags.push('stopped-early');
  if (relative !== null && Math.abs(relative) >= 0.3 && test.pValue < alpha) flags.push('too-good');
  let verdict;
  if (srm.failed) verdict = 'untrustworthy';
  else if (diff.lower > 0 && test.pValue < alpha) verdict = 'better';
  else if (diff.upper < 0 && test.pValue < alpha) verdict = 'worse';
  else verdict = 'inconclusive';
  return { alpha, confidence, control: { ...control, rate: c }, treatment: { ...treatment, rate: t }, diff, relative, test, srm: { ...srm, alpha: srmAlpha, split, splitLabel: splitLabel ?? split.join('/') }, planned, mde, flags, verdict };
}

const signed = (x, d = 2) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(d)}`;

export function formatCheck(r) {
  const out = [];
  const cn = r.control.name || 'control';
  const tn = r.treatment.name || 'treatment';
  const span = `${signed(r.diff.lower)} to ${signed(r.diff.upper)} points`;
  const between = `${signed(r.diff.lower)} and ${signed(r.diff.upper)} points`;
  const total = r.control.visitors + r.treatment.visitors;
  if (r.verdict === 'untrustworthy') {
    out.push(`Do not act on this test. The two groups are not the sizes the split should have produced, which means something other than chance decided who saw which version.`);
    out.push(`${num(r.control.visitors)} people saw ${cn} and ${num(r.treatment.visitors)} saw ${tn}. A ${r.srm.splitLabel} split of ${num(total)} people should give about ${r.srm.expected.map((e) => num(e)).join(' and ')}. A gap this large happens by chance about ${oneIn(r.srm.pValue)} (chi-square ${r.srm.chi2.toFixed(2)}, p = ${fmtP(r.srm.pValue)}).`);
    out.push(`The raw numbers show ${tn} at ${pct(r.treatment.rate.p, 2)} against ${pct(r.control.rate.p, 2)} for ${cn} (${signed(r.diff.diff)} points, p = ${fmtP(r.test.pValue)}). ${r.test.pValue < r.alpha ? 'That looks like a win, and it' : 'That'} cannot be trusted: if the missing or extra people differ from the rest, the comparison is biased in a direction nobody can tell from here.`);
    out.push('Find the cause first. Usual suspects: one version loads slower or errors so people leave before being counted, a redirect, bots filtered from one group only, the test started at different times for each group, or assignment tied to something that is not random. Then rerun.');
  } else if (r.verdict === 'better') {
    out.push(`${tn} did better. It converted ${pct(r.treatment.rate.p, 2)} against ${pct(r.control.rate.p, 2)} for ${cn}: ${signed(r.diff.diff)} points, and the true difference is likely between ${between}.`);
  } else if (r.verdict === 'worse') {
    out.push(`${tn} did worse. It converted ${pct(r.treatment.rate.p, 2)} against ${pct(r.control.rate.p, 2)} for ${cn}: ${signed(r.diff.diff)} points, and the true difference is likely between ${between}.`);
  } else {
    out.push(`No clear winner. ${tn} converted ${pct(r.treatment.rate.p, 2)} against ${pct(r.control.rate.p, 2)} for ${cn}. The true difference is likely between ${between}. ${r.diff.lower <= 0 && r.diff.upper >= 0 ? 'That range includes zero' : 'That range only just clears zero and the test statistic does not agree (p = ' + fmtP(r.test.pValue) + ')'}, so this test cannot tell a real change from chance.`);
  }

  out.push('');
  out.push('What the data can and cannot support');
  if (r.verdict === 'untrustworthy') {
    out.push('- Can support: nothing about which version is better.');
    out.push('- Cannot support: shipping the change on the strength of this test, or quoting its lift.');
  } else {
    if (r.verdict === 'inconclusive') {
      out.push(`- Can support: the change is not a large move in either direction. A gain above ${signed(r.diff.upper)} points or a loss beyond ${signed(r.diff.lower)} points is unlikely.`);
      out.push('- Cannot support: "it made no difference". No clear winner is not proof of no effect.');
      if (r.mde) out.push(r.diff.upper < r.mde ? `- The ${(r.mde * 100).toFixed(2)} point gain the test was built to find is outside the range, so a gain that size is unlikely.` : `- The ${(r.mde * 100).toFixed(2)} point gain the test was built to find is still inside the range. The test was too small to rule it in or out.`);
    } else {
      out.push(`- Can support: the direction. ${tn} is ${r.verdict} than ${cn} on this measure, for the people and weeks in the test.`);
      out.push(`- Cannot support: the exact size. Quote the range (${span}), not ${signed(r.diff.diff)} alone${r.relative !== null ? `; "${signed(r.relative, 0)}%" as a relative lift overstates how well it is known` : ''}. Winning results also tend to shrink when rolled out.`);
      out.push('- Cannot support: effects on anything not measured here (refunds, retention, support load), or on people unlike those in the test.');
    }
  }
  if (r.flags.includes('stopped-early')) out.push(`- Stopped early: the plan called for ${num(r.planned)} visitors per group and the smaller group has ${num(Math.min(r.control.visitors, r.treatment.visitors))}. If the test was stopped because the numbers looked good, the p-value understates the chance of a false win. Run to the planned size.`);
  if (r.flags.includes('too-good')) out.push(`- A ${signed(r.relative, 0)}% relative change is unusually large for one change. Results that look this good are more often a tracking or setup error than a real effect (Twyman's law). Check the tracking before believing it.`);
  if (r.flags.includes('small-counts')) out.push('- Fewer than 10 conversions (or non-conversions) in one group. The test statistic leans on an approximation that is poor at counts this small; rely on the ranges, and collect more.');

  out.push('');
  out.push('Numbers');
  out.push(table([
    ['Group', 'Visitors', 'Conversions', 'Rate', `${Math.round(r.confidence * 100)}% range`],
    [cn, num(r.control.visitors), num(r.control.conversions), pct(r.control.rate.p, 2), `${pct(r.control.rate.lower, 2)} to ${pct(r.control.rate.upper, 2)}`],
    [tn, num(r.treatment.visitors), num(r.treatment.conversions), pct(r.treatment.rate.p, 2), `${pct(r.treatment.rate.lower, 2)} to ${pct(r.treatment.rate.upper, 2)}`],
  ]));
  out.push(`Difference: ${signed(r.diff.diff)} points (${span})${r.relative !== null ? `, ${signed(r.relative, 1)}% relative` : ''}. z = ${r.test.z.toFixed(2)}, p = ${fmtP(r.test.pValue)}.`);
  out.push(`Group sizes: ${r.srm.failed ? 'FAILED' : 'pass'}. Expected ${r.srm.expected.map((e) => num(e)).join(' / ')} for a ${r.srm.splitLabel} split; chi-square ${r.srm.chi2.toFixed(2)}, p = ${fmtP(r.srm.pValue)} (fails below ${r.srm.alpha}).`);
  out.push('');
  out.push('Method: Wilson ranges for each rate; Newcombe range for the difference; two-sided two-proportion z-test with pooled variance; chi-square test of group sizes against the intended split. Assumes each visitor is counted once and independently, and that the measure and stopping point were fixed before the test began.');
  return out.join('\n');
}

function fmtP(p) {
  if (p < 0.0001) return p.toExponential(1);
  return p.toFixed(p < 0.01 ? 4 : 3);
}

function oneIn(p) {
  if (p >= 0.1) return `${Math.round(p * 100)} times in 100`;
  if (p < 1e-9) return 'less than once in a billion tests';
  return `once in ${num(Math.round(1 / p))} tests`;
}

export async function main(argv) {
  const [command, ...rest] = argv.filter((a) => a !== '--json');
  if (command === 'plan') {
    const a = parseArgs(rest, { baseline: 'number', mde: 'number', 'mde-relative': 'number', alpha: 'number', power: 'number', 'daily-visitors': 'number' });
    if (a.baseline === undefined) throw new UsageError('plan needs --baseline, the rate today.');
    if ((a.mde === undefined) === (a['mde-relative'] === undefined)) throw new UsageError('plan needs exactly one of --mde or --mde-relative.');
    const p = plan({ baseline: a.baseline, mde: a.mde ?? a.baseline * a['mde-relative'], alpha: a.alpha, power: a.power, dailyVisitors: a['daily-visitors'] });
    return { text: formatPlan(p), json: p };
  }
  if (command === 'check') {
    const a = parseArgs(rest, { control: 'string', treatment: 'string', file: 'string', split: 'string', alpha: 'number', 'srm-alpha': 'number', planned: 'number', mde: 'number' });
    let groups;
    if (a.file) {
      if (a.control || a.treatment) throw new UsageError('Give --file or --control and --treatment, not both.');
      groups = loadResults(a.file);
    } else {
      groups = { control: { name: 'control', ...parsePair(a.control, 'control') }, treatment: { name: 'treatment', ...parsePair(a.treatment, 'treatment') } };
    }
    let split = [1, 1];
    let splitLabel = '50/50';
    if (a.split) {
      splitLabel = a.split;
      split = a.split.split(/[/:]/).map(Number);
      if (split.length !== 2 || !split.every((v) => v > 0)) throw new UsageError('--split must look like 50/50 or 90/10 (control first).');
    }
    const r = check({ ...groups, split, splitLabel, alpha: a.alpha, srmAlpha: a['srm-alpha'], planned: a.planned, mde: a.mde });
    return { text: formatCheck(r), json: r };
  }
  throw new UsageError('Say plan or check.');
}

if (existsSync(process.argv[1] ?? '') && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) runCli(main, USAGE);
