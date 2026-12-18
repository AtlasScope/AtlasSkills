/* ===== Events: picking, typing, sliding, and the studio's own controls ===== */

const unfresh = (key) => { const i = UI.fresh.indexOf(key); if (i >= 0) UI.fresh.splice(i, 1); };
function choose(c, op) {
  const m = STUDIO.by[c.mid];
  commit(c.mid);
  setState(c.mid, candidate(c, op));
  unfresh(freshKey(c, op.v));
  redrawAll(); save();
  if (m.after) m.after(c);
}
function pickSwatch(c, name) {
  const m = STUDIO.by[c.mid], w = c.sw.find((x) => x[0] === name);
  if (!w) return;
  commit(c.mid);
  const s = ST[c.mid];
  if (m.swatch) m.swatch(s, w); else s[c.k] = w[0];
  if (m.fix) m.fix(s);
  unfresh(freshKey(c, w[0]));
  redrawAll(); save();
}
function pickLook(id) {
  const m = AM(), l = m.looks.find((x) => x.id === id);
  if (id !== '@base' && !l) return;
  commit(m.id);
  setState(m.id, l ? lookState(m, l) : fresh(m.id));
  unfresh(m.id + '.look:' + id);
  redrawAll(); save();
}
const tried = new Set();
function surprise() {
  const m = AM(), now = AS();
  let pool = m.looks.filter((l) => !tried.has(l.id) && !sameLook(m.id, lookState(m, l), now));
  if (!pool.length) { tried.clear(); pool = m.looks.filter((l) => !sameLook(m.id, lookState(m, l), now)); }
  const l = pool[Math.floor(Math.random() * pool.length)];
  if (!l) return;
  tried.add(l.id);
  pickLook(l.id);
  msg(`${esc(l.n)}. ${esc(l.d)}`, 'ok');
}

/* Sliders redraw only what the view needs, at most once a frame; the tiles catch up when the slider is let go. */
let frame = 0, editing = null; // editing: the control being dragged or typed in, so one gesture is one undo step
function slid() {
  if (frame) return;
  frame = requestAnimationFrame(() => { frame = 0; refreshLive(); });
}
const panel = $('panel');
panel.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'ask') { UI.ask.text = t.value; save(); return; }
  const c = CT[t.dataset.c];
  if (!c) return;
  if (editing !== c.id) { commit(c.mid); editing = c.id; }
  const s = ST[c.mid], m = STUDIO.by[c.mid];
  if (t.type === 'range') { s[c.k] = +t.value; if (m.touch) m.touch(s, c.k); const v = $('v_' + c.id); if (v) v.textContent = fmt(s[c.k], c); slid(); }
  else if (t.type === 'text') { s[c.k] = t.value; renderStage(); }
  save();
});
panel.addEventListener('change', (e) => {
  const input = e.target;
  if (input.dataset.hex) {
    const hex = input.value.trim();
    if (COLOUR.HEX.test(hex)) setValue(input.dataset.hex, hex);
    else { input.value = input.defaultValue; msg('Use six hex digits with a # in front.', 'warn'); }
    return;
  }
  const c = CT[input.dataset.c];
  if (!c) return;
  editing = null;
  if (e.target.type === 'range') renderPanel(); else { renderTop(); renderStageBar(); }
  save();
});
panel.addEventListener('focusout', (e) => { if (e.target.dataset && e.target.dataset.c === editing) editing = null; });
panel.addEventListener('toggle', (e) => { const d = e.target; if (d.dataset && d.dataset.fine) { UI.fine[d.dataset.fine === 'review' ? 'review' : NAV.mod + '.' + d.dataset.fine] = d.open; save(); } }, true);
panel.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'ask') sendAsk(''); });
panel.addEventListener('change', (e) => { if (e.target.id === 'importfile') importFile(e.target.files[0]); });

/* The line under a list describes the choice under the pointer or keyboard focus, then the picked one again. */
function describe(el, hovering) {
  const c = CT[el.dataset.c];
  const d = c && c.t === 'chips' && $('d_' + c.id);
  if (d) d.innerHTML = descHTML(c, hovering ? c.opts[+el.dataset.o] : optOf(c, ST[c.mid][c.k]), ST[c.mid]);
}
/* A hover or press choice shows what it does while its tile is pointed at or focused. */
function feel(el, on) {
  const c = CT[el.dataset.c], m = c && STUDIO.by[c.mid], t = m && m.tile && m.tile(c), b = el.querySelector('.art .pv');
  if (t && t.on && b) b.classList.toggle('sx-' + t.on, on);
}
panel.addEventListener('pointerover', (e) => { const b = e.target.closest('.tile'); if (b && e.pointerType === 'mouse') feel(b, true); });
panel.addEventListener('pointerout', (e) => { const b = e.target.closest('.tile'); if (b && !b.contains(e.relatedTarget)) feel(b, false); });
panel.addEventListener('focusin', (e) => { const b = e.target.closest('.tile'); if (b && b.matches(':focus-visible')) feel(b, true); });
panel.addEventListener('focusout', (e) => { const b = e.target.closest('.tile'); if (b) feel(b, false); });
panel.addEventListener('pointerover', (e) => { const b = e.target.closest('[data-o]'); if (b && e.pointerType === 'mouse') describe(b, true); });
panel.addEventListener('pointerout', (e) => { const b = e.target.closest('[data-o]'); if (b && e.pointerType === 'mouse' && !b.contains(e.relatedTarget)) describe(b, false); });
panel.addEventListener('focusin', (e) => { const b = e.target.closest('[data-o]'); if (b) describe(b, true); });
panel.addEventListener('focusout', (e) => { const b = e.target.closest('[data-o]'); if (b) describe(b, false); });

