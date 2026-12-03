#!/usr/bin/env node
// Retention reader. An events file or a cohort table in, a cohort retention table and a
// pooled curve out, with a statement of whether the curve flattens and at what level.
// Reads one file, writes nothing.
import { fileURLToPath } from 'node:url';
import { wilson } from './lib/stats.mjs';
import { UsageError, csvObjects, readText, pickColumn, parseArgs, wholeNumber, pct, num, table, runCli } from './lib/io.mjs';

const USAGE = `Usage: node retention.mjs <file.csv> [--period day|week|month] [--event NAME] [--as-of YYYY-MM-DD]
                          [--user-column NAME] [--time-column NAME] [--event-column NAME]
                          [--min-cohort 30] [--flat-threshold 0.03] [--confidence 0.95] [--json]

Two input shapes, detected from the header:
  Events:  one row per thing a person did. Columns: a user id (user_id, user) and a time
           (timestamp, time, date, ISO 8601). Optional event column; --event keeps only that event
           as the sign of coming back. A person's first row of any kind starts their clock.
  Cohorts: one row per cohort and period. Columns: cohort, period (0, 1, 2 ...), users (or active).
           Period 0 is the cohort's size. Leave out periods that have not finished yet.

A period is 1, 7 or 30 days counted from each person's own first day. People are grouped into
cohorts by the calendar day, week (Monday start, UTC) or month of that first day.`;

const DAY = 86400000;
const PERIOD_DAYS = { day: 1, week: 7, month: 30 };

function cohortStart(ms, period) {
  const d = new Date(ms);
  if (period === 'month') return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  const day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  if (period === 'day') return day;
  return day - ((d.getUTCDay() + 6) % 7) * DAY;
}

function cohortEnd(start, period) {
  if (period === 'month') { const d = new Date(start); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); }
  return start + PERIOD_DAYS[period] * DAY;
}

const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

function parseTime(value, line) {
  const v = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(value) ? `${value.replace(' ', 'T')}Z` : value;
  const ms = Date.parse(v);
  if (!Number.isFinite(ms)) throw new UsageError(`Line ${line}: cannot read "${value}" as a date or time. Use ISO 8601, for example 2026-03-09 or 2026-03-09T14:05:00Z.`);
  return ms;
}

// Returns cohorts: [{ cohort, size, active: [n0, n1, ...] }] with null for periods not yet finished.
export function cohortsFromEvents(records, { userColumn, timeColumn, eventColumn, event, period = 'week', asOf } = {}) {
  const len = PERIOD_DAYS[period] * DAY;
  const first = new Map();
  const rows = [];
  let dataEnd = -Infinity;
  for (const r of records) {
    const user = r[userColumn];
    if (!user) throw new UsageError(`Line ${r._line}: no user id.`);
    const t = parseTime(r[timeColumn], r._line);
    if (t > dataEnd) dataEnd = t;
    if (!first.has(user) || t < first.get(user)) first.set(user, t);
    rows.push({ user, t, counts: !event || !eventColumn || r[eventColumn] === event });
  }
  if (rows.length === 0) throw new UsageError('The file has a header but no rows.');
  const end = asOf ?? dataEnd;
  const cohorts = new Map();
  for (const [user, t0] of first) {
    const start = cohortStart(t0, period);
    if (!cohorts.has(start)) cohorts.set(start, { start, users: new Set(), seen: new Map() });
    cohorts.get(start).users.add(user);
  }
  for (const { user, t, counts } of rows) {
    if (!counts) continue;
    const t0 = first.get(user);
    const k = Math.floor((t - t0) / len);
    if (k < 1) continue;
    const c = cohorts.get(cohortStart(t0, period));
    if (!c.seen.has(k)) c.seen.set(k, new Set());
    c.seen.get(k).add(user);
  }
  const result = [];
  for (const c of [...cohorts.values()].sort((a, b) => a.start - b.start)) {
    // Period k is finished for the whole cohort once its last possible joiner has had k + 1 full periods.
    const lastJoin = cohortEnd(c.start, period);
    const complete = Math.max(0, Math.floor((end - lastJoin) / len) - 1);
    const active = [c.users.size];
    for (let k = 1; k <= complete; k++) active.push(c.seen.get(k)?.size ?? 0);
    result.push({ cohort: iso(c.start), size: c.users.size, active });
  }
  return { cohorts: result, dataEnd: iso(end) };
}

