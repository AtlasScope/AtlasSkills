/* ===== Glyphs: the small original icon set, drawn on a 24 grid, and the code that draws one in a given style =====
   Part of the shell, so a component studio has icons whether or not the Icons studio is on the page. */
const GLYPHS = (() => {
  /* ---- the glyphs: path data on a 24 grid. body is the shape that can be filled; a ghost body (a circle or square)
     only shows when the style is solid or tinted. marks are lines; i: 1 means they cut out of a solid body. ---- */
  const rr = (x, y, w, h, r) => {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    if (r < 0.05) return `M${x} ${y}h${w}v${h}h${-w}z`;
    return `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
  };
  const circ = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
  const mk = (i, ...p) => ({ i, p });
  const ghost = (r) => rr(2.5, 2.5, 19, 19, Math.min(9.5, r * 2.2));
  const G = {
    search: () => ({ body: circ(10.5, 10.5, 6.5), marks: [mk(0, [15.4, 15.4], [20, 20])] }),
    home: () => ({ body: 'M4.5 10.5L12 4l7.5 6.5V20h-15z', marks: [mk(1, [10, 20], [10, 15], [14, 15], [14, 20])] }),
    settings: () => ({ body: circ(12, 7, 2.5) + circ(16, 12, 2.5) + circ(8, 17, 2.5), marks: [mk(0, [4, 7], [9.5, 7]), mk(0, [14.5, 7], [20, 7]), mk(0, [4, 12], [13.5, 12]), mk(0, [18.5, 12], [20, 12]), mk(0, [4, 17], [5.5, 17]), mk(0, [10.5, 17], [20, 17])] }),
    user: () => ({ body: circ(12, 8, 3.8) + 'M4.8 20.2c.4-3.7 3.4-6.2 7.2-6.2s6.8 2.5 7.2 6.2z', marks: [] }),
    bell: () => ({ body: 'M5.5 17.5L7 16v-5a5 5 0 0 1 10 0v5l1.5 1.5z', marks: [mk(0, [10, 20.5], [14, 20.5]), mk(0, [12, 3.5], [12, 6])] }),
    plus: (r) => ({ body: ghost(r), ghost: 1, marks: [mk(1, [12, 7], [12, 17]), mk(1, [7, 12], [17, 12])] }),
    check: (r) => ({ body: ghost(r), ghost: 1, marks: [mk(1, [7.5, 12.5], [10.5, 15.5], [16.5, 8.5])] }),
    close: (r) => ({ body: ghost(r), ghost: 1, marks: [mk(1, [8.5, 8.5], [15.5, 15.5]), mk(1, [15.5, 8.5], [8.5, 15.5])] }),
    arrow: (r) => ({ body: ghost(r), ghost: 1, marks: [mk(1, [7, 12], [17, 12]), mk(1, [13, 8], [17, 12], [13, 16])] }),
    download: (r) => ({ body: ghost(r), ghost: 1, marks: [mk(1, [12, 6], [12, 15]), mk(1, [8.5, 11.5], [12, 15], [15.5, 11.5]), mk(1, [7.5, 18], [16.5, 18])] }),
    menu: (r) => ({ body: ghost(r), ghost: 1, marks: [mk(1, [7, 8.5], [17, 8.5]), mk(1, [7, 12], [17, 12]), mk(1, [7, 15.5], [17, 15.5])] }),
    heart: () => ({ body: 'M12 20C5 15.2 3.5 11.8 3.5 9.2A4.4 4.4 0 0 1 12 7.5a4.4 4.4 0 0 1 8.5 1.7C20.5 11.8 19 15.2 12 20z', marks: [] }),
    copy: (r) => ({ body: rr(8.5, 8.5, 11, 11.5, r * 0.8), marks: [mk(0, [15.5, 8.5], [15.5, 4.5], [4.5, 4.5], [4.5, 15.5], [8.5, 15.5])] }),
    chat: (r) => { const q = Math.min(r * 1.2, 5); return { body: `M${3.5 + q} 4.5H${20.5 - q}Q20.5 4.5 20.5 ${4.5 + q}V${16.5 - q}Q20.5 16.5 ${20.5 - q} 16.5H11L7 20.5v-4H${3.5 + q}Q3.5 16.5 3.5 ${16.5 - q}V${4.5 + q}Q3.5 4.5 ${3.5 + q} 4.5z`, marks: [mk(1, [8, 9], [16, 9]), mk(1, [8, 12.5], [13, 12.5])] }; },
    calendar: (r) => ({ body: rr(3.5, 5.5, 17, 15, r), marks: [mk(1, [3.5, 10], [20.5, 10]), mk(0, [8, 3.5], [8, 7]), mk(0, [16, 3.5], [16, 7]), mk(1, [8, 14.5], [10, 14.5]), mk(1, [14, 14.5], [16, 14.5]), mk(1, [8, 17.5], [10, 17.5])] }),
    trash: () => ({ body: 'M6 8.5h12L17 20.5H7z', marks: [mk(0, [4, 6.5], [20, 6.5]), mk(0, [9.5, 6.5], [9.5, 4], [14.5, 4], [14.5, 6.5]), mk(1, [10, 12], [10, 17]), mk(1, [14, 12], [14, 17])] }),
  };
  /* More glyphs for the component studios (fields, menus, messages, pictures). Drawn in the same style; not part of the set this studio shows. */
  Object.assign(G, {
    chevron: (r) => ({ body: ghost(r), ghost: 1, marks: [mk(1, [10, 7], [15, 12], [10, 17])] }),
    info: () => ({ body: circ(12, 12, 8.5), marks: [mk(1, [12, 11], [12, 16.5]), mk(1, [12, 7.9], [12, 8])] }),
    alert: () => ({ body: 'M12 3.8L21.2 19.6H2.8z', marks: [mk(1, [12, 9.6], [12, 13.6]), mk(1, [12, 16.6], [12, 16.7])] }),
    star: () => ({ body: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z', marks: [] }),
    mail: (r) => ({ body: rr(3.5, 5.5, 17, 13, r), marks: [mk(1, [4.5, 7], [12, 12.5], [19.5, 7])] }),
    lock: (r) => ({ body: rr(5, 10.5, 14, 10, r), marks: [mk(0, [8, 10.5], [8, 7.5], [9.2, 5], [12, 4], [14.8, 5], [16, 7.5], [16, 10.5]), mk(1, [12, 14.5], [12, 16.5])] }),
    image: (r) => ({ body: rr(3.5, 4.5, 17, 15, r), marks: [mk(1, [3.5, 17], [9, 11.5], [14, 16.5]), mk(1, [13, 15.5], [16, 12.5], [20.5, 17]), mk(1, [15.5, 8.5], [15.6, 8.5])] }),
    filter: () => ({ body: 'M4 5h16l-6.2 7.6V19l-3.6-1.8v-4.6z', marks: [] }),
    more: (r) => ({ body: ghost(r), ghost: 1, marks: [mk(1, [7.5, 12], [7.6, 12]), mk(1, [12, 12], [12.1, 12]), mk(1, [16.5, 12], [16.6, 12])] }),
    grid: (r) => ({ body: rr(4, 4, 7, 7, r * 0.6) + rr(13, 4, 7, 7, r * 0.6) + rr(4, 13, 7, 7, r * 0.6) + rr(13, 13, 7, 7, r * 0.6), marks: [] }),
    folder: () => ({ body: 'M3.5 6.5h6l2 2h9v11h-17z', marks: [] }),
    upload: (r) => ({ body: ghost(r), ghost: 1, marks: [mk(1, [12, 15], [12, 6]), mk(1, [8.5, 9.5], [12, 6], [15.5, 9.5]), mk(1, [7.5, 18], [16.5, 18])] }),
    eye: () => ({ body: 'M2.5 12C5 7.5 8.3 5.5 12 5.5s7 2 9.5 6.5c-2.5 4.5-5.8 6.5-9.5 6.5S5 16.5 2.5 12z' + circ(12, 12, 2.6), marks: [] }),
  });

  /* ---- style values ---- */
  const clamp = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
  const r2 = (x) => Math.round(x * 100) / 100;
  const LABEL_PX = 15;
  const stemEm = (w) => 0.03 + w * 0.00016; // how thick a letter's stroke is, as a share of its size, at a thickness
  /** Stroke on the 24 grid for an icon drawn at px: by hand, or worked out from the lettering; small icons get a touch more. */
  const strokeFor = (s, px) => {
    if (s.match === 'text') return clamp(stemEm(+s.lw) * LABEL_PX * 24 / px, 0.5, 4, 1.75);
    return clamp(s.stroke * (s.optical === 'on' ? Math.pow(24 / px, 0.35) : 1), 0.5, 4, 1.75);
  };
  const modeOf = (s, active) => (s.fill === 'active' ? (active ? 'solid' : 'line') : s.fill === 'activeduo' ? (active ? 'duo' : 'line') : s.fill === 'accent' ? 'line' : s.fill);
  const ROUGH = [[0, 0, 0], [0.9, 0.18, 0], [1.7, 0.4, 1.6], [2.6, 0.7, 3]]; // turn, shift (24 grid), gap in the line (% of its length)
  const JIT = [[-1, 0.6, 1], [0.7, -0.5, -1], [1, 0.4, 0.5], [-0.6, -0.8, -0.7], [0.4, 1, 0.9]];

  /** One glyph as an inline SVG in the given style. o: { active, knock }. Unknown names give ''. */
  function glyph(name, px, s, o = {}) {
    const g = G[name];
    if (!g) return '';
    const d = g(+s.corner || 0), mode = modeOf(s, o.active), sw = r2(strokeFor(s, px));
    const k = d.ghost && mode === 'line' ? 1.4 : 1; // a bare mark on its own reads small, so it is drawn larger
    const [turn, shift, gap] = ROUGH[clamp(+s.rough, 0, 3, 0)] || ROUGH[0];
    const knock = o.knock || 'var(--ic-knock,#fff)', acc = 'var(--ic-acc,currentColor)';
    let n = 0, out = '';
    const wob = () => {
      if (!turn) return '';
      const j = JIT[n++ % JIT.length];
      const dash = gap ? ` pathLength="100" stroke-dasharray="${r2(54 - gap)} ${gap} ${r2(44 - gap)} ${gap}"` : '';
      return ` transform="rotate(${r2(j[0] * turn)} 12 12) translate(${r2(j[1] * shift)} ${r2(j[2] * shift)})"${dash}`;
    };
    if (d.body && !(d.ghost && mode === 'line')) {
      const fill = mode === 'solid' ? 'currentColor' : mode === 'duo' ? 'currentColor" fill-opacity=".2' : 'none';
      out += `<path d="${d.body}" fill="${fill}"${wob()}/>`;
    }
    for (const m of d.marks) {
      const pts = m.p.map(([x, y]) => `${r2(12 + (x - 12) * k)} ${r2(12 + (y - 12) * k)}`);
      const col = m.i && mode === 'solid' ? knock : s.fill === 'accent' ? acc : 'currentColor';
      out += `<path d="M${pts.join('L')}" fill="none" style="stroke:${col}"${wob()}/>`;
    }
    return `<svg class="ic-svg" viewBox="0 0 24 24" width="${px}" height="${px}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="${s.cap}" stroke-linejoin="${s.join}" stroke-miterlimit="4" aria-hidden="true" focusable="false">${out}</svg>`;
  }

  const plain = { stroke: 1.75, match: 'off', fill: 'line', cap: 'round', join: 'round', corner: 2, rough: 0, optical: 'on', lw: 500 }; // the style used when Icons is not open
  return { clamp, r2, LABEL_PX, strokeFor, glyph, plain };
})();
