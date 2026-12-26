/* ===== Kit: what every component studio draws with =====
   The foundations (Palette, Typography, Surface, Spacing, Motion, Icons) decide colour, lettering, corners, room, timing
   and icons. A component studio (Inputs, Cards, Navigation ...) decides how its own subject is built, and draws it with
   whatever the foundations in the session say, or with a calm fallback when a foundation is not open. So a field, a
   tab bar and a toast drawn by three different studios always look like one product.

     kit()          the resolved foundations, cached for one redraw:
                    c   { page, surface, raised, line, control, text, text2, text3, accent, onAccent, fill, onFill, ok, warn, bad }
                    light (bool), font { body, display, mono }, r (card corners px), rs (small corners px), border (px),
                    shadow (CSS), sp { unit, pad, gap, row, controlH, padX, scale }, mo { dur, fast, slow, ease, easeOut },
                    icon(name, px, { active }) -> inline SVG ('' for an unknown name), from { palette, type, ... } (bool),
                    w   the project's own words (see kitWords)
     kitCss(K)      a style attribute that paints a drawing with the kit: background, colour, font and --k-* properties
     kitWords()     { name, headline, body, field, placeholder, hint, rows, links, action, secondary, noun, eyebrow }

   CSS for .kit and its small parts (.k-btn, .k-btn2, .k-card, .k-bar) lives in kit.css. Icon names: search home
   settings user bell plus check close arrow download copy heart chat calendar trash chevron info alert star mail lock
   image filter more grid folder upload eye. */

let KIT_MEMO = null;
const KIT_FALLBACK = {
  light: { surface: '#ffffff', raised: '#ffffff', line: 'rgba(15,20,25,.12)', control: 'rgba(15,20,25,.32)', text: '#14181a', text2: '#4a5356', text3: '#6a7477', accent: '#2563eb', fill: '#14181a', onFill: '#ffffff', ok: '#178a4c', warn: '#b26b00', bad: '#c62f2f' },
  dark: { surface: '#16191d', raised: '#1d2126', line: 'rgba(255,255,255,.12)', control: 'rgba(255,255,255,.32)', text: '#f3f5f4', text2: '#b4bdba', text3: '#8b9592', accent: '#7aa7ff', fill: '#f3f5f4', onFill: '#14181a', ok: '#4cc38a', warn: '#f0b44c', bad: '#ff7b72' },
};
const KIT_FONT = 'ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
const KIT_MONO = 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace';
const kitLum = (hex) => { try { return COLOUR.lum(hex); } catch { return 0.5; } };
const kitHex = (x) => /^#[0-9a-f]{6}$/i.test(String(x || ''));
const kitNum = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);

function kitWords() {
  const rows = (CX.rows && CX.rows.length ? CX.rows : [['Weekly summary', 'Updated today', 'New'], ['Billing export', 'Updated yesterday', ''], ['Team access', '12 people', ''], ['Usage report', 'Updated Monday', '']]).slice(0, 6).map((r) => [String(r[0] || ''), String(r[1] || ''), String(r[2] || '')]);
  const label = (STUDIO.has('button') && ST.button && ST.button.label) || (P.labels && P.labels[0] && two(P.labels[0])[0]) || 'Get started';
  return {
    name: P.name || 'Your project', noun: P.noun || 'main button', eyebrow: CX.eyebrow || '',
    headline: CX.headline || 'A clear headline that says what this is',
    body: CX.body || 'One or two plain sentences underneath, long enough to judge how a paragraph reads.',
    field: CX.field || 'Email', placeholder: CX.placeholder || (CX.field ? '' : 'name@example.com'), hint: CX.hint || 'Used only to sign you in.',
    rows, links: (CX.links && CX.links.length ? CX.links : ['Overview', 'Docs', 'Pricing', 'Changelog']).slice(0, 6).map(String),
    action: label, secondary: CX.secondary || (P.secondary && P.secondary[0]) || 'Learn more',
    real: !!(CX.headline || CX.rows && CX.rows.length),
  };
}

