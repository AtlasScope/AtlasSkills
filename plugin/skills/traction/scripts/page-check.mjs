#!/usr/bin/env node
// Page checker for a landing or pricing page. Reads one HTML file (or a URL, only with
// --allow-network) and reports: how many competing actions the page asks for, where the
// first call to action and the first price sit, reading level, superlatives with nothing
// behind them, and deceptive patterns it can see in the markup. Writes nothing.
//
// It reads markup, not a rendered page. It cannot see layout, colour, what a script
// inserts later, or whether a claim is true. Findings marked "check" need a person.
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { UsageError, readText, parseArgs, runCli } from './lib/io.mjs';

const USAGE = `Usage: node page-check.mjs <page.html | https://...> [--kind landing|pricing] [--allow-network]
                           [--max-grade 9] [--json]

A URL is fetched only when --allow-network is given. Without it the script works offline.`;

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const BLOCK = new Set(['p', 'div', 'section', 'article', 'header', 'footer', 'main', 'aside', 'nav', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'ul', 'ol', 'td', 'th', 'tr', 'table', 'form', 'button', 'br', 'blockquote', 'figure', 'figcaption', 'label', 'dt', 'dd', 'details', 'summary', 'pre', 'dialog']);
// Controls that open, close or switch something on the page. They are not what the page asks the visitor to do.
const UTILITY_LABEL = /^(?:(?:open|close|toggle|show|hide)\s+)?(?:(?:main|site|mobile)\s+)?(?:menu|navigation|nav|search|sidebar)$|^(?:close|dismiss|back|cancel|skip to (?:main )?content|copy|copied)$/i;
const isUtility = (a, label) => 'aria-expanded' in a || 'aria-haspopup' in a || 'aria-pressed' in a || 'aria-selected' in a || /^(tab|switch|menuitem|option)$/.test(a.role || '') || UTILITY_LABEL.test(label);
const FINE_CLASS = /fine-?print|disclaimer|footnote|legal|terms|small-?print|caption|muted|asterisk/i;
const BUTTON_CLASS = /(^|[\s_-])(btn|button|cta)([\s_-]|$)/i;
const TIMER_ATTR = /count-?down|timer|time-?left|deadline|expires?-?in/i;

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', pound: '£', euro: '€', dollar: '$', mdash: '-', ndash: '-', rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', hellip: '...', copy: '(c)' };
const decode = (s) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => {
  if (e[0] === '#') { const c = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(c) ? String.fromCodePoint(c) : m; }
  return ENTITIES[e.toLowerCase()] ?? m;
});
const squash = (s) => s.replace(/\s+/g, ' ').trim();
const blank = (s) => s.replace(/[^\n]/g, ' ');

function attrs(tag) {
  const out = {};
  const re = /([:\w-]+)(?:\s*=\s*("([^"]*)"|'([^']*)'|[^\s"'>]+))?/g;
  const body = tag.replace(/^<\/?[\w-]+/, '').replace(/\/?>$/, '');
  let m;
  while ((m = re.exec(body))) out[m[1].toLowerCase()] = decode(m[3] ?? m[4] ?? (m[2] ?? ''));
  return out;
}

