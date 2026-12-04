// The funnel and retention readers on small invented rows laid out the way analytics, billing and shop
// tools export them. Column names follow each tool's documentation; every value here is made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run, tempFile } from './helpers.mjs';
import { analyzeFunnel } from '../scripts/funnel.mjs';
import { parseTime, guessDateOrder } from '../scripts/retention.mjs';

const funnel = (csv, ...args) => run('funnel.mjs', [tempFile('f.csv', csv).path, ...args]);
const retention = (csv, ...args) => run('retention.mjs', [tempFile('e.csv', csv).path, ...args]);

test('funnel: column names are matched without case or spaces, and title lines above the table are skipped', () => {
  const r = funnel('# Funnel exploration\n# Start date: 20260301\nStep,Active users\n1. first_visit,"1,200"\n2. sign_up,300\n3. purchase,30\n');
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /^Of 1,200 people who reached "1\. first_visit", 30 reached "3\. purchase"/);
});

test('funnel: one row per stage per day is refused, with the reason, instead of read as more stages', () => {
  // Plausible's imported_custom_events layout: date, name, visitors per day.
  const r = funnel('date,name,link_url,path,visitors,events\n2026-03-01,Signup,,,4,4\n2026-03-01,Purchase,,,1,1\n2026-03-02,Signup,,,3,3\n');
  assert.equal(r.code, 2);
  assert.match(r.err, /Stage "Signup" appears on line 2 and line 4/);
  assert.match(r.err, /date, link_url, path, events/);
  assert.match(r.err, /counted twice/);
});

test('funnel: after a stage larger than the one before, nothing is compared with the first stage', () => {
  const a = analyzeFunnel([{ stage: 'Viewed', count: 14 }, { stage: 'Downloaded', count: 1650 }, { stage: 'Saved', count: 1 }]);
  assert.equal(a.brokenAt, 'Downloaded');
  assert.ok(a.overall.every((o) => o.rate === null));
  assert.equal(a.largestAbsoluteLoss.leader, null);
  assert.equal(a.steps[1].shareOfEntrantsLost, undefined);
  const r = funnel('stage,users\nViewed,14\nDownloaded,1650\nSaved,1\n');
  assert.match(r.out, /^No end-to-end rate\./);
  assert.doesNotMatch(r.out, /\b(?:[2-9]\d\d|1[1-9]\d|10[1-9]|\d{4,})(?:\.\d)?%/); // no share above 100%
});

test('funnel: sessions are named as sessions, with a warning that they are not people', () => {
  const r = funnel('step,sessions\nLanded,500\nViewed a product,300\nBought,20\n');
  assert.match(r.out, /^Of 500 sessions that reached "Landed"/);
  assert.match(r.out, /The counts are sessions, not people/);
});

test('retention: PostHog-style events (event, distinct_id, ISO timestamp with milliseconds)', () => {
  const rows = ['event,distinct_id,timestamp'];
  for (let u = 0; u < 3; u++) for (const d of ['02', '10', '17']) rows.push(`$pageview,u${u},2026-03-${d}T09:00:00.120Z`);
  rows.push('$pageview,late,2026-04-30T00:00:00.000Z');
  const r = retention(rows.join('\n'), '--json');
  assert.equal(r.code, 0, r.err);
  const j = JSON.parse(r.out);
  assert.equal(j.columns.user, 'distinct_id');
  assert.equal(j.cohorts[0].size, 3);
  assert.equal(j.cohorts[0].active[1], 3);
});

test('retention: GA4 export (event_date YYYYMMDD, event_timestamp in microseconds, mostly empty user_id)', () => {
  assert.equal(parseTime('20260309', 1), Date.UTC(2026, 2, 9));
  assert.equal(parseTime('1773050400000000', 1), Date.UTC(2026, 2, 9, 10));
  assert.equal(parseTime('1773050400', 1), Date.UTC(2026, 2, 9, 10));
  const rows = ['event_date,event_timestamp,event_name,user_pseudo_id,user_id'];
  rows.push('20260302,1772445600000000,first_visit,d1,');
  rows.push('20260310,1773136800000000,page_view,d1,');
  rows.push('20260302,1772445600000000,first_visit,d2,acct-9');
  rows.push('20260302,1772445600000000,first_visit,d3,');
  const r = retention(rows.join('\n'), '--json');
  assert.equal(r.code, 0, r.err);
  const j = JSON.parse(r.out);
  // user_id is filled on one row in four, so the device id is used and nobody is dropped.
  assert.equal(j.columns.user, 'user_pseudo_id');
  assert.equal(j.columns.time, 'event_timestamp');
  assert.equal(j.cohorts[0].size, 3);
});

