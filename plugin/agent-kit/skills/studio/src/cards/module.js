/* ===== Cards module: how a collection of things is shown (cards and lists) =====
   The Surface studio owns the material of a card (fill, line, corners, shadow, blur); this one owns its structure: what a
   card holds and in what order, how a collection is laid out, how a list reads, where the actions go and how it answers a
   pointer. Everything is drawn with the kit, so a card follows the surface, spacing, motion and colours in the session.
   Pictures are CSS gradients and shapes in the palette's colours, never images. Titles are the project's list rows. */
{
  const X = Object.assign({ measured: false, today: {}, drop: [], items: [] }, P.cards || {});

  /* ---- words: the project's rows first, then any items the agent added, then stand-ins ---- */
  const NAMES = ['Maya Chen', 'Tom Okafor', 'Priya Nair', 'Leo Park', 'Ana Souza', 'Sam Reid'];
  const TIMES = ['2h ago', 'Yesterday', 'Mon', 'Mar 4', 'Last week', 'Feb 12'];
  const NUMS = ['1,280', '4.8', '$24', '98%', '12', '36'];
  const PRICES = ['$24', '$48', '$12', '$96', '$7', '$32'];
  const TAGS = ['New', 'Shared', 'Draft', 'Popular', 'Pinned', 'Beta'];
  const TAG2 = ['Design', 'Finance', 'Team', 'Docs', 'Ops', 'Growth'];
  const TEXTS = [
    'A short summary of what is inside and why it matters to the people who open it. It runs long enough to show where a line would be cut.',
    'Everything the team needs in one place, kept up to date as things change, so nobody has to ask which version is the right one.',
    'Notes from the last review, with the decisions that were made and the open questions that still need an owner this week.',
    'A plain description of the item, a little longer than a headline, so you can judge how several lines of text sit inside a card.',
    'The latest figures with a short explanation of what moved and what to look at next, written for someone with two minutes to spare.',
    'Background, steps and links, gathered so a new person can pick this up without a long conversation first.',
  ];
  const STAND = [['Weekly summary', 'Updated today', 'New'], ['Billing export', 'Updated yesterday', ''], ['Team access', '12 people', ''], ['Usage report', 'Updated Monday', '']];
  function items(K) {
    const seen = new Set(), out = [];
    const add = (it) => { const t = String((it && it.title) || '').trim(); if (t && !seen.has(t) && out.length < 8) { seen.add(t); out.push(it); } };
    // The project's own rows only (kitWords fills stand-ins when there are none), each joined to the item of the
    // same title so its longer text and other fields are kept; then the remaining items.
    const own = Array.isArray(X.items) ? X.items : [];
    const byTitle = new Map(own.map((it) => [String((it && it.title) || '').trim(), it]));
    (CX.rows && CX.rows.length ? K.w.rows : []).forEach((r) => {
      const it = byTitle.get(r[0].trim()) || {};
      add({ ...it, title: r[0], detail: r[1] || it.detail, tag: r[2] || it.tag, own: true });
    });
    own.forEach((it) => add({ ...it, own: true }));
    STAND.forEach((r) => { if (out.length < 4) add({ title: r[0], detail: r[1], tag: r[2] }); });
    return out.map((it, i) => ({
      title: String(it.title), detail: String(it.detail || TIMES[i % 6]), tag: String(it.tag || TAGS[i % 6]), tag2: TAG2[i % 6],
      number: String(it.number || NUMS[i % 6]), price: String(it.price || PRICES[i % 6]), by: String(it.by || NAMES[i % 6]), time: String(it.time || (it.own ? '' : TIMES[i % 6])),
      text: String(it.text || (i === 0 && K.w.body.length >= 110 ? K.w.body : TEXTS[i % 6])),
    }));
  }

  const safe = (v) => String(v).replace(/[^\w-]/g, '');
  const oneOf = (v, list, d) => (list.includes(v) ? v : d);
  const AN = ['photo', 'side', 'overlay', 'text', 'number', 'person', 'product', 'row'];
  const HI = ['title', 'kicker', 'meta', 'badge', 'big', 'rule'];
  const LAY = ['grid', 'two', 'masonry', 'scroller', 'stack', 'feature'];
  const LST = ['divided', 'inset', 'cards', 'table', 'avatars', 'thumbs', 'timeline'];
  const KEYS = ['anatomy', 'edge', 'hier', 'layout', 'list', 'act', 'resp', 'speed', 'density', 'meta', 'lines', 'pic', 'sel'];
  const DENS = { snug: [10, 8], regular: [20, 14], roomy: [24, 18], spacious: [32, 28] };
  const SPEEDS = { fast: 120, medium: 240, slow: 420 };

  function vars(s) {
    const K = kit(), d = DENS[s.density] || [K.sp.pad, K.sp.gap];
    return {
      '--cd-pad': d[0] + 'px', '--cd-gap': d[1] + 'px', '--cd-row': (DENS[s.density] ? Math.round(d[0] * 0.6) : K.sp.row) + 'px',
      '--cd-dur': (SPEEDS[s.speed] || K.mo.dur) + 'ms', '--cd-img': s.imgH + 'px', '--cd-scrim': s.scrim + '%', '--cd-lines': s.lines > 0 ? s.lines : 99,
    };
  }
  const cls = (s) => KEYS.map((k) => `cd-${k}-${safe(s[k])}`).join(' ');
  const root = (K, s, kind, inner, extra = '') => `<div class="kit cd cd-${kind} ${cls(s)} ${extra}" style="${kitCss(K)};${varsCss(vars(s))}">${inner}</div>`;

  /* ---- small parts ---- */
  const pal = (K) => [K.c.accent, K.c.ok, K.c.warn, K.c.bad, K.c.text2, K.c.accent];
  const mixed = (c, pct, into) => `color-mix(in oklch,${c} ${pct}%,${into})`;
  function pcss(K, i, dark) {
    const b = pal(K)[i % 6];
    return `--p1:${mixed(b, 66, K.c.page)};--p2:${dark ? mixed(b, 62, '#000') : mixed(b, 24, K.c.page)};--px:${[30, 62, 46, 76, 20, 54][i % 6]}%;--pb:${b}`;
  }
  const pic = (K, s, i, o = {}) => `<span class="cd-pic cd-pic-${oneOf(s.pic, ['wash', 'shapes', 'stripes', 'blocks', 'rings'], 'wash')}${o.ov ? ' cd-pic-ov' : ''}" style="${pcss(K, i, o.ov)}"><i class="cd-pi"></i></span>`;
  const thumb = (K, s, i, size) => `<span class="cd-th cd-pic cd-pic-${oneOf(s.pic, ['wash', 'shapes', 'stripes', 'blocks', 'rings'], 'wash')}" style="${pcss(K, i)};--sz:${size}px"><i class="cd-pi"></i></span>`;
  const av = (K, name, i, size) => `<span class="cd-av" style="${pcss(K, i + 1)};--sz:${size}px">${esc(name.split(/\s+/).map((p) => p[0]).slice(0, 2).join(''))}</span>`;
  const badge = (t) => `<span class="cd-bd">${esc(t)}</span>`;
  const bars = (n) => Array.from({ length: n }, (_, j) => `<i class="cd-sk cd-bar" style="width:${[78, 100, 62, 90][j % 4]}%"></i>`).join('');

  /* Where the actions go, as the pieces a card carries. */
  function acts(K, s, it) {
    const a = s.act, b1 = esc(K.w.action), b2 = 'Save';
    return {
      menu: a === 'menu' ? `<span class="cd-menu" aria-hidden="true">${K.icon('more', 18)}</span>` : '',
      foot: a === 'footer' || a === 'both' ? `<div class="cd-foot"><span class="cd-b">${b1}</span><span class="cd-b2">${b2}</span></div>`
        : a === 'quiet' ? `<div class="cd-foot cd-qf"><span>${esc(K.w.secondary)}</span><span>${b2}</span></div>`
        : a === 'hover' ? `<div class="cd-foot cd-hv"><span class="cd-b">${b1}</span><span class="cd-b2">${b2}</span></div>` : '',
      arrow: `<span class="cd-arw" aria-hidden="true">${K.icon('arrow', 18)}</span>`,
    };
  }
  function metaRow(K, s, it, i) {
    const t = it.time ? `<span class="cd-mt">${K.icon('calendar', 13)}${esc(it.time)}</span>` : '', p = `<span class="cd-mt">${av(K, it.by, i, 20)}${esc(it.by)}</span>`;
    const g = `<span class="cd-bd">${esc(it.tag)}</span><span class="cd-bd cd-bd2">${esc(it.tag2)}</span>`;
    const m = s.meta;
    if (m === 'time') return `<div class="cd-meta">${t}</div>`;
    if (m === 'people') return `<div class="cd-meta">${p}</div>`;
    if (m === 'tags') return `<div class="cd-meta">${g}</div>`;
    if (m === 'all') return `<div class="cd-meta">${p}${t}<span class="cd-tags">${g}</span></div>`;
    return '';
  }

  /* The title block of a card: what comes first and how the rest is ordered. */
  function words(K, s, it) {
    const t = `<h4 class="cd-t">${esc(it.title)}</h4>`, x = `<p class="cd-x">${esc(it.text)}</p>`;
    switch (oneOf(s.hier, HI, 'title')) {
      case 'kicker': return `<span class="cd-k">${esc(it.tag)}</span>${t}${x}`;
      case 'meta': return `${t}<p class="cd-mm"><span>${esc(it.detail)}</span>${it.time ? `<span>${K.icon('calendar', 12)}${esc(it.time)}</span>` : ''}</p>${x}`;
      case 'badge': return `<div class="cd-tb">${t}${badge(it.tag)}</div>${x}`;
      case 'big': return `<h4 class="cd-t cd-big">${esc(it.title)}</h4>${x}`;
      case 'rule': return `${t}<i class="cd-rule"></i>${x}`;
      default: return `${t}${x}`;
    }
  }

  /* ---- one card ---- */
  function skel(K, an) {
    const blk = (h) => `<i class="cd-sk cd-blk" style="height:${h}px"></i>`;
    if (an === 'row') return `<i class="cd-sk cd-th" style="--sz:34px"></i><span class="cd-rt">${bars(2)}</span>`;
    if (an === 'side') return `<i class="cd-sk cd-pic cd-sidepic"></i><div class="cd-body">${bars(4)}</div>`;
    if (an === 'person') return `<div class="cd-body"><i class="cd-sk cd-av" style="--sz:44px"></i>${bars(3)}</div>`;
    if (an === 'number') return `<div class="cd-body"><i class="cd-sk cd-bar" style="width:46%;height:30px"></i>${bars(2)}</div>`;
    if (an === 'text') return `<div class="cd-body">${bars(4)}</div>`;
    return `<i class="cd-sk cd-pic"></i><div class="cd-body">${bars(3)}${an === 'product' ? '<i class="cd-sk cd-bar" style="width:30%;height:16px"></i>' : ''}</div>`;
  }
  function card(K, s, it, i, o = {}) {
    const an = oneOf(s.anatomy, AN, 'photo'), A = acts(K, s, it);
    const c = ['cd-card', 'cd-a-' + an, o.on ? 'cd-on' : '', o.hov ? 'cd-hov' : '', o.load ? 'cd-loading' : ''].filter(Boolean).join(' ');
    const tick = `<span class="cd-ck" aria-hidden="true">${K.icon('check', 14)}</span>`;
    const chrome = (o.on ? tick : '') + A.menu;
    const st = o.m ? ` style="--m:${o.m}"` : '';
    let inner;
    if (o.load) inner = skel(K, an);
    else if (an === 'row') inner = `${thumb(K, s, i, 34)}<span class="cd-rt"><b class="cd-t">${esc(it.title)}</b><span class="cd-d">${esc(it.detail)}</span></span>${badge(it.tag)}${s.act === 'menu' ? '' : s.act === 'footer' || s.act === 'both' ? '<span class="cd-b cd-bs">' + esc(K.w.action) + '</span>' : s.act === 'hover' ? '<span class="cd-b cd-bs cd-hv">' + esc(K.w.action) + '</span>' : s.act === 'quiet' ? '<span class="cd-ql">' + esc(K.w.secondary) + '</span>' : ''}${A.arrow}`;
    else if (an === 'overlay') inner = `${pic(K, s, i, { ov: 1 })}<div class="cd-ovt"><span class="cd-bd cd-bdo">${esc(it.tag)}</span><h4 class="cd-t">${esc(it.title)}</h4><p class="cd-d">${esc(it.detail)}</p></div>${A.foot}${A.arrow}`;
    else if (an === 'side') inner = `${pic(K, s, i)}<div class="cd-body">${words(K, s, it)}${metaRow(K, s, it, i)}${A.foot}</div>${A.arrow}`;
    else if (an === 'number') inner = `<div class="cd-body"><span class="cd-n">${esc(it.number)}</span><h4 class="cd-t">${esc(it.title)}</h4><p class="cd-d">${esc(it.detail)}</p><span class="cd-spark" style="${pcss(K, i)}">${[40, 62, 48, 80, 66, 92].map((h) => `<i style="height:${h}%"></i>`).join('')}</span>${metaRow(K, s, it, i)}${A.foot}</div>${A.arrow}`;
    else if (an === 'person') inner = `<div class="cd-body cd-pn">${av(K, it.by, i, 48)}<div class="cd-who"><h4 class="cd-t">${esc(it.by)}</h4><p class="cd-d">${esc(it.title)}</p></div>${badge(it.tag)}<p class="cd-x">${esc(it.text)}</p>${metaRow(K, s, it, i)}${A.foot}</div>${A.arrow}`;
    else if (an === 'product') inner = `${pic(K, s, i)}<div class="cd-body">${words(K, s, it)}<div class="cd-price"><b>${esc(it.price)}</b><span class="cd-b cd-bs">Add</span></div>${metaRow(K, s, it, i)}</div>${A.foot}${A.arrow}`;
    else if (an === 'text') inner = `<div class="cd-body">${words(K, s, it)}${metaRow(K, s, it, i)}</div>${A.foot}${A.arrow}`;
    else inner = `${pic(K, s, i)}<div class="cd-body">${words(K, s, it)}${metaRow(K, s, it, i)}</div>${A.foot}${A.arrow}`;
    return `<div class="${c}" data-i="${i}"${st}>${inner}${chrome}</div>`;
  }

  /* ---- a collection of cards ---- */
  const MAS = [1, 0.62, 1.25, 0.82], CUT = [1, 0.55, 0.8, 0.4];
  function collection(K, s, its, o = {}) {
    const lay = oneOf(s.layout, LAY, 'grid'), on = o.on || [1];
    const cards = its.slice(0, o.n || 6).map((it, i) => {
      const t = lay === 'masonry' ? Object.assign({}, it, { text: it.text.slice(0, Math.round(it.text.length * CUT[i % 4])) }) : it;
      return card(K, s, t, i, { on: on.includes(i), hov: o.hov === i, load: o.load, m: lay === 'masonry' ? MAS[i % 4] : 0 });
    });
    return `<div class="cd-col cd-lay-${lay}">${cards.join('')}</div>`;
  }

  /* ---- a list ---- */
  function rowsOf(K, s, its, o) {
    const n = o.n || 4, kind = oneOf(s.list, LST, 'divided'), R = its.slice(0, n);
    const h = (i) => (o.hov === i ? ' cd-hov' : '');
    const chev = `<span class="cd-chev">${K.icon('chevron', 16)}</span>`;
    const end = o.load ? '' : s.act === 'menu' ? `<span class="cd-menu cd-mi">${K.icon('more', 16)}</span>` : s.act === 'whole' || s.act === 'both' ? chev : '';
    if (o.load) return `<ul class="cd-ls cd-ls-${kind}">${R.map(() => `<li><i class="cd-sk cd-th" style="--sz:34px"></i><span class="cd-rt">${bars(2)}</span></li>`).join('')}</ul>`;
    const li = (it, i) => {
      switch (kind) {
        case 'table': return `<li class="${h(i).trim()}"><span class="cd-c1 cd-t">${esc(it.title)}</span><span class="cd-c2">${esc(it.detail)}</span><span class="cd-c3">${badge(it.tag)}</span><span class="cd-c4">${esc(it.time)}</span>${end}</li>`;
        case 'avatars': return `<li class="${h(i).trim()}">${av(K, it.by, i, 36)}<span class="cd-rt"><b class="cd-t">${esc(it.title)}</b><span class="cd-d">${esc(it.by)} · ${esc(it.detail)}</span></span><span class="cd-time">${esc(it.time)}</span>${end}</li>`;
        case 'thumbs': return `<li class="${h(i).trim()}">${thumb(K, s, i, 46)}<span class="cd-rt"><b class="cd-t">${esc(it.title)}</b><span class="cd-d">${esc(it.detail)}</span></span>${end || chev}</li>`;
        case 'timeline': return `<li class="${h(i).trim()}"><span class="cd-time">${esc(it.time)}</span><i class="cd-dot"></i><span class="cd-rt"><b class="cd-t">${esc(it.title)}</b><span class="cd-d">${esc(it.detail)}</span></span>${end}</li>`;
        default: return `<li class="${h(i).trim()}"><span class="cd-rt"><b class="cd-t">${esc(it.title)}</b><span class="cd-d">${esc(it.detail)}</span></span>${badge(it.tag)}${end || (kind === 'inset' ? chev : '')}</li>`;
      }
    };
    const head = kind === 'table' ? '<li class="cd-th-row"><span class="cd-c1">Name</span><span class="cd-c2">Detail</span><span class="cd-c3">Status</span><span class="cd-c4">When</span></li>' : '';
    if (kind === 'inset') {
      const a = R.slice(0, Math.ceil(R.length / 2)), b = R.slice(a.length);
      const grp = (label, l, off) => `<p class="cd-lh">${label}</p><ul class="cd-ls cd-ls-inset">${l.map((it, j) => li(it, j + off)).join('')}</ul>`;
      return grp('Today', a, 0) + (b.length ? grp('Earlier', b, a.length) : '');
    }
    return `<ul class="cd-ls cd-ls-${kind}">${head}${R.map(li).join('')}</ul>`;
  }

  /* ---- drawings for the tiles ---- */
  function wire(K, s) {
    const lay = oneOf(s.layout, LAY, 'grid'), n = { grid: 6, two: 4, masonry: 6, scroller: 4, stack: 3, feature: 5 }[lay];
    const cell = (i) => `<i class="cd-w" style="--m:${lay === 'masonry' ? MAS[i % 4] : 1}"><b></b><u></u><u></u></i>`;
    return `<div class="cd-wire cd-lay-${lay}">${Array.from({ length: n }, (_, i) => cell(i)).join('')}</div>`;
  }
  function tileOf(K, s, k, its) {
    const one = (o, i = 0, x = {}) => card(K, Object.assign({}, s, o), its[i], i, x);
    const pair = (o, x1 = {}, x2 = {}) => `<div class="cd-two">${one(o, 0, x1)}${one(o, 1, x2)}</div>`;
    switch (k) {
      case 'anatomy': return `<div class="cd-pad">${one({ hier: s.hier })}</div>`;
      case 'edge': return `<div class="cd-pad">${one({ anatomy: 'photo', act: 'footer', hier: 'title', meta: 'none' })}</div>`;
      case 'hier': return `<div class="cd-pad">${one({ anatomy: 'text', act: 'none', meta: 'none' }, 0)}</div>`;
      case 'layout': return `<div class="cd-pad">${wire(K, s)}</div>`;
      case 'list': return `<div class="cd-pad">${rowsOf(K, s, its, { n: 3 })}</div>`;
      case 'act': return `<div class="cd-pad">${one({ anatomy: ['row', 'number', 'person'].includes(s.anatomy) ? 'text' : s.anatomy === 'product' ? 'text' : s.anatomy, hier: 'title', meta: 'none', lines: 2 }, 0, { hov: s.act === 'hover' })}</div>`;
      case 'resp': return `<div class="cd-pad">${pair({ anatomy: 'photo', act: s.act === 'none' ? 'none' : 'whole', hier: 'title', meta: 'none', lines: 1 }, {}, { hov: true })}</div>`;
      case 'density': return `<div class="cd-pad">${pair({ anatomy: 'text', act: 'none', meta: 'none', lines: 1 }, { on: false }, {})}</div>`;
      case 'meta': return `<div class="cd-pad">${one({ anatomy: 'text', act: 'none', lines: 1, hier: 'title' }, 0)}</div>`;
      case 'lines': { const long = [Object.assign({}, its[0], { text: (its[0].text + ' ' + its[1].text + ' ' + its[2].text) })]; return `<div class="cd-pad">${card(K, Object.assign({}, s, { anatomy: 'text', act: 'none', meta: 'none', hier: 'title' }), long[0], 0)}</div>`; }
      case 'pic': return `<div class="cd-pad cd-pics">${[0, 1, 2].map((i) => pic(K, s, i)).join('')}${s.anatomy === 'overlay' ? '' : ''}</div>`;
      case 'sel': return `<div class="cd-pad">${pair({ anatomy: 'text', act: 'none', meta: 'none', lines: 1, hier: 'title' }, { on: true }, {})}</div>`;
      default: return `<div class="cd-pad">${one({})}</div>`;
    }
  }

  function still(s, opt = {}) {
    const K = kit(), its = items(K);
    if (opt.state) {
      const st = opt.state, o = { on: st === 'selected', hov: st === 'hover', load: st === 'loading' };
      const c = card(K, s, its[0], 0, o), rows = rowsOf(K, s, its, { n: 2, hov: st === 'hover' ? 0 : -1, load: st === 'loading' });
      return root(K, s, 'tile', `<div class="cd-pad cd-stack">${c}${rows}</div>`);
    }
    if (opt.tile) return root(K, s, 'tile', tileOf(K, s, opt.tile, its), 'cd-thumb cd-thumb-s');
    if (opt.look) return root(K, s, 'tile', `<div class="cd-pad">${collection(K, s, its, { n: 3, on: [1] })}</div>`, 'cd-thumb');
    const compare = !!opt.compare;
    return root(K, s, 'tile', `<div class="cd-pad cd-stack">${collection(K, s, its, { n: compare ? 4 : 4, on: [1] })}${rowsOf(K, s, its, { n: 3 })}</div>`);
  }

  // The preview draws the list only while the person is choosing a list style; elsewhere it shows the cards alone.
  const onLists = () => NAV.cat.cards === 'lists' && !NAV.review;
  let wasLists = false;
  function onNav() { if (onLists() !== wasLists) { wasLists = onLists(); renderStage(); } }

  function live(el, s) {
    let loading = false;
    const on = new Set([1]);
    const paint = () => {
      const K = kit(), its = items(K);
      el.innerHTML = root(K, s, 'live',
        `<div class="cd-head"><span class="cd-cap">${esc(K.w.name)}: ${its.length} items</span><button type="button" class="cd-tg" data-cd="load" aria-pressed="${loading}">Show loading shapes</button></div>`
        + `<div class="cd-section">${collection(K, s, its, { n: 6, on: [...on], load: loading })}</div>`
        + (onLists() ? `<p class="cd-cap">The same things as a list</p>${rowsOf(K, s, its, { n: 4, load: loading })}` : '')
        + `<p class="cd-sum">${esc(summary(s))}. Click a card to select it; point at one to see how it answers.</p>`);
    };
    el.onclick = (e) => {
      const t = e.target.closest('[data-cd="load"]'), c = e.target.closest('.cd-card');
      if (t) { loading = !loading; paint(); return; }
      if (c && !loading) { const i = +c.dataset.i; if (on.has(i)) on.delete(i); else on.add(i); paint(); }
    };
    paint();
  }

  /* ---- what the example page uses: only the structure of its card and list ---- */
  function scene(s) {
    const v = {}, K = kit();
    const acc = K.c.accent;
    if (s.edge === 'accent') v['--sc-cd-shadow'] = `inset 4px 0 0 0 ${acc},inset 0 0 0 1px var(--sc-line)`;
    else if (s.edge === 'top') v['--sc-cd-shadow'] = `inset 0 4px 0 0 ${acc},inset 0 0 0 1px var(--sc-line)`;
    else if (s.edge === 'borderless') { v['--sc-cd-shadow'] = '0 0 #0000'; v['--sc-cd-bg'] = 'transparent'; }
    else if (s.edge === 'filled') { v['--sc-cd-shadow'] = '0 0 #0000'; v['--sc-cd-bg'] = 'color-mix(in srgb,var(--sc-fg) 7%,transparent)'; }
    else if (s.edge === 'divided') v['--sc-cd-shadow'] = 'inset 0 0 0 1px var(--sc-line)';
    const L = { divided: ['transparent', '0 0 #0000', 'transparent', '0px', '1px', '0px'], inset: null, cards: ['transparent', '0 0 #0000', 'color-mix(in srgb,var(--sc-fg) 6%,transparent)', '8px', '0px', '10px'], table: null, avatars: null, thumbs: null, timeline: null }[s.list];
    if (L) { v['--sc-cd-list-bg'] = L[0]; v['--sc-cd-list-shadow'] = L[1]; v['--sc-cd-row-bg'] = L[2]; v['--sc-cd-row-gap'] = L[3]; v['--sc-cd-sep'] = L[4]; v['--sc-cd-row-r'] = L[5]; }
    if (s.list === 'table') { v['--sc-cd-row-pad'] = '5px'; v['--sc-cd-zebra'] = 'color-mix(in srgb,var(--sc-fg) 5%,transparent)'; }
    if (s.list === 'timeline') v['--sc-cd-rail'] = '2px';
    if (s.resp === 'lift') v['--sc-cd-lift'] = '4px';
    if (s.resp === 'outline') v['--sc-cd-hov'] = `inset 0 0 0 2px ${acc}`;
    if (s.resp === 'tint') v['--sc-cd-hov-bg'] = 'color-mix(in srgb,var(--sc-accent) 10%,var(--sc-surface))';
    return { vars: v };
  }

  /* ---- checks and the proposal ---- */
  const hexOk = (c) => /^#[0-9a-f]{6}$/i.test(String(c || ''));
  const mixHex = (a, b, t) => { const x = COLOUR.hexRgb(a), y = COLOUR.hexRgb(b); return COLOUR.rgbHex(x.map((v, i) => v * t + y[i] * (1 - t))); };
  function warn(s) {
    const out = [], K = kit();
    if (s.anatomy === 'overlay') {
      const page = hexOk(K.c.page) ? K.c.page : null;
      const bases = pal(K).filter(hexOk), alpha = (s.scrim / 100) * 0.85;
      if (page && bases.length) {
        const worst = Math.min(...bases.map((b) => COLOUR.ratio('#FFFFFF', mixHex('#000000', mixHex(b, '#000000', 0.62), alpha))));
        if (worst < 3) out.push({ k: 'scrim', t: `White words over the pictures fade into the lighter ones (about ${COLOUR.showRatio(worst)} to 1). Darken the shade under the words, or put the words below the picture.` });
        else if (worst < 4.5) out.push({ k: 'scrim', soft: true, t: `White words over the pictures are readable only on the darker ones (about ${COLOUR.showRatio(worst)} to 1). A stronger shade under the words makes it safe on every picture.` });
      } else if (s.scrim < 30) out.push({ k: 'scrim', t: 'Words laid straight on a picture can land on a light patch and vanish. Add a shade under them.' });
    }
    if (s.act === 'both') out.push({ k: 'act', t: 'The whole card opens and it also holds buttons, so one card has two things to press. People using a keyboard or a screen reader meet both, and a tap near a button can open the wrong one. Make the card a link and put the other actions in a menu, or keep the buttons and drop the card link.' });
    if (s.act === 'whole' && s.anatomy === 'product') out.push({ k: 'act', t: 'A product card has its own Add button, so making the whole card a link puts a button inside a link. Keep the button and make only the title the link.' });
    if (s.act === 'none' && s.resp !== 'none') out.push({ k: 'resp', t: 'Cards answer a pointer but nothing happens when they are pressed, so they look clickable and are not. Give them an action, or turn the response off.' });
    if (s.sel === 'tint') out.push({ k: 'sel', soft: true, t: 'A selected card is shown only by a change of colour. Some people cannot tell the two apart, so add a line, a bar or a tick as well.' });
    if (s.lines === 1 && ['photo', 'overlay', 'product', 'text', 'side'].includes(s.anatomy) && s.hier === 'big') out.push({ k: 'lines', soft: true, t: 'Cutting text to one line under a big title leaves almost nothing to read. Allow two lines or more.' });
    return out;
  }
  const N = {
    anatomy: { photo: 'a picture on top with the text underneath', side: 'a picture at the side of the text', overlay: 'text on the picture over a shade', text: 'text only', number: 'a big number with its label', person: 'a person with their role', product: 'a picture, text and price with an Add button', row: 'one compact row' },
    layout: { grid: 'a grid, three across on wide screens and fewer on narrow ones', two: 'two columns', masonry: 'staggered columns of different heights', scroller: 'a row that scrolls sideways with the next card peeking in', stack: 'one card per line', feature: 'one large card with the rest smaller beside it' },
    list: { divided: 'plain rows divided by thin lines', inset: 'rows grouped into inset sections with headings', cards: 'each row a small card with space between', table: 'compact table-like rows with a header', avatars: 'rows with a round avatar and a time', thumbs: 'rows with a small picture and a chevron', timeline: 'rows on a vertical line with times' },
    act: { footer: 'buttons in a footer row', menu: 'a menu button at the corner', whole: 'the whole card is one link, with an arrow', quiet: 'quiet text links in a footer row', hover: 'buttons that appear when the card is pointed at (also reachable by keyboard focus)', both: 'the whole card is a link and it also holds buttons', none: 'nothing to press' },
    resp: { lift: 'the card rises 4px with a deeper shadow', outline: 'a 2px accent line appears', tint: 'the fill gains a light accent wash', zoom: 'the picture grows 7% inside its frame', arrow: 'an arrow slides in and the title is underlined', none: 'no change' },
    edge: { kit: 'the surface foundation: its fill, line, corners and shadow', accent: 'the surface plus a 4px accent bar on the left', top: 'the surface plus a 3px accent bar on top', divided: 'a line only, with thin dividers between picture, text and footer', borderless: 'no fill, line or shadow, so content sits on the page', filled: 'a soft grey fill with no line or shadow' },
    hier: { title: 'title then text', kicker: 'a small accent label above the title', meta: 'a small details line under the title', badge: 'a badge beside the title', big: 'a large display-font title', rule: 'a thin rule between title and text' },
    sel: { ring: 'a 2px accent line', tint: 'an accent wash (add a second cue)', check: 'a tick badge in the corner', bar: 'a bar along the bottom', invert: 'the fill turns to the strong colour' },
    meta: { none: 'no extra details', time: 'when it changed', people: 'who it belongs to, with an avatar', tags: 'two tags', all: 'avatar, time and tags' },
  };
  function notes(s) {
    const out = [], g = (k) => (N[k] && N[k][s[k]]) || String(s[k]);
    out.push(`Card anatomy: ${g('anatomy')}. Title order: ${g('hier')}. Build it as one card component with slots (media, title, text, details, actions) so every collection uses the same parts.`);
    out.push(`Card edge: ${g('edge')}${s.edge === 'kit' ? '. Use the shared surface tokens (radius, border, shadow); do not repeat their values in the card.' : '. Everything else (radius, fill, shadow) stays from the surface tokens.'}`);
    const d = DENS[s.density];
    out.push(`Card room: ${d ? `padding ${d[0]}px and ${d[1]}px between cards` : 'padding and gap from the spacing tokens'}. Text is cut after ${s.lines > 0 ? s.lines + ' line' + (s.lines > 1 ? 's' : '') : 'no line (everything shows)'} with line-clamp; keep the full text available. Details line: ${g('meta')}.`);
    out.push(`Collection layout: ${g('layout')}. Build with CSS grid (auto-fill, minmax) or columns for staggered; ${s.layout === 'scroller' ? 'use scroll-snap and make the scroller reachable by keyboard; ' : ''}collapse to fewer columns on narrow screens.`);
    out.push(`List style: ${g('list')}. Rows are at least 44px tall on touch screens.`);
    out.push(`Actions: ${g('act')}.${s.act === 'whole' ? ' Make the title the real link and stretch it over the card, so there is a single target.' : ''}${s.act === 'hover' ? ' Also reveal them on keyboard focus within the card, and on touch screens keep them visible.' : ''}`);
    out.push(`Pointer response: ${g('resp')}, over ${SPEEDS[s.speed] ? SPEEDS[s.speed] + 'ms' : 'the motion foundation’s duration'}; use it inside @media (hover: hover) and switch it off for reduced motion.${s.act === 'none' ? ' Cards without an action should not react.' : ''}`);
    out.push(`Selected card: ${g('sel')}; mark it with aria-selected or aria-current as well. Loading: show placeholder shapes in the same layout (aria-busy on the collection), never an empty frame.`);
    if (s.anatomy === 'overlay') out.push(`Pictures: text sits over a ${s.scrim}% black shade at the bottom; keep contrast of 4.5 to 1 or better against the lightest picture.`);
    return out;
  }
  function summary(s) {
    const l = looks.find((x) => Object.keys(x.patch).every((k) => sameValue(x.patch[k], s[k])));
    return l ? l.n : `${(N.anatomy[s.anatomy] || 'Cards').replace(/^./, (c) => c.toUpperCase())}, ${(N.layout[s.layout] || 'in a grid').split(',')[0]}, ${(N.act[s.act] || '').split(',')[0]}`;
  }

  /* ---- controls ---- */
  const groups = [
    { id: 'anatomy', t: 'Card anatomy', short: 'Anatomy', sec: 'Card', why: 'What a card is built from: where the picture goes, what comes first, and what the thing is. It also sets the card’s edge, kept from Surface unless structure needs its own.',
      ctl: [ch('anatomy', 'What a card holds', [
        o('photo', 'Picture on top', 'A picture across the top, the words underneath. For things people know by sight.'),
        o('side', 'Picture at the side', 'A small picture beside the words, so more cards fit in less height.'),
        o('overlay', 'Words on the picture', 'The title sits on the picture over a darker shade. Bold, and needs a readable shade.'),
        o('text', 'Text only', 'No picture. Title and words, for notes, answers and documents.'),
        o('number', 'Big number', 'One large figure with its label and a tiny trend. For results and totals.'),
        o('person', 'Person', 'An avatar, a name and a role. For teams and contacts.'),
        o('product', 'Product with price', 'A picture, a name, a price and an Add button.'),
        o('row', 'Compact row', 'One slim line with a small picture. Many in a small space.')]),
      ch('edge', 'Card edge', [
        o('kit', 'From Surface', 'Follows the Surface studio: its fill, line, corners and shadow.'),
        o('accent', 'Colour bar at the side', 'The surface with a thick bar of the brand colour on its left edge.'),
        o('top', 'Colour bar on top', 'The surface with a bar of the brand colour along its top.'),
        o('divided', 'Divided into parts', 'A line around the card, with thin lines between picture, words and actions.'),
        o('borderless', 'No card, on the page', 'No fill, line or shadow. The content sits straight on the page.'),
        o('filled', 'Soft fill, no line', 'A gentle grey fill and nothing else. Quiet and flat.')])] },
    { id: 'hierarchy', t: 'What comes first', short: 'First', sec: 'Card', why: 'The order the eye should read the words in: the title alone, a label above it, a small details line, or a badge.',
      ctl: [ch('hier', 'Order of the words', [
        o('title', 'Title first', 'The title, then the text. Nothing in between.'),
        o('kicker', 'Label above', 'A small coloured label over the title says what kind of thing it is.'),
        o('meta', 'Details line', 'A small line under the title with the detail and when it changed.'),
        o('badge', 'Badge beside the title', 'A small pill next to the title, such as New or Draft.'),
        o('big', 'Big title', 'A large title in the display font. The text becomes secondary.'),
        o('rule', 'Line under the title', 'A thin rule separates the title from the text, like a printed entry.')])] },
    { id: 'layout', t: 'How cards are laid out', short: 'Layout', sec: 'Collection', why: 'How several cards sit together on the page.',
      ctl: [ch('layout', 'Collection layout', [
        o('grid', 'Grid', 'Cards in even columns, three across on wide screens.'),
        o('two', 'Two columns', 'Two wide cards across. Roomier, and easy to scan.'),
        o('masonry', 'Staggered columns', 'Cards of different heights fitted together with no gaps below them.'),
        o('scroller', 'Sideways scroller', 'One row that scrolls sideways, the next card peeking in.'),
        o('stack', 'One per line', 'Cards stacked in a single column, as in a feed.'),
        o('feature', 'One big, the rest small', 'The first card is twice as wide to give it the lead.')])] },
    { id: 'lists', t: 'List style', short: 'Lists', sec: 'Collection', why: 'How a plain list of the same things reads when cards are too much.',
      ctl: [ch('list', 'Style of a list', [
        o('divided', 'Plain divided rows', 'Rows split by thin lines with no box around them.'),
        o('inset', 'Grouped sections', 'Rows grouped into rounded sections with a small heading, as on a phone.'),
        o('cards', 'Each row a card', 'Every row a small separate card with space between.'),
        o('table', 'Compact table', 'Slim rows with columns and a header, for scanning many.'),
        o('avatars', 'With avatars', 'A round picture of the person on each row, and the time at the end.'),
        o('thumbs', 'With thumbnails', 'A small picture at the start of every row.'),
        o('timeline', 'Timeline', 'Rows hung on a vertical line, with the time beside each.')])] },
    { id: 'actions', t: 'Where the actions go', short: 'Actions', sec: 'Behaviour', why: 'How a person does something with a card. One clear way is better than several.',
      ctl: [ch('act', 'Actions', [
        o('footer', 'Buttons at the bottom', 'A main button and a quieter one in a row under the words.'),
        o('menu', 'Menu at the corner', 'A small three-dot button in the corner holds everything.'),
        o('whole', 'The whole card is the link', 'Pressing anywhere opens it. An arrow shows it is a link.'),
        o('quiet', 'Quiet links', 'Plain coloured words at the bottom, no button shapes.'),
        o('hover', 'Appear when pointed at', 'Buttons stay hidden until the pointer arrives, so cards look calm.'),
        o('both', 'Whole card plus buttons', 'The card opens and also holds buttons. Common, and risky.'),
        o('none', 'Nothing to press', 'The card only shows information.')])] },
    { id: 'pointer', t: 'When the pointer arrives', short: 'Pointer', sec: 'Behaviour', why: 'How a card answers a pointer resting on it. A response promises that pressing does something.',
      ctl: [ch('resp', 'Response', [
        o('lift', 'Lifts', 'The card rises a little and its shadow deepens.'),
        o('outline', 'Outline appears', 'A clear line in the brand colour draws round the card.'),
        o('tint', 'Tint', 'The fill takes on a faint wash of the brand colour.'),
        o('zoom', 'Picture grows', 'The picture swells slightly inside its frame.'),
        o('arrow', 'Arrow slides in', 'An arrow glides in and the title is underlined.'),
        o('none', 'No response', 'Nothing changes. Right for cards that are not pressed.')]),
      ch('speed', 'How quickly', [
        o('kit', 'From Motion', 'Follows the Motion studio’s timing.'),
        o('fast', 'Quick', '120 milliseconds. Almost instant.'),
        o('medium', 'Steady', '240 milliseconds. The usual.'),
        o('slow', 'Slow', '420 milliseconds. Deliberate and soft.')])] },
    { id: 'density', extra: 1, t: 'Room in cards', short: 'Room', sec: 'Details', why: 'How much space sits inside each card and between cards.',
      ctl: [ch('density', 'Room', [
        o('kit', 'From Spacing', 'Follows the Spacing studio’s padding and gaps.'),
        o('snug', 'Snug', '10px inside, 8px between. Fits the most.'),
        o('regular', 'Regular', '20px inside, 14px between. Balanced.'),
        o('roomy', 'Roomy', '24px inside, 18px between. Calm.'),
        o('spacious', 'Spacious', '32px inside, 28px between. Few cards, lots of air.')])] },
    { id: 'details', extra: 2, t: 'Details and length', short: 'Details', sec: 'Details', why: 'The small facts on a card, and how many lines of text show before the rest is cut.',
      ctl: [ch('meta', 'Small facts', [
        o('none', 'None', 'Only the title and words.'),
        o('time', 'When', 'A small clock line says when it changed.'),
        o('people', 'Who', 'A small avatar and name say who it belongs to.'),
        o('tags', 'Tags', 'Two small pills say what it is about.'),
        o('all', 'Avatar, time and tags', 'All three in one tidy row.')]),
      ch('lines', 'Lines of text', [
        o(1, 'One line', 'Cut after one line. Cards stay short and even.'),
        o(2, 'Two lines', 'A short taste of the text.'),
        o(3, 'Three lines', 'Enough to get the point.'),
        o(4, 'Four lines', 'A fuller summary.'),
        o(0, 'Show all', 'Never cut. Cards grow to fit.')])] },
    { id: 'pictures', extra: 3, t: 'Pictures', short: 'Pictures', sec: 'Details', why: 'What the drawn pictures look like. They are made in code from the palette, so they always match.',
      ctl: [ch('pic', 'Picture style', [
        o('wash', 'Colour wash', 'A smooth blend from one colour to a lighter one.'),
        o('shapes', 'Shapes', 'A circle and a tilted square on a soft ground.'),
        o('stripes', 'Stripes', 'Bold diagonal bands of two colours.'),
        o('blocks', 'Blocks', 'Flat blocks of colour like a poster.'),
        o('rings', 'Rings', 'Rings of colour spreading from a corner.')]),
      rg('imgH', 'Picture height', 48, 200, 4, 'px', 'How tall the picture is when it sits on top.'),
      rg('scrim', 'Shade under words', 0, 90, 5, '%', 'How dark the shade is behind words on a picture.', { show: (s) => s.anatomy === 'overlay' })] },
    { id: 'selected', extra: 4, t: 'Selected card', short: 'Selected', sec: 'Details', why: 'How a card shows it is chosen. It should never rely on colour alone.',
      ctl: [ch('sel', 'Selected looks like', [
        o('ring', 'Outline', 'A clear line in the brand colour round the card.'),
        o('tint', 'Tint', 'A wash of the brand colour. Weak on its own.'),
        o('check', 'Tick in the corner', 'A small round tick badge, plus a thin line.'),
        o('bar', 'Bar along the bottom', 'A thick bar of the brand colour under the card.'),
        o('invert', 'Filled', 'The whole card turns to the strong colour.')])] },
  ];

  const TILES = { speed: null };
  const defaults = { anatomy: 'photo', edge: 'kit', hier: 'title', layout: 'grid', list: 'divided', act: 'whole', resp: 'lift', speed: 'kit', density: 'kit', meta: 'none', lines: 2, pic: 'wash', imgH: 96, scrim: 55, sel: 'ring' };
  const L = (id, n, d, p) => ({ id, n, d, patch: Object.assign({}, defaults, p) });
  const looks = [
    L('quiet', 'Quiet product', 'Picture cards in a plain grid, the whole card opens, a small lift when pointed at.', {}),
    L('editorial', 'Editorial features', 'Big pictures with the title on them, one story leading, no box round anything.', { anatomy: 'overlay', edge: 'borderless', hier: 'big', layout: 'feature', list: 'timeline', act: 'quiet', resp: 'zoom', density: 'roomy', lines: 3, pic: 'shapes', imgH: 120, sel: 'bar', meta: 'time' }),
    L('shop', 'Shop shelf', 'Product cards with a price and an Add button, in a row that scrolls sideways.', { anatomy: 'product', hier: 'badge', layout: 'scroller', list: 'thumbs', act: 'footer', resp: 'lift', density: 'regular', pic: 'blocks', sel: 'check', lines: 1 }),
    L('tool', 'Dense tool rows', 'Slim rows in a table, a menu on each, a quiet tint when pointed at. Made to scan all day.', { anatomy: 'row', edge: 'divided', layout: 'stack', list: 'table', act: 'menu', resp: 'tint', density: 'snug', lines: 1, pic: 'blocks', sel: 'bar' }),
    L('numbers', 'Number tiles', 'Big figures with a label, a colour bar down the side, two across. For results at a glance.', { anatomy: 'number', edge: 'accent', hier: 'kicker', layout: 'two', list: 'inset', act: 'whole', resp: 'outline', density: 'regular', sel: 'ring', meta: 'time' }),
    L('team', 'Team directory', 'Person cards on a soft fill, actions that appear when pointed at, people in the list.', { anatomy: 'person', edge: 'filled', hier: 'meta', layout: 'grid', list: 'avatars', act: 'hover', resp: 'outline', meta: 'people', lines: 2, sel: 'check' }),
    L('playful', 'Playful tiles', 'Staggered colourful cards with rings, a colour bar on top and a corner menu.', { anatomy: 'photo', edge: 'top', hier: 'badge', layout: 'masonry', list: 'cards', act: 'menu', resp: 'lift', density: 'roomy', pic: 'rings', imgH: 108, sel: 'check', meta: 'tags' }),
    L('feed', 'Social feed', 'One card per line, a picture at the side, who and when under each, quiet links.', { anatomy: 'side', edge: 'divided', hier: 'meta', layout: 'stack', list: 'avatars', act: 'quiet', resp: 'none', density: 'regular', meta: 'all', lines: 3, pic: 'shapes', sel: 'bar' }),
  ];

  const clamp = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
  /* A value the page does not know (added later through MORE) is kept: it rides on a class and draws as the nearest known one. */
  function fix(s) {
    ['anatomy', 'edge', 'hier', 'layout', 'list', 'act', 'resp', 'speed', 'density', 'meta', 'pic', 'sel'].forEach((k) => { if (typeof s[k] !== 'string' || !s[k]) s[k] = defaults[k]; });
    s.lines = Math.round(clamp(+s.lines, 0, 8, 2));
    s.imgH = Math.round(clamp(s.imgH, 48, 200, 96));
    s.scrim = Math.round(clamp(s.scrim, 0, 90, 55));
  }

  STUDIO.add({
    id: 'cards', ground: true, name: 'Cards',
    title: () => 'cards and lists',
    defaults, today: X.today || {}, measured: !!X.measured,
    groups, keep: [], looks,
    fix, vars, still, live, scene, warn, notes, summary, onNav,
    tile: (c) => (c.k in TILES ? TILES[c.k] : {}),
    tall: () => true,
    states: [['rest', 'At rest'], ['hover', 'Pointed at'], ['selected', 'Selected'], ['loading', 'Loading']],
    reach: [
      ['system', 'The shared card and list components', 'Change the card and list components every collection is built from, so all of them follow.'],
      ['one', 'Only the collections shown', 'Change just the cards and lists drawn here and leave the other collections alone.'],
    ],
  });
}