// Walks the markup once and returns the visible text plus the elements the checks need.
export function readPage(html) {
  const scripts = [];
  let src = html.replace(/<!--[\s\S]*?-->/g, blank).replace(/<![^>]*>/g, blank);
  src = src.replace(/<script\b([^>]*)>([\s\S]*?)<\/script\b[^>]*>/gi, (m, tag, body, at) => { scripts.push({ code: body, line: lineAt(html, at), src: attrs(`<script${tag}>`).src || null }); return blank(m); });
  src = src.replace(/<(style|noscript|template|svg|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, blank);

  const words = [];        // every visible word, in order
  const chunks = [];       // { text, fine, line, startWord } per text run
  const sentences = [];    // visible text split on block boundaries
  const clickables = [];   // buttons and links
  const checkboxes = [];
  const timers = [];       // elements whose class or id says countdown
  const labelsFor = new Map();
  const stack = [];
  let hasMain = false;
  let current = '';
  const flush = () => { const t = squash(current); if (t) sentences.push(t); current = ''; };
  const ctx = () => ({
    nav: stack.some((e) => e.name === 'nav' || e.name === 'footer' || e.name === 'header' && e.hasNav),
    footer: stack.some((e) => e.name === 'footer'),
    fine: stack.some((e) => e.fine),
    hidden: stack.some((e) => e.hidden),
    code: stack.some((e) => e.name === 'pre' || e.name === 'code' || e.name === 'kbd' || e.name === 'samp'),
  });

  const re = /<\/?[a-zA-Z][^>]*>|[^<]+|</g;
  let m;
  while ((m = re.exec(src))) {
    const tok = m[0];
    if (tok[0] !== '<' || tok === '<') {
      const text = decode(tok);
      if (!squash(text)) { current += ' '; continue; }
      const c = ctx();
      if (c.hidden) continue;
      const startWord = words.length;
      for (const w of squash(text).split(' ')) words.push(w);
      chunks.push({ text: squash(text), fine: c.fine || /^\s*[*†]/.test(text), line: lineAt(html, m.index), startWord });
      if (!c.code) current += text; // commands and code samples are not prose to grade
      for (const e of stack) if (e.collect) e.text += text;
      continue;
    }
    const closing = tok[1] === '/';
    const name = /^<\/?([\w-]+)/.exec(tok)[1].toLowerCase();
    if (BLOCK.has(name)) flush();
    if (closing) {
      const i = stack.map((e) => e.name).lastIndexOf(name);
      if (i === -1) continue;
      for (const e of stack.splice(i)) finish(e);
      continue;
    }
    if (name === 'main') hasMain = true;
    const a = attrs(tok);
    const line = lineAt(html, m.index);
    const style = a.style || '';
    const fontPx = /font-size\s*:\s*([\d.]+)px/i.exec(style);
    const el = {
      name, a, line, text: '', startWord: words.length,
      fine: name === 'small' || name === 'sup' || name === 'footer' || FINE_CLASS.test(a.class || '') || (fontPx && Number(fontPx[1]) <= 11),
      hidden: 'hidden' in a || /display\s*:\s*none|visibility\s*:\s*hidden/i.test(style) || a['aria-hidden'] === 'true' && name !== 'span' || name === 'dialog' && !('open' in a),
      collect: name === 'a' || name === 'button' || name === 'label',
    };
    if (TIMER_ATTR.test(`${a.class || ''} ${a.id || ''}`) || Object.keys(a).some((k) => /^data-(count-?down|deadline|end|expires?|timer)/.test(k))) {
      timers.push({ line, id: a.id, cls: a.class, fixed: Object.entries(a).some(([k, v]) => /^data-/.test(k) && /\d{4}-\d{2}-\d{2}/.test(v)) });
    }
    if (name === 'input') {
      const type = (a.type || 'text').toLowerCase();
      if (type === 'checkbox' || type === 'radio') checkboxes.push({ type, checked: 'checked' in a, id: a.id, name: a.name, line, wordAt: words.length, inLabel: stack.filter((e) => e.name === 'label').pop() || null, ...ctx() });
      if (type === 'submit' || type === 'button') clickables.push({ kind: 'button', label: squash(a.value || 'Submit'), href: null, line, wordAt: words.length, buttonLike: true, primary: /primary|cta/i.test(a.class || ''), ...ctx() });
    }
    if (VOID.has(name) || /\/>$/.test(tok)) continue;
    stack.push(el);
  }
  for (const e of stack.splice(0)) finish(e);
  flush();

  function finish(e) {
    if (e.name === 'label') {
      if (e.a.for) labelsFor.set(e.a.for, squash(e.text));
      e.done = squash(e.text);
    }
    if (e.name !== 'a' && e.name !== 'button') return;
    const label = squash(e.text) || squash(e.a['aria-label'] || '');
    if (!label) return;
    const cls = e.a.class || '';
    const c = { nav: false, footer: false, fine: false, hidden: e.hidden, main: false, utility: isUtility(e.a, label) };
    for (const s of stack) { if (s.name === 'main' || s.a.role === 'main') c.main = true; if (s.name === 'nav' || s.name === 'footer') c.nav = true; if (s.name === 'footer') c.footer = true; if (s.fine) c.fine = true; if (s.hidden) c.hidden = true; }
    clickables.push({
      kind: e.name === 'a' ? 'link' : 'button', label, href: e.a.href ?? null, line: e.line, wordAt: e.startWord,
      buttonLike: e.name === 'button' || BUTTON_CLASS.test(cls) || e.a.role === 'button',
      primary: /primary|cta/i.test(cls), ...c,
    });
  }

  for (const cb of checkboxes) {
    cb.label = cb.inLabel?.done ?? (cb.id && labelsFor.get(cb.id)) ?? squash(words.slice(cb.wordAt, cb.wordAt + 18).join(' '));
    delete cb.inLabel;
  }
  return { hasMain, words, chunks, sentences, clickables: clickables.filter((c) => !c.hidden), checkboxes: checkboxes.filter((c) => !c.hidden), timers, scripts };
}

// Newline offsets are found once per document, then each lookup is a binary search.
const lineStarts = new Map();
function lineAt(text, index) {
  let starts = lineStarts.get(text);
  if (!starts) {
    starts = [];
    for (let i = text.indexOf('\n'); i !== -1; i = text.indexOf('\n', i + 1)) starts.push(i);
    lineStarts.clear();
    lineStarts.set(text, starts);
  }
  let lo = 0;
  let hi = starts.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (starts[mid] < index) lo = mid + 1; else hi = mid; }
  return lo + 1;
}

