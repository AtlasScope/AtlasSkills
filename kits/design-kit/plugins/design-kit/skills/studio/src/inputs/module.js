/* ===== Inputs module: how people type things in. Fields, labels, focus, messages and a small real form =====
   Every drawing is built from the kit (colours, fonts, corners, line, control height, timing, icons), so a field looks
   like part of the product the foundations describe. The live preview is a real form: focus a field, leave a required
   one empty, press the main action. */
{
  const X = Object.assign({ measured: false, today: {}, drop: [], words: {} }, P.inputs || {});
  X.words = X.words || {};

  /* ---- choices ---- */
  const STYLES = {
    outlined: ['Outlined', 'A thin line all the way round an empty field. Clear and familiar.', 'outlined, a line all round and no fill'],
    filled: ['Filled', 'A soft grey block with a line along the bottom, like many app forms.', 'filled with a faint tint and a line along the bottom'],
    line: ['Line under the field', 'No box, only a line beneath. Light and open, best on roomy pages.', 'a line under the text and no box'],
    sunken: ['Soft sunken', 'A gently pressed-in well with no outline, as if cut into the page.', 'sunken, a tinted well with an inner shadow and no outline'],
    card: ['Floating card', 'The field sits on a small raised card with a soft shadow.', 'a raised card with the shared shadow and a hairline'],
    pill: ['Pill', 'Fully rounded ends and an outline. Friendly and playful.', 'a fully rounded outlined field'],
    borderless: ['Borderless', 'No box or line at all until you click in. Very quiet, so the words have to do the work.', 'no box and no line until focused'],
    tinted: ['Quiet tint', 'A faint wash of the brand colour with a thin brand-coloured edge.', 'a faint brand-colour wash with a thin brand edge'],
  };
  const LABELS = {
    above: ['Above the field', 'The label sits on its own line over the field. The easiest to read and scan.'],
    floating: ['Floating inside', 'The label starts inside the field and floats up when you click in or type.'],
    beside: ['Beside, in a label column', 'Labels in a column on the left, fields lined up on the right. Good for long settings forms.'],
    caps: ['Small capitals above', 'A small, spaced-out capital label over the field. Editorial and tidy.'],
    none: ['Placeholder only', 'No label. The hint inside the field is all there is, and it vanishes when someone types, so use it with care.'],
  };
  const FOCUS = {
    ring: ['Accent ring', 'A brand-coloured ring just outside the field. Hard to miss.'],
    glow: ['Soft glow', 'A soft halo of the brand colour around the field.'],
    thick: ['Thicker line', 'The edge turns brand-coloured and gets thicker.'],
    grow: ['Line grows from the middle', 'A brand-coloured line slides out from the centre along the bottom edge.'],
    tint: ['Tinted fill', 'The field fills with a wash of the brand colour.'],
    line: ['Line colour only', 'The edge changes colour and nothing else moves. Subtle.'],
  };
  const HELP = {
    below: ['Message below', 'The problem is written in red under the field.'],
    icon: ['Icon and message', 'A warning mark in front of the red message under the field.'],
    box: ['Tinted box', 'The message sits in a small red-tinted box with a warning mark.'],
    quiet: ['Quiet message', 'The message stays in the usual grey and only the field’s edge turns red.'],
    colour: ['Colour only', 'The field’s edge turns red and nothing is written. People who cannot tell red apart will not notice.'],
  };
  const LAYOUTS = {
    one: ['One column', 'Every field on its own line, top to bottom. The safest way to lay out a form.'],
    two: ['Two columns', 'Short fields side by side, long ones across the full width.'],
    grouped: ['Grouped sections', 'Fields gathered under small headings such as “About you”.'],
    side: ['Label column', 'A narrow column of labels with the fields hanging to its right.'],
    row: ['One line', 'A single field with its button beside it, like a sign-up bar.'],
  };
  const INSIDE = {
    none: ['Nothing inside', 'Just the words someone types.'],
    lead: ['Icon at the start', 'A small icon in front of the text says what kind of field it is.'],
    clear: ['Clear button', 'A small cross at the end wipes the field once something is typed.'],
    both: ['Icon and clear button', 'An icon in front and a clear button behind.'],
    status: ['Check or alert mark', 'A tick when the entry is fine and a warning mark when it is not.'],
  };
  const WHEN = {
    typing: ['As you type', 'The problem shows the moment the entry stops looking right. Fast, and sometimes nagging.'],
    leave: ['On leaving the field', 'The problem shows once someone moves on to the next field. The usual balance.'],
    send: ['On sending', 'Nothing is said until the main button is pressed, then every problem shows at once.'],
  };
  const MARKS = {
    star: ['Star on required', 'A small red star after the label of each field that must be filled in.'],
    optional: ['Say “Optional”', 'Required is assumed. Only the fields that can be skipped say so.'],
    dot: ['Dot on required', 'A small brand-coloured dot after the label of required fields.'],
    none: ['No marking', 'Nothing says which fields are required until someone gets it wrong.'],
  };
  const opts = (T) => Object.keys(T).map((id) => o(id, T[id][0], T[id][1]));
  const CORNERS = [0, 3, 6, 12, 16, 999], CN = { 0: 'Square', 3: 'Barely round', 6: 'Soft', 12: 'Round', 16: 'Very round', 999: 'Pill ends' };
  const HEIGHTS = [32, 36, 42, 48, 52, 56], HN = { 32: 'Compact', 36: 'Small', 42: 'Medium', 48: 'Large', 52: 'Roomy', 56: 'Big' };

  /* ---- words: the project's own where there are some ---- */
  const lc = (t) => String(t).toLowerCase();
  function fields(K) {
    const W = X.words, w = K.w, fn = w.field || 'Email', ph = w.placeholder || '';
    const mail = /mail/i.test(fn) || /@/.test(ph);
    const err = (n) => String(W.error || 'Add your {field} to continue.').replace('{field}', lc(n));
    const nm = W.name || (/name/i.test(fn) ? 'Company' : 'Full name');
    const ex = ph || 'name@example.com';
    return [
      { id: 'a', kind: 'text', label: nm, ph: W.namePlaceholder || 'Alex Morgan', val: W.nameValue || 'Alex Morgan', ic: 'user', req: true, max: 40, errText: err(nm) },
      { id: 'b', kind: 'text', label: fn, ph, val: mail ? 'alex@example.com' : (ph || 'Sample entry'), ic: mail ? 'mail' : 'search', req: true, mail, hint: w.hint, errText: err(fn),
        invalidText: String(W.invalid || 'That does not look right. Try {example}.').replace('{example}', ex) },
      { id: 'c', kind: 'select', label: W.topic || 'Topic', opts: Array.isArray(W.topics) && W.topics.length ? W.topics.map(String) : ['General question', 'Billing', 'Something is broken'], req: false },
      { id: 'd', kind: 'area', label: W.message || 'Message', ph: W.messagePlaceholder || 'Tell us a little more', val: W.messageValue || 'A short note about what you need.', req: false, max: 240 },
    ];
  }
  const sections = () => (Array.isArray(X.words.sections) && X.words.sections.length > 1 ? X.words.sections.map(String) : ['About you', 'Your message']);

  /* ---- icons: the kit's, with plain stand-ins so a field never loses its marks ---- */
  const IC = {
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', chevron: '<path d="M10 7l5 5-5 5"/>', close: '<path d="M7 7l10 10M17 7L7 17"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.1"/>',
  };
  const ico = (K, n, px = 18) => K.icon(n, px) || `<svg width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ''}</svg>`;

  /* ---- what the choices come to ---- */
  const eff = (s, K) => ({ r: s.style === 'pill' ? 999 : s.corners === 'kit' ? K.rs : s.corners, h: s.height === 'kit' ? K.sp.controlH : s.height });
  const labelPos = (s) => (s.layout === 'side' && s.label !== 'floating' && s.label !== 'none' ? 'beside' : s.layout === 'row' && s.label === 'beside' ? 'above' : s.label);
  const KEYS = ['style', 'focus', 'help', 'layout', 'inside', 'count', 'when', 'mark', 'corners', 'height'];
  const cls = (v) => String(v).replace(/[^a-z0-9-]/gi, '-');
  const rootCls = (s, more) => ['kit', 'in', ...KEYS.map((k) => `in-${k}-${cls(s[k])}`), 'in-label-' + cls(labelPos(s)), dimCls('inputs', s), more || ''].filter(Boolean).join(' ');

  function vars(s) {
    const K = kit(), e = eff(s, K);
    return { '--in-r0': (e.r >= 999 ? 999 : Math.round(e.r * 10) / 10) + 'px', '--in-h0': e.h + 'px', '--in-bw0': s.bw + 'px', '--in-ea': s.ea + '%', '--in-gap': s.fgap + 'px' };
  }

  /* ---- drawing a field ---- */
  function msgHTML(s, K, f, o) {
    const bad = o.state === 'error' && s.help !== 'colour';
    const text = bad ? (o.err || f.errText) : f.hint || '';
    const cnt = s.count === 'on' && f.max ? `<span class="in-cnt">${o.len || 0}/${f.max}</span>` : '';
    if (!text && !cnt) return '';
    const ic = bad && (s.help === 'icon' || s.help === 'box') ? `<span class="in-mi">${ico(K, 'alert', 16)}</span>` : '';
    return `<div class="in-msg${bad ? ' in-err-m' : ''}">${ic}<span class="in-mt">${esc(text)}</span>${cnt}</div>`;
  }

  /* o: { state: rest | focus | filled | error | disabled, focused, val, err, live, id } */
  function field(s, K, f, o = {}) {
    const st = o.state || 'rest', live = !!o.live, lp = labelPos(s), id = 'in-' + f.id;
    const typed = st === 'filled' || st === 'focus';
    const val = o.val != null ? o.val : typed ? (f.val || '') : '';
    const has = !!val || f.kind === 'select', focused = st === 'focus' || !!o.focused, text = f.kind === 'text';
    const c = ['in-fld', 'in-kind-' + f.kind, focused && 'in-focused', st === 'error' && 'in-bad', st === 'disabled' && 'in-off', has && 'in-has', st === 'filled' && text && 'in-ok'].filter(Boolean).join(' ');
    const mark = s.mark === 'star' && f.req ? '<em class="in-rq" aria-hidden="true">*</em>' : s.mark === 'dot' && f.req ? '<i class="in-dot" aria-hidden="true"></i>' : s.mark === 'optional' && !f.req ? '<span class="in-op">Optional</span>' : '';
    const lab = lp === 'none' ? '' : `<label class="in-lab${lp === 'floating' ? ' in-flt' : ''}"${live ? ` for="${id}"` : ''}>${esc(f.label)}${mark}</label>`;
    const ph = lp === 'none' ? (f.ph || f.label) : f.ph || '';
    let ctl;
    if (live) {
      ctl = f.kind === 'select' ? `<select class="in-in" id="${id}" aria-label="${esc(f.label)}">${f.opts.map((t) => `<option>${esc(t)}</option>`).join('')}</select>`
        : f.kind === 'area' ? `<textarea class="in-in" id="${id}" rows="3" placeholder="${esc(ph)}" maxlength="${f.max}" aria-label="${esc(f.label)}">${esc(val)}</textarea>`
        : `<input class="in-in" id="${id}" type="text" autocomplete="off"${f.mail ? ' inputmode="email"' : ''} placeholder="${esc(ph)}" value="${esc(val)}" aria-label="${esc(f.label)}"${st === 'disabled' ? ' disabled' : ''}>`;
    } else if (f.kind === 'select') ctl = `<span class="in-in in-v">${esc(f.opts[0])}</span>`;
    else if (val) ctl = `<span class="in-in in-v">${esc(val)}</span>`;
    else ctl = `<span class="in-in in-v in-ph">${lp === 'floating' && !focused ? '&nbsp;' : esc(ph) || '&nbsp;'}</span>`;
    const lead = (s.inside === 'lead' || s.inside === 'both') && f.ic && text ? `<span class="in-ic">${ico(K, f.ic, 18)}</span>` : '';
    const clr = (s.inside === 'clear' || s.inside === 'both') && text ? (live ? `<button type="button" class="in-clr" aria-label="Clear ${esc(lc(f.label))}">${ico(K, 'close', 12)}</button>` : `<span class="in-clr">${ico(K, 'close', 12)}</span>`) : '';
    const stat = s.inside === 'status' && text ? `<span class="in-stat"><span class="in-s-ok">${ico(K, 'check', 17)}</span><span class="in-s-bad">${ico(K, 'alert', 17)}</span></span>` : '';
    const chev = f.kind === 'select' ? `<span class="in-ic in-chev">${ico(K, 'chevron', 16)}</span>` : '';
    const msg = `<div class="in-mw"${live ? ` id="${id}-m" aria-live="polite"` : ''}>${msgHTML(s, K, f, { state: st, len: val.length, err: o.err })}</div>`;
    return `<div class="${c}" data-f="${f.id}">${lp === 'floating' ? '' : lab}<div class="in-box">${lead}<span class="in-wrap">${lp === 'floating' ? lab : ''}${ctl}</span>${clr}${stat}${chev}</div>${msg}</div>`;
  }

  const button = (K, live) => (live ? `<button type="button" class="in-act k-btn">${esc(K.w.action)}</button>` : `<span class="in-act k-btn">${esc(K.w.action)}</span>`);

  /* The small form: o.states maps a field id to its state; o.live draws real controls. */
  function form(s, K, o = {}) {
    const F = fields(K), st = (id) => (o.states && o.states[id]) || 'rest', fl = (f) => field(s, K, f, { state: st(f.id), live: o.live });
    let body;
    if (s.layout === 'row') body = fl(F[1]);
    else if (s.layout === 'grouped') {
      const sc = sections();
      body = `<div class="in-grp" role="group" aria-label="${esc(sc[0])}"><p class="in-gh">${esc(sc[0])}</p>${fl(F[0])}${fl(F[1])}</div><div class="in-grp" role="group" aria-label="${esc(sc[1])}"><p class="in-gh">${esc(sc[1])}</p>${fl(F[2])}${fl(F[3])}</div>`;
    } else body = F.map(fl).join('');
    return `<div class="in-form">${body}${button(K, o.live)}${o.live ? '<p class="in-sent" hidden>Everything is filled in. Nothing is sent from this preview.</p>' : ''}</div>`;
  }
  const sheet = (s, K, o) => `<div class="k-card in-sheet">${form(s, K, o)}</div>`;
  const wrapTile = (s, K, inner, more) => `<div class="${rootCls(s, 'in-tile ' + (more || ''))}" style="${kitCss(K)};${varsCss(vars(s))}">${inner}</div>`;

  /* ---- tiles: the part of a field that shows what a choice does ---- */
  function tileHTML(k, s, K) {
    const F = fields(K), [a, b, c, d] = F, one = (f, st, x) => field(s, K, f, Object.assign({ state: st }, x));
    const stack = (...p) => `<div class="in-stack">${p.join('')}</div>`;
    const bare = Object.assign({}, b, { hint: '' });
    if (k === 'style') return stack(one(b, 'rest'), one(a, 'focus'));
    if (k === 'label') return stack(one(bare, 'rest'), one(a, 'filled'));
    if (k === 'corners' || k === 'height') return stack(`<div class="in-demo">${one(bare, 'rest')}${button(K)}</div>`, one(c, 'rest'));
    if (k === 'focus') return stack(one(a, 'filled'), one(bare, 'focus'));
    if (k === 'help') return stack(one(b, 'error'));
    if (k === 'inside') return stack(one(bare, 'filled'), one(a, 'rest'));
    if (k === 'count') return stack(one(a, 'focus'), one(Object.assign({}, d, { val: '' }), 'rest'));
    if (k === 'mark') return stack(one(a, 'rest'), one({ id: 'n', kind: 'text', label: 'Nickname', ph: '', req: false }, 'rest'));
    if (k === 'when') {
      const bad = { val: 'alex@exa', err: b.invalidText || b.errText }, cap = (t) => `<p class="in-cap">${t}</p>`;
      if (s.when === 'typing') return stack(cap('While typing'), one(bare, 'error', Object.assign({ focused: true }, bad)));
      if (s.when === 'send') return stack(cap('Button pressed'), one(bare, 'error', { val: '', err: b.errText }));
      return stack(cap('After moving on'), one(bare, 'error', bad));
    }
    if (k === 'layout') return `<div class="in-sheet in-flat">${form(s, K, { states: { a: 'filled', b: 'rest' } })}</div>`;
    return stack(one(b, 'rest'));
  }
  const small = (k) => k === 'layout';

  function still(s, opt = {}) {
    const K = kit();
    if (opt.tile) return wrapTile(s, K, tileHTML(opt.tile, s, K), small(opt.tile) ? 'in-sm' : '');
    if (opt.state) {
      const b = fields(K)[1], st = opt.state;
      return wrapTile(s, K, `<div class="in-stack">${field(s, K, b, { state: st, err: b.errText })}</div>`);
    }
    const sm = !opt.compare;
    return `<div class="${rootCls(s, 'in-tile' + (sm ? ' in-sm' : ''))}" style="${kitCss(K)};${varsCss(vars(s))}">${sheet(s, K, { states: { a: 'filled', b: 'error', d: 'focus' } })}</div>`;
  }

  /* ---- the working preview: real controls ---- */
  const TRY = { typing: 'Start typing an email address and watch the problem show up while you type.', leave: 'Click into a required field, leave it empty and click away to see the problem.', send: 'Press the main button with a field empty to see every problem at once.' };
  function live(el, s) {
    const K = kit(), e = eff(s, K);
    el.innerHTML = `<div class="${rootCls(s, 'in-live')}" style="${kitCss(K)};${varsCss(vars(s))}"><div class="in-live-in">${sheet(s, K, { live: true })}`
      + `<p class="in-meta">${esc((STYLES[s.style] || [cap(s.style)])[0])} fields, ${Math.round(e.h)}px tall. ${esc(TRY[s.when] || TRY.leave)}</p></div></div>`;
    wire(el.firstElementChild, s, K);
  }
  const MAILRE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  function wire(root, s, K) {
    const by = {};
    fields(K).forEach((f) => { by[f.id] = f; });
    const flds = [...root.querySelectorAll('.in-fld')], sent = root.querySelector('.in-sent'), btn = root.querySelector('.in-act'), touched = new Set();
    const verdict = (fl) => { const f = by[fl.dataset.f], v = fl.querySelector('.in-in').value.trim(); return !f.req ? '' : !v ? 'empty' : f.mail && !MAILRE.test(v) ? 'invalid' : ''; };
    const paint = (fl, why) => {
      const f = by[fl.dataset.f], inp = fl.querySelector('.in-in'), bad = !!why;
      fl.classList.toggle('in-bad', bad);
      fl.classList.toggle('in-ok', !bad && touched.has(f.id) && f.kind === 'text' && !!inp.value.trim());
      inp.setAttribute('aria-invalid', bad ? 'true' : 'false');
      fl.querySelector('.in-mw').innerHTML = msgHTML(s, K, f, { state: bad ? 'error' : 'rest', len: inp.value.length, err: why === 'invalid' ? f.invalidText : f.errText });
    };
    flds.forEach((fl) => {
      const f = by[fl.dataset.f], inp = fl.querySelector('.in-in'), clr = fl.querySelector('.in-clr');
      const sync = () => fl.classList.toggle('in-has', !!inp.value || f.kind === 'select');
      inp.addEventListener('input', () => { touched.add(f.id); sync(); paint(fl, s.when === 'typing' || fl.classList.contains('in-bad') ? verdict(fl) : ''); });
      inp.addEventListener('change', sync);
      inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && f.kind !== 'area') { ev.preventDefault(); btn.click(); } });
      fl.addEventListener('focusin', () => fl.classList.add('in-focused'));
      fl.addEventListener('focusout', (ev) => {
        if (ev.relatedTarget && fl.contains(ev.relatedTarget)) return;
        fl.classList.remove('in-focused');
        if (s.when !== 'send') paint(fl, verdict(fl));
      });
      if (clr) clr.addEventListener('click', () => { inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.focus(); });
    });
    btn.addEventListener('click', () => {
      let first = null;
      flds.forEach((fl) => { const why = verdict(fl); touched.add(fl.dataset.f); paint(fl, why); if (why && !first) first = fl; });
      if (first) first.querySelector('.in-in').focus();
      sent.hidden = !!first;
    });
  }

  /* ---- the example page: .sc-label, .sc-field and .sc-hint ---- */
  function scene(s) {
    const K = kit(), e = eff(s, K), B = s.bw + 'px', ln = `color-mix(in srgb,var(--sc-control) ${s.ea}%,transparent)`;
    const S = {
      outlined: ['transparent', `inset 0 0 0 ${B} ${ln}`], pill: ['transparent', `inset 0 0 0 ${B} ${ln}`],
      filled: ['color-mix(in srgb,var(--sc-fg) 7%,transparent)', `inset 0 -${B} 0 0 ${ln}`], line: ['transparent', `inset 0 -${B} 0 0 ${ln}`],
      sunken: ['color-mix(in srgb,var(--sc-fg) 6%,transparent)', 'inset 0 2px 5px rgba(0,0,0,.16)'],
      card: ['color-mix(in srgb,var(--sc-fg) 3%,var(--sc-bg))', '0 1px 3px rgba(0,0,0,.2),inset 0 0 0 1px var(--sc-line)'],
      borderless: ['transparent', 'none'], tinted: ['color-mix(in srgb,var(--sc-accent) 9%,transparent)', 'inset 0 0 0 1px color-mix(in srgb,var(--sc-accent) 32%,transparent)'],
    }[s.style] || ['transparent', `inset 0 0 0 ${B} ${ln}`];
    return { vars: {
      '--sc-in-bg': S[0], '--sc-in-sh': S[1], '--sc-in-r': (s.style === 'line' ? 0 : Math.min(e.r, 999)) + 'px', '--sc-in-h': e.h + 'px',
      '--sc-in-px': s.style === 'line' || s.style === 'borderless' ? '2px' : Math.round(e.h * 0.3) + 'px',
      '--sc-in-lt': s.label === 'caps' ? 'uppercase' : 'none', '--sc-in-ls': s.label === 'caps' ? '.08em' : '0', '--sc-in-lfs': s.label === 'caps' ? '.72em' : '.875em',
    } };
  }

  /* ---- checks ---- */
  const rgbOf = (c) => {
    c = String(c || '').trim();
    let m = c.match(/^#([0-9a-f]{6})$/i);
    if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)).concat(1);
    m = c.match(/^#([0-9a-f]{3})$/i);
    if (m) return [0, 1, 2].map((i) => parseInt(m[1][i] + m[1][i], 16)).concat(1);
    m = c.match(/^rgba?\(([^)]+)\)/i);
    if (!m) return null;
    const p = m[1].split(/[\s,\/]+/).filter(Boolean);
    if (p.length < 3) return null;
    const a = p.length > 3 ? (/%$/.test(p[3]) ? parseFloat(p[3]) / 100 : parseFloat(p[3])) : 1;
    return [parseFloat(p[0]), parseFloat(p[1]), parseFloat(p[2]), isFinite(a) ? a : 1];
  };
  const lumOf = (rgb) => { const [r, g, b] = rgb.slice(0, 3).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  /** Contrast of a colour (any alpha, times k) laid over the page colour; null when a colour cannot be read. */
  function against(fg, page, k = 1) {
    const f = rgbOf(fg), p = rgbOf(page);
    if (!f || !p) return null;
    const a = Math.min(1, f[3] * k), mix = [0, 1, 2].map((i) => f[i] * a + p[i] * (1 - a));
    const x = lumOf(mix), y = lumOf(p);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  const rat = (v) => (Math.floor(v * 10) / 10).toFixed(1);
  function warn(s) {
    const K = kit(), c = K.c, e = eff(s, K), out = [], touch = TOUCH || (typeof VIEW !== 'undefined' && VIEW === 'phone');
    if (s.label === 'none') out.push({ k: 'label', t: 'With no label, the hint inside the field is the only thing saying what it is for, and it disappears the moment someone types. Screen readers also have nothing to read. Keep a label.' });
    const lined = ['outlined', 'pill', 'line', 'filled'].includes(s.style);
    const r = lined ? against(c.control, c.page, s.ea / 100) : s.style === 'card' ? against(c.line, c.page) : null;
    if (r != null && r < 3) out.push({ k: 'style', soft: !lined, t: `The edge of a field is ${rat(r)} to 1 against the page. 3 to 1 is the least that lets people see where a field is${lined ? '; raise the line strength or darken the control colour in Palette.' : ', and a soft shadow does not count.'}` });
    if (['sunken', 'borderless', 'tinted'].includes(s.style)) out.push({ k: 'style', soft: true, t: 'This style has no clear line round the field at rest, so where to click rests on a faint fill alone. Check it against a tired eye or a dim screen.' });
    if (s.help === 'colour') out.push({ k: 'help', t: 'An error shown only by a red edge is lost on anyone who cannot tell red apart. Add a message or a mark.' });
    else {
      const t = against(c.bad, c.page);
      if (t != null && t < 4.5) out.push({ k: 'help', t: `The error text is ${rat(t)} to 1 against the page. Small text needs 4.5 to 1 to be read.` });
    }
    if (touch && e.h < 44) out.push({ k: 'height', soft: e.h >= 36, t: `Fields ${Math.round(e.h)}px tall are small for fingers on a phone. 44px or more is easy to hit.` });
    return out;
  }

  /* ---- the proposal ---- */
  const nm = (T, v) => (T[v] ? lc(T[v][0]) : String(v));
  function notes(s) {
    const K = kit(), e = eff(s, K), out = [], st = STYLES[s.style];
    const corner = s.style === 'pill' ? 'fully rounded ends' : s.corners === 'kit' ? `corners from the control radius (${Math.round(K.rs)}px)` : `${s.corners >= 999 ? 'fully rounded ends' : s.corners + 'px corners'}`;
    out.push(`Text fields (input, select, text area): ${st ? st[2] : s.style}; ${s.bw}px line at ${s.ea}% of the control-border colour; ${corner}; ${Math.round(e.h)}px tall (${+(e.h / 16).toFixed(3)}rem) with ${Math.round(e.h * 0.3)}px beside the text.`);
    out.push(`Labels: ${nm(LABELS, labelPos(s))}; ${nm(MARKS, s.mark)}${s.label === 'none' ? '. Placeholder-only fields need an accessible name (aria-label) because nothing is shown' : ''}.`);
    out.push(`Focus: ${nm(FOCUS, s.focus)}, in the brand colour. Keep it visible for keyboard use; never remove the outline without replacing it.`);
    out.push(`Help and errors: ${nm(HELP, s.help)}; errors appear ${nm(WHEN, s.when)}; help text sits ${labelPos(s) === 'beside' ? 'under the field, in line with it' : 'under the field'}${s.count === 'on' ? ', with a live character count at the end of the line' : ''}. Link the message to its field with aria-describedby and set aria-invalid on error.`);
    out.push(`Form layout: ${nm(LAYOUTS, s.layout)}, ${s.fgap}px between fields${s.inside !== 'none' ? `; inside the field: ${nm(INSIDE, s.inside)}` : ''}.`);
    return out;
  }

  /* ---- controls ---- */
  const groups = [
    { id: 'style', t: 'Field style', sec: 'Appearance', why: 'How a field is drawn at rest: a box, a line, a well or a card. It sets how clearly people can see where to type.',
      ctl: [ch('style', 'Style', Object.keys(STYLES).map((id) => o(id, STYLES[id][0], STYLES[id][1]))),
        rg('bw', 'Line thickness', 0.5, 3, 0.5, 'px', 'How thick the edge or underline is.'), rg('ea', 'Line strength', 20, 100, 5, '%', 'How strong the edge is. Low is a whisper that can be hard to see.')] },
    { id: 'shape', t: 'Corners and height', sec: 'Appearance', why: 'How round a field is and how tall. Taller fields are easier to hit with a finger.',
      ctl: [ch('corners', 'Corners', [o('kit', 'From Surface', 'Follows the corner size of controls in the Surface studio, so fields match buttons and cards.'), ...CORNERS.map((v) => o(v, CN[v], v >= 999 ? 'Fully rounded ends.' : v === 0 ? 'Sharp corners.' : `${v}px corners.`))]),
        ch('height', 'Height', [o('kit', 'From Spacing', 'Follows the control height set in the Spacing studio, so fields line up with buttons.'), ...HEIGHTS.map((v) => o(v, HN[v], `${v}px tall${v >= 44 ? ', big enough for a finger' : v < 36 ? ', tight for a touch screen' : ''}.`))])] },
    { id: 'label', t: 'Labels', sec: 'Content', why: 'Where the name of the field goes. A visible label keeps its meaning after someone types.',
      ctl: [ch('label', 'Where the label goes', Object.keys(LABELS).map((id) => o(id, LABELS[id][0], LABELS[id][1])))] },
    { id: 'focus', t: 'Focus', sec: 'Interaction', why: 'What a field does when someone clicks or tabs into it. People who use the keyboard rely on it to know where they are.',
      ctl: [ch('focus', 'Focus look', Object.keys(FOCUS).map((id) => o(id, FOCUS[id][0], FOCUS[id][1])))] },
    { id: 'help', t: 'Help and errors', short: 'Messages', sec: 'Behaviour', why: 'How a field says what it needs, and what it does when something is wrong.',
      ctl: [ch('help', 'Error message', Object.keys(HELP).map((id) => o(id, HELP[id][0], HELP[id][1])))] },
    { id: 'layout', t: 'Form layout', sec: 'Layout', why: 'How the fields of a form sit together on the page.',
      ctl: [ch('layout', 'Layout', Object.keys(LAYOUTS).map((id) => o(id, LAYOUTS[id][0], LAYOUTS[id][1]))),
        rg('fgap', 'Space between fields', 6, 40, 2, 'px', 'Pixels between one field and the next.')] },
    { id: 'inside', extra: 1, t: 'Inside the field', sec: 'Content', why: 'Small marks inside the field: an icon for the kind of entry, a button to clear it, a sign that it is right.',
      ctl: [ch('inside', 'Inside the field', Object.keys(INSIDE).map((id) => o(id, INSIDE[id][0], INSIDE[id][1])))] },
    { id: 'count', extra: 2, t: 'Character count', sec: 'Content', why: 'Shows how much has been typed against the most a field accepts.',
      ctl: [ch('count', 'Count', [o('off', 'No count', 'Nothing is shown about length.'), o('on', 'Show the count', 'A small count such as 11/40 at the end of the help line.')])] },
    { id: 'when', extra: 3, t: 'When errors show', sec: 'Behaviour', why: 'The moment a problem is pointed out. Too early nags; too late wastes effort.',
      ctl: [ch('when', 'When', Object.keys(WHEN).map((id) => o(id, WHEN[id][0], WHEN[id][1])))] },
    { id: 'mark', extra: 4, t: 'Required or optional', sec: 'Content', why: 'How people learn which fields they must fill in.',
      ctl: [ch('mark', 'Marking', Object.keys(MARKS).map((id) => o(id, MARKS[id][0], MARKS[id][1])))] },
  ];

  const defaults = { style: 'outlined', label: 'above', corners: 'kit', height: 'kit', focus: 'ring', help: 'icon', layout: 'one', inside: 'none', count: 'off', when: 'leave', mark: 'star', bw: 1, ea: 100, fgap: 16 };
  const L = (id, n, d, p) => ({ id, n, d, patch: Object.assign({}, defaults, { corners: 'kit', height: 'kit' }, p) });
  const looks = [
    L('product', 'Quiet product', 'Outlined fields with the labels on top and a clear ring on focus. Calm and familiar.', {}),
    L('editorial', 'Editorial lines', 'Only a line under each field, small capital labels and a line that grows in from the middle.', { style: 'line', label: 'caps', corners: 0, height: 44, focus: 'grow', help: 'quiet', mark: 'optional', ea: 85 }),
    L('playful', 'Playful pills', 'Round, friendly fields with a soft glow and little coloured boxes for messages.', { style: 'pill', corners: 999, height: 48, focus: 'glow', help: 'box', mark: 'dot', inside: 'lead' }),
    L('dense', 'Dense tool', 'Short fields with labels in a column, a thick edge on focus and a count at hand.', { style: 'outlined', label: 'beside', layout: 'side', corners: 3, height: 32, focus: 'thick', help: 'below', mark: 'optional', count: 'on', fgap: 10 }),
    L('premium', 'Premium cards', 'Raised floating fields, labels that float up and fields grouped under headings.', { style: 'card', label: 'floating', corners: 12, height: 52, focus: 'glow', help: 'icon', layout: 'grouped', inside: 'status', fgap: 18 }),
    L('bold', 'Bold outline', 'Square fields with a heavy edge, capital labels and two columns. Loud and clear.', { style: 'outlined', label: 'caps', corners: 0, height: 48, focus: 'thick', help: 'box', layout: 'two', bw: 2.5, ea: 100 }),
    L('soft', 'Soft clay', 'Pressed-in wells with no outline, round corners and a gentle tint on focus.', { style: 'sunken', corners: 16, height: 48, focus: 'tint', help: 'quiet', mark: 'dot', fgap: 18 }),
    L('tint', 'Brand tint', 'A faint wash of the brand colour in every field, with ticks when an entry is right.', { style: 'tinted', corners: 6, height: 42, focus: 'ring', help: 'icon', inside: 'both', when: 'typing' }),
  ];

  const word = (v, d) => (typeof v === 'string' && /^[a-z0-9-]{1,24}$/.test(v) ? v : d);
  const num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
  function fix(s) {
    ['style', 'label', 'focus', 'help', 'layout', 'inside', 'count', 'when', 'mark'].forEach((k) => { s[k] = word(s[k], defaults[k]); });
    s.corners = s.corners === 'kit' || (typeof s.corners === 'number' && isFinite(s.corners)) ? (s.corners === 'kit' ? 'kit' : Math.round(num(s.corners, 0, 999, 8))) : 'kit';
    s.height = s.height === 'kit' || (typeof s.height === 'number' && isFinite(s.height)) ? (s.height === 'kit' ? 'kit' : Math.round(num(s.height, 24, 80, 40))) : 'kit';
    s.bw = Math.round(num(s.bw, 0.5, 4, 1) * 2) / 2;
    s.ea = Math.round(num(s.ea, 20, 100, 100) / 5) * 5;
    s.fgap = Math.round(num(s.fgap, 4, 48, 16));
  }
  function summary(s) {
    const l = looks.find((x) => Object.keys(x.patch).every((k) => sameValue(x.patch[k], s[k])));
    return l ? l.n : `${(STYLES[s.style] || [cap(s.style)])[0]} fields, ${nm(LABELS, s.label)}, ${nm(FOCUS, s.focus)} on focus`;
  }

  STUDIO.add({
    id: 'inputs', ground: true, name: 'Inputs',
    title: () => 'fields and forms',
    defaults, today: X.today || {}, measured: !!X.measured,
    groups, keep: ['when'], looks,
    fix, vars, still, live, scene, warn, notes, summary,
    reach: [['system', 'The shared field styles', 'Change the input, select and text area styles every form uses, so all of them follow.'], ['one', 'Only the forms shown', 'Change the fields on the forms drawn here and leave the rest of the product alone.']],
    tile: () => ({ wide: true }), tall: () => true,
    states: [['rest', 'Resting'], ['focus', 'Focused'], ['filled', 'Filled in'], ['error', 'Error'], ['disabled', 'Switched off']],
  });
}
