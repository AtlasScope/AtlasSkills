/* Whole-page Studio. Only the controls the page declares can change its source. */
(() => {
  const { fields, name, html, revision } = P.page;
  DEV.responsive = { n: 'Responsive', gut: 0 };
  const defaults = Object.fromEntries(fields.map(f => [f.key, f.value]));
  const controls = fields.map(({ key, label, kind, value }) => {
    if (kind === 'range') return { ...rg(key, label, 0, Math.min(999, Math.max(32, value * 2)), 1, 'px', ''), primary: true };
    return { k: key, label, t: kind, max: 400 };
  });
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
    groups: [{ id: 'adjust', t: 'Adjust page', ctl: controls }],
    reach: [['page', 'This page', 'Keep the rest of the project unchanged.']],
    vars: () => ({}), live, still: s => frame(s, false),
    control(c, s) {
      if (c.t !== 'color') return null;
      return `<label class="ctl page-color">${esc(c.label)}<input type="color" id="color_${c.k}" data-c="${c.id}" value="${esc(s[c.k])}"></label>`;
    },
    fix(s) {
      for (const f of fields) {
        if (f.kind === 'color' && !/^#[0-9a-f]{6}$/i.test(s[f.key])) s[f.key] = f.value;
        if (f.kind === 'text') s[f.key] = s[f.key].replace(/[\r\n]/g, ' ').slice(0, 400);
        if (f.kind === 'range') s[f.key] = Math.round(s[f.key]);
      }
    },
    summary: s => fields.filter(f => s[f.key] !== f.value).map(f => f.label).join(' · ') || name,
    pageActions() {
      return `<div class="page-actions"><button class="go" data-act="download">Save page as HTML</button></div>
        <div class="ask" id="askbox"><div class="quick"><label for="ask">Try another change</label></div>
        <div class="askrow"><input type="text" id="ask" maxlength="400" value="${esc(UI.ask.text)}" placeholder="Move the dates up">
        <button class="go morego" data-act="ask">${STATUS.live ? 'Ask agent' : 'Copy request'}</button></div></div>`;
    },
    async ask(wish) {
      if (!wish) return msg('Describe the change you want to try.', 'warn');
      const text = `Prepare a separate Envision preview with my current edits. Keep the original and leave the app unchanged.\nRequested change: ${wish}\n\n${specText()}`;
      await deliver({ kind: 'spec', text }, text, 'Sent the request and your edits. Watch the chat for a new preview.', 'The original stays here.');
    },
    download() {
      downloadFile(new Blob([documentFor(AS())], { type: 'text/html' }), P.page.id + '-' + revision + '.html');
    },
  });
})();