export function countSyllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const core = w.replace(/(?:[^laeiouy]es|[^laeiouyt]ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const groups = core.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

// Flesch reading ease (Flesch 1948) and Flesch-Kincaid grade (Kincaid et al. 1975).
export function readability(sentenceBlocks) {
  const sentences = [];
  // Headings, labels and buttons are not running prose; grading them makes any page look easy.
  for (const block of sentenceBlocks.filter((b) => b.split(/\s+/).length >= 8)) for (const s of block.split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/)) if (/[a-zA-Z]/.test(s)) sentences.push(s);
  let words = 0;
  let syllables = 0;
  let longest = '';
  let longestWords = 0;
  for (const s of sentences) {
    const ws = s.split(/\s+/).filter((w) => /[a-zA-Z]/.test(w));
    words += ws.length;
    for (const w of ws) syllables += countSyllables(w);
    if (ws.length > longestWords) { longestWords = ws.length; longest = s; }
  }
  if (words === 0) return { words: 0, sentences: 0 };
  const wps = words / sentences.length;
  const spw = syllables / words;
  return { words, sentences: sentences.length, wordsPerSentence: wps, grade: 0.39 * wps + 11.8 * spw - 15.59, ease: 206.835 - 1.015 * wps - 84.6 * spw, longest, longestWords };
}

const PRICE = /(?:[$€£]\s?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s?(?:USD|EUR|GBP|dollars|euros|pounds)\b|\b\d[\d,]*(?:\.\d+)?\s?(?:\/|per )\s?(?:mo|month|yr|year|user|seat)\b)/i;
const FREE = /\bfree\b(?! trial)/i;
const SUPERLATIVE = /(?:#\s?1\b|\bno\.\s?1\b|\bnumber one\b|\bworld'?s (?:best|first|leading|fastest|easiest|most \w+)\b|\b(?:best|leading|fastest|easiest|smartest|simplest|cheapest)\b|\bmost (?:powerful|advanced|trusted|popular|loved|complete|accurate)\b|\bworld[- ]class\b|\brevolutionary\b|\bunrivall?ed\b|\bunmatched\b|\bunbeatable\b|\bultimate\b|\bbest[- ]in[- ]class\b|\bindustry[- ]leading\b|\bcutting[- ]edge\b|\bgame[- ]chang(?:er|ing)\b|\bguaranteed\b)/i;
const SUPPORT = /\d|according to|source:|\brated\b|\breviews?\b|\bG2\b|Capterra|Trustpilot|\bstudy\b|\bsurvey\b|\bbenchmark/i;
const FEE = /(?:set-?up|activation|processing|service|handling|admin(?:istration)?|convenience|platform|onboarding|booking|transaction|cancell?ation)\s+(?:fee|charge)s?|additional (?:fees|charges|costs)|plus (?:fees|taxes|tax|vat)|\+\s?(?:fees|vat|tax)|excl(?:\.|uding)\s+(?:vat|tax)|fees? (?:may )?appl(?:y|ies)|billed (?:annually|yearly)|auto-?renews?|renews (?:automatically|at)|then [$€£]\s?\d/i;
const CONSENT = /newsletter|marketing|offers?\b|promotion|updates\b|partners?\b|third[- ]part|share my|agree|consent|terms|subscribe|\badd\b|insurance|protection|warranty|upgrade|donat|\bsms\b|text me|e-?mails?\b|contact me|call me/i;
const HARMLESS = /remember me|keep me (signed|logged) in|stay signed in|show password/i;
const SHAME = /^(?:no[,.!]?\s*(?:thanks|thank you)?[,.!\s-]*)?(?:i(?:'d| would) rather\b|i(?:'ll| will) (?:pay|stay|pass|miss|keep|stick)\b|i (?:don'?t|do not) (?:want|need|like|care|deserve)\b|i hate\b|i (?:prefer|like|enjoy|love) (?:paying|losing|wasting|missing|being|to pay|to lose|to waste|to miss|full price|doing)|i(?:'m| am) (?:fine|ok|okay|happy|not interested in (?:saving|growing|success))\b)/i;
const URGENCY_TEXT = /offer ends|sale ends|ends (?:in|soon|today|tonight)|expires (?:in|soon|today)|hurry|limited[- ]time|last chance|don'?t miss|act now|before it'?s gone|price goes up|today only/i;
const CLOCK_TEXT = /\b\d{1,2}\s?:\s?\d{2}(?:\s?:\s?\d{2})?\b|\b\d+\s?(?:h|hrs?|hours?)\s?:?\s?\d+\s?(?:m|mins?|minutes?)\b/i;
const SCARCITY = /\bonly \d+ (?:\w+ )?(?:left|remaining|available)\b|\b\d+ (?:spots?|seats?|places|licen[cs]es|copies) (?:left|remaining)\b|\b\d+ (?:people|others|customers|businesses|visitors) (?:are |have )?(?:viewing|looking|watching|bought|purchased|signed up|joined)(?: (?:this|it))?(?: (?:right now|now|today|in the last))?/i;
const PROVIDER = '(?:google|apple|github|gitlab|microsoft|facebook|discord|slack|linkedin|twitter|x|battle\\.net|steam|twitch|okta|sso|email|a passkey|passkey|a password|password|a code|a magic link|magic link|phone)';
const SIGN_IN_WAY = new RegExp(`^(?:(?:continue|sign (?:in|up)|log ?in|register|join) (?:with|using|via) ${PROVIDER}|${PROVIDER}|use ${PROVIDER}(?: instead)?|send (?:me )?(?:a )?(?:code|link|magic link)|email me a (?:code|link))$`, 'i');
const LONG_DECLINE = /^(?:no|nope|nah|nein|non|nee|nej|não|não obrigado|not now|maybe later|skip)(?:\s+(?:thanks|thank you|danke|merci|gracias|grazie|bedankt|tack|obrigado|obrigada))?\s*[,.!:\u2013\u2014-]\s*\S+(?:\s+\S+){3,}/i;
const TICK_JS = [
  /getElementById\(\s*['"]([\w:-]+)['"]\s*\)\s*\.checked\s*=\s*(?:true|!0)/g,
  /querySelector\(\s*['"]#([\w:-]+)['"]\s*\)\s*\.checked\s*=\s*(?:true|!0)/g,
  /querySelector\(\s*['"](?:input)?\[name=\\?["']?([\w:-]+)\\?["']?\]['"]\s*\)\s*\.checked\s*=\s*(?:true|!0)/g,
  /\$\(\s*['"]#([\w:-]+)['"]\s*\)\s*\.(?:prop|attr)\(\s*['"]checked['"]\s*,\s*(?:true|!0|['"]checked['"])\s*\)/g,
  /getElementById\(\s*['"]([\w:-]+)['"]\s*\)\s*\.setAttribute\(\s*['"]checked['"]/g,
];
// A box the visitor's own click or change sets is not a default.
const IN_HANDLER = /addEventListener\(\s*['"](?:click|change|input|submit)['"]|\bon(?:click|change|input)\s*=|\.(?:on|click|change)\(\s*(?:['"](?:click|change)['"]\s*,)?\s*(?:function|\()/;

// Marks boxes that a script ticks without the visitor doing anything.
function scriptTicks(page, js) {
  page.unmatchedTicks = [];
  for (const re of TICK_JS) {
    for (const m of js.matchAll(re)) {
      if (IN_HANDLER.test(js.slice(Math.max(0, m.index - 240), m.index))) continue;
      const box = page.checkboxes.find((c) => c.type === 'checkbox' && (c.id === m[1] || c.name === m[1]));
      const sc = page.scripts.find((x) => x.code.includes(m[0]));
      if (box && !box.checked) { box.checked = true; box.byScript = `script at line ${sc?.line ?? '?'}`; }
      else if (!box) page.unmatchedTicks.push({ line: sc?.line ?? '?', code: m[0] });
    }
  }
}

const RESET_JS = /(?:Date\.now\(\)|new Date\(\)(?:\.getTime\(\))?|performance\.now\(\)|\+new Date\(\))\s*\+\s*[\d(\w]/;
const LITERAL_COUNTDOWN_JS = /(?:let|var)\s+\w+\s*=\s*\d+(?:\s*\*\s*\d+)*\s*;?[\s\S]{0,600}?setInterval[\s\S]{0,600}?(?:--|-=\s*1)/;
const FIXED_DATE_JS = /new Date\(\s*['"`]\d{4}-\d{2}-\d{2}|new Date\(\s*\d{4}\s*,|Date\.UTC\(\s*\d{4}|Date\.parse\(\s*['"`]\d{4}-/;

// files: code of external scripts the caller could read (src -> text), for a page saved with its files.
export function checkPage(html, { kind = 'landing', maxGrade = 9, files = {} } = {}) {
  const page = readPage(html);
  for (const sc of page.scripts) if (sc.src && files[sc.src] !== undefined) { sc.code = files[sc.src]; sc.line = `${sc.line} (${sc.src})`; }
  const unread = page.scripts.filter((sc) => sc.src && files[sc.src] === undefined).map((sc) => sc.src);
  const allJs = page.scripts.map((sc) => sc.code).join('\n');
  scriptTicks(page, allJs);
  const findings = [];
  const add = (level, id, title, detail, evidence = []) => findings.push({ level, id, title, detail, evidence });
  const total = page.words.length;
  const where = (wordAt) => `${wordAt} words in (${total ? Math.round((wordAt / total) * 100) : 0}% of the way down the text)`;
  const quote = (s, n = 110) => (s.length > n ? `${s.slice(0, n - 3)}...` : s);

  // Actions
  // Where the page marks its main content, the header's buttons (search, sign in, the menu) are the site's, not this page's ask.
  const asks = page.clickables.filter((c) => c.buttonLike && !c.nav && !c.utility && !SHAME.test(c.label));
  const inMain = page.hasMain && page.clickables.some((c) => c.main);
  const pageLinks = page.clickables.filter((c) => c.kind === 'link' && !c.buttonLike && !c.nav && !c.utility && (!inMain || c.main) && !/^(#|javascript:|mailto:|tel:)/i.test(c.href || ''));
  const headerOnly = page.hasMain && asks.length > 0 && !asks.some((c) => c.main);
  const actions = headerOnly ? [] : asks.some((c) => c.main) ? asks.filter((c) => c.main) : asks;
  const labels = new Map();
  // Two buttons to one address are one action, whatever each is called.
  // So are the ways to sign in on one card: Google, an email code, a passkey are one ask with several doors.
  for (const a of actions) { const k = SIGN_IN_WAY.test(a.label) ? 'sign-in' : a.href && !/^(#|javascript:)/i.test(a.href) ? `href:${a.href.replace(/[?#].*$/, '').replace(/\/$/, '')}` : `label:${a.label.toLowerCase()}`; if (!labels.has(k)) labels.set(k, a); }
  const distinct = [...labels.values()];
  const ev = distinct.map((a) => `line ${a.line}: "${quote(a.label, 60)}"${a.href ? ` -> ${quote(a.href, 50)}` : ''}`);
  if (headerOnly) add('check', 'no-action-in-main', 'No button found in the main content', `The only buttons the markup shows are in the site header (${[...new Set(asks.map((a) => `"${quote(a.label, 40)}"`))].slice(0, 6).join(', ')}). If the page's own call to action is a link styled as a button by a stylesheet, it cannot be seen from the markup: look at the page and count what it asks for.`);
  else if (distinct.length === 0 && pageLinks.length) add('check', 'links-only', 'No button found, only links', `The main content has no button the markup can identify, but it offers ${pageLinks.length} link${pageLinks.length === 1 ? '' : 's'}. If one of them is the page's call to action styled by a stylesheet, look at the page and judge whether it reads as the thing to press.`, pageLinks.slice(0, 6).map((a) => `line ${a.line}: "${quote(a.label, 60)}"${a.href ? ` -> ${quote(a.href, 50)}` : ''}`));
  else if (distinct.length === 0) add('problem', 'no-action', 'No call to action found', 'The page has no button or button-styled link outside the navigation. A visitor who is convinced has nothing to press. (Links styled as buttons by a stylesheet alone cannot be seen from the markup.)');
  else if (distinct.length === 1) add('ok', 'one-action', 'One primary action', `Every button asks for the same thing: "${distinct[0].label}".`, ev);
  else if (distinct.length === 2) add('check', 'two-actions', 'Two different actions', 'Two different button labels. Fine if one is clearly secondary (quieter, second). If they look equal, the visitor has to choose before they have decided to act.', ev);
  else add('problem', 'many-actions', `${distinct.length} different actions compete`, 'A page that asks for several things at equal volume gets less of each. Pick the one action this page exists for and make the rest plainly secondary or remove them.', ev);

  const first = actions[0];
  if (first) {
    const late = first.wordAt > 100;
    add(late ? 'problem' : 'ok', 'first-action', late ? 'The first call to action comes late' : 'The first call to action comes early',
      `"${first.label}" first appears ${where(first.wordAt)}.${late ? ' A headline and one supporting line rarely run past 60 words, so this button is well below them. A visitor who arrives already convinced has to hunt for it. Put it beside the headline as well.' : ''}`, [`line ${first.line}`]);
  }

  // Price
  let priceChunk = page.chunks.find((c) => PRICE.test(c.text));
  if (!priceChunk) {
    // A price whose symbol, amount and interval sit in separate inline elements ("$" "19" "/month") is one price to the visitor.
    for (let i = 0; i < page.chunks.length && !priceChunk; i++) {
      for (const n of [2, 3]) {
        const run = page.chunks.slice(i, i + n);
        if (run.length < n || run.some((c) => c.text.length > 12)) continue;
        const text = run.map((c) => c.text).join('');
        if (PRICE.test(text)) { priceChunk = { text, fine: run.every((c) => c.fine), line: run[0].line, startWord: run[0].startWord }; break; }
      }
    }
  }
  const freeChunk = page.chunks.find((c) => FREE.test(c.text));
  if (priceChunk) {
    const amount = PRICE.exec(priceChunk.text)[0];
    const afterCta = first && priceChunk.startWord > first.wordAt;
    const veryLate = priceChunk.startWord / Math.max(total, 1) > 0.6;
    const lateLevel = kind === 'pricing' ? 'problem' : 'check';
    add(priceChunk.fine ? 'problem' : veryLate ? lateLevel : 'ok', 'price', priceChunk.fine ? 'The first price is in small print' : veryLate ? 'The price comes late' : 'A price is on the page',
      `The first price (${amount}) appears ${where(priceChunk.startWord)}${first ? `, ${afterCta ? 'after' : 'before'} the first call to action` : ''}.${priceChunk.fine ? ' The first time a visitor meets the price it should be in plain sight.' : veryLate ? ' A visitor is asked to act before learning what it costs. Decide whether that is a choice or an accident.' : ''}`, [`line ${priceChunk.line}: "${quote(priceChunk.text)}"`]);
  } else {
    add(kind === 'pricing' ? 'problem' : 'check', 'no-price', 'No price found', kind === 'pricing'
      ? 'A pricing page with no amount in its markup. If prices are drawn by a script this check cannot see them; otherwise visitors are being asked to act before knowing the cost.'
      : `No amount appears in the page text${freeChunk ? ' (it does say "free")' : ''}. That can be a fair choice for a landing page, as long as the price is one obvious step away and nothing is charged before it is shown.`);
  }

  // Hidden costs
  const priceWord = priceChunk ? priceChunk.startWord : -1;
  const fees = page.chunks.filter((c) => FEE.test(c.text));
  // Fine print that repeats a term already stated in plain sight is a repeat, not a hidden cost.
  const FEE_ALL = new RegExp(FEE.source, 'gi');
  const terms = (c) => (c.text.match(FEE_ALL) || []).map((t) => t.toLowerCase().replace(/\s+/g, ' '));
  const plain = new Set(fees.filter((c) => !c.fine).flatMap(terms));
  const hiddenFees = fees.filter((c) => c.fine && terms(c).some((t) => !plain.has(t)));
  const lateFees = fees.filter((c) => !c.fine && priceWord >= 0 && c.startWord - priceWord > 120);
  if (hiddenFees.length) add('deceptive', 'hidden-costs', 'A cost is disclosed only in small print', 'A charge or billing term sits in fine print or a footnote, away from the headline price. The visitor sees one price and pays another. State the full cost next to the price, at the same size.', hiddenFees.map((c) => `line ${c.line}: "${quote(c.text)}"`));
  if (lateFees.length) add('check', 'late-costs', 'A cost is mentioned far from the price', 'A fee or billing term appears well after the headline price. Check that a visitor who reads only the price block still knows the full cost.', lateFees.map((c) => `line ${c.line}: "${quote(c.text)}"`));

  // Urgency
  const clockChunks = page.chunks.filter((c) => CLOCK_TEXT.test(c.text) && (URGENCY_TEXT.test(c.text) || /left|remaining|ends|expires/i.test(c.text)));
  const urgencyChunks = page.chunks.filter((c) => URGENCY_TEXT.test(c.text));
  const hasTimer = page.timers.length > 0 || clockChunks.length > 0;
  if (hasTimer) {
    const tev = [...page.timers.map((t) => `line ${t.line}: element ${t.id ? `#${t.id}` : `.${String(t.cls).split(/\s+/)[0]}`}`), ...clockChunks.map((c) => `line ${c.line}: "${quote(c.text)}"`)];
    const resets = RESET_JS.test(allJs) || LITERAL_COUNTDOWN_JS.test(allJs);
    const fixed = FIXED_DATE_JS.test(allJs) || page.timers.some((t) => t.fixed);
    if (resets && !fixed) {
      const s = page.scripts.find((x) => RESET_JS.test(x.code) || LITERAL_COUNTDOWN_JS.test(x.code));
      add('deceptive', 'fake-timer', 'The countdown restarts for every visitor', 'The timer counts down from the moment the page loads (or from a fixed number of minutes), with no real end date. The deadline is invented. Remove it, or tie it to an offer that ends at one date for everyone and then end the offer.', [...tev, `line ${s.line}: script starts the clock from the current time`]);
    } else if (fixed) add('check', 'timer-fixed', 'A countdown to a fixed date', 'The timer points at a calendar date. That is honest only if the offer really ends then and does not quietly restart.', tev);
    else add('check', 'timer-unknown', 'A countdown with no visible end date', `The page shows a countdown and nothing in its markup or the scripts read says when the offer ends.${unread.length ? ' Some scripts are separate files that were not read; the clock is probably set there. Save the page with its files ("web page, complete") and check again, or open those files.' : ''} If the clock restarts on reload or the offer never ends, it is fake urgency. Reload the page and watch.`, [...tev, ...unread.slice(0, 5).map((u) => `script not read: ${quote(u, 80)}`)]);
  } else if (urgencyChunks.length) add('check', 'urgency-words', 'Urgency wording', 'The page presses the visitor to hurry. Honest only if there is a real deadline and it is stated.', urgencyChunks.slice(0, 4).map((c) => `line ${c.line}: "${quote(c.text)}"`));

  const scarce = page.chunks.filter((c) => SCARCITY.test(c.text));
  if (scarce.length) add('check', 'scarcity', 'Scarcity or live-activity claim', 'A stock count or "people viewing" figure is written into the page. If it is typed into the markup, every visitor sees the same number, which makes it false for most of them. Keep it only if it is fed by real data.', scarce.map((c) => `line ${c.line}: "${quote(c.text)}"`));

  // Pre-ticked boxes
  const ticked = page.checkboxes.filter((c) => c.type === 'checkbox' && c.checked && !HARMLESS.test(c.label));
  const consent = ticked.filter((c) => CONSENT.test(c.label));
  const other = ticked.filter((c) => !CONSENT.test(c.label));
  const boxEv = (c) => `line ${c.line}: "${quote(c.label)}"${c.byScript ? ` (ticked by a script after load, ${c.byScript})` : ''}`;
  if (consent.length) add('deceptive', 'pre-ticked', 'A consent or add-on box is ticked in advance', 'The visitor is opted in unless they notice and untick. Consent given by a default is not consent, and an add-on slipped in this way is a charge they did not choose. Leave the box empty.', consent.map(boxEv));
  if (other.length) add('check', 'pre-ticked-other', 'A box is ticked in advance', 'Check what this box commits the visitor to. If it costs money, shares data or signs them up for anything, it must start empty.', other.map(boxEv));
  if (page.unmatchedTicks.length) add('check', 'script-ticks', 'A script ticks a box after the page loads', 'A script sets a box to ticked without the visitor doing anything, and the checker could not tell which box. Find out which one; if it is consent or an add-on, it must start empty.', page.unmatchedTicks.map((t) => `line ${t.line}: ${quote(t.code, 90)}`));

  // Confirm-shaming
  const shame = page.clickables.filter((c) => SHAME.test(c.label));
  if (shame.length) add('deceptive', 'confirm-shaming', 'The way to say no is written to shame the visitor', 'The decline option makes the visitor state something bad about themselves. Label it plainly: "No thanks".', shame.map((c) => `line ${c.line}: "${quote(c.label)}"`));
  // The wording list above is English. A decline that runs on past "no" in any language is worth a look.
  const longNo = page.clickables.filter((c) => !SHAME.test(c.label) && LONG_DECLINE.test(c.label));
  if (longNo.length) add('check', 'long-decline', 'A way to say no that says more than no', 'The decline option carries a sentence after the "no". Read it: if it makes the visitor say something bad about themselves or what they are giving up, it is confirm-shaming. Label it plainly.', longNo.map((c) => `line ${c.line}: "${quote(c.label)}"`));

  // Superlatives
  const flat = [];
  for (const block of page.sentences) for (const s of block.split(/(?<=[.!?])\s+/)) flat.push(s);
  const loose = flat.filter((s) => SUPERLATIVE.test(s) && !SUPPORT.test(s.replace(/#\s?1\b|\bno\.\s?1\b/gi, '')));
  if (loose.length) add('problem', 'superlatives', `${loose.length} claim${loose.length === 1 ? '' : 's'} of being the best, with nothing behind ${loose.length === 1 ? 'it' : 'them'}`, 'Readers discount claims they cannot check, and a claim that cannot be substantiated is a legal risk in advertising. Replace each with the specific fact behind it (a number, a named source, a comparison the visitor can verify) or cut it.', loose.slice(0, 8).map((s) => `"${quote(s)}" (${SUPERLATIVE.exec(s)[0]})`));

  // Reading level
  const read = readability(page.sentences);
  if (read.words >= 60) {
    const hard = read.grade > maxGrade;
    add(hard ? 'problem' : 'ok', 'reading-level', hard ? `Hard to read: about school grade ${read.grade.toFixed(1)}` : `Readable: about school grade ${read.grade.toFixed(1)}`,
      `${read.words} words in ${read.sentences} sentences, ${read.wordsPerSentence.toFixed(1)} words per sentence on average; Flesch reading ease ${read.ease.toFixed(0)} out of 100 (higher is easier). ${hard ? `Aim for grade ${maxGrade} or below: shorter sentences and shorter words. ` : ''}The grade is a formula over sentence and word length. It does not know whether the words are the customer's own.`,
      hard ? [`longest sentence (${read.longestWords} words): "${quote(read.longest, 160)}"`] : []);
  } else add('check', 'reading-level', 'Too little text to grade', `Only ${read.words} words of running text were found, too few for a reading-level formula to mean anything.`);

  const count = (lvl) => findings.filter((f) => f.level === lvl).length;
  return { kind, words: total, counts: { deceptive: count('deceptive'), problem: count('problem'), check: count('check'), ok: count('ok') }, findings, readability: read };
}

export function formatPage(r, source) {
  const out = [];
  const c = r.counts;
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  out.push(`${source}: ${plural(c.deceptive, 'deceptive pattern')}, ${plural(c.problem, 'problem')}, ${plural(c.check, 'thing')} to check by hand, ${c.ok} fine.`);
  if (c.deceptive) out.push('Deceptive patterns come first: they are off limits whatever they do for conversion.');
  const sections = [['deceptive', 'Deceptive patterns (remove)'], ['problem', 'Problems (fix)'], ['check', 'Check by hand (the markup cannot settle these)'], ['ok', 'Fine']];
  for (const [lvl, title] of sections) {
    const items = r.findings.filter((f) => f.level === lvl);
    if (!items.length) continue;
    out.push('', title);
    for (const f of items) {
      out.push(`- ${f.title}. ${f.detail}`);
      for (const e of f.evidence) out.push(`    ${e}`);
    }
  }
  out.push('', 'Limits: this reads the markup only. It cannot see layout, colour, contrast, what scripts add after load, checkout steps on later pages, how hard it is to cancel, or whether any claim, review or number is true. A clean report means these checks found nothing, not that the page is honest.');
  return out.join('\n');
}

// A page saved with its files keeps its scripts beside it. Those are read too, offline; nothing is fetched.
function localScripts(html, source) {
  const files = {};
  for (const m of html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)) {
    const src = m[1];
    if (/^(?:[a-z]+:)?\/\//i.test(src) || /^data:/i.test(src)) continue;
    const path = resolve(dirname(source), decodeURIComponent(src.replace(/[?#].*$/, '')).replace(/^\//, ''));
    try { if (statSync(path).size <= 2_000_000) files[src] = readFileSync(path, 'utf8'); } catch { /* not saved beside the page */ }
  }
  return files;
}

export async function main(argv) {
  const args = parseArgs(argv, { kind: 'string', 'allow-network': 'boolean', 'max-grade': 'number', json: 'boolean' });
  if (args._.length !== 1) throw new UsageError('Give one HTML file or URL.');
  const kind = args.kind ?? 'landing';
  if (kind !== 'landing' && kind !== 'pricing') throw new UsageError('--kind must be landing or pricing.');
  const source = args._[0];
  let html;
  if (/^https?:\/\//i.test(source)) {
    if (!args['allow-network']) throw new UsageError('That is a URL. This script works offline unless --allow-network is given.');
    let res;
    try { res = await fetch(source, { redirect: 'follow', signal: AbortSignal.timeout(20000) }); } catch (err) { throw new UsageError(`Could not fetch ${source}: ${err.message}`); }
    if (!res.ok) throw new UsageError(`Could not fetch ${source}: HTTP ${res.status}.`);
    html = await res.text();
  } else html = readText(source);
  const files = /^https?:\/\//i.test(source) ? {} : localScripts(html, source);
  const result = checkPage(html, { kind, maxGrade: args['max-grade'] ?? 9, files });
  return { text: formatPage(result, source), json: { source, ...result } };
}

if (existsSync(process.argv[1] ?? '') && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) runCli(main, USAGE);
