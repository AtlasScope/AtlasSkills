// Measurements over the static model: how far each page is from the entry point, what a task path costs,
// what things are called, and what changed between two maps. Pure functions over model.json; nothing here reads
// the project or the network. Every result carries what the scan could not see, so a caller never has to guess.
import { matchRoute, matchRedirect, normalizeTarget } from './routes.mjs';

export class InputError extends Error {}

const OUTSIDE = /\/(404|500|_error|not-found)$|(^|\/)(sign-?in|log-?in|signup|sign-?up|auth|register|logout|callback)(\/|$)/i;
const at = (e) => `${e.file}${e.line ? ':' + e.line : ''}`;

export function checkModel(model, name = 'model') {
  if (!model || typeof model !== 'object' || !Array.isArray(model.routes) || !Array.isArray(model.edges)) throw new InputError(`${name} is not a map written by "ea map" (no routes or edges)`);
  if (!model.scopes || typeof model.scopes !== 'object') throw new InputError(`${name} was written by an older version of the toolkit and does not say which pages show each shared link. Run "ea map" again`);
  return model;
}

// ---------- the link graph ----------
// A link in a page's own files is on that page. A link in a layout's files (persistent navigation) or in a
// component several pages import is on every page that renders the file, as far as imports show.
export function graphOf(model) {
  checkModel(model);
  const pages = [...new Set(model.routes.filter((r) => r.kind === 'page').map((r) => r.path))];
  const isPage = new Set(pages);
  const out = new Map(pages.map((p) => [p, []]));
  const unread = new Map(pages.map((p) => [p, []]));
  const unplaced = [];
  for (const e of model.edges) {
    const via = e.from.startsWith('chrome:') ? 'nav' : e.from.startsWith('shared:') ? 'shared' : 'own';
    const on = isPage.has(e.from) ? [e.from] : Array.isArray(model.scopes[e.from]) ? model.scopes[e.from].filter((p) => isPage.has(p)) : null;
    if (e.status === 'dynamic') {
      const item = { file: e.file, line: e.line, expr: String(e.expr ?? e.target ?? '').slice(0, 80), via };
      if (on) for (const p of on) unread.get(p).push(item); else unplaced.push({ ...item, dynamic: true });
      continue;
    }
    if (!e.targetRoute || !isPage.has(e.targetRoute)) continue;
    if (!on) { unplaced.push({ file: e.file, line: e.line, to: e.targetRoute }); continue; }
    for (const p of on) if (p !== e.targetRoute) out.get(p).push({ to: e.targetRoute, via, file: e.file, line: e.line, label: e.label || null, kind: e.kind });
  }
  return { pages, out, unread, unplaced };
}

function resolvePage(model, url, what) {
  const n = normalizeTarget(String(url));
  if (!n) throw new InputError(`${what} "${url}" is not a path in this product (paths start with /)`);
  const red = matchRedirect(n.path, model.redirects || [], { catchAll: false });
  const hit = matchRoute(n.path, model.routes) || (red && matchRoute(normalizeTarget(red.to)?.path || '', model.routes));
  if (!hit) throw new InputError(`${what} "${url}" matches no page in the map. Pages: ${model.routes.filter((r) => r.kind === 'page').map((r) => r.path).slice(0, 40).join('  ')}`);
  return hit.path;
}

