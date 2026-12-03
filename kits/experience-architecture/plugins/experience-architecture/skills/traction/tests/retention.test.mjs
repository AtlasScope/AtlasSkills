import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cohortsFromEvents, analyzeRetention } from '../scripts/retention.mjs';
import { run, tempFile } from './helpers.mjs';

const ev = (user, time, event = 'use') => ({ user, time, event, _line: 0 });
const cols = { userColumn: 'user', timeColumn: 'time', eventColumn: 'event' };

test('counts each person once per period, measured from their own first day', () => {
  // Week of Monday 2026-03-02. a joins Monday, b joins Sunday.
  const { cohorts } = cohortsFromEvents([
    ev('a', '2026-03-02'), ev('a', '2026-03-09'), ev('a', '2026-03-10'), ev('a', '2026-03-17'),
    ev('b', '2026-03-08'), ev('b', '2026-03-14'), ev('b', '2026-03-22'),
    ev('c', '2026-03-04'),
    ev('z', '2026-04-20'),
  ], { ...cols, period: 'week' });
  const first = cohorts[0];
  assert.equal(first.cohort, '2026-03-02');
  assert.equal(first.size, 3);
  // a is active in week 1 (twice, counted once) and week 2. b: day 6 is still week 0, day 14 is week 2.
  assert.equal(first.active[1], 1);
  assert.equal(first.active[2], 2);
  assert.equal(first.active[3], 0);
});

test('periods that have not finished for the whole cohort are left out, not counted as zero', () => {
  const { cohorts } = cohortsFromEvents([
    ev('a', '2026-03-02'), ev('a', '2026-03-10'),
    ev('b', '2026-03-16'), ev('b', '2026-03-24'),
    ev('end', '2026-03-29'),
  ], { ...cols, period: 'week' });
  const byName = Object.fromEntries(cohorts.map((c) => [c.cohort, c]));
  // Cohort 03-02 closes 03-09. Someone joining then has week 1 from 03-16 to 03-23 and week 2 from 03-23 to 03-30,
  // so by 03-29 only week 1 is finished for everyone.
  assert.equal(byName['2026-03-02'].active.length - 1, 1);
  // Cohort 03-16 closes 03-23; a late joiner has had no full later week yet.
  assert.equal(byName['2026-03-16'].active.length - 1, 0);
  assert.equal(byName['2026-03-23'].active.length - 1, 0);
});

test('--event counts only that event as coming back, but any event starts the clock', () => {
  const rows = [ev('a', '2026-03-02', 'signed_up'), ev('a', '2026-03-10', 'opened_app'), ev('a', '2026-03-17', 'invoice_sent'), ev('end', '2026-04-30', 'x')];
  const all = cohortsFromEvents(rows, { ...cols, period: 'week' }).cohorts[0];
  const only = cohortsFromEvents(rows, { ...cols, period: 'week', event: 'invoice_sent' }).cohorts[0];
  assert.equal(all.active[1], 1);
  assert.equal(only.active[1], 0);
  assert.equal(only.active[2], 1);
});

const flatCohort = (name, size, rates) => ({ cohort: name, size, active: [size, ...rates.map((r) => Math.round(size * r))] });

test('a curve that settles is reported as flattening, with its level', () => {
  const rates = [0.5, 0.3, 0.22, 0.2, 0.2, 0.2, 0.2, 0.2];
  const a = analyzeRetention([flatCohort('c1', 400, rates), flatCohort('c2', 400, rates), flatCohort('c3', 400, rates)]);
  assert.equal(a.shape.verdict, 'flattens');
  assert.ok(Math.abs(a.shape.level.p - 0.2) < 1e-9);
  assert.match(a.shape.text, /flattens at about 20\.0%/);
});

test('a curve that keeps falling by more than chance is reported as not flat', () => {
  const rates = [0.6, 0.5, 0.42, 0.35, 0.29, 0.24, 0.2, 0.16];
  const a = analyzeRetention([flatCohort('c1', 800, rates), flatCohort('c2', 800, rates), flatCohort('c3', 800, rates)]);
  assert.equal(a.shape.verdict, 'still-falling');
});

