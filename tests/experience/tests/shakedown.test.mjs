// Shakedown: the rules it decides by (no browser), then a live run against a small app with planted faults.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DANGER, DANGER_URL, isDanger, testValue, formRisk, checkWriteMode, rankFindings, shakedown, shakedownIssues } from '../../../plugin/skills/experience/scripts/lib/shakedown.mjs';
import { loadPlaywright } from '../../../plugin/skills/experience/scripts/lib/browser.mjs';
import { start } from '../fixtures/shakedown/server.mjs';

test('controls that pay, delete, send or change an account are never pressed', () => {
  for (const n of ['Delete account', 'Pay now', 'Checkout', 'Send message', 'Sign out', 'Log out', 'Cancel subscription', 'Invite teammate', 'Deploy to production', 'Rotate key', 'Confirm'])
    assert.ok(DANGER.test(n), n);
  for (const n of ['Export', 'Show details', 'Save', 'Next', 'Filter', 'Open menu', 'Star', 'Submit', 'Join the waitlist'])
    assert.ok(!DANGER.test(n), n);
  for (const u of ['/api/checkout', '/api/billing/portal', '/api/users/4/delete', '/api/invite', '/api/send-email']) assert.ok(DANGER_URL.test(u), u);
  assert.ok(!DANGER_URL.test('/api/waitlist'));
  // judged by what pressing it does: copying text that mentions deleting is not deleting
  assert.ok(!isDanger({ name: 'Copy prompt: Features you could delete' }));
  assert.ok(!isDanger({ name: 'AtlasDeploy In development', extra: 'tab-deploy' }), 'an id is not the action');
  assert.ok(isDanger({ name: 'Yes, delete it' }));
  assert.ok(isDanger({ name: '', extra: 'delete-btn' }), 'with no name, the id is all there is');
  assert.ok(isDanger({ name: 'Save', formaction: '/api/checkout' }));
  for (const n of ['Toggle published', 'Go to checkout', 'Next: pay now', 'Open and send', 'Show delete dialog']) assert.ok(isDanger({ name: n }), n);
});

test('forms with password, payment, file or one-time-code fields are left alone', () => {
  const f = (fields, extra = {}) => formRisk({ fields: fields.map((x) => ({ name: '', id: '', label: '', autocomplete: '', ...x })), submit: 'Save', ...extra });
  assert.match(f([{ type: 'email' }, { type: 'password' }]), /password/);
  assert.match(f([{ type: 'text', autocomplete: 'cc-number' }]), /payment/);
  assert.match(f([{ type: 'text', name: 'cvc' }]), /payment/);
  assert.match(f([{ type: 'file' }]), /file/);
  assert.match(f([{ type: 'text', autocomplete: 'one-time-code' }]), /one-time/);
  assert.match(f([{ type: 'text' }], { submit: 'Send message' }), /looks like/);
  assert.equal(f([{ type: 'email' }, { type: 'textarea' }]), null);
});

test('test values are fake and fit the field', () => {
  const v = (x) => testValue({ name: '', id: '', label: '', placeholder: '', autocomplete: '', min: '', ...x });
  assert.match(v({ type: 'email' }), /@example\.com$/);
  assert.match(v({ type: 'text', name: 'contact_email' }), /@example\.com$/);
  assert.equal(v({ type: 'number', min: '5' }), '5');
  assert.match(v({ type: 'date' }), /^\d{4}-\d\d-\d\d$/);
  assert.equal(v({ type: 'text', label: 'Postal code' }), '10001');
});

test('safe writes need the host repeated, and the right host', () => {
  assert.doesNotThrow(() => checkWriteMode('https://staging.example.com/'));
  assert.throws(() => checkWriteMode('https://staging.example.com/', { writes: 'safe' }), /--confirm-host staging\.example\.com/);
  assert.throws(() => checkWriteMode('https://example.com/', { writes: 'safe', confirmHost: 'staging.example.com' }), /does not match/);
  assert.throws(() => checkWriteMode('https://example.com/', { writes: 'all' }), /none" or "safe/);
  assert.doesNotThrow(() => checkWriteMode('https://staging.example.com/', { writes: 'safe', confirmHost: 'staging.example.com' }));
});