// ---------- reach ----------
export function reach(model, { entries = ['/'], crawl = null } = {}) {
  const g = graphOf(model);
  const roots = [...new Set(entries.map((e) => resolvePage(model, e, 'Entry point')))];
  const depth = new Map(); const parent = new Map();
  const queue = [];
  for (const r of roots) { depth.set(r, 0); queue.push(r); }
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    // prefer the page's own link when several lead to the same place, so the reported route is the specific one
    const links = [...g.out.get(p)].sort((a, b) => rank(a.via) - rank(b.via));
    for (const l of links) if (!depth.has(l.to)) { depth.set(l.to, depth.get(p) + 1); parent.set(l.to, { from: p, ...l }); queue.push(l.to); }
  }
  // A sign-in guard sends people to its target from anywhere, so the target is one step from the entry point.
  const guarded = [];
  for (const gd of model.guards || []) {
    const m = matchRoute(normalizeTarget(gd.to)?.path || '', model.routes);
    if (m && !depth.has(m.path)) { depth.set(m.path, 1); parent.set(m.path, { from: roots[0], via: 'guard', file: gd.file, line: gd.line, label: null }); guarded.push(m.path); queue.push(m.path); }
  }
  for (let i = queue.indexOf(guarded[0]); guarded.length && i < queue.length; i++) {
    const p = queue[i];
    for (const l of g.out.get(p)) if (!depth.has(l.to)) { depth.set(l.to, depth.get(p) + 1); parent.set(l.to, { from: p, ...l }); queue.push(l.to); }
  }

  const routeTo = (p) => { const steps = []; for (let c = p; parent.has(c); c = parent.get(c).from) steps.unshift(parent.get(c)); return steps; };
  // A depth is a ceiling, not a count, when a page on the way there has links the scan could not read (one of them
  // may lead straight to this page), or when the app builds so many links in code that most of the map is a guess.
  const unreadOn = (p) => routeTo(p).map((s) => s.from).filter((from) => g.unread.get(from)?.length);
  const reached = g.pages.filter((p) => depth.has(p)).map((p) => {
    const via = parent.get(p);
    return { path: p, depth: depth.get(p), from: via?.from ?? null, via: via ? { kind: via.via, at: at(via), label: via.label } : null };
  }).sort((a, b) => a.depth - b.depth || a.path.localeCompare(b.path));

  const crawled = crawl ? crawlPages(model, crawl) : null;
  const allUnread = [...new Map([...g.unread.values()].flat().concat(g.unplaced.filter((u) => u.dynamic)).map((u) => [at(u), u])).values()];
  const notReached = g.pages.filter((p) => !depth.has(p)).sort();
  const hint = (p) => {
    const flat = (x) => x.toLowerCase().replace(/[^a-z0-9]/g, '');
    const seg = p.split('/').filter((s) => s && !/^[:*]/.test(s)).pop();
    const leads = seg && flat(seg).length > 2 ? allUnread.filter((u) => flat(u.expr).includes(flat(seg))).map((u) => `${at(u)} ${u.expr}`) : [];
    const placed = g.unplaced.filter((u) => u.to === p).map((u) => `${at(u)} (in a file no page imports)`);
    return [...leads, ...placed].slice(0, 4);
  };
  const describe = (p) => ({ path: p, file: model.routes.find((r) => r.path === p && r.kind === 'page')?.file, mayBeReachedBy: hint(p), ...(crawled ? { visitedInCrawl: crawled.has(p) } : {}) });
  const unreachable = notReached.filter((p) => !OUTSIDE.test(p)).map(describe);
  const outside = notReached.filter((p) => OUTSIDE.test(p)).map(describe);

  const deadEnds = []; const oneWay = [];
  for (const p of g.pages) {
    if (!depth.has(p)) continue;
    const onward = new Set(g.out.get(p).map((l) => l.to));
    if (!onward.size) deadEnds.push({ path: p, depth: depth.get(p), unreadLinks: g.unread.get(p).length, fields: fieldsOf(model, p).length, certain: g.unread.get(p).length === 0 });
  }
  const inbound = new Map(g.pages.map((p) => [p, []]));
  for (const [p, links] of g.out) for (const l of links) inbound.get(l.to).push({ from: p, ...l });
  for (const p of g.pages) {
    if (!depth.has(p) || roots.includes(p)) continue;
    const ins = inbound.get(p).filter((l) => depth.has(l.from));
    if (ins.some((l) => l.via === 'nav')) continue;
    const sources = [...new Set(ins.map((l) => l.from))];
    if (sources.length === 1) { const l = ins.sort((a, b) => rank(a.via) - rank(b.via))[0]; oneWay.push({ path: p, onlyFrom: l.from, at: at(l), label: l.label, links: ins.length, mayAlsoBeReachedBy: hint(p) }); }
  }
  // Links built in code outnumber the pages, or half the pages are not reached: what is reached is a floor.
  const builtInCode = allUnread.length > g.pages.length || (g.pages.length >= 4 && notReached.length * 2 >= g.pages.length);
  for (const r of reached) {
    const on = r.depth ? [...new Set(unreadOn(r.path))] : [];
    if (r.depth && (on.length || builtInCode)) { r.atMost = true; if (on.length) r.unreadOn = on; }
  }
  const depths = reached.map((r) => r.depth);
  return {
    entries: roots,
    counts: { pages: g.pages.length, reached: reached.length, unreachable: unreachable.length, outside: outside.length, deadEnds: deadEnds.length, oneWay: oneWay.length, deepest: depths.length ? Math.max(...depths) : 0, depthsAreCeilings: reached.some((r) => r.atMost), meanDepth: depths.length ? +(depths.reduce((a, b) => a + b, 0) / depths.length).toFixed(2) : 0 },
    reached, unreachable, outside, deadEnds, oneWay,
    couldNotSee: {
      unreadLinks: allUnread.map((u) => ({ at: at(u), expr: u.expr })),
      linksInFilesNoPageImports: g.unplaced.filter((u) => !u.dynamic).map((u) => ({ at: at(u), to: u.to })),
      paramPages: g.pages.filter((p) => /[:*]/.test(p)).length,
      crawl: crawl ? { pagesVisited: crawled.size, routesVisitedThatTheMapLacks: crawled.unmatched } : null,
    },
    routeTo: Object.fromEntries(g.pages.filter((p) => depth.has(p)).map((p) => [p, routeTo(p).map((s) => ({ from: s.from, to: s.to ?? p, via: s.via, at: at(s), label: s.label }))])),
  };
}
const rank = (via) => ({ own: 0, shared: 1, nav: 2 })[via] ?? 3;
const fieldsOf = (model, p) => model.routes.find((r) => r.path === p && r.kind === 'page')?.fields || [];

