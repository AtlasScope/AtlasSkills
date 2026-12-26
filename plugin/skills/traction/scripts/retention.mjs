#!/usr/bin/env node
// Retention reader. An events file or a cohort table in, a cohort retention table and a
// pooled curve out, with a statement of whether the curve flattens and at what level.
// Reads one file, writes nothing.
import { existsSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { wilson } from './lib/stats.mjs';
import { UsageError, csvObjects, readText, pickColumn, findColumn, parseArgs, wholeNumber, pct, num, table, runCli } from './lib/io.mjs';

const USAGE = `Usage: node retention.mjs <file.csv> [--period day|week|month] [--event NAME] [--as-of YYYY-MM-DD]
                          [--date-order dmy|mdy]
                          [--user-column NAME] [--time-column NAME] [--event-column NAME]
                          [--min-cohort 30] [--flat-threshold 0.03] [--confidence 0.95] [--json]

Two input shapes, detected from the header:
  Events:  one row per thing a person did. Columns: a user id (user_id, distinct_id, customer_id ...)
           and a time (timestamp, event_date, created ...: ISO 8601, 20260309, Unix time, or dates
           with slashes plus --date-order when the file does not settle it). Rows with no user id are
           left out and counted. Optional event column; --event keeps only that event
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

// Times are read as UTC. Accepted: ISO 8601 dates and times (a space instead of T is fine), 20260309
// (GA4 event_date), Unix time in seconds, milliseconds or microseconds (GA4 event_timestamp), and
// day/month/year or month/day/year with slashes once the order is known.
export function parseTime(value, line, dateOrder) {
  const v = String(value).trim();
  let m;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return checked(Date.parse(`${v}T00:00:00Z`), v, line);
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(v)) return checked(Date.parse(`${v.replace(' ', 'T')}Z`), v, line);
  if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(v))) return checked(Date.UTC(+m[1], +m[2] - 1, +m[3]), v, line, +m[2], +m[3]);
  if (/^\d{9,10}$/.test(v)) return Number(v) * 1000;
  if (/^\d{12,13}$/.test(v)) return Number(v);
  if (/^\d{15,16}$/.test(v)) return Math.floor(Number(v) / 1000);
  if ((m = /^(\d{1,2})[/.](\d{1,2})[/.](\d{2}|\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(v))) {
    if (!dateOrder) throw new UsageError(`Line ${line}: "${v}" could be day/month or month/day. Say which with --date-order dmy or --date-order mdy.`);
    const [d, mo] = dateOrder === 'dmy' ? [+m[1], +m[2]] : [+m[2], +m[1]];
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return checked(Date.UTC(y, mo - 1, d, +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0)), v, line, mo, d);
  }
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?\s*(Z|UTC|[+-]\d{2}:?\d{2})$/i.test(v)) return checked(Date.parse(v.replace(' ', 'T').replace(/\s*UTC$/i, 'Z')), v, line);
  throw new UsageError(`Line ${line}: cannot read "${v}" as a date or time. Use ISO 8601, for example 2026-03-09 or 2026-03-09T14:05:00Z.`);
}

function checked(ms, v, line, month, day) {
  if (!Number.isFinite(ms) || (month !== undefined && (month < 1 || month > 12 || day < 1 || day > 31 || new Date(ms).getUTCDate() !== day))) {
    throw new UsageError(`Line ${line}: "${v}" is not a real date.${month > 12 ? ' Check --date-order.' : ''}`);
  }
  return ms;
}

// For dates written with slashes, the order is settled by any value whose first or second part is over 12.
export function guessDateOrder(values) {
  let dmy = false;
  let mdy = false;
  for (const v of values) {
    const m = /^(\d{1,2})[/.](\d{1,2})[/.]\d{2,4}/.exec(String(v).trim());
    if (!m) continue;
    if (+m[1] > 12) dmy = true;
    if (+m[2] > 12) mdy = true;
  }
  return dmy && !mdy ? 'dmy' : mdy && !dmy ? 'mdy' : null;
}

// Returns cohorts: [{ cohort, size, active: [n0, n1, ...] }] with null for periods not yet finished.
export function cohortsFromEvents(records, { userColumn, timeColumn, eventColumn, event, period = 'week', asOf, dateOrder } = {}) {
  const len = PERIOD_DAYS[period] * DAY;
  const first = new Map();
  const rows = [];
  const notes = [];
  let dataEnd = -Infinity;
  let dataStart = Infinity;
  let noUser = 0;
  const order = dateOrder ?? guessDateOrder(records.map((r) => r[timeColumn]));
  for (const r of records) {
    const user = r[userColumn];
    // Guest checkouts and signed-out visits have no id. They cannot be followed, so they are left out and counted.
    if (!user) { noUser++; continue; }
    const t = parseTime(r[timeColumn], r._line, order);
    if (t < dataStart) dataStart = t;
    if (t > dataEnd) dataEnd = t;
    if (!first.has(user) || t < first.get(user)) first.set(user, t);
    rows.push({ user, t, counts: !event || !eventColumn || r[eventColumn] === event });
  }
  if (rows.length === 0) throw new UsageError(noUser ? `None of the ${num(noUser)} rows has a user id in "${userColumn}". Pick another column with --user-column.` : 'The file has a header but no rows.');
  if (noUser) notes.push(`${num(noUser)} of ${num(records.length)} rows (${pct(noUser / records.length)}) have no user id and were left out. Whoever those rows belong to (guests, signed-out visitors) is not in this table.`);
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
  // Everyone already using the product when the export begins has their "first day" on its first day.
  if (result.length > 1) {
    result[0].leftOpen = true;
    notes.push(`The first cohort (${result[0].cohort}) starts when the data starts, ${iso(dataStart)}. Anyone who was already a user before then is counted as new in it, so its row likely shows more people staying than a truly new cohort would. It is shown with a ^ and left out of the headline. Export from an earlier date to judge it; if the export already starts at launch, the first cohort is real and can be read.`);
  }
  if (dataEnd - dataStart >= 365 * DAY && period !== 'day') notes.push('The data covers more than a year. Buying that rises and falls with the calendar (holidays, seasons) moves each cohort\'s row at different periods, so compare cells for the same calendar month before reading a rise or fall as a change in how people stay.');
  return { cohorts: result, dataEnd: iso(end), notes };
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
  return { cohorts, dataEnd: null, notes: [] };
}

export function analyzeRetention(cohorts, { minCohort = 30, flatThreshold = 0.03, confidence = 0.95, period = 'week', notes = [] } = {}) {
  const warnings = [...notes];
  const maxK = Math.max(...cohorts.map((c) => c.active.length - 1));
  const small = cohorts.filter((c) => c.size < minCohort);
  for (const c of small) warnings.push(`Cohort ${c.cohort} has only ${num(c.size)} ${c.size === 1 ? 'person' : 'people'}. One person is ${pct(1 / c.size, 0)} of it, so its row swings on chance. Do not read a trend into it.`);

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
  const judged = cohorts.filter((c) => !c.leftOpen);
  const need = Math.min(3, judged.length);
  let horizon = 0;
  for (let k = maxK; k >= 1 && need > 0; k--) {
    const set = judged.filter((c) => c.active.length > k);
    if (set.length >= need && set.reduce((s, c) => s + c.size, 0) >= minCohort) { horizon = k; break; }
  }
  if (horizon < 4) {
    shape.text = `Too early to say whether people stay. ${horizon === 0 ? 'No' : `Only ${horizon}`} finished ${period}${horizon === 1 ? '' : 's'} after the first ${horizon === 1 ? 'has' : 'have'} enough cohorts and people behind ${horizon === 1 ? 'it' : 'them'}; the curve needs four or more before its shape means anything.`;
  } else {
    const set = judged.filter((c) => c.active.length > horizon);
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
    } else if (last.lower > mid.upper) {
      shape.verdict = 'rising';
      shape.text = `Retention rose, which a curve of people staying cannot do on its own. ${basis}: ${tail}, more than chance explains. Something brought people back late (a season, a sale, a campaign, a change in tracking), so no level can be read from this. Look at which calendar months the rise falls in.`;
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

export function formatRetention(a, dataEnd, used) {
  const out = [a.shape.text, ''];
  const maxK = a.curve.length;
  out.push(`Pooled curve (share of people active in each ${a.period} after their first)`);
  const rows = [[a.period[0].toUpperCase() + a.period.slice(1), 'Active', 'Of', 'Rate', `${Math.round(a.confidence * 100)}% range`, 'Cohorts']];
  for (const p of a.curve) rows.push([String(p.period), num(p.active), num(p.people), pct(p.rate.p), `${pct(p.rate.lower)} to ${pct(p.rate.upper)}`, String(p.cohorts)]);
  out.push(table(rows));
  out.push('');
  out.push('Cohort table ("-" means that period has not finished for the whole cohort; * marks a small cohort; ^ marks a first cohort that includes people who started before the data)');
  const head = ['Cohort', 'People'];
  for (let k = 1; k <= maxK; k++) head.push(`${a.period[0]}${k}`);
  const crow = [head];
  for (const c of a.cohorts) {
    const r = [c.cohort + (c.small ? ' *' : '') + (c.leftOpen ? ' ^' : ''), num(c.size)];
    for (let k = 1; k <= maxK; k++) r.push(c.active[k] === undefined ? '-' : pct(c.active[k] / c.size, 0));
    crow.push(r);
  }
  out.push(table(crow));
  if (a.warnings.length) {
    out.push('', 'Warnings');
    for (const w of a.warnings) out.push(`- ${w}`);
  }
  out.push('', `How this was counted: a person is active in ${a.period} N if they did something between N and N+1 ${a.period}s after their own first day. "Flattens" means those cohorts lost ${pct(a.shape.flatThreshold, 0)} or less of their remaining people per ${a.period} over the second half of their finished periods; that cut-off is a convention, set with --flat-threshold.${dataEnd ? ` Data runs to ${dataEnd}.` : ''}${used ? ` People were told apart by "${used.user}" and dated by "${used.time}"${used.event ? `, with "${used.event}" counted as coming back` : ''}.` : ''}`);
  return out.join('\n');
}

// Matched without case, spaces or punctuation. Product analytics names first, then billing and shop exports.
const USER_COLUMNS = ['user_id', 'user', 'userid', 'distinct_id', 'person_id', 'user_pseudo_id', 'account_id', 'customer_id', 'customer', 'client_id', 'id'];
const TIME_COLUMNS = ['timestamp', 'time', 'event_timestamp', 'date', 'event_date', 'occurred_at', 'created_at', 'created_utc', 'created_date_utc', 'created', 'invoice_date', 'order_date'];

function negativeRows(records, header) {
  const column = findColumn(header, ['quantity', 'qty', 'amount', 'total', 'revenue', 'value', 'price']);
  if (!column) return null;
  const count = records.filter((r) => /^-\d/.test(String(r[column]).replace(/[^\d.-]/g, ''))).length;
  return count ? { column, count } : null;
}

export async function main(argv) {
  const args = parseArgs(argv, { period: 'string', event: 'string', 'as-of': 'string', 'date-order': 'string', 'user-column': 'string', 'time-column': 'string', 'event-column': 'string', 'min-cohort': 'number', 'flat-threshold': 'number', confidence: 'number', json: 'boolean' });
  if (args._.length !== 1) throw new UsageError('Give one CSV file.');
  const period = args.period ?? 'week';
  if (!PERIOD_DAYS[period]) throw new UsageError('--period must be day, week or month.');
  const dateOrder = args['date-order'];
  if (dateOrder && dateOrder !== 'dmy' && dateOrder !== 'mdy') throw new UsageError('--date-order must be dmy or mdy.');
  const { header, records } = csvObjects(readText(args._[0]));
  let loaded;
  let used;
  if (findColumn(header, ['cohort'])) loaded = cohortsFromTable(records, header);
  else {
    // GA4 and similar exports carry a signed-in id that is often empty beside a device id that is always filled.
    // Without --user-column, the first likely column that is filled on at least half the rows is used.
    const filled = (c) => records.filter((r) => r[c]).length >= records.length / 2;
    const userColumn = args['user-column'] ? pickColumn(header, args['user-column'], [], 'user')
      : USER_COLUMNS.map((c) => findColumn(header, [c])).find((c) => c !== undefined && filled(c)) ?? pickColumn(header, null, USER_COLUMNS, 'user');
    const timeColumn = pickColumn(header, args['time-column'], TIME_COLUMNS, 'time');
    const eventColumn = args['event-column'] ? pickColumn(header, args['event-column'], [], 'event') : findColumn(header, ['event', 'event_name', 'name', 'action', 'type']);
    if (args.event && !eventColumn) throw new UsageError('--event was given but the file has no event column.');
    if (args.event && !records.some((r) => r[eventColumn] === args.event)) throw new UsageError(`No rows have the event "${args.event}".`);
    used = { user: userColumn, time: timeColumn, event: args.event };
    loaded = cohortsFromEvents(records, { userColumn, timeColumn, eventColumn, event: args.event, period, dateOrder, asOf: args['as-of'] ? parseTime(args['as-of'], 0) : undefined });
    const neg = negativeRows(records, header);
    if (neg) loaded.notes.push(`${num(neg.count)} rows have a negative "${neg.column}". Refunds, returns and cancellations are being counted as someone coming back. Remove them first unless that is what you mean.`);
  }
  const analysis = analyzeRetention(loaded.cohorts, { minCohort: args['min-cohort'] ?? 30, flatThreshold: args['flat-threshold'] ?? 0.03, confidence: args.confidence ?? 0.95, period, notes: loaded.notes });
  return { text: formatRetention(analysis, loaded.dataEnd, used), json: { ...analysis, dataEnd: loaded.dataEnd, columns: used ?? null } };
}

if (existsSync(process.argv[1] ?? '') && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) runCli(main, USAGE);
