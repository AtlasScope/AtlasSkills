#!/usr/bin/env node
// Funnel reader. Stage counts in, per-step and overall rates out, with Wilson intervals.
// Names the largest absolute loss and the largest relative loss separately, and refuses
// to rank steps whose intervals overlap. Reads one file, writes nothing.
import { fileURLToPath } from 'node:url';
import { wilson, intervalsOverlap } from './lib/stats.mjs';
import { UsageError, csvObjects, readText, pickColumn, parseArgs, wholeNumber, pct, num, table, runCli } from './lib/io.mjs';

const USAGE = `Usage: node funnel.mjs <stages.csv|stages.json> [--stage-column NAME] [--count-column NAME]
                       [--confidence 0.95] [--min-count 30] [--json]

Input is the funnel in order, first stage on top. Each stage counts the people who reached it.
  CSV:  a header row with a stage column (stage, step, name) and a count column (count, users, n).
  JSON: [{"stage": "Visited", "count": 6150}, ...] or {"stages": [...]}.`;

export function loadStages(path, opts = {}) {
  const text = readText(path);
  let rows;
  if (/\.json$/i.test(path) || /^\s*[[{]/.test(text)) {
    let data;
    try { data = JSON.parse(text); } catch (err) { throw new UsageError(`${path} is not valid JSON: ${err.message}`); }
    const list = Array.isArray(data) ? data : data.stages;
    if (!Array.isArray(list)) throw new UsageError('JSON input must be a list of stages or an object with a "stages" list.');
    rows = list.map((s, i) => ({
      stage: String(s.stage ?? s.step ?? s.name ?? `stage ${i + 1}`),
      count: wholeNumber(s.count ?? s.users ?? s.n, `Count for stage ${i + 1}`),
    }));
  } else {
    const { header, records } = csvObjects(text);
    const sc = pickColumn(header, opts.stageColumn, ['stage', 'step', 'name', 'event'], 'stage');
    const cc = pickColumn(header, opts.countColumn, ['count', 'users', 'n', 'people', 'visitors'], 'count');
    rows = records.map((r) => ({ stage: r[sc], count: wholeNumber(r[cc], `Count on line ${r._line}`) }));
  }
  if (rows.length < 2) throw new UsageError('A funnel needs at least two stages.');
  return rows;
}

export function analyzeFunnel(stages, { confidence = 0.95, minCount = 30 } = {}) {
  const entrants = stages[0].count;
  if (!(entrants > 0)) throw new UsageError('The first stage has no people in it.');
  const warnings = [];
  const steps = [];
  for (let i = 1; i < stages.length; i++) {
    const from = stages[i - 1];
    const to = stages[i];
    const step = { from: from.stage, to: to.stage, entered: from.count, continued: to.count, usable: true };
    if (to.count > from.count) {
      step.usable = false;
      warnings.push(`"${to.stage}" has more people (${num(to.count)}) than "${from.stage}" before it (${num(from.count)}). These stages are not nested, so no rate is given for this step. Check that every stage counts only people who also reached the stage before.`);
    } else if (from.count === 0) {
      step.usable = false;
      warnings.push(`Nobody reached "${from.stage}", so the step after it has no rate.`);
    } else {
      step.lost = from.count - to.count;
      step.rate = wilson(to.count, from.count, confidence);
      step.dropRate = wilson(step.lost, from.count, confidence);
      step.shareOfEntrantsLost = wilson(step.lost, entrants, confidence);
      if (from.count < minCount) {
        step.small = true;
        warnings.push(`Only ${num(from.count)} people reached "${from.stage}". The rate for the next step is a rough guess: see how wide its range is.`);
      }
    }
    steps.push(step);
  }
  const nested = steps.every((s) => s.usable);
  const overall = stages.slice(1).map((s) => ({
    stage: s.stage,
    reached: s.count,
    rate: nested || s.count <= entrants ? wilson(Math.min(s.count, entrants), entrants, confidence) : null,
  }));

  const usable = steps.filter((s) => s.usable);
  const rank = (key) => {
    if (usable.length === 0) return { leader: null, tiedWith: [], separable: false };
    const sorted = [...usable].sort((a, b) => b[key].p - a[key].p);
    const leader = sorted[0];
    const tied = sorted.slice(1).filter((s) => intervalsOverlap(s[key], leader[key]));
    return { leader, tiedWith: tied, separable: tied.length === 0 };
  };
  return {
    confidence,
    entrants,
    stages,
    steps,
    overall,
    largestAbsoluteLoss: rank('shareOfEntrantsLost'),
    largestRelativeLoss: rank('dropRate'),
    warnings,
  };
}

const range = (ci) => `${pct(ci.lower)} to ${pct(ci.upper)}`;
const label = (s) => `${s.from} -> ${s.to}`;

export function formatFunnel(a) {
  const out = [];
  const last = a.overall[a.overall.length - 1];
  const conf = `${Math.round(a.confidence * 100)}%`;
  if (last.rate) out.push(`Of ${num(a.entrants)} people who reached "${a.stages[0].stage}", ${num(last.reached)} reached "${last.stage}": ${pct(last.rate.p, 2)} (likely range ${pct(last.rate.lower, 2)} to ${pct(last.rate.upper, 2)}).`);

  const abs = a.largestAbsoluteLoss;
  if (abs.leader) {
    out.push('');
    out.push(abs.separable
      ? `Most people lost: ${label(abs.leader)}. ${num(abs.leader.lost)} people stopped here, ${pct(abs.leader.shareOfEntrantsLost.p)} of everyone who entered.`
      : `Most people lost: cannot name one step. ${[abs.leader, ...abs.tiedWith].map((s) => `${label(s)} (${num(s.lost)})`).join(' and ')} are too close to tell apart with this much data.`);
    const rel = a.largestRelativeLoss;
    out.push(rel.separable
      ? `Steepest drop: ${label(rel.leader)}. ${pct(rel.leader.dropRate.p)} of the people who got this far stopped (likely range ${range(rel.leader.dropRate)}).`
      : `Steepest drop: cannot name one step. ${[rel.leader, ...rel.tiedWith].map((s) => `${label(s)} (${pct(s.dropRate.p)}, range ${range(s.dropRate)})`).join('; ')}. Their ranges overlap, so the order between them could be chance. Do not rank them on these numbers.`);
    out.push('"Most people lost" counts heads. "Steepest drop" is the share of people at that step who stopped. They often point at different steps, and neither says how hard a step is to fix.');
  }

  out.push('');
  out.push('Step by step');
  const rows = [['Step', 'Entered', 'Continued', 'Lost', 'Continue rate', `${conf} range`, 'Share of all entrants lost']];
  for (const s of a.steps) {
    rows.push(s.usable
      ? [label(s), num(s.entered), num(s.continued), num(s.lost), pct(s.rate.p), range(s.rate) + (s.small ? ' *' : ''), pct(s.shareOfEntrantsLost.p)]
      : [label(s), num(s.entered), num(s.continued), '-', 'not nested', '-', '-']);
  }
  out.push(table(rows));

  out.push('');
  out.push(`From the start ("${a.stages[0].stage}")`);
  const orows = [['Stage', 'Reached', 'Of entrants', `${conf} range`]];
  for (const o of a.overall) orows.push([o.stage, num(o.reached), o.rate ? pct(o.rate.p, 2) : '-', o.rate ? `${pct(o.rate.lower, 2)} to ${pct(o.rate.upper, 2)}` : '-']);
  out.push(table(orows));

  if (a.warnings.length) {
    out.push('');
    out.push('Warnings');
    for (const w of a.warnings) out.push(`- ${w}`);
  }
  out.push('');
  out.push(`How to read the ranges: each range is a Wilson ${conf} interval. Ranges built this way contain the true rate about ${Math.round(a.confidence * 100)} times in 100. The ranges cover chance only. They say nothing about tracking errors or stages defined differently from how people behave.`);
  return out.join('\n');
}

export async function main(argv) {
  const args = parseArgs(argv, { 'stage-column': 'string', 'count-column': 'string', confidence: 'number', 'min-count': 'number', json: 'boolean' });
  if (args._.length !== 1) throw new UsageError('Give one funnel file.');
  const confidence = args.confidence ?? 0.95;
  if (!(confidence > 0.5 && confidence < 1)) throw new UsageError('--confidence must be between 0.5 and 1, for example 0.95.');
  const stages = loadStages(args._[0], { stageColumn: args['stage-column'], countColumn: args['count-column'] });
  const analysis = analyzeFunnel(stages, { confidence, minCount: args['min-count'] ?? 30 });
  return { text: formatFunnel(analysis), json: analysis };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) runCli(main, USAGE);