function crawlPages(model, crawl) {
  if (!crawl || !Array.isArray(crawl.pages)) throw new InputError('--crawl expects the crawl.json written by "ea crawl"');
  const seen = new Set(); const unmatched = [];
  for (const p of crawl.pages) {
    if (!p || p.error || typeof p.final !== 'string' || (typeof p.status === 'number' && p.status >= 400)) continue;
    const m = matchRoute(normalizeTarget(p.final)?.path || '', model.routes);
    if (m) seen.add(m.path); else unmatched.push(p.final.slice(0, 120));
  }
  seen.unmatched = [...new Set(unmatched)].slice(0, 20);
  return seen;
}

export function reachText(r) {
  const L = [];
  const c = r.counts; const blind = r.couldNotSee.unreadLinks.length;
  const ceil = r.reached.some((p) => p.atMost);
  L.push(`Reach from ${r.entries.join(', ')}: ${c.reached} of ${c.pages} pages reached by links in the source, deepest ${ceil ? 'at most ' : ''}${c.deepest} click(s), mean ${ceil ? 'at most ' : ''}${c.meanDepth}.`);
  L.push(`${c.unreachable} not reached, ${c.deadEnds} dead end(s), ${c.oneWay} page(s) with a single way in.${blind ? ` ${blind} link(s) could not be read, so "not reached" is unconfirmed.` : ''}`);
  L.push('', 'Depth (clicks from the entry point; the link that first reaches each page)');
  if (ceil) L.push('  "at most N": a page on the way to it has links the scan could not read, or the app builds most of its links in code, so a shorter route may exist.');
  for (const p of r.reached) L.push(`  ${p.atMost ? 'at most ' + p.depth : String(p.depth).padStart(2)}  ${p.path}${p.via ? `   from ${p.from} ${p.via.label ? `"${p.via.label}" ` : ''}${p.via.at}${p.via.kind === 'own' ? '' : ` (${p.via.kind === 'nav' ? 'persistent navigation' : p.via.kind === 'guard' ? 'sign-in guard' : 'shared component'})`}` : '   entry point'}`);
  L.push('', blind ? 'Not reached by any link the scan could read' : 'Unreachable: no link, redirect or guard leads here');
  for (const u of r.unreachable) L.push(`  ${u.path}   ${u.file || ''}${'visitedInCrawl' in u ? (u.visitedInCrawl ? '   visited in the crawl, so a link exists at runtime' : '   not visited in the crawl either') : ''}${u.mayBeReachedBy.length ? `\n      may be reached by: ${u.mayBeReachedBy.join('; ')}` : ''}`);
  if (!r.unreachable.length) L.push('  none');
  if (r.outside.length) L.push('', 'Not linked, and expected to be entered from outside (sign-in, error pages)', ...r.outside.map((u) => `  ${u.path}`));
  L.push('', 'Dead ends: reached pages that link to no other page');
  for (const d of r.deadEnds) L.push(`  ${d.path}   depth ${d.depth}${d.fields ? `, ${d.fields} field(s): a form may move on in code` : ''}${d.certain ? '' : `, ${d.unreadLinks} unread link(s): unconfirmed`}`);
  if (!r.deadEnds.length) L.push('  none');
  L.push('', 'Single way in: one page links here and no persistent navigation does');
  if (blind && r.oneWay.length) L.push(`  Unconfirmed while ${blind} link(s) are unread: a menu or search built from data may also lead to these.`);
  for (const o of r.oneWay) L.push(`  ${o.path}   only from ${o.onlyFrom} ${o.label ? `"${o.label}" ` : ''}${o.at}${o.mayAlsoBeReachedBy.length ? `\n      may also be reached by: ${o.mayAlsoBeReachedBy.join('; ')}` : ''}`);
  if (!r.oneWay.length) L.push('  none');
  L.push('', 'Could not see');
  const cs = r.couldNotSee;
  L.push(`  ${cs.unreadLinks.length} link(s) whose destination is built while the app runs${cs.unreadLinks.length ? ':' : ''}`);
  for (const u of cs.unreadLinks.slice(0, 25)) L.push(`    ${u.at}  ${u.expr}`);
  if (cs.unreadLinks.length > 25) L.push(`    and ${cs.unreadLinks.length - 25} more (all of them are in --json)`);
  if (cs.linksInFilesNoPageImports.length) L.push(`  ${cs.linksInFilesNoPageImports.length} link(s) in files no page or layout imports, so not placed on any page: ${[...new Set(cs.linksInFilesNoPageImports.map((u) => u.at.split(':')[0]))].slice(0, 8).join(', ')}`);
  if (cs.paramPages) L.push(`  ${cs.paramPages} page(s) take a value in the URL. Each is counted once, as a shape; whether every record is linked is not known.`);
  L.push('  A link in a shared component is counted on every page that imports it, directly or through other files, even if that page never renders it.');
  L.push('  Links shown only to some people or in some states, and destinations reached by submitting a form, are not told apart from ordinary links or are not seen.');
  if (cs.crawl) L.push(`  The crawl visited ${cs.crawl.pagesVisited} page shape(s). It stops at its page limit and sees only what its sign-in state shows.${cs.crawl.routesVisitedThatTheMapLacks.length ? ` It also visited paths the map has no page for: ${cs.crawl.routesVisitedThatTheMapLacks.slice(0, 6).join(', ')}` : ''}`);
  return L.join('\n');
}

