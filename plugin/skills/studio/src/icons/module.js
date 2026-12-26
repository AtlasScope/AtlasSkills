/* ===== Icons module: the family, stroke, size, fill and placement of interface icons, drawn next to real lettering =====
   The glyphs are a small original set, in studio/glyphs.js. Everything about how they look is a parameter, so a
   family is only a named set of values. Icons are drawn on the project's page colour and in its fonts when the Palette
   and Typography studios are open (shared roles and fonts). Nothing here loads from outside. */
{
  const I = Object.assign({ measured: false, today: {}, library: '' }, P.icons || {});

  const { clamp, r2, LABEL_PX, strokeFor, glyph } = GLYPHS;
  const NAME = { search: 'Search', home: 'Home', settings: 'Settings', user: 'Account', bell: 'Alerts', plus: 'Add', check: 'Done', close: 'Close', arrow: 'Next', download: 'Download', menu: 'Menu', heart: 'Like', copy: 'Copy', chat: 'Messages', calendar: 'Calendar', trash: 'Delete' };
  const ALL = Object.keys(NAME); // the set this studio shows; the shell's other glyphs are for the component studios
  const SAMPLE = ['search', 'home', 'bell', 'user', 'heart', 'chat', 'calendar', 'trash'];

  const ink = (s, px) => r2(strokeFor(s, px) * px / 24); // how thick the line really is on screen, in px

  /* ---- the page the icons sit on: the palette when open, else a plain page that follows the stage ---- */
  const light = () => { try { return bgLight(); } catch { return false; } };
  function theme() {
    const R = shared('roles');
    if (R) return { page: R.page, text: R.text, acc: R.accent, surf: R.surface, line: R.line, mut: R.text3, fill: R.fill, on: R['on-fill'], pal: true };
    const b = P.brand || ['Blue', 255, 0.17, 0.64], lt = light();
    const acc = `oklch(${lt ? Math.min(b[3], 0.55) : Math.max(b[3], 0.72)} ${b[2]} ${b[1]})`;
    return lt ? { page: '#f7f8f6', text: '#15191b', acc, surf: '#ffffff', line: '#d9dedb', mut: '#5d6763', fill: acc, on: '#ffffff' }
      : { page: '#101314', text: '#eef1ef', acc, surf: '#191d1f', line: '#2b3134', mut: '#9aa4a0', fill: acc, on: '#0c0f10' };
  }
  const themeCss = (t) => `background:${t.page};color:${t.text};--ic-page:${t.page};--ic-t0:${t.text};--ic-p0:${t.page};--ic-knock:${t.page};--ic-acc:${t.acc};--ic-surf:${t.surf};--ic-line:${t.line};--ic-mut:${t.mut};--ic-fill:${t.fill};--ic-on:${t.on}`;
  const fontStack = () => { const f = shared('fonts'); return f ? f.ui : 'system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif'; };

  function vars(s) {
    return { '--ic-size': s.size + 'px', '--ic-gap': s.gap + 'px', '--ic-lw': s.lw, '--ic-font': fontStack() };
  }

  /* ---- pieces ---- */
  const boxOf = (s, px) => (s.box === 'none' ? px : Math.round(px * 1.75));
  /** One icon, with its container, in the style. o: { active, px, cls }. */
  function ico(name, s, o = {}) {
    const px = o.px || s.size, nudge = s.optical === 'on' ? r2(px * 0.04 + 0.2) : 0, box = boxOf(s, px);
    const on = !!o.active, colour = on ? 'var(--ic-acc)' : s.colour === 'accent' ? 'var(--ic-acc)' : s.colour === 'muted' ? 'var(--ic-mut)' : 'currentColor';
    return `<span class="ic-ico ic-b-${s.box}${on ? ' ic-on' : ''}${o.cls ? ' ' + o.cls : ''}" style="--ic-box:${box}px;--ic-nudge:${nudge}px;--ic-c:${colour}">${glyph(name, px, s, { active: on })}</span>`;
  }
  const lab = (t, s, o = {}) => `<span class="ic-lab" style="font-size:${o.px && o.px > 22 ? Math.round(o.px * 0.62) : LABEL_PX}px;font-weight:${s.lw}">${esc(t)}</span>`;
  const PLACE = { before: 'row', after: 'rev', above: 'col', below: 'colrev', hover: 'row', edge: 'edge' };
  /** An icon with its label, placed as chosen. o: { active, px, tip, cls } */
  function item(text, name, s, o = {}) {
    const p = s.place, on = !!o.active, icon = ico(name, s, { active: o.active, px: o.px });
    const tip = p === 'hover' ? `<span class="ic-tip${o.tip ? ' ic-show' : ''}">${esc(text)}</span>` : '';
    const inner = p === 'hover' ? icon + tip : icon + lab(text, s, o);
    const gap = p === 'above' || p === 'below' ? Math.max(2, s.gap - 2) : s.gap;
    return `<span class="ic-it ic-p-${PLACE[p]}${on ? ' ic-on' : ''}${o.cls ? ' ' + o.cls : ''}" style="gap:${gap}px"${p === 'hover' ? ` tabindex="0" aria-label="${esc(text)}"` : ''}>${inner}</span>`;
  }
  const meta = (t) => `<span class="ic-meta">${esc(t)}</span>`;

  const grid = (s, names, px, o = {}) => `<div class="ic-grid" style="--ic-cell:${o.cell || px * 2 + 24}px">${names.map((n) => `<span class="ic-cell">${ico(n, s, { px })}${o.names ? `<span class="ic-nm">${NAME[n]}</span>` : ''}</span>`).join('')}</div>`;
  const TB = ['search', 'copy', 'download', 'trash', 'settings'];
  /** Icons on their own. state: undefined (the second is selected), 'rest', 'active', 'hover'. */
  const toolbar = (s, o = {}) => `<div class="ic-bar">${TB.map((n, i) => `<span class="ic-tb${o.state === 'hover' && i === 2 ? ' ic-hv' : ''}${(o.state === 'rest' || o.state === 'hover') ? '' : i === 1 ? ' ic-on' : ''}">${ico(n, s, { active: !(o.state === 'rest' || o.state === 'hover') && i === 1 })}</span>`).join('')}</div>`;
  const tabbed = (s) => s.place === 'above' || s.place === 'below' || s.place === 'hover';
  const NAV = [['home', 'Home'], ['chat', 'Messages'], ['calendar', 'Calendar'], ['settings', 'Settings']];
  const nav = (s) => `<nav class="ic-nav${tabbed(s) ? ' ic-tabs' : ''}">${NAV.map(([n, t], i) => item(t, n, s, { active: i === 0, tip: s.place === 'hover' && i === 0, cls: 'ic-nv' })).join('')}</nav>`;
  const rowsOf = () => { const r = (CX.rows || []).filter((x) => x && x[0]).slice(0, 3); return r.length ? r : [['Weekly summary', 'Updated today'], ['Billing export', 'Updated yesterday'], ['Team access', '12 people']]; };
  const listRows = (s) => `<ul class="ic-list">${rowsOf().map((r, i) => `<li>${ico(['calendar', 'download', 'user'][i % 3], s, {})}<span class="ic-lt"><b style="font-weight:${Math.max(500, s.lw)}">${esc(r[0])}</b><span>${esc(r[1] || '')}</span></span>${ico('arrow', Object.assign({}, s, { box: 'none', colour: 'muted' }), { px: Math.max(14, Math.round(s.size * 0.8)) })}</li>`).join('')}</ul>`;
  const action = (s, o = {}) => `<span class="ic-main ic-pm-${PLACE[s.place]}">${item(o.label || 'Download report', 'download', Object.assign({}, s, { colour: 'text', box: 'none' }), { tip: o.tip })}</span>`;
  const sizesRow = (s) => `<div class="ic-sizes">${[16, 20, 24, 28].map((px) => `<span class="ic-sz">${item('Search', 'search', Object.assign({}, s, { place: s.place === 'hover' ? 'before' : s.place }), { px })}${meta(px + 'px, line ' + ink(s, px) + 'px')}</span>`).join('')}</div>`;

  /* ---- tiles: every choice drawn as the same real thing ---- */
  const row = (s, names, px, on) => `<div class="ic-row">${names.map((n, i) => ico(n, s, { px, active: on === i })).join('')}</div>`;
  const plain = (s, x) => Object.assign({}, s, { stroke: Math.max(s.stroke, 3), fill: 'line', match: 'off', optical: 'off' }, x);
  const FILLWORD = { line: 'Line only', solid: 'Solid', duo: 'Duotone', accent: 'Line, accent marks', active: 'Solid when selected', activeduo: 'Tinted when selected' };
  const PLACEWORD = { before: 'Icon, then label', after: 'Label, then icon', above: 'Icon above label', below: 'Label above icon', hover: 'Icon alone, label on hover', edge: 'Icon at the edge' };
  function tileArt(s, k) {
    const px = Math.min(s.size, 32);
    switch (k) {
      case 'family': return grid(s, SAMPLE, 24, { cell: 54 }) + `<span class="ic-spec-m"><i class="ic-bar2" style="height:${s.stroke}px"></i><i class="ic-sq" style="border-radius:${s.corner * 1.2}px"></i>${meta(s.stroke + ' line')}</span>`;
      case 'stroke': return row(s, ['search', 'home', 'user', 'heart', 'copy', 'calendar'], 28) + `<span class="ic-spec-m"><i class="ic-bar2" style="height:${s.stroke}px"></i>${meta(s.match === 'text' ? 'Follows the text' : s.stroke + ' on the 24 grid')}</span>`;
      case 'size': return `<div class="ic-sizeline">${item('Search', 'search', Object.assign({}, s, { place: 'before' }), { px: s.size })}</div>` + row(s, ['home', 'user', 'bell', 'heart'], s.size) + meta(s.size + 'px');
      case 'fill': return row(s, ['home', 'heart', 'bell', 'calendar', 'plus', 'chat'], 28, 0) + meta(FILLWORD[s.fill]);
      case 'place': return `<div class="ic-sizeline">${action(s, { tip: true })}</div>` + meta(PLACEWORD[s.place]);
      case 'gap': return `<div class="ic-sizeline">${item('Download', 'download', Object.assign({}, s, { place: 'before' }), {})}</div>` + meta(s.gap + 'px between');
      case 'cap': return row(plain(s), ['check', 'plus', 'close', 'arrow', 'search'], 34) + meta({ round: 'Round ends', square: 'Square ends', butt: 'Flat ends' }[s.cap]);
      case 'join': return row(plain(s), ['home', 'chat', 'bell', 'trash', 'calendar'], 34) + meta({ round: 'Round corners', miter: 'Pointed corners' }[s.join]);
      case 'corner': return row(Object.assign({}, s, { fill: 'duo' }), ['calendar', 'copy', 'chat', 'plus'], 34) + `<span class="ic-spec-m"><i class="ic-sq" style="border-radius:${s.corner * 2}px"></i>${meta('Corners ' + s.corner)}</span>`;
      case 'rough': return row(s, ['search', 'home', 'heart', 'chat', 'bell', 'trash'], 30) + meta(['Clean', 'A little wobble', 'Sketchy', 'Very loose'][s.rough]);
      case 'optical': return `<div class="ic-guided">${item('Search', 'search', Object.assign({}, s, { place: 'before' }), { px: 16 })}${item('Messages', 'chat', Object.assign({}, s, { place: 'before' }), { px: 16 })}${item('Calendar', 'calendar', Object.assign({}, s, { place: 'before' }), { px: 20 })}</div>` + meta(s.optical === 'on' ? 'Adjusted to the lettering' : 'Exactly as drawn');
      case 'box': return row(s, ['user', 'bell', 'chat', 'heart'], 22) + meta({ none: 'Nothing behind', circle: 'Circle', square: 'Rounded square', tint: 'Tinted backdrop' }[s.box]);
      case 'colour': return `<div class="ic-sizeline">${item('Settings', 'settings', Object.assign({}, s, { place: 'before' }), {})}</div>` + row(s, ['home', 'bell', 'heart'], 24) + meta({ text: 'Same as the words', accent: 'The accent colour', muted: 'Quiet grey' }[s.colour]);
      case 'lw': return `<div class="ic-sizeline">${item('Download report', 'download', Object.assign({}, s, { place: 'before', match: 'text' }), {})}</div>` + meta('Label thickness ' + s.lw + ', icon follows');
      default: return grid(s, SAMPLE, px, { cell: 54 });
    }
  }
  /* A whole specimen: the same content for every direction, only the icons differ. */
  function specimen(s, big, st) {
    const px = Math.min(s.size, 28);
    return `<div class="ic-spec-g">${grid(s, SAMPLE, px, { cell: 56 })}</div>`
      + toolbar(s, { state: st }) + `<div class="ic-two">${nav(s)}${listRows(s)}</div>`
      + `<div class="ic-act">${action(s)}</div>`
      + meta(`${FILLWORD[s.fill]} · ${s.size}px · line ${ink(s, s.size)}px · gap ${s.gap}px`);
  }
  function still(s, opt = {}) {
    const t = theme();
    if (opt.tile) return `<div class="ic ic-tile${t.pal ? ' ic-pal' : ''}" style="${themeCss(t)};${varsCss(vars(s))}">${tileArt(s, opt.tile)}</div>`;
    return `<div class="ic ic-spec${opt.compare ? ' ic-big' : ''}${t.pal ? ' ic-pal' : ''}" style="${themeCss(t)};${varsCss(vars(s))}">${specimen(s, opt.compare, opt.state)}</div>`;
  }
  function live(el, s) {
    const t = theme();
    const sec = (h, x) => `<section><h4 class="ic-sec">${h}</h4>${x}</section>`;
    el.innerHTML = `<div class="ic ic-sheet${t.pal ? ' ic-pal' : ''}" style="${themeCss(t)};${varsCss(vars(s))}">`
      + sec('The set, at the size you chose', grid(s, ALL, s.size, { names: true, cell: Math.max(84, s.size * 2 + 44) }))
      + sec('Toolbar: icons on their own, the second one selected', toolbar(s))
      + sec(tabbed(s) ? 'Navigation as a tab bar, the first one selected' : 'Navigation, the first one selected', nav(s))
      + sec('A list with a leading icon', listRows(s))
      + sec('The main action', `<div class="ic-act">${action(s, { tip: true })}</div>`)
      + sec('Sizes beside their label', sizesRow(s))
      + '</div>';
  }

  /* ---- what other studios and the example page use ---- */
  function scene(s) { return { vars: { '--sc-icon': s.size + 'px', '--sc-icon-stroke': r2(strokeFor(s, s.size)) + 'px', '--sc-icon-gap': s.gap + 'px' } }; }
  function share(s) {
    return { icons: {
      family: s.family, stroke: r2(strokeFor(s, s.size)), size: s.size,
      fill: s.fill === 'accent' ? 'line' : s.fill === 'activeduo' ? 'active' : s.fill,
      cap: s.cap, join: s.join, gap: s.gap, optical: s.optical === 'on',
      draw: (name, px, o) => glyph(name, px || s.size, s, o || {}),
    } };
  }

  /* ---- checks and the proposal ---- */
  function warn(s) {
    const out = [], thin = ink(s, s.size);
    if (thin < 1) out.push({ k: 'stroke', t: `The line comes out about ${thin}px thick on screen, so the icons look faint and can vanish on some screens. Thicken the line or make the icons bigger.` });
    if (s.place === 'hover') {
      out.push({ k: 'place', t: 'An icon with no visible label gives no clue on a phone or tablet, where nothing can be pointed at. Keep the label as hidden text for screen readers, and show it in full for the less obvious icons.' });
      if (boxOf(s, s.size) + 16 < 40) out.push({ k: 'size', t: `An icon button this size (${s.size}px plus some room around it) is smaller than the 40px a fingertip needs. Give it a bigger tap area, or a bigger icon.` });
    }
    try {
      const R = shared('roles');
      if (R && s.colour === 'muted' && COLOUR.ratio(R.text3, R.page) < 3) out.push({ k: 'colour', t: 'The quiet grey is too close to the page colour to see clearly (icons need to stand out at least 3 to 1). Use the words’ colour or the accent.' });
      if (R && s.colour === 'accent' && COLOUR.ratio(R.accent, R.page) < 3) out.push({ k: 'colour', t: 'The accent is too close to the page colour for icons to stand out (they need at least 3 to 1). Use the words’ colour instead.' });
    } catch {}
    return out;
  }
  const FILLS = { line: 'outline only', solid: 'solid shapes with the details cut out', duo: 'outline over a soft tint of the same colour (fill-opacity .2)', accent: 'outline, with the small marks in the accent colour', active: 'outline, solid when selected', activeduo: 'outline, tinted when selected' };
  const PLACES = { before: 'icon before the label', after: 'icon after the label', above: 'icon above the label (tab bar style)', below: 'label above the icon', hover: 'icon alone, the label shown on hover and focus and kept as hidden text', edge: 'icon at the edge, label in the middle' };
  function notes(s) {
    const out = [], sw = r2(strokeFor(s, s.size));
    out.push(`Icons, drawing: a 24 by 24 grid, shown at ${s.size}px with a stroke of ${sw} on that grid (${ink(s, s.size)}px on screen)${s.match === 'text' ? `, worked out to match text at weight ${s.lw}` : ''}; stroke-linecap ${s.cap}, stroke-linejoin ${s.join}, box corners rounded to ${s.corner} on the grid. Draw the line in currentColor so icons take the colour of their words. Fill: ${FILLS[s.fill]}.`);
    out.push(`Icons, placement: ${PLACES[s.place]}; ${s.gap}px between icon and label; icons ${({ text: 'the same colour as their words', accent: 'in the accent colour', muted: 'in the quiet grey' })[s.colour]}${s.box === 'none' ? ', with no container' : `, inside a ${{ circle: 'circle', square: 'rounded square', tint: 'tinted rounded square' }[s.box]} ${boxOf(s, s.size)}px wide`}.`);
    if (s.optical === 'on') out.push(`Icons, optical balance: the stroke grows slightly as icons get small (about ${r2(Math.pow(24 / 16, 0.35))} times at 16px, exactly 1 at 24px, less above), and icons sit about ${r2(s.size * 0.04 + 0.2)}px below the middle of their box so they line up with the lettering.`);
    if (+s.rough) out.push(`Icons, feel: hand-drawn, level ${s.rough} of 3: each stroke slightly turned and shifted${s.rough > 1 ? ' with small breaks in the line' : ''}. Keep this to the drawn set; never apply it to text.`);
    if (I.library) out.push(`Icons, today the project uses ${I.library}. Choose that library’s nearest weight and sizes to these values rather than drawing new glyphs, unless the person asks for an own set.`);
    return out;
  }
  const FAM = {};
  function summary(s) {
    const l = looks.find((x) => Object.keys(x.patch).every((k) => String(x.patch[k]) === String(s[k])));
    return l ? l.n : `${(FAM[s.family] || {}).n || 'Icons'}, ${s.size}px`;
  }

  /* ---- controls ---- */
  const TILES = Object.fromEntries(['family', 'stroke', 'size', 'fill', 'place', 'gap', 'cap', 'join', 'corner', 'rough', 'optical', 'box', 'colour', 'lw'].map((k) => [k, { wide: true }]));
  const fam = (id, n, d, patch) => { FAM[id] = { n, patch }; return Object.assign(o(id, n, d), { set: patch }); };
  const FAMILIES = [
    fam('regular', 'Regular line', 'An even, medium line with softly rounded ends. Clear everywhere and easy to live with.', { stroke: 1.75, cap: 'round', join: 'round', corner: 2, fill: 'line', rough: 0 }),
    fam('fine', 'Fine line', 'A thin, delicate line. Light and refined, best at larger sizes.', { stroke: 1.25, cap: 'round', join: 'round', corner: 2, fill: 'line', rough: 0 }),
    fam('bold', 'Bold line', 'A thick line that holds up when small and feels confident.', { stroke: 2.5, cap: 'round', join: 'round', corner: 3, fill: 'line', rough: 0 }),
    fam('rounded', 'Rounded and friendly', 'Big soft corners and round ends. Warm and approachable.', { stroke: 2, cap: 'round', join: 'round', corner: 6, fill: 'line', rough: 0 }),
    fam('sharp', 'Sharp and technical', 'Square ends and pointed corners. Precise, like a tool.', { stroke: 1.75, cap: 'square', join: 'miter', corner: 0, fill: 'line', rough: 0 }),
    fam('solid', 'Solid', 'Filled shapes with the details cut out. Strong and easy to spot.', { stroke: 1.5, cap: 'round', join: 'round', corner: 3, fill: 'solid', rough: 0 }),
    fam('duo', 'Duotone', 'A line over a soft tint of its own colour. Gentle depth without weight.', { stroke: 1.75, cap: 'round', join: 'round', corner: 3, fill: 'duo', rough: 0 }),
    fam('blocky', 'Blocky', 'A heavy line with flat ends and square corners. Loud and graphic.', { stroke: 3, cap: 'butt', join: 'miter', corner: 1, fill: 'line', rough: 0 }),
    fam('hand', 'Hand-drawn', 'Each line slightly off, as if sketched with a pen. Personal and informal.', { stroke: 1.75, cap: 'round', join: 'round', corner: 2, fill: 'line', rough: 2 }),
  ];
  const opts = (rows) => rows.map(([v, n, d]) => o(v, n, d));
  const STROKES = [[1, 'Hairline', 'The thinnest line that still shows. Needs a big size.'], [1.25, 'Fine', 'Thin and delicate.'], [1.5, 'Light', 'Lighter than usual, quietly elegant.'], [1.75, 'Regular', 'An even, middle weight.'], [2, 'Firm', 'A little stronger. The usual for interfaces.'], [2.5, 'Bold', 'Thick and sturdy. Reads well when small.'], [3, 'Heavy', 'Very thick. Loud and graphic.']];
  const SIZES = [[14, 'Tiny', 'Beside small print. Only for dense tools.'], [16, 'Small', 'Level with normal text.'], [18, 'Snug', 'A little bigger than the text beside it.'], [20, 'Medium', 'The usual size for buttons and menus.'], [24, 'Large', 'Easy to see and tap. The size the icons are drawn at.'], [28, 'Bigger', 'Generous, for navigation and headers.'], [32, 'Big', 'Feature icons and empty screens.']];
  const FILLOPT = [['line', 'Line only', 'Just the outline. Light and open.'], ['solid', 'Solid', 'Filled shapes with the details cut out.'], ['duo', 'Duotone', 'An outline over a soft tint of the same colour.'], ['accent', 'Accent marks', 'An outline, with the small marks in the accent colour.'], ['active', 'Solid when selected', 'Outline normally; the selected one fills in.'], ['activeduo', 'Tinted when selected', 'Outline normally; the selected one gets a soft tint.']];
  const PLACEOPT = [['before', 'Icon first', 'The icon sits before the label. The usual way.'], ['after', 'Icon last', 'The icon follows the label, as on links that lead somewhere.'], ['above', 'Icon above', 'The icon over the label, as in a tab bar.'], ['below', 'Label above', 'The label over the icon. Rare, for captions.'], ['hover', 'Icon alone', 'Only the icon; the label shows when pointed at.'], ['edge', 'Icon at the edge', 'The icon at the left edge and the label in the middle, on wide buttons.']];

  const groups = [
    { id: 'family', t: 'Family', sec: 'Style', why: 'The character of the whole set: thin or thick, soft or sharp, line or solid. Picking one sets the line, ends, corners and fill together. You can change each after.',
      ctl: [ch('family', 'Icon family', FAMILIES)] },
    { id: 'stroke', t: 'Line weight', sec: 'Style', why: 'How thick the line is. Thick lines stay clear when small; thin ones look refined when large. It should feel like the lettering beside it.',
      ctl: [ch('stroke', 'Line weight', opts(STROKES)),
        ch('match', 'Follow the lettering', [o('off', 'Set by hand', 'The weight you picked above.'), o('text', 'Match the text', 'Work the line out from the label’s thickness, so icon and words feel like one hand.')]),
        rg('stroke', 'Exact line weight', 0.75, 3.5, 0.05, '', 'Thickness on the 24 grid. At 24px it is the same in pixels.', { show: (s) => s.match !== 'text' })] },
    { id: 'size', t: 'Size', sec: 'Style', why: 'How big the icons are. Beside text they usually match its height or a little more.',
      ctl: [ch('size', 'Icon size', opts(SIZES)), rg('size', 'Exact size', 12, 48, 1, 'px', 'Width and height of one icon.')] },
    { id: 'fill', t: 'Fill', sec: 'Style', why: 'Whether icons are outlines, solid shapes or tinted, and whether the selected one looks different.',
      ctl: [ch('fill', 'Fill', opts(FILLOPT))] },
    { id: 'place', t: 'Placement', sec: 'Layout', why: 'Where the icon sits next to its label, and how far from it.',
      ctl: [ch('place', 'Where the icon goes', opts(PLACEOPT)),
        ch('gap', 'Space between icon and label', opts([[2, 'Touching', 'Almost together.'], [4, 'Tight', 'Close, as one unit.'], [6, 'Snug', 'A little room.'], [8, 'Normal', 'The usual gap.'], [12, 'Roomy', 'Clearly two things.'], [16, 'Wide', 'Spread apart.']])),
        rg('gap', 'Exact space', 0, 24, 1, 'px', 'From the icon to its label.')] },
    { id: 'shape', extra: 1, t: 'Corners and ends', sec: 'Detail', why: 'How the ends of lines finish, how corners join, and how round the boxes inside icons are.',
      ctl: [ch('cap', 'Ends of lines', [o('round', 'Round', 'Soft, rounded ends.'), o('square', 'Square', 'Flat ends that stick out a little.'), o('butt', 'Flat', 'Flat ends that stop exactly at the end.')]),
        ch('join', 'Where lines meet', [o('round', 'Round', 'Corners softened.'), o('miter', 'Sharp', 'Corners left pointed.')]),
        ch('corner', 'Corner roundness', opts([[0, 'Square', 'No rounding at all.'], [1, 'Slight', 'Barely softened.'], [2, 'Soft', 'A gentle curve.'], [3, 'Round', 'A clear curve.'], [4, 'Rounder', 'Very curved.'], [6, 'Pill', 'As round as it goes.']])),
        rg('corner', 'Exact roundness', 0, 6, 0.25, '', 'Radius of the corners on the 24 grid.')] },
    { id: 'feel', extra: 2, t: 'Hand-drawn feel', sec: 'Detail', why: 'A little wobble and small breaks in the line, like a pen. Only for informal, personal designs.',
      ctl: [ch('rough', 'How loose', [o(0, 'Clean', 'Perfectly even.'), o(1, 'A little wobble', 'Slightly off, hardly noticed.'), o(2, 'Sketchy', 'Turned a touch, with tiny breaks.'), o(3, 'Very loose', 'Clearly drawn by hand.')])] },
    { id: 'optical', extra: 3, t: 'Optical balance', sec: 'Detail', why: 'Small icons look thinner than big ones, and sit a touch high beside lettering. This corrects both, so they look steady and not just measure steady.',
      ctl: [ch('optical', 'Adjust to the eye', [o('on', 'Adjust', 'Small icons get a slightly heavier line and sit level with the lettering.'), o('off', 'As drawn', 'Every size uses the same line and sits exactly in the middle of its box.')])] },
    { id: 'box', extra: 4, t: 'Container', sec: 'Detail', why: 'A shape behind the icon, which makes it a bigger, clearer target.',
      ctl: [ch('box', 'Behind the icon', [o('none', 'Nothing', 'The icon on its own.'), o('circle', 'Circle', 'A soft round plate.'), o('square', 'Rounded square', 'A soft square plate.'), o('tint', 'Tinted backdrop', 'A square wash of the accent colour.')])] },
    { id: 'colour', extra: 5, t: 'Colour and label weight', sec: 'Detail', why: 'The colour of the icons, and how thick the labels beside them are.',
      ctl: [ch('colour', 'Icon colour', [o('text', 'Same as the words', 'Icon and label share one colour.'), o('accent', 'Accent', 'Icons in the accent colour.'), o('muted', 'Quiet', 'A softer grey, so the words lead.')]),
        ch('lw', 'Label thickness', [o(400, 'Regular', 'Normal lettering.'), o(500, 'Medium', 'A little firmer.'), o(600, 'Firm', 'Clearly heavier.')])] },
  ];

  const defaults = { family: 'regular', stroke: 1.75, match: 'off', size: 20, fill: 'line', cap: 'round', join: 'round', corner: 2, rough: 0, gap: 8, place: 'before', optical: 'on', box: 'none', colour: 'text', lw: 500 };
  const L = (id, n, d, patch) => ({ id, n, d, patch: Object.assign({}, (FAM[patch.family] || {}).patch, patch) });
  const looks = [
    L('quiet', 'Quiet fine line', 'Thin, light icons that stay out of the way of the words.', { family: 'fine', size: 20, colour: 'muted', gap: 8, place: 'before', lw: 400 }),
    L('friendly', 'Friendly rounded', 'Soft corners, round ends and a tinted plate behind each icon.', { family: 'rounded', size: 24, fill: 'duo', box: 'tint', colour: 'accent', gap: 12, place: 'before', lw: 500 }),
    L('technical', 'Crisp technical', 'Square ends, sharp corners and an even line. Precise.', { family: 'sharp', size: 20, gap: 8, place: 'before', lw: 500 }),
    L('bold', 'Bold and solid', 'Filled icons on round plates. Easy to see from across the room.', { family: 'solid', size: 24, box: 'circle', gap: 10, place: 'before', lw: 600 }),
    L('duotone', 'Duotone accent', 'An outline over a tint, in the accent colour. Gentle depth.', { family: 'duo', size: 24, colour: 'accent', gap: 10, place: 'before', lw: 500 }),
    L('matches', 'Matches the type', 'The line is worked out from the lettering, so icon and label share one hand.', { family: 'regular', match: 'text', size: 20, gap: 8, place: 'before', optical: 'on', lw: 500 }),
    L('compact', 'Compact toolbar', 'Small, tight icons for crowded toolbars and menus.', { family: 'regular', size: 16, gap: 6, place: 'before', colour: 'text', lw: 500 }),
    L('tabbar', 'Tab bar', 'The icon above its label; the selected one fills in.', { family: 'regular', size: 24, corner: 3, fill: 'active', gap: 6, place: 'above', colour: 'muted', lw: 500 }),
  ];

  function fix(s) {
    if (typeof s.family !== 'string' || !s.family) s.family = 'regular';
    s.stroke = clamp(s.stroke, 0.75, 3.5, 1.75);
    s.size = clamp(s.size, 12, 48, 20);
    s.gap = clamp(s.gap, 0, 24, 8);
    s.corner = clamp(s.corner, 0, 6, 2);
    s.rough = Math.round(clamp(+s.rough, 0, 3, 0));
    s.lw = [400, 500, 600].includes(+s.lw) ? +s.lw : 500;
    if (!['off', 'text'].includes(s.match)) s.match = 'off';
    if (!FILLWORD[s.fill]) s.fill = 'line';
    if (!['round', 'square', 'butt'].includes(s.cap)) s.cap = 'round';
    if (!['round', 'miter'].includes(s.join)) s.join = 'round';
    if (!PLACES[s.place]) s.place = 'before';
    if (!['on', 'off'].includes(s.optical)) s.optical = 'on';
    if (!['none', 'circle', 'square', 'tint'].includes(s.box)) s.box = 'none';
    if (!['text', 'accent', 'muted'].includes(s.colour)) s.colour = 'text';
  }
  function touch(s, k) { if (k === 'stroke' && s.match === 'text') s.match = 'off'; }
  const states = [['rest', 'Resting'], ['active', 'Selected'], ['hover', 'Pointed at']];

  STUDIO.add({
    id: 'icons', ground: true, name: 'Icons',
    title: () => 'icons',
    defaults, today: I.today || {}, measured: !!I.measured,
    groups, keep: [], looks, states,
    reach: [['system', 'The icon set and its rules', 'Change how icons are drawn and placed everywhere they are used.'], ['one', 'Only the icons shown', 'Restyle just the icons drawn here and leave the rest alone.']],
    fix, touch, vars, still, live, scene, share, warn, notes, summary,
    tile: (c) => TILES[c.k] || null,
    tall: () => true,
  });
}