test('a curve that reaches nothing is reported as going to zero', () => {
  const rates = [0.3, 0.1, 0.03, 0.01, 0, 0, 0, 0];
  const a = analyzeRetention([flatCohort('c1', 500, rates), flatCohort('c2', 500, rates), flatCohort('c3', 500, rates)]);
  assert.equal(a.shape.verdict, 'to-zero');
});

test('a fall that could be chance is called unclear, not falling', () => {
  const a = analyzeRetention([flatCohort('c1', 40, [0.5, 0.3, 0.25, 0.25, 0.225, 0.2, 0.2, 0.175])]);
  assert.equal(a.shape.verdict, 'unclear');
});

test('too few finished periods gives no verdict', () => {
  const a = analyzeRetention([flatCohort('c1', 300, [0.5, 0.3, 0.2])]);
  assert.equal(a.shape.verdict, 'too-short');
});

test('the verdict uses the same cohorts at both ends, so one odd old cohort cannot fake a decline', () => {
  // The oldest cohort retains worse at every age. Pooled, the tail (old cohort only) looks like a fall.
  const good = [0.5, 0.3, 0.25, 0.25, 0.25, 0.25];
  const cohorts = [
    { cohort: 'old', size: 300, active: [300, 120, 60, 36, 36, 36, 36, 36, 36] },
    flatCohort('n1', 300, good), flatCohort('n2', 300, good), flatCohort('n3', 300, good),
  ];
  const a = analyzeRetention(cohorts);
  assert.ok(a.curve[7].rate.p < a.curve[3].rate.p - 0.08, 'pooled tail drops');
  assert.equal(a.shape.verdict, 'flattens');
  assert.equal(a.shape.to, 6);
});

test('small cohorts are flagged', () => {
  const a = analyzeRetention([flatCohort('tiny', 11, [0.6, 0.5]), flatCohort('big', 300, [0.5, 0.3])]);
  assert.equal(a.cohorts[0].small, true);
  assert.match(a.warnings.join(' '), /Cohort tiny has only 11 people/);
});

test('CLI reads an events file and a cohort table, and writes nothing', () => {
  const lines = ['user_id,timestamp,event'];
  for (let u = 0; u < 60; u++) {
    lines.push(`u${u},2026-03-0${2 + (u % 5)}T10:00:00Z,signed_up`);
    if (u % 2 === 0) lines.push(`u${u},2026-03-1${0 + (u % 5)}T10:00:00Z,use`);
  }
  lines.push('late,2026-04-30T00:00:00Z,signed_up');
  const f = tempFile('events.csv', lines.join('\n'));
  const r = run('retention.mjs', [f.path, '--json']);
  assert.equal(r.code, 0, r.err);
  const j = JSON.parse(r.out);
  assert.equal(j.cohorts[0].size, 60);
  assert.equal(j.cohorts[0].active[1], 30);
  assert.deepEqual(f.listing(), ['events.csv']);

  const t = tempFile('cohorts.csv', 'cohort,period,users\nJan,0,200\nJan,1,100\nJan,2,60\nFeb,0,100\nFeb,1,40\n');
  const c = JSON.parse(run('retention.mjs', [t.path, '--period', 'month', '--json']).out);
  assert.equal(c.curve[0].active, 140);
  assert.equal(c.curve[0].people, 300);
  assert.equal(c.curve[1].people, 200);
});

test('bad dates and impossible cohort rows are refused', () => {
  const f = tempFile('e.csv', 'user_id,timestamp\na,yesterday\n');
  const r = run('retention.mjs', [f.path]);
  assert.equal(r.code, 2);
  assert.match(r.err, /cannot read "yesterday"/);
  const t = tempFile('c.csv', 'cohort,period,users\nJan,0,10\nJan,1,12\n');
  assert.match(run('retention.mjs', [t.path]).err, /more than its size/);
});

test('a day that is still running for a late joiner is not reported', () => {
  // Joined at noon on 03-02: day 1 runs to noon on 03-04, so at midnight on 03-04 it is not finished.
  const { cohorts } = cohortsFromEvents([ev('a', '2026-03-02T12:00:00Z')], { ...cols, period: 'day', asOf: Date.parse('2026-03-04T00:00:00Z') });
  assert.equal(cohorts[0].active.length - 1, 0);
});