// ---------- task path ----------
export function task(model, { path: steps, from, to } = {}) {
  const g = graphOf(model);
  let pages;
  if (steps?.length) {
    if (steps.length < 2) throw new InputError('--path needs at least two pages, separated by commas');
    pages = steps.map((s) => resolvePage(model, s, 'Path step'));
  } else if (to) {
    const start = resolvePage(model, from || '/', '--from'); const end = resolvePage(model, to, '--to');
    const r = reach(model, { entries: [start] });
    if (!r.routeTo[end]) throw new InputError(`No chain of links the scan could read leads from ${start} to ${end}. Name the pages yourself with --path to measure it anyway`);
    pages = [start, ...r.routeTo[end].map((s) => s.to)];
  } else throw new InputError('Name the task: --path "/a,/b,/c", or --to /c (shortest route from --from, default /)');

  const screens = pages.map((p, i) => {
    const links = g.out.get(p);
    const dests = (kinds) => new Set(links.filter((l) => kinds.includes(l.via)).map((l) => l.to));
    const all = new Set(links.map((l) => l.to)); const nav = dests(['nav']); const own = new Set([...all].filter((d) => !nav.has(d)));
    const fields = fieldsOf(model, p);
    const next = pages[i + 1];
    let link = null;
    if (next) {
      const cands = links.filter((l) => l.to === next).sort((a, b) => rank(a.via) - rank(b.via));
      link = next === p ? { samePage: true } : cands.length ? { at: at(cands[0]), label: cands[0].label, via: cands[0].via, alternatives: new Set(cands.map(at)).size - 1 } : null;
    }
    return {
      page: p, next: next || null, link,
      choices: next ? { total: all.size, inPage: own.size, inNavigation: nav.size, unread: g.unread.get(p).length } : null,
      fields: { count: fields.length, items: fields.map((f) => ({ tag: f.tag, type: f.type, name: f.name, at: `${f.file}:${f.line}`, certain: !!f.native })) },
    };
  });
  const moves = screens.filter((s) => s.next);
  return {
    path: pages,
    totals: {
      steps: moves.length,
      choices: moves.reduce((n, s) => n + s.choices.total, 0),
      fields: screens.reduce((n, s) => n + s.fields.count, 0),
      stepsWithNoLinkInSource: moves.filter((s) => !s.link).length,
    },
    screens,
    couldNotSee: {
      unreadLinksOnPath: moves.reduce((n, s) => n + s.choices.unread, 0),
      fieldsFromComponentNames: screens.reduce((n, s) => n + s.fields.items.filter((f) => !f.certain).length, 0),
    },
  };
}

