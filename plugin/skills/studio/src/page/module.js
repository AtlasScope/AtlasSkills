/* Use the authored document for Studio’s previews. Change only its marked values on export. */
{
  const { fields, name, html, revision } = P.page;
  DEV.responsive = { n: 'Responsive', gut: 0 };
  const defaults = Object.fromEntries(fields.map(f => [f.key, f.value]));
  const colors = fields.filter(f => f.kind === 'color');
  const sizes = fields.filter(f => f.kind === 'range');
  const words = fields.filter(f => f.kind === 'text');
  const C = COLOUR;
  const ceiling = f => Math.min(999, Math.max(32, f.value * 2));
  const side = C.toOklch(colors.find(f => /^(paper|page|background)$/.test(f.key))?.value || '#ffffff')[0] < 0.6 ? 'dark' : 'light';

  // Use Studio's palette directions at the lightness of each existing colour.
  // An unmarked page element may depend on it, so never flip a theme here.
  function colourRole(f) {
    const [l, chroma] = C.toOklch(f.value);
    const accent = /accent|brand|action|button|fill|link/.test(f.key) || chroma > 0.07;
    const type = accent ? 'accent' : /paper|page|background/.test(f.key) ? 'page'
      : /ink|text/.test(f.key) ? 'text' : 'surface';
    return { type, side, range: [Math.max(0, l - 0.13), Math.min(1, l + 0.13)] };
  }
  function recolour(f, patch) {
    const [l, chroma] = C.toOklch(f.value);
    const accent = colourRole(f).type === 'accent';
    const tint = patch.gC * (patch.tintk || 1);
    // A pure black or white token needs a little room for a tint to show.
    return C.oklch(C.clamp(l, 0.16, 0.975), accent ? patch.vivid : Math.min(0.07, Math.max(chroma, tint)), accent ? patch.hue : patch.gH);
  }
  function stepsFor(f) {
    const v = f.value, max = ceiling(f);
    const round = /radius|corner/.test(f.key);
    const scale = /title|heading/.test(f.key) ? 0.5 : 0.72;
    const smaller = round ? 0 : Math.max(0, Math.min(v - 1, Math.round(v * scale)));
    const larger = Math.min(max, Math.max(v + 1, Math.round(v * 1.25), round ? 16 : 6));
    const steps = [smaller, v, larger];
    if (v === smaller) steps[1] = Math.floor(larger / 2);
    if (v === larger) steps[1] = Math.floor((smaller + v) / 2);
    return steps;
  }
  const palettes = paletteLooks({});
  const themes = palettes.filter(l => ['paper', 'sky', 'pastel'].includes(l.id));
  const looks = themes.map(({ id, n, patch }, i) => {
    const style = {};
    for (const f of colors) style[f.key] = recolour(f, patch);
    for (const f of sizes) {
      const steps = stepsFor(f);
      const round = /radius|corner/.test(f.key);
      const [compact, roomy] = round ? [steps[2], steps[0]] : [steps[0], steps[2]];
      style[f.key] = [f.value, compact, roomy][i];
    }
    return { id, n: colors.length ? n : ['Original', 'Compact', 'Roomy'][i], d: '', patch: style };
  }).filter((l, i, all) => Object.keys(l.patch).some(k => l.patch[k] !== defaults[k])
    && all.findIndex(x => JSON.stringify(x.patch) === JSON.stringify(l.patch)) === i);

  // Use the same Looks, swatches, option tiles, fine tuning and words as the other studios.
  const groups = [];
  if (colors.length) groups.push({ id: 'colours', t: 'Colours', ctl: colors.map(f => {
    const sw = [[f.value, ...C.toOklch(f.value).reverse(), 'Original']];
    const add = (hex, label) => {
      if (!sw.some(w => w[0].toLowerCase() === hex.toLowerCase())) sw.push([hex, ...C.toOklch(hex).reverse(), label]);
    };
    for (const l of looks) add(l.patch[f.key], l.n);
    for (const l of palettes.filter(l => ['ink', 'sage', 'ember'].includes(l.id))) add(recolour(f, l.patch), l.n);
    return { k: f.key, label: f.label, t: 'swatches', sw, shades: colourRole(f), more: false };
  }) });
  for (const f of sizes) {
    const { key, label, value } = f;
    const choices = stepsFor(f).map(v => o(v, v + 'px', v === value ? 'Original' : ''));
    groups.push({ id: 'size-' + key, t: label, ctl: [
      ch(key, label, choices), rg(key, 'Exact ' + label.toLowerCase(), 0, ceiling(f), 1, 'px'),
    ] });
  }
  if (words.length) groups.push({ id: 'words', t: 'Words', ctl: words.map(f => ({ k: f.key, label: f.label, t: 'text', max: 400 })) });

  function documentFor(s) {
    let out = '', at = 0;
    for (const f of fields) {
      const v = s[f.key];
      if (v === f.value) continue;
      out += html.slice(at, f.start) + (f.kind === 'text' ? esc(v) : f.kind === 'range' ? v + 'px' : v);
      at = f.end;
    }
    return out + html.slice(at);
  }

  // The document has an opaque origin. Messages go only to this frame, never back to the host.
  function listen() {
    addEventListener('message', e => {
      if (e.source !== parent || !Array.isArray(e.data?.studioFields)) return;
      for (const [key, kind, value] of e.data.studioFields) {
        if (kind === 'text') {
          const el = document.querySelector('[data-studio="' + key + '"]');
          if (el && el.textContent !== value) el.textContent = value;
        } else document.documentElement.style.setProperty('--studio-' + key, value);
      }
    });
  }
  const policy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:; img-src data:; media-src data:; base-uri 'none'; form-action 'none'">`;
  function frame(s, live) {
    const bridge = live ? '<script>(' + listen.toString() + ')()<\/script>' : '';
    const src = documentFor(s).replace(/<head>/i, () => '<head>' + policy + bridge);
    return `<iframe title="${esc(name)}" sandbox="allow-scripts" referrerpolicy="no-referrer" class="whole-page" srcdoc="${esc(src)}"${live ? '' : ' tabindex="-1" inert'}></iframe>`;
  }
  function live(el, s) {
    let view = el.querySelector('.whole-page');
    const update = () => view.contentWindow?.postMessage({ studioFields: fields.map(f =>
      [f.key, f.kind, f.kind === 'range' ? AS()[f.key] + 'px' : AS()[f.key]]) }, '*');
    if (!view) {
      el.innerHTML = frame(s, true);
      view = el.firstElementChild;
      view.onload = update;
    } else update();
  }
  STUDIO.add({
    id: 'page', name, title: () => name, defaults, ground: true, tall: () => true,
    groups, looks, startAt: looks.length ? 'looks' : groups[0].id, keep: words.map(f => f.key), baseLabel: 'Original', baseDetail: 'Your Envision page',
    tile: () => ({}), swatchColour: (s, w) => C.HEX.test(w[0]) ? w[0] : 'transparent',
    reach: [['page', 'This page', 'Keep the rest of the project unchanged.']],
    vars: () => ({}), live, still: s => frame(s, false),
    fix(s) {
      for (const f of fields) {
        if (typeof s[f.key] !== typeof f.value) s[f.key] = f.value;
        if (f.kind === 'color' && !/^#[0-9a-f]{6}$/i.test(s[f.key])) s[f.key] = f.value;
        if (f.kind === 'text') s[f.key] = s[f.key].replace(/[\r\n]/g, ' ').slice(0, 400);
        if (f.kind === 'range') s[f.key] = C.clamp(Math.round(s[f.key]), 0, ceiling(f));
      }
    },
    summary: s => fields.filter(f => s[f.key] !== f.value).map(f => f.label).join(' · ') || name,
    async ask(wish) {
      if (!wish) return msg('Describe the change you want to try.', 'warn');
      const text = `Prepare a separate Envision preview with my current edits. Keep the original and leave the app unchanged.\nRequested change: ${wish}\n\n${specText()}`;
      await deliver({ kind: 'spec', text }, text, 'Sent the request and your edits. Watch the chat for a new preview.', 'The original stays here.');
    },
    download() {
      downloadFile(new Blob([documentFor(AS())], { type: 'text/html' }), P.page.id + '-' + revision + '.html');
    },
  });
}