export function cohortsFromTable(records, header) {
  const cc = pickColumn(header, null, ['cohort'], 'cohort');
  const pc = pickColumn(header, null, ['period', 'week', 'month', 'day'], 'period');
  const uc = pickColumn(header, null, ['users', 'active', 'count', 'n'], 'users');
  const by = new Map();
  for (const r of records) {
    if (r[uc] === '') continue;
    const k = wholeNumber(r[pc], `Period on line ${r._line}`);
    if (!by.has(r[cc])) by.set(r[cc], []);
    by.get(r[cc])[k] = wholeNumber(r[uc], `Users on line ${r._line}`);
  }
  const cohorts = [];
  for (const [cohort, arr] of by) {
    if (arr[0] === undefined) throw new UsageError(`Cohort "${cohort}" has no period 0 row, so its size is unknown.`);
    const active = [];
    for (let k = 0; k < arr.length; k++) {
      if (arr[k] === undefined) break;
      if (arr[k] > arr[0]) throw new UsageError(`Cohort "${cohort}" period ${k} has ${arr[k]} users, more than its size of ${arr[0]}.`);
      active.push(arr[k]);
    }
    cohorts.push({ cohort, size: arr[0], active });
  }
  return { cohorts, dataEnd: null };
}

export function analyzeRetention(cohorts, { minCohort = 30, flatThreshold = 0.03, confidence = 0.95, period = 'week' } = {}) {
  const warnings = [];
  const maxK = Math.max(...cohorts.map((c) => c.active.length - 1));
  const small = cohorts.filter((c) => c.size < minCohort);
  for (const c of small) warnings.push(`Cohort ${c.cohort} has only ${num(c.size)} people. One person is ${pct(1 / c.size, 0)} of it, so its row swings on chance. Do not read a trend into it.`);

  const curve = [];
  for (let k = 1; k <= maxK; k++) {
    const withK = cohorts.filter((c) => c.active.length > k);
    const size = withK.reduce((s, c) => s + c.size, 0);
    const active = withK.reduce((s, c) => s + c.active[k], 0);
    curve.push({ period: k, cohorts: withK.length, people: size, active, rate: wilson(active, size, confidence) });
  }

  // The shape is judged on the same cohorts at both ends, so a lucky or unlucky old cohort
  // cannot pass for a change over time. The horizon is the latest period that at least three
  // cohorts have finished (or every cohort, when there are fewer than three).
  const shape = { verdict: 'too-short', flatThreshold };
  const need = Math.min(3, cohorts.length);
  let horizon = 0;
  for (let k = maxK; k >= 1; k--) {
    const set = cohorts.filter((c) => c.active.length > k);
    if (set.length >= need && set.reduce((s, c) => s + c.size, 0) >= minCohort) { horizon = k; break; }
  }
  if (horizon < 4) {
    shape.text = `Too early to say whether people stay. ${horizon === 0 ? 'No' : `Only ${horizon}`} finished ${period}${horizon === 1 ? '' : 's'} after the first ${horizon === 1 ? 'has' : 'have'} enough cohorts and people behind ${horizon === 1 ? 'it' : 'them'}; the curve needs four or more before its shape means anything.`;
  } else {
    const set = cohorts.filter((c) => c.active.length > horizon);
    const people = set.reduce((s, c) => s + c.size, 0);
    const midK = Math.ceil(horizon / 2);
    const mid = wilson(set.reduce((s, c) => s + c.active[midK], 0), people, confidence);
    const last = wilson(set.reduce((s, c) => s + c.active[horizon], 0), people, confidence);
    const decay = mid.p > 0 ? 1 - (last.p / mid.p) ** (1 / (horizon - midK)) : 0;
    Object.assign(shape, { from: midK, to: horizon, cohorts: set.length, people, start: mid, level: last, decayPerPeriod: decay });
    const basis = `Judged on the ${set.length} cohort${set.length === 1 ? '' : 's'} (${num(people)} people) that have finished ${period} ${horizon}`;
    const tail = `between ${period} ${midK} and ${period} ${horizon} they went from ${pct(mid.p)} to ${pct(last.p)} active`;
    const lvl = `${pct(last.p)} (likely range ${pct(last.lower)} to ${pct(last.upper)})`;
    if (last.upper < 0.02) {
      shape.verdict = 'to-zero';
      shape.text = `Retention goes to zero. By ${period} ${horizon} only ${lvl} of people are still active. Nobody is staying, so more sign-ups will not build a user base. ${basis}.`;
    } else if (decay <= flatThreshold) {
      shape.verdict = 'flattens';
      shape.text = `Retention flattens at about ${lvl}. A group of people keeps using the product. ${basis}: ${tail}, a loss of ${pct(Math.max(0, decay))} of the remaining people per ${period}.`;
    } else if (last.upper < mid.lower) {
      shape.verdict = 'still-falling';
      shape.text = `Retention has not flattened. ${basis}: ${tail}, losing ${pct(decay)} of the remaining people each ${period}, and the fall is larger than chance explains. There is no level it settles at yet.`;
    } else {
      shape.verdict = 'unclear';
      shape.text = `Retention is somewhere near ${lvl} and it is too early to say whether it has flattened. ${basis}: ${tail}. That looks like a loss of ${pct(decay)} of the remaining people per ${period}, but the two ranges overlap, so the fall could be chance. More finished ${period}s or bigger cohorts will settle it.`;
    }
    if (people < 100) warnings.push(`The level rests on ${num(people)} people, so it is a rough figure: see its range.`);
  }
  if (cohorts.some((c) => c.active.length - 1 < maxK)) warnings.push('Newer cohorts have fewer finished periods. Later points on the pooled curve come from older cohorts only, so its tail can move because of which cohorts are left, with no change in behaviour. The headline is judged on a fixed set of cohorts for that reason.');
  return { period, confidence, minCohort, cohorts: cohorts.map((c) => ({ ...c, small: c.size < minCohort })), curve, shape, warnings };
}

