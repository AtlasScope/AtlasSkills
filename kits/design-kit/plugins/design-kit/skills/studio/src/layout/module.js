/* ===== Layout module: how a whole page is arranged, drawn as real miniature pages on a computer and on a phone =====
   Spacing owns sizes (padding, gaps, widths); this studio owns arrangement: the kind of page, the grid, the top of the
   page, the rhythm of sections and what happens on a phone. Everything is drawn with the kit (colours, fonts, corners)
   in em units, so the same page scales to a tile, a look card, a comparison or the working preview. One em is 16px of
   the real page: a computer page is 72em wide, a phone 24em. */
{
  const X = Object.assign({ measured: false, today: {}, drop: [], words: {} }, P.layout || {});
  const WX = X.words && typeof X.words === 'object' ? X.words : {};

  /* ---- the choices ---- */
  const PATTERNS = [
    ['column', 'One centred column', 'A single column in the middle with sections stacked below each other. The easiest page to read.'],
    ['sidebar', 'Sidebar and content', 'A menu down the left side and the page beside it. For sites with many places to go.'],
    ['aside', 'Content with a side panel', 'A header, the main reading on the left and a narrower panel on the right for the action.'],
    ['split', 'Split screen', 'Two halves, words on one side and a picture on the other. One idea, one action.'],
    ['dashboard', 'Dashboard grid', 'Numbers on top, a chart and a list below, laid out as blocks on a grid.'],
    ['magazine', 'Magazine', 'A masthead, one big lead story and smaller stories beside and below it.'],
    ['shell', 'App with a toolbar', 'A toolbar across the top, icons down the side and the work in the middle.'],
  ];
  const HEROES = [
    ['split', 'Words left, picture right', 'The headline and action on the left, a picture on the right. The usual first screen.'],
    ['flip', 'Picture left, words right', 'The picture leads and the words follow. Puts the picture first on every screen size.'],
    ['center', 'Centred', 'Headline, text and action in the middle with a picture underneath. Calm and formal.'],
    ['over', 'Words over a big picture', 'One full-width picture with the words laid on top. Bold and atmospheric.'],
    ['stack', 'Words, then a wide picture', 'The words across the top and a wide picture below them.'],
    ['asym', 'Big headline, small column', 'An oversized headline with a narrow column of text and action beside it. Editorial.'],
    ['plain', 'Words only', 'No picture, just a headline, text and action. Fastest to read.'],
  ];
  const RHYTHMS = [
    ['open', 'Open space only', 'Sections are told apart by empty space and nothing else.'],
    ['lines', 'Lines between', 'A thin line between sections, so each one has a clear start.'],
    ['bands', 'Alternating bands', 'Every other section sits on a tinted band, like stripes down the page.'],
    ['cards', 'Each section a card', 'Every section is a raised card with a border, floating on the page.'],
    ['alt', 'Zig-zag', 'Pictures swap sides from one section to the next, so the eye moves down the page.'],
    ['full', 'Bold colour bands', 'Whole-width sections in strong colours. Loud, with an obvious end to each part.'],
  ];
  const PHONES = [
    ['stack', 'Everything stacks', 'Columns become one column, in the same order. The menu folds into a button.'],
    ['tabs', 'Tab bar at the bottom', 'The main places move to a bar at the bottom, where a thumb reaches.'],
    ['menu', 'Menu slides in', 'The side menu hides and slides in from the left when asked for.'],
    ['first', 'Key part moves first', 'The picture, panel or action that matters most moves to the top.'],
    ['scroll', 'Cards scroll sideways', 'Rows of cards become a strip you swipe across, so the page stays short.'],
    ['two', 'Two across', 'Cards and numbers stay two to a row instead of one, so the page is shorter.'],
    ['pin', 'Action pinned to the bottom', 'The main action stays at the bottom of the screen however far you scroll.'],
    ['shrink', 'Squeeze the computer page', 'The computer layout shrunk to fit. Nothing moves, and everything gets tiny.'],
  ];
  const HEADS = [
    ['stays', 'Stays at the top', 'The header follows you down the page, so the menu is always one tap away.'],
    ['scrolls', 'Scrolls away', 'The header leaves with the page and returns at the top, giving content the whole screen.'],
    ['shrinks', 'Shrinks as you scroll', 'Full size at the top, then a slim bar once you move down.'],
    ['float', 'Floating bar', 'A rounded bar that hovers over the page, set in from the edges.'],
  ];
  const FOOTS = [
    ['none', 'No footer', 'The page just ends after the last section.'],
    ['line', 'One simple line', 'The name and a few links on a single line.'],
    ['columns', 'Several columns', 'Links in tidy groups under the name.'],
    ['big', 'Big footer with sign-up', 'A closing call to action, then the full set of link columns.'],
  ];
  const HALIGN = [['left', 'Left', 'Headings start at the left edge, in line with the text under them.'], ['center', 'Centred', 'Headings sit in the middle of the section. Formal, best with short text.']];
  const MAXW = [560, 720, 800, 960, 1120, 1280];
  const COLS = [['free', 'No fixed grid', 'Blocks take the width their content needs, with nothing lining up between sections.'], [4, '4 columns', 'Few, wide columns. Layouts stay simple.'], [6, '6 columns', 'Splits cleanly into halves and thirds.'], [8, '8 columns', 'Halves and quarters. Thirds do not divide evenly.'], [12, '12 columns', 'The common choice. Halves, thirds, quarters and sixths all fit.'], [16, '16 columns', 'Very fine control for dense tools. More columns to keep track of.']];
  const GUTS = [8, 20, 24, 32, 40, 48];
  const SHOWS = [['both', 'Both', 'The computer and the phone side by side.'], ['computer', 'Computer', 'Only the computer page, as large as it fits.'], ['phone', 'Phone', 'Only the phone, as large as it fits.']];
  const ids = (a) => a.map((x) => x[0]);
  const named = (a, v) => (a.find((x) => sameValue(x[0], v)) || a[0]);

  /* ---- numbers ---- */
  const lim = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
  const em = (px) => +(px / 16).toFixed(3) + 'em';
  const gutPx = (s, K) => (s.gutter === 'kit' ? K.sp.gap : s.gutter);
  const widthPx = (s) => { if (s.maxw === 'full') return 99999; if (s.maxw !== 'kit') return s.maxw; const sp = shared('spacing'); return (sp && sp.maxw) || 880; };
  const colsOf = (s) => (s.cols === 'free' ? 12 : s.cols);
  /* Share a row of blocks across the columns with no gap left over (largest remainder, never less than one column). */
  function alloc(w, c) {
    const t = w.reduce((a, b) => a + b, 0), raw = w.map((x) => x * c / t), out = raw.map((x) => Math.max(1, Math.floor(x)));
    let left = c - out.reduce((a, b) => a + b, 0);
    const order = raw.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0]);
    for (let k = 0; left > 0; k = (k + 1) % order.length) { out[order[k][1]]++; left--; }
    while (left < 0) { out[out.indexOf(Math.max(...out))]--; left++; }
    return out;
  }
  /* The widest paragraph the page would run, in px, for the line-length check. */
  function textPx(s) {
    const mw = Math.min(widthPx(s), 1280) - 80, p = s.pattern, share = (s.share || 46) / 100;
    if (p === 'sidebar') return Math.min(widthPx(s), 1280 - s.side) - 80 - 0;
    if (p === 'aside') return mw * 2 / 3;
    if (p === 'magazine') return mw * 7 / 12;
    if (p === 'split') return 576 - 64;
    if (p === 'dashboard' || p === 'shell') return 0;
    const hero = { split: mw * share, flip: mw * (1 - share), center: 576, over: 544, stack: mw, asym: mw * 5 / 12, plain: 576 }[s.hero] || mw;
    return Math.max(hero, mw * 5 / 12);
  }

  /* ---- drawing context: the kit, the project's words and the dimensions of each device ---- */
  const NAVIC = ['home', 'folder', 'chat', 'settings', 'user'], RIC = ['calendar', 'download', 'user', 'settings'], TABIC = ['home', 'search', 'bell', 'user'];
  function ctx(s) {
    const K = kit(), w = K.w, gut = gutPx(s, K), free = s.cols === 'free', gd = s.guides === 'on' && !free;
    const nav = (WX.nav && WX.nav.length ? WX.nav.map(String) : [...w.links, 'Settings']).slice(0, 5);
    const stats = (WX.stats && WX.stats.length ? WX.stats : [['Active', '1,284'], ['New today', '46'], ['Pending', '12'], ['Resolved', '98%']]).slice(0, 4).map((r) => [String(r[0]), String(r[1])]);
    const sect = WX.sections && WX.sections.length >= 3 ? WX.sections.map(String) : ['What is inside', 'How it works', 'Ready when you are'];
    const foot = (WX.footer && WX.footer.length ? WX.footer.map(String) : [...w.links.slice(0, 3), 'Terms', 'Privacy', 'Contact']).slice(0, 6);
    return {
      s, K, w, nav, stats, sect, foot,
      dk: { phone: false, c: colsOf(s), free, gut, edge: 2.5, guides: gd },
      dp: { phone: true, c: 4, free: false, gut: Math.min(gut, 16), edge: 1.1, guides: gd },
    };
  }
  const ic = (Q, name, px) => `<span class="k-ic ly-ic">${Q.K.icon(name, px || 18)}</span>`;
  const btn = (Q, t, cls) => `<span class="ly-btn${cls ? ' ' + cls : ''}">${esc(t)}</span>`;
  const pic = (cls) => `<div class="ly-pic${cls ? ' ' + cls : ''}"><i></i><i></i><b></b></div>`;
  const bars = (n) => Array.from({ length: n }, (_, i) => `<span class="k-bar" style="width:${i === n - 1 ? 58 : 100 - (i % 2) * 8}%"></span>`).join('');
  const guides = (d) => `<div class="ly-gd">${'<i></i>'.repeat(d.c)}</div>`;
  /* A row of blocks across the grid. items: [weight, html, class] */
  function gr(d, items, cls) {
    const sp = alloc(items.map((i) => i[0]), d.c);
    return `<div class="ly-g${d.free ? ' ly-free' : ''}${cls ? ' ' + cls : ''}" style="--c:${d.c};--gut:${em(d.gut)}">${d.guides ? guides(d) : ''}`
      + items.map((it, i) => `<div class="${it[2] || ''}" style="${d.free ? `flex:${(it[0] * (1 + ((i * 7) % 5 - 2) * 0.16)).toFixed(2)} 1 0` : `grid-column:span ${sp[i]}`}">${it[1]}</div>`).join('') + '</div>';
  }

  /* ---- parts of a page ---- */
  function hdr(Q, d, o = {}) {
    const s = Q.s, w = Q.w;
    if (d.phone) {
      const right = s.phone === 'tabs' ? ic(Q, 'search', 16) : '<span class="ly-burger"><i></i><i></i><i></i></span>';
      return `<header class="ly-hd ly-h-${s.head}${o.peek ? ' ly-small' : ''}"><div class="ly-hi"><b class="ly-brand">${esc(w.name)}</b><span class="ly-sp"></span>${right}</div></header>`;
    }
    const links = w.links.slice(0, 4).map((l) => `<span>${esc(l)}</span>`).join('');
    return `<header class="ly-hd ly-h-${s.head}${o.peek ? ' ly-small' : ''}"><div class="ly-hi">${o.slim ? `<b class="ly-ttl">${esc(w.rows[0][0])}</b>` : `<b class="ly-brand">${esc(w.name)}</b><nav class="ly-nav">${links}</nav>`}<span class="ly-sp"></span>${btn(Q, w.action, 'ly-sm')}</div></header>`;
  }
  function words(Q, o = {}) {
    const w = Q.w;
    return `<div class="ly-wd">${w.eyebrow ? `<p class="ly-eb">${esc(w.eyebrow)}</p>` : ''}<div class="ly-h">${esc(w.headline)}</div><p class="ly-p">${esc(w.body)}</p><div class="ly-cta">${btn(Q, w.action)}<span class="ly-lnk">${esc(w.secondary)} &rarr;</span></div></div>`;
  }
  function hero(Q, d) {
    const s = Q.s, h = s.hero, W = words(Q), share = s.share;
    if (d.phone) {
      const top = h === 'flip' || (s.phone === 'first' && h !== 'over' && h !== 'plain' && h !== 'asym');
      if (h === 'plain') return `<div class="ly-hero ly-hp">${W}</div>`;
      if (h === 'over') return `<div class="ly-hero"><div class="ly-over">${pic('ly-pfill')}<div class="ly-ovt">${W}</div></div></div>`;
      const p = pic(h === 'asym' ? 'ly-sq' : 'ly-band');
      return `<div class="ly-hero ly-hh-${h}">${top ? p + W : W + p}</div>`;
    }
    if (h === 'split') return `<div class="ly-hero">${gr(d, [[share, W, 'ly-mid'], [100 - share, pic('ly-fill')]])}</div>`;
    if (h === 'flip') return `<div class="ly-hero">${gr(d, [[100 - share, pic('ly-fill')], [share, W, 'ly-mid']])}</div>`;
    if (h === 'center') return `<div class="ly-hero ly-hh-center">${W}${pic('ly-band')}</div>`;
    if (h === 'over') return `<div class="ly-hero"><div class="ly-over">${pic('ly-pfill')}<div class="ly-ovt">${W}</div></div></div>`;
    if (h === 'stack') return `<div class="ly-hero">${W}${pic('ly-band')}</div>`;
    if (h === 'asym') return `<div class="ly-hero ly-hh-asym">${gr(d, [[7, `<div class="ly-h">${esc(Q.w.headline)}</div>`], [5, `${pic('ly-mini')}<p class="ly-p">${esc(Q.w.body)}</p><div class="ly-cta">${btn(Q, Q.w.action)}</div>`, 'ly-col']])}</div>`;
    return `<div class="ly-hero ly-hh-plain">${W}</div>`;
  }
  const card = (Q, r, i) => `<div class="ly-card"><span class="ly-tag">${ic(Q, RIC[i % RIC.length], 16)}</span><b>${esc(r[0])}</b><span class="ly-mt">${esc(r[1] || r[0])}</span><span class="k-bar"></span></div>`;
  /* Feature cards: on a phone they stack, sit two across or slide sideways. */
  function feats(Q, d, n) {
    const rows = Q.w.rows.slice(0, n);
    if (d.phone) return `<div class="ly-fs ly-fs-${Q.s.phone === 'two' || Q.s.phone === 'scroll' ? Q.s.phone : 'one'}">${rows.map((r, i) => card(Q, r, i)).join('')}</div>`;
    return gr(d, rows.map((r, i) => [1, card(Q, r, i)]));
  }
  const heading = (Q, t) => `<div class="ly-sh">${esc(t)}</div>`;
  function secs(Q, d, parts = ['s1', 's2', 's3']) {
    const s = Q.s, w = Q.w, alt = s.rhythm === 'alt', n = d.phone ? 3 : 3;
    const story = `<div class="ly-st">${heading(Q, Q.sect[1])}<p class="ly-p">${esc(w.body)}</p><span class="ly-lnk">${esc(w.secondary)} &rarr;</span></div>`;
    const cta = `<div class="ly-st ly-ctab">${heading(Q, Q.sect[2])}<div class="ly-cta">${btn(Q, w.action)}<span class="ly-lnk">${esc(w.secondary)} &rarr;</span></div></div>`;
    const row = (t, p, rev) => (d.phone ? t + p : gr(d, rev ? [[7, p], [5, t, 'ly-mid']] : [[5, t, 'ly-mid'], [7, p]]));
    const all = {
      s1: `<div class="ly-fh">${heading(Q, Q.sect[0])}</div>${feats(Q, d, n)}`,
      s2: row(story, pic('ly-fill'), alt),
      s3: alt ? row(cta, pic('ly-fill'), false) : cta,
    };
    return `<div class="ly-secs ly-r-${s.rhythm}">${parts.map((k) => `<section class="ly-sec ly-${k}"><div class="ly-in">${all[k]}</div></section>`).join('')}</div>`;
  }
  function foot(Q, d, o = {}) {
    const s = Q.s, w = Q.w, f = s.foot;
    if (f === 'none') return '';
    const links = (a) => a.map((l) => `<span>${esc(l)}</span>`).join('');
    if (f === 'line') return `<footer class="ly-ft ly-f-line"><div class="ly-in"><span>&copy; ${esc(w.name)}</span><span class="ly-sp"></span>${links(Q.foot.slice(0, d.phone ? 2 : 4))}</div></footer>`;
    const cols = [Q.foot.slice(0, 2), Q.foot.slice(2, 4), Q.foot.slice(4, 6)].map((c, i) => `<ul><li class="ly-ch">${esc(Q.nav[i] || w.name)}</li>${c.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`).join('');
    const top = f === 'big' ? `<div class="ly-fbig"><div class="ly-sh">${esc(Q.sect[2])}</div><div class="ly-fform"><span class="ly-field">${esc(w.placeholder || w.field)}</span>${btn(Q, w.action)}</div></div>` : '';
    return `<footer class="ly-ft ly-f-${f}"><div class="ly-in">${top}<div class="ly-fcols"><b class="ly-brand">${esc(w.name)}</b>${cols}</div></div></footer>`;
  }
  const aside = (Q) => `<div class="ly-as"><div class="ly-card ly-panel"><span class="ly-lab">${esc(Q.w.field)}</span><span class="ly-field">${esc(Q.w.placeholder) || '&nbsp;'}</span><span class="ly-hint">${esc(Q.w.hint)}</span>${btn(Q, Q.w.action, 'ly-full')}</div>`
    + `<ul class="ly-lk">${Q.w.links.slice(0, 4).map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div>`;
  const rowsList = (Q, n) => `<ul class="ly-rows">${Q.w.rows.slice(0, n).map((r, i) => `<li>${ic(Q, RIC[i % RIC.length], 16)}<b>${esc(r[0])}</b><span class="ly-mt">${esc(r[1] || '')}</span>${r[2] ? `<span class="ly-pill">${esc(r[2])}</span>` : ''}</li>`).join('')}</ul>`;
  const stat = (r) => `<div class="ly-card ly-stat"><span class="ly-mt">${esc(r[0])}</span><b>${esc(r[1])}</b></div>`;
  const chart = () => `<div class="ly-card ly-chart"><span class="ly-bars">${[38, 62, 48, 80, 58, 92, 70, 54].map((h) => `<i style="height:${h}%"></i>`).join('')}</span></div>`;
  const story = (Q, r, big) => `<div class="ly-sty">${pic(big ? 'ly-lead' : 'ly-thumb')}<div>${big ? `<span class="ly-pill">${esc(r[2] || Q.w.eyebrow || Q.w.name)}</span>` : ''}<b class="${big ? 'ly-h' : ''}">${esc(big ? Q.w.headline : r[0])}</b><span class="ly-mt">${esc(big ? Q.w.body : r[1] || '')}</span></div></div>`;
  const sub = (Q) => `<div class="ly-sub"><div><b>${esc(Q.sect[2])}</b><span class="ly-mt">${esc(Q.w.hint)}</span></div><span class="ly-field">${esc(Q.w.placeholder || Q.w.field)}</span>${btn(Q, Q.w.action)}</div>`;

  /* ---- a whole page, per kind ---- */
  function deskBody(Q, d, o = {}) {
    const s = Q.s, w = Q.w, has = (k) => !o.parts || o.parts.includes(k), P = s.pattern;
    const head = has('hdr') ? hdr(Q, d, { peek: o.peek, slim: P === 'sidebar' }) : '';
    const ft = has('foot') ? foot(Q, d) : '';
    if (P === 'split') {
      return `<div class="ly-spl"><div class="ly-spw"><b class="ly-brand">${esc(w.name)}</b><div class="ly-spm">${words(Q)}<div class="ly-spf"><span class="ly-field">${esc(w.placeholder || w.field)}</span></div></div><span class="ly-mt">${esc(w.hint)}</span></div>${pic('ly-pfill ly-spp')}</div>`;
    }
    if (P === 'shell') {
      const rail = NAVIC.map((n, i) => `<span class="${i === 0 ? 'on' : ''}">${ic(Q, n, 18)}</span>`).join('');
      return `<div class="ly-tb"><b class="ly-brand">${esc(w.name)}</b><span class="ly-field ly-srch">${ic(Q, 'search', 14)}${esc(w.placeholder || 'Search')}</span><span class="ly-sp"></span>${btn(Q, w.action, 'ly-sm')}</div>`
        + `<div class="ly-shl"><nav class="ly-rail">${rail}</nav><div class="ly-in ly-sb">${gr(d, [[8, `<div class="ly-card"><div class="ly-sh">${esc(Q.sect[0])}</div>${rowsList(Q, 5)}</div>`], [4, `<div class="ly-card ly-panel"><span class="ly-lab">${esc(w.field)}</span><span class="ly-field">${esc(w.placeholder) || '&nbsp;'}</span><span class="ly-hint">${esc(w.hint)}</span>${btn(Q, w.action, 'ly-full')}</div>`]])}</div></div>`;
    }
    if (P === 'sidebar') {
      const items = Q.nav.map((t, i) => `<li class="${i === 0 ? 'on' : ''}">${ic(Q, NAVIC[i % 5], 16)}${esc(t)}</li>`).join('');
      return `<div class="ly-sbw"><aside class="ly-sd" style="width:${em(s.side)}"><b class="ly-brand">${esc(w.name)}</b><ul>${items}</ul></aside><div class="ly-mn">${head}<div class="ly-body">`
        + (has('hero') ? `<div class="ly-in ly-hw">${hero(Q, d)}</div>` : '') + secs(Q, d, ['s1', 's2', 's3'].filter(has)) + `</div>${ft}</div></div>`;
    }
    if (P === 'dashboard') {
      return head + `<div class="ly-body"><div class="ly-in ly-dash"><div class="ly-sh ly-dt">${esc(w.rows[0][0])}</div>${gr(d, Q.stats.map((r) => [1, stat(r)]))}${gr(d, [[2, chart()], [1, `<div class="ly-card">${rowsList(Q, 4)}</div>`]])}</div></div>${ft}`;
    }
    if (P === 'magazine') {
      return `<header class="ly-hd ly-mast ly-h-${s.head}${o.peek ? ' ly-small' : ''}"><div class="ly-hi"><b class="ly-brand">${esc(w.name)}</b><nav class="ly-nav">${w.links.slice(0, 5).map((l) => `<span>${esc(l)}</span>`).join('')}</nav></div></header>`
        + `<div class="ly-body"><div class="ly-in ly-mag">${gr(d, [[7, story(Q, w.rows[0], true)], [5, `<div class="ly-stories">${w.rows.slice(1, 4).map((r) => story(Q, r)).join('')}</div>`]])}${feats(Q, d, 3)}${sub(Q)}</div></div>${ft}`;
    }
    if (P === 'aside') {
      return head + `<div class="ly-body"><div class="ly-in ly-asw">${gr(d, [[8, `<div class="ly-art">${has('hero') ? hero(Q, d) : ''}${secs(Q, d, ['s1', 's2'].filter(has))}</div>`], [4, aside(Q)]])}</div></div>${ft}`;
    }
    return head + `<div class="ly-body">` + (has('hero') ? `<div class="ly-in ly-hw">${hero(Q, d)}</div>` : '') + secs(Q, d, ['s1', 's2', 's3'].filter(has)) + `</div>${ft}`;
  }
  function phoneBody(Q, o = {}) {
    const s = Q.s, d = Q.dp, w = Q.w, ph = s.phone, first = ph === 'first', P = s.pattern, has = (k) => !o.parts || o.parts.includes(k);
    if (ph === 'shrink') return `<div class="ly-sqo"><div class="ly-sqi" style="width:80em">${deskBody(Q, Q.dk, o)}</div></div>`;
    let blocks;
    const head = P === 'split' || !has('hdr') ? '' : hdr(Q, d, { peek: o.peek });
    const sx = (k) => ['s1', 's2', 's3'].filter(has).includes(k);
    const S = (parts) => secs(Q, d, parts.filter(sx));
    if (P === 'split') {
      const wd = `<div class="ly-hero ly-hp"><b class="ly-brand">${esc(w.name)}</b>${words(Q)}</div>`;
      blocks = first ? [wd, pic('ly-band')] : [pic('ly-band'), wd];
    } else if (P === 'dashboard') {
      const st = `<div class="ly-fs ly-fs-${ph === 'two' || ph === 'scroll' ? ph : 'one'}">${Q.stats.map(stat).join('')}</div>`;
      const lst = `<div class="ly-card">${rowsList(Q, 3)}</div>`, ch = chart();
      blocks = [`<div class="ly-sh ly-dt">${esc(w.rows[0][0])}</div>`, ...(first ? [lst, st, ch] : [st, ch, lst])];
    } else if (P === 'magazine') {
      const sb = sub(Q), ls = `<div class="ly-stories">${w.rows.slice(1, 3).map((r) => story(Q, r)).join('')}</div>`;
      blocks = [...(first ? [sb] : []), story(Q, w.rows[0], true), ls, feats(Q, d, 3), ...(first ? [] : [sb])];
    } else if (P === 'shell') {
      const list = `<div class="ly-card"><div class="ly-sh">${esc(Q.sect[0])}</div>${rowsList(Q, 4)}</div>`, det = `<div class="ly-card ly-panel"><span class="ly-lab">${esc(w.field)}</span><span class="ly-field">${esc(w.placeholder) || '&nbsp;'}</span>${btn(Q, w.action, 'ly-full')}</div>`;
      blocks = first ? [det, list] : [list, det];
    } else if (P === 'aside') {
      const as = `<div class="ly-card ly-panel"><span class="ly-lab">${esc(w.field)}</span><span class="ly-field">${esc(w.placeholder) || '&nbsp;'}</span><span class="ly-hint">${esc(w.hint)}</span>${btn(Q, w.action, 'ly-full')}</div>`;
      blocks = first ? [as, hero(Q, d), S(['s1', 's2'])] : [hero(Q, d), S(['s1', 's2']), as];
    } else blocks = [has('hero') ? hero(Q, d) : '', S(['s1', 's2', 's3'])];
    return head + `<div class="ly-body"><div class="ly-in ly-pgd">${blocks.join('')}</div></div>` + (has('foot') ? foot(Q, d) : '');
  }
  function phoneChrome(Q) {
    const s = Q.s, w = Q.w;
    if (s.phone === 'tabs') return `<nav class="ly-tabs">${Q.nav.slice(0, 4).map((t, i) => `<span class="${i === 0 ? 'on' : ''}">${ic(Q, TABIC[i], 18)}<em>${esc(t)}</em></span>`).join('')}</nav>`;
    if (s.phone === 'pin') return `<div class="ly-pinbar">${btn(Q, w.action, 'ly-full')}</div>`;
    if (s.phone === 'menu') return `<div class="ly-scrim"></div><aside class="ly-drawer"><b class="ly-brand">${esc(w.name)}</b><ul>${Q.nav.map((t, i) => `<li class="${i === 0 ? 'on' : ''}">${ic(Q, NAVIC[i % 5], 16)}${esc(t)}</li>`).join('')}</ul></aside>`;
    return '';
  }

  /* ---- a grid shown for its own sake: blocks snapped to the columns, with the columns tinted ---- */
  function gridBlocks(s) {
    const Q = ctx(s), d = Q.dk, w = Q.w, blk = (t) => `<div class="ly-blk"><b>${esc(t)}</b><span class="k-bar"></span></div>`;
    d.guides = !d.free;
    return `<div class="ly-in ly-gtile">${gr(d, [[1, blk(w.name)]])}${gr(d, [[7, blk(w.headline)], [5, blk(w.rows[0][0])]])}${gr(d, w.rows.slice(0, 3).map((r) => [1, blk(r[0])]))}${gr(d, Q.stats.map((r) => [1, blk(r[0])]))}</div>`;
  }

  /* ---- the drawing: a computer, a phone, or both ---- */
  function frame(s, o) {
    const Q = ctx(s), K = Q.K, mw = widthPx(s), show = o.show || 'both';
    if (o.guides != null) { Q.dk.guides = o.guides && !Q.dk.free; Q.dp.guides = o.guides; }
    const peek = !!o.peek, tall = o.size === 'live' ? '' : ' ly-clip';
    const cap = (t) => (o.size === 'live' ? `<figcaption>${t}</figcaption>` : '');
    const desk = show === 'phone' ? '' : `<figure class="ly-fig"><div class="ly-dev ly-desk${peek ? ' ly-peek' : ''}${o.bottom ? ' ly-peekb' : ''}${tall}" style="--ly-mw:${mw > 9999 ? 'none' : em(mw)};--ly-edge:${mw > 9999 ? 1.5 : Q.dk.edge}em"><div class="ly-scroll">${o.body ? o.body(Q) : deskBody(Q, Q.dk, o)}</div></div>${cap('Computer, 1280 px wide')}</figure>`;
    const phone = show === 'computer' ? '' : `<figure class="ly-fig"><div class="ly-dev ly-phone ly-p-${s.phone}${peek ? ' ly-peek' : ''}${o.bottom ? ' ly-peekb' : ''}${tall}" style="--ly-mw:none;--ly-edge:${Q.dp.edge}em"><div class="ly-scroll">${phoneBody(Q, o)}</div>${phoneChrome(Q)}</div>${cap('Phone, 390 px wide')}</figure>`;
    const total = o.total || (show === 'both' ? 107 : show === 'phone' ? (o.size === 'live' ? 44 : 24) : 80);
    const cls = Object.keys(defaults).map((k) => `ly-${k}-${String(s[k]).replace(/[^\w-]/g, '')}`).join(' ');
    return `<div class="kit ly ly-${o.size} ${cls}" style="${kitCss(K)};${varsCss(vars(s))}">${o.bar || ''}<div class="ly-pair ly-show-${show}" style="--ly-total:${total}">${desk}${phone}</div>${o.foot || ''}</div>`;
  }
  function vars(s) {
    const K = kit();
    return { '--ly-r': em(Math.min(K.r, 28)), '--ly-rs': em(Math.min(K.rs, 16)), '--ly-bw': K.border + 'px', '--ly-sv': em(Math.max(28, Math.min(72, K.sp.gap * 3))), '--ly-gap': em(K.sp.gap) };
  }

  function still(s, opt = {}) {
    const base = { size: 'tile', show: 'computer' };
    if (opt.tile) {
      const k = opt.tile, col = Object.assign({}, s, { pattern: 'column' });
      if (k === 'pattern') return frame(s, base);
      if (k === 'cols' || k === 'gutter') return frame(col, Object.assign({}, base, { body: (Q) => `<div class="ly-body">${gridBlocks(s)}</div>` }));
      if (k === 'guides') return frame(Object.assign({}, col, { hero: 'split' }), Object.assign({}, base, { parts: ['hdr', 'hero', 's1'] }));
      if (k === 'hero' || k === 'share') return frame(col, Object.assign({}, base, { parts: ['hdr', 'hero'] }));
      if (k === 'rhythm') return frame(col, Object.assign({}, base, { parts: ['s1', 's2', 's3'] }));
      if (k === 'phone') return frame(s, { size: 'tile', show: 'phone', total: 90 });
      if (k === 'head') return frame(col, Object.assign({}, base, { peek: true, parts: ['hdr', 'hero', 's1'] }));
      if (k === 'foot') return frame(col, Object.assign({}, base, { parts: ['s3', 'foot'], bottom: true }));
      if (k === 'halign') return frame(col, Object.assign({}, base, { parts: ['s1'] }));
      if (k === 'maxw') return frame(col, Object.assign({}, base, { parts: ['hdr', 'hero', 's1'] }));
      return frame(s, base);
    }
    return frame(s, { size: opt.compare ? 'cmp' : 'look', show: 'both' });
  }

  function live(el, s) {
    const seg = `<div class="ly-seg" role="group" aria-label="Show">${SHOWS.map((x) => `<button type="button" data-mset="layout|show" data-val="${x[0]}" class="${s.show === x[0] ? 'on' : ''}" title="${esc(x[2])}">${esc(x[1])}</button>`).join('')}</div>`;
    const p = named(PATTERNS, s.pattern), K = kit();
    const meta = `<p class="ly-meta">${esc(p[1])}, ${s.cols === 'free' ? 'no fixed grid' : s.cols + ' columns'}, ${gutPx(s, K)}px between blocks, content ${s.maxw === 'full' ? 'full width' : widthPx(s) + 'px wide'}. On a phone: ${named(PHONES, s.phone)[1].toLowerCase()}. Pages are drawn smaller than real size so both fit; scroll inside either to try the header.</p>`;
    el.innerHTML = frame(s, { size: 'live', show: s.show, bar: seg, foot: meta });
    el.querySelectorAll('.ly-dev').forEach((dev) => {
      const sc = dev.querySelector('.ly-scroll');
      if (sc) sc.addEventListener('scroll', () => dev.classList.toggle('ly-scrolled', sc.scrollTop > 30), { passive: true });
    });
  }

  /* ---- what other studios and the example page use ---- */
  const CENTER = { center: 1, over: 1 };
  const SCOLS = { column: '1fr', sidebar: 'minmax(0,1fr) minmax(0,2.2fr)', aside: 'minmax(0,2.2fr) minmax(0,1fr)', split: 'minmax(0,1fr) minmax(0,1fr)', dashboard: 'minmax(0,1fr) minmax(0,1fr)', magazine: 'minmax(0,2fr) minmax(0,1fr)', shell: 'minmax(0,1fr) minmax(0,3fr)' };
  const scene = (s) => ({ vars: {
    '--sc-ly-cols': SCOLS[s.pattern] || '1fr', '--sc-ly-align': CENTER[s.hero] ? 'center' : 'start', '--sc-ly-justify': CENTER[s.hero] ? 'center' : 'flex-start', '--sc-ly-hm': CENTER[s.hero] ? 'auto' : '0',
  } });
  const share = (s) => ({ layout: { pattern: s.pattern, cols: s.cols, hero: s.hero, rhythm: s.rhythm, phone: s.phone, head: s.head, align: s.halign } });

  /* ---- checks and the proposal ---- */
  function warn(s) {
    const out = [], px = textPx(s), chars = Math.round(px / 8.2);
    if (chars > 80) out.push({ k: s.pattern === 'column' || s.pattern === 'sidebar' ? 'maxw' : 'pattern', t: `The widest paragraph runs about ${chars} letters across a line. Past about 80 the eye loses its place when it jumps back to the next line, so narrow the column or cap the text width.` });
    if (s.phone === 'shrink') {
      const side = s.pattern === 'sidebar' || s.pattern === 'shell';
      out.push({ k: 'phone', t: side ? 'Squeezing a page with a sidebar and three columns onto a phone leaves each column about 70px wide and the text near 5px tall. Nothing can be read or tapped.' : 'Squeezing the computer page onto a phone shrinks 16px text to about 5px and every button to a speck. Pick a layout that restacks instead.' });
    }
    if ((s.pattern === 'aside' || s.pattern === 'magazine') && s.phone !== 'first' && s.phone !== 'pin' && s.phone !== 'shrink') {
      out.push({ k: 'phone', t: s.pattern === 'aside' ? 'On a phone the side panel, with the main action in it, falls below all of the content, several screens down.' : 'On a phone the sign-up strip with the main action sits at the very end of the page, several screens down.' + ' Move it to the top or pin the action to the bottom of the screen.' });
    }
    return out;
  }
  const SIZE = (s) => (s.maxw === 'full' ? 'full width' : s.maxw === 'kit' ? 'the Spacing content width' : s.maxw + 'px at most');
  function notes(s) {
    const out = [], p = named(PATTERNS, s.pattern), K = kit();
    out.push(`Page layout: ${p[1].toLowerCase()}. ${p[2]} Build it as one page-shell component used by every page of this kind.`
      + (s.pattern === 'sidebar' ? ` The sidebar is ${s.side}px (${em(s.side)}) wide.` : ''));
    out.push(`Grid: ${s.cols === 'free' ? 'no fixed grid, blocks size to their content' : s.cols + ' columns on a computer and 4 on a phone'}, ${s.gutter === 'kit' ? `gutter taken from the Spacing gap (${gutPx(s, K)}px)` : `gutter ${s.gutter}px`}; content ${SIZE(s)}. Keep these as layout tokens, not numbers in each page.`);
    if (['column', 'sidebar', 'aside'].includes(s.pattern)) out.push(`First screen: ${named(HEROES, s.hero)[1].toLowerCase()}${s.hero === 'split' || s.hero === 'flip' ? ` (words take ${s.share}% of the width)` : ''}. Sections: ${named(RHYTHMS, s.rhythm)[1].toLowerCase()}; section headings ${s.halign === 'center' ? 'centred' : 'left-aligned'}.`);
    out.push(`On a phone: ${named(PHONES, s.phone)[1].toLowerCase()}. ${named(PHONES, s.phone)[2]}`);
    if (s.pattern !== 'split') out.push(`Header: ${named(HEADS, s.head)[1].toLowerCase()}. Footer: ${named(FOOTS, s.foot)[1].toLowerCase()}.`);
    return out;
  }

  /* ---- controls ---- */
  const opts = (a) => a.map((x) => o(x[0], x[1], x[2]));
  const TILES = { pattern: 1, cols: 1, gutter: 1, hero: 1, rhythm: 1, phone: 1, head: 1, foot: 1, halign: 1, maxw: 1, guides: 1 };
  const groups = [
    { id: 'pattern', t: 'Kind of page', short: 'Page', sec: 'Structure', why: 'The overall shape of the page: where the menu, the main content and the side parts sit.',
      ctl: [ch('pattern', 'How the page is arranged', opts(PATTERNS)), rg('side', 'Sidebar width', 160, 320, 8, 'px', 'How wide the menu is.', { show: (s) => s.pattern === 'sidebar' })] },
    { id: 'grid', t: 'Grid', sec: 'Structure', why: 'The invisible columns that blocks line up on, and the space between them. The space can follow the Spacing studio.',
      ctl: [ch('cols', 'Columns', opts(COLS)),
        ch('gutter', 'Space between columns', [o('kit', 'From Spacing', 'Follows the gap you chose in Spacing, so the grid and the rest of the page agree.'), o(0, 'None', 'Blocks touch. Tidy, and dense.'), ...GUTS.map((v) => o(v, v + 'px', v + 'px between blocks.'))]),
        ch('guides', 'Show the columns', [o('off', 'Off', 'The page as it will look.'), o('on', 'On', 'Tints the columns so you can see what blocks snap to.')])] },
    { id: 'hero', t: 'Top of the page', short: 'First screen', sec: 'Arrangement', why: 'How the words and the picture are arranged on the first screen people see.',
      na: (s) => (['column', 'sidebar', 'aside'].includes(s.pattern) ? '' : 'This kind of page has no big first screen. Pick a column, sidebar or side-panel page to arrange one.'),
      ctl: [ch('hero', 'First screen', opts(HEROES)), rg('share', 'Share of the width for the words', 30, 70, 2, '%', 'The rest goes to the picture.', { show: (s) => s.hero === 'split' || s.hero === 'flip' })] },
    { id: 'rhythm', t: 'Sections', short: 'Sections', sec: 'Arrangement', why: 'How one section of the page is told apart from the next.',
      na: (s) => (['column', 'sidebar', 'aside'].includes(s.pattern) ? '' : 'This kind of page is made of blocks, not sections. Pick a column, sidebar or side-panel page.'),
      ctl: [ch('rhythm', 'Between sections', opts(RHYTHMS))] },
    { id: 'phone', t: 'On a phone', short: 'Phone', sec: 'Devices', why: 'What the page does when the screen gets narrow. The phone is drawn beside the computer.',
      ctl: [ch('phone', 'On a narrow screen', opts(PHONES)), ch('show', 'Show in the preview', opts(SHOWS))] },
    { id: 'header', extra: 1, t: 'Header', sec: 'Details', why: 'What the bar at the top does while you scroll.',
      na: (s) => (s.pattern === 'split' ? 'A split-screen page has no header.' : ''),
      ctl: [ch('head', 'Header behaviour', opts(HEADS))] },
    { id: 'footer', extra: 2, t: 'Footer', sec: 'Details', why: 'How the page ends.',
      na: (s) => (s.pattern === 'split' || s.pattern === 'shell' ? 'This kind of page has no footer.' : ''),
      ctl: [ch('foot', 'Footer', opts(FOOTS))] },
    { id: 'headings', extra: 3, t: 'Section headings', sec: 'Details', why: 'Where section headings sit.',
      na: (s) => (['column', 'sidebar', 'aside'].includes(s.pattern) ? '' : 'This kind of page has no section headings.'),
      ctl: [ch('halign', 'Headings', opts(HALIGN))] },
    { id: 'width', extra: 4, t: 'Content width', sec: 'Details', why: 'How wide the content may grow before margins take over. It can follow the Spacing studio.',
      ctl: [ch('maxw', 'Widest the content gets', [o('kit', 'From Spacing', 'Follows the content width chosen in Spacing.'), ...MAXW.map((v) => o(v, v + 'px', `${v}px at most, centred.`)), o('full', 'Full width', 'The content runs edge to edge.')])] },
  ];

  const defaults = { pattern: 'column', cols: 12, gutter: 'kit', hero: 'split', rhythm: 'open', phone: 'stack', head: 'scrolls', foot: 'line', halign: 'left', maxw: 'kit', side: 224, share: 46, guides: 'off', show: 'both' };
  const L = (id, n, d, x) => ({ id, n, d, patch: Object.assign({ cols: 12, gutter: 'kit', hero: 'split', rhythm: 'open', phone: 'stack', head: 'scrolls', foot: 'line', halign: 'left', maxw: 'kit', side: 224, share: 46 }, x) });
  const looks = [
    L('product', 'Calm product page', 'One column, a line between sections and a header that stays put. Easy to follow.', { pattern: 'column', rhythm: 'lines', head: 'stays', foot: 'columns', maxw: 1040 }),
    L('landing', 'Bold landing page', 'A centred opening, loud colour bands and a big sign-up at the foot.', { pattern: 'column', hero: 'center', rhythm: 'full', head: 'float', foot: 'big', halign: 'center', phone: 'pin', maxw: 1040 }),
    L('docs', 'Docs with a menu', 'A sidebar menu, words only and plenty of open space. The menu slides in on a phone.', { pattern: 'sidebar', hero: 'plain', rhythm: 'open', head: 'stays', phone: 'menu', maxw: 880, side: 232 }),
    L('magazine', 'Magazine', 'A masthead, one lead story and smaller ones beside it. Cards swipe sideways on a phone.', { pattern: 'magazine', rhythm: 'lines', foot: 'columns', phone: 'scroll', gutter: 24, maxw: 1040 }),
    L('dashboard', 'Dense dashboard', 'Numbers and charts on a tight grid, two across on a phone.', { pattern: 'dashboard', rhythm: 'cards', head: 'shrinks', foot: 'none', phone: 'two', gutter: 16, maxw: 'full' }),
    L('app', 'App with a toolbar', 'Toolbar, icon rail and a working area. A tab bar takes over on a phone.', { pattern: 'shell', head: 'stays', foot: 'none', phone: 'tabs', gutter: 16, maxw: 'full', cols: 12 }),
    L('signup', 'Split sign-up', 'Words on one half and a picture on the other. The action is always in reach.', { pattern: 'split', foot: 'none', phone: 'first', cols: 6, maxw: 'full' }),
    L('help', 'Help article', 'Reading on the left, the action in a side panel. The panel moves up on a phone.', { pattern: 'aside', hero: 'asym', rhythm: 'alt', head: 'shrinks', phone: 'first', cols: 12, maxw: 1040, foot: 'columns' }),
  ];

  function fix(s) {
    // a value added later through MORE is a plain word: keep it so it can be styled; anything else goes back to the default
    const pick = (k, list, d) => { const f = ids(list).find((v) => sameValue(v, s[k])); s[k] = f !== undefined ? f : typeof s[k] === 'string' && /^[\w-]{1,40}$/.test(s[k]) ? s[k] : d; };
    pick('pattern', PATTERNS, 'column'); pick('hero', HEROES, 'split'); pick('rhythm', RHYTHMS, 'open'); pick('phone', PHONES, 'stack');
    pick('head', HEADS, 'scrolls'); pick('foot', FOOTS, 'line'); pick('halign', HALIGN, 'left'); pick('show', SHOWS, 'both');
    s.cols = s.cols === 'free' ? 'free' : Math.round(lim(+s.cols, 2, 24, 12));
    s.gutter = s.gutter === 'kit' ? 'kit' : Math.round(lim(+s.gutter, 0, 64, 24));
    s.maxw = s.maxw === 'kit' || s.maxw === 'full' ? s.maxw : Math.round(lim(+s.maxw, 360, 1600, 880));
    s.side = Math.round(lim(+s.side, 160, 320, 224)); s.share = Math.round(lim(+s.share, 30, 70, 46));
    if (s.guides !== 'on') s.guides = 'off';
  }
  const summary = (s) => {
    const l = looks.find((x) => Object.keys(x.patch).every((k) => sameValue(x.patch[k], s[k])));
    return l ? l.n : `${named(PATTERNS, s.pattern)[1]}, ${s.cols === 'free' ? 'no fixed grid' : s.cols + ' columns'}`;
  };

  STUDIO.add({
    id: 'layout', name: 'Layout', ground: true,
    title: () => 'page layout',
    defaults, today: X.today || {}, measured: !!X.measured,
    groups, keep: ['guides', 'show'], looks,
    fix, vars, still, live, scene, share, warn, notes, summary,
    reach: [['system', 'The page templates', 'Change the shared page layouts and grid, so every page of that kind follows them.'], ['one', 'Only the pages shown', 'Change the layout of the pages in the preview and leave the shared templates alone.']],
    tile: (c) => (TILES[c.k] ? { wide: true } : null),
    tall: () => true,
  });
}
