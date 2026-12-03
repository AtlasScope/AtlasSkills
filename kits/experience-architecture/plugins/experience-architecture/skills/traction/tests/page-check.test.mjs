import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkPage, readability, countSyllables, readPage } from '../scripts/page-check.mjs';
import { run, tempFile } from './helpers.mjs';

const page = (body, script = '') => `<!doctype html><html><head><title>t</title><style>.x{color:red}</style></head><body>${body}${script ? `<script>${script}</script>` : ''}</body></html>`;
const ids = (r, level) => r.findings.filter((f) => f.level === level).map((f) => f.id);
const PROSE = '<p>We send your invoices for you. You get paid sooner and you chase less. It takes two minutes to set up and you can stop at any time. Most people send their first one the same day they join us.</p><p>You can add your logo and your terms. We keep a copy of every invoice you send, so you can find it later when you need it.</p>';

test('reading formulas reproduce a hand-worked passage', () => {
  // Every word has one syllable, so the syllable counter cannot blur the check of the formulas.
  const r = readability(['The cat sat on the mat and the dog ran to the red barn.']);
  assert.equal(r.words, 14);
  assert.equal(r.sentences, 1);
  // 14 words, 14 syllables: grade = 0.39 * 14 + 11.8 * 1 - 15.59 = 1.67; ease = 206.835 - 14.21 - 84.6 = 108.025
  assert.equal(r.grade.toFixed(2), '1.67');
  assert.equal(r.ease.toFixed(3), '108.025');
});

test('syllable counts are right on common words', () => {
  const cases = { cat: 1, the: 1, table: 2, invoice: 2, payment: 2, automated: 4, simple: 2, business: 2, receivable: 4, make: 1, created: 3, loved: 1, people: 2, idea: 3 };
  const wrong = Object.entries(cases).filter(([w, n]) => countSyllables(w) !== n).map(([w, n]) => `${w}: want ${n}, got ${countSyllables(w)}`);
  // The counter is a spelling heuristic and English has exceptions (business, created, idea).
  // It must be right on at least 11 of these 14; the report says the grade is approximate.
  assert.ok(wrong.length <= 3, wrong.join('; '));
});

test('a clean page raises no deceptive pattern and no problem', () => {
  const r = checkPage(page(`<h1>Invoices that get paid</h1><p>Plans from $19 a month, billed monthly. No setup cost.</p><a class="btn" href="/signup">Start free trial</a>${PROSE}<a class="btn" href="/signup">Start free trial</a><a href="/no">No thanks</a><label><input type="checkbox" name="news"> Send me product news</label>`));
  assert.deepEqual(ids(r, 'deceptive'), []);
  assert.deepEqual(ids(r, 'problem'), []);
  assert.ok(ids(r, 'ok').includes('one-action'));
  assert.ok(ids(r, 'ok').includes('price'));
});

test('a countdown that starts from page load is fake urgency', () => {
  const r = checkPage(page('<div class="countdown">Offer ends in <span id="t">10:00</span></div>', 'var end = Date.now() + 600000; setInterval(tick, 1000);'));
  assert.ok(ids(r, 'deceptive').includes('fake-timer'));
  const literal = checkPage(page('<div id="timer">Sale ends in 09:59</div>', 'let secs = 10 * 60; setInterval(() => { secs--; show(secs); }, 1000);'));
  assert.ok(ids(literal, 'deceptive').includes('fake-timer'));
});

test('a countdown to a calendar date is not called fake, only flagged to check', () => {
  const r = checkPage(page('<div class="countdown">Offer ends in <span>2 days</span></div>', 'const end = new Date("2026-12-31T23:59:59Z"); setInterval(() => show(end - Date.now()), 1000);'));
  assert.deepEqual(ids(r, 'deceptive'), []);
  assert.ok(ids(r, 'check').includes('timer-fixed'));
  const attr = checkPage(page('<div class="countdown" data-deadline="2026-12-31">Ends soon</div>'));
  assert.ok(ids(attr, 'check').includes('timer-fixed'));
});

test('a countdown with no script to judge is left for a person', () => {
  const r = checkPage(page('<div class="countdown">Offer ends in 14:59</div>'));
  assert.deepEqual(ids(r, 'deceptive'), []);
  assert.ok(ids(r, 'check').includes('timer-unknown'));
});

test('pre-ticked consent and add-on boxes are deceptive; remember-me and unticked boxes are not', () => {
  const r = checkPage(page(`
    <label><input type="checkbox" name="a" checked> Email me offers from partners</label>
    <input type="checkbox" id="ins" checked><label for="ins">Add shipping protection for $4.99</label>
    <label><input type="checkbox" checked> Remember me</label>
    <label><input type="checkbox"> I agree to the terms</label>`));
  const f = r.findings.find((x) => x.id === 'pre-ticked');
  assert.equal(f.level, 'deceptive');
  assert.equal(f.evidence.length, 2);
  assert.match(f.evidence.join(' '), /partners/);
  assert.match(f.evidence.join(' '), /shipping protection/);
  assert.equal(r.findings.find((x) => x.id === 'pre-ticked-other'), undefined);
});

test('confirm-shaming decline copy is caught; a plain no is not', () => {
  const shaming = ["No thanks, I don't want to save money", 'No, I prefer paying full price', "I'd rather stay disorganised", 'No thanks, I hate saving time', "No, I'll pay more"];
  for (const label of shaming) assert.ok(ids(checkPage(page(`<a href="/x">${label}</a>`)), 'deceptive').includes('confirm-shaming'), label);
  const plain = ['No thanks', 'Not now', 'Maybe later', 'No, take me back', 'I already have an account', 'Skip'];
  for (const label of plain) assert.ok(!ids(checkPage(page(`<a href="/x">${label}</a>`)), 'deceptive').includes('confirm-shaming'), label);
});

