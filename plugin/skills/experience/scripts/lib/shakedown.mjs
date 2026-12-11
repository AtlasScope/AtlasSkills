// Shakedown: use a running app the way a first-time user would and list what broke. It visits pages by their
// links, presses every control it judges safe, fills each form with test values and submits it, and records
// uncaught errors, console errors, failed and server-error requests, dead pages and controls that do nothing.
//
// Safety: by default every request that would change data (POST, PUT, PATCH, DELETE) is blocked, so forms are
// filled and submitted but nothing is saved. "safe" writes let same-origin writes through on a host the caller
// has named as a staging copy, and still block DELETE, any write to another site, and any write whose address
// looks like paying, deleting or sending. Controls whose names look like paying, deleting, sending, signing out
// or changing an account are never pressed, and forms with password, payment or file fields are never filled.
import fs from 'node:fs';
import path from 'node:path';
import { loadPlaywright, newContext, scrubUrls } from './browser.mjs';

// Control names that are never pressed, in any mode.
export const DANGER = /\b(delete|remove|trash|destroy|erase|purge|wipe|pay|payment|purchase|buy|checkout|check out|place order|order now|subscribe|upgrade|downgrade|billing|charge|refund|transfer|withdraw|send|email|e-mail|invite|share|publish|deploy|promote|roll ?back|sign ?out|log ?out|deactivate|disable account|close account|cancel (my )?(account|subscription|plan|order)|revoke|rotate|regenerate|reset|archive|unsubscribe|donate|confirm)(s|es|ed|d|ing)?\b/i;
// Copying only puts text on the clipboard, so "Copy prompt: Features you could delete" is not deleting. Every
// other name is judged by all of its words.
const COPY_LEAD = /^copy\b/i;
// unnamed: a control with no name at all. Whether it is pressed depends on the write mode (see the caller).
export function isDanger(c) {
  if (c.formaction && DANGER_URL.test(c.formaction)) return true;
  const n = (c.name || c.extra || '').trim();
  return !!n && !COPY_LEAD.test(n) && DANGER.test(n);
}
// Write addresses that stay blocked even in safe mode.
export const DANGER_URL = /pay|checkout|billing|stripe|charge|subscri|invoice|refund|delete|destroy|remove|send|mail|invite|notify|sms|webhook|deploy|publish|promote|rollback|transfer|account\/(close|delete)/i;
// Links never followed (same list as the crawl).
const UNSAFE_LINK = /logout|log-out|signout|sign-out|delete|destroy|remove|unsubscribe|reset|revoke|\/api\//i;
const FILE_EXT = /\.(xml|rss|atom|json|txt|csv|pdf|png|jpe?g|gif|webp|svg|ico|zip|webmanifest)$/i;
const ID_SEG = /^(\d+|[0-9a-f]{8,}|[0-9a-f-]{36}|[A-Z0-9]{6,}|[a-z]+[-_]\d+)$/;
export const shapeOf = (p) => p.split('?')[0].split('/').map((x) => (ID_SEG.test(x) ? ':id' : x)).join('/');
const READ = new Set(['GET', 'HEAD', 'OPTIONS']);
// Paths the hosting platform serves only in production (Vercel analytics, Cloudflare scripts): missing on a local
// copy by design, so not faults of the app.
const HOST_PATHS = /^\/(_vercel|cdn-cgi)\//;
const LOCAL_HOST = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|0\.0\.0\.0|[^.]+\.local|[^.]+\.test)$/i;

// What each kind of problem is called and how bad it is. Lower rank sorts first.
export const KINDS = {
  'crash': { rank: 1, level: 'broken', title: 'The page threw an error' },
  'server-error': { rank: 2, level: 'broken', title: 'The server answered with an error' },
  'dead-page': { rank: 3, level: 'broken', title: 'A page that does not exist' },
  'broken-asset': { rank: 4, level: 'broken', title: 'A file the page needs is missing' },
  'failed-request': { rank: 5, level: 'likely', title: 'A request failed' },
  'form-no-response': { rank: 6, level: 'likely', title: 'Submitting the form did nothing' },
  'console-error': { rank: 7, level: 'likely', title: 'An error was logged' },
  'no-response': { rank: 8, level: 'check', title: 'Pressing it did nothing' },
  'rejected-input': { rank: 9, level: 'check', title: 'The server rejected the test values' },
  'needs-sign-in': { rank: 10, level: 'check', title: 'The page needs signing in' },
};