export function taskText(t, before = null) {
  const L = [];
  const one = (x, title) => {
    L.push(`${title}: ${x.path.join(' → ')}`);
    L.push(`  ${x.totals.steps} step(s), ${x.totals.choices} choice(s) passed, ${x.totals.fields} field(s)${x.totals.stepsWithNoLinkInSource ? `, ${x.totals.stepsWithNoLinkInSource} step(s) with no link in the source` : ''}`);
    for (const [i, s] of x.screens.entries()) {
      const f = s.fields.count ? `, ${s.fields.count} field(s)${s.fields.items.length ? ' (' + s.fields.items.slice(0, 6).map((y) => y.name || y.type || y.tag).join(', ') + (s.fields.count > 6 ? ', …' : '') + ')' : ''}` : '';
      if (!s.next) { L.push(`  end  ${s.page}${f}`); continue; }
      const link = s.link?.samePage ? 'stays on this page' : s.link ? `${s.link.label ? `"${s.link.label}" ` : ''}${s.link.at}${s.link.via === 'nav' ? ' (persistent navigation)' : s.link.via === 'shared' ? ' (shared component)' : ''}${s.link.alternatives ? `, ${s.link.alternatives} other link(s) also lead there` : ''}` : 'NO LINK IN SOURCE: reached by code the scan cannot follow, or not connected';
      L.push(`  ${String(i + 1).padStart(3)}  ${s.page} → ${s.next}   ${link}`);
      L.push(`       ${s.choices.total} destination(s) offered here (${s.choices.inPage} in the page, ${s.choices.inNavigation} in persistent navigation)${s.choices.unread ? `, plus ${s.choices.unread} unread link(s)` : ''}${f}`);
    }
  };
  if (before) { one(before, 'Before'); L.push(''); one(t, 'After'); const d = (k) => { const v = t.totals[k] - before.totals[k]; return (v > 0 ? '+' : '') + v; }; L.push('', `Change: ${d('steps')} step(s), ${d('choices')} choice(s), ${d('fields')} field(s)`); } else one(t, 'Task');
  L.push('', 'How to read it');
  L.push('  A step is one move to the next page. Choices are the different destinations the page being left offers, so they measure how much there is to rule out, not how hard the choice is.');
  L.push('  A field is a form control written in the page\'s own files. One written inside a loop or a condition counts once. Fields in persistent navigation (a header search box) are left out.');
  const cs = [t, before].filter(Boolean).reduce((a, x) => ({ u: a.u + x.couldNotSee.unreadLinksOnPath, f: a.f + x.couldNotSee.fieldsFromComponentNames }), { u: 0, f: 0 });
  if (cs.f) L.push(`  ${cs.f} field(s) are counted from a component's name (such as <Select>) without reading what it renders.`);
  if (cs.u) L.push(`  ${cs.u} link(s) on these pages are built while the app runs and are not in the choice counts.`);
  L.push('  Menus, dialogs, steps inside one page and anything decided by data are not seen. Walk the path in a browser to confirm the count.');
  return L.join('\n');
}

// ---------- names ----------
const norm = (s) => String(s).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[\s ]+/g, ' ').replace(/^[\s←→‹›«»<>↗·|:-]+|[\s←→‹›«»<>↗·|:.…-]+$/g, '').trim().toLowerCase();
export function names(model) {
  checkModel(model);
  const pages = model.routes.filter((r) => r.kind === 'page');
  const byDest = new Map(); // route -> Map(norm -> { text, where: nav|link|heading, uses: [] })
  const byName = new Map(); // norm -> Map(route -> uses[])
  let unlabelled = 0;
  const put = (dest, text, where, loc) => {
    const n = norm(text); if (!/[\p{L}\p{N}]/u.test(n)) return;
    if (!byDest.has(dest)) byDest.set(dest, new Map());
    const d = byDest.get(dest); if (!d.has(n)) d.set(n, { text: String(text).replace(/\s+/g, ' ').trim(), where: new Set(), uses: [] });
    const v = d.get(n);
    // show the wording and the place of the navigation use first: that is the product's own name for the page
    if (where === 'nav' && !v.where.has('nav')) { v.text = String(text).replace(/\s+/g, ' ').trim(); v.uses.unshift(loc); } else v.uses.push(loc);
    v.where.add(where);
    if (where !== 'heading') { if (!byName.has(n)) byName.set(n, new Map()); const m = byName.get(n); m.set(dest, (m.get(dest) || []).concat(loc)); }
  };
  const seen = new Set();
  for (const e of model.edges) {
    if (!e.targetRoute || e.status === 'dynamic') continue;
    const key = `${at(e)}|${e.targetRoute}|${e.label}`; if (seen.has(key)) continue; seen.add(key);
    if (!e.label) { unlabelled++; continue; }
    put(e.targetRoute, e.label, e.from.startsWith('chrome:') || e.kind === 'nav-item' ? 'nav' : 'link', at(e));
  }
  for (const r of pages) if (r.heading) put(r.path, r.heading.text, 'heading', `${r.heading.file}:${r.heading.line}`);

  const list = (m, keep) => [...m.entries()].filter(([, v]) => keep(v)).map(([, v]) => ({ name: v.text, in: [...v.where].sort(), at: [...new Set(v.uses)].slice(0, 4) }));
  const severalNames = []; const linkTextVaries = [];
  for (const [dest, m] of byDest) {
    // Navigation labels are names, so any difference between two of them counts. A heading is often a sentence,
    // so it counts only when it shares no word with any navigation label for the page.
    const nav = list(m, (v) => v.where.has('nav'));
    const words = (t) => new Set(norm(t).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2).map((w) => w.replace(/(ies|es|s)$/, '')));
    const head = list(m, (v) => v.where.has('heading') && !v.where.has('nav')).filter((h) => nav.length && !nav.some((x) => [...words(x.name)].some((w) => words(h.name).has(w))));
    const strong = [...nav, ...head];
    if (strong.length > 1) severalNames.push({ page: dest, names: strong, why: nav.length > 1 ? 'navigation labels differ' : 'the heading shares no word with the navigation label' });
    else if (m.size > 1 && [...m.values()].filter((v) => !v.where.has('heading') || v.where.size > 1).length > 1) linkTextVaries.push({ page: dest, names: list(m, (v) => !v.where.has('heading') || v.where.size > 1) });
  }
  const sharedNames = [];
  for (const [n, m] of byName) if (m.size > 1) sharedNames.push({ name: byDest.get([...m.keys()][0]).get(n).text, places: [...m.entries()].map(([dest, uses]) => ({ page: dest, at: [...new Set(uses)].slice(0, 3) })) });
  const bySize = (a, b) => (b.names || b.places).length - (a.names || a.places).length || (a.page || a.name).localeCompare(b.page || b.name);
  return {
    counts: { pagesNamed: byDest.size, severalNames: severalNames.length, sharedNames: sharedNames.length, linkTextVaries: linkTextVaries.length },
    severalNames: severalNames.sort(bySize), sharedNames: sharedNames.sort(bySize), linkTextVaries: linkTextVaries.sort(bySize),
    navNames: Object.fromEntries([...byDest.entries()].map(([d, m]) => [d, list(m, (v) => v.where.has('nav')).map((x) => x.name).sort()]).filter(([, v]) => v.length)),
    couldNotSee: {
      linksWithNoReadableText: unlabelled,
      pagesWithNoReadableHeading: pages.filter((r) => !r.heading).map((r) => r.path),
      unreadLinks: model.edges.filter((e) => e.status === 'dynamic').length,
    },
  };
}