function kit() {
  if (KIT_MEMO) return KIT_MEMO;
  const R = shared('roles'), f = shared('fonts'), su = shared('surface'), sp = shared('spacing'), mo = shared('motion'), ic = shared('icons');
  let page = '#F4F6F9';
  try { page = pageColour(); } catch {}
  const light = R ? kitLum(R.page) > 0.3 : kitLum(page) > 0.3;
  const F = KIT_FALLBACK[light ? 'light' : 'dark'];
  const c = R
    ? { page: R.page, surface: R.surface || F.surface, raised: R.raised || R.surface || F.raised, line: R.line || F.line, control: R.control || F.control, text: R.text || F.text, text2: R.text2 || F.text2, text3: R.text3 || F.text3, accent: R.accent || F.accent, fill: R.fill || F.fill, onFill: R['on-fill'] || F.onFill, ok: R.ok || F.ok, warn: R.warn || F.warn, bad: R.bad || F.bad }
    : Object.assign({ page }, F);
  if (!R && P.brand && isFinite(+P.brand[1])) c.accent = `oklch(${+P.brand[3] || 0.6} ${+P.brand[2] || 0.15} ${+P.brand[1]})`;
  c.onAccent = kitHex(c.accent) ? (kitLum(c.accent) > 0.45 ? '#111418' : '#ffffff') : '#ffffff';
  const body = (f && f.body) || P.font || KIT_FONT;
  const font = { body, display: (f && f.display) || body, mono: (f && f.mono) || KIT_MONO };
  const gl = ic && typeof ic.draw === 'function' ? ic.draw : (name, px, o) => GLYPHS.glyph(name, px, GLYPHS.plain, o);
  const K = {
    c, light, font,
    r: su ? kitNum(su.rCard, 12) : 12, rs: su ? kitNum(su.r, 8) : 8, border: su ? kitNum(su.border, 1) : 1,
    borderAlpha: su ? kitNum(su.borderAlpha, 1) : 1,
    shadow: su && su.shadow ? String(su.shadow) : light ? '0 1px 2px rgba(16,24,40,.06),0 4px 12px rgba(16,24,40,.06)' : '0 1px 2px rgba(0,0,0,.4),0 6px 18px rgba(0,0,0,.3)',
    sp: { unit: sp ? kitNum(sp.unit, 8) : 8, pad: sp ? kitNum(sp.pad, 16) : 16, gap: sp ? kitNum(sp.gap, 12) : 12, row: sp ? kitNum(sp.row, 10) : 10, controlH: sp ? kitNum(sp.controlH, 40) : 40, padX: sp ? kitNum(sp.padX, 0.45) : 0.45, scale: sp && Array.isArray(sp.scale) ? sp.scale : [4, 8, 12, 16, 24, 32, 48, 64] },
    mo: { dur: mo ? kitNum(mo.dur, 220) : 220, fast: mo ? kitNum(mo.durFast, 140) : 140, slow: mo ? kitNum(mo.durSlow, 340) : 340, ease: (mo && mo.ease) || 'cubic-bezier(.2,.8,.2,1)', easeOut: (mo && mo.easeOut) || 'cubic-bezier(.2,.8,.2,1)' },
    icon: (name, px, o) => { try { return gl(name, px || 18, o) || ''; } catch { return ''; } },
    from: { palette: !!R, type: !!f, surface: !!su, spacing: !!sp, motion: !!mo, icons: !!ic },
    w: kitWords(),
  };
  KIT_MEMO = K;
  queueMicrotask(() => { KIT_MEMO = null; }); // one redraw shares one reading; the next redraw reads the foundations again
  return K;
}

/** A style attribute (no double quotes) that paints a drawing with the kit. */
function kitCss(K = kit()) {
  const c = K.c, q = (x) => String(x).replace(/"/g, "'").replace(/;/g, ',');
  return [
    `background:${c.page}`, `color:${c.text}`, `font-family:${q(K.font.body)}`,
    ...Object.entries(c).map(([k, v]) => `--k-${k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}:${v}`),
    `--k-display:${q(K.font.display)}`, `--k-mono:${q(K.font.mono)}`,
    `--k-r:${K.r >= 999 ? 999 : K.r}px`, `--k-rs:${K.rs >= 999 ? 999 : K.rs}px`, `--k-bw:${K.border}px`, `--k-shadow:${q(K.shadow)}`,
    `--k-pad:${K.sp.pad}px`, `--k-gap:${K.sp.gap}px`, `--k-row:${K.sp.row}px`, `--k-ctl:${K.sp.controlH}px`, `--k-unit:${K.sp.unit}px`,
    `--k-dur:${K.mo.dur}ms`, `--k-fast:${K.mo.fast}ms`, `--k-slow:${K.mo.slow}ms`, `--k-ease:${q(K.mo.ease)}`, `--k-ease-out:${q(K.mo.easeOut)}`,
  ].join(';');
}