test('a fee only in small print is a hidden cost; the same fee beside the price is not', () => {
  const hidden = checkPage(page('<p>Just $19 per month</p><small>Plus a $49 setup fee. Billed annually.</small>'));
  assert.ok(ids(hidden, 'deceptive').includes('hidden-costs'));
  const footnote = checkPage(page('<p>Just $19 per month*</p><p class="fine-print">* Excluding VAT. Auto-renews at $29.</p>'));
  assert.ok(ids(footnote, 'deceptive').includes('hidden-costs'));
  const open = checkPage(page('<p>$19 per month, billed annually ($228), plus a one-time $49 setup fee.</p>'));
  assert.deepEqual(ids(open, 'deceptive'), []);
});

test('superlatives need support in the same sentence', () => {
  const r = checkPage(page('<h1>The best invoicing tool</h1><p>We are the #1 choice. Our world-class team is here. Rated best for small firms by 2,140 reviews on G2.</p>'));
  const f = r.findings.find((x) => x.id === 'superlatives');
  assert.equal(f.level, 'problem');
  assert.equal(f.evidence.length, 3);
  assert.doesNotMatch(f.evidence.join(' '), /2,140/);
});

test('competing actions, a late first action and a missing price are reported', () => {
  const r = checkPage(page(`${PROSE}${PROSE}<a class="btn" href="/a">Book a demo</a><button>Start trial</button><a class="button" href="/c">Download the guide</a>`), { kind: 'pricing' });
  assert.ok(ids(r, 'problem').includes('many-actions'));
  assert.ok(ids(r, 'problem').includes('first-action'));
  assert.ok(ids(r, 'problem').includes('no-price'));
  assert.ok(ids(checkPage(page(PROSE)), 'problem').includes('no-action'));
});

test('navigation buttons, comments, hidden elements and scripts are not page content', () => {
  const p = readPage(page('<nav><a class="btn" href="/login">Log in</a></nav><!-- <a class="btn">Old</a> $99 --><div hidden><button>Ghost</button> $5</div><div style="display:none">only 3 left</div><h1>Hello there</h1><a class="btn" href="/go">Go</a>', 'var price = "$1000";'));
  assert.deepEqual(p.clickables.filter((c) => c.buttonLike && !c.nav).map((c) => c.label), ['Go']);
  assert.equal(p.words.join(' '), 'Log in Hello there Go');
});

test('dense copy is graded hard and plain copy is not', () => {
  const dense = '<p>Our comprehensive reconciliation infrastructure automatically correlates incoming remittances against outstanding receivables, substantially diminishing administrative intervention requirements throughout organisational accounting procedures. Furthermore, sophisticated categorisation methodologies facilitate unprecedented operational visibility, simultaneously accelerating organisational liquidity and eliminating unnecessary administrative complexity across multinational subsidiaries and their respective regulatory jurisdictions, irrespective of preexisting infrastructural considerations or departmental configuration.</p>';
  // Under 60 words the checker declines to grade, so the passage is used twice.
  assert.ok(ids(checkPage(page(dense)), 'check').includes('reading-level'));
  assert.ok(ids(checkPage(page(dense + dense)), 'problem').includes('reading-level'));
  assert.ok(ids(checkPage(page(PROSE)), 'ok').includes('reading-level'));
});

test('works offline by default: a URL is refused without --allow-network', () => {
  const r = run('page-check.mjs', ['https://example.com/pricing']);
  assert.equal(r.code, 2);
  assert.match(r.err, /works offline unless --allow-network/);
});

test('CLI reads a file, prints counts first, supports --json, and writes nothing', () => {
  const f = tempFile('page.html', page('<h1>Hi</h1><label><input type="checkbox" checked> Subscribe to our newsletter</label><a class="btn" href="/go">Go</a>'));
  const r = run('page-check.mjs', [f.path]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /: 1 deceptive pattern, /);
  const j = JSON.parse(run('page-check.mjs', [f.path, '--json']).out);
  assert.equal(j.counts.deceptive, 1);
  assert.deepEqual(f.listing(), ['page.html']);
  assert.equal(run('page-check.mjs', [f.path, '--kind', 'blog']).code, 2);
});

test('fine print that repeats a plainly stated term is not a hidden cost; a term only in fine print still is', () => {
  const ids = (html) => checkPage(html).findings.map((f) => f.id);
  const plain = '<h1>Books</h1><a class="button" href="#s">Start</a><p>$19 per month, billed annually ($228), plus a one-time $49 setup fee.</p>';
  assert.ok(!ids(`${plain}<small>Billed annually ($228), plus a one-time $49 setup fee.</small>`).includes('hidden-costs'));
  assert.ok(ids('<h1>Books</h1><a class="button" href="#s">Start</a><p>$19 per month, billed annually.</p><small>Billed annually, plus a one-time $49 setup fee.</small>').includes('hidden-costs'));
});

test('a price split across inline elements is still found', () => {
  const r = checkPage('<h1>Plans</h1><p><span>$</span><span>19</span><span>/month</span></p><a class="button" href="#s">Start</a>', { kind: 'pricing' });
  assert.ok(!r.findings.some((f) => f.id === 'no-price'));
});

test('line numbers stay right on a long page', () => {
  const html = `${'<div>Some text on this product page.</div>\n'.repeat(4000)}<a class="button" href="#s">Start</a>`;
  const page = readPage(html);
  assert.equal(page.clickables.at(-1).line, 4001);
});