export function namesText(n) {
  const L = [];
  const show = (x) => `"${x.name}" (${x.in.join(', ').replace('nav', 'navigation').replace('link', 'link in a page').replace('heading', 'page heading')}) ${x.at[0]}${x.at.length > 1 ? ` +${x.at.length - 1}` : ''}`;
  L.push(`Names: ${n.counts.severalNames} page(s) called different things in navigation and headings, ${n.counts.sharedNames} name(s) used for more than one page, ${n.counts.linkTextVaries} page(s) whose in-page link text varies.`);
  L.push('', 'One page, several names (navigation labels and the page\'s own heading)');
  for (const s of n.severalNames) { L.push(`  ${s.page}   ${s.why}`); for (const x of s.names) L.push(`      ${show(x)}`); }
  if (!n.severalNames.length) L.push('  none');
  L.push('', 'One name, several pages');
  for (const s of n.sharedNames) { L.push(`  "${s.name}"`); for (const p of s.places) L.push(`      ${p.page}   ${p.at[0]}${p.at.length > 1 ? ` +${p.at.length - 1}` : ''}`); }
  if (!n.sharedNames.length) L.push('  none');
  L.push('', 'Link text inside pages that varies for one destination (often fine: "View all orders" beside "Orders")');
  for (const s of n.linkTextVaries.slice(0, 30)) L.push(`  ${s.page}: ${s.names.map((x) => `"${x.name}"`).join(', ')}`);
  if (!n.linkTextVaries.length) L.push('  none');
  if (n.linkTextVaries.length > 30) L.push(`  and ${n.linkTextVaries.length - 30} more (all of them are in --json)`);
  const cs = n.couldNotSee;
  L.push('', 'Could not see');
  L.push(`  ${cs.linksWithNoReadableText} link(s) whose text is an icon, a variable or a nested element, and ${cs.unreadLinks} link(s) whose destination is built while the app runs.`);
  L.push(`  ${cs.pagesWithNoReadableHeading.length} page(s) with no heading written as plain text${cs.pagesWithNoReadableHeading.length ? ': ' + cs.pagesWithNoReadableHeading.slice(0, 12).join(', ') + (cs.pagesWithNoReadableHeading.length > 12 ? ', …' : '') : ''}.`);
  L.push('  Buttons that act without going to another page, text from translation files or a database, and names that differ only in capitals or surrounding arrows are not compared.');
  L.push('  Two names are "different" when the text differs. Whether readers take them for different places is a judgment.');
  return L.join('\n');
}

