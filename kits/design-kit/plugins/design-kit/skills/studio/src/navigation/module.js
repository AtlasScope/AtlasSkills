/* ===== Navigation module: how people find their way around =====
   A small app frame is drawn with the project's own name and link names: a bar on top, a sidebar, both, tabs along the
   bottom of a phone or a floating bar; how the current page is marked; tabs inside a page; labels and icons; the phone
   menu; the trail back; the edge of a sticky bar. Everything is drawn with the kit, so it follows Palette, Typography,
   Surface, Spacing, Motion and Icons when they are open. Clicking an item in the live preview moves the marker. */
{
  const X = Object.assign({ measured: false, today: {}, drop: [], items: [], crumbs: [], tabs: [], sections: [], current: 0, account: '' }, P.navigation || {});

  /* ---- the project's items: names from the project's links, icons guessed from the names ---- */
  const IC_BY = [[/home|overview|dashboard|start/i, 'home'], [/doc|guide|learn|help|resource|librar|file/i, 'folder'], [/pric|bill|plan|upgrade|offer/i, 'star'],
    [/change|update|news|alert|notif|release/i, 'bell'], [/setting|config|prefer/i, 'settings'], [/team|people|account|user|member|profile|about/i, 'user'],
    [/search|find|explore/i, 'search'], [/calendar|schedule|event|book/i, 'calendar'], [/messag|inbox|mail|contact|support|chat/i, 'chat'],
    [/photo|image|gallery|media|work|portfolio/i, 'image'], [/report|data|analytic|usage|stat|metric|project/i, 'grid']];
  const CYC = ['home', 'folder', 'star', 'bell', 'user', 'grid', 'calendar', 'chat', 'settings'];
  const iconFor = (n, i) => { const m = IC_BY.find((x) => x[0].test(n)); return m ? m[1] : CYC[i % CYC.length]; };
  function navItems(K) {
    const raw = X.items && X.items.length ? X.items : K.w.links;
    const used = new Set();
    return raw.slice(0, 9).map((r, i) => {
      const n = String(typeof r === 'string' ? r : (r.name || r.n || '')) || 'Page ' + (i + 1);
      let ic = typeof r === 'object' && r.icon ? String(r.icon) : iconFor(n, i);
      if (!(typeof r === 'object' && r.icon) && used.has(ic)) ic = CYC.find((c) => !used.has(c)) || ic;
      used.add(ic);
      return { n, ic, sec: typeof r === 'object' ? String(r.section || '') : '' };
    });
  }
  function curIndex(items) {
    const c = X.current, i = typeof c === 'number' ? c : items.findIndex((x) => x.n.toLowerCase() === String(c).toLowerCase());
    return Math.min(items.length - 1, Math.max(0, i < 0 ? 0 : i));
  }
  const tabNames = () => (X.tabs && X.tabs.length ? X.tabs.slice(0, 5).map(String) : ['Overview', 'Activity', 'Settings']);
  const sectionsOf = (items) => {
    if (items.some((x) => x.sec)) { const order = []; items.forEach((x, i) => { const h = x.sec || 'More'; let g = order.find((o2) => o2.h === h); if (!g) order.push(g = { h, idx: [] }); g.idx.push(i); }); return order; }
    const h = X.sections && X.sections.length ? X.sections.map(String) : ['Browse', 'More'], cut = Math.ceil(items.length / 2);
    if (items.length < 3) return [{ h: h[0], idx: items.map((_, i) => i) }];
    return [{ h: h[0], idx: items.slice(0, cut).map((_, i) => i) }, { h: h[1] || 'More', idx: items.slice(cut).map((_, i) => cut + i) }];
  };

  /* ---- sizes: they follow Spacing when it is open ---- */
  const clamp = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
  const barOf = (s, K) => (s.bar === 'kit' ? clamp(K.sp.controlH + 16, 48, 80) : s.bar);
  const itemH = (K) => clamp(K.sp.controlH, 32, 56);
  function vars(s) {
    const K = kit();
    return { '--nv-bh': barOf(s, K) + 'px', '--nv-ih': itemH(K) + 'px', '--nv-ipx': Math.max(10, Math.round(K.sp.pad * 0.75)) + 'px', '--nv-ig': Math.max(2, Math.round(K.sp.gap / 4)) + 'px',
      '--nv-gap': K.sp.gap + 'px', '--nv-pad': K.sp.pad + 'px', '--nv-blur': s.blur + 'px', '--nv-th': clamp(K.sp.controlH, 32, 46) + 'px' };
  }
  const KEYS = ['struct', 'top', 'side', 'mark', 'tabs', 'label', 'phone', 'crumb', 'edge'];
  const cls = (s, force) => { const q = Object.assign({}, s, force || {}); return KEYS.map((k) => `nv-${k}-${String(q[k]).replace(/[^\w-]/g, '')}`).join(' '); };

  /* ---- the parts ---- */
  const brandH = (K, small) => `<span class="nv-brand"><i class="nv-logo">${esc(K.w.name.trim().charAt(0).toUpperCase())}</i>${small === 'logo' ? '' : `<b>${esc(K.w.name)}</b>`}</span>`;
  const tools = (K, search) => `<span class="nv-tools">${search === false ? '' : `<span class="nv-tool"><span class="k-ic">${K.icon('search', 18)}</span></span>`}<span class="nv-acct"><span class="k-ic" style="width:16px;height:16px">${K.icon('user', 16)}</span>${esc(X.account || 'Sign in')}</span></span>`;
  const menuIc = (K, n) => K.icon(n, 20) || (n === 'menu' ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 8h14M5 12h14M5 16h14"/></svg>' : '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>');

  /* The label style a kind of set can really show. */
  function lab(s, kind) {
    const l = s.label;
    if (kind === 'rail') return l === 'stacked' ? 'stacked' : 'icons';
    if (kind === 'plain') return 'words';
    if (kind === 'menu') return l === 'words' ? 'words' : 'both';
    if (kind === 'col') return l === 'stacked' || l === 'current' ? 'both' : l;
    return l;
  }
  function setH(s, K, o, kind, idxs) {
    const items = navItems(K), l = lab(s, kind), sz = l === 'stacked' ? 22 : 20, row = ['row', 'tabbar', 'dock'].includes(kind), on = o.live ? 'nv-cur' : 'nv-on';
    return `<div class="nv-set nv-${row ? 'row' : 'col'} nv-k-${kind} nv-lb-${l}" data-set="${kind}"><i class="nv-ind"></i>${idxs.map((i) => {
      const it = items[i], cur = i === o.cur;
      return `<button type="button" class="nv-i${cur ? ' ' + on : ''}${i === o.hv ? ' nv-hv' : ''}" data-i="${i}"${cur ? ' aria-current="page"' : ''}><span class="nv-ic k-ic" style="width:${sz}px;height:${sz}px">${K.icon(it.ic, sz, { active: cur })}</span><span class="nv-t">${esc(it.n)}</span></button>`;
    }).join('')}</div>`;
  }
  const allIdx = (K) => navItems(K).map((_, i) => i);

  function tabsH(s, K, o) {
    const T = tabNames(), c = o.tcur || 0;
    return `<div class="nv-tabs"><div class="nv-tl" role="tablist">${T.map((t, i) => `<button type="button" role="tab" class="nv-ti${i === c ? ' nv-on' : ''}${i === o.thv ? ' nv-hv' : ''}" data-t="${i}">${esc(t)}</button>`).join('')}</div></div>`;
  }
  function trail(K, o) {
    const items = navItems(K), cur = items[o.cur].n;
    const parents = (X.crumbs && X.crumbs.length ? X.crumbs : ['Home']).map(String).filter((p) => p.toLowerCase() !== cur.toLowerCase());
    return { parents, cur, last: K.w.rows[0][0] };
  }
  function crumbH(s, K, o) {
    const t = trail(K, o), c = s.crumb;
    if (c === 'none') return '';
    const chev = `<span class="nv-sep k-ic" style="width:12px;height:12px">${K.icon('chevron', 12) || '›'}</span>`, sl = '<span class="nv-sep">/</span>';
    if (c === 'back' || c === 'parent') return `<nav class="nv-cr"><span class="nv-back"><span class="nv-flip k-ic" style="width:14px;height:14px">${K.icon('chevron', 14) || '‹'}</span>${c === 'back' ? 'Back' : `<span data-cn>${esc(t.cur)}</span>`}</span></nav>`;
    const sep = c === 'chevron' ? chev : sl, mid = `<span data-cn>${esc(t.cur)}</span>`, end = `<b data-cd>${esc(t.last)}</b>`;
    const head = c === 'short' ? '<span>…</span>' : t.parents.map((p) => `<span>${esc(p)}</span>`).join(sep);
    return `<nav class="nv-cr">${head}${head ? sep : ''}${mid}${sep}${end}</nav>`;
  }
  const bars = (n) => [92, 78, 86, 60].slice(0, n).map((w) => `<span class="k-bar" style="width:${w}%"></span>`).join('');
  function pageH(s, K, o, f = {}) {
    const t = trail(K, o);
    return `<div class="nv-page">${f.crumb === false ? '' : crumbH(s, K, o)}<h3 class="nv-ph k-h" data-cd>${esc(t.last)}</h3>${f.tabs === false ? '' : tabsH(s, K, o)}<div class="nv-body">${bars(f.bars || 3)}</div></div>`;
  }

  /* Bars and columns */
  function topBar(s, K, o) {
    const all = allIdx(K), n = all.length, half = Math.ceil(n / 2), t = s.top, set = (i) => setH(s, K, o, 'row', i), items = navItems(K);
    let inner;
    if (t === 'centre') inner = `<span class="nv-c1">${brandH(K)}</span>${set(all)}`;
    else if (t === 'split') inner = `${set(all.slice(0, half))}${brandH(K)}<div class="nv-sr">${set(all.slice(half))}${tools(K, false)}</div>`;
    else if (t === 'minimal') inner = `${brandH(K)}<span class="nv-pn"><span class="nv-sep">/</span><span data-cn>${esc(items[o.cur].n)}</span></span><span class="nv-grow"></span><span class="nv-tool"><span class="k-ic">${K.icon('search', 18)}</span></span><button type="button" class="nv-menu" data-menu aria-label="Menu"><span class="k-ic" style="width:20px;height:20px">${menuIc(K, 'menu')}</span><span>Menu</span></button><div class="nv-dd">${setH(s, K, o, 'menu', all)}</div>`;
    else inner = `${brandH(K)}${set(all)}<span class="nv-grow"></span>${tools(K)}`;
    return `<header class="nv-bar nv-topbar${o.open ? ' nv-open' : ''}">${inner}</header>`;
  }
  const utilBar = (s, K) => `<header class="nv-bar nv-topbar nv-util">${brandH(K)}<span class="nv-sbox"><span class="k-ic" style="width:16px;height:16px">${K.icon('search', 16)}</span>Search</span><span class="nv-grow"></span>${tools(K, false)}</header>`;
  const titleBar = (K) => `<header class="nv-bar nv-topbar nv-title">${brandH(K)}</header>`;
  const phoneBar = (K) => `<header class="nv-bar nv-topbar nv-pbar"><button type="button" class="nv-menu" data-menu aria-label="Menu"><span class="k-ic" style="width:20px;height:20px">${menuIc(K, 'menu')}</span></button>${brandH(K)}<span class="nv-grow"></span><span class="nv-tool"><span class="k-ic">${K.icon('search', 18)}</span></span></header>`;
  function sideBar(s, K, o, brand) {
    const sd = s.side, kind = sd === 'rail' ? 'rail' : sd === 'plain' ? 'plain' : 'col', all = allIdx(K), items = navItems(K);
    const body = sd === 'grouped' ? sectionsOf(items).map((g) => `<p class="nv-sh">${esc(g.h)}</p>${setH(s, K, o, 'col', g.idx)}`).join('') : setH(s, K, o, kind, all);
    return `<aside class="nv-side">${brand ? brandH(K, sd === 'rail' ? 'logo' : '') : ''}<div class="nv-sbody">${body}</div><div class="nv-sfoot"><span class="k-ic" style="width:18px;height:18px">${K.icon('user', 18)}</span><span>${esc(X.account || 'Account')}</span></div></aside>`;
  }

  /* One screen. o: { cur, tcur, hv, thv, open, scrolled, live, phone: true } */
  function phoneKind(s) { return s.struct === 'float' ? 'float' : s.struct === 'tabs' || s.phone === 'tabbar' ? 'tabbar' : s.phone; }
  function app(s, K, o) {
    const all = allIdx(K);
    let st = s.struct, force = {}, top = '', side = '', bottom = '', over = '';
    if (o.phone) {
      const k = phoneKind(s);
      force = { top: 'phone', struct: 'phone' };
      st = k === 'tabbar' ? 'tabs' : k === 'float' ? 'float' : 'menu';
      if (st === 'menu') {
        top = phoneBar(K);
        const mi = setH(s, K, o, 'menu', all), x = `<button type="button" class="nv-x" data-menu aria-label="Close"><span class="k-ic" style="width:20px;height:20px">${menuIc(K, 'close')}</span></button>`;
        over = `<div class="nv-scrim" data-menu></div>` + (k === 'drawer' ? `<aside class="nv-ov-menu nv-drawer">${brandH(K)}${mi}</aside>` : k === 'full' ? `<div class="nv-ov-menu nv-full">${x}${mi}</div>` : k === 'sheet' ? `<div class="nv-ov-menu nv-sheet"><i class="nv-grab"></i>${mi}</div>` : `<div class="nv-ov-menu nv-drop">${mi}</div>`);
        force.phone = k;
      }
    } else if (st === 'tabs' || st === 'float') { st = 'top'; force = { struct: 'top' }; }
    if (!o.phone || st !== 'menu') {
      if (st === 'top') top = topBar(s, K, o);
      else if (st === 'side') side = sideBar(s, K, o, true);
      else if (st === 'both') { top = utilBar(s, K); side = sideBar(s, K, o, false); }
      else if (st === 'tabs') { top = titleBar(K); bottom = `<nav class="nv-bar nv-tabbar">${setH(s, K, o, 'tabbar', all)}</nav>`; }
      else if (st === 'float') { top = titleBar(K); bottom = `<nav class="nv-dock">${setH(s, K, o, 'dock', all)}</nav>`; }
    }
    const blur = /blur/.test(s.edge), ov = o.scrolled || blur;
    const hero = !o.phone && st === 'top' && s.top === 'clear' ? '<div class="nv-hero"></div>' : '';
    const under = ov && (top || bottom) ? '<div class="nv-under"><i></i><i></i><i></i></div>' : '';
    const f = Object.assign(o.phone ? { bars: 2 } : {}, o.bare ? { crumb: false, tabs: false, bars: 2 } : {});
    return `<div class="nv-app ${cls(s, force)}${ov ? ' nv-ov' : ''}${o.phone ? ' nv-phone' : ''}${o.open ? ' nv-open' : ''}">${under}${top}${hero}<div class="nv-main">${side}${pageH(s, K, o, f)}</div>${bottom}${over}</div>`;
  }

  /* Cropped drawings for tiles: a strip of the part that makes the difference */
  const demo = (s, inner, force) => `<div class="nv-demo ${cls(s, force)}">${inner}</div>`;
  function markStrip(s, K, o) {
    const all = allIdx(K).slice(0, 4);
    return demo(s, `<div class="nv-bar nv-flat">${setH(s, K, o, 'row', all)}</div><div class="nv-card">${setH(s, K, o, 'col', all.slice(0, 3))}</div>`);
  }
  function labelStrip(s, K, o) {
    const all = allIdx(K).slice(0, 4);
    return demo(s, `<div class="nv-bar nv-flat">${setH(s, K, o, 'row', all)}</div><div class="nv-bar nv-flat nv-tabbar">${setH(s, K, o, 'tabbar', all)}</div>`);
  }
  const tabsStrip = (s, K, o) => demo(s, `<div class="nv-card nv-tabcard">${tabsH(s, K, o)}<div class="nv-tabpanel">${bars(3)}</div></div>`);
  const crumbStrip = (s, K, o) => demo(s, `<div class="nv-card nv-page nv-crumbcard">${crumbH(s, K, o)}<h3 class="nv-ph k-h" data-cd>${esc(trail(K, o).last)}</h3><div class="nv-body">${bars(3)}</div></div>`);
  const barStrip = (s, K, o) => demo(s, `<div class="nv-bar nv-flat">${brandH(K)}${setH(s, K, o, 'row', allIdx(K).slice(0, 3))}<span class="nv-grow"></span>${tools(K)}</div><div class="nv-card nv-page">${bars(3)}</div>`);

  const baseO = (K) => ({ cur: curIndex(navItems(K)), tcur: 0, hv: -1, thv: -1, open: false });
  function still(s, opt = {}) {
    const K = kit(), o = baseO(K), n = navItems(K).length;
    let inner;
    if (opt.state) {
      if (opt.state === 'hover') { o.hv = (o.cur + 1) % n; o.thv = 1; }
      if (opt.state === 'current') o.cur = Math.min(n - 1, o.cur + 2 >= n ? 1 : o.cur + 2);
      if (opt.state === 'open') { o.open = true; return wrap(s, K, `<div class="nv-one">${app(s, K, Object.assign({ phone: true }, o))}</div>`); }
    }
    if (opt.tile) {
      const k = opt.tile;
      o.bare = ['struct', 'top', 'side', 'edge', 'bar', 'phone'].includes(k);
      if (k === 'mark') inner = markStrip(s, K, o);
      else if (k === 'label') inner = labelStrip(s, K, o);
      else if (k === 'tabs') inner = tabsStrip(s, K, o);
      else if (k === 'crumb') { inner = crumbStrip(s, K, o); }
      else if (k === 'bar') inner = barStrip(s, K, o);
      else if (k === 'phone') { o.open = true; inner = `<div class="nv-one">${app(Object.assign({}, s, { struct: 'top' }), K, Object.assign({ phone: true }, o))}</div>`; }
      else if (k === 'edge') inner = app(Object.assign({}, s, { struct: s.struct === 'side' || s.struct === 'float' ? 'top' : s.struct, top: s.top === 'clear' ? 'left' : s.top }), K, Object.assign({ scrolled: true }, o));
      else if (k === 'top') inner = app(Object.assign({}, s, { struct: 'top' }), K, o);
      else if (k === 'side') inner = app(Object.assign({}, s, { struct: 'side' }), K, o);
      else inner = s.struct === 'tabs' || s.struct === 'float' ? `<div class="nv-one">${app(s, K, Object.assign({ phone: true }, o))}</div>` : app(s, K, o);
    } else inner = s.struct === 'tabs' || s.struct === 'float' ? `<div class="nv-one">${app(s, K, Object.assign({ phone: true }, o))}</div>` : app(s, K, o);
    return wrap(s, K, inner);
  }
  const wrap = (s, K, inner) => `<div class="kit nv nv-tile" style="${kitCss(K)};${varsCss(vars(s))}">${inner}</div>`;

  /* ---- the live preview: a computer and a phone, clicks move the marker ---- */
  let CUR = null, TCUR = 0, RO = null;
  function live(el, s) {
    const K = kit(), items = navItems(K);
    if (CUR == null || CUR >= items.length) CUR = curIndex(items);
    const o = { cur: CUR, tcur: TCUR, live: true, hv: -1, thv: -1 };
    const wide = s.struct === 'tabs' || s.struct === 'float' ? 'On a computer, this layout uses the bar at the top' : 'On a computer';
    const pk = phoneKind(s), pcap = { tabbar: 'On a phone, tabs along the bottom', float: 'On a phone, a floating bar' }[pk] || 'On a phone, tap the menu button';
    el.innerHTML = `<div class="kit nv nv-live nv-slide" style="${kitCss(K)};${varsCss(vars(s))}"><div class="nv-lv">`
      + `<figure class="nv-fg nv-fwide"><figcaption>${wide}</figcaption>${app(s, K, o)}</figure>`
      + `<figure class="nv-fg"><figcaption>${pcap}</figcaption>${app(s, K, Object.assign({ phone: true }, o))}</figure></div>`
      + `<p class="nv-meta">Click any item to move the current-page marker. The bar is ${barOf(s, K)}px tall${s.bar === 'kit' ? ', worked out from the Spacing control height' : ''}.</p></div>`;
    const root = el.querySelector('.nv-live');
    const place = (hold) => root.querySelectorAll('.nv-set').forEach((set) => {
      const ind = set.querySelector(':scope > .nv-ind'), it = set.querySelector(`.nv-i[data-i="${CUR}"]`);
      if (!ind || !it) return;
      ind.classList.toggle('nv-hold', !!hold);
      ind.style.cssText = `left:${it.offsetLeft}px;top:${it.offsetTop}px;width:${it.offsetWidth}px;height:${it.offsetHeight}px`;
    });
    let raf = 0;
    const track = (ms) => { const t0 = performance.now(); cancelAnimationFrame(raf); const step = () => { place(false); if (performance.now() - t0 < ms) raf = requestAnimationFrame(step); }; step(); };
    const setOpen = (app2, on) => app2 && app2.classList.toggle('nv-open', on);
    root.addEventListener('click', (e) => {
      const m = e.target.closest('[data-menu]');
      if (m) { const a = m.closest('.nv-app'); setOpen(a, !a.classList.contains('nv-open')); return; }
      const t = e.target.closest('.nv-ti');
      if (t) { TCUR = +t.dataset.t; root.querySelectorAll('.nv-ti').forEach((b) => b.classList.toggle('nv-on', +b.dataset.t === TCUR)); return; }
      const i = e.target.closest('.nv-i');
      if (!i) return;
      CUR = +i.dataset.i;
      root.querySelectorAll('.nv-i').forEach((b) => { const on = +b.dataset.i === CUR; b.classList.toggle('nv-cur', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
      root.querySelectorAll('[data-cn]').forEach((n2) => { n2.textContent = items[CUR].n; });
      track(K.mo.dur + K.mo.slow + 120);
      const a = i.closest('.nv-app');
      if (a && a.classList.contains('nv-phone') && i.closest('.nv-ov-menu, .nv-dd')) setTimeout(() => setOpen(a, false), 180);
      if (i.closest('.nv-dd')) setTimeout(() => setOpen(i.closest('.nv-topbar'), false), 180);
    });
    place(true);
    requestAnimationFrame(() => place(true));
    if (RO) RO.disconnect();
    if (typeof ResizeObserver === 'function') { RO = new ResizeObserver(() => place(true)); RO.observe(root); }
  }

  /* ---- the example page: its top bar takes the structure, the marker and the edge ---- */
  function scene(s) {
    const K = kit(), v = { '--sc-nv-h': barOf(s, K) + 'px', '--sc-nv-links': s.struct === 'top' || s.struct === 'both' ? 'flex' : 'none' };
    const M = { line: ['none', 'inset 0 -2px 0 var(--sc-accent)', 'var(--sc-fg)', 600, '0'], pill: ['color-mix(in srgb,var(--sc-fg) 10%,transparent)', 'none', 'var(--sc-fg)', 600, '999px'],
      side: ['none', 'inset 0 3px 0 var(--sc-accent)', 'var(--sc-fg)', 600, '0'], dot: ['radial-gradient(circle at 50% calc(100% - 6px),var(--sc-accent) 2.5px,transparent 3px)', 'none', 'var(--sc-fg)', 600, '0'],
      bold: ['none', 'none', 'var(--sc-fg)', 800, '0'], tint: ['color-mix(in srgb,var(--sc-accent) 14%,transparent)', 'none', 'var(--sc-accent)', 600, '8px'],
      solid: ['var(--sc-accent)', 'none', 'var(--sc-on-fill)', 600, '8px'], box: ['none', 'inset 0 0 0 1.5px var(--sc-accent)', 'var(--sc-fg)', 600, '8px'] };
    const m = M[s.mark] || M.line;
    Object.assign(v, { '--sc-nv-mbg': m[0], '--sc-nv-mshadow': m[1], '--sc-nv-mcolor': m[2], '--sc-nv-mweight': m[3], '--sc-nv-mradius': m[4] });
    const E = { none: ['0 0 #0000', 'none', '0px'], line: ['0 0 #0000', '1px solid var(--sc-line)', '0px'], shadow: ['0 6px 16px -6px rgba(0,0,0,.28)', 'none', '0px'], blur: ['0 0 #0000', 'none', s.blur + 'px'], blurline: ['0 0 #0000', '1px solid var(--sc-line)', s.blur + 'px'] };
    const e = E[s.edge] || E.line;
    Object.assign(v, { '--sc-nv-shadow': e[0], '--sc-nv-border': e[1], '--sc-nv-blur': e[2], '--sc-nv-pos': /blur/.test(s.edge) ? 'sticky' : 'relative' });
    Object.assign(v, { '--sc-nv-dir': s.top === 'centre' ? 'column' : 'row', '--sc-nv-ai': s.top === 'centre' ? 'center' : 'stretch', '--sc-nv-links-justify': s.top === 'split' ? 'flex-end' : s.top === 'centre' ? 'center' : 'flex-start',
      '--sc-nv-brand-order': s.top === 'split' ? 2 : 0, '--sc-nv-links-order': s.top === 'split' ? 1 : 0, '--sc-nv-pill': s.top === 'pill' ? '999px' : '0', '--sc-nv-pill-m': s.top === 'pill' ? '12px' : '0',
      '--sc-nv-links-flex': s.top === 'centre' ? 'none' : '1', '--sc-nv-minimal': s.top === 'minimal' ? 'none' : v['--sc-nv-links'] });
    return { vars: v };
  }

  /* ---- checks ---- */
  const PHONE_TARGET = (s, K) => {
    const k = phoneKind(s);
    return k === 'tabbar' || k === 'float' ? (k === 'float' ? 44 : barOf(s, K)) : itemH(K);
  };
  function warn(s) {
    const K = kit(), out = [], items = navItems(K), touch = TOUCH || (typeof VIEW !== 'undefined' && VIEW === 'phone');
    if (s.label === 'icons') out.push({ k: 'label', t: 'Icons with no words under them. People guess what an icon means, and often guess wrong. Add the words, or show them at least for the current page.' });
    if (s.side === 'rail' && (s.struct === 'side' || s.struct === 'both') && s.label !== 'stacked') out.push({ k: 'side', soft: true, t: 'The slim icon rail shows icons with no words. Without a tooltip or label nobody can tell the items apart at first sight.' });
    const row = s.struct === 'top' || s.struct === 'tabs' || s.struct === 'float';
    if (row && items.length > 7) out.push({ k: 'struct', t: `${items.length} items in one row is more than people can scan, and they will not fit on a phone. Seven is the most; move the rest into a menu or a sidebar.` });
    if (s.mark === 'tint') out.push({ k: 'mark', t: 'The current page is shown by colour alone. People who cannot tell the colours apart see no difference. Add a line, a shape or bolder words.' });
    const tgt = PHONE_TARGET(s, K);
    if (tgt < 44 && (touch || s.struct === 'tabs' || s.struct === 'float' || s.phone !== 'tabbar')) out.push({ k: s.struct === 'tabs' ? 'bar' : 'phone', soft: !touch, t: `Touch targets about ${tgt}px tall are under the 44px a finger needs on a phone. Taller items are easier to hit.` });
    return out;
  }
  const NAME = (list2, v) => (list2.find((x) => x[0] === v) || [v, String(v)])[1];
  function notes(s) {
    const K = kit(), items = navItems(K), out = [];
    out.push(`Navigation structure: ${NAME(STRUCT, s.struct).toLowerCase()}. Items, in order: ${items.map((x) => x.n).join(', ')}. ${s.struct === 'tabs' || s.struct === 'float' ? 'Computers keep the top bar; the phone layout takes over at narrow widths.' : ''}`.trim());
    if (s.struct === 'top' || s.struct === 'both') out.push(`Bar: ${s.struct === 'both' ? 'slim top bar for name, search and account' : NAME(TOPS, s.top).toLowerCase()}. Height ${barOf(s, K)}px${s.bar === 'kit' ? ' (the Spacing control height plus 16, so it follows the shared sizes)' : ''}; edge: ${NAME(EDGES, s.edge).toLowerCase()}${/blur/.test(s.edge) ? ` (${s.blur}px blur, translucent background)` : ''}. Make the bar sticky.`);
    if (s.struct === 'side' || s.struct === 'both') out.push(`Sidebar: ${NAME(SIDES, s.side).toLowerCase()}, items ${itemH(K)}px tall.`);
    out.push(`Current page: ${NAME(MARKS, s.mark).toLowerCase()}. Set aria-current="page" on it so the marker is also announced, and keep the marker visible without relying on colour. Move it with the motion timing (${K.mo.dur}ms).`);
    out.push(`Item labels: ${NAME(LABELS, s.label).toLowerCase()}; icons are drawn at ${s.label === 'stacked' ? 22 : 20}px in the shared icon style. Every icon keeps an accessible name.`);
    out.push(`Tabs inside a page: ${NAME(TABS, s.tabs).toLowerCase()} (${tabNames().join(', ')}). Use role="tablist" and keep the same marker idea as the main navigation.`);
    out.push(`Phone menu: ${phoneKind(s) === 'tabbar' ? 'tabs along the bottom' : phoneKind(s) === 'float' ? 'a floating bar' : NAME(PHONES, s.phone).toLowerCase()}; targets at least 44px tall.`);
    out.push(`Trail and back: ${NAME(CRUMBS, s.crumb).toLowerCase()}.`);
    return out;
  }
  const summary = (s) => { const l = looks.find((x) => Object.keys(x.patch).every((k) => sameValue(x.patch[k], s[k]))); return l ? l.n : `${NAME(STRUCT, s.struct)}, current page by ${NAME(MARKS, s.mark).toLowerCase()}`; };

  /* ---- choices ---- */
  const STRUCT = [['top', 'Bar across the top', 'Links in a bar along the top of every page. The usual choice for sites and lighter products.'],
    ['side', 'Sidebar', 'A column down the left that lists every section. Room for many items, the usual choice for tools.'],
    ['both', 'Top bar and sidebar', 'A slim bar on top for search and account, and a sidebar for the sections. For large products.'],
    ['tabs', 'Tabs along the bottom', 'A row of big targets at the bottom of a phone, within reach of a thumb. Computers get the top bar.'],
    ['float', 'Floating bar', 'A small rounded bar hovering near the bottom of the page. Light and modern, best with about five items.']];
  const TOPS = [['left', 'Name on the left', 'The name first, links beside it, search and sign in at the far side.'], ['centre', 'Centred name', 'The name in the middle with the links under it. Calm and editorial.'],
    ['split', 'Links either side', 'The name in the middle, half the links on each side of it.'], ['minimal', 'Just a menu button', 'Only the name and a menu button. Everything else opens on tap.'],
    ['clear', 'See-through', 'No background, so the bar sits straight on top of the page picture.'], ['pill', 'Floating pill', 'The bar is a rounded pill that floats a little away from the edges.']];
  const SIDES = [['full', 'Full with words', 'A column with an icon and a name for every section.'], ['rail', 'Slim icon rail', 'A narrow strip of icons. Saves room, but the words are gone.'],
    ['grouped', 'Grouped with headings', 'Sections under small headings, so a long list stays easy to scan.'], ['inset', 'Floating panel', 'The sidebar is a rounded panel set in from the edges of the screen.'],
    ['plain', 'Plain list', 'Just words, divided by thin lines. No icons, no background.'], ['solid', 'Solid column', 'A strong, filled column that stands out from the page.']];
  const MARKS = [['line', 'Line under', 'A thin line under the current page, along the edge of the bar.'], ['pill', 'Pill behind', 'A soft rounded shape behind the current page.'],
    ['side', 'Bar at the side', 'A thick bar on the edge of the item: on the left in a list, on top in a row.'], ['dot', 'Dot', 'A small dot next to the current page. Quiet and light.'],
    ['bold', 'Bold words', 'Only the lettering changes: the current page is bolder and darker.'], ['tint', 'Tinted background', 'A faint wash of the accent colour behind the current page.'],
    ['solid', 'Filled', 'The current page is filled with the accent colour.'], ['box', 'Outlined box', 'A thin accent outline around the current page.']];
  const TABS = [['line', 'Line under', 'A line under the open tab, on a thin rule.'], ['pill', 'Pill', 'The open tab sits in a soft rounded shape.'], ['boxed', 'Boxed', 'Every tab is a small box; the open one has a darker outline.'],
    ['segment', 'Segmented', 'One joined control, with a raised piece under the open tab.'], ['folder', 'Folder tabs', 'The open tab joins the panel under it, like a folder.'], ['plain', 'Plain words', 'Only words; the open tab is darker and bolder.']];
  const LABELS = [['words', 'Words only', 'Plain names with no icons. The clearest choice.'], ['both', 'Icon and words', 'A small icon in front of each name.'], ['stacked', 'Icon above words', 'The icon over a small name, as on a phone tab bar.'],
    ['icons', 'Icons only', 'Only icons. Compact, but people have to guess.'], ['current', 'Icons, current shows words', 'Icons for all, and the name only for the page you are on.']];
  const PHONES = [['drawer', 'Slide-in drawer', 'A panel slides in from the left over a dimmed page.'], ['full', 'Full screen', 'The menu covers the whole screen, with big words.'], ['sheet', 'Bottom sheet', 'A panel rises from the bottom edge, within reach of a thumb.'],
    ['drop', 'Dropdown', 'A panel drops down under the bar.'], ['tabbar', 'Tabs along the bottom', 'No hidden menu: the sections are always on screen at the bottom.']];
  const CRUMBS = [['none', 'Nothing', 'No trail. The page title is enough.'], ['slash', 'Trail with slashes', 'Home / Section / Page. Shows where you are and how you got there.'],
    ['chevron', 'Trail with arrows', 'The same trail, separated by small arrows.'], ['short', 'Short trail', 'Only the last two steps, with the rest folded away.'],
    ['back', 'Back link', 'A single link back to the previous page.'], ['parent', 'Back to the section', 'A back link that names the section it goes to.']];
  const EDGES = [['none', 'No divider', 'The bar and the page blend. Nothing marks where the bar ends.'], ['line', 'Thin line', 'A hairline under the bar.'], ['shadow', 'Soft shadow', 'A soft shadow lifts the bar above the page.'],
    ['blur', 'See-through blur', 'The page shows through the bar, blurred.'], ['blurline', 'Blur and line', 'Blurred see-through with a hairline under it.']];
  const BARS = [40, 48, 52, 64, 72, 80];

  const TILES = {}; ['struct', 'top', 'side', 'mark', 'tabs', 'label', 'phone', 'crumb', 'bar', 'edge'].forEach((k) => { TILES[k] = { wide: true }; });
  const T2 = (list2) => list2.map((x) => o(x[0], x[1], x[2]));
  const groups = [
    { id: 'struct', t: 'Structure', sec: 'Structure', why: 'Where the way around lives: along the top, down the side, both, along the bottom of a phone, or floating.', ctl: [ch('struct', 'Where the navigation sits', T2(STRUCT))] },
    { id: 'top', t: 'Top bar style', short: 'Top bar', sec: 'Structure', why: 'How a bar across the top is laid out: where the name goes and what sits around it.',
      note: (s) => (s.struct === 'top' ? '' : s.struct === 'both' ? 'With a sidebar the top bar is kept slim: name, search and account only. Choose Bar across the top under Structure to see these in the preview.' : 'The preview is not using a bar across the top right now. Choose it under Structure to see these in the preview.'),
      ctl: [ch('top', 'Layout of the bar', T2(TOPS))] },
    { id: 'side', t: 'Sidebar style', short: 'Sidebar', sec: 'Structure', why: 'How a column down the side looks: with words, as a slim rail, grouped, floating or filled.',
      note: (s) => (s.struct === 'side' || s.struct === 'both' ? '' : 'The preview has no sidebar right now. Choose Sidebar, or Top bar and sidebar, under Structure to see these in the preview.'),
      ctl: [ch('side', 'Look of the sidebar', T2(SIDES))] },
    { id: 'mark', t: 'Current page', sec: 'Look', why: 'How people can tell which page they are on. Click an item in the preview and watch the marker move.', ctl: [ch('mark', 'How the current page is marked', T2(MARKS))] },
    { id: 'tabs', t: 'Tabs inside a page', short: 'Tabs', sec: 'Look', why: 'The smaller row of tabs that switches between views of one page.', ctl: [ch('tabs', 'Look of the tabs', T2(TABS))] },
    { id: 'label', t: 'Labels and icons', short: 'Labels', sec: 'Look', why: 'Whether each item carries words, an icon, or both. Words are what people trust most.', ctl: [ch('label', 'What each item shows', T2(LABELS))] },
    { id: 'phone', extra: 1, t: 'Phone menu', sec: 'Details', why: 'How the navigation opens on a phone, where there is no room for a full bar.',
      note: (s) => (s.struct === 'tabs' || s.struct === 'float' ? 'The bottom bar already is the phone menu, so the phone preview does not use these. Choose another structure to see them.' : ''), ctl: [ch('phone', 'How the phone menu opens', T2(PHONES))] },
    { id: 'crumb', extra: 2, t: 'Trail and back link', short: 'Trail', sec: 'Details', why: 'A way to see where you are inside a section, and to step back out of it.', ctl: [ch('crumb', 'Trail above the page title', T2(CRUMBS))] },
    { id: 'bar', extra: 3, t: 'Bar height', sec: 'Details', why: 'How tall the bar is. A taller bar is easier to hit; a shorter one leaves more of the page.',
      ctl: [ch('bar', 'Height of the bar', [o('kit', 'From Spacing', 'Follows the control height chosen in the Spacing studio, plus a little.'), ...BARS.map((v) => o(v, v + 'px', v < 48 ? 'Slim. Leaves the most room for the page.' : v < 64 ? 'A common height for a website bar.' : v < 76 ? 'Roomy, easy to hit with a finger.' : 'Tall and generous.'))]),
        rg('bar', 'Exact height', 32, 96, 2, 'px', 'Pixels from the top of the bar to the bottom.', { show: (s) => s.bar !== 'kit' })] },
    { id: 'edge', extra: 4, t: 'Divider and blur', short: 'Edge', sec: 'Details', why: 'How a bar that stays in place is told apart from the page moving under it.',
      note: (s) => (s.struct === 'side' ? 'A sidebar has no bar to separate, so the preview does not show these. Choose a structure with a bar to see them.' : s.struct === 'float' ? 'The floating bar has its own shadow, so the preview does not use these. Choose another structure to see them.' : s.struct === 'top' && s.top === 'clear' ? 'A see-through bar has no edge to draw. Choose another bar style to see these in the preview.' : ''),
      ctl: [ch('edge', 'Edge of the bar', T2(EDGES)), rg('blur', 'Blur strength', 2, 40, 1, 'px', 'How much the page behind the bar is blurred.', { show: (s) => /blur/.test(s.edge) })] },
  ];

  const defaults = { struct: 'top', top: 'left', side: 'full', mark: 'line', tabs: 'line', label: 'words', phone: 'drawer', crumb: 'none', bar: 'kit', edge: 'line', blur: 14 };
  const L = (id, n, d, patch) => ({ id, n, d, patch: Object.assign({ struct: 'top', top: 'left', side: 'full', mark: 'line', tabs: 'line', label: 'words', phone: 'drawer', crumb: 'none', bar: 'kit', edge: 'line', blur: 14 }, patch) });
  const looks = [
    L('quiet', 'Quiet product', 'A calm bar with a line under the current page. Nothing extra.', { mark: 'line', tabs: 'line', edge: 'line' }),
    L('tool', 'Dense tool', 'A grouped sidebar, a bar at the side of the current page and a trail above each title.', { struct: 'side', side: 'grouped', mark: 'side', label: 'both', tabs: 'boxed', crumb: 'slash', edge: 'none', phone: 'drawer' }),
    L('editorial', 'Editorial', 'A centred name with plain words under it, and a dot for the current page.', { top: 'centre', mark: 'dot', tabs: 'plain', label: 'words', bar: 72, edge: 'none', phone: 'full' }),
    L('phone', 'Phone first', 'Big tabs along the bottom with icons over words, and a back link on every page.', { struct: 'tabs', mark: 'pill', label: 'stacked', tabs: 'segment', crumb: 'back', edge: 'blur', bar: 64 }),
    L('float', 'Floating and light', 'A small floating bar; only the page you are on shows its name.', { struct: 'float', mark: 'pill', label: 'current', tabs: 'pill', crumb: 'back', edge: 'shadow' }),
    L('console', 'Big product', 'A slim top bar and a slim icon rail for a large product with many sections.', { struct: 'both', side: 'rail', mark: 'side', label: 'stacked', tabs: 'folder', crumb: 'chevron', edge: 'line' }),
    L('bold', 'Bold landing', 'A see-through bar over the picture, with a filled marker and big pill tabs.', { top: 'clear', mark: 'solid', tabs: 'pill', bar: 72, edge: 'none', phone: 'full' }),
    L('pill', 'Friendly pill', 'A floating pill bar with a soft marker and a dropdown on phones.', { top: 'pill', mark: 'pill', tabs: 'segment', crumb: 'parent', edge: 'shadow', phone: 'drop', label: 'both' }),
  ];

  const oneOf = (v, a, d) => (typeof v === 'string' && v ? v : d);
  function fix(s) {
    KEYS.forEach((k) => { s[k] = oneOf(s[k], null, defaults[k]); });
    s.bar = s.bar === 'kit' ? 'kit' : typeof s.bar === 'number' && isFinite(s.bar) ? Math.round(clamp(s.bar, 32, 96, 56)) : 'kit';
    s.blur = Math.round(clamp(s.blur, 0, 40, 14));
  }

  STUDIO.add({
    id: 'navigation', ground: true, name: 'Navigation',
    title: () => 'navigation',
    defaults, today: X.today || {}, measured: !!X.measured,
    groups, keep: [], looks,
    fix, vars, still, live, scene, warn, notes, summary,
    states: [['rest', 'Resting'], ['hover', 'Pointed at'], ['current', 'Another page current'], ['open', 'Menu open on a phone']],
    reach: [['system', 'The shared navigation', 'Change the navigation component every page uses, so every screen follows it.'], ['one', 'Only the screens shown', 'Change the navigation on the screens in the preview and leave the shared component alone.']],
    tile: (c) => TILES[c.k] || null,
    tall: () => true,
  });
}