export function formatRetention(a, dataEnd) {
  const out = [a.shape.text, ''];
  const maxK = a.curve.length;
  out.push(`Pooled curve (share of people active in each ${a.period} after their first)`);
  const rows = [[a.period[0].toUpperCase() + a.period.slice(1), 'Active', 'Of', 'Rate', `${Math.round(a.confidence * 100)}% range`, 'Cohorts']];
  for (const p of a.curve) rows.push([String(p.period), num(p.active), num(p.people), pct(p.rate.p), `${pct(p.rate.lower)} to ${pct(p.rate.upper)}`, String(p.cohorts)]);
  out.push(table(rows));
  out.push('');
  out.push('Cohort table ("-" means that period has not finished for the whole cohort; * marks a small cohort)');
  const head = ['Cohort', 'People'];
  for (let k = 1; k <= maxK; k++) head.push(`${a.period[0]}${k}`);
  const crow = [head];
  for (const c of a.cohorts) {
    const r = [c.cohort + (c.small ? ' *' : ''), num(c.size)];
    for (let k = 1; k <= maxK; k++) r.push(c.active[k] === undefined ? '-' : pct(c.active[k] / c.size, 0));
    crow.push(r);
  }
  out.push(table(crow));
  if (a.warnings.length) {
    out.push('', 'Warnings');
    for (const w of a.warnings) out.push(`- ${w}`);
  }
  out.push('', `How this was counted: a person is active in ${a.period} N if they did something between N and N+1 ${a.period}s after their own first day. "Flattens" means those cohorts lost ${pct(a.shape.flatThreshold, 0)} or less of their remaining people per ${a.period} over the second half of their finished periods; that cut-off is a convention, set with --flat-threshold.${dataEnd ? ` Data runs to ${dataEnd}.` : ''}`);
  return out.join('\n');
}

export async function main(argv) {
  const args = parseArgs(argv, { period: 'string', event: 'string', 'as-of': 'string', 'user-column': 'string', 'time-column': 'string', 'event-column': 'string', 'min-cohort': 'number', 'flat-threshold': 'number', confidence: 'number', json: 'boolean' });
  if (args._.length !== 1) throw new UsageError('Give one CSV file.');
  const period = args.period ?? 'week';
  if (!PERIOD_DAYS[period]) throw new UsageError('--period must be day, week or month.');
  const { header, records } = csvObjects(readText(args._[0]));
  let loaded;
  if (header.includes('cohort')) loaded = cohortsFromTable(records, header);
  else {
    const userColumn = pickColumn(header, args['user-column'], ['user_id', 'user', 'userid', 'account_id', 'customer_id', 'id'], 'user');
    const timeColumn = pickColumn(header, args['time-column'], ['timestamp', 'time', 'date', 'occurred_at', 'created_at'], 'time');
    const eventColumn = args['event-column']?.toLowerCase() ?? ['event', 'event_name', 'name', 'action'].find((c) => header.includes(c));
    if (args.event && !eventColumn) throw new UsageError('--event was given but the file has no event column.');
    if (args.event && !records.some((r) => r[eventColumn] === args.event)) throw new UsageError(`No rows have the event "${args.event}".`);
    loaded = cohortsFromEvents(records, { userColumn, timeColumn, eventColumn, event: args.event, period, asOf: args['as-of'] ? parseTime(args['as-of'], 0) : undefined });
  }
  const analysis = analyzeRetention(loaded.cohorts, { minCohort: args['min-cohort'] ?? 30, flatThreshold: args['flat-threshold'] ?? 0.03, confidence: args.confidence ?? 0.95, period });
  return { text: formatRetention(analysis, loaded.dataEnd), json: { ...analysis, dataEnd: loaded.dataEnd } };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) runCli(main, USAGE);