// ---------- diff ----------
export function diff(before, after, { entries = ['/'], mapping = null } = {}) {
  const entryFor = (m) => entries.filter((e) => { try { resolvePage(m, e, 'Entry point'); return true; } catch { return false; } });
  const eb = entryFor(before); const ea = entryFor(after);
  if (!eb.length || !ea.length) throw new InputError(`Entry point ${entries.join(', ')} is not a page in the ${!eb.length ? 'before' : 'after'} map. Pass --entry with a page both maps have`);
  const rb = reach(before, { entries: eb }); const ra = reach(after, { entries: ea });
  const nb = names(before); const na = names(after);
  const pb = new Set(graphOf(before).pages); const pa = new Set(graphOf(after).pages);
  const strip = (t) => normalizeTarget(String(t || ''))?.path || null;
  const moved = new Map(); const retired = new Map();
  if (mapping) {
    if (typeof mapping !== 'object') throw new InputError('--mapping expects the mapping file "ea migrate" reads');
    for (const m of Array.isArray(mapping.moves) ? mapping.moves : []) if (m?.from && strip(m.to)) moved.set(strip(m.from), strip(m.to));
    for (const m of Array.isArray(mapping.retire) ? mapping.retire : []) if (m?.path) retired.set(strip(m.path), strip(m.to));
  }
  const now = (p) => (pa.has(p) ? p : moved.has(p) ? matchRoute(moved.get(p), after.routes)?.path || null : null);
  const removed = [...pb].filter((p) => !pa.has(p)).sort().map((p) => ({ page: p, ...(moved.has(p) ? { movedTo: moved.get(p), targetExists: !!now(p) } : retired.has(p) ? { retired: true, sendsTo: retired.get(p) } : mapping ? { noDecision: true } : {}) }));
  const added = [...pa].filter((p) => !pb.has(p)).sort();
  const db = new Map(rb.reached.map((r) => [r.path, r.depth])); const da = new Map(ra.reached.map((r) => [r.path, r.depth]));
  const deeper = []; const shallower = []; const lostReach = []; const gainedReach = [];
  for (const p of pb) {
    const q = now(p); if (!q) continue;
    const label = q === p ? p : `${p} → ${q}`;
    if (db.has(p) && da.has(q)) { if (da.get(q) > db.get(p)) deeper.push({ page: label, before: db.get(p), after: da.get(q) }); else if (da.get(q) < db.get(p)) shallower.push({ page: label, before: db.get(p), after: da.get(q) }); }
    else if (db.has(p) && !da.has(q) && !OUTSIDE.test(q)) lostReach.push({ page: label, was: db.get(p) });
    else if (!db.has(p) && da.has(q)) gainedReach.push({ page: label, now: da.get(q) });
  }
  const addedUnreachable = added.filter((p) => ra.unreachable.some((u) => u.path === p));
  const setDiff = (a, b) => [...a].filter((x) => !b.has(x)).sort();
  const deadB = new Set(rb.deadEnds.map((d) => now(d.path) || d.path)); const deadA = new Set(ra.deadEnds.map((d) => d.path));
  const deadLinks = (m) => new Set(m.edges.filter((e) => e.status === 'dead').map((e) => normalizeTarget(e.target)?.path).filter(Boolean));
  const dlb = deadLinks(before); const dla = deadLinks(after);
  const deadLinkSites = (m, t) => m.edges.filter((e) => e.status === 'dead' && normalizeTarget(e.target)?.path === t).map(at).slice(0, 4);
  const navOf = (m) => new Set(m.edges.filter((e) => e.from.startsWith('chrome:') && e.targetRoute).map((e) => e.targetRoute));
  const navB = new Set([...navOf(before)].map((p) => now(p) || p)); const navA = navOf(after);
  const renamed = [];
  for (const [p, labels] of Object.entries(nb.navNames)) { const q = now(p); const after2 = q && na.navNames[q]; if (after2 && after2.join('|').toLowerCase() !== labels.join('|').toLowerCase()) renamed.push({ page: q === p ? p : `${p} → ${q}`, before: labels, after: after2 }); }
  const row = (k, b, a) => ({ measure: k, before: b, after: a, change: +(a - b).toFixed(2) });
  const unread = (m) => m.edges.filter((e) => e.status === 'dynamic').length;
  const result = {
    entries: { before: rb.entries, after: ra.entries },
    totals: [
      row('pages', rb.counts.pages, ra.counts.pages), row('deepest page (clicks)', rb.counts.deepest, ra.counts.deepest), row('mean depth (clicks)', rb.counts.meanDepth, ra.counts.meanDepth),
      row('not reached', rb.counts.unreachable, ra.counts.unreachable), row('dead ends', rb.counts.deadEnds, ra.counts.deadEnds), row('single way in', rb.counts.oneWay, ra.counts.oneWay),
      row('destinations nothing serves', dlb.size, dla.size), row('destinations in persistent navigation', navB.size, navA.size),
      row('pages with several names', nb.counts.severalNames, na.counts.severalNames), row('names shared by several pages', nb.counts.sharedNames, na.counts.sharedNames),
      row('links the scan could not read', unread(before), unread(after)),
    ],
    pages: { added, removed },
    depth: { deeper, shallower },
    reach: { becameUnreachable: lostReach, addedButUnreachable: addedUnreachable, becameReachable: gainedReach },
    deadEnds: { added: setDiff(deadA, deadB), removed: setDiff(deadB, deadA).filter((p) => pa.has(p)) },
    deadLinks: { added: setDiff(dla, dlb).map((t) => ({ target: t, at: deadLinkSites(after, t) })), removed: setDiff(dlb, dla) },
    navigation: { added: setDiff(navA, navB), removed: setDiff(navB, navA) },
    renamed,
    couldNotSee: { unreadLinksBefore: unread(before), unreadLinksAfter: unread(after), mappingUsed: !!mapping },
  };
  result.regressions = result.reach.becameUnreachable.length + result.reach.addedButUnreachable.length + result.deadEnds.added.length + result.deadLinks.added.length + removed.filter((r) => r.noDecision || r.targetExists === false).length;
  return result;
}