test('findings are grouped, ranked broken first, and an error after a blocked save is only worth a look', () => {
  const ev = (kind, steps, extra = {}) => ({ kind, steps, blockedDuring: false, ...extra });
  const f = rankFindings([
    ev('no-response', ['Open /', 'Press button "Help"']),
    ev('server-error', ['Open /orders/1', 'Press button "Refresh"'], { request: 'GET /api/orders/1', status: 500 }),
    ev('server-error', ['Open /orders/2', 'Press button "Refresh"'], { request: 'GET /api/orders/2', status: 500 }),
    ev('crash', ['Open /contact', 'Press "Submit"'], { message: 'Failed to fetch', blockedDuring: true }),
    ev('crash', ['Open /', 'Press button "Export"'], { message: "Cannot read properties of undefined (reading 'map')" }),
  ]);
  assert.deepEqual(f.map((x) => `${x.level}:${x.kind}`), ['broken:crash', 'broken:server-error', 'check:crash', 'check:no-response']);
  assert.equal(f[1].count, 2, 'one fault on two records is one finding');
  const mixed = rankFindings([ev('crash', ['Open /a', 'Press "Go"'], { message: 'x', blockedDuring: true }), ev('crash', ['Open /b', 'Press "Go"'], { message: 'x' })]);
  assert.equal(mixed[0].level, 'broken', 'one unblocked occurrence keeps it broken, whatever the order');
  assert.equal(shakedownIssues({ start: 'x', viewport: 'desktop', at: '2026-12-11T00:00', findings: f }).length, 2, 'only broken and likely findings become issues');
});

let pw = true;
try { await loadPlaywright(); } catch { pw = false; }
const live = { skip: pw ? false : 'Playwright with a browser not found' };

test('a shakedown finds the planted faults and saves nothing by default', live, async () => {
  const app = await start();
  try {
    const r = await shakedown(app.base + '/', { minutes: 3 });
    const has = (kind, re) => r.findings.find((f) => f.kind === kind && re.test(f.title));
    assert.equal(has('crash', /Export/)?.level, 'broken', 'Export throws');
    assert.ok(has('server-error', /Refresh stats/), 'Refresh gets a 500');
    assert.match(has('dead-page', /pricing-old/)?.title || '', /linked from "Pricing" on \//);
    assert.ok(has('broken-asset', /./), 'the missing logo');
    assert.equal(has('form-no-response', /Save/)?.level, 'likely', 'the Save button that does nothing');
    assert.ok(has('no-response', /Help/), 'the Help button that does nothing');
    assert.ok(!r.findings.some((f) => /Show details|Star/.test(f.title)), 'working controls are not reported');
    assert.ok(!r.findings.some((f) => f.kind === 'no-response' && /Export/.test(f.title)), 'a crash is not also "did nothing"');
    assert.ok(r.skipped.some((s) => /Delete account/.test(s.what)) && r.skipped.some((s) => /Pay now/.test(s.what)));
    assert.ok(r.skipped.some((s) => /password/.test(s.why)), 'the sign-up form is not filled');
    assert.ok(r.notTested.some((s) => /Contact/.test(s.what) && /would save data/.test(s.why)));
    assert.equal(has('needs-sign-in', /admin/)?.level, 'check', 'a 403 for a signed-out visitor is not a dead page');
    assert.ok(!r.findings.some((f) => f.kind === 'dead-page' && /admin/.test(f.title)));
    assert.ok(!r.blockedWrites.some((w) => /_vercel/.test(w)), 'analytics beacons are not counted as saves');
    assert.ok(r.notTested.some((s) => /feedback/i.test(s.what) && /would save data/.test(s.why)), 'a plain HTML form that posts is blocked too');
    assert.ok(!r.findings.some((f) => /Visit partner/.test(f.title)), 'a button that leaves the site is stopped, not reported');
    assert.deepEqual(app.hits, [], 'no write reached the server');
  } finally { app.server.close(); }
});

test('safe writes reach the server, but deleting and paying never do', live, async () => {
  const app = await start();
  try {
    const r = await shakedown(app.base + '/', { minutes: 3, writes: 'safe', confirmHost: '127.0.0.1' });
    assert.ok(r.findings.some((f) => f.kind === 'server-error' && /Submit/.test(f.title) && f.level === 'broken'), 'the contact form fails once it can save');
    assert.ok(app.hits.includes('POST /api/contact'));
    assert.ok(!app.hits.some((h) => /delete|charge|signup|items/.test(h)), app.hits.join(', '));
    assert.ok(r.skipped.some((s) => /unnamed/.test(s.what)), 'an icon-only button is not pressed when saves go through');
    assert.ok(r.findings.some((f) => f.kind === 'server-error' && /Submit feedback/.test(f.title) && /feedback-submit/.test(f.request)), 'a server-rendered form that fails with a 500 is found');
  } finally { app.server.close(); }
});