/* ---- saving to a file and opening one: data only, checked value by value, never run ---- */
function exportFile() {
  const snap = snapshot();
  const body = JSON.stringify({ studio: 1, project: P.name, revision: P.page?.revision, mods: snap.mods, pins: snap.pins, scope: snap.scope, at: new Date().toISOString() }, null, 1);
  downloadFile(new Blob([body], { type: 'application/json' }), (P.name + '-studio').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.json');
}
function downloadFile(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function importFile(f) {
  if (!f) return;
  if (f.size > 300e3) return msg('That file is too big to be one of these.', 'warn');
  let d;
  try { d = JSON.parse(await f.text()); } catch { return msg('That file could not be read.', 'warn'); }
  if (!d || typeof d !== 'object' || !d.mods || typeof d.mods !== 'object') return msg('That is not a file saved from the studio.', 'warn');
  if (STUDIO.has('page') && d.revision !== P.page.revision) return msg('Open these settings in the Envision page they came from.', 'warn');
  const took = STUDIO.mods.filter((m) => d.mods[m.id] && typeof d.mods[m.id] === 'object');
  if (!took.length) return msg('That file has nothing for the studios open here.', 'warn');
  LOST.length = 0;
  took.forEach((m) => { commit(m.id); setState(m.id, cleanState(m.id, d.mods[m.id], true)); });
  const away = Object.keys(d.mods).filter((id) => !STUDIO.has(id) && d.mods[id] && typeof d.mods[id] === 'object');
  away.forEach((id) => { KEPT.mods[id] = d.mods[id]; }); // studios not open here are kept for when they are
  // The file's shortlists and reach come with it. Shortlists are added to what is here, up to the limit;
  // the reach of each studio the file covers becomes the file's.
  for (const p of Array.isArray(d.pins) ? d.pins.slice(0, 60) : []) {
    if (!p || typeof p !== 'object' || !p.s || typeof p.s !== 'object') continue;
    if (!STUDIO.has(p.mod)) { if (KEPT.pins.length < 21 && !KEPT.pins.some((x) => x.id === p.id)) KEPT.pins.push(p); continue; }
    if (PINS.some((x) => x.id === String(p.id)) || PINS.filter((x) => x.mod === p.mod).length >= PIN_MAX) continue;
    PINS.push({ id: String(p.id), name: String(p.name || '').slice(0, 60), mod: p.mod, s: cleanState(p.mod, p.s), ctx: cleanCtx(p.ctx) });
  }
  if (d.scope && typeof d.scope === 'object') {
    for (const [id, v] of Object.entries(d.scope)) {
      const m = STUDIO.by[id];
      if (m && reachOf(m).some((r) => r[0] === v)) SCOPE[id] = v; else if (!m && typeof v === 'string') (KEPT.scope = KEPT.scope || {})[id] = v;
    }
    took.forEach((m) => { if (!(m.id in d.scope)) delete SCOPE[m.id]; });
  }
  redrawAll(); save();
  const awayNames = away.map((id) => (AVAILABLE.find((x) => x[0] === id) || [id, id])[1]);
  msg(`Opened ${esc(list(took.map((m) => m.name)))} from the file. Undo brings back what you had.`
    + (awayNames.length ? ` The file also has ${esc(list(awayNames))}, which ${awayNames.length > 1 ? 'are' : 'is'} not open here; kept for when ${awayNames.length > 1 ? 'they are' : 'it is'}.` : '')
    + (LOST.length ? ` ${LOST.length} saved choice${LOST.length > 1 ? 's are' : ' is'} not offered here (${esc(lostWords())}); kept in case ${LOST.length > 1 ? 'they come' : 'it comes'} back.` : ''), 'ok', !!(awayNames.length || LOST.length));
}
function resetAll() {
  STUDIO.mods.filter((m) => changedKeys(m.id).length).forEach((m) => { commit(m.id); setState(m.id, fresh(m.id)); });
  redrawAll(); save();
  msg('Everything is back where it started. Undo brings your choices back.', 'ok');
}

const ACTIONS = {
  replay: () => { const m = AM(); if (m.replay) m.replay(); },
  ask: () => sendAsk(''),
  askwide: () => { UI.ask.target = null; renderPanel(); save(); },
  copy: () => copyText(specText()).then((ok) => msg(ok ? 'Copied the proposal.' : 'Could not copy.', ok ? 'ok' : 'warn')),
  send: () => sendSpec(),
  back: () => go(null, NAV.cat[NAV.mod]),
  surprise,
  download: () => AM().download?.(),
  export: exportFile,
  import: () => $('importfile').click(),
  resetall: resetAll,
  sendnow: () => sendNow(),
  queue: () => keepQueued(),
  awaycancel: () => { if (AWAY && AWAY.wish) UI.ask.text = AWAY.wish; AWAY = null; renderPanel(); }, // what was typed comes back to the box
  next: () => { const n = nextStep(); go(n.mod, n.cat); },
  prev: () => { const p = prevStep(); if (p) go(p.mod, p.cat); },
  pin: () => pinNow(),
  studios: () => studiosOpen(),
};
/** A module's own control setting one value directly: data-mset="module|key" with data-val. The key must already
   exist in that module's state and the value must have the same type; anything else is ignored. */
function setValue(target, v) {
  const [mid, k] = target.split('|'), m = STUDIO.by[mid];
  if (!m || !(k in DEFS[mid])) return;
  if (typeof DEFS[mid][k] === 'number') { v = +v; if (!isFinite(v)) return; }
  commit(mid);
  ST[mid][k] = v;
  if (m.touch) m.touch(ST[mid], k);
  if (m.fix) m.fix(ST[mid]);
  redrawAll(); save();
}
document.addEventListener('click', (e) => {
  const t = e.target, at = (sel) => t.closest(sel);
  if (!at('#vmenu') || at('#statesbtn')) $('vmenu').open = false;
  if (SW_OPEN && (!at('.tabs') || at('.swp [data-mod]'))) { SW_OPEN = false; renderTop(); }
  if (STUDIO.has('button') && S.menuOpen && !onMenuStep() && at('#stage') && !at('#menu,#tog,#tog2,.expand,.lg2')) setMenu(false);
  let el;
  if ((el = at('[data-act]'))) return ACTIONS[el.dataset.act] && ACTIONS[el.dataset.act]();
  if ((el = at('[data-mset]'))) return setValue(el.dataset.mset, el.dataset.val);
  if ((el = at('[data-mopen]'))) { UI.open = UI.open === el.dataset.mopen ? '' : el.dataset.mopen; renderPanel(); return save(); }
  if (at('[data-set="rm"]')) return setRm(false);
  if ((el = at('[data-sw]'))) return pickSwatch(CT[el.dataset.c], el.dataset.sw);
  if ((el = at('[data-o]'))) { const c = CT[el.dataset.c]; return choose(c, c.opts[+el.dataset.o]); }
  if ((el = at('[data-look]'))) return pickLook(el.dataset.look);
  if ((el = at('[data-expand]'))) { UI.expanded[el.dataset.expand] = true; renderPanel(); return save(); }
  if ((el = at('[data-more]'))) {
    UI.ask.target = el.dataset.more;
    renderPanel(); save();
    const box = $('ask');
    if (box) { box.focus({ preventScroll: true }); $('askbox').scrollIntoView({ block: 'center', behavior: RM_OS ? 'auto' : 'smooth' }); }
    return;
  }
  if ((el = at('[data-bgq]'))) return setBg(el.dataset.bgq);
  if ((el = at('[data-moreask]'))) { const k = el.dataset.moreask; UI.ask.target = k === '@looks' ? null : k; return sendAsk('more', k); }
  if ((el = at('[data-quick]'))) return sendAsk(el.dataset.quick);
  if ((el = at('[data-goctl]'))) return goControl(el.dataset.goctl);
  if ((el = at('[data-scope]'))) { const [mid, v] = el.dataset.scope.split('|'); if (STUDIO.has(mid)) SCOPE[mid] = v; renderPanel(); return save(); }
  if ((el = at('[data-pinctx]'))) return usePinCtx(el.dataset.pinctx);
  if ((el = at('[data-mod]'))) {
    go(el.dataset.mod, NAV.cat[el.dataset.mod]);
    return $('tabs').querySelector('.swt').focus();
  }
  if ((el = at('[data-mode]'))) {
    if (at('#msg')) $('msg').classList.remove('show');
    setMode(el.dataset.mode);
    return $('modes').querySelector('[aria-checked=true]')?.focus();
  }
  if ((el = at('[data-dev]'))) return setDevice(el.dataset.dev);
  if ((el = at('[data-use]'))) return usePinned(el.dataset.use);
  if ((el = at('[data-unpin]'))) return unpin(el.dataset.unpin);
});
/* Tiles and looks are drawn with real buttons inside, so they are not <button>s themselves: give them the keyboard. */
document.addEventListener('keydown', (e) => {
  const t = e.target;
  if ($('vmenu').open && e.key === 'Escape') { $('vmenu').open = false; $('vmenu').querySelector('summary').focus(); return; }
  if (SW_OPEN && e.key === 'Escape') { e.preventDefault(); return studiosOpen(false); }
  // Arrows walk the cards of a group; with nothing focused they walk the steps.
  if (/^Arrow(Left|Right|Up|Down)$/.test(e.key) && !e.altKey && !e.ctrlKey && !e.metaKey) {
    if (t.matches && t.matches('.tile, .look')) {
      const all = [...t.parentElement.querySelectorAll(':scope > .tile, :scope > .look')], fwd = e.key === 'ArrowRight' || e.key === 'ArrowDown';
      const n = all[all.indexOf(t) + (fwd ? 1 : -1)];
      if (n) { e.preventDefault(); n.focus(); }
      return;
    }
    if ((t === document.body || !t.matches) && !NAV.review && modeNow() === 'alone' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); ACTIONS[e.key === 'ArrowRight' ? 'next' : 'prev'](); return; }
  }
  if ((e.key === 'Enter' || e.key === ' ') && t.matches && t.matches('[role=button][tabindex]')) { e.preventDefault(); t.click(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !(t.matches && t.matches('input[type=text],textarea'))) { e.preventDefault(); (e.shiftKey ? redo : undo)(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
});
$('undo').onclick = undo;
$('redo').onclick = redo;
$('review').onclick = () => (NAV.review ? go(null, NAV.cat[NAV.mod]) : go(null, 'review'));
$('pin').onclick = pinNow;
{
  const t = $('tthumb'); let tm = 0, held = false;
  t.addEventListener('pointerdown', (e) => { e.preventDefault(); t.setPointerCapture(e.pointerId); held = false; tm = setTimeout(() => { held = true; holdOn(); }, 220); });
  const up = () => { clearTimeout(tm); if (held) holdOff(); else setMode('compare'); held = false; };
  t.addEventListener('pointerup', up);
  t.addEventListener('pointercancel', () => { clearTimeout(tm); if (held) holdOff(); held = false; });
  t.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setMode('compare'); } });
}
{
  const h = $('hold');
  h.addEventListener('pointerdown', (e) => { e.preventDefault(); h.setPointerCapture(e.pointerId); holdOn(); });
  ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach((n) => h.addEventListener(n, holdOff));
  h.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); holdOn(); } });
  h.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') holdOff(); });
}
$('steps').onchange = (e) => {
  if (e.target.value !== '@ask') return go(null, e.target.value);
  e.target.value = NAV.cat[NAV.mod];
  $('ask').focus();
};
$('fold').onclick = () => foldChoices(!$('work').classList.contains('folded'));
$('tabs').addEventListener('change', (e) => { if (e.target.id === 'addmod' && e.target.value) { sendModule(e.target.value); studiosOpen(false); } });
$('msgx').onclick = () => $('msg').classList.remove('show');
$('theme').onclick = () => setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
$('stage').addEventListener('pointerdown', () => { if (!UI.tried) { UI.tried = true; $('tryhint').hidden = true; } });
$('zoom').onclick = () => { UI.zoom = UI.zoom === false; layoutDevice(); };
const segKeys = (id, keys, cur, set) => $(id).addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault();
  const ks = keys(), k = ks[(ks.indexOf(cur()) + (e.key === 'ArrowRight' ? 1 : ks.length - 1)) % ks.length];
  set(k);
});
segKeys('devices', () => Object.keys(DEV), () => V.device, setDevice);
segKeys('modes', () => MODES.map((x) => x[0]).filter((k) => k !== 'states' || AM().states), modeNow, setMode);
$('bgsel').innerHTML = BGS.map((b) => `<option value="${esc(b[0])}">${esc(b[1])}</option>`).join('');
$('bgsel').onchange = (e) => setBg(e.target.value);
$('rmtog').onclick = () => setRm(!V.rm);

addEventListener('resize', () => {
  const v = VIEWER();
  if (v === VIEW) return;

  const followed = V.device === VIEW; // still showing the device the person is on: follow them
  VIEW = v;
  if (followed) V.device = v;
  renderStageBar();
  renderStage();
});
new ResizeObserver(() => layoutDevice()).observe($('stage'));
for (const el of [panel, $('board')]) new ResizeObserver(() => fitArt(el)).observe(el);
