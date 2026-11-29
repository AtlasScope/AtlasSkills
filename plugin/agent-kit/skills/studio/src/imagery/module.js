/* ===== Imagery module: the mood around the content (atmosphere, pictures, frames, words on pictures, decoration) =====
   One page is drawn on the kit's accent and page colours: a hero (the project's own words) over the chosen atmosphere,
   and a row of picture frames. Everything is CSS gradients, small inline SVG shapes and feTurbulence grain. No images. */
{
  const X = Object.assign({ measured: false, today: {}, drop: [], captions: [] }, P.imagery || {});
  const C = COLOUR;

  /* ---- choices ---- */
  const ATMOS = [
    ['flat', 'Flat page', 'The plain page colour. Nothing competes with the words.'],
    ['soft', 'Soft glow', 'A gentle wash of your accent colour fading down from the top.'],
    ['mesh', 'Coloured light', 'Blurred patches of colour in the corners, like light through frosted glass.'],
    ['aurora', 'Aurora', 'Curtains of colour hanging from the top edge.'],
    ['spot', 'Spotlight', 'A beam of light from above that lands on the content.'],
    ['dots', 'Dotted grid', 'A fine grid of dots with a glow behind it, like dot paper.'],
    ['lines', 'Line grid', 'Thin graph-paper lines with a glow behind them.'],
    ['grain', 'Paper grain', 'Warm paper with fine fibres and a rough grain.'],
    ['night', 'Deep night', 'A dark sky of stars with a glow rising from the horizon.'],
  ];
  const TREAT = [
    ['natural', 'Natural', 'Pictures show their own colours.'],
    ['duotone', 'Duotone', 'Every picture in shades of your accent colour.'],
    ['mono', 'Black and white', 'All colour taken out. Only light and shade remain.'],
    ['wash', 'Soft colour wash', 'Colours faded and tinted, like a print left in the sun.'],
    ['contrast', 'High contrast', 'Deep darks, bright lights and rich colour.'],
  ];
  const FRAME = [
    ['kit', 'From Surface', 'Corners follow your Surface choices, so pictures match your cards.'],
    ['sharp', 'Sharp corners', 'Square corners. Crisp and architectural.'],
    ['round', 'Round corners', 'Big soft corners that feel friendly.'],
    ['circle', 'Circle crop', 'Pictures cropped to circles, like profile photos.'],
    ['thin', 'Thin frame', 'A fine outline with a little space between it and the picture.'],
    ['print', 'Shadowed print', 'A white-bordered print resting on the page with a shadow.'],
    ['tilt', 'Tilted', 'Pictures turned a few degrees, as if dropped on a table.'],
  ];
  const RATIO = [
    ['wide', 'Wide 16:9', 'Wide like a film frame.'],
    ['classic', 'Classic 4:3', 'The familiar photo shape.'],
    ['square', 'Square', 'As wide as it is tall.'],
    ['tall', 'Tall 3:4', 'Taller than wide, like a portrait.'],
    ['pano', 'Panorama', 'Very wide, three times as wide as tall.'],
  ];
  const SUBJECT = [
    ['shapes', 'Abstract shapes', 'Circles, a tilted square and a triangle overlapping.'],
    ['hills', 'Layered hills', 'A landscape of overlapping ridges with a low sun.'],
    ['blobs', 'Soft blobs', 'Out-of-focus pools of colour.'],
    ['tiles', 'Geometric tiles', 'A grid of quarter circles and squares.'],
    ['object', 'Object in light', 'A product-like object with a highlight and a soft shadow.'],
  ];
  const ACCENTS = [
    ['glow', 'Glow behind the action', 'The main action gives off a soft halo of your accent colour.'],
    ['float', 'Floating shapes', 'A few circles, rings and squares scattered around the headline.'],
    ['rings', 'Outline rings', 'Thin circles spreading out from behind the headline.'],
    ['none', 'None', 'No decoration. The words and pictures stand alone.'],
  ];
  const WORDS = [
    ['shade', 'Dark fade', 'A dark gradient behind the words at the bottom of the picture.'],
    ['blur', 'Frosted panel', 'A blurred glass panel holds the words.'],
    ['band', 'Solid band', 'A solid strip along the bottom holds the words.'],
    ['none', 'Straight on the picture', 'No help: the words sit directly on the picture.'],
  ];
  const MOTION = [
    ['none', 'Still', 'Nothing moves.'],
    ['drift', 'Drifting light', 'The atmosphere slowly drifts. Hardly noticeable.'],
    ['breathe', 'Slow glow', 'The atmosphere brightens and dims over a few seconds.'],
    ['sweep', 'Wide sweep', 'The light travels across the whole page. Strong, so use it sparingly.'],
  ];
  const TONE = [
    ['match', 'Follow the page', 'Soft colours that blend into the page: light on a light page, dark on a dark one.'],
    ['light', 'Light and airy', 'Pale, bright pictures with lots of white in them.'],
    ['mid', 'Rich colour', 'Full colour in the middle of the range. Neither pale nor dark.'],
    ['dark', 'Dark and moody', 'Deep, dim pictures with small bright details.'],
  ];
  const ENUM = { atmos: ATMOS, treat: TREAT, frame: FRAME, ratio: RATIO, subject: SUBJECT, accents: ACCENTS, words: WORDS, motion: MOTION, tone: TONE };
  const NAME = {};
  for (const k in ENUM) NAME[k] = Object.fromEntries(ENUM[k].map((x) => [x[0], x[1]]));
  const opts = (list) => list.map((x) => o(x[0], x[1], x[2]));

  /* ---- colour helpers for the warnings (the drawings themselves use CSS colour mixing) ---- */
  const toHex = (c) => {
    if (/^#[0-9a-f]{6}$/i.test(String(c))) return String(c);
    const m = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)/.exec(String(c || ''));
    if (m) { try { return C.oklch(parseFloat(m[1]) / (m[2] ? 100 : 1), +m[3], +m[4]); } catch {} }
    return null;
  };
  const mixHex = (a, b, t) => { const x = C.hexRgb(a), y = C.hexRgb(b); return C.rgbHex(x.map((v, i) => v * t + y[i] * (1 - t))); };
  const kk = (s) => 0.35 + s.vivid / 100;

  /* ---- atmospheres: one background per kind, drawn from colour expressions so the page and the example scene share them ---- */
  const STARS = [[173, 131, [[12, 20, 1], [90, 70, 1.5], [150, 110, 1]]], [229, 197, [[40, 150, 1], [120, 40, 1.2], [200, 120, 1.6]]], [311, 257, [[60, 60, 1.3], [180, 200, 1], [270, 90, 1.8], [240, 230, 1]]]];
  function sky(kind, c, k, scene) {
    const A = c.a, B = c.b, D = c.d, T = c.t;
    const al = (x, p) => `color-mix(in oklab,${x} ${Math.max(0, Math.min(96, p)).toFixed(1)}%,transparent)`;
    const lift = `color-mix(in oklab,${A} 62%,#fff)`;
    const out = (image, size, color) => ({ image, size: size || '', color: color || '' });
    if (kind === 'soft') return out(`radial-gradient(130% 70% at 50% -10%,${al(A, 34 * k)},transparent 72%),linear-gradient(180deg,${al(A, 12 * k)},transparent 62%)`);
    if (kind === 'mesh') return out(`radial-gradient(48% 55% at 12% 18%,${al(A, 60 * k)},transparent 70%),radial-gradient(42% 50% at 88% 12%,${al(B, 55 * k)},transparent 70%),radial-gradient(50% 55% at 78% 92%,${al(D, 50 * k)},transparent 70%),radial-gradient(40% 45% at 8% 88%,${al(B, 36 * k)},transparent 70%)`);
    if (kind === 'aurora') return out(`radial-gradient(32% 95% at 22% 0%,${al(A, 64 * k)},transparent 72%),radial-gradient(28% 100% at 50% 0%,${al(B, 58 * k)},transparent 72%),radial-gradient(32% 90% at 80% 0%,${al(D, 56 * k)},transparent 72%),linear-gradient(180deg,${al(A, 14 * k)},transparent 80%)`);
    if (kind === 'spot') return out(`conic-gradient(from 158deg at calc(var(--im-mx,50)*1%) -6%,transparent 0deg,${al(lift, 80 * k)} 22deg,transparent 44deg,transparent 360deg),radial-gradient(60% 52% at calc(var(--im-mx,50)*1%) 0%,${al(lift, 70 * k)},transparent 70%),radial-gradient(120% 90% at 50% 30%,transparent 38%,${al(T, 14 + 10 * k)} 100%)`);
    if (kind === 'dots') return out(`radial-gradient(70% 55% at 50% 0%,${al(A, 30 * k)},transparent 70%),radial-gradient(circle,${al(T, 38)} 1.1px,transparent 1.7px)`, '100% 100%,18px 18px');
    if (kind === 'lines') return out(`radial-gradient(70% 60% at 50% 0%,${al(A, 28 * k)},transparent 70%),linear-gradient(${al(T, 13)} 1px,transparent 1px),linear-gradient(90deg,${al(T, 13)} 1px,transparent 1px)`, '100% 100%,30px 30px,30px 30px');
    if (kind === 'grain') return out(`linear-gradient(180deg,${al(A, 14 * k)},${al(A, 5 * k)}),repeating-linear-gradient(97deg,${al(T, 4)} 0 1px,transparent 1px 5px),repeating-linear-gradient(8deg,${al(T, 3)} 0 1px,transparent 1px 7px)`);
    if (kind === 'night') {
      const star = scene ? al(T, 60) : '#fff';
      const layers = [], sizes = [];
      STARS.forEach(([w, h, list]) => list.forEach(([x, y, r]) => { layers.push(`radial-gradient(${r}px ${r}px at ${x}px ${y}px,${star} 45%,transparent)`); sizes.push(`${w}px ${h}px`); }));
      const glow = `radial-gradient(70% 50% at 50% 118%,${al(A, (scene ? 30 : 70) * k)},transparent 70%),radial-gradient(40% 40% at 85% 0%,${al(B, (scene ? 14 : 30) * k)},transparent 70%)`;
      return out(`${glow},${layers.join(',')}`, '100% 100%,100% 100%,' + sizes.join(','), scene ? '' : `color-mix(in oklab,${A} ${12 + 10 * k}%,#04060d)`);
    }
    return out('');
  }
  const KC = { a: 'var(--k-accent)', b: 'var(--im-h2)', d: 'var(--im-h3)', t: 'var(--im-fg)' };
  const skyStyle = (s) => {
    const r = sky(s.atmos, KC, kk(s));
    return (r.image ? `background-image:${r.image};` : '') + (r.size ? `background-size:${r.size};` : '') + (r.color ? `background-color:${r.color};` : '');
  };

  /* ---- stand-in pictures ---- */
  const ridge = (y, amp, f, ph, cls) => {
    let d = `M0 200L0 ${y}`;
    for (let x = 0; x <= 200; x += 8) d += `L${x} ${(y + amp * Math.sin(x * f + ph)).toFixed(1)}`;
    return `<path class="${cls}" d="${d}L200 200Z"/>`;
  };
  const SVG = (inner) => `<svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${inner}</svg>`;
  function pic(kind, i) {
    if (kind === 'hills') {
      return SVG(`<circle class="fs" cx="${58 + i * 44}" cy="${70 - i * 4}" r="34" opacity=".28"/><circle class="fs" cx="${58 + i * 44}" cy="${70 - i * 4}" r="18"/>`
        + ridge(104, 9, 0.045, i * 1.7, 'f2') + ridge(124, 8, 0.06, 1 + i * 1.3, 'f3') + ridge(146, 10, 0.05, 2 + i * 0.9, 'f4') + ridge(172, 6, 0.08, 3 + i, 'f5'));
    }
    if (kind === 'shapes') {
      return SVG(`<circle class="f3" cx="${70 + i * 18}" cy="105" r="50"/><circle class="fr" cx="${70 + i * 18}" cy="105" r="30"/>`
        + `<rect class="f5" x="${96 - i * 10}" y="70" width="70" height="70" rx="12" transform="rotate(${18 + i * 14} ${131 - i * 10} 105)" opacity=".92"/>`
        + `<path class="fs" d="M40 156L100 156L${70 + i * 8} 98Z" transform="rotate(${-8 + i * 12} 70 130)"/><circle class="fs" cx="${150 - i * 16}" cy="58" r="14"/>`);
    }
    if (kind === 'tiles') {
      let g = '';
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        const x = c * 50, y = r * 50, n = (r * 3 + c * 5 + i * 2) % 6, a = 'f' + ((r + c + i) % 4 + 2), rot = ((r + c * 2 + i) % 4) * 90;
        g += `<rect class="${(r + c) % 2 ? 'f1' : 'f2'}" x="${x}" y="${y}" width="50" height="50"/>`;
        if (n === 0) g += `<rect class="${a}" x="${x + 6}" y="${y + 6}" width="38" height="38"/>`;
        else if (n === 1) g += `<circle class="${a}" cx="${x + 25}" cy="${y + 25}" r="20"/>`;
        else if (n === 2) g += `<path class="${a}" d="M${x} ${y}h50a50 50 0 0 1-50 50z" transform="rotate(${rot} ${x + 25} ${y + 25})"/>`;
        else if (n === 3) g += `<path class="${a}" d="M${x + 5} ${y + 40}a20 20 0 0 1 40 0z" transform="rotate(${rot} ${x + 25} ${y + 25})"/>`;
        else if (n === 4) g += `<circle class="fs" cx="${x + 25}" cy="${y + 25}" r="8"/>`;
        else g += `<path class="${a}" d="M${x} ${y + 50}h50v-50z" transform="rotate(${rot} ${x + 25} ${y + 25})"/>`;
      }
      return SVG(g);
    }
    if (kind === 'object') return `<i class="im-sh"></i><i class="im-ob im-ob${i % 3}"><b></b></i>`;
    return '';
  }

  /* ---- words ---- */
  function caps(K) {
    const own = Array.isArray(X.captions) ? X.captions.filter((c) => Array.isArray(c) && c[0]) : [];
    const rows = K.w.rows || [];
    return [0, 1, 2].map((i) => {
      const r = own[i] || rows[i] || ['Weekly summary', 'Updated today'];
      return [String(r[0] || ''), String(r[1] || '')];
    });
  }

  /* ---- drawings ---- */
  const toneOf = (s) => (NAME.tone[s.tone] ? s.tone : 'match');
  function fig(s, i, cap, K, cp) {
    return `<figure class="im-fig im-f${i}"><div class="im-pic"><div class="im-img"><div class="im-art im-sb-${s.subject}" style="--bi:${i}">${pic(s.subject, i)}</div><i class="im-tint2"></i><i class="im-tint"></i>`
      + (cap ? `<figcaption class="im-cap"><b>${esc(cp[i][0])}</b>${cp[i][1] ? `<span>${esc(cp[i][1])}</span>` : ''}</figcaption>` : '') + '</div></div></figure>';
  }
  const deco = (s) => (s.accents === 'float' ? '<div class="im-deco"><i></i><i></i><i></i><i></i><i></i></div>' : s.accents === 'rings' ? '<div class="im-deco"><i></i></div>' : '');
  function hero(K) {
    const w = K.w;
    return `<div class="im-hero"><p class="im-eyebrow">${esc(w.eyebrow || w.name)}</p><h2 class="im-h">${esc(w.headline)}</h2><p class="im-p">${esc(w.body)}</p>`
      + `<div class="im-cta"><span class="im-act k-btn">${esc(w.action)}</span><span class="im-sec">${esc(w.secondary)} ›</span></div></div>`;
  }
  /** parts: which pieces to draw; v overrides state values for a tile that should show only one difference. */
  function draw(s, o) {
    const K = kit(), v = Object.assign({}, s, o.v || {}), tone = toneOf(v);
    const cp = caps(K), n = o.figs == null ? 3 : o.figs;
    const cls = `kit im ${o.cls} im-at-${v.atmos} im-tr-${v.treat} im-fr-${v.frame} im-rt-${v.ratio} im-sb-${v.subject} im-ac-${v.accents} im-wd-${v.words} im-mv-${v.motion} im-tn-${tone} ${K.light ? 'im-lt' : 'im-dk'}`;
    const row = n ? `<div class="im-row">${Array.from({ length: n }, (_, i) => fig(v, i, o.caps !== false, K, cp)).join('')}</div>` : '';
    return `<div class="${cls}" style="${kitCss(K)};${varsCss(vars(s))}"><div class="im-sky" style="${skyStyle(v)}"></div><div class="im-grain"></div>${deco(v)}`
      + `<div class="im-in">${o.hero === false ? '' : hero(K)}${row}</div>${o.foot || ''}</div>`;
  }
  const FIXR = { ratio: 'wide' };
  function still(s, opt = {}) {
    const k = opt.tile;
    if (k === 'atmos') return draw(s, { cls: 'im-tile im-t-hero', figs: 0 });
    if (k === 'accents') return draw(s, { cls: 'im-tile im-t-hero im-t-deco', figs: 0 });
    /* picture tiles sit on the plain page, in rich colour, so the one thing that differs is easy to see */
    const rich = (x) => Object.assign({ atmos: 'flat' }, s.tone === 'match' && k !== 'tone' ? { tone: 'mid' } : {}, x);
    if (k === 'treat' || k === 'subject' || k === 'tone') return draw(s, { cls: 'im-tile im-t-pic', hero: false, figs: 1, caps: false, v: rich(FIXR) });
    if (k === 'words') return draw(s, { cls: 'im-tile im-t-pic', hero: false, figs: 1, v: rich({ ratio: 'classic' }) });
    if (k === 'ratio') return draw(s, { cls: 'im-tile im-t-pic im-t-ratio', hero: false, figs: 1, caps: false, v: rich() });
    if (k === 'frame') return draw(s, { cls: 'im-tile im-t-frame', hero: false, figs: 2, caps: false, v: rich({ ratio: 'classic' }) });
    return draw(s, { cls: 'im-tile im-t-full', figs: 3 });
  }
  function live(el, s) {
    el.innerHTML = draw(s, { cls: `im-live ${dimCls('imagery', s)}`, foot: `<p class="im-meta">${esc(summary(s))}${s.atmos === 'spot' ? '. Move the pointer across the page to aim the light' : ''}.</p>` });
    const root = el.querySelector('.im');
    root.addEventListener('pointermove', (e) => {
      const r = root.getBoundingClientRect();
      root.style.setProperty('--im-mx', Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)).toFixed(1));
    });
  }

  function vars(s) {
    const g = typeof s.grain === 'number' ? s.grain : 22, v = typeof s.vivid === 'number' ? s.vivid : 60;
    return { '--im-k': (0.35 + v / 100).toFixed(2), '--im-g': (Math.max(0, Math.min(100, g)) / 100 * 0.6).toFixed(3) };
  }

  /* ---- the example page: a quiet version of the atmosphere behind the scene's content only ---- */
  const SC = { a: 'var(--sc-accent)', b: 'color-mix(in oklab,var(--sc-accent) 55%,var(--sc-fg))', d: 'color-mix(in oklab,var(--sc-accent) 50%,var(--sc-fg3))', t: 'var(--sc-fg)' };
  const scene2 = (s) => {
    const r = sky(s.atmos, SC, kk(s) * 0.75, true);
    return { vars: { '--sc-im-bg': r.image || 'none', '--sc-im-size': r.size || 'auto' } };
  };

  /* ---- checks ---- */
  function warn(s) {
    const out = [], K = kit();
    const A = toHex(K.c.accent), Pg = toHex(K.c.page), T2 = toHex(K.c.text);
    const night = s.atmos === 'night', txt = night ? '#F2F5FF' : T2, k = kk(s);
    if (A && Pg && txt && s.atmos !== 'flat') {
      const peak = { soft: 0.4, mesh: 0.6, aurora: 0.7, spot: 0.52, dots: 0.3, lines: 0.28, grain: 0.14 }[s.atmos];
      const stops = night ? [mixHex(A, '#04060D', Math.min(0.96, 0.12 + 0.1 * k)), mixHex(A, '#04060D', Math.min(0.96, 0.7 * k))]
        : peak ? [Pg, mixHex(s.atmos === 'spot' ? mixHex(A, '#FFFFFF', 0.62) : A, Pg, Math.min(0.96, peak * k * 0.75))] : [];
      const worst = stops.length ? Math.min(...stops.map((b) => C.ratio(txt, b))) : 99;
      if (worst < 4.5) out.push({ k: 'atmos', t: `The words over the ${(NAME.atmos[s.atmos] || 'atmosphere').toLowerCase()} reach only ${C.showRatio(worst)} to 1 against its strongest patch of colour. Text needs 4.5. Lower the colour strength or pick a calmer atmosphere.` });
    }
    if (s.words === 'none') out.push({ k: 'words', t: 'Words placed straight on a picture have nothing behind them, so part of a caption can disappear against a bright or busy area.' });
    if (s.motion === 'sweep' && s.atmos !== 'flat') out.push({ k: 'motion', t: 'Light sweeping across the whole page is strong movement. It makes reading harder and can be uncomfortable for some people. Drifting light is much gentler.' });
    return out;
  }
  const said = (s, k) => (NAME[k][s[k]] || 'custom').toLowerCase();
  function notes(s) {
    const out = [], g = Math.round(s.grain), v = Math.round(s.vivid);
    const at = { flat: 'the plain page colour', soft: 'a soft radial wash of the accent colour fading down from the top', mesh: 'four blurred patches of light in the corners (accent plus two shifted hues)', aurora: 'tall blurred curtains of accent colour hanging from the top edge', spot: 'a conic beam of light from above the content with a soft vignette', dots: 'a dot grid (about 18px) with an accent glow behind it', lines: 'a line grid (about 30px) with an accent glow behind it', grain: 'warm paper: faint fibre lines over a light accent tint', night: 'a near-black sky tinted with the accent, a field of stars and an accent glow rising from the bottom' };
    out.push(`Page atmosphere (${said(s, 'atmos')}): ${at[s.atmos] || 'a custom background'}. Build it from the accent and page colour tokens only, as layered gradients on the page or hero background. Colour strength ${v}%, grain ${g}% (an feTurbulence noise overlay, blended softly).`);
    out.push(`Pictures: ${said(s, 'treat')} treatment, ${said(s, 'frame')} frame${s.frame === 'kit' ? ' (the card corner radius token)' : ''}, ${said(s, 'ratio')} shape, ${said(s, 'tone')} tone. Use an aspect-ratio on the frame and object-fit: cover on the picture. Stand-in pictures are ${said(s, 'subject')}; real pictures replace them without changing the frame.`);
    out.push(`Words on pictures (${said(s, 'words')}): ${{ shade: 'a dark gradient from the bottom edge to about a third of the way up', blur: 'a frosted panel with a background blur inset from the edges', band: 'a solid strip using the card surface colour along the bottom', none: 'no backing, so check each picture by eye' }[s.words] || 'custom'}.`);
    out.push(`Decoration: ${said(s, 'accents')}. Movement: ${said(s, 'motion')}${s.motion === 'none' ? '' : ', switched off when the reader prefers reduced motion'}.`);
    return out;
  }

  /* ---- controls ---- */
  const wide = { wide: true };
  const TILES = { atmos: wide, treat: wide, frame: wide, ratio: wide, subject: wide, accents: wide, words: wide, tone: wide };
  const groups = [
    { id: 'atmos', t: 'Page atmosphere', short: 'Atmosphere', sec: 'Atmosphere', why: 'The mood behind the words. It is drawn from your accent and page colours, so it always belongs to the palette.',
      ctl: [ch('atmos', 'What is behind the words', opts(ATMOS)),
        rg('vivid', 'Colour strength', 0, 100, 1, '%', 'How strongly the atmosphere shows your accent colour.'),
        rg('grain', 'Grain', 0, 100, 1, '%', 'A fine film grain over the atmosphere. Zero is perfectly smooth.')] },
    { id: 'treat', t: 'Picture treatment', short: 'Treatment', sec: 'Pictures', why: 'A colour treatment applied to every picture so a mixed set looks like one family.',
      ctl: [ch('treat', 'How pictures are coloured', opts(TREAT))] },
    { id: 'frame', t: 'Picture frame', short: 'Frame', sec: 'Pictures', why: 'The outline of each picture: corners, borders, shadow and tilt.',
      ctl: [ch('frame', 'Corners and frame', opts(FRAME))] },
    { id: 'ratio', t: 'Picture shape', short: 'Shape', sec: 'Pictures', why: 'How wide or tall pictures are. A circle crop is always square.',
      ctl: [ch('ratio', 'Width against height', opts(RATIO))] },
    { id: 'subject', t: 'Stand-in pictures', short: 'Stand-ins', sec: 'Pictures', why: 'What is drawn where a real picture will go, so you can judge the frames without photographs.',
      ctl: [ch('subject', 'What the pictures show', opts(SUBJECT))] },
    { id: 'accents', t: 'Decoration', sec: 'Atmosphere', why: 'Small accents around the headline and the main action.',
      ctl: [ch('accents', 'Accent decoration', opts(ACCENTS))] },
    { id: 'words', extra: 1, t: 'Words on pictures', sec: 'Pictures', why: 'How a caption stays readable when it sits on top of a picture.',
      ctl: [ch('words', 'What sits behind the words', opts(WORDS))] },
    { id: 'tone', extra: 2, t: 'Dark or light pictures', sec: 'Pictures', why: 'How bright the stand-in pictures are, from pale to deep.',
      ctl: [ch('tone', 'Brightness of pictures', opts(TONE))] },
    { id: 'motion', extra: 3, t: 'Movement', sec: 'Atmosphere', why: 'Whether the atmosphere moves. It stops when the reader asks their device for less motion.',
      ctl: [ch('motion', 'How the atmosphere moves', opts(MOTION))] },
  ];

  const defaults = { atmos: 'mesh', treat: 'natural', frame: 'kit', ratio: 'wide', subject: 'hills', accents: 'glow', words: 'shade', motion: 'none', tone: 'match', grain: 22, vivid: 60 };
  const L = (id, n, d, patch) => ({ id, n, d, patch: Object.assign({}, defaults, { frame: 'kit' }, patch) });
  const looks = [
    L('quiet', 'Quiet product', 'A soft wash and calm pictures that follow your corners. Nothing shouts.', { atmos: 'soft', accents: 'glow', vivid: 45, grain: 12 }),
    L('editorial', 'Editorial paper', 'Warm paper, black and white pictures in thin frames and solid caption bands.', { atmos: 'grain', treat: 'mono', frame: 'thin', ratio: 'classic', subject: 'object', accents: 'none', words: 'band', tone: 'light', grain: 55, vivid: 30 }),
    L('aurora', 'Northern light', 'Curtains of colour over dark, moody landscapes in your accent.', { atmos: 'aurora', treat: 'duotone', frame: 'round', ratio: 'wide', subject: 'hills', tone: 'dark', vivid: 75, grain: 18 }),
    L('playful', 'Playful colour', 'Bright coloured light, soft blobs in round squares and shapes floating around.', { atmos: 'mesh', frame: 'round', ratio: 'square', subject: 'blobs', accents: 'float', words: 'blur', tone: 'mid', vivid: 85, grain: 10 }),
    L('night', 'Premium night', 'A starry dark page, high contrast pictures and a glowing action.', { atmos: 'night', treat: 'contrast', frame: 'sharp', ratio: 'pano', subject: 'object', accents: 'glow', tone: 'dark', vivid: 70, grain: 30 }),
    L('prints', 'Memory prints', 'Pictures like shadowed prints on a dotted page, washed in soft colour.', { atmos: 'dots', treat: 'wash', frame: 'print', ratio: 'classic', subject: 'hills', accents: 'float', words: 'none', tone: 'light', vivid: 50, grain: 25 }),
    L('technical', 'Technical grid', 'Graph-paper lines, geometric tiles and rings. Precise and engineered.', { atmos: 'lines', treat: 'mono', frame: 'thin', ratio: 'wide', subject: 'tiles', accents: 'rings', words: 'band', tone: 'mid', vivid: 55, grain: 0 }),
    L('stage', 'Product stage', 'A spotlight from above on one object in light, in circles or squares.', { atmos: 'spot', frame: 'circle', ratio: 'square', subject: 'object', accents: 'glow', words: 'shade', tone: 'light', vivid: 65, grain: 20 }),
  ];

  const clampN = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, Math.round(v))) : d);
  function fix(s) {
    for (const k in ENUM) if (typeof s[k] !== 'string' || !/^[a-z0-9-]{1,24}$/.test(s[k])) s[k] = defaults[k];
    s.grain = clampN(s.grain, 0, 100, 22);
    s.vivid = clampN(s.vivid, 0, 100, 60);
  }
  function summary(s) {
    const l = looks.find((x) => Object.keys(x.patch).every((k) => sameValue(x.patch[k], s[k])));
    return l ? l.n : `${NAME.atmos[s.atmos] || 'Custom'} with ${(NAME.treat[s.treat] || 'custom').toLowerCase()} pictures`;
  }

  STUDIO.add({
    id: 'imagery', ground: true, name: 'Imagery',
    title: () => 'pictures and atmosphere',
    defaults, today: X.today || {}, measured: !!X.measured,
    groups, keep: ['motion'], looks,
    fix, vars, still, live, scene: scene2, warn, notes, summary,
    reach: [['system', 'The shared backgrounds and picture styles', 'Change the atmosphere layers and picture frames every page uses, so all of them follow.'], ['one', 'Only the pages shown', 'Change them on the screens in the preview and leave the shared styles alone.']],
    tile: (c) => TILES[c.k] || null,
    tall: () => true,
  });
}