// Test values by field type. Nothing here is personal data; emails use the reserved example.com domain.
export function testValue(f, n = 1) {
  const hint = `${f.name} ${f.id} ${f.label} ${f.placeholder} ${f.autocomplete}`.toLowerCase();
  const today = new Date().toISOString().slice(0, 10);
  switch (f.type) {
    case 'email': return `shakedown+${n}@example.com`;
    case 'url': return 'https://example.com';
    case 'tel': return '+15555550100';
    case 'number': case 'range': return String(f.min !== '' && f.min != null ? f.min : 1);
    case 'date': return today;
    case 'time': return '12:00';
    case 'datetime-local': return `${today}T12:00`;
    case 'month': return today.slice(0, 7);
    case 'color': return '#336699';
    case 'textarea': return 'Shakedown test message. Please ignore.';
    default:
      if (/e-?mail/.test(hint)) return `shakedown+${n}@example.com`;
      if (/phone|tel\b/.test(hint)) return '+15555550100';
      if (/zip|postal|postcode/.test(hint)) return '10001';
      if (/url|website|link/.test(hint)) return 'https://example.com';
      if (/\bname\b|full.?name|first|last/.test(hint)) return 'Test User';
      if (/search|query|^q\b|\bq\b/.test(hint)) return 'test';
      return 'Shakedown test';
  }
}

// Fields that make a whole form off limits.
export function formRisk(form) {
  for (const f of form.fields) {
    if (f.type === 'password') return 'has a password field (sign-in or sign-up)';
    if (/cc-|card|cvc|cvv|iban|routing|account.?number|expir/i.test(`${f.autocomplete} ${f.name} ${f.id} ${f.label}`)) return 'has a payment field';
    if (f.type === 'file') return 'asks for a file';
    if (/one-time-code|otp/i.test(`${f.autocomplete} ${f.name}`)) return 'asks for a one-time code';
  }
  if (form.submit && DANGER.test(form.submit)) return `its button "${form.submit}" looks like it pays, deletes, sends or changes an account`;
  if (form.action && DANGER_URL.test(form.action)) return 'it posts to an address that looks like paying, deleting or sending';
  return null;
}