test('retention: billing rows dated by created_utc or Unix created, people by customer', () => {
  const r = retention('id,customer,created,amount\nch_1,cus_a,1772445600,1200\nch_2,cus_a,1775124000,1200\nch_3,cus_b,1772445600,1200\n', '--json');
  assert.equal(r.code, 0, r.err);
  assert.equal(JSON.parse(r.out).columns.user, 'customer');
});

test('retention: shop orders with blank customer ids, refunds and day-first dates', () => {
  const csv = [
    'Invoice,Quantity,InvoiceDate,Price,Customer ID',
    '1001,2,02/03/2026 09:15,3.5,c1',
    '1002,1,02/03/2026 10:00,3.5,',
    'C1003,-2,15/03/2026 11:00,3.5,c1',
    '1004,1,20/04/2026 11:00,3.5,c2',
  ].join('\n');
  const r = retention(csv, '--period', 'month');
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /1 of 4 rows \(25\.0%\) have no user id and were left out/);
  assert.match(r.out, /1 rows have a negative "quantity"/);
  assert.match(r.out, /dated by "invoicedate"/);
});

test('retention: slash dates are not guessed when the file cannot settle the order', () => {
  assert.equal(guessDateOrder(['02/03/2026', '13/03/2026']), 'dmy');
  assert.equal(guessDateOrder(['03/02/2026', '03/13/2026']), 'mdy');
  assert.equal(guessDateOrder(['02/03/2026', '04/05/2026']), null);
  const r = retention('user,date\na,02/03/2026\na,04/05/2026\n');
  assert.equal(r.code, 2);
  assert.match(r.err, /--date-order dmy or --date-order mdy/);
  assert.equal(retention('user,date\na,02/03/2026\na,04/05/2026\n', '--date-order', 'dmy').code, 0);
  assert.throws(() => parseTime('31/02/2026', 1, 'dmy'), /not a real date/);
});

test('retention: the first cohort of an export is marked and kept out of the headline', () => {
  // Cohort one is everyone already active when the export starts; it looks loyal. Later cohorts fade.
  const rows = ['user,date'];
  const add = (u, days) => { for (const d of days) rows.push(`${u},${new Date(Date.UTC(2026, 0, 5) + d * 86400000).toISOString().slice(0, 10)}`); };
  for (let i = 0; i < 40; i++) add(`old${i}`, [0, 8, 15, 22, 29, 36, 43, 50, 57, 64]);
  for (const w of [1, 2, 3]) for (let i = 0; i < 40; i++) add(`n${w}-${i}`, i < 4 ? [7 * w, 7 * w + 8, 7 * w + 15, 7 * w + 22, 7 * w + 29, 7 * w + 36, 7 * w + 43, 7 * w + 50] : [7 * w]);
  add('end', [90]);
  const r = retention(rows.join('\n'), '--json');
  const j = JSON.parse(r.out);
  assert.equal(j.cohorts[0].leftOpen, true);
  assert.ok(j.shape.level.p < 0.2, `level ${j.shape.level?.p} should come from the new cohorts only`);
  assert.ok(j.warnings.some((w) => /starts when the data starts/.test(w)));
});

test('retention: a fixed set of cohorts that comes back more later is called a rise, not flattening', async () => {
  const { analyzeRetention } = await import('../scripts/retention.mjs');
  const c = (name) => ({ cohort: name, size: 400, active: [400, 120, 100, 80, 64, 64, 64, 64, 120] });
  const a = analyzeRetention([c('a'), c('b'), c('c')]);
  assert.equal(a.shape.verdict, 'rising');
});