export function diffText(d) {
  const L = [];
  L.push(`What changed between the two maps (entry ${d.entries.before.join(', ')}${d.entries.after.join() !== d.entries.before.join() ? ' → ' + d.entries.after.join(', ') : ''}). ${d.regressions} regression(s): pages that lost their way in, new dead ends, new links to nothing, removed pages with nowhere to go.`);
  L.push('');
  const w = Math.max(...d.totals.map((t) => t.measure.length));
  L.push(`  ${'measure'.padEnd(w)}  before   after  change`);
  for (const t of d.totals) L.push(`  ${t.measure.padEnd(w)}  ${String(t.before).padStart(6)}  ${String(t.after).padStart(6)}  ${(t.change > 0 ? '+' : '') + t.change}`.replace(/\s+$/, ''));
  const sec = (title, rows) => { if (rows.length) L.push('', title, ...rows.map((r) => '  ' + r)); };
  sec('Pages added', d.pages.added);
  sec('Pages removed', d.pages.removed.map((r) => `${r.page}${r.movedTo ? `   moved to ${r.movedTo}${r.targetExists ? '' : ' (NOT A PAGE in the after map)'}` : r.retired ? `   retired${r.sendsTo ? ', sends people to ' + r.sendsTo : ''}` : r.noDecision ? '   NO DECISION in the mapping' : ''}`));
  sec('Not reachable after the change', [...d.reach.becameUnreachable.map((r) => `${r.page}   was ${r.was} click(s) from the entry point`), ...d.reach.addedButUnreachable.map((p) => `${p}   new, and nothing links to it`)]);
  sec('Became reachable', d.reach.becameReachable.map((r) => `${r.page}   now ${r.now} click(s)`));
  sec('Further from the entry point', d.depth.deeper.map((r) => `${r.page}   ${r.before} → ${r.after} click(s)`));
  sec('Closer to the entry point', d.depth.shallower.map((r) => `${r.page}   ${r.before} → ${r.after} click(s)`));
  sec('New dead ends', d.deadEnds.added); sec('Dead ends gone', d.deadEnds.removed);
  sec('New links to a destination nothing serves', d.deadLinks.added.map((x) => `${x.target}   ${x.at.join(', ')}`)); sec('Fixed links to nothing', d.deadLinks.removed);
  sec('Added to persistent navigation', d.navigation.added); sec('Removed from persistent navigation', d.navigation.removed);
  sec('Renamed in navigation', d.renamed.map((r) => `${r.page}   ${r.before.map((x) => `"${x}"`).join(', ')} → ${r.after.map((x) => `"${x}"`).join(', ')}`));
  L.push('', 'Could not see');
  L.push(`  ${d.couldNotSee.unreadLinksBefore} link(s) before and ${d.couldNotSee.unreadLinksAfter} after are built while the app runs, so reach and depth on both sides are lower bounds on what is connected.`);
  L.push(`  ${d.couldNotSee.mappingUsed ? 'Moved pages are followed through the mapping file.' : 'No mapping file was given, so a page that moved shows as one removed and one added. Pass --mapping to follow moves.'}`);
  L.push('  This compares structure read from source. Whether Back, refresh and shared links still behave is a browser question: run the journeys.');
  return L.join('\n');
}
