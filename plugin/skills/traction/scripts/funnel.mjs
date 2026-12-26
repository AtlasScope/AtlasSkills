#!/usr/bin/env node
// Funnel reader. Stage counts in, per-step and overall rates out, with Wilson intervals.
// Names the largest absolute loss and the largest relative loss separately, and refuses
// to rank steps whose intervals overlap. Reads one file, writes nothing.
import { existsSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { wilson, intervalsOverlap } from './lib/stats.mjs';
import { UsageError, csvObjects, readText, pickColumn, parseArgs, wholeNumber, pct, num, table, runCli } from './lib/io.mjs';

const USAGE = `Usage: node funnel.mjs <stages.csv|stages.json> [--stage-column NAME] [--count-column NAME]
                       [--confidence 0.95] [--min-count 30] [--json]

Input is the funnel in order, first stage on top. Each stage counts the people who reached it.
  CSV:  a header row with a stage column (stage, step, name) and a count column (count, users, n).
        Column names are matched without case or spaces ("Active users" is active_users). One row per
        stage: a file with one row per stage per day or per segment is refused, because adding daily
        unique counts counts a returning person once for each day.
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
    const sc = pickColumn(header, opts.stageColumn, ['stage', 'step', 'funnel_step', 'name', 'event', 'event_name', 'goal'], 'stage');
    const cc = pickColumn(header, opts.countColumn, ['count', 'users', 'active_users', 'total_users', 'unique_users', 'people', 'visitors', 'unique_conversions', 'sessions', 'n'], 'count');
    rows = records.map((r) => ({ stage: r[sc], count: wholeNumber(r[cc], `Count on line ${r._line}`), line: r._line }));
    const seen = new Map();
    for (const r of rows) {
      if (seen.has(r.stage)) {
        const by = header.filter((h) => h !== sc && h !== cc);
        throw new UsageError(`Stage "${r.stage}" appears on line ${seen.get(r.stage)} and line ${r.line}. A funnel needs one row per stage, in order.${by.length ? ` The other columns (${by.join(', ')}) suggest one row per day or segment: export the funnel for the whole period instead, or run one segment at a time.` : ''} Adding the rows up is not a fix when they count unique people: someone who came on two days would be counted twice.`);
      }
      seen.set(r.stage, r.line);
      delete r.line;
    }
    const unit = /^(sessions|visits|pageviews|views|events|hits)$/.exec(cc.replace(/[^a-z]/g, ''));
    if (unit) rows.unit = unit[1];
  }
  if (rows.length < 2) throw new UsageError('A funnel needs at least two stages.');
  return rows;
}

export function analyzeFunnel(stages, { confidence = 0.95, minCount = 30, unit = stages.unit } = {}) {
  const entrants = stages[0].count;
  if (!(entrants > 0)) throw new UsageError('The first stage has no people in it.');
  const warnings = [];
  // The intervals treat every counted thing as one independent person. Sessions and views are not people.
  if (unit) warnings.push(`The counts are ${unit}, not people. One person who came back is several ${unit}, so where this report says "people" read "${unit}", and the ranges are narrower than they would be for people. Rates per person need an export counted in people.`);
  const steps = [];
  // Once one stage is larger than the stage before it, the stages after it cannot be compared with the
  // first stage: nobody knows which of those people were among the entrants.
  let brokenAt = null;
  for (let i = 1; i < stages.length; i++) {
    const from = stages[i - 1];
    const to = stages[i];
    const step = { from: from.stage, to: to.stage, entered: from.count, continued: to.count, usable: true };
    if (to.count > from.count) {
      step.usable = false;
      brokenAt ??= to.stage;
      warnings.push(`"${to.stage}" has more people (${num(to.count)}) than "${from.stage}" before it (${num(from.count)}). These stages are not nested, so no rate is given for this step. Check that every stage counts only people who also reached the stage before.`);
    } else if (from.count === 0) {
      step.usable = false;
      warnings.push(`Nobody reached "${from.stage}", so the step after it has no rate.`);
    } else {
      step.lost = from.count - to.count;
      step.rate = wilson(to.count, from.count, confidence);
      step.dropRate = wilson(step.lost, from.count, confidence);
      if (brokenAt === null) step.shareOfEntrantsLost = wilson(step.lost, entrants, confidence);
      if (from.count < minCount) {
        step.small = true;
        warnings.push(`Only ${num(from.count)} people reached "${from.stage}". The rate for the next step is a rough guess: see how wide its range is.`);
      }
    }
    steps.push(step);
  }
  let broken = false;
  const overall = stages.slice(1).map((s) => {
    if (s.stage === brokenAt) broken = true;
    return { stage: s.stage, reached: s.count, rate: broken ? null : wilson(s.count, entrants, confidence) };
  });
  if (brokenAt !== null) warnings.push(`From "${brokenAt}" on, no stage is compared with "${stages[0].stage}" and no step is ranked by heads lost, because those people may not be among the ones who entered. Rebuild the funnel so each stage counts only people who also reached the stage before.`);

  const usable = steps.filter((s) => s.usable);
  const rank = (key) => {
    const pool = usable.filter((s) => s[key]);
    if (pool.length === 0) return { leader: null, tiedWith: [], separable: false };
    const sorted = [...pool].sort((a, b) => b[key].p - a[key].p);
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
    brokenAt,
    unit: unit ?? 'people',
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
  if (!last.rate) out.push(`No end-to-end rate. "${a.brokenAt}" has more people than the stage before it, so the stages are not nested and the people at the end cannot be counted as a share of the people at the start. See the warnings.`);
  if (last.rate) out.push(`Of ${num(a.entrants)} ${a.unit} ${a.unit === 'people' ? 'who' : 'that'} reached "${a.stages[0].stage}", ${num(last.reached)} reached "${last.stage}": ${pct(last.rate.p, 2)} (likely range ${pct(last.rate.lower, 2)} to ${pct(last.rate.upper, 2)}).`);

  const abs = a.largestAbsoluteLoss;
  const rel = a.largestRelativeLoss;
  if (abs.leader || rel.leader) out.push('');
  if (abs.leader) {
    out.push(abs.separable
      ? `Most people lost: ${label(abs.leader)}. ${num(abs.leader.lost)} ${a.unit} stopped here, ${pct(abs.leader.shareOfEntrantsLost.p)} of everyone who entered.`
      : `Most people lost: cannot name one step. ${[abs.leader, ...abs.tiedWith].map((s) => `${label(s)} (${num(s.lost)})`).join(' and ')} are too close to tell apart with this much data.`);
  }
  if (rel.leader) {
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
      ? [label(s), num(s.entered), num(s.continued), num(s.lost), pct(s.rate.p), range(s.rate) + (s.small ? ' *' : ''), s.shareOfEntrantsLost ? pct(s.shareOfEntrantsLost.p) : '-']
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

if (existsSync(process.argv[1] ?? '') && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) runCli(main, USAGE);
