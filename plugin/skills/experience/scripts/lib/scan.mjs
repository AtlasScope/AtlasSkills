// Per-file extraction of navigation references and state-ownership signals.
import { read, lineOf } from './files.mjs';

const lit = (s) => s && /^['"`]/.test(s.trim()) ? s.trim().slice(1, -1) : null;

function firstArg(text, start) {
  // returns the raw first argument text starting at `start` (just after '(')
  let depth = 0; let q = null; let i = start;
  for (; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === q && text[i - 1] !== '\\') q = null; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) { if (depth === 0) break; depth--; }
    else if (c === ',' && depth === 0) break;
  }
  return { arg: text.slice(start, i).trim(), end: i };
}

const ITEM_RE = /\{[^{}]*?\b(href|to|path|url|pathname)\s*:\s*(['"`])(\/[^'"`]*)\2[^{}]*\}/g;

// Index of the bracket that closes the one at `open`, skipping strings; the end of the text when it never closes.
function closer(text, open) {
  const pairs = { '[': ']', '(': ')', '{': '}' };
  let depth = 0; let q = null;
  for (let i = open; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (pairs[c]) depth++;
    else if (c === ']' || c === ')' || c === '}') { depth--; if (!depth) return i; }
  }
  return text.length;
}

// The statement that starts at `from`: up to a ; or a line break at the top level.
function statementAt(text, from) {
  let depth = 0; let q = null;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) { if (!depth) return text.slice(from, i); depth--; }
    else if (!depth && (c === ';' || (c === '\n' && !/^\s*[.?:+\-*&|]/.test(text.slice(i + 1, i + 40))))) return text.slice(from, i);
  }
  return text.slice(from);
}

function tagBefore(text, idx) {
  const lt = text.lastIndexOf('<', idx);
  const m = text.slice(lt, idx).match(/^<\s*([A-Za-z][\w.]*)/);
  return m ? m[1] : null;
}

function jsxLabel(text, idx) {
  const close = text.indexOf('>', idx);
  if (close < 0) return null;
  const m = text.slice(close + 1, close + 160).match(/^\s*([^<{]{1,60}?)\s*</);
  return m ? m[1].trim() || null : null;
}

export function scanFile(file) {
  const text = read(file);
  const refs = [];
  // the component each reference sits in, so a caller's props can be matched to the links that component builds
  const comps = [...text.matchAll(/^(?:export\s+(?:default\s+)?)?(?:async\s+)?function\s+([A-Z]\w*)|^(?:export\s+)?const\s+([A-Z]\w*)\s*[:=]/gm)].map((m) => ({ at: m.index, name: m[1] || m[2], isDefault: /^export\s+default/.test(m[0]) }));
  const add = (r) => { const c = comps.filter((x) => x.at <= r.at).pop(); refs.push({ ...r, line: lineOf(text, r.at), comp: c?.name, compDefault: c?.isDefault || undefined }); };

  // JSX href= / to=
  for (const m of text.matchAll(/\b(href|to)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*([`'"])([^`'"]*?)\4\s*\}|\{([^}]+)\})/g)) {
    const tag = tagBefore(text, m.index);
    if (!tag) continue;
    const literal = m[2] ?? m[3] ?? m[5];
    const expr = m[6];
    add({ at: m.index, kind: 'link', tag, target: literal ?? null, expr: literal == null ? expr?.trim() : null, label: jsxLabel(text, m.index) });
  }
  // object literal nav items: { href: '/x', label: 'X' }
  if (/<(Link|NavLink|a)\b|router\.(push|replace)|navigate\(/.test(text)) {
    for (const m of text.matchAll(/\{[^{}]*?\b(href|to|path|url|pathname)\s*:\s*(['"`])(\/[^'"`]*)\2[^{}]*\}/g)) {
      const obj = m[0];
      const lab = obj.match(/\b(label|title|name|text)\s*:\s*['"`]([^'"`]+)['"`]/);
      add({ at: m.index, kind: 'nav-item', tag: null, target: m[3], label: lab ? lab[2] : null });
    }
  }
  // imperative navigation
  const CALLS = [
    [/\brouter\.(push|replace|prefetch)\(/g, (m) => m[1]],
    [/\b(?:navigate|nav)\(/g, () => 'navigate'],
    [/\bhistory\.(push|replace|pushState|replaceState)\(/g, (m) => m[1].replace('State', '')],
    [/\b(?:window\.)?location\.(assign|replace)\(/g, (m) => 'location-' + m[1]],
    [/(?:^|[^.\w])(redirect|permanentRedirect)\(/g, () => 'redirect'],
  ];
  for (const [re, kindOf] of CALLS) {
    for (const m of text.matchAll(re)) {
      let kind = kindOf(m);
      if (kind === 'prefetch') continue;
      let { arg, end } = firstArg(text, m.index + m[0].length);
      if ((kind === 'push' || kind === 'replace') && /^history\./.test(m[0].replace(/^\W/, '')) && m[0].includes('State')) {
        // pushState(state, title, url) -> third arg
        const a2 = firstArg(text, end + 1); const a3 = firstArg(text, a2.end + 1); arg = a3.arg;
      }
      const tail = text.slice(end, end + 120);
      if (kind === 'navigate') {
        if (/replace\s*:\s*true/.test(tail)) kind = 'replace';
        else if (/^-?\d+$/.test(arg)) kind = arg.startsWith('-') ? 'back' : 'forward';
        else kind = 'push';
      }
      const target = lit(arg);
      const ctxStart = text.lastIndexOf('<', m.index);
      const ctx = text.slice(Math.max(ctxStart, m.index - 200), m.index + 200);
      add({
        at: m.index, kind, tag: null, target: target ?? null, expr: target == null ? arg.slice(0, 80) : null,
        scrollFalse: /scroll\s*:\s*false|preventScrollReset/.test(tail),
        backLike: /←|&larr;|\bBack\b/i.test(ctx.slice(ctx.indexOf(m[0]))),
      });
    }
  }
  for (const m of text.matchAll(/(?:window\.)?location\.href\s*=\s*([^;\n]+)/g)) add({ at: m.index, kind: 'location-assign', target: lit(m[1]), expr: lit(m[1]) ? null : m[1].trim().slice(0, 80) });

  // Lists of places: const primaryNav = [{ label, to }, ...], a function that builds or returns one, and a list put
  // together from others (spread, concat). Each name gets the items written in it, then the items of every list it
  // pulls in. What cannot be read (an item whose address is computed, a list passed in or imported) is kept in navMeta.
  const ownItems = {}; const meta = {};
  const itemsIn = (body, at) => [...body.matchAll(ITEM_RE)].map((x) => {
    const lab = x[0].match(/\b(label|title|name|text)\s*:\s*['"`]([^'"`]+)['"`]/);
    return { target: x[3], label: lab ? lab[2] : null, line: lineOf(text, at + x.index) };
  });
  const note = (name, body, at) => {
    const m = meta[name] || (meta[name] = { spreads: [], unread: [], line: lineOf(text, at) });
    for (const x of body.matchAll(/\.\.\.\s*([A-Za-z_$][\w$]*)\s*(?:\()?/g)) m.spreads.push(x[1]);
    for (const x of body.matchAll(/(?:\b([A-Za-z_$][\w$]*)\s*|\])\.concat\(([^)]*)\)/g)) m.spreads.push(...(x[1] ? [x[1]] : []), ...x[2].split(',').map((a) => a.trim()).filter((a) => /^[A-Za-z_$][\w$]*(?:\(\))?$/.test(a)).map((a) => a.replace('()', '')));
    for (const x of body.matchAll(/\b(?:href|to)\s*:\s*([^,}\n]+)/g)) {
      const v = x[1].trim();
      if (/^['"`]\//.test(v) || /^['"`](?:https?:|mailto:|tel:|#)/.test(v) || /^(?:string|number|boolean|null|undefined)\b/.test(v) || v === '') continue;
      m.unread.push({ expr: `${x[0].split(':')[0].trim()}: ${v}`.slice(0, 60), line: lineOf(text, at + x.index) });
    }
    m.spreads = [...new Set(m.spreads.filter((n) => n !== name))];
  };
  for (const m of text.matchAll(/(?:export\s+)?const\s+(\w+)\s*(?::[^=]+)?=\s*\[/g)) {
    const end = closer(text, m.index + m[0].length - 1);
    const body = text.slice(m.index, end);
    const items = itemsIn(body, m.index);
    if (items.length) ownItems[m[1]] = items;
    note(m[1], body, m.index);
  }
  // const joined = base.concat(extra)
  for (const m of text.matchAll(/(?:export\s+)?const\s+(\w+)\s*(?::[^=]+)?=\s*(?=[A-Za-z_$][\w$]*\s*\.concat\(|\[\s*\]\s*\.concat\()/g)) note(m[1], statementAt(text, m.index + m[0].length), m.index + m[0].length);
  // functions: function buildNav(role) { return [...] }, const getNav = () => [...], const getNav = (r) => { ... }
  for (const m of text.matchAll(/(?:export\s+(?:default\s+)?)?(?:async\s+)?function\s+([a-z_$][\w$]*)\s*(?:<[^>(]*>)?\s*\(|(?:export\s+)?const\s+([a-z_$][\w$]*)\s*(?::[^=\n]*(?:=>[^=\n]*)?)?=\s*(?:async\s*)?(?=\(|[A-Za-z_$][\w$]*\s*=>)/g)) {
    const name = m[1] || m[2];
    let i = m.index + m[0].length;
    let open = -1;
    if (m[1]) {
      i = closer(text, i - 1) + 1;
      for (let j = i; j < text.length && j < i + 400; j++) {
        if (text[j] !== '{') continue;
        const prev = text.slice(i, j).trimEnd().slice(-1);
        if (/[:<,|&(]/.test(prev)) { j = closer(text, j); continue; }
        open = j; break;
      }
    } else {
      if (text[i] === '(') i = closer(text, i) + 1; else i = Math.max(text.indexOf('=>', i), 0);
      const arrow = text.slice(i).match(/^\s*(?::[^={;]*)?=>\s*/);
      if (!arrow) continue;
      open = i + arrow[0].length;
    }
    if (open < 0) continue;
    const body = /[\[({]/.test(text[open]) ? text.slice(open, closer(text, open) + 1) : statementAt(text, open);
    const items = itemsIn(body, open);
    if (items.length) ownItems[name] = items;
    if (items.length || /\b(?:href|to)\s*:|\.\.\.\s*[A-Za-z_$]|\.concat\(/.test(body)) note(name, body, open);
  }
  const navArrays = {}; const navMeta = {};
  const expand = (name, seen) => {
    const out = { items: [...(ownItems[name] || [])], unread: [...(meta[name]?.unread || [])], pending: [] };
    seen.add(name);
    for (const sp of meta[name]?.spreads || []) {
      if (seen.has(sp)) continue;
      if (ownItems[sp] || meta[sp]) { const r = expand(sp, seen); for (const it of r.items) if (!out.items.some((d) => d.target === it.target && d.label === it.label)) out.items.push(it); out.unread.push(...r.unread); out.pending.push(...r.pending); }
      else out.pending.push(sp);
    }
    return out;
  };
  for (const name of new Set([...Object.keys(ownItems), ...Object.keys(meta)])) {
    const r = expand(name, new Set());
    // a list that pulls in others is only a menu when something in it is a place
    if (!r.items.length && !r.unread.length) continue;
    if (r.items.length) navArrays[name] = r.items;
    navMeta[name] = { unread: r.unread, pending: [...new Set(r.pending)], line: meta[name]?.line };
  }
  // URL helper functions (lower-case names that return a path): export const ticketUrl = (id) => `/tickets/${id}`
  const urlHelpers = {};
  const pathLits = (body) => [...body.matchAll(/`(\/[^`]*)`|'(\/[^']*)'|"(\/[^"]*)"/g)].map((x) => x[1] ?? x[2] ?? x[3]);
  for (const m of text.matchAll(/(?:export\s+)?(?:const\s+([a-z]\w*)\s*=\s*(?:\([^)]*\)|\w+)\s*(?::[^=]+)?=>\s*|function\s+([a-z]\w*)\s*\([^)]*\)[^{]*\{)/g)) {
    const name = m[1] || m[2];
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 800);
    let body; let lits;
    if (m[1]) { body = after.split(/;\s*\n|\n(?=\S)/)[0]; lits = /^\s*[`'"]/.test(body) || /^\s*\(?\s*[\w.]+\s*\?/.test(body) ? pathLits(body) : []; }
    else { const endIdx = after.search(/\n\}/); body = after.slice(0, endIdx > 0 ? endIdx : 800); lits = [...body.matchAll(/return\s+([^;\n]+)/g)].flatMap((r) => pathLits(r[1])); }
    if (lits.length) urlHelpers[name] = { templates: [...new Set(lits)], line: lineOf(text, m.index), unencoded: lits.some((t) => t.includes('?') || t.includes('=')) && /=\$\{|\$\{[^}]*join\(/.test(body) && !/encodeURIComponent|URLSearchParams|qs\.stringify|querystring|\.toString\(\)/.test(body) };
  }
  // An object of route builders, called as routes.about() or routes.team(id):
  //   export const routes = { about: () => "/about", team: (id) => `/team/${id}` }
  // Each member is read like a helper. One that calls another function (settings: (c) => settingsHref(c)) stays unread.
  const urlObjects = {};
  for (const m of text.matchAll(/(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*\{/g)) {
    let depth = 0; let i = m.index + m[0].length - 1;
    for (; i < text.length; i++) { const c = text[i]; if (c === '{') depth++; else if (c === '}') { depth--; if (!depth) break; } }
    const start = m.index + m[0].length;
    const body = text.slice(start, i);
    const members = [...body.matchAll(/(?:^|[,\n])\s*([A-Za-z_$][\w$]*)\s*:\s*(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*(?::\s*[\w<>[\]| ]+)?=>/g)];
    if (members.length < 2) continue;
    const found = {};
    members.forEach((mm, k) => {
      const from = mm.index + mm[0].length;
      const expr = body.slice(from, k + 1 < members.length ? members[k + 1].index : body.length);
      const lits = /^\s*[`'"]/.test(expr) || /^\s*\(?\s*[\w.]+\s*\?/.test(expr) ? pathLits(expr) : [];
      // a plain path before one with a query: routes.login() is /login, whatever it adds when given somewhere to return to
      if (lits.length) found[mm[1]] = { templates: [...new Set(lits)].sort((a, b) => a.includes('?') - b.includes('?')), line: lineOf(text, start + mm.index + mm[0].indexOf(mm[1])) };
    });
    if (Object.keys(found).length) urlObjects[m[1]] = found;
  }
  // A list of places that is not exported but is read through an exported function (sectionFor(pathname) returning
  // one entry of SECTIONS) is that function's list as far as the component rendering it is concerned.
  for (const [arr, items] of Object.entries(navArrays)) {
    if (new RegExp(`export\\s+const\\s+${arr}\\b`).test(text)) continue;
    for (const m of text.matchAll(/export\s+(?:const|function)\s+([a-z]\w*)\b([^\n]*(?:\n(?!\S)[^\n]*)*)/g)) if (!navArrays[m[1]] && new RegExp(`\\b${arr}\\b`).test(m[2])) { navArrays[m[1]] = items; if (navMeta[arr]) navMeta[m[1]] = navMeta[arr]; }
  }

  // ---- state / ownership signals ----
  const useStates = [...text.matchAll(/const\s*\[\s*(\w+)\s*,\s*set\w*\s*\]\s*=\s*(?:React\.)?useState\b/g)].map((m) => ({ name: m[1], line: lineOf(text, m.index) }));
  const queryKeysRead = [...text.matchAll(/(?:searchParams|params|query|search)\??\.get\(\s*['"`]([\w-]+)['"`]/g)].map((m) => m[1]);
  const destructuredQuery = [...text.matchAll(/const\s*\{([^}]+)\}\s*=\s*(?:await\s+)?searchParams/g)].flatMap((m) => m[1].split(',').map((s) => s.trim().split(/[:\s=]/)[0]).filter(Boolean));
  const has = (re) => re.test(text);
  const activeStrategy = has(/\bNavLink\b|useSelectedLayoutSegments?\b|useMatch\(|useMatchRoute|activeProps|activeClassName/) ? 'library'
    : has(/pathname\s*\.startsWith\(|\.startsWith\(\s*pathname|pathname\.includes\(|matchPath\(/) ? 'prefix'
      : has(/pathname\s*===|===\s*pathname|pathname\s*==\s|location\.pathname\s*===/) ? 'exact' : null;

  return {
    refs,
    navArrays,
    navMeta,
    urlHelpers,
    urlObjects,
    client: /^\s*['"]use client['"]/.test(text),
    useStates,
    queryKeysRead: [...new Set([...queryKeysRead, ...destructuredQuery])],
    readsSearchParams: has(/useSearchParams|searchParams|useLocation\(\)\.search|location\.search|useQueryState|useSearch\(/),
    readsParams: has(/useParams|params\b/),
    usesPathname: has(/usePathname|useLocation|location\.pathname/),
    context: has(/createContext\(/),
    provider: has(/\.Provider\b|Provider\s*value=|<\w+Provider\b/),
    store: has(/\bcreate\(\s*\(?\s*set\b|configureStore|atom\(|createSlice|proxy\(/),
    storage: [...text.matchAll(/(local|session)Storage\.(?:get|set)Item\(\s*['"`]([^'"`]+)/g)].map((m) => `${m[1]}:${m[2]}`),
    scrollHandling: has(/scrollTo\(|scrollIntoView|scrollRestoration|<ScrollRestoration|preventScrollReset|scroll\s*:\s*false/),
    focusHandling: has(/\.focus\(|autoFocus|tabIndex=\{?-1/),
    overlay: has(/role\s*=\s*['"]dialog['"]|<dialog\b|aria-modal|<(Dialog|Modal|Drawer|Sheet|Popover|SlideOver)\b/),
    tabs: has(/role\s*=\s*['"]tab['"]|<Tabs?\b|TabList|TabsTrigger/),
    activeStrategy,
    ariaCurrent: has(/aria-current/),
    derivedCrumbs: has(/split\(\s*['"]\/['"]\s*\)/) && has(/join\(\s*['"]\/['"]\s*\)/) && has(/href|to=/),
    popstate: has(/popstate|beforeunload|useBlocker|onbeforeunload/),
    mobileNavHint: has(/md:hidden|sm:hidden|lg:hidden|hamburger|MobileNav|mobile-?menu|aria-label=["'][^"']*menu/i),
    hiddenBelowBreakpoint: [...text.matchAll(/<(nav|aside|header)\b[^>]*className\s*=\s*["'{`][^"'`]*\bhidden\s+(sm|md|lg|xl):(flex|block|grid)/g)].map((m) => ({ tag: m[1], bp: m[2], line: lineOf(text, m.index) })),
    tokens: contentTokens(text),
    dataSig: dataSignature(text),
    nestedComponents: nestedComponents(text),
    overlayStates: useStates.filter((u) => new RegExp(`\\{\\s*${u.name}\\s*&&\\s*(?:\\(\\s*)?<\\w*(Dialog|Modal|Drawer|Sheet|Overlay|Popover|SlideOver|Lightbox|Composer)\\b|\\b(open|isOpen|show|visible)\\s*=\\s*\\{\\s*${u.name}\\s*\\}`).test(text)),
    storeEntityFields: /\bcreate\s*(<[^>]*>)?\s*\(|createSlice|createStore|atom\(/.test(text) ? [...text.matchAll(/^\s*(\w*(?:draft|reply|note|comment|message|body|selected\w*|current\w*)\w*)\s*:\s*(?:['"`]|null|''|\[\]|\{\}|0\b)/gim)].map((m) => ({ name: m[1], line: lineOf(text, m.index) })) : [],
    unencodedQuery: Object.entries(urlHelpers).filter(([, h]) => h.unencoded).map(([n]) => n),
    scrollRestoration: /<ScrollRestoration|scrollRestoration|scrollTo\(\s*0|useScrollToTop|preventScrollReset/.test(text),
    fields: formFields(text),
    ...headings(text),
  };
}

// Form controls written in this file. Native elements are certain; capitalised tags are counted only when the
// name is a conventional form control, and are marked so a caller can tell the two apart.
const FIELD_COMPONENT = /^(?:[A-Z]\w*\.)?(Input|TextInput|TextField|TextArea|Textarea|NumberInput|PasswordInput|EmailInput|SearchInput|Select|NativeSelect|Combobox|Autocomplete|Checkbox|Radio|RadioGroup|Switch|Toggle|Slider|DatePicker|DateInput|TimePicker|FileInput|FileUpload)$/;
const NOT_A_FIELD = new Set(['hidden', 'submit', 'button', 'reset', 'image']);
function formFields(text) {
  const out = [];
  const body = text.replace(/\/\*[\s\S]*?\*\/|\{\/\*[\s\S]*?\*\/\}|<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
  // Find each control where it opens, so one nested inside another element's attribute (a form passed as a prop) is still seen.
  const ATTRS = /((?:[^<>{}"'`]|"[^"]*"|'[^']*'|\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\})*)\/?>/y;
  for (const m of body.matchAll(/<([A-Za-z][\w.]*)(?=[\s/>])/g)) {
    const tag = m[1];
    if (!(tag === 'input' || tag === 'select' || tag === 'textarea' || FIELD_COMPONENT.test(tag))) continue;
    ATTRS.lastIndex = m.index + m[0].length;
    const attrs = ATTRS.exec(body)?.[1] ?? '';
    const native = tag === 'input' || tag === 'select' || tag === 'textarea';
    if (!native && !FIELD_COMPONENT.test(tag)) continue;
    const attr = (n) => { const a = attrs.match(new RegExp(`\\b${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|\\{\\s*['"\`]([^'"\`]*)['"\`]\\s*\\})`)); return a ? a[1] ?? a[2] ?? a[3] : null; };
    const type = attr('type');
    if (type && NOT_A_FIELD.has(type.toLowerCase())) continue;
    out.push({ tag, native, type: type || undefined, name: attr('name') || attr('id') || attr('aria-label') || undefined, line: lineOf(text, m.index) });
  }
  return out;
}

// The page's own name for itself, when it is written as plain text: the first <h1>, and a metadata or <title> title.
function headings(text) {
  const h1s = [...text.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)];
  const plain = h1s.map((m) => ({ m, t: m[1].replace(/\{\s*['"\`]([^'"\`]*)['"\`]\s*\}/g, '$1') })).find((x) => !/[<{]/.test(x.t) && x.t.trim());
  const meta = text.match(/\bmetadata\b[^=;]*=\s*\{[\s\S]{0,600}?\btitle\s*:\s*(['"\`])([^'"\`$]+)\1/) || text.match(/<title>([^<{]+)<\/title>/i);
  return {
    heading: plain ? { text: plain.t.replace(/\s+/g, ' ').trim(), line: lineOf(text, plain.m.index) } : null,
    headingUnreadable: !plain && h1s.length > 0,
    title: meta ? (meta[2] ?? meta[1]).replace(/\s+/g, ' ').trim() : null,
  };
}

// CSS: selectors hidden inside max-width media queries
export function scanCss(file) {
  const text = read(file);
  const out = [];
  for (const m of text.matchAll(/@media[^{]*max-width\s*:\s*(\d+)px[^{]*\{([\s\S]*?\})\s*\}/g)) {
    for (const r of m[2].matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      if (/display\s*:\s*none/.test(r[2])) out.push({ selector: r[1].trim(), maxWidth: Number(m[1]), line: lineOf(text, m.index) });
    }
  }
  return out;
}

const STOP = new Set('export default function return const async await import from props children classname onclick usestate useeffect params searchparams button label input type value true false null undefined length style'.split(' '));
function contentTokens(text) {
  const body = text.replace(/^import[^\n]*$/gm, '').replace(/\/\/.*$/gm, '');
  const words = (body.match(/>[^<>{}]{2,}</g) || []).join(' ') + ' ' + (body.match(/\b[a-z][a-zA-Z]{3,}\b/g) || []).join(' ');
  return [...new Set(words.toLowerCase().split(/[^a-z0-9$]+/).filter((w) => w.length > 3 && !STOP.has(w)))];
}

// What data a page reads and which fields it renders: imported lowercase symbols + member accesses.
const GENERIC = new Set('map filter slice length find findIndex includes push replace get set then catch preventDefault target value cookie startsWith endsWith join split toUpperCase toLowerCase trim forEach reduce some every keys values entries current toString toFixed indexOf concat sort'.split(' '));
// Components declared inside another component's body remount on every parent render.
function nestedComponents(text) {
  const out = [];
  const lines = text.split('\n');
  let inComp = null;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const top = l.match(/^(?:export\s+(?:default\s+)?)?(?:function\s+([A-Z]\w*)\s*\(|const\s+([A-Z]\w*)\s*=\s*(?:\([^)]*\)|\w+)\s*=>)/);
    if (top) { inComp = top[1] || top[2]; continue; }
    if (/^\S/.test(l) && !/^[}\])]/.test(l)) inComp = null;
    const nested = inComp && l.match(/^\s+(?:function\s+([A-Z]\w*)\s*\(|const\s+([A-Z]\w*)\s*=\s*(?:\([^)]*\)|\w+)\s*=>)/);
    if (nested) { const name = nested[1] || nested[2]; if (new RegExp(`<${name}[\\s/>]`).test(text)) out.push({ name, parent: inComp, line: i + 1 }); }
  }
  return out;
}

function dataSignature(text) {
  const imported = [...text.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"](?:\.|@\/|~\/)[^'"]*['"]/g)].flatMap((m) => m[1].split(',').map((x) => x.trim().split(/\s+as\s+/).pop())).filter((x) => /^[a-z]/.test(x) && !/^use[A-Z]/.test(x));
  const members = [...text.matchAll(/\b[a-zA-Z_$][\w$]*\.([a-zA-Z_$][\w$]*)/g)].map((m) => m[1]).filter((x) => !GENERIC.has(x));
  const comps = [...text.matchAll(/import\s+(?:([A-Z]\w*)|\{([^}]+)\})\s+from\s*['"](?:\.|@\/|~\/)[^'"]*['"]/g)].flatMap((m) => (m[1] ? [m[1]] : m[2].split(',').map((x) => x.trim().split(/\s+as\s+/).pop()))).filter((x) => /^[A-Z]/.test(x) && new RegExp(`<${x}[\\s/>]`).test(text));
  return [...new Set([...imported.map((x) => 'data:' + x), ...comps.map((x) => 'comp:' + x), ...members])];
}
