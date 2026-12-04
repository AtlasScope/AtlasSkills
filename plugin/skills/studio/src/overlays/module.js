/* ===== Overlays module: dialogs, sheets, drawers, popovers, menus and tooltips, drawn over a faint copy of the page =====
   Everything that appears above the page. Each drawing is a small stage: the project's own page underneath (name,
   headline, rows, the button that opened it), the backdrop, then the panel. Foundations come from the kit. */
{
  const X = Object.assign({ measured: false, today: {}, drop: [] }, P.overlays || {});
  const KIT = !X.measured; // a project with no measured overlays follows the foundations

  /* ---- the choices ---- */
  const KINDS = [
    ['dialog', 'Dialog', 'A box in the middle that asks one question and waits for an answer.'],
    ['sheet', 'Bottom sheet', 'A panel that rises from the bottom edge, the way phone apps offer choices.'],
    ['drawer', 'Side drawer', 'A tall panel that slides in from the right edge and holds details or settings.'],
    ['popover', 'Popover', 'A small card that opens next to the button that called it.'],
    ['menu', 'Menu', 'A short list of actions that drops from a button.'],
    ['tooltip', 'Tooltip', 'A few words that name or explain a button when you point at it.'],
  ];
  const NAT = { dialog: 'centre', sheet: 'bottom', drawer: 'side', popover: 'attached', menu: 'attached', tooltip: 'attached' };
  const BACKDROPS = [
    ['dim', 'Soft dim', 'The page behind goes darker, so the panel is the only bright thing.'],
    ['blur', 'Blurred page', 'The page behind goes soft and out of focus, with a light dimming.'],
    ['tint', 'Tinted with the accent', 'A wash of the brand colour over the page.'],
    ['vignette', 'Dark edges', 'The corners darken and the middle stays lighter, drawing the eye inward.'],
    ['heavy', 'Almost black', 'The page nearly disappears. Total focus, and no sense of where you are.'],
    ['none', 'No backdrop', 'The page stays as it is. Light, but the panel has to stand out on its own.'],
  ];
  const PANELS = [
    ['kit', 'From Surface', 'Takes its colour, edge, shadow and corners from the Surface and Palette studios.'],
    ['solid', 'Solid', 'A plain opaque panel with a soft shadow.'],
    ['glass', 'Frosted glass', 'See-through and blurred, so the page glows faintly behind the words.'],
    ['outline', 'Outlined', 'A flat panel with a firm line all round and no shadow.'],
    ['raised', 'Raised high', 'A strong, deep shadow so the panel looks lifted well off the page.'],
    ['tint', 'Accent tint', 'A soft wash of the accent colour with a thin accent edge.'],
  ];
  const PLACES = [
    ['centre', 'Centred', 'In the middle of the screen.'],
    ['top', 'Near the top', 'Centred sideways but high up, so the keyboard cannot cover it.'],
    ['bottom', 'From the bottom', 'Fixed to the bottom edge, as wide as the screen.'],
    ['side', 'From the side', 'Fixed to the right edge and as tall as the screen.'],
    ['full', 'Full screen', 'Covers everything, which suits phones and long tasks.'],
    ['attached', 'Next to its button', 'Opens just under the button that called it.'],
  ];
  const SIZES = [['sm', 'Compact', 'About a sixth narrower than usual.'], ['md', 'Standard', 'The usual width for this kind of panel.'], ['lg', 'Roomy', 'About a fifth wider, with space for longer words.']];
  const ENTERS = [
    ['grow', 'Fade and grow', 'Fades in while growing slightly from its centre.'],
    ['fade', 'Fade only', 'Appears in place and does not travel at all.'],
    ['pop', 'Springy pop', 'Starts small and overshoots a touch before settling.'],
    ['up', 'Slide up', 'Rises from below. A sheet comes all the way from the edge.'],
    ['side', 'Slide from the side', 'Moves in from the right. A drawer comes all the way from the edge.'],
    ['drop', 'Drop in', 'Falls in gently from above.'],
    ['none', 'No movement', 'Appears and disappears at once.'],
  ];
  const TIMES = { quick: 140, normal: 220, calm: 340, slow: 520 };
  const TIMEOPTS = [['kit', 'From Motion', 'Uses the arriving time of the Motion studio.'], ['quick', 'Quick', '140 ms. Snappy, almost instant.'], ['normal', 'Normal', '220 ms. Smooth without making anyone wait.'], ['calm', 'Calm', '340 ms. Unhurried and gentle.'], ['slow', 'Slow', '520 ms. Theatrical, and too long for something used often.']];
  const CLOSES = [
    ['cross', 'Cross in the corner', 'A small x at the top right. Everyone knows it.'],
    ['text', 'Close in words', 'A plain Close button in the header. Impossible to misread.'],
    ['handle', 'Drag handle', 'A small bar at the top to pull down, as on a phone sheet.'],
    ['key', 'Esc key tag', 'A small Esc tag in the corner. Desktop only, so nothing for fingers.'],
    ['circle', 'Floating round cross', 'A round button hanging over the panel corner on the backdrop.'],
    ['outside', 'Tap outside only', 'No visible control. Tapping the backdrop or pressing Escape closes it.'],
  ];
  const MENUS = [
    ['plain', 'Plain list', 'Words only, one under another.'],
    ['icons', 'Icons and shortcuts', 'An icon before each action and the keyboard shortcut after it.'],
    ['grouped', 'Grouped with headings', 'Actions sorted under small headings, with the risky one last.'],
    ['grid', 'Icon grid', 'Big icons in rows with a word under each. Quick to hit on touch.'],
    ['cards', 'Two lines each', 'A name and a detail line for each item, like a list of recent things.'],
  ];
  const TIPS = [['dark', 'Dark', 'A dark label that stands out on any page.'], ['light', 'Light', 'A light label with a soft shadow.'], ['accent', 'Accent colour', 'Filled with the brand colour.'], ['glass', 'Frosted', 'A dark see-through label.'], ['outline', 'Outlined', 'A page-coloured label with a firm line.']];
  const RADS = { kit: null, square: 0, small: 6, medium: 10, large: 18, soft: 28 };
  const RADOPTS = [['kit', 'From Surface', 'Takes the card corners from the Surface studio.'], ['square', 'Square', 'Sharp corners, no rounding.'], ['small', 'Slightly rounded', '6 px. Barely there.'], ['medium', 'Rounded', '10 px. A friendly, common size.'], ['large', 'Very rounded', '18 px. Soft and playful.'], ['soft', 'Pill-like', '28 px. As round as a panel can look.']];
  const FOOTS = [['right', 'Right-aligned', 'Cancel and the main action together on the right.'], ['stack', 'Full width, stacked', 'The main action across the whole width, Cancel under it. Easy for thumbs.'], ['split', 'Split in half', 'Two equal buttons side by side.'], ['single', 'Main action only', 'No Cancel button. Closing is left to the corner or the backdrop.']];

  /* ---- state ---- */
  const LISTS = { which: KINDS, backdrop: BACKDROPS, panel: PANELS, place: PLACES, size: SIZES, enter: ENTERS, time: TIMEOPTS, close: CLOSES, menu: MENUS, tip: TIPS, rad: RADOPTS, footer: FOOTS, arrow: [['yes'], ['no']] };
  const defaults = Object.assign({
    which: 'dialog', backdrop: 'dim', panel: KIT ? 'kit' : 'solid', place: 'centre', size: 'md', enter: 'grow', time: KIT ? 'kit' : 'normal', close: 'cross',
    menu: 'icons', tip: 'dark', arrow: 'yes', rad: KIT ? 'kit' : 'medium', footer: 'right', glass: 70, dim: 45, blurpx: 8,
  });
  const known = (k, v) => LISTS[k].some((a) => a[0] === v) || (MO['overlays.' + k] || []).some((a) => a && String(a[0]) === String(v));
  const clamp = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
  function fix(s) {
    for (const k in LISTS) if (typeof s[k] !== 'string' || !known(k, s[k])) s[k] = defaults[k];
    s.glass = Math.round(clamp(s.glass, 20, 95, 70)); s.dim = Math.round(clamp(s.dim, 10, 90, 45)); s.blurpx = Math.round(clamp(s.blurpx, 2, 24, 8));
    if (s.which === 'tooltip') s.place = 'attached';
  }
  function pick(s, c) {
    if (c.k === 'which') s.place = NAT[s.which] || 'centre';
    if (['menu'].includes(c.k)) { s.which = 'menu'; if (!['attached', 'top', 'bottom', 'full'].includes(s.place)) s.place = 'attached'; }
    if (['tip', 'arrow'].includes(c.k)) { s.which = 'tooltip'; s.place = 'attached'; }
    if (s.which === 'tooltip' && ['backdrop', 'panel', 'close', 'footer', 'place', 'size'].includes(c.k)) { s.which = 'dialog'; if (c.k !== 'place') s.place = 'centre'; }
    if (s.which === 'menu' && ['close', 'footer'].includes(c.k)) { s.which = 'dialog'; s.place = 'centre'; }
  }
  const kindName = (s) => (KINDS.find((x) => x[0] === s.which) || KINDS[0])[1].toLowerCase();
  const nameOf = (list, v) => (list.find((x) => x[0] === v) || [v, v])[1];

  /* ---- vars and classes ---- */
  function vars(s) {
    const K = kit();
    const r = RADS[s.rad] == null ? K.r : RADS[s.rad], ms = TIMES[s.time] || K.mo.dur;
    return {
      '--ov-r': Math.min(r, 40) + 'px', '--ov-dur': ms + 'ms', '--ov-ease': K.mo.easeOut, '--ov-f': { sm: 0.84, lg: 1.22 }[s.size] || 1,
      '--ov-glass': s.glass + '%', '--ov-dim': (s.dim / 100).toFixed(2), '--ov-blur': s.blurpx + 'px',
    };
  }
  const cls = (s) => Object.keys(LISTS).map((k) => `ov-${k}-${s[k]}`).join(' ') + ` ov-glassq-${s.glass < 55 ? 'low' : 'ok'}`;

  /* ---- words ---- */
  const MI = [['eye', 'Open', '⌘O'], ['settings', 'Rename', '⌘R'], ['copy', 'Duplicate', '⌘D'], ['upload', 'Share', '⌘S'], ['trash', 'Archive', '⌫']];
  const GI = [['eye', 'Open'], ['copy', 'Copy'], ['upload', 'Share'], ['download', 'Export'], ['star', 'Pin'], ['trash', 'Archive']];
  const SHEET = [['copy', 'Copy a link'], ['mail', 'Send to a teammate'], ['download', 'Export a copy']];
  const TRIG = { dialog: ['Continue', null], sheet: ['Share', null], drawer: ['Details', null], popover: ['Add', null], menu: ['More', 'more'], tooltip: ['Information', 'info'] };

  /* ---- drawing ---- */
  function page(s, K, live) {
    const W = K.w, [lab, icon] = TRIG[s.which] || TRIG.dialog, tag = live ? 'button' : 'span', n = live ? 3 : 2;
    const trig = icon
      ? `<${tag} class="ov-trig ov-sq"${live ? ' type="button" data-ov-open' : ''} aria-label="${esc(lab)}">${K.icon(icon, 16)}</${tag}>`
      : `<${tag} class="ov-trig"${live ? ' type="button" data-ov-open' : ''}>${esc(lab)}</${tag}>`;
    return `<div class="ov-page"><div class="ov-hd"><b class="ov-brand">${esc(W.name)}</b><span class="ov-nav"><i></i><i></i><i></i></span>${trig}</div>`
      + `<h3 class="ov-h k-h">${esc(W.headline)}</h3><ul class="ov-rows">${W.rows.slice(0, n).map((r) => `<li><span>${esc(r[0])}</span><em>${esc(r[1])}</em></li>`).join('')}</ul></div>`;
  }
  function closers(s, K) {
    const x = (c, inner, label) => `<button type="button" class="${c}" data-ov-close aria-label="${label}">${inner}</button>`;
    const out = { head: '', abs: '', grab: '' };
    if (s.close === 'cross') out.abs = x('ov-x', K.icon('close', 16) || '×', 'Close');
    else if (s.close === 'text') out.head = x('ov-xt', 'Close', 'Close');
    else if (s.close === 'handle') out.grab = '<span class="ov-grab" data-ov-close data-ov-drag role="button" aria-label="Close"></span>';
    else if (s.close === 'key') out.abs = x('ov-esc', 'Esc', 'Close');
    else if (s.close === 'circle') out.abs = x('ov-xc', K.icon('close', 16) || '×', 'Close');
    return out;
  }
  function foot(s, K) {
    return `<div class="ov-ft">${s.footer === 'single' ? '' : '<button type="button" class="ov-b ov-b2" data-ov-close>Cancel</button>'}<button type="button" class="ov-b" data-ov-close>${esc(K.w.action)}</button></div>`;
  }
  function menu(s, K, o) {
    const ic = (n, px) => K.icon(n, px) || '';
    const mi = (inner, extra = '') => `<li class="ov-mi${extra}" role="menuitem" tabindex="-1" data-ov-close>${inner}</li>`;
    const pt = (i) => (o.point && i === 1 ? ' ov-pt' : '');
    let items;
    if (s.menu === 'plain') items = MI.slice(0, o.tile ? 4 : 5).map((m, i) => mi(esc(m[1]), pt(i) + (m[1] === 'Archive' ? ' ov-bad' : '')));
    else if (s.menu === 'grid') return `<ul class="ov-ml" role="menu">${GI.slice(0, o.tile ? 4 : 6).map((m, i) => mi(`<span class="ov-ico">${ic(m[0], 20)}</span>${esc(m[1])}`, pt(i) + (m[1] === 'Archive' ? ' ov-bad' : ''))).join('')}</ul>`;
    else if (s.menu === 'cards') items = K.w.rows.slice(0, o.tile ? 3 : 4).map((r, i) => mi(`<span>${esc(r[0])}</span><small class="ov-md">${esc(r[1] || r[2] || '')}</small>`, pt(i)));
    else if (s.menu === 'grouped') {
      const h = (t) => `<li class="ov-mh" role="presentation">${t}</li>`, row = (m, i) => mi(`<span class="ov-ico">${ic(m[0], 15)}</span>${esc(m[1])}`, pt(i) + (m[1] === 'Archive' ? ' ov-bad' : ''));
      items = o.tile ? [h('This item'), row(MI[0], 0), row(MI[1], 1), h('Danger'), row(MI[4], 4)] : [h('This item'), row(MI[0], 0), row(MI[1], 1), row(MI[2], 2), h('Share'), row(MI[3], 3), h('Danger'), row(MI[4], 4)];
    } else items = MI.slice(0, o.tile ? 4 : 5).map((m, i) => mi(`<span class="ov-ico">${ic(m[0], 16)}</span>${esc(m[1])}<span class="ov-mk">${m[2]}</span>`, pt(i) + (m[1] === 'Archive' ? ' ov-bad' : '')));
    return `<ul class="ov-ml" role="menu">${items.join('')}</ul>`;
  }
  function panel(s, K, o) {
    const W = K.w, row = W.rows[0], C = closers(s, K), k = s.which;
    const attrs = `class="ov-pnl${o.half ? ' ov-half' : ''}" tabindex="-1" role="${k === 'tooltip' ? 'tooltip' : k === 'menu' ? 'presentation' : 'dialog'}"${k === 'dialog' || k === 'sheet' || k === 'drawer' ? ' aria-modal="true"' : ''}`;
    const top = (t) => `<div class="ov-top"><h4 class="ov-t">${esc(t)}</h4>${C.head}</div>`;
    let inner;
    if (k === 'tooltip') inner = `<span class="ov-tt">${esc(W.hint)}</span>`;
    else if (k === 'menu') inner = menu(s, K, o);
    else if (k === 'popover') inner = `${C.grab}${top(W.field)}<span class="ov-fld">${esc(W.placeholder || W.field)}</span>${o.tile ? '' : `<small class="ov-mut">${esc(W.hint)}</small>`}${foot(s, K)}`;
    else if (k === 'sheet') inner = `${C.grab}${top('Share “' + row[0] + '”')}<ul class="ov-sl">${SHEET.slice(0, o.tile ? 1 : 3).map((m) => `<li><span class="ov-ico">${K.icon(m[0], 18) || ''}</span>${esc(m[1])}</li>`).join('')}</ul>${foot(s, K)}`;
    else if (k === 'drawer') inner = `${C.grab}${top(row[0])}<dl class="ov-dl">${W.rows.slice(0, o.tile ? 1 : 4).map((r) => `<div><dt>${esc(r[0])}</dt><dd>${esc(r[1] || r[2] || '')}</dd></div>`).join('')}</dl>${foot(s, K)}`;
    else inner = `${C.grab}${top('Continue with “' + row[0] + '”?')}<p class="ov-p">${row[1] ? esc(row[1]) + '. ' : ''}Everyone with access will see the change.</p>${foot(s, K)}`;
    return `<div ${attrs}>${inner}${k === 'menu' || k === 'tooltip' ? '' : C.abs}</div>`;
  }
  function layer(s, K, o = {}) {
    const sc = s.which === 'tooltip' ? '' : `<div class="ov-scrim${o.half ? ' ov-half' : ''}" data-ov-close></div>`;
    return sc + panel(s, K, o);
  }
  function stage(s, K, o) {
    return `<div class="ov-stage">${page(s, K, o.live)}<div class="ov-layer">${o.closed ? '' : layer(s, K, o)}</div></div>`;
  }
  const root = (s, K, size, inner, extra = '') => `<div class="kit ov ov-${size} ${extra} ${cls(s)}" style="${kitCss(K)};${varsCss(vars(s))}">${inner}</div>`;

  function still(s, opt = {}) {
    const K = kit();
    let t = s;
    if (opt.state === 'point' && s.which !== 'menu') { t = Object.assign({}, s, { which: 'menu', place: 'attached' }); }
    const o = { tile: !!opt.tile, half: opt.tile === 'enter' || opt.state === 'closing', point: opt.state === 'point' };
    return root(t, K, opt.tile ? 'tile' : 'card', stage(t, K, o), 'ov-static');
  }

  /* ---- the live preview: a button opens the overlay, Escape and the backdrop close it ---- */
  let CUR = null, OPEN = true;
  const LIVE_NOTE = 'Press the button to open it. Escape, the backdrop and any close control put it away.';
  function openIt(r, s) {
    const lay = r.querySelector('.ov-layer');
    if (!lay || lay.firstChild) return;
    const K = kit();
    lay.innerHTML = layer(s, K, { live: true });
    r.classList.remove('ov-idle'); OPEN = true;
    const p = lay.querySelector('.ov-pnl');
    if (p) p.focus({ preventScroll: true });
    const drag = lay.querySelector('[data-ov-drag]');
    if (drag && p) drag.onpointerdown = (e) => {
      const y0 = e.clientY; let dy = 0;
      p.style.animation = 'none'; drag.setPointerCapture(e.pointerId);
      drag.onpointermove = (m) => { dy = Math.max(0, m.clientY - y0); p.style.translate = `0 ${dy}px`; };
      drag.onpointerup = () => { drag.onpointermove = drag.onpointerup = null; if (dy > 60) { p.style.translate = ''; p.style.animation = ''; closeIt(r); } else { p.style.translate = ''; p.style.animation = ''; } };
    };
  }
  function closeIt(r) {
    const lay = r.querySelector('.ov-layer'), p = lay && lay.querySelector('.ov-pnl');
    if (!p || p.classList.contains('ov-out')) return;
    OPEN = false;
    const sc = lay.querySelector('.ov-scrim');
    p.classList.add('ov-out'); if (sc) sc.classList.add('ov-out');
    let done = false;
    const end = () => { if (done) return; done = true; lay.innerHTML = ''; r.classList.add('ov-idle'); const t = r.querySelector('[data-ov-open]'); if (t && r.isConnected) t.focus({ preventScroll: true }); };
    const none = getComputedStyle(p).animationName === 'none';
    if (none) return end();
    p.addEventListener('animationend', end, { once: true });
    setTimeout(end, (parseFloat(getComputedStyle(p).animationDuration) || 0.3) * 1000 + 150);
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && CUR && CUR.isConnected) closeIt(CUR); });
  function live(el, s) {
    const K = kit();
    el.innerHTML = root(s, K, 'live', `<div class="ov-ctrl"><button type="button" class="ov-go" data-ov-open>Open the ${esc(kindName(s))}</button><span class="ov-note">${LIVE_NOTE}</span></div>`
      + stage(s, K, { live: true, closed: true }) + `<p class="ov-meta">${esc(summary(s))}. ${s.time === 'kit' ? 'Timing follows the Motion studio' : nameOf(TIMEOPTS, s.time) + ' timing'} (${TIMES[s.time] || K.mo.dur} ms).</p>`, 'ov-idle');
    const r = CUR = el.firstElementChild;
    r.addEventListener('click', (e) => {
      const t = e.target.closest('[data-ov-open],[data-ov-close]');
      if (!t || !r.contains(t)) return;
      if (t.hasAttribute('data-ov-open')) { if (r.querySelector('.ov-pnl')) closeIt(r); else openIt(r, s); } else closeIt(r);
    });
    if (OPEN) requestAnimationFrame(() => { if (r.isConnected) openIt(r, s); });
  }

  /* ---- checks and the proposal ---- */
  const hex = (h) => /^#[0-9a-f]{6}$/i.test(String(h || ''));
  const mix = (a, b, t) => { const x = COLOUR.hexRgb(a), y = COLOUR.hexRgb(b); return COLOUR.rgbHex(x.map((v, i) => v + (y[i] - v) * t)); };
  function warn(s) {
    const out = [], K = kit(), touch = TOUCH || (typeof VIEW !== 'undefined' && VIEW === 'phone');
    const modal = ['dialog', 'sheet', 'drawer'].includes(s.which);
    const visible = ['cross', 'text', 'circle'].includes(s.close) || (s.close === 'handle' && ['bottom', 'full'].includes(s.place)) || (s.close === 'key' && !touch) || s.footer !== 'single';
    if (modal && !visible) out.push({ k: 'close', t: `This ${kindName(s)} has no visible way to close. Only Escape or a tap on the backdrop works, and people on touch screens or with a screen reader will not find that. Add a close button or a Cancel button.` });
    if (s.place === 'full' && modal && ['outside', 'key'].includes(s.close) && visible) out.push({ k: 'close', soft: true, t: 'A full-screen panel leaves nothing to tap outside it. On a phone it needs a drag handle or a close control at the top, where thumbs look first.' });
    if (s.which === 'tooltip') out.push({ k: 'which', soft: !touch, t: 'Touch screens have no hover, so a tooltip never appears for most phone users. Anything people must know has to be written on the page itself, with the tooltip as a bonus.' });
    if (s.panel === 'glass' && [K.c.page, K.c.text2, K.c.surface, K.c.text].every(hex)) {
      const a = { dim: s.dim / 100, blur: 0.14, tint: s.dim / 140, vignette: s.dim / 190, none: 0, heavy: 0.8 }[s.backdrop] ?? 0.3;
      const behind = mix(mix(K.c.page, K.c.text, 0.35), '#000000', a), bg = mix(behind, K.c.surface, s.glass / 100);
      const r = COLOUR.ratio(K.c.text2, bg);
      if (r < 4.5) out.push({ k: 'panel', t: `Words on a frosted panel this see-through would measure about ${(Math.floor(r * 10) / 10).toFixed(1)} to 1 against what shows through it. It needs 4.5 to 1. Make the glass less see-through or darken the backdrop.` });
    }
    return out;
  }
  function notes(s) {
    const K = kit(), out = [], ms = TIMES[s.time] || K.mo.dur, nm = (l, v) => nameOf(l, v).toLowerCase();
    out.push(`Overlay: a ${kindName(s)}, ${nm(PLACES, s.place)}, ${nm(SIZES, s.size)} width. Use one shared overlay component with these kinds, not separate one-off boxes; use the native dialog element or the platform popover where possible so focus and layering come for free.`);
    out.push(`Overlay backdrop: ${nm(BACKDROPS, s.backdrop)}${['dim', 'tint', 'vignette'].includes(s.backdrop) ? ` at ${s.dim}% strength` : s.backdrop === 'blur' ? ` with a ${s.blurpx}px blur` : ''}. Tokens: --overlay-scrim, --overlay-blur. Tooltips never get a backdrop.`);
    out.push(`Overlay panel: ${nm(PANELS, s.panel)}${s.panel === 'glass' ? ` at ${s.glass}% opacity with a 18px blur` : ''}; corners ${s.rad === 'kit' ? 'from the surface radius token' : nm(RADOPTS, s.rad)}. Tokens: --overlay-bg, --overlay-edge, --overlay-shadow, --overlay-radius.`);
    out.push(`Overlay motion: ${nm(ENTERS, s.enter)}, ${ms} ms${s.time === 'kit' ? ' (the Motion arriving time)' : ''}, leaving by the same movement in reverse. With reduced motion, use a plain fade or none.`);
    if (['dialog', 'sheet', 'drawer', 'popover'].includes(s.which)) out.push(`Overlay closing: ${nm(CLOSES, s.close)}; footer ${nm(FOOTS, s.footer)}. Escape, a click on the backdrop and the close control all close it, and focus returns to the button that opened it.`);
    if (s.which === 'menu') out.push(`Overlay menu: ${nm(MENUS, s.menu)}. Arrow keys move between items, Escape closes, the risky action comes last.`);
    if (s.which === 'tooltip') out.push(`Overlay tooltip: ${nm(TIPS, s.tip)}, ${s.arrow === 'yes' ? 'with' : 'without'} an arrow. Show on hover and keyboard focus, never as the only place a fact appears.`);
    return out;
  }

  /* ---- controls ---- */
  const chip = (k, label, list) => ch(k, label, list.map((x) => o(x[0], x[1], x[2])));
  const groups = [
    { id: 'which', t: 'Which overlay', sec: 'Overlay', why: 'What is shown above the page. Switching it redraws everything else for that kind.', ctl: [chip('which', 'What appears', KINDS)] },
    { id: 'backdrop', t: 'Backdrop', sec: 'Overlay', why: 'What happens to the page behind the panel.',
      ctl: [chip('backdrop', 'Behind the panel', BACKDROPS), rg('dim', 'How dark', 10, 90, 5, '%', 'Strength of the dimming, tint or dark edges.', { show: (s) => ['dim', 'tint', 'vignette'].includes(s.backdrop) }), rg('blurpx', 'How blurred', 2, 24, 1, 'px', 'Blur on the page behind.', { show: (s) => s.backdrop === 'blur' })] },
    { id: 'panel', t: 'Panel style', sec: 'Overlay', why: 'The material of the panel itself: its colour, edge and shadow.',
      ctl: [chip('panel', 'Panel material', PANELS), rg('glass', 'How see-through', 20, 95, 5, '%', 'Lower lets more of the page show through.', { show: (s) => s.panel === 'glass' })] },
    { id: 'place', t: 'Placement and size', short: 'Placement', sec: 'Overlay', why: 'Where the panel sits on the screen and how wide it is.', ctl: [chip('place', 'Where it sits', PLACES), chip('size', 'How wide', SIZES)] },
    { id: 'motion', t: 'Arriving and leaving', short: 'Motion', sec: 'Overlay', why: 'How the panel comes in and goes away. It leaves by the same movement, backwards.', ctl: [chip('enter', 'How it moves', ENTERS), chip('time', 'How long it takes', TIMEOPTS)] },
    { id: 'close', t: 'Closing', sec: 'Overlay', why: 'What the person uses to put the panel away. Escape and a click on the backdrop always work in the preview.', ctl: [chip('close', 'Way to close', CLOSES)] },
    { id: 'menu', extra: 1, t: 'Menu style', sec: 'Details', why: 'How the items of a menu are laid out. Picking one shows the menu.', ctl: [chip('menu', 'Menu layout', MENUS)] },
    { id: 'tip', extra: 2, t: 'Tooltip style', sec: 'Details', why: 'The look of the small label that names a button. Picking one shows the tooltip.', ctl: [chip('tip', 'Label look', TIPS), ch('arrow', 'Pointer', [o('yes', 'With an arrow', 'A small arrow points to the button it describes.'), o('no', 'No arrow', 'A plain label under the button.')])] },
    { id: 'rad', extra: 3, t: 'Corner radius', sec: 'Details', why: 'How round the panel corners are.', ctl: [chip('rad', 'Corners', RADOPTS)] },
    { id: 'footer', extra: 4, t: 'Footer buttons', sec: 'Details', why: 'How the buttons at the bottom of a dialog, sheet, drawer or popover are laid out.', ctl: [chip('footer', 'Button layout', FOOTS)] },
  ];
  const TILES = {};
  ['which', 'backdrop', 'panel', 'place', 'size', 'enter', 'close', 'menu', 'tip', 'arrow', 'rad', 'footer'].forEach((k) => { TILES[k] = { wide: true }; });

  const L = (id, n, d, patch) => ({ id, n, d, patch: Object.assign({}, defaults, patch) });
  const looks = [
    L('quiet', 'Quiet confirmation', 'A calm centred dialog over a soft dim. Does its job and leaves.', { time: KIT ? 'kit' : 'normal' }),
    L('phone', 'Phone bottom sheet', 'Rises from the bottom with a handle and a full-width action.', { which: 'sheet', place: 'bottom', enter: 'up', close: 'handle', footer: 'stack', rad: 'large' }),
    L('glass', 'Frosted glass', 'A see-through panel over a blurred page. Airy, and only safe with strong text.', { panel: 'glass', backdrop: 'blur', glass: 78, enter: 'fade', rad: 'large' }),
    L('drawer', 'Working drawer', 'A tall panel from the right for details, with the page still in sight.', { which: 'drawer', place: 'side', enter: 'side', backdrop: 'dim', dim: 25, close: 'text', panel: 'solid', rad: 'square' }),
    L('command', 'Command menu', 'A grouped list near the top of the screen, like a quick-actions palette.', { which: 'menu', place: 'top', menu: 'grouped', panel: 'raised', enter: 'drop', time: 'quick', backdrop: 'blur', dim: 30, rad: 'medium' }),
    L('alert', 'Bold alert', 'Almost black behind, an outlined box and a springy pop. Impossible to miss.', { backdrop: 'heavy', panel: 'outline', enter: 'pop', rad: 'square', footer: 'split', close: 'circle' }),
    L('popover', 'Light popover', 'A small card beside its button, no backdrop, closes on any outside click.', { which: 'popover', place: 'attached', backdrop: 'none', panel: 'solid', enter: 'fade', time: 'quick', close: 'outside', rad: 'medium' }),
    L('tooltip', 'Dark tooltip', 'A short dark label with an arrow, shown on hover.', { which: 'tooltip', place: 'attached', backdrop: 'none', enter: 'fade', time: 'quick', tip: 'dark', arrow: 'yes' }),
  ];
  const summary = (s) => {
    const l = looks.find((x) => Object.keys(x.patch).every((k) => sameValue(x.patch[k], s[k])));
    return l ? l.n : `${cap(kindName(s))}, ${nameOf(BACKDROPS, s.backdrop).toLowerCase()}, ${nameOf(PANELS, s.panel).toLowerCase()}`;
  };

  STUDIO.add({
    id: 'overlays', ground: true, name: 'Overlays',
    title: () => 'dialogs, sheets and menus',
    defaults: Object.assign({}, defaults), today: X.today || {}, measured: !!X.measured,
    groups, keep: [], looks,
    fix, pick, vars, still, live, warn, notes, summary,
    states: [['open', 'Open'], ['closing', 'Closing'], ['point', 'Menu item pointed at']],
    reach: [['system', 'The shared overlay parts', 'Change the shared scrim, panel and motion settings, so every dialog, sheet and menu follows them.'], ['one', 'Only the overlay shown', 'Change just this overlay and leave the others as they are.']],
    tile: (c) => TILES[c.k] || null,
    tall: () => true,
  });
}
