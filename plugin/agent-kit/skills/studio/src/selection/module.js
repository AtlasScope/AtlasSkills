/* ===== Selection module: every way a person picks something =====
   Checkboxes, radio buttons, switches, chips, segmented controls, choice cards and a slider, drawn with the kit and the
   project's own words. Every control in the working preview really toggles. The look is a few keys on the wrapper
   (se-box-classic, se-sw-pill ...) so an agent can add a choice by styling one class. */
{
  const X = Object.assign({ measured: false, today: {}, drop: [] }, P.selection || {});
  const W = X.words && typeof X.words === 'object' ? X.words : {};
  const R = COLOUR;

  /* ---- the choices ---- */
  const BOX = {
    classic: ['Classic square', 'A small square with sharp corners and a tick. The one everybody knows.'],
    rounded: ['Soft square', 'Rounded corners, filled solid when chosen. Friendly without being childish.'],
    circle: ['Round tick', 'A circle with a tick inside, like a to-do list being ticked off.'],
    tile: ['Filled tile', 'A softly shaded tile with generous corners that fills with colour when chosen.'],
    bold: ['Bold outline', 'A heavy outline that changes colour, with the tick drawn in the same colour. Loud and clear.'],
    minimal: ['Minimal tick', 'The box disappears once chosen and only a coloured tick is left.'],
    colour: ['Colour only', 'A box that only changes colour when chosen, with no tick. Quiet, but easy to miss.'],
  };
  const SW = {
    pill: ['Pill', 'A rounded track with a round knob. The standard switch.'],
    flat: ['Flat track', 'A flat bar with a square knob and no outline. Modern and plain.'],
    square: ['Square', 'An outlined square-cornered track and knob. Technical and precise.'],
    icons: ['Tiny icons', 'The knob carries a tick when on and a cross when off, so it never relies on colour.'],
    words: ['On and Off words', 'A wider track that spells out On or Off. Nothing to guess.'],
    thin: ['Thin track, big knob', 'A hairline track with a large knob that sits proud of it.'],
  };
  const CHIP = {
    filled: ['Filled', 'Grey when off, solid colour when chosen.'],
    outline: ['Outline', 'An outline that turns to the chosen colour, with no fill.'],
    soft: ['Soft tint', 'A pale wash of colour behind the words. Gentle, but colour is the only sign.'],
    tick: ['Tick appears', 'A tick slides in beside the words when chosen.'],
    remove: ['Removable', 'A plus when off and a cross when chosen, like tags you add and take away.'],
    dot: ['Dot', 'A small dot before the words that fills in when chosen.'],
    tag: ['Tag', 'Square corners and a coloured edge on the left. Reads like a label.'],
  };
  const SEG = {
    slide: ['Sliding pill', 'A solid pill slides to the chosen option.'],
    raised: ['Raised tab', 'A sunken track with a raised tab that slides to the chosen option.'],
    line: ['Line underneath', 'Plain words with a coloured line that slides underneath the chosen one.'],
    boxed: ['Boxed', 'One bordered box split into parts, the chosen part filled in.'],
    separate: ['Separate buttons', 'Each option its own button with a gap between, the chosen one outlined.'],
    words: ['Plain words', 'No box at all. The chosen word is bolder and coloured.'],
  };
  const CARD = {
    edge: ['Edge highlight', 'A strong coloured edge down the left side of the chosen card.'],
    badge: ['Corner badge', 'A small round tick badge pops onto the corner of the chosen card.'],
    radio: ['Radio inside', 'A radio button inside each card, so it is obvious it is a choice.'],
    tint: ['Tinted', 'The chosen card takes a wash of colour. Colour is the only sign of choice.'],
    ring: ['Outer ring', 'A ring with a small gap around the chosen card.'],
    lift: ['Raised', 'The chosen card lifts off the page with a shadow.'],
  };
  const SEL = {
    kit: ['From Palette', 'The accent colour from the Palette studio, or a calm blue when it is not open.'],
    text: ['Text colour', 'The same colour as the words. Monochrome and quiet.'],
    ok: ['Success green', 'The palette’s green for good news. Reads as “yes”.'],
    fill: ['Solid fill', 'The palette’s solid fill colour, used for the main button.'],
    warn: ['Amber', 'The palette’s warning colour. Eye-catching, best for things to notice.'],
  };
  const MOVE = {
    draw: ['Draws in', 'The tick is drawn like a pen stroke and the knob glides across.'],
    pop: ['Pops', 'The tick and the dot burst in with a little overshoot.'],
    spring: ['Springs', 'Everything overshoots and settles, like a real switch.'],
    fade: ['Fades', 'The mark fades in and the knob eases across. Calm.'],
    none: ['Instant', 'No movement. The change simply happens.'],
  };
  const SPEED = { kit: ['From Motion', 'The duration from the Motion studio, or a calm 220ms when it is not open.'], quick: ['Quick', '120 milliseconds. Snappy, almost instant.'], steady: ['Steady', '240 milliseconds. Easy to see and not slow.'], slow: ['Slow', '420 milliseconds. Deliberate and soft.'] };
  const SPEEDMS = { quick: 120, steady: 240, slow: 420 };
  const OFF = {
    faint: ['Faint', 'A hairline edge. Pretty, but easy to miss.'],
    soft: ['Soft', 'The palette’s control colour. A calm edge that is still visible.'],
    clear: ['Clear', 'A mid-grey edge that is easy to see.'],
    bold: ['Bold', 'A dark, thicker edge. Impossible to miss.'],
  };
  const DIS = {
    faded: ['Faded', 'The whole control fades back.'],
    grey: ['Grey', 'The colour drains away and only a flat grey remains.'],
    dashed: ['Dashed edge', 'Faded, with a dashed edge so it looks switched off.'],
    hatched: ['Stripes', 'Faded, with fine diagonal stripes. Unmistakably unavailable.'],
  };
  const SLIDER = {
    thin: ['Thin line', 'A hairline with a round handle.'],
    thick: ['Chunky bar', 'A fat bar that fills as you slide.'],
    notched: ['Marked steps', 'Small marks along the line and a slim handle.'],
    ring: ['Ring handle', 'A hollow ring handle on a fine line.'],
    bubble: ['Value bubble', 'A pill handle with the number written inside.'],
  };
  const SIZES = { 16: ['Small', 'Compact boxes and dots, 16px.'], 18: ['Medium', 'A little under the usual size, 18px.'], 21: ['Large', 'Easier to hit, 21px.'], 26: ['Big', '26px. Comfortable on a phone.'], 30: ['Huge', '30px. Very easy to hit.'] };
  const HITN = { 0: 'Tight', 6: 'Snug', 10: 'Even', 16: 'Roomy', 22: 'Wide' };
  const COLOUR_ONLY = { box: ['colour'], chip: ['soft'], card: ['tint'] };

  /* ---- numbers and colours worked out from the foundations ---- */
  const clamp = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
  const isHex = (x) => /^#[0-9a-f]{6}$/i.test(String(x || ''));
  const onOf = (h) => (isHex(h) ? (R.lum(h) > 0.45 ? '#111418' : '#ffffff') : '#ffffff');
  const sizeOf = (s, K) => (s.size === 'kit' ? clamp(Math.round(K.sp.controlH * 0.5), 16, 28, 20) : s.size);
  const hitOf = (s, K) => sizeOf(s, K) + s.hit;
  const msOf = (s, K) => (s.speed === 'kit' ? K.mo.dur : SPEEDMS[s.speed] || K.mo.dur);
  function selOf(s, K) {
    const c = K.c;
    if (s.sel === 'text') return [c.text, isHex(c.page) ? c.page : onOf(c.text)];
    if (s.sel === 'ok') return [c.ok, onOf(c.ok)];
    if (s.sel === 'fill') return [c.fill, c.onFill || onOf(c.fill)];
    if (s.sel === 'warn') return [c.warn, onOf(c.warn)];
    return [c.accent, c.onAccent || onOf(c.accent)];
  }
  const edgeOf = (s, K) => ({ faint: K.c.line, soft: K.c.control, clear: K.c.text3, bold: K.c.text2 }[s.off] || K.c.control);

  function vars(s) {
    const K = kit(), sz = sizeOf(s, K), hit = hitOf(s, K), [on, onfg] = selOf(s, K);
    return {
      '--se-sz': sz + 'px', '--se-hit': hit + 'px', '--se-ch': Math.max(24, hit) + 'px', '--se-fs': Math.max(13, Math.round(sz * 0.7)) + 'px',
      '--se-on': on, '--se-onfg': onfg, '--se-edge': edgeOf(s, K), '--se-bw': (s.off === 'bold' ? 2 : s.off === 'faint' ? 1 : 1.5) + 'px',
      '--se-t': msOf(s, K) + 'ms', '--se-e': K.mo.ease, '--se-ic': Math.round(sz * 0.62),
    };
  }
  const rootCls = (s) => ['box', 'sw', 'chip', 'seg', 'card', 'sel', 'size', 'move', 'speed', 'off', 'slider', 'dis', 'hit', 'guide'].map((k) => `se-${k}-${String(s[k]).replace(/[^\w-]/g, '')}`).join(' ');

  /* ---- words ---- */
  function words() {
    const w = kit().w, arr = (x, d) => (Array.isArray(x) && x.length ? x.map(String) : d);
    const rows = w.rows.map((r) => r[0]).filter(Boolean);
    const SL = Object.assign({ label: 'Amount', min: 0, max: 100, unit: '%' }, W.slider && typeof W.slider === 'object' ? W.slider : {});
    SL.min = +SL.min || 0; SL.max = +SL.max > SL.min ? +SL.max : SL.min + 100;
    return {
      checks: arr(W.checks, rows.slice(0, 4)), radios: arr(W.radios, w.links.slice(0, 3)), toggles: arr(W.toggles, rows.slice().reverse().slice(0, 3)),
      chips: arr(W.chips, w.links.slice(0, 5)), segs: arr(W.segments, w.links.slice(0, 3)),
      cards: Array.isArray(W.cards) && W.cards.length ? W.cards.map((c) => two(c)) : w.rows.slice(0, 3).map((r) => [r[0], r[1] || 'Included']),
      slider: SL, off: w.rows[w.rows.length - 1] ? w.rows[w.rows.length - 1][0] : 'Not available',
    };
  }

  /* ---- the drawing of one control (the same markup is a working control in live) ---- */
  const TICK = '<svg class="se-tick" viewBox="0 0 16 16" aria-hidden="true"><path class="se-tp" pathLength="1" d="M3.4 8.6l3.1 3.1 6.1-7.4"/></svg>';
  function ctx(s, live) {
    const K = kit(), px = Math.round(sizeOf(s, K) * 0.62), ic = (n, p) => `<span class="k-ic se-ico" style="width:${p}px;height:${p}px">${K.icon(n, p)}</span>`;
    return { live, K, tick: ic('check', px), cross: ic('close', px), plus: ic('plus', 12), x: ic('close', 12) };
  }
  const flags = (o) => (o.on ? ' is-on' : '') + (o.mixed ? ' is-mixed' : '') + (o.focus ? ' is-focus' : '') + (o.dis ? ' is-dis' : '') + (o.mid ? ' se-mid' : '');
  function node(D, kind, role, o, inner) {
    const cls = `se-c se-${kind}${flags(o)}`, on = o.mixed ? 'mixed' : o.on ? 'true' : 'false';
    if (!D.live) return `<span class="${cls}">${inner}</span>`;
    const aria = role === 'button' ? `aria-pressed="${on}"` : `aria-checked="${on}"`;
    return `<button type="button" class="${cls}" role="${role}" ${aria} data-se="${kind}"${o.g ? ` data-g="${o.g}"` : ''}${o.all ? ' data-all="1"' : ''}${o.dis ? ' disabled' : ''}>${inner}</button>`;
  }
  const lab = (t) => `<span class="se-l">${esc(t)}</span>`;
  const cb = (D, o, t) => node(D, 'cb', 'checkbox', o, `<i class="se-bx">${TICK}<b class="se-dash"></b></i>${lab(t)}`);
  const rd = (D, o, t) => node(D, 'rd', 'radio', Object.assign({ g: 'plan' }, o), `<i class="se-bx"><b class="se-dot"></b></i>${lab(t)}`);
  const sw = (D, o, t) => node(D, 'sw', 'switch', o, `${lab(t)}<i class="se-tr"><b class="se-kn"><span class="se-ki on">${D.tick}</span><span class="se-ki off">${D.cross}</span></b><span class="se-wd"><em>On</em><em>Off</em></span></i>`);
  const chip = (D, o, t) => node(D, 'chip', 'button', o, `<i class="se-ci">${TICK}</i><i class="se-cdot"></i><i class="se-cp">${D.plus}</i><span>${esc(t)}</span><i class="se-cx">${D.x}</i>`);
  const card = (D, o, c) => node(D, 'card', 'radio', Object.assign({ g: 'card' }, o), `<i class="se-rm"><i class="se-bx"><b class="se-dot"></b></i></i><span class="se-ct"><b>${esc(c[0])}</b><span>${esc(c[1])}</span></span><i class="se-badge">${TICK}</i>`);
  function seg(D, labels, i, o = {}) {
    const n = labels.length;
    return `<div class="se-seg" style="--se-n:${n};--se-i:${Math.max(0, i)}"${D.live ? ' role="radiogroup"' : ''}>${labels.map((l, j) => node(D, 'sg', 'radio', { on: j === i, dis: o.dis, focus: o.focus && j === i, g: 'seg' }, `<span>${esc(l)}</span>`)).join('')}</div>`;
  }
  function slider(D, p, o = {}) {
    const S = words().slider, val = Math.round(S.min + (S.max - S.min) * p / 100);
    return `<div class="se-slw${o.dis ? ' is-dis' : ''}${o.focus ? ' is-focus' : ''}"><div class="se-slh">${lab(S.label)}<span class="se-sv">${val}${esc(S.unit)}</span></div>`
      + `<div class="se-sl" style="--v:${p}"><div class="se-rail"><i class="se-fill"></i><b class="se-thumb"><em class="se-bub">${val}</em></b></div>`
      + (D.live ? `<input class="se-rin" type="range" min="${S.min}" max="${S.max}" step="1" value="${val}" aria-label="${esc(S.label)}" data-u="${esc(S.unit)}"${o.dis ? ' disabled' : ''}>` : '') + '</div></div>';
  }
  const sec = (t, inner) => `<section class="se-sec"><h4 class="se-h">${esc(t)}</h4>${inner}</section>`;
  const pat = (n, on) => Array.from({ length: n }, (_, i) => on.includes(i));

  /* ---- groups of controls, as the tiles and the working preview use them ---- */
  const parts = {
    checks(D, s, o) {
      const w = words().checks.slice(0, D.live ? 4 : 3), on = pat(w.length, [0, 2]), live = D.live;
      const head = live ? cb(D, { mixed: true, all: 1, g: 'all' }, 'Select all') : '';
      return sec('Notify me about', head + w.map((t, i) => cb(D, Object.assign({ on: on[i], g: 'c' }, o), t)).join(''));
    },
    radios(D, s, o) { return sec('Show me', words().radios.map((t, i) => rd(D, Object.assign({ on: i === 1 }, o), t)).join('')); },
    toggles(D, s, o) { return sec('Settings', words().toggles.slice(0, D.live ? 3 : 2).map((t, i) => sw(D, Object.assign({ on: i !== 1 }, o), t)).join('')); },
    chips(D, s, o) { return sec('Filter by', `<div class="se-chips">${words().chips.map((t, i) => chip(D, Object.assign({ on: i % 2 === 0 }, o), t)).join('')}</div>`); },
    seg(D, s, o) { return sec('View', seg(D, words().segs, 1, o)); },
    cards(D, s, o) { return sec('Choose one', `<div class="se-cards">${words().cards.slice(0, D.live ? 3 : 2).map((c, i) => card(D, Object.assign({ on: i === 0 }, o), c)).join('')}</div>`); },
    slider(D, s, o) { return sec('Adjust', slider(D, 62, o)); },
    off(D, s) { return sec('Unavailable', cb(D, { dis: true, on: true }, words().off) + sw(D, { dis: true }, words().off)); },
  };
  const pane = (inner) => `<div class="se-pane">${inner}</div>`;
  /* One compact strip with one of everything, for looks and compare. */
  function strip(s, D) {
    const w = words();
    return `<div class="se-strip"><div class="se-row">${cb(D, { on: true }, '')}${cb(D, {}, '')}${cb(D, { mixed: true }, '')}${rd(D, { on: true }, '')}${rd(D, {}, '')}${sw(D, { on: true }, '')}${sw(D, {}, '')}</div>`
      + `<div class="se-chips">${w.chips.slice(0, 3).map((x, i) => chip(D, { on: i === 0 }, x)).join('')}</div>${seg(D, w.segs, 1)}<div class="se-cards">${card(D, { on: true }, w.cards[0])}</div></div>`;
  }
  function whole(s, D, small) {
    const g = (k) => parts[k](D, s, {});
    if (small) return `<div class="se-pg">${pane(g('checks') + g('toggles'))}${pane(g('chips') + g('seg') + g('cards') + g('slider'))}</div>`;
    return `<div class="se-pg">${pane(g('checks') + g('radios') + g('toggles'))}${pane(g('chips') + g('seg') + g('cards'))}${pane(g('slider') + g('off'))}</div>`;
  }

  /* ---- tiles: crop to what the choice changes ---- */
  const W2 = () => words();
  function sheet(s, st, D) {
    const w = W2(), on = st === 'on' || st === 'focus';
    if (st === 'mixed') return `<div class="se-sheet">${cb(D, { mixed: true }, 'All ' + w.checks.length.toString() + ' ' + (w.checks.length === 1 ? 'item' : 'items'))}<div class="se-ind">${cb(D, { on: true }, w.checks[0])}${cb(D, {}, w.checks[1] || w.checks[0])}</div></div>`;
    const f = { focus: st === 'focus', dis: st === 'dis' }, a = Object.assign({ on: st === 'on' || st === 'dis' }, f);
    return `<div class="se-sheet">${cb(D, a, w.checks[0])}${rd(D, a, w.radios[0])}${sw(D, a, w.toggles[0])}<div class="se-chips">${chip(D, a, w.chips[0])}${chip(D, Object.assign({}, f, { on: st === 'dis' ? false : on }), w.chips[1] || w.chips[0])}</div>${seg(D, w.segs, on || st === 'dis' ? 1 : 0, f)}${card(D, a, w.cards[0])}</div>`;
  }
  function frames(D, s, K) {
    const list = s.move === 'none' ? [['Off', {}], ['On', { on: true }]] : [['Off', {}], ['Moving', { on: true, mid: true }], ['On', { on: true }]];
    return `<div class="se-fr" style="--n:${list.length}">${list.map(([n, o]) => `<div class="se-fc"><div>${cb(D, o, '')}</div><div>${sw(D, o, '')}</div><span class="se-cap">${n}</span></div>`).join('')}</div>`;
  }
  function timeTile(s, K) {
    const ms = msOf(s, K), pct = Math.min(100, Math.round(ms / 5));
    return `<div class="se-time"><div class="se-bar"><i style="width:${pct}%"></i></div><b>${ms} ms</b><span>${s.speed === 'kit' ? 'from the Motion studio' : (SPEED[s.speed] || SPEED.steady)[0].toLowerCase()}</span></div>`;
  }
  function tileBody(s, k, D, K) {
    const w = W2();
    if (k === 'box') return `<div class="se-two"><div>${cb(D, { on: true }, w.checks[0])}${cb(D, {}, w.checks[1] || w.checks[0])}${cb(D, { mixed: true }, w.checks[2] || w.checks[0])}</div><div>${rd(D, { on: true }, w.radios[0])}${rd(D, {}, w.radios[1] || w.radios[0])}</div></div>`;
    if (k === 'sw') return sw(D, { on: true }, w.toggles[0]) + sw(D, {}, w.toggles[1] || w.toggles[0]) + sw(D, { on: true, dis: true }, w.toggles[2] || w.toggles[0]);
    if (k === 'chip') return `<div class="se-chips">${w.chips.slice(0, 4).map((t, i) => chip(D, { on: i % 2 === 0 }, t)).join('')}</div>`;
    if (k === 'seg') return seg(D, w.segs, 1) + '<div class="se-gapb"></div>' + seg(D, w.segs, 0);
    if (k === 'card') return `<div class="se-cards">${card(D, { on: true }, w.cards[0])}${card(D, {}, w.cards[1] || w.cards[0])}</div>`;
    if (k === 'sel') return `<div class="se-two"><div>${cb(D, { on: true }, w.checks[0])}${rd(D, { on: true }, w.radios[0])}${sw(D, { on: true }, w.toggles[0])}</div><div><div class="se-chips">${chip(D, { on: true }, w.chips[0])}</div><div class="se-gapb"></div>${seg(D, w.segs.slice(0, 2), 0)}</div></div>`;
    if (k === 'size' || k === 'hit') return `<div class="se-guide-box">${cb(D, { on: true }, w.checks[0])}${rd(D, { on: true }, w.radios[0])}${sw(D, { on: true }, w.toggles[0])}<div class="se-chips">${chip(D, { on: true }, w.chips[0])}</div></div>`;
    if (k === 'move') return frames(D, s, K);
    if (k === 'speed') return timeTile(s, K);
    if (k === 'off') return cb(D, {}, w.checks[0]) + rd(D, {}, w.radios[0]) + sw(D, {}, w.toggles[0]) + `<div class="se-chips">${chip(D, {}, w.chips[0])}${chip(D, {}, w.chips[1] || w.chips[0])}</div>`;
    if (k === 'dis') return `<div class="se-two"><div>${cb(D, { on: true, dis: true }, w.checks[0])}${cb(D, { dis: true }, w.checks[1] || w.checks[0])}${sw(D, { on: true, dis: true }, w.toggles[0])}</div><div><div class="se-chips">${chip(D, { on: true, dis: true }, w.chips[0])}${chip(D, { dis: true }, w.chips[1] || w.chips[0])}</div><div class="se-gapb"></div>${slider(D, 40, { dis: true })}</div></div>`;
    if (k === 'slider') return slider(D, 62);
    return `<div class="se-two"><div>${cb(D, { on: true }, w.checks[0])}${sw(D, { on: true }, w.toggles[0])}</div><div>${rd(D, { on: true }, w.radios[0])}<div class="se-chips">${chip(D, { on: true }, w.chips[0])}</div></div></div>`;
  }
  function still(s, opt = {}) {
    const K = kit(), D = ctx(s, false);
    const root = (inner, c = '') => `<div class="kit se se-tile ${c} ${rootCls(s)}" style="${kitCss(K)};${varsCss(vars(s))}"><div class="se-bd${c.includes('se-all') ? ' se-bdw' : ''}">${inner}</div></div>`;
    if (opt.state) return root(sheet(s, opt.state, D));
    if (opt.tile) return root(tileBody(s, opt.tile, D, K), ['size', 'hit'].includes(opt.tile) ? 'se-guide-on' : '');
    return root(strip(s, D), 'se-all');
  }

  /* ---- the working preview ---- */
  function wire(root) {
    const put = (n, on, mixed) => { n.classList.toggle('is-on', !!on && !mixed); n.classList.toggle('is-mixed', !!mixed); n.setAttribute(n.getAttribute('role') === 'button' ? 'aria-pressed' : 'aria-checked', mixed ? 'mixed' : on ? 'true' : 'false'); };
    const sync = () => {
      const kids = [...root.querySelectorAll('[data-se=cb][data-g=c]')], all = root.querySelector('[data-all]'), n = kids.filter((k) => k.classList.contains('is-on')).length;
      if (all) put(all, n === kids.length, n > 0 && n < kids.length);
    };
    sync();
    root.addEventListener('click', (e) => {
      const t = e.target.closest('[data-se]');
      if (!t || !root.contains(t) || t.disabled) return;
      const k = t.dataset.se;
      if (k === 'cb' && t.dataset.all) { const on = !t.classList.contains('is-on'); root.querySelectorAll('[data-se=cb][data-g=c]').forEach((c) => put(c, on)); sync(); }
      else if (k === 'cb') { put(t, !t.classList.contains('is-on')); sync(); }
      else if (k === 'sw' || k === 'chip') put(t, !t.classList.contains('is-on'));
      else if (k === 'rd' || k === 'card') { root.querySelectorAll(`[data-se=${k}]`).forEach((r) => put(r, r === t)); }
      else if (k === 'sg') { const box = t.closest('.se-seg'), all = [...box.children]; all.forEach((r) => put(r, r === t)); box.style.setProperty('--se-i', all.indexOf(t)); }
    });
    root.addEventListener('input', (e) => {
      const r = e.target; if (!r.classList || !r.classList.contains('se-rin')) return;
      const p = (r.value - r.min) / (r.max - r.min) * 100, w = r.closest('.se-slw');
      r.parentNode.style.setProperty('--v', p);
      w.querySelector('.se-sv').textContent = r.value + r.dataset.u; w.querySelector('.se-bub').textContent = r.value;
    });
  }
  function live(el, s) {
    const K = kit(), D = ctx(s, true), ms = msOf(s, K), hit = hitOf(s, K);
    el.innerHTML = `<div class="kit se se-live ${rootCls(s)}" style="${kitCss(K)};${varsCss(vars(s))}">${whole(s, D)}`
      + `<p class="se-meta">${esc((BOX[s.box] || [s.box])[0])} boxes ${sizeOf(s, K)}px across, every control ${hit}px tall to hit, moving in ${ms}ms. Click, tap or press Tab and Space to try each one.</p></div>`;
    wire(el.firstChild);
  }

  /* ---- checks and the proposal ---- */
  function warn(s) {
    const out = [], K = kit(), touch = TOUCH || (typeof VIEW !== 'undefined' && VIEW === 'phone'), hit = hitOf(s, K);
    if (hit < 24) out.push({ k: 'hit', t: `Controls ${hit}px tall are too small to hit reliably. 24px is the least that works at all, and 44px suits fingers. Add room around each one.` });
    else if (hit < 44 && touch) out.push({ k: 'hit', soft: true, t: `Controls ${hit}px tall are small for fingers on a touch screen. 44px or more is easy to hit.` });
    const only = Object.entries(COLOUR_ONLY).filter(([k, v]) => v.includes(s[k])).map(([k]) => ({ box: 'boxes', chip: 'chips', card: 'cards' }[k]));
    if (only.length) out.push({ k: Object.keys(COLOUR_ONLY).find((k) => COLOUR_ONLY[k].includes(s[k])), t: `On and off differ only by colour for ${list(only)}. Anyone who cannot tell the colours apart will not see which is chosen. Add a tick, an edge or a shadow.` });
    const [on] = selOf(s, K), edge = edgeOf(s, K), page = K.c.page;
    if (isHex(edge) && isHex(page)) { const r = R.ratio(edge, page); if (r < 3) out.push({ k: 'off', t: `The edge of an unselected control is too faint against the page: ${R.showRatio(r)} to 1, and it needs 3 to 1.` }); }
    else if (s.off === 'faint') out.push({ k: 'off', t: 'A hairline edge on unselected controls is too faint to see easily. Choose a clearer edge so people can tell it is a control.' });
    if (isHex(on) && isHex(page)) { const r = R.ratio(on, page); if (r < 3) out.push({ k: 'sel', t: `The chosen colour hardly stands out from the page: ${R.showRatio(r)} to 1, and it needs 3 to 1.` }); }
    return out;
  }
  function notes(s) {
    const K = kit(), sz = sizeOf(s, K), hit = hitOf(s, K), ms = msOf(s, K), out = [], [on] = selOf(s, K);
    const nm = (T, k) => (T[s[k]] ? T[s[k]][0].toLowerCase() : String(s[k]));
    out.push(`Checkboxes and radio buttons (${nm(BOX, 'box')}): ${sz}px across, edge ${edgeOf(s, K)} unselected (${nm(OFF, 'off')}), selected colour ${on}. Keep native inputs and a clickable label, and draw the box and dot around them; a mixed box shows a dash.`);
    out.push(`Switches (${nm(SW, 'sw')}): track ${Math.round(sz * (s.sw === 'words' ? 2.8 : 1.85))}px by ${sz}px, role="switch" with aria-checked, the knob travelling to the other end when on.`);
    out.push(`Chips (${nm(CHIP, 'chip')}), segmented control (${nm(SEG, 'seg')}) and choice cards (${nm(CARD, 'card')}): chips and segments ${Math.max(24, hit)}px tall; cards and segments are radio groups, chips are toggle buttons with aria-pressed.`);
    out.push(`Selected colour: ${nm(SEL, 'sel')} (${on}), with ${selOf(s, K)[1]} drawn on top of it. Use one role for every chosen control so they agree.`);
    out.push(`Size and touch: every control is ${hit}px tall to hit (${sz}px mark plus ${s.hit}px of room). ${hit < 44 ? 'On phones raise the room so the hit area reaches 44px.' : 'That meets the 44px touch size.'}`);
    out.push(`Movement (${nm(MOVE, 'move')}): ${s.move === 'none' ? 'no movement' : ms + 'ms'}${s.move === 'none' ? '' : ', easing ' + K.mo.ease}. When the person asks for reduced motion, swap every movement for an instant change.`);
    out.push(`Slider (${nm(SLIDER, 'slider')}) uses a native range input with the same selected colour. Disabled controls (${nm(DIS, 'dis')}) also stop receiving clicks and focus. A focused control gets a 2px ring in the selected colour, 2px away from the edge.`);
    return out;
  }

  /* ---- controls ---- */
  const op = (T, extra) => Object.keys(T).map((v) => o(isNaN(+v) ? v : +v, T[v][0], T[v][1], extra));
  const TILES = {}; ['box', 'sw', 'chip', 'seg', 'card', 'sel', 'size', 'hit', 'move', 'speed', 'off', 'dis', 'slider', 'guide'].forEach((k) => { TILES[k] = { wide: true }; });
  const groups = [
    { id: 'box', t: 'Boxes and dots', short: 'Boxes', sec: 'Controls', why: 'Checkboxes pick any number of things and radio buttons pick exactly one. This is how the box or dot looks, off, on and mixed.',
      ctl: [ch('box', 'Box and dot style', op(BOX))] },
    { id: 'sw', t: 'Switches', sec: 'Controls', why: 'A switch turns one thing on or off straight away, like a setting.',
      ctl: [ch('sw', 'Switch style', op(SW))] },
    { id: 'chip', t: 'Chips', sec: 'Controls', why: 'Small pills for filters and tags. Pick several, or add and remove them.',
      ctl: [ch('chip', 'Chip style', op(CHIP))] },
    { id: 'seg', t: 'Segmented control', short: 'Segments', sec: 'Controls', why: 'A row of options where exactly one is chosen, such as a view switcher.',
      ctl: [ch('seg', 'Segmented style', op(SEG))] },
    { id: 'card', t: 'Choice cards', short: 'Cards', sec: 'Controls', why: 'Big options with a title and a line of detail, such as plans. Pick one.',
      ctl: [ch('card', 'How the chosen card shows', op(CARD))] },
    { id: 'sel', t: 'Selected colour', short: 'Colour', sec: 'Colour', why: 'The one colour every chosen control wears, so you can see at a glance what is on.',
      ctl: [ch('sel', 'Colour of chosen controls', op(SEL))] },
    { id: 'size', extra: 1, t: 'Size and touch area', short: 'Size', sec: 'Details', why: 'How big the mark is, and how much room around it counts as part of the control. Small targets are hard to hit with a finger.',
      ctl: [ch('size', 'Size of the mark', [o('kit', 'From Spacing', 'Half the control height set in the Spacing studio, so these match the buttons and fields.'), ...Object.keys(SIZES).map((v) => o(+v, SIZES[v][0], SIZES[v][1]))]),
        ch('hit', 'Room to hit', Object.keys(HITN).map((v) => o(+v, HITN[v], `${v}px added to the height, so the whole row is the target.`))),
        rg('hit', 'Exact room to hit', 0, 24, 1, 'px', 'Pixels added to the mark’s height.'),
        ch('guide', 'Show the target areas', [o('off', 'Off', 'The controls as they will look.'), o('on', 'On', 'Tint the area that responds to a tap.')])] },
    { id: 'move', extra: 2, t: 'Movement', sec: 'Details', why: 'What happens in the moment something is chosen, and how long it takes.',
      ctl: [ch('move', 'How the tick or knob moves', op(MOVE)), ch('speed', 'How long it takes', op(SPEED))] },
    { id: 'slider', extra: 3, t: 'Slider', sec: 'Details', why: 'For picking a number along a line, such as a volume or a price.',
      ctl: [ch('slider', 'Slider style', op(SLIDER))] },
    { id: 'off', extra: 4, t: 'Unselected and disabled', short: 'Off and disabled', sec: 'Details', why: 'How clear an unchosen control is, and how a control looks when it cannot be used.',
      ctl: [ch('off', 'Edge of unselected controls', op(OFF)), ch('dis', 'Disabled look', op(DIS))] },
  ];
  const defaults = { box: 'rounded', sw: 'pill', chip: 'filled', seg: 'slide', card: 'edge', sel: 'kit', size: 'kit', hit: 10, guide: 'off', move: 'draw', speed: 'kit', slider: 'thin', off: 'soft', dis: 'faded' };
  const L = (id, n, d, patch) => ({ id, n, d, patch: Object.assign({}, defaults, patch) });
  const looks = [
    L('quiet', 'Quiet product', 'Soft squares, plain pills and a calm accent. Gets out of the way.', {}),
    L('editorial', 'Editorial', 'Hairline tracks, ticks without boxes and ink for colour. Reads like print.', { box: 'minimal', sw: 'thin', chip: 'outline', seg: 'line', card: 'ring', sel: 'text', off: 'clear', move: 'fade', slider: 'ring', size: 18 }),
    L('playful', 'Playful', 'Round ticks, icons in the knob and a spring in every move.', { box: 'circle', sw: 'icons', chip: 'dot', seg: 'slide', card: 'badge', move: 'spring', size: 22, hit: 14, slider: 'bubble', speed: 'steady' }),
    L('tool', 'Dense tool', 'Small square boxes and tags that fit a lot on screen and answer instantly.', { box: 'classic', sw: 'flat', chip: 'tag', seg: 'boxed', card: 'radio', size: 16, hit: 10, move: 'none', off: 'clear', slider: 'notched', dis: 'hatched' }),
    L('premium', 'Premium', 'Filled tiles, hairline switches and slow, smooth movement.', { box: 'tile', sw: 'thin', chip: 'tick', seg: 'raised', card: 'lift', sel: 'text', move: 'draw', speed: 'slow', size: 22, off: 'soft', dis: 'grey' }),
    L('bold', 'Bold', 'Heavy outlines and words in the switch. Nothing is ambiguous.', { box: 'bold', sw: 'words', chip: 'filled', seg: 'separate', card: 'edge', sel: 'fill', move: 'pop', off: 'bold', size: 22, slider: 'thick', hit: 14 }),
    L('friendly', 'Friendly success', 'Green for yes, removable chips and a lively bounce.', { box: 'rounded', sw: 'icons', chip: 'remove', seg: 'slide', card: 'radio', sel: 'ok', move: 'spring', size: 22, hit: 12, slider: 'thick', speed: 'quick' }),
    L('touch', 'Touch friendly', 'Big marks and generous room around them, made for thumbs.', { box: 'circle', sw: 'pill', chip: 'filled', seg: 'boxed', card: 'radio', size: 26, hit: 16, off: 'clear', slider: 'bubble', dis: 'dashed' }),
  ];

  const states = [['off', 'Off'], ['on', 'On'], ['mixed', 'Mixed'], ['focus', 'Focused'], ['dis', 'Disabled']];
  const slug = (x, d) => (/^[\w-]{1,24}$/.test(String(x)) ? String(x) : d);
  function fix(s) {
    ['box', 'sw', 'chip', 'seg', 'card', 'sel', 'move', 'speed', 'slider', 'off', 'dis'].forEach((k) => { s[k] = slug(s[k], defaults[k]); });
    s.size = s.size === 'kit' ? 'kit' : Math.round(clamp(+s.size, 12, 40, 20));
    s.hit = Math.round(clamp(+s.hit, 0, 24, 10));
    if (s.guide !== 'on') s.guide = 'off';
  }
  const summary = (s) => {
    const l = looks.find((x) => Object.keys(x.patch).every((k) => sameValue(x.patch[k], s[k])));
    return l ? l.n : `${(BOX[s.box] || [s.box])[0]} boxes, ${(SW[s.sw] || [s.sw])[0].toLowerCase()} switches`;
  };

  STUDIO.add({
    id: 'selection', ground: true, name: 'Selection',
    title: () => 'choices and toggles',
    defaults, today: X.today || {}, measured: !!X.measured,
    groups, keep: ['guide'], looks, states,
    fix, vars, still, live, warn, notes, summary,
    reach: [['system', 'The shared controls', 'Change the checkbox, switch, chip and card styles everywhere they are used.'], ['one', 'Only the controls shown', 'Restyle just the controls drawn here and leave the rest alone.']],
    tile: (c) => TILES[c.k] || null,
    tall: () => true,
  });
}
