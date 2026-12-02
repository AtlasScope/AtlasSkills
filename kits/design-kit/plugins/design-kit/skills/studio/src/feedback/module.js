/* ===== Feedback module: how the product talks back. Messages, toasts, loading, progress, empty states and the success moment =====
   Drawn with the kit, so colours, fonts, corners, room, timing and icons follow whatever foundations are open. The words come
   from the project (K.w, and PROJECT.feedback for real messages and an empty-state line). */
{
  const X = Object.assign({ measured: false, today: {}, drop: [] }, P.feedback || {});
  const HAS = !!(X.messages && typeof X.messages === 'object' && Object.keys(X.messages).length);
  const clamp = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
  const SAFE = /^[a-z0-9][a-z0-9-]{0,23}$/;
  const TYPES = [['ok', 'Success', 'check'], ['warn', 'Warning', 'alert'], ['bad', 'Error', 'close'], ['info', 'Information', 'info']];
  const TNAME = { ok: 'success', warn: 'warning', bad: 'error', info: 'information' };

  /* ---- own small glyphs (used inside discs and rings, and when no Icons studio is open) ---- */
  const GL = { check: 'M5 12.5l4.5 4.5L19 7.5', alert: 'M12 6.5v7M12 17.4v.2', close: 'M7 7l10 10M17 7L7 17', info: 'M12 10.8v6.2M12 7v.2', folder: 'M4 7.5h6l2 2h8v9H4z', plus: 'M12 6v12M6 12h12' };
  const own = (name, px, w) => `<svg viewBox="0 0 24 24" width="${px}" height="${px}" fill="none" stroke="currentColor" stroke-width="${w || 2.4}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${GL[name] || GL.info}" pathLength="1"/></svg>`;
  const maskUrl = (d) => `url(data:image/svg+xml,%3Csvg%20xmlns=%27http://www.w3.org/2000/svg%27%20viewBox=%270%200%2024%2024%27%3E%3Cpath%20d=%27${d.replace(/ /g, '%20')}%27%20fill=%27none%27%20stroke=%27black%27%20stroke-width=%273%27%20stroke-linecap=%27round%27%20stroke-linejoin=%27round%27/%3E%3C/svg%3E)`;

  /* ---- colour helpers: the same sums the CSS does, so warnings match what is drawn ---- */
  const hx = (x) => /^#[0-9a-f]{6}$/i.test(String(x || ''));
  const mixHex = (a, b, p) => { const A = COLOUR.hexRgb(a), B = COLOUR.hexRgb(b); return COLOUR.rgbHex(A.map((v, i) => v * p / 100 + B[i] * (1 - p / 100))); };
  const statusOf = (K, t) => (t === 'info' ? K.c.accent : K.c[t]);

  /* ---- the choices ---- */
  const STYLES = [
    ['soft', 'Soft tint', 'A pale wash of the status colour with a thin outline. Easy on the eye and still clear.'],
    ['solid', 'Solid colour', 'Filled with the status colour, with light or dark words on top. Hard to miss.'],
    ['edge', 'Line at the left', 'A plain card with a thick coloured line down its left edge.'],
    ['outline', 'Outlined', 'No fill, only a coloured outline. Light, and sits quietly on any page.'],
    ['quiet', 'Quiet icon and words', 'No box at all. A small coloured icon beside plain words.'],
    ['pill', 'Dark pill', 'A dark, rounded bar with light words and a coloured icon, like a notice from the system.'],
    ['banner', 'Full-width banner', 'A tinted strip that runs edge to edge, like a notice at the top of a page.'],
    ['card', 'Card with icon tile', 'A raised card with the icon in a tinted square. Roomy and friendly.'],
  ];
  const CORNERS = [['kit', 'From Surface', 'Follows the corners chosen in Surface.'], ['sharp', 'Sharp', '2px corners. Exact and a little severe.'], ['soft', 'Soft', '10px corners. Friendly without being round.'], ['round', 'Round', '18px corners. Soft and clearly a card.'], ['pill', 'Very round', '26px corners. Almost a capsule.']];
  const CORN = { sharp: 2, soft: 10, round: 18, pill: 26 };
  const TONES = {
    vivid: { n: 'Vivid', d: 'Full-strength status colours and a strong tint. Messages shout.', mix: 100, k: 1.5 },
    balanced: { n: 'Balanced', d: 'Clear colours that do not dominate the page.', mix: 88, k: 1 },
    calm: { n: 'Calm', d: 'Colours pulled a little towards grey. Still easy to tell apart.', mix: 72, k: 0.9 },
    muted: { n: 'Muted', d: 'Soft, dusty colours. Messages stay in the background.', mix: 55, k: 0.8 },
    faint: { n: 'Faint', d: 'Barely coloured. Only the icon and words tell them apart.', mix: 38, k: 0.55 },
  };
  const tone = (s) => { const t = TONES[s.tone] || TONES.balanced; return { mix: t.mix, tint: Math.round(clamp(s.tint * t.k, 3, 40, 10)) }; };
  const PLACES = [
    ['topc', 'Top centre', 'Drops in at the top middle of the screen, where the eye already is.'], ['topr', 'Top right', 'Slides in at the top right, clear of the main content.'],
    ['botc', 'Bottom centre', 'Rises from the bottom middle, near the thumb on a phone.'], ['botr', 'Bottom right corner', 'Tucked into the bottom right corner, out of the way.'],
    ['botl', 'Bottom left corner', 'Tucked into the bottom left, where the eye starts.'], ['near', 'Beside what changed', 'Appears right next to the button or row that caused it, so nobody has to look away.'],
  ];
  const LOADS = [
    ['spinner', 'Spinner', 'A small ring turning round. The familiar sign that something is on its way.'], ['shimmer', 'Shimmering shapes', 'Grey shapes in the layout of the real thing, with a soft shine sweeping across.'],
    ['bar', 'Moving bar', 'A short bar sliding along a track.'], ['dots', 'Three dots', 'Three dots rising in turn, like someone typing.'],
    ['pulse', 'Pulse', 'A dot that swells and fades like a heartbeat.'], ['bars', 'Level bars', 'Four small bars rising and falling.'],
    ['ring', 'Ring with percentage', 'A ring that fills as the work goes, with the percentage in the middle.'],
  ];
  const EMPTIES = [
    ['picture', 'Small picture', 'A drawing made of simple shapes in the page colours, with words and a first step beneath.'], ['icon', 'Icon in a circle', 'One quiet icon in a tinted circle above the words.'],
    ['words', 'Words only', 'A heading, a sentence and a button. Nothing else.'], ['dashed', 'Dashed drop area', 'A dashed outline that looks like a place waiting to be filled.'],
    ['ghost', 'Faded example rows', 'Pale ghost rows that show what the list will look like once it has something in it.'], ['zero', 'Big zero', 'A large, pale zero. Honest and a little playful.'],
  ];
  const HOLDS = [[3, 'Very short', 'Gone in 3 seconds. Too quick for a sentence or an action.'], [4, 'Short', 'Stays 4 seconds. Enough for a few words.'], [6, 'Standard', 'Stays 6 seconds. Time to read it and reach an action.'], [8, 'Relaxed', 'Stays 8 seconds. Good for longer messages.'], [12, 'Long', 'Stays 12 seconds. For things that must not be missed.'], [0, 'Until closed', 'Stays until the person closes it. Right for errors that need action.']];
  const TIM = { quick: { n: 'Quick', d: '140ms, brisk and sure.', dur: 140, ease: 'cubic-bezier(.2,.8,.2,1)' }, smooth: { n: 'Smooth', d: '240ms, even in and out.', dur: 240, ease: 'cubic-bezier(.4,0,.2,1)' }, slow: { n: 'Slow and gentle', d: '420ms, a long, soft settle.', dur: 420, ease: 'cubic-bezier(.3,0,.1,1)' }, springy: { n: 'Springy', d: '380ms with a small overshoot, like a bounce.', dur: 380, ease: 'cubic-bezier(.34,1.56,.64,1)' }, none: { n: 'No movement', d: 'Appears and goes at once.', dur: 0, ease: 'linear' } };
  const PROGS = [['bar', 'Bar', 'A bar that fills from left to right with a line of words above it.'], ['hair', 'Hairline', 'A thin line across the top of the card, as in a browser.'], ['ring', 'Ring', 'A ring that fills, with the percentage in the middle.'], ['steps', 'Steps', 'Stops along a line. Each lights up as it is done.'], ['count', 'Big number', 'A large percentage with a short bar underneath.'], ['segments', 'Segments', 'Ten blocks that fill one by one.']];
  const ICONS = [['kit', 'From Icons', 'Follows the icon style chosen in Icons.'], ['circle', 'Icon in a disc', 'A mark inside a filled disc of the status colour.'], ['ring', 'Icon in a ring', 'A mark inside an outlined ring.'], ['dot', 'Coloured dot', 'Only a small dot of colour. Needs a lead word.'], ['none', 'No icon', 'Words only. Needs a lead word.']];
  const MOMENTS = [['tick', 'Tick draws in', 'A circle and a tick drawn in one stroke after another.'], ['quiet', 'Quiet', 'A small tick fades in. Nothing moves.'], ['burst', 'Small burst', 'Short rays fly out of the tick for a moment.'], ['pop', 'Pop', 'The tick springs up from nothing and settles.'], ['ripple', 'Ripple', 'Two rings spread out and fade, like a drop in water.']];

  /* ---- words: the project's own where the agent found them, else voices ---- */
  function words(s, K) {
    const th = String(X.thing || 'reports'), Th = cap(th), it = String(X.item || (K.w.rows[0] && K.w.rows[0][0]) || 'Weekly summary');
    const V = {
      plain: { ok: ['Saved', `${it} is saved.`, 'View'], warn: ['Needs a look', `${it} is missing a detail. You can still save it.`, 'Review'], bad: ['Could not save', `${it} did not save. Check your connection and try again.`, 'Try again'], info: ['Update ready', `A new version of ${th} is ready.`, 'Refresh'], loading: `Loading ${th}`, empty: [`No ${th} yet`, `${Th} you create will show up here.`] },
      warm: { ok: ['All saved', `Nice work. ${it} is safe and sound.`, 'View'], warn: ['Quick heads up', `${it} is missing a detail. Take a look when you have a moment.`, 'Take a look'], bad: ['That did not go through', `Sorry about that. ${it} did not save, and nothing was lost. Give it another go?`, 'Try again'], info: ['Something new', `We updated ${th} while you were away.`, 'See what changed'], loading: `Getting your ${th} ready`, empty: ['Nothing here yet', `This is where your ${th} will live. Start with one and the rest is easy.`] },
      brief: { ok: ['Saved', 'Done.', 'View'], warn: ['Check', 'One field is empty.', 'Fix'], bad: ['Failed', 'Not saved. Retry.', 'Retry'], info: ['Update', 'New version ready.', 'Reload'], loading: 'Loading', empty: ['Empty', `No ${th}.`] },
      playful: { ok: ['Boom, saved', `${it} is locked in.`, 'Peek'], warn: ['Hmm, look closer', `${it} is missing something. Not a deal breaker.`, 'Fix it'], bad: ['Oops, that broke', `${it} slipped away. Try once more?`, 'Go again'], info: ['Fresh stuff', `New things landed in ${th}.`, 'Show me'], loading: `Rounding up your ${th}`, empty: ['Crickets', `No ${th} yet. Be the first to add one.`] },
      formal: { ok: ['Changes saved', `${it} has been saved.`, 'View'], warn: ['Attention required', `${it} is missing required information.`, 'Review'], bad: ['Unable to save', `${it} could not be saved. Please try again.`, 'Try again'], info: ['Update available', `A newer version of ${th} is available.`, 'Refresh'], loading: `Loading ${th}, please wait`, empty: ['No records found', `There are no ${th} to display.`] },
    };
    let w = V[s.voice] || V.plain;
    if (s.voice === 'project' && HAS) {
      w = Object.assign({}, V.plain);
      for (const t of ['ok', 'warn', 'bad', 'info']) { const m = X.messages[t]; if (Array.isArray(m) && m[0]) w[t] = [String(m[0]), String(m[1] || ''), String(m[2] || V.plain[t][2])]; }
      if (X.loading) w.loading = String(X.loading);
      if (Array.isArray(X.empty) && X.empty[0]) w.empty = [String(X.empty[0]), String(X.empty[1] || V.plain.empty[1])];
    }
    return w;
  }
  const emptyAction = (K) => String((Array.isArray(X.empty) && X.empty[2]) || K.w.action || 'Get started');

  /* ---- values drawn from the state ---- */
  const radius = (s, K) => (CORN[s.corner] != null ? CORN[s.corner] : Math.min(26, K.rs));
  const timing = (s, K) => (TIM[s.timing] ? TIM[s.timing] : { dur: K.mo.dur, ease: K.mo.ease });
  function onColour(K, t, T) {
    const c = statusOf(K, t);
    if (!hx(c) || !hx(K.c.text2)) return '#ffffff';
    try { const st = mixHex(c, K.c.text2, T.mix); return COLOUR.ratio(st, '#ffffff') >= COLOUR.ratio(st, '#14181a') ? '#ffffff' : '#14181a'; } catch { return '#ffffff'; }
  }
  function vars(s) {
    const K = kit(), T = tone(s), tm = timing(s, K);
    const v = { '--fb-mix': T.mix + '%', '--fb-tint': T.tint + '%', '--fb-r': radius(s, K) + 'px', '--fb-dur': tm.dur + 'ms', '--fb-ease': tm.ease, '--fb-w': s.width + 'px' };
    for (const t of TYPES) v['--fb-on-' + t[0]] = onColour(K, t[0], T);
    return v;
  }
  const cls = (s) => `fb-style-${s.style} fb-tone-${s.tone} fb-place-${s.place} fb-loading-${s.loading} fb-empty-${s.empty} fb-icon-${s.icon} fb-moment-${s.moment} ${dimCls('feedback', s)}`;

  /* ---- drawings ---- */
  function icon(K, s, type, o) {
    const name = TYPES.find((x) => x[0] === type)[2], m = s.icon;
    if (m === 'none') return '';
    if (m === 'dot') return '<span class="fb-ic fb-dot"></span>';
    const draw = o.live && type === 'ok' && s.moment === 'tick';
    const inner = m === 'kit' ? (draw ? '' : K.icon(name, 18)) || own(name, 18) : own(name, 12, 2.8);
    const rays = o.live && type === 'ok' && s.moment === 'burst' ? Array.from({ length: 8 }, (_, i) => `<i style="--a:${i * 45}deg"></i>`).join('') : '';
    return `<span class="fb-ic fb-ic-${m}">${rays}${inner}</span>`;
  }
  function msg(K, s, type, o = {}) {
    const m = words(s, K)[type], lead = s.lead !== 'none';
    const tx = o.mini ? `<span class="fb-tx">${lead ? `<b>${esc(m[0])}</b>` : `<span>${esc(m[0])}</span>`}</span>` : `<span class="fb-tx">${lead ? `<b>${esc(m[0])}</b>` : ''}<span>${esc(m[1])}</span></span>`;
    const act = !o.mini && !o.noact && m[2] ? (o.live ? `<button class="fb-act" data-fbx>${esc(m[2])}</button>` : `<span class="fb-act">${esc(m[2])}</span>`) : '';
    const x = o.close && !o.mini ? (o.live ? `<button class="fb-x" data-fbx aria-label="Dismiss">${own('close', 12, 2.4)}</button>` : `<span class="fb-x">${own('close', 12, 2.4)}</span>`) : '';
    const hold = o.live && s.hold > 0 ? `<i class="fb-hold" style="animation-duration:${s.hold}s"></i>` : typeof o.hold === 'number' ? `<i class="fb-hold fb-static" style="transform:scaleX(${o.hold})"></i>` : '';
    const go = o.live && type === 'ok' ? ` fb-go fb-mo-${s.moment}` : '';
    return `<div class="fb-msg fb-t-${type} fb-st-${s.style}${go}" role="${type === 'bad' ? 'alert' : 'status'}">${icon(K, s, type, o)}${tx}${act}${x}${hold}</div>`;
  }
  const msgs = (K, s, types, o) => types.map((t) => msg(K, s, t, o)).join('');

  function progHTML(K, s, pct) {
    const p = Math.round(pct), lab = esc(words(s, K).loading), k = s.prog;
    if (k === 'ring') { const c = 113.1; return `<div class="fb-pg fb-pg-ring"><svg viewBox="0 0 44 44" class="fb-rg" aria-hidden="true"><circle class="t" cx="22" cy="22" r="18"/><circle class="a" cx="22" cy="22" r="18" stroke-dasharray="${c}" stroke-dashoffset="${(c * (1 - p / 100)).toFixed(1)}" transform="rotate(-90 22 22)"/></svg><b class="fb-pn">${p}%</b><span class="fb-pl">${lab}</span></div>`; }
    if (k === 'steps') { const names = ['Prepare', 'Send', 'Check', 'Finish'], done = Math.min(4, Math.floor(p / 25 + 0.001)); return `<div class="fb-pg fb-pg-steps">${names.map((n, i) => `<span class="fb-stp${i < done ? ' on' : i === done ? ' now' : ''}"><i>${i < done ? own('check', 10, 3.4) : i + 1}</i><em>${n}</em></span>`).join('')}</div>`; }
    if (k === 'count') return `<div class="fb-pg fb-pg-count"><b class="fb-pn">${p}%</b><span class="fb-pl">${lab}</span><span class="fb-pbar"><i style="width:${p}%"></i></span></div>`;
    if (k === 'segments') return `<div class="fb-pg fb-pg-seg"><span class="fb-pl">${lab} <b>${p}%</b></span><span class="fb-sg">${Array.from({ length: 10 }, (_, i) => `<i class="${p >= (i + 1) * 10 - 4 ? 'on' : ''}"></i>`).join('')}</span></div>`;
    if (k === 'hair') return `<div class="fb-pg fb-pg-hair"><span class="fb-hl"><i style="width:${p}%"></i></span><span class="fb-pl">${lab}</span></div>`;
    return `<div class="fb-pg fb-pg-bar"><span class="fb-pl">${lab} <b>${p}%</b></span><span class="fb-pbar"><i style="width:${p}%"></i></span></div>`;
  }
  function loadHTML(K, s, o = {}) {
    const k = s.loading, lab = `<span class="fb-lt">${esc(words(s, K).loading)}</span>`;
    if (k === 'shimmer') return `<div class="fb-load fb-l-shimmer">${[0, 1, 2].map((i) => `<div class="fb-skr"><i class="fb-sk c"></i><span><i class="fb-sk" style="width:${74 - i * 14}%"></i><i class="fb-sk s" style="width:${46 + i * 9}%"></i></span></div>`).join('')}</div>`;
    let mark;
    if (k === 'dots') mark = '<span class="fb-dots"><i></i><i></i><i></i></span>';
    else if (k === 'pulse') mark = '<span class="fb-pulse"></span>';
    else if (k === 'bars') mark = '<span class="fb-eq"><i></i><i></i><i></i><i></i></span>';
    else if (k === 'bar') mark = '<span class="fb-lbar"><i></i></span>';
    else if (k === 'ring') { const p = o.pct == null ? 64 : Math.round(o.pct), c = 113.1; mark = `<span class="fb-rwrap"><svg viewBox="0 0 44 44" class="fb-rg" aria-hidden="true"><circle class="t" cx="22" cy="22" r="18"/><circle class="a" cx="22" cy="22" r="18" stroke-dasharray="${c}" stroke-dashoffset="${(c * (1 - p / 100)).toFixed(1)}" transform="rotate(-90 22 22)"/></svg><b>${p}%</b></span>`; }
    else mark = '<span class="fb-spin"></span>';
    return `<div class="fb-load fb-l-${esc(k)}">${mark}${lab}</div>`;
  }
  const PIC = '<svg class="fb-pic" viewBox="0 0 160 112" aria-hidden="true"><ellipse class="g" cx="80" cy="102" rx="54" ry="6"/><rect class="b" x="30" y="34" width="100" height="60" rx="10"/><rect class="a" x="42" y="47" width="46" height="7" rx="3.5"/><rect class="l" x="42" y="62" width="76" height="5" rx="2.5"/><rect class="l" x="42" y="73" width="56" height="5" rx="2.5"/><circle class="a2" cx="126" cy="28" r="15"/><circle class="a" cx="126" cy="28" r="6"/><path class="o" d="M28 14l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/><circle class="w" cx="22" cy="80" r="4.5"/></svg>';
  function emptyHTML(K, s, o = {}) {
    const e = words(s, K).empty, k = s.empty, act = emptyAction(K);
    const art = { picture: PIC, icon: `<span class="fb-eic">${K.icon('folder', 28) || own('folder', 28, 1.8)}</span>`, dashed: `<span class="fb-eic fb-eplus">${own('plus', 18, 2.4)}</span>`, zero: '<span class="fb-zero">0</span>', words: '' }[k];
    const ghost = k === 'ghost' ? `<div class="fb-gh">${[0, 1, 2].map((i) => `<div class="fb-skr"><i class="fb-sk c"></i><span><i class="fb-sk" style="width:${72 - i * 12}%"></i><i class="fb-sk s" style="width:${44 + i * 8}%"></i></span></div>`).join('')}</div>` : '';
    const btn = o.live ? `<button class="k-btn fb-ebtn" data-fbtoast="ok">${esc(act)}</button>` : `<span class="k-btn fb-ebtn">${esc(act)}</span>`;
    return `<div class="fb-empty fb-e-${esc(k)}${o.small ? ' fb-small' : ''}">${art == null ? `<span class="fb-eic">${K.icon('folder', 28) || own('folder', 28, 1.8)}</span>` : art}${ghost}<b class="fb-et">${esc(e[0])}</b><span class="fb-eb">${esc(e[1])}</span><span class="fb-ea">${btn}${o.small ? '' : '<span class="fb-esec">Learn more</span>'}</span></div>`;
  }
  function moment(K, s, o = {}) {
    const m = s.moment, V = words(s, K).ok;
    const extra = m === 'burst' ? Array.from({ length: 10 }, (_, i) => `<i style="--a:${i * 36}deg"></i>`).join('') : m === 'ripple' ? '<i class="fb-rp"></i><i class="fb-rp b"></i>' : '';
    return `<div class="fb-mom fb-mo-${esc(m)}${o.live ? ' fb-go' : ''}"><span class="fb-mc">${extra}<span class="fb-disc"></span><svg viewBox="0 0 64 64" aria-hidden="true"><path class="k" d="M20 33l8.5 8.5L45 23.5" pathLength="1"/></svg></span><b>${esc(V[0])}</b><span class="fb-mt">${esc(V[1])}</span></div>`;
  }
  function frame(K, s, place, type) {
    const m = msg(K, s, type || 'ok', { mini: true }), near = place === 'near';
    const side = /^(top|bot)(c|r|l)$/.exec(place) || ['', 'bot', 'r'];
    return `<div class="fb-fr"><div class="fb-fh"><i></i><i></i><i></i></div><div class="fb-fb"><i class="w1"></i><i class="w2"></i><div class="fb-fc"><i class="w3"></i><span class="fb-fbtn"></span>${near ? `<div class="fb-fn">${m}</div>` : ''}</div></div>${near ? '' : `<div class="fb-tl fb-v-${side[1]} fb-h-${side[2]}"><div class="fb-tp">${m}</div></div>`}</div>`;
  }
  function curve(tm) {
    const m = /cubic-bezier\(([^)]+)\)/.exec(tm.ease), p = m ? m[1].split(',').map(Number) : [0, 0, 1, 1];
    const d = tm.dur === 0 ? 'M0 56H1V8H80' : `M0 56C${(p[0] * 80).toFixed(1)} ${(56 - p[1] * 48).toFixed(1)} ${(p[2] * 80).toFixed(1)} ${(56 - p[3] * 48).toFixed(1)} 80 8`;
    return `<svg class="fb-cv" viewBox="-2 -8 84 72" aria-hidden="true"><path class="r" d="M0 56H80M0 8H80"/><path class="p" d="${d}"/></svg>`;
  }
  function overview(K, s) {
    return `<div class="fb-ov">${msgs(K, s, ['ok', 'warn', 'bad', 'info'], { close: true })}<div class="fb-ovr"><div>${loadHTML(K, s, {})}</div><div>${progHTML(K, s, 62)}</div></div>${emptyHTML(K, s, { small: true })}</div>`;
  }
  const STATES = [['ok', 'Success'], ['warn', 'Warning'], ['bad', 'Error'], ['info', 'Information'], ['loading', 'Loading'], ['empty', 'Empty']];
  function stateView(K, s, st) {
    if (st === 'loading') return `<div class="fb-ov">${loadHTML(K, s, {})}<div class="fb-prg">${progHTML(K, s, 40)}</div></div>`;
    if (st === 'empty') return emptyHTML(K, s, {});
    return `<div class="fb-ov">${msg(K, s, st, { close: true })}${st === 'ok' ? moment(K, s) : ''}</div>`;
  }
  const wrap = (K, s, inner, c) => `<div class="kit fb fb-tile ${cls(s)} ${c || ''}" style="${kitCss(K)};${varsCss(vars(s))}">${inner}</div>`;

  function still(s, opt = {}) {
    const K = kit();
    if (opt.state) return wrap(K, s, stateView(K, s, opt.state), 'fb-sv');
    const k = opt.tile;
    if (!k) return wrap(K, s, overview(K, s), 'fb-big');
    const col = (h) => `<div class="fb-ov">${h}</div>`;
    switch (k) {
      case 'style': return wrap(K, s, col(msgs(K, s, ['ok', 'bad'], { close: true, noact: true })));
      case 'corner': return wrap(K, s, col(msgs(K, s, ['ok', 'warn'], { noact: true })));
      case 'tone': case 'tint': return wrap(K, s, col(msgs(K, s, ['ok', 'warn', 'bad', 'info'], { mini: true })));
      case 'place': case 'width': return wrap(K, s, frame(K, s, s.place), 'fb-fw');
      case 'loading': return wrap(K, s, `<div class="fb-ov">${loadHTML(K, s, {})}</div>`, 'fb-cen');
      case 'empty': return wrap(K, s, emptyHTML(K, s, {}), 'fb-cen');
      case 'voice': { const w = words(s, K).empty; return wrap(K, s, col(msgs(K, s, ['ok', 'bad'], {}) + `<p class="fb-vs"><b>${esc(w[0])}</b> ${esc(w[1])}</p>`)); }
      case 'hold': return wrap(K, s, col(msg(K, s, 'warn', { close: true, noact: true, hold: s.hold > 0 ? s.hold / 12 : null }) + `<p class="fb-cap">${s.hold > 0 ? `Stays ${s.hold} seconds, then leaves` : 'Stays until it is closed'}</p>`));
      case 'timing': { const tm = timing(s, K); return wrap(K, s, col(msg(K, s, 'ok', { mini: true }) + `<div class="fb-tm">${curve(tm)}<span class="fb-cap">${tm.dur ? `${tm.dur} ms` : 'at once'}</span></div>`)); }
      case 'prog': return wrap(K, s, `<div class="fb-ov">${progHTML(K, s, 62)}</div>`, 'fb-cen');
      case 'icon': case 'lead': return wrap(K, s, col(msgs(K, s, ['ok', 'warn', 'bad', 'info'], { mini: true })));
      case 'moment': return wrap(K, s, moment(K, s), 'fb-cen');
      default: return wrap(K, s, overview(K, s), 'fb-big');
    }
  }

  /* ---- the working preview: raise messages, run progress, flip the page between a list, loading and empty ---- */
  let LT = []; // timers of the preview on screen; a redraw clears them
  function live(el, s) {
    LT.forEach((t) => { clearTimeout(t); clearInterval(t); }); LT = [];
    const K = kit(), V = words(s, K), tm = timing(s, K), rows = K.w.rows.slice(0, 3), near = s.place === 'near';
    const btn = (a, t, extra) => `<button class="fb-b" ${a} ${extra || ''}>${t}</button>`;
    el.innerHTML = `<div class="kit fb fb-live ${cls(s)}" style="${kitCss(K)};${varsCss(vars(s))}">`
      + `<div class="fb-ctl">${TYPES.map((t) => btn(`data-fbt="${t[0]}"`, t[1])).join('')}${btn('data-fbrun', 'Run progress')}${btn('data-fbm="loading"', 'Show loading', 'aria-pressed="false"')}${btn('data-fbm="empty"', 'Show empty', 'aria-pressed="false"')}</div>`
      + `<div class="fb-stage"><div class="fb-page"><div class="fb-ph"><b class="k-h">${esc(K.w.name)}</b><span class="k-dim">${esc(K.w.links.slice(0, 3).join('   '))}</span></div>`
      + '<div class="fb-prog"></div><div class="fb-body"></div>'
      + `<div class="fb-pf"><button class="k-btn" data-fbt="ok">${esc(K.w.action)}</button><div class="fb-near" aria-live="polite"></div></div></div>`
      + `<div class="fb-toasts fb-p-${esc(s.place)} fb-s-${esc(s.style)}" aria-live="polite"></div></div>`
      + `<p class="fb-meta">${esc(s.hold > 0 ? `Messages stay ${s.hold} seconds` : 'Messages stay until closed')}, and arrive in ${tm.dur ? tm.dur + 'ms' : 'no time at all'}. Press a button above to try each one.</p></div>`;
    const root = el.firstElementChild, q = (x) => root.querySelector(x), alive = () => root.isConnected;
    let mode = 'list', ringP = 12, run = null;
    const later = (fn, ms) => { const t = setTimeout(() => { if (alive()) fn(); }, ms); LT.push(t); return t; };
    const every = (fn, ms) => { const t = setInterval(() => { if (!alive()) clearInterval(t); else fn(); }, ms); LT.push(t); return t; };
    function body() {
      const b = q('.fb-body');
      b.innerHTML = mode === 'empty' ? emptyHTML(K, s, { live: true }) : mode === 'loading' ? loadHTML(K, s, { pct: ringP })
        : `<ul class="fb-list">${rows.map((r) => `<li><span class="fb-rt">${esc(r[0])}</span><span class="fb-rm">${esc(r[1])}</span></li>`).join('')}</ul>`;
      root.querySelectorAll('[data-fbm]').forEach((x) => { x.setAttribute('aria-pressed', String(x.dataset.fbm === mode)); });
    }
    body();
    if (s.loading === 'ring') every(() => { if (mode !== 'loading') return; ringP = (ringP + 4) % 100; const b = q('.fb-body'); b.innerHTML = loadHTML(K, s, { pct: ringP }); }, 120);
    function gone(t) {
      if (!t || t._gone) return; t._gone = true; t.classList.add('fb-out');
      if (tm.dur) later(() => t.remove(), tm.dur + 30); else t.remove();
    }
    function raise(type) {
      const host = near ? q('.fb-near') : q('.fb-toasts'), h = document.createElement('div');
      h.innerHTML = msg(K, s, type, { close: true, live: true });
      const t = h.firstElementChild; t.classList.add('fb-enter');
      if (near) host.replaceChildren(t); else { host.appendChild(t); while (host.children.length > 3) host.firstElementChild.remove(); }
      if (s.hold > 0) later(() => gone(t), s.hold * 1000);
    }
    function start() {
      clearInterval(run); let p = 0; const box = q('.fb-prog'); box.innerHTML = progHTML(K, s, 0);
      run = every(() => {
        p = Math.min(100, p + 2 + Math.random() * 2.4); box.innerHTML = progHTML(K, s, p);
        if (p >= 100) { clearInterval(run); box.innerHTML = moment(K, s, { live: true }); raise('ok'); later(() => { box.innerHTML = ''; }, 2600); }
      }, 60); LT.push(run);
    }
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fbt],[data-fbrun],[data-fbm],[data-fbx],[data-fbtoast]');
      if (!b) return;
      if (b.dataset.fbt) raise(b.dataset.fbt);
      else if (b.dataset.fbtoast) raise(b.dataset.fbtoast);
      else if (b.hasAttribute('data-fbrun')) start();
      else if (b.dataset.fbm) { mode = mode === b.dataset.fbm ? 'list' : b.dataset.fbm; body(); }
      else if (b.hasAttribute('data-fbx')) gone(b.closest('.fb-msg'));
    });
  }

  /* ---- the example page: the Saved / Needs a look / Failed line and the badge ---- */
  function scene(s) {
    const K = kit(), T = tone(s), r = radius(s, K), mixv = (c) => `color-mix(in srgb,var(${c}) ${T.mix}%,var(--sc-fg2))`;
    const tint = `color-mix(in srgb,var(--sc-fg) ${Math.round(T.tint * 0.6)}%,transparent)`, acc = 'var(--sc-fb-acc)', accT = `color-mix(in srgb,var(--sc-fb-acc) ${Math.min(40, T.tint + 4)}%,transparent)`;
    const S = {
      soft: { pad: '5px 11px', bg: tint, sh: 'none', br: 'bg', bb: accT, bf: acc, bs: 'none' },
      solid: { pad: '5px 11px', bg: 'var(--sc-fill)', fg: 'var(--sc-on-fill)', sh: 'none', bb: acc, bf: K.c.onAccent, bs: 'none' },
      edge: { pad: '5px 11px 5px 13px', bg: 'var(--sc-surface)', sh: `inset 3px 0 0 ${acc}`, rad: Math.min(r, 4), bb: 'transparent', bf: acc, bs: `inset 2px 0 0 ${acc}`, brad: 2 },
      outline: { pad: '5px 11px', bg: 'transparent', sh: 'inset 0 0 0 1.5px var(--sc-control)', bb: 'transparent', bf: acc, bs: `inset 0 0 0 1.5px ${acc}` },
      quiet: { pad: '0', bg: 'transparent', sh: 'none', bb: 'transparent', bf: acc, bs: 'none' },
      pill: { pad: '5px 13px', bg: 'var(--sc-fill)', fg: 'var(--sc-on-fill)', sh: 'none', rad: 999, bb: 'var(--sc-on-fill)', bf: 'var(--sc-fill)', bs: 'none', brad: 999 },
      banner: { pad: '8px 12px', bg: tint, sh: 'none', rad: 0, self: 'stretch', bb: accT, bf: acc, bs: 'none', brad: 2 },
      card: { pad: '8px 12px', bg: 'var(--sc-surface)', sh: 'inset 0 0 0 1px var(--sc-line),0 2px 6px rgba(0,0,0,.14)', bb: 'transparent', bf: acc, bs: 'inset 0 0 0 1px var(--sc-line)' },
    }[s.style] || { pad: '5px 11px', bg: tint, sh: 'none', bb: accT, bf: acc, bs: 'none' };
    const v = {
      '--sc-fb-ok': mixv('--sc-ok'), '--sc-fb-warn': mixv('--sc-warn'), '--sc-fb-bad': mixv('--sc-bad'), '--sc-fb-acc': mixv('--sc-accent'),
      '--sc-fb-pad': S.pad, '--sc-fb-bg': S.bg, '--sc-fb-fg': S.fg || 'var(--sc-fg2)', '--sc-fb-sh': S.sh, '--sc-fb-rad': (S.rad != null ? S.rad : r) + 'px', '--sc-fb-self': S.self || 'flex-start',
      '--sc-fb-fw': s.lead === 'none' ? 400 : 500, '--sc-fb-bb': S.bb, '--sc-fb-bf': S.bf, '--sc-fb-bs': S.bs, '--sc-fb-brad': (S.brad != null ? S.brad : Math.min(r, 12)) + 'px',
    };
    const m = (n) => maskUrl(GL[n]);
    if (s.icon === 'none') v['--sc-fb-idisp'] = 'none';
    else if (s.icon === 'kit') { v['--sc-fb-iw'] = '14px'; v['--sc-fb-m-ok'] = m('check'); v['--sc-fb-m-warn'] = m('alert'); v['--sc-fb-m-bad'] = m('close'); }
    else if (s.icon === 'circle' || s.icon === 'ring') {
      v['--sc-fb-iw'] = '15px'; v['--sc-fb-ad'] = 'block'; v['--sc-fb-a-ok'] = m('check'); v['--sc-fb-a-warn'] = m('alert'); v['--sc-fb-a-bad'] = m('close');
      if (s.icon === 'circle') v['--sc-fb-aclr'] = 'var(--sc-on-fill)'; else { v['--sc-fb-fill'] = '0%'; v['--sc-fb-ring'] = '1.5px'; }
    }
    return { vars: v };
  }

  /* ---- checks ---- */
  function contrastFails(s) {
    const K = kit(), T = tone(s), out = [];
    if (![K.c.text, K.c.text2, K.c.surface, K.c.fill, K.c['on-fill'] || K.c.onFill].every(hx)) return out;
    for (const [t, name] of TYPES) {
      const c = statusOf(K, t);
      if (!hx(c)) continue;
      try {
        const st = mixHex(c, K.c.text2, T.mix), ti = mixHex(st, K.c.text, 62);
        let r;
        if (s.style === 'solid') r = COLOUR.ratio(onColour(K, t, T), st);
        else if (s.style === 'pill') continue;
        else if (s.style === 'soft' || s.style === 'banner') { const bg = mixHex(st, K.c.surface, T.tint); r = Math.min(COLOUR.ratio(ti, bg), COLOUR.ratio(K.c.text, bg)); }
        else r = COLOUR.ratio(ti, K.c.surface);
        if (r < 4.5) out.push([name, r]);
      } catch {}
    }
    return out;
  }
  function warn(s) {
    const out = [];
    if ((s.icon === 'none' || s.icon === 'dot') && s.lead === 'none') out.push({ k: 'icon', t: 'With no icon and no lead word, the kind of message is shown by colour alone. People who cannot tell the colours apart will miss it. Keep an icon or a lead word such as “Saved” or “Failed”.' });
    if (s.hold > 0 && s.hold < 4) out.push({ k: 'hold', t: `A message that leaves after ${s.hold} seconds can vanish before a sentence is read or an action is reached. 4 seconds is the least, and 6 or more suits a message with an action.` });
    const bad = contrastFails(s);
    if (bad.length) out.push({ k: s.style === 'solid' ? 'style' : 'tone', t: `The words on the ${bad.map((b) => b[0].toLowerCase()).join(' and ')} message${bad.length > 1 ? 's' : ''} are too faint against ${s.style === 'solid' ? 'their colour' : 'their tint'} (${bad.map((b) => b[1].toFixed(1)).join(' and ')} to 1, where 4.5 is needed). A stronger tone or a different style fixes it.` });
    return out;
  }
  const nm = (k, s) => nameIn('feedback', k, s).toLowerCase();
  function notes(s) {
    const K = kit(), V = words(s, K), T = tone(s), tm = timing(s, K), out = [];
    out.push(`Messages (${nm('style', s)}, ${nm('tone', s)} tone): one shared alert and toast component with four kinds. Success uses the ok colour, warning the warn colour, error the bad colour and information the accent. Tint ${T.tint}%, colour strength ${T.mix}%, corners ${radius(s, K)}px (${s.corner === 'kit' ? 'the shared card corner' : 'its own'}). Icon: ${nm('icon', s)}; ${s.lead === 'none' ? 'sentence only' : 'bold lead word'}. Every kind keeps an icon or lead word so colour is never the only signal.`);
    out.push(`Toasts: ${nm('place', s)}, ${s.width}px wide, ${s.hold > 0 ? `leave after ${s.hold} seconds (pause while hovered or focused)` : 'stay until closed'}. Arrive in ${tm.dur}ms (${s.timing === 'kit' ? 'the shared motion timing' : nm('timing', s)}). Use a polite live region; errors that need action use an alert role and stay until closed.`);
    out.push(`Waiting: loading shows ${nm('loading', s)}; known progress shows ${nm('prog', s)}. Empty states use ${nm('empty', s)} with a first action labelled “${emptyAction(K)}”. The success moment is ${nm('moment', s)}.`);
    out.push(`Voice (${nm('voice', s)}): success “${V.ok[0]}. ${V.ok[1]}”; error “${V.bad[0]}. ${V.bad[1]}”; empty “${V.empty[0]}. ${V.empty[1]}”`);
    return out;
  }
  const summary = (s) => {
    const l = looks.find((x) => Object.keys(x.patch).every((k) => sameValue(x.patch[k], s[k])));
    return l ? l.n : `${nm('style', s)} messages, ${nm('tone', s)} tone, ${nm('loading', s)} while loading`;
  };

  /* ---- controls ---- */
  const o2 = (a) => a.map((x) => o(x[0], x[1], x[2]));
  const TILES = Object.fromEntries(['style', 'corner', 'tone', 'place', 'loading', 'empty', 'voice', 'hold', 'timing', 'prog', 'icon', 'lead', 'moment'].map((k) => [k, { wide: true }]));
  const VOICES = [o('project', 'Your words', 'The real messages found in this project.', () => HAS), o('plain', 'Plain', 'Says what happened in everyday words and what to do next.'), o('warm', 'Warm', 'Friendly and reassuring. Says sorry when it should.'), o('brief', 'Brief', 'As few words as will do. One short line for each.'), o('playful', 'Playful', 'Light and a little cheeky. Never at the cost of being clear.'), o('formal', 'Formal', 'Careful and exact, the way a bank or a court would write it.')];
  const groups = [
    { id: 'style', t: 'Message style', sec: 'Messages', why: 'How a message looks: the box, the fill, the edge. Corners are fine-tuned beneath.',
      ctl: [ch('style', 'How a message looks', o2(STYLES)), ch('corner', 'Corners', o2(CORNERS))] },
    { id: 'tone', t: 'Tone strength', sec: 'Messages', why: 'How loud the status colours are, from full strength to barely there.',
      ctl: [ch('tone', 'How loud the colours are', Object.keys(TONES).map((id) => o(id, TONES[id].n, TONES[id].d))), rg('tint', 'Strength of the tint', 4, 30, 1, '%', 'How much status colour washes into the background.')] },
    { id: 'place', t: 'Where toasts appear', sec: 'Messages', why: 'Where a message that pops up arrives: a corner, the top or bottom middle, or right beside what changed.',
      ctl: [ch('place', 'Where it arrives', o2(PLACES)), rg('width', 'Width of a toast', 260, 460, 10, 'px', 'Pixels wide.')] },
    { id: 'loading', t: 'Loading', sec: 'Waiting', why: 'What people see while something is on its way.', ctl: [ch('loading', 'While it loads', o2(LOADS))] },
    { id: 'empty', t: 'Empty states', sec: 'Waiting', why: 'What a list shows when there is nothing in it yet, and the first thing to do about it.', ctl: [ch('empty', 'When there is nothing yet', o2(EMPTIES))] },
    { id: 'voice', t: 'Voice of the words', sec: 'Words', why: 'How the messages sound. Each voice says the same things in its own way.', ctl: [ch('voice', 'How it sounds', VOICES)] },
    { id: 'hold', extra: 1, t: 'How long toasts stay', sec: 'Details', why: 'How long a message stays before it leaves, and how quickly it moves in and out.',
      ctl: [ch('hold', 'Time on screen', HOLDS.map((x) => o(x[0], x[1], x[2]))), rg('hold', 'Exact seconds', 0, 20, 1, 's', '0 keeps it until closed.'),
        ch('timing', 'How it moves', [o('kit', 'From Motion', 'Follows the timing chosen in Motion.'), ...Object.keys(TIM).map((id) => o(id, TIM[id].n, TIM[id].d))])] },
    { id: 'progress', extra: 2, t: 'Progress style', sec: 'Details', why: 'How progress is drawn when the work has a known length.', ctl: [ch('prog', 'How progress looks', o2(PROGS))] },
    { id: 'icons', extra: 3, t: 'Icons and labels', sec: 'Details', why: 'The mark at the front of each message, and whether it starts with a bold word.', ctl: [ch('icon', 'The mark', o2(ICONS)), ch('lead', 'The first words', [o('word', 'Bold lead word', 'Starts with a short bold word such as “Saved”.'), o('none', 'Sentence only', 'One plain sentence, no heading.')])] },
    { id: 'moment', extra: 4, t: 'Success moment', sec: 'Details', why: 'The small bit of delight when something works.', ctl: [ch('moment', 'When it works', o2(MOMENTS))] },
  ];
  const defaults = { style: 'soft', corner: 'kit', tone: 'balanced', tint: 12, place: 'botc', width: 340, loading: 'spinner', empty: 'picture', voice: HAS ? 'project' : 'plain', hold: 6, timing: 'kit', prog: 'bar', icon: 'kit', lead: 'word', moment: 'tick' };
  const L = (id, n, d, patch) => { const p = Object.assign({}, defaults, patch); delete p.voice; return { id, n, d, patch: p }; };
  const looks = [
    L('calm', 'Calm product', 'Soft tinted messages in a quiet tone, tucked in the bottom corner.', { style: 'soft', corner: 'soft', tone: 'calm', tint: 12, place: 'botr', loading: 'shimmer', empty: 'icon', hold: 6, prog: 'bar', icon: 'kit', lead: 'word', moment: 'quiet', timing: 'smooth' }),
    L('editorial', 'Editorial notes', 'A thin line at the edge and sharp corners. Reads like a margin note.', { style: 'edge', corner: 'sharp', tone: 'muted', tint: 8, place: 'topc', loading: 'dots', empty: 'words', hold: 8, prog: 'hair', icon: 'none', lead: 'word', moment: 'tick', timing: 'slow' }),
    L('playful', 'Playful and bright', 'Solid, saturated and round, with a burst of confetti when something works.', { style: 'solid', corner: 'round', tone: 'vivid', tint: 14, place: 'topr', loading: 'bars', empty: 'picture', hold: 6, prog: 'segments', icon: 'circle', lead: 'word', moment: 'burst', timing: 'springy' }),
    L('dense', 'Dense tool', 'Outlined and sharp, for software used all day. Short stay, tight movement.', { style: 'outline', corner: 'sharp', tone: 'balanced', tint: 8, place: 'botl', loading: 'bar', empty: 'dashed', hold: 4, prog: 'hair', icon: 'kit', lead: 'word', moment: 'quiet', timing: 'quick' }),
    L('premium', 'Premium dark pill', 'A dark capsule at the bottom middle. Calm, expensive and brief.', { style: 'pill', corner: 'pill', tone: 'calm', tint: 10, place: 'botc', loading: 'dots', empty: 'words', hold: 6, prog: 'ring', icon: 'ring', lead: 'word', moment: 'ripple', timing: 'smooth' }),
    L('banner', 'Bold banner', 'Full-width strips at the top of the page in strong colour. Hard to miss.', { style: 'banner', corner: 'sharp', tone: 'vivid', tint: 16, place: 'topc', loading: 'spinner', empty: 'zero', hold: 0, prog: 'count', icon: 'circle', lead: 'word', moment: 'pop', timing: 'quick' }),
    L('friendly', 'Friendly cards', 'Raised cards with an icon tile, round corners and a gentle tick.', { style: 'card', corner: 'round', tone: 'balanced', tint: 12, place: 'botr', loading: 'ring', empty: 'picture', hold: 8, prog: 'ring', icon: 'kit', lead: 'word', moment: 'tick', timing: 'springy' }),
    L('attached', 'Right where it happened', 'Messages sit beside the thing that changed, so nobody looks away.', { style: 'soft', corner: 'soft', tone: 'muted', tint: 10, place: 'near', loading: 'shimmer', empty: 'ghost', hold: 0, prog: 'steps', icon: 'kit', lead: 'word', moment: 'quiet', timing: 'smooth' }),
  ];
  const keep = ['voice'];
  function fix(s) {
    const d = defaults;
    for (const k of ['style', 'corner', 'tone', 'place', 'loading', 'empty', 'voice', 'timing', 'prog', 'icon', 'lead', 'moment']) if (typeof s[k] !== 'string' || !SAFE.test(s[k])) s[k] = d[k];
    s.tint = Math.round(clamp(s.tint, 4, 30, 12));
    s.width = Math.round(clamp(s.width, 260, 460, 340));
    s.hold = Math.round(clamp(+s.hold, 0, 20, 6));
    if (s.voice === 'project' && !HAS) s.voice = 'plain';
  }

  STUDIO.add({
    id: 'feedback', ground: true, name: 'Feedback',
    title: () => 'messages, loading and empty states',
    defaults, today: X.today || {}, measured: !!X.measured,
    groups, keep, looks, fix, vars, still, live, scene, warn, notes, summary,
    states: STATES,
    reach: [['system', 'The shared message components', 'Change the shared alert, toast, loading and empty-state components so every screen follows them.'], ['one', 'Only the messages shown', 'Change only the messages and states in the preview and leave the shared components alone.']],
    tile: (c) => TILES[c.k] || null,
    tall: () => true,
  });
}