// Runs in the page: tags every control and form with a stable index and describes them.
function inventory() {
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('[hidden],[aria-hidden="true"],[inert]'); };
  const clean = (t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const nameOf = (el) => clean(el.getAttribute('aria-label') || (el.getAttribute('aria-labelledby') && document.getElementById(el.getAttribute('aria-labelledby'))?.innerText) || el.innerText || el.value || el.title || el.getAttribute('alt') || el.querySelector('svg title,img[alt]')?.textContent || el.getAttribute('alt'));
  document.querySelectorAll('[data-ea-c],[data-ea-f],[data-ea-field]').forEach((e) => { e.removeAttribute('data-ea-c'); e.removeAttribute('data-ea-f'); e.removeAttribute('data-ea-field'); });
  const controls = [];
  const SEL = 'button,[role=button],[role=tab],[role=menuitem],[role=switch],[role=checkbox]:not(input),[role=option],summary,input[type=button],input[type=submit],input[type=image],a:not([href]),[onclick],[aria-haspopup]:not(a[href]):not(select),[aria-expanded]:not(a[href]):not(select)';
  let n = 0;
  for (const el of document.querySelectorAll(SEL)) {
    if (!vis(el) || el.disabled || el.getAttribute('aria-disabled') === 'true' || el.closest('a[href]')) continue;
    if (el.parentElement?.closest('[data-ea-c]') && !['BUTTON', 'SUMMARY'].includes(el.tagName)) continue; // one control, not its wrapper and its child
    const form = el.closest('form');
    const type = (el.getAttribute('type') || (el.tagName === 'BUTTON' ? 'submit' : '')).toLowerCase();
    el.setAttribute('data-ea-c', String(n));
    controls.push({ idx: n++, tag: el.tagName.toLowerCase(), role: el.getAttribute('role') || (el.tagName === 'SUMMARY' ? 'disclosure' : el.tagName === 'A' ? 'link-like' : 'button'), name: nameOf(el), extra: clean(`${el.id} ${el.getAttribute('name') || ''} ${el.title || ''}`), formaction: el.getAttribute('formaction') || '', submit: !!form && (type === 'submit' || type === 'image'), reset: type === 'reset', selected: ['aria-selected', 'aria-pressed', 'aria-current', 'aria-checked'].some((a) => el.getAttribute(a) === 'true' || (a === 'aria-current' && el.hasAttribute(a) && el.getAttribute(a) !== 'false')) || el.getAttribute('data-state') === 'active' });
  }
  const forms = []; let fi = 0; let fld = 0;
  for (const form of document.querySelectorAll('form')) {
    if (!vis(form)) continue;
    const fields = [];
    for (const el of form.querySelectorAll('input,select,textarea')) {
      const type = el.tagName === 'SELECT' ? 'select' : el.tagName === 'TEXTAREA' ? 'textarea' : (el.getAttribute('type') || 'text').toLowerCase();
      if (['hidden', 'submit', 'button', 'reset', 'image'].includes(type) || el.disabled || el.readOnly) continue;
      if (!vis(el) && type !== 'checkbox' && type !== 'radio') continue;
      const label = clean((el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.innerText) || el.closest('label')?.innerText || el.getAttribute('aria-label') || '');
      el.setAttribute('data-ea-field', String(fld));
      fields.push({ k: fld++, type, name: el.name || '', id: el.id || '', label, placeholder: el.placeholder || '', autocomplete: el.getAttribute('autocomplete') || '', required: el.required || el.getAttribute('aria-required') === 'true', min: el.getAttribute('min') ?? '', checked: !!el.checked, options: el.tagName === 'SELECT' ? [...el.options].filter((o) => o.value && !o.disabled).map((o) => o.value).slice(0, 3) : undefined });
    }
    const btn = [...form.querySelectorAll('[data-ea-c]')].map((b) => controls[+b.getAttribute('data-ea-c')]).find((c) => c?.submit);
    form.setAttribute('data-ea-f', String(fi));
    const heading = form.querySelector('h1,h2,h3,legend')?.innerText || form.closest('section,article,dialog,[role=dialog]')?.querySelector('h1,h2,h3')?.innerText;
    forms.push({ idx: fi++, key: [form.getAttribute('action') || '', form.getAttribute('method') || '', ...fields.map((x) => `${x.type}:${x.name || x.id || x.label}`)].join('|'), name: clean(form.getAttribute('aria-label') || heading || form.id || form.getAttribute('name') || btn?.name || 'form'), method: (form.getAttribute('method') || 'get').toLowerCase(), action: form.getAttribute('action') || '', submit: btn?.name || '', submitIdx: btn ? btn.idx : null, search: form.getAttribute('role') === 'search' || (fields.length === 1 && fields[0].type === 'search'), fields });
  }
  const h1 = clean(document.querySelector('h1')?.innerText);
  const notFound = /\b(404|not found|page (could not|cannot|can't) be found|doesn.t exist)\b/i.test(`${document.title} ${h1}`);
  return { controls, forms, title: clean(document.title), h1, notFound };
}

function counters() {
  if (window.__eaShake) return;
  const s = { m: 0 };
  window.__eaShake = s;
  const start = () => new MutationObserver((l) => { s.m += l.length; }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  start();
}

// Waits briefly for an action's effects: network quiet, then the page not changing for 250 ms (at most 2.5 s).
async function quiet(page) {
  try { await page.waitForLoadState('domcontentloaded', { timeout: 6000 }); } catch { /* ignore */ }
  try { await page.waitForLoadState('networkidle', { timeout: 1500 }); } catch { /* ignore */ }
  try {
    await page.evaluate(() => new Promise((done) => {
      const t0 = Date.now(); let last = Date.now();
      const o = new MutationObserver(() => { last = Date.now(); });
      o.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
      const tick = () => { if (Date.now() - last >= 250 || Date.now() - t0 > 2500) { o.disconnect(); done(); } else setTimeout(tick, 50); };
      tick();
    }));
  } catch { /* navigated mid-wait */ }
}

const clip = (s, n = 300) => scrubUrls(String(s || '').replace(/\s+/g, ' ').trim()).slice(0, n);
const pathOf = (u, origin) => { try { const x = new URL(u); return x.origin === origin ? x.pathname + x.search : x.origin + x.pathname; } catch { return u; } };
// Message with numbers, ids and quoted values blurred, so one fault seen on ten records is one finding.
const signature = (s) => String(s || '').replace(/https?:\/\/\S+/g, 'URL').replace(/\b[0-9a-f]{8,}\b/gi, 'ID').replace(/\d+/g, 'N').replace(/(["'`]).*?\1/g, 'Q').slice(0, 160);

export function checkWriteMode(start, { writes = 'none', confirmHost } = {}) {
  if (!['none', 'safe'].includes(writes)) throw new Error(`--writes must be "none" or "safe", not "${writes}"`);
  if (writes === 'none') return;
  const host = new URL(start).hostname;
  if (!confirmHost) throw new Error(`--writes safe saves real records on ${host}. Run it only on a local or staging copy with test data, and repeat the host to confirm: --confirm-host ${host}`);
  if (confirmHost !== host) throw new Error(`--confirm-host ${confirmHost} does not match the address being tested (${host}).`);
}

export async function shakedown(start, opts = {}) {
  const { max = 25, controlsPerPage = 20, formsPerPage = 5, maxActions = 300, minutes = 15, viewport, storageState, cookies, writes = 'none', confirmHost, screenshots } = opts;
  checkWriteMode(start, { writes, confirmHost });
  const pw = await loadPlaywright();
  const origin = new URL(start).origin;
  const host = new URL(start).hostname;
  const deadline = Date.now() + minutes * 60000;
  const { browser, ctx } = await newContext(pw, { viewport, storageState, cookies, base: origin, allowWrites: true, text: false });
  await ctx.addInitScript(counters);

  // The action under way, so every error and request is attributed to the step that caused it.
  let act = { steps: [], events: [], requests: 0, writes: [], blocked: [] };
  // Writes: blocked by default; in safe mode, same-origin writes go through unless they look dangerous.
  const blocked = []; const sent = [];
  await ctx.route('**/*', (route) => {
    const r = route.request(); const m = r.method();
    let u; try { u = new URL(r.url()); } catch { return route.abort('blockedbyclient'); }
    // Stay on the host given: a button or redirect that would take the page to another site is stopped there.
    if (u.origin !== origin && r.isNavigationRequest() && r.frame() === r.frame().page()?.mainFrame()) { act.leftSite = `${u.origin}${u.pathname}`; return route.abort('blockedbyclient'); }
    if (READ.has(m)) return route.continue();
    // Analytics beacons and the host's own endpoints are not the app saving anything: drop them without counting.
    if (HOST_PATHS.test(u.pathname) || r.resourceType() === 'ping') return route.abort('blockedbyclient');
    const where = `${m} ${u.origin === origin ? u.pathname : u.origin + u.pathname}`;
    // A GraphQL or RPC endpoint hides the operation in the body: judge the body too.
    const body = /graphql|rpc|trpc/i.test(u.pathname) ? (r.postData() || '').slice(0, 4000) : '';
    const ok = writes === 'safe' && u.origin === origin && m !== 'DELETE' && !DANGER_URL.test(u.pathname + u.search) && !DANGER_URL.test(body);
    if (ok) { sent.push(where); act.writes.push(where); return route.continue(); }
    blocked.push(where); act.blocked.push(where);
    return route.abort('blockedbyclient');
  });

  const events = [];
  const record = (kind, detail) => { if (act.reopen) return; const e = { kind, ...detail, steps: [...act.steps], blockedDuring: act.blocked.length > 0 }; act.events.push(e); events.push(e); };
  const page = await ctx.newPage();
  ctx.on('page', (p) => { if (p !== page) { act.popup = pathOf(p.url(), origin) || 'a new tab'; p.close().catch(() => {}); } });
  page.on('dialog', (d) => { act.dialog = d.type(); d.dismiss().catch(() => {}); });
  page.on('filechooser', () => { act.fileChooser = true; });
  page.on('pageerror', (err) => record('crash', { message: clip(err.message || err) }));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const t = msg.text();
    if (/^Failed to load resource|ERR_BLOCKED_BY_CLIENT|net::ERR_ABORTED/.test(t)) return; // recorded as requests instead
    record('console-error', { message: clip(t) });
  });
  page.on('request', () => { act.requests++; });
  page.on('response', (resp) => {
    const req = resp.request(); const s = resp.status(); const type = req.resourceType();
    let u; try { u = new URL(resp.url()); } catch { return; }
    if (u.origin !== origin || HOST_PATHS.test(u.pathname)) return;
    const where = `${req.method()} ${u.pathname}`;
    if (type === 'document' && req.frame() === page.mainFrame()) {
      // Opening a page is judged by its own status below; a page an action leads to (a submitted form, a button
      // that navigates) is judged here.
      if (act.steps.length < 2) return;
      if (s >= 500) record('server-error', { request: where, status: s });
      else if (s === 404 || s === 410) record('dead-page', { request: where, status: s });
      else if ((s === 400 || s === 422) && !READ.has(req.method())) record('rejected-input', { request: where, status: s });
      return;
    }
    if (s >= 500) record('server-error', { request: where, status: s });
    else if ((s === 404 || s === 410) && ['script', 'stylesheet', 'image', 'font', 'media'].includes(type)) record('broken-asset', { request: where, status: s });
    else if ((s === 404 || s === 405 || s === 410) && ['fetch', 'xhr'].includes(type)) record('failed-request', { request: where, status: s });
    else if ((s === 400 || s === 422) && !READ.has(req.method())) record('rejected-input', { request: where, status: s });
  });
  page.on('requestfailed', (req) => {
    const t = req.failure()?.errorText || '';
    if (/BLOCKED_BY_CLIENT|ERR_ABORTED/.test(t)) return;
    let u; try { u = new URL(req.url()); } catch { return; }
    if (u.origin !== origin || HOST_PATHS.test(u.pathname)) return;
    record('failed-request', { request: `${req.method()} ${u.pathname}`, status: t });
  });

  const queue = [new URL(start).pathname + new URL(start).search];
  const seen = new Set(queue); const shapes = new Map([[shapeOf(queue[0]), 1]]); const testedShapes = new Set();
  const from = new Map(); // path -> where a link to it was first seen
  const pages = []; const skipped = []; const notTested = []; const shots = new Map();
  let actions = 0; let shotN = 0; let stoppedFor = null;
  const enqueue = (href, base, text) => {
    if (!href || href.startsWith('#') || /^(mailto|tel|javascript):/.test(href)) return;
    let x; try { x = new URL(href, origin + base); } catch { return; }
    if (x.origin !== origin) return;
    const k = x.pathname + x.search;
    if (!from.has(k)) from.set(k, { page: base, text: clip(text, 60) });
    if (UNSAFE_LINK.test(k) || FILE_EXT.test(x.pathname) || seen.has(k)) return;
    seen.add(k);
    const sh = shapeOf(k);
    if ((shapes.get(sh) || 0) >= 2) return;
    shapes.set(sh, (shapes.get(sh) || 0) + 1); queue.push(k);
  };
  // A re-open between actions repeats a page load already recorded; its events are not counted again.
  const begin = (steps, reopen = false) => { act = { steps, events: [], requests: 0, writes: [], blocked: [], reopen }; };
  const snapshot = async () => { try { return await page.evaluate(() => window.__eaShake?.m || 0); } catch { return -1; } };
  const shoot = async () => {
    if (!screenshots || !act.events.length) return;
    const f = path.join(screenshots, `shakedown-${String(++shotN).padStart(3, '0')}.png`);
    await page.screenshot({ path: f }).catch(() => {});
    for (const e of act.events) if (!shots.has(e)) shots.set(e, path.relative(path.dirname(screenshots), f) || f);
  };
  const open = async (p) => {
    const resp = await page.goto(origin + p, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await quiet(page);
    return resp;
  };
  const outOfTime = () => { if (Date.now() > deadline) stoppedFor = `the ${minutes}-minute limit`; else if (actions >= maxActions) stoppedFor = `the ${maxActions}-action limit`; return !!stoppedFor; };

  if (screenshots) fs.mkdirSync(screenshots, { recursive: true });
  try {
  while (queue.length && pages.length < max && !outOfTime()) {
    const p = queue.shift();
    begin([`Open ${p}`]);
    let resp; let inv;
    try { resp = await open(p); inv = await page.evaluate(inventory); } catch (e) { record('dead-page', { message: clip(e.message), status: 'did not load' }); pages.push({ path: p, error: clip(e.message) }); continue; }
    const finalPath = pathOf(page.url(), origin);
    const status = resp?.status() ?? null;
    const ref = from.get(p); const linkedFrom = ref ? `"${ref.text}" on ${ref.page}` : null;
    if (status === 401 || status === 403) record('needs-sign-in', { status, linkedFrom });
    else if (status >= 500) record('server-error', { request: `GET ${p.split('?')[0]}`, status });
    else if ((status && status >= 400) || inv.notFound) record('dead-page', { status: status || 'shows a not-found page', linkedFrom });
    await shoot();
    pages.push({ path: p, final: finalPath, status, title: inv.title, controls: inv.controls.length, forms: inv.forms.length });
    if (new URL(page.url()).origin !== origin) continue;
    const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => [a.getAttribute('href'), (a.getAttribute('aria-label') || a.innerText || '').trim()])).catch(() => []);
    for (const href of hrefs) enqueue(href[0], finalPath, href[1]);
    if (pathOf(page.url(), origin) !== finalPath) enqueue(page.url(), finalPath, ''); // a late redirect
    if (status >= 400 || inv.notFound) continue;
    // Controls and forms are tested once per page shape: /orders/1 and /orders/2 have the same buttons.
    const sh = shapeOf(finalPath);
    if (testedShapes.has(sh)) continue;
    testedShapes.add(sh);

    // ---- controls ----
    const todo = [];
    for (const c of inv.controls) {
      if (c.submit) continue; // pressed as part of its form
      if (c.reset) continue;
      if (writes === 'safe' && !c.name) { skipped.push({ page: finalPath, what: `unnamed ${c.role} (${c.tag})`, why: 'it has no name to judge it by, and safe mode lets saves through' }); continue; }
      if (isDanger(c)) { skipped.push({ page: finalPath, what: `${c.role} "${c.name || c.extra || c.tag}"`, why: 'its name looks like paying, deleting, sending, signing out or changing an account' }); continue; }
      todo.push(c);
    }
    if (todo.length > controlsPerPage) notTested.push({ page: finalPath, what: `${todo.length - controlsPerPage} of ${todo.length} controls`, why: `the ${controlsPerPage}-per-page limit (--controls)` });
    let dirty = false;
    for (const c of todo.slice(0, controlsPerPage)) {
      if (outOfTime()) break;
      const label = `${c.role} "${c.name || c.extra || c.tag}"`;
      try {
        if (dirty || pathOf(page.url(), origin) !== finalPath) { begin([`Open ${finalPath}`], true); await open(finalPath); dirty = false; }
        const now = await page.evaluate(inventory);
        const match = now.controls.find((x) => x.idx === c.idx && x.name === c.name && x.tag === c.tag) || now.controls.find((x) => x.name === c.name && x.tag === c.tag && x.role === c.role);
        if (!match) { notTested.push({ page: finalPath, what: label, why: 'it was not on the page when reloaded' }); continue; }
        begin([`Open ${finalPath}`, `Press ${label}`]);
        const before = await snapshot(); const url0 = page.url();
        actions++;
        await page.locator(`[data-ea-c="${match.idx}"]`).first().click({ timeout: 4000 });
        await quiet(page);
        const after = await snapshot();
        const moved = page.url() !== url0;
        if (moved) { dirty = true; enqueue(page.url(), finalPath, c.name); }
        if (act.dialog || act.popup) dirty = true;
        if (await page.locator('dialog[open],[role=dialog]:visible,[aria-modal=true]:visible').count().catch(() => 0)) { await page.keyboard.press('Escape').catch(() => {}); dirty = true; }
        // Pressing the tab or filter that is already chosen rightly changes nothing.
        if (!match.selected && !act.events.length && !moved && after === before && !act.requests && !act.dialog && !act.popup && !act.fileChooser && !act.leftSite) record('no-response', { message: 'no change on the page, no request and no navigation' });
        if (act.fileChooser) skipped.push({ page: finalPath, what: label, why: 'it opens a file picker' });
        await shoot();
      } catch (e) {
        dirty = true;
        notTested.push({ page: finalPath, what: label, why: `could not press it (${clip(e.message, 100)})` });
      }
    }

    // ---- forms ----
    const forms = inv.forms.slice(0, formsPerPage);
    if (inv.forms.length > formsPerPage) notTested.push({ page: finalPath, what: `${inv.forms.length - formsPerPage} forms`, why: `the ${formsPerPage}-per-page limit (--forms)` });
    for (const f of forms) {
      if (outOfTime()) break;
      const risk = formRisk(f);
      if (risk) { skipped.push({ page: finalPath, what: `form "${f.name}"`, why: risk }); continue; }
      if (f.submitIdx == null) { notTested.push({ page: finalPath, what: `form "${f.name}"`, why: 'it has no submit button' }); continue; }
      for (const filled of [false, true]) {
        if (!filled && !f.fields.some((x) => x.required)) continue; // an empty try only matters when something is required
        const steps = [`Open ${finalPath}`, filled ? `Fill the form "${f.name}" with test values` : `Leave the form "${f.name}" empty`, `Press "${f.submit}"`];
        try {
          begin([`Open ${finalPath}`], true); await open(finalPath);
          // Indexes are renumbered on every load: find this form and its button again by name, never by number.
          // Same name, button and fields; among identical forms, the same position.
          const same = (await page.evaluate(inventory)).forms.filter((x) => x.name === f.name && x.submit === f.submit && x.key === f.key);
          const nf = same[inv.forms.filter((x) => x.name === f.name && x.submit === f.submit && x.key === f.key).indexOf(f)];
          if (!nf || nf.submitIdx == null || formRisk(nf)) { notTested.push({ page: finalPath, what: `form "${f.name}"`, why: 'it was not the same form when the page was reloaded' }); break; }
          begin(steps);
          if (filled) {
            let n = 0;
            for (const fld of nf.fields) {
              const loc = page.locator(`[data-ea-field="${fld.k}"]`).first();
              if (fld.type === 'select') { if (fld.options?.length) await loc.selectOption(fld.options[0], { timeout: 3000 }).catch(() => {}); }
              else if (fld.type === 'checkbox') { if (fld.required && !fld.checked) await loc.check({ timeout: 3000, force: true }).catch(() => {}); }
              else if (fld.type === 'radio') { if (!fld.checked) await loc.check({ timeout: 3000, force: true }).catch(() => {}); }
              else await loc.fill(testValue(fld, ++n), { timeout: 3000 }).catch(() => {});
            }
          }
          const before = await snapshot(); const url0 = page.url();
          actions++;
          await page.locator(`form[data-ea-f="${nf.idx}"] [data-ea-c="${nf.submitIdx}"]`).first().click({ timeout: 4000 });
          await quiet(page);
          const after = await snapshot();
          const invalid = await page.evaluate(() => document.querySelectorAll(':invalid:not(form):not(fieldset),[aria-invalid=true]').length).catch(() => 0);
          if (filled && !act.events.length && page.url() === url0 && after === before && !act.requests && !act.dialog && !invalid) record('form-no-response', { message: 'the page did not change, nothing was sent and no message appeared' });
          if (filled && writes === 'none' && act.blocked.length) notTested.push({ page: finalPath, what: `form "${f.name}"`, why: `submitting it would save data (${[...new Set(act.blocked)].join(', ')}); blocked, so what happens after saving is untested. Use --writes safe on a staging copy to test it` });
          await shoot();
        } catch (e) {
          notTested.push({ page: finalPath, what: `form "${f.name}"${filled ? '' : ' (empty)'}`, why: `could not submit it (${clip(e.message, 100)})` });
        }
      }
    }
  }
  if (!stoppedFor && queue.length && pages.length >= max) stoppedFor = `the ${max}-page limit (--max)`;
  } finally { await browser.close().catch(() => {}); }
  const findings = rankFindings(events, shots);
  return { start: scrubUrls(start), host, viewport: viewport || 'desktop', writes, at: new Date().toISOString(), pages, actions, findings, skipped: dedupe(skipped), notTested: dedupe(notTested), unvisited: queue, stoppedFor, blockedWrites: [...new Set(blocked)], sentWrites: [...new Set(sent)], local: LOCAL_HOST.test(host) };
}

const dedupe = (list) => { const s = new Set(); return list.filter((x) => { const k = `${x.page}|${x.what}|${x.why}`; if (s.has(k)) return false; s.add(k); return true; }); };

// Groups the raw events into ranked findings: one per kind, place and message, with how often it was seen.
export function rankFindings(events, shots = new Map()) {
  // A fault in shared code (a missing script, a failing endpoint, the same error) shows on every page that loads
  // it: one finding with the pages listed. Faults of one control or one page stay per page.
  const PER_PAGE = new Set(['dead-page', 'needs-sign-in', 'no-response', 'form-no-response', 'rejected-input']);
  const groups = new Map();
  for (const e of events) {
    const page = (e.steps[0] || '').replace(/^Open /, '');
    const k = [e.kind, PER_PAGE.has(e.kind) ? shapeOf(page) : '', e.steps.slice(1).join(' > '), e.request ? shapeOf(e.request) : '', signature(e.message)].join('|');
    if (!groups.has(k)) groups.set(k, { kind: e.kind, page, pages: [], steps: e.steps, message: e.message, request: e.request, status: e.status, linkedFrom: e.linkedFrom, blockedDuring: e.blockedDuring, count: 0, screenshot: shots.get(e) });
    const g = groups.get(k); g.count++;
    g.blockedDuring = g.count === 1 ? e.blockedDuring : g.blockedDuring && e.blockedDuring; // only if every occurrence followed a blocked save
    if (!g.pages.includes(page)) g.pages.push(page);
    if (!g.screenshot && shots.get(e)) g.screenshot = shots.get(e);
  }
  const out = [...groups.values()].map((g) => {
    const K = KINDS[g.kind];
    // An error that followed a request the shakedown itself blocked may be the app reacting to that block.
    const level = g.blockedDuring && ['crash', 'console-error', 'failed-request'].includes(g.kind) ? 'check' : K.level;
    return { ...g, level, title: titleOf(g), note: level !== K.level ? 'Happened after the shakedown blocked a request that would have saved data; the app may not handle a failed save, or this may only happen in the test.' : undefined };
  });
  const L = { broken: 0, likely: 1, check: 2 };
  out.sort((a, b) => L[a.level] - L[b.level] || KINDS[a.kind].rank - KINDS[b.kind].rank || b.pages.length - a.pages.length || b.count - a.count);
  return out.map((f, i) => ({ n: i + 1, ...f }));
}

function titleOf(g) {
  const action = g.steps.slice(1).at(-1);
  const many = g.pages.length > 1;
  const at = action ? action.replace(/^Press /, 'pressing ').replace(/^Leave /, 'leaving ') + (many ? ` (on ${g.pages.length} pages)` : '') : many ? `opening any of ${g.pages.length} pages` : `opening ${g.page}`;
  switch (g.kind) {
    case 'crash': return `The page throws an error when ${at}`;
    case 'server-error': return `The server fails (${g.status}) when ${at}`;
    case 'dead-page': if (action) return `${at[0].toUpperCase() + at.slice(1)} leads to a page that does not exist (${g.status})`;
      return g.linkedFrom ? `${g.page} is a dead page, linked from ${g.linkedFrom}` : `${g.page} is a dead page`;
    case 'broken-asset': return many ? `A file is missing (${g.status}) on ${g.pages.length} pages` : `A file is missing (${g.status}) on ${g.page}`;
    case 'failed-request': return `A request fails when ${at}`;
    case 'form-no-response': return `Nothing happens when ${at}`;
    case 'console-error': return `An error is logged when ${at}`;
    case 'no-response': return `Nothing happens when ${at}`;
    case 'rejected-input': return `The server rejects the test values when ${at}`;
    case 'needs-sign-in': return `${g.page} refuses a visitor who is not signed in (${g.status})${g.linkedFrom ? `, linked from ${g.linkedFrom}` : ''}`;
    default: return KINDS[g.kind]?.title || g.kind;
  }
}

const LEVEL_WORD = { broken: 'Broken', likely: 'Likely broken', check: 'Worth a look' };

export function shakedownMarkdown(r) {
  const c = { broken: 0, likely: 0, check: 0 };
  for (const f of r.findings) c[f.level]++;
  const L = [`# Shakedown of ${r.start}`, ''];
  L.push(`${r.findings.length ? `${r.findings.length} problem(s): ${c.broken} broken, ${c.likely} likely broken, ${c.check} worth a look.` : 'No problems found in what was tested.'} ${r.pages.length} page(s) opened, ${r.actions} button press(es) and form submission(s), ${r.viewport} width, ${r.at.slice(0, 16).replace('T', ' ')} UTC.`);
  L.push('', r.writes === 'safe'
    ? `Writes: safe mode on ${r.host}. Same-site saves went through (${r.sentWrites.length} kind(s)); deleting, paying, sending and writes to other sites stayed blocked (${r.blockedWrites.length} kind(s)).`
    : `Writes: blocked. Nothing was saved${r.blockedWrites.length ? `; ${r.blockedWrites.length} kind(s) of save were stopped` : ''}. What happens after a form saves is untested.`);
  if (r.stoppedFor) L.push('', `Stopped at ${r.stoppedFor}; ${r.unvisited.length} page(s) were queued but not opened.`);
  L.push('');
  for (const f of r.findings) {
    L.push(`## ${f.n}. ${f.title}`, '', `**${LEVEL_WORD[f.level]}**${f.count > 1 ? ` · seen ${f.count} times` : ''}`, '');
    L.push('Steps:', ...f.steps.map((s, i) => `${i + 1}. ${s}`), '');
    if (f.pages.length > 1) L.push(`Pages: ${f.pages.slice(0, 8).join(', ')}${f.pages.length > 8 ? ` and ${f.pages.length - 8} more` : ''}`, '');
    const what = [f.message, f.request && `${f.request}${f.status ? ` → ${f.status}` : ''}`].filter(Boolean).join(' · ') || (f.status ? `status ${f.status}` : '');
    if (what) L.push(`What happened: ${what}`, '');
    if (f.note) L.push(f.note, '');
    if (f.screenshot) L.push(`Screenshot: ${f.screenshot}`, '');
  }
  if (r.skipped.length) { L.push('## Not pressed on purpose', ''); for (const s of r.skipped) L.push(`- ${s.what} on ${s.page}: ${s.why}`); L.push(''); }
  if (r.notTested.length) { L.push('## Not tested', ''); for (const s of r.notTested) L.push(`- ${s.what} on ${s.page}: ${s.why}`); L.push(''); }
  L.push('## Pages', '', '| Page | Status | Controls | Forms |', '|---|---|---:|---:|');
  for (const p of r.pages) L.push(`| ${p.path}${p.final && p.final !== p.path ? ` → ${p.final}` : ''} | ${p.status ?? p.error ?? ''} | ${p.controls ?? ''} | ${p.forms ?? ''} |`);
  L.push('', 'An agent pressing buttons is not a person using the product: a control that "does nothing" may be waiting for something a person would do first. Check each finding before filing it.');
  return L.join('\n') + '\n';
}

// One ready-to-file issue per broken or likely finding, for GitHub issues or AtlasScope tasks. The toolkit
// files nothing itself; the agent files these only when the owner asks.
export function shakedownIssues(r) {
  return r.findings.filter((f) => f.level !== 'check').map((f) => ({
    title: f.title.slice(0, 120),
    body: [
      `Found by an automated shakedown of ${r.start} (${r.viewport}, ${r.at.slice(0, 10)}).`,
      ['Steps:', ...f.steps.map((s, i) => `${i + 1}. ${s}`)].join('\n'),
      f.pages.length > 1 ? `Also on: ${f.pages.slice(1, 9).join(', ')}${f.pages.length > 9 ? ` and ${f.pages.length - 9} more` : ''}` : '',
      [f.message, f.request && `${f.request}${f.status ? ` → ${f.status}` : ''}`].filter(Boolean).join('\n') || (f.status ? `Status: ${f.status}` : ''),
      f.count > 1 ? `Seen ${f.count} times.` : '',
      f.screenshot ? `Screenshot in the report folder: ${f.screenshot}` : '',
    ].filter(Boolean).join('\n\n'),
    labels: ['shakedown', f.level === 'broken' ? 'bug' : 'needs-check'],
  }));
}
