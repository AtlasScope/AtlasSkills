/* ===== Data module: how numbers and records read. A table, a row of stat tiles and a small chart, drawn from the kit =====
   Everything is inline SVG and the foundations' colours. The project's rows (K.w.rows) are the record names; PROJECT.data
   may add columns, numbers, a unit and a series. Without them the numbers are stand-ins, the same every time. */
{
  const X = Object.assign({ measured: false, today: {}, drop: [], columns: [], rows: [], unit: '', series: [], labels: [], seriesNames: [], stats: [], chartTitle: '' }, P.data || {});

  /* ---- the data: the project's where given, else plain stand-ins (never random) ---- */
  const NAMES = ['Weekly summary', 'Billing export', 'Team access', 'Usage report', 'Audit log', 'Invoices'];
  const VAL = [12430, 8215, 5160, 18870, 3402, 940], CHG = [4.2, -1.8, 0.6, 12.4, -6.1, 2.2], STAT = ['Active', 'Pending', 'Active', 'Failed', 'Active', 'Pending'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const UNIT = String(X.unit || '$');
  const numOr = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const nums = (a) => (Array.isArray(a) ? a.filter((v) => typeof v === 'number' && isFinite(v)) : []);
  function dataset(K) {
    const given = Array.isArray(X.rows) ? X.rows : [];
    const n = Math.min(6, Math.max(K.w.rows.length, given.length, 4));
    const rows = [];
    for (let i = 0; i < n; i++) {
      const g = Array.isArray(given[i]) ? given[i] : [];
      rows.push({ name: String(g[0] || (K.w.rows[i] && K.w.rows[i][0]) || NAMES[i]), status: String(g[1] || STAT[i]), v: numOr(g[2], VAL[i]), ch: numOr(g[3], CHG[i]) });
    }
    const cols = ['Name', 'Status', 'Amount', 'Change'].map((d, i) => String((X.columns && X.columns[i]) || d));
    let a = nums(X.series), b = [];
    if (Array.isArray(X.series) && Array.isArray(X.series[0])) { a = nums(X.series[0]); b = nums(X.series[1]); }
    if (a.length < 4) a = [34, 41, 38, 52, 47, 61, 58, 72, 66, 79, 74, 88].map((v) => v * 150);
    a = a.slice(0, 14);
    if (b.length !== a.length) b = a.map((v, i) => Math.round(v * (0.62 + 0.18 * Math.sin(i * 1.7))));
    const labels = a.map((_, i) => String((X.labels && X.labels[i]) || MONTHS[i % 12]));
    const sn = [String(X.seriesNames[0] || 'This period'), String(X.seriesNames[1] || 'Last period')];
    const tot = rows.reduce((t, r) => t + r.v, 0), top = rows.reduce((m, r) => (r.v > m.v ? r : m), rows[0]);
    const avgCh = Math.round(rows.reduce((t, r) => t + r.ch, 0) / n * 10) / 10;
    let stats = (Array.isArray(X.stats) ? X.stats : []).filter((x) => Array.isArray(x) && x.length >= 2).slice(0, 3).map((x) => ({ l: String(x[0]), v: numOr(x[1], 0), ch: numOr(x[2], 0), goal: numOr(x[3], 0) }));
    if (!stats.length) stats = [{ l: 'Total ' + cols[2].toLowerCase(), v: tot, ch: avgCh, goal: Math.round(tot * 1.3) }, { l: 'Average', v: Math.round(tot / n), ch: rows[1].ch, goal: Math.round(tot / n * 2.1) }, { l: 'Largest', v: top.v, ch: top.ch, goal: Math.round(top.v * 1.15) }];
    stats.forEach((x) => { if (!x.goal) x.goal = Math.round(x.v * 1.4); });
    return { rows, cols, a, b, labels, sn, stats, title: String(X.chartTitle || cols[2] + ' over time'), n: a.length };
  }

  /* ---- numbers ---- */
  const grp = (v) => Math.round(v).toLocaleString('en-US');
  const short = (v) => { const a = Math.abs(v); return a >= 1e6 ? +(v / 1e6).toFixed(1) + 'M' : a >= 1e3 ? +(v / 1e3).toFixed(1) + 'k' : String(+v.toFixed(a < 100 ? 1 : 0)); };
  const withUnit = (t) => (/^[$€£¥₹]$/.test(UNIT) ? UNIT + t : t + ' ' + UNIT);
  function fmtV(v, s) {
    switch (s.fmt) {
      case 'short': return short(v);
      case 'unit': return withUnit(grp(v));
      case 'unitshort': return withUnit(short(v));
      case 'cents': return withUnit(v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
      case 'spaced': return grp(v).replace(/,/g, ' ');
      default: return grp(v);
    }
  }
  const pctTxt = (v) => Math.abs(v).toFixed(1) + '%';
  const toneOf = (t) => (/fail|error|overdue|late|declin|reject|cancel/i.test(t) ? 'bad' : /pend|wait|review|draft|hold|trial|queued/i.test(t) ? 'warn' : 'ok');
  const mix = (a, p, b) => `color-mix(in srgb,${a} ${p}%,${b})`;
  const palette = (K) => { const c = K.c; return [c.accent, mix(c.ok, 78, c.accent), mix(c.warn, 82, c.accent), mix(c.bad, 80, c.accent), mix(c.text2, 70, c.accent)]; };
  const cl = (v) => String(v).replace(/[^\w-]/g, '');
  const KEYS = ['tbl', 'head', 'fmt', 'fig', 'align', 'delta', 'tiles', 'chart', 'ccol', 'legend', 'status', 'axes'];
  const cls = (s) => KEYS.map((k) => `dt-${k}-${cl(s[k])}`).join(' ');
  const rowH = (s, K) => (s.rowh === 'kit' ? Math.min(72, Math.max(28, Math.round(2 * K.sp.row + 22))) : s.rowh);
  const SERIES_KIND = (k) => !['hbars', 'ring'].includes(k);
  const LINEISH = (k) => ['line', 'area', 'steps', 'lollipop'].includes(k);

  let SORT = { col: -1, dir: 1 }, SEL = '';

  function vars(s) {
    const K = kit();
    return { '--dt-rowh': rowH(s, K) + 'px', '--dt-lw': s.lw + 'px', '--dt-cr': Math.min(s.cr, 99) + 'px' };
  }

  /* ---- pieces of the table ---- */
  function delta(v, s) {
    const cl2 = v >= 0 ? 'up' : 'dn', a = pctTxt(v), sg = v >= 0 ? '+' : '−';
    switch (s.delta) {
      case 'arrow': return `<span class="dt-d ${cl2}"><i class="dt-ar"></i>${a}</span>`;
      case 'chip': return `<span class="dt-d dt-dchip ${cl2}">${sg}${a}</span>`;
      case 'sign': return `<span class="dt-d dt-dsign">${sg}${a}</span>`;
      case 'tint': return `<span class="dt-d dt-dtint ${cl2}">${a}</span>`;
      case 'dot': return `<span class="dt-d dt-ddot ${cl2}"><i></i>${a}</span>`;
      default: return `<span class="dt-d ${cl2}">${sg}${a}</span>`;
    }
  }
  function badge(txt, s, K) {
    const t = toneOf(txt), e = esc(txt);
    const gl = { ok: ['check', '✓'], warn: ['info', '!'], bad: ['alert', '×'] }[t];
    switch (s.status) {
      case 'text': return `<span class="dt-s dt-t-${t}">${e}</span>`;
      case 'pill': return `<span class="dt-s dt-spill dt-t-${t}">${e}</span>`;
      case 'outline': return `<span class="dt-s dt-spill dt-sout dt-t-${t}">${e}</span>`;
      case 'icon': return `<span class="dt-s dt-sic dt-t-${t}"><span class="dt-gi">${K.icon(gl[0], 14) || gl[1]}</span>${e}</span>`;
      case 'dotonly': return `<span class="dt-s dt-sdot dt-t-${t}" title="${e}"><i></i></span>`;
      case 'plain': return `<span class="dt-s">${e}</span>`;
      default: return `<span class="dt-s dt-sdot dt-t-${t}"><i></i>${e}</span>`;
    }
  }
  function sortRows(rows) {
    if (SORT.col < 0) return rows;
    const key = [(r) => r.name.toLowerCase(), (r) => r.status.toLowerCase(), (r) => r.v, (r) => r.ch][SORT.col];
    return rows.slice().sort((p, q) => (key(p) > key(q) ? 1 : key(p) < key(q) ? -1 : 0) * SORT.dir);
  }
  function skel(w) { return `<i class="dt-sk" style="width:${w}%"></i>`; }

  /** o: { rows, cols: [0..3], state, live, hover, sel } */
  function table(s, K, D, o) {
    const cols = o.cols || [0, 1, 2, 3], st = o.state;
    const grid = `minmax(0,1.6fr)${' minmax(0,1fr)'.repeat(cols.length - 1)}`;
    const numCol = (c) => c >= 2;
    const head = cols.map((c) => {
      const on = o.live ? SORT.col === c : c === 2 && !o.live;
      const arrow = `<i class="dt-sort${on ? ' dt-on' : ''}${on && o.live && SORT.dir < 0 ? ' dt-desc' : ''}"></i>`;
      const inner = o.live ? `<button type="button" class="dt-hc" data-sort="${c}">${esc(D.cols[c])}${arrow}</button>` : `<span class="dt-hc">${esc(D.cols[c])}${arrow}</span>`;
      return `<span class="dt-c dt-c${c}${numCol(c) ? ' dt-n' : ''}">${inner}</span>`;
    }).join('');
    const nr = o.rows || D.rows.length;
    let body = '';
    if (st === 'empty') {
      body = `<div class="dt-none"><span class="dt-ni">${K.icon('folder', 26) || ''}</span><b>Nothing to show yet</b><span class="k-mut">Records appear here as soon as there are some.</span><span class="k-btn2">${esc(K.w.action)}</span></div>`;
    } else if (st === 'loading') {
      body = Array.from({ length: nr }, (_, i) => `<div class="dt-tr dt-ld" style="--dt-d:${i * 90}ms">${cols.map((c) => `<span class="dt-c dt-c${c}${numCol(c) ? ' dt-n' : ''}">${skel(c === 0 ? 70 - (i % 3) * 12 : c === 1 ? 52 : 44)}</span>`).join('')}</div>`).join('');
    } else {
      body = sortRows(D.rows).slice(0, nr).map((r, i) => {
        const sel = o.sel === i || (o.live && SEL === r.name), hov = o.hover === i;
        const cell = (c) => {
          const inner = c === 0 ? `<i class="dt-ck">${K.icon('check', 14) || '✓'}</i><span class="dt-nm">${esc(r.name)}</span>` : c === 1 ? badge(r.status, s, K) : c === 2 ? `<span class="dt-nu">${esc(fmtV(r.v, s))}</span>` : `<span class="dt-nu">${delta(r.ch, s)}</span>`;
          return `<span class="dt-c dt-c${c}${numCol(c) ? ' dt-n' : ''}" data-l="${esc(D.cols[c])}">${inner}</span>`;
        };
        return `<div class="dt-tr${sel ? ' dt-sel' : ''}${hov ? ' dt-hover' : ''}"${o.live ? ` tabindex="0" data-r="${esc(r.name)}"` : ''}>${cols.map(cell).join('')}</div>`;
      }).join('');
    }
    return `<div class="dt-table dt-al-${cl(s.align)}" style="--dt-cols:${grid}" role="table"><div class="dt-tr dt-th">${head}</div>${body}</div>`;
  }

  /* ---- stat tiles ---- */
  function sparkPath(vals, w, h) {
    const mn = Math.min(...vals), mx = Math.max(...vals), r = mx - mn || 1;
    return vals.map((v, i) => `${i ? 'L' : 'M'}${+(w * i / (vals.length - 1)).toFixed(1)} ${+(h - 2 - (h - 4) * (v - mn) / r).toFixed(1)}`).join('');
  }
  function stats(s, K, D, o) {
    const n = o.n || 3, t = s.tiles, c = K.c;
    return `<div class="dt-stats" style="--dt-n:${n}">` + D.stats.slice(0, n).map((x, i) => {
      if (o.state === 'loading') return `<div class="dt-stat"><span class="dt-sl">${skel(40)}</span><b class="dt-sv">${skel(62)}</b><span class="dt-sd">${skel(30)}</span></div>`;
      const empty = o.state === 'empty';
      const pct = Math.max(4, Math.min(100, Math.round(x.v / x.goal * 100)));
      let extra = '';
      if (t === 'trend') {
        let ser = [D.a, D.b, D.a][i % 3]; if ((x.ch < 0) !== (ser[ser.length - 1] < ser[0])) ser = ser.slice().reverse();
        extra = `<svg class="dt-spark" viewBox="0 0 100 28" preserveAspectRatio="none"><path d="${sparkPath(empty ? [1, 1, 1, 1] : ser, 100, 28)}" style="color:${x.ch < 0 ? c.bad : c.accent}"/></svg>`;
      } else if (t === 'bar') extra = `<span class="dt-sbar"><i style="width:${empty ? 0 : pct}%"></i></span><span class="dt-sg">${empty ? 'No goal set' : pct + '% of goal'}</span>`;
      else if (t === 'ring') {
        const C = 2 * Math.PI * 17;
        extra = `<svg class="dt-ring" viewBox="0 0 44 44"><circle cx="22" cy="22" r="17" class="dt-rt"/><circle cx="22" cy="22" r="17" class="dt-ra" stroke-dasharray="${(C * (empty ? 0 : pct) / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 22 22)"/></svg>`;
      }
      return `<div class="dt-stat"><span class="dt-sl">${esc(x.l)}</span><b class="dt-sv dt-nu">${empty ? '–' : esc(fmtV(x.v, s))}</b>${empty ? '<span class="dt-sd k-dim">No data yet</span>' : `<span class="dt-sd">${delta(x.ch, s)}<span class="dt-vs"> vs last period</span></span>`}${extra}</div>`;
    }).join('') + '</div>';
  }

  /* ---- chart ---- */
  const niceMax = (v) => { const p = 10 ** Math.floor(Math.log10(Math.max(v, 1))); return [1, 2, 4, 8, 10].find((m) => m * p >= v) * p; };
  function paint(s, K, vals, chg) {
    const c = K.c, pal = palette(K), mx = Math.max(...vals), top = vals.indexOf(mx), cat = !!chg;
    const grey = mix(c.text, 32, c.page), tint = (p) => mix(c.accent, p, c.page);
    const f = {
      accent: { a: () => c.accent, b: tint(50) },
      grey: { a: (i) => (cat && i !== top ? grey : c.accent), b: grey },
      palette: { a: (i) => (cat ? pal[i % 5] : c.accent), b: cat ? c.text3 : pal[2] },
      change: { a: (i) => ((cat ? chg[i] : i ? vals[i] - vals[i - 1] : vals[1] - vals[0]) >= 0 ? c.ok : c.bad), b: grey },
      mono: { a: (i) => tint(30 + 70 * vals[i] / mx), b: mix(c.text, 30, c.page) },
      ink: { a: () => c.text, b: c.text3 },
    };
    return f[s.ccol] || f.accent;
  }
  const crOf = (s, size) => Math.min(s.cr, size / 2);

  /** o: { big, kind, state } -> { svg, key } */
  function chart(s, K, D, o) {
    if (o.few) D = Object.assign({}, D, { a: D.a.slice(0, o.few), b: D.b.slice(0, o.few), labels: D.labels.slice(0, o.few), n: o.few });
    const big = !!o.big, W = big ? 560 : 300, H = big ? 196 : 132, kind = o.kind || s.chart, c = K.c;
    const head = `<svg class="dt-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(D.title)}">`;
    if (o.state === 'empty') return head + `<line class="dt-gl dt-gb" x1="8" x2="${W - 8}" y1="${H - 24}" y2="${H - 24}"/><text class="dt-ax dt-msg" x="${W / 2}" y="${H / 2 - 6}" text-anchor="middle">No data yet</text></svg>`;
    if (o.state === 'loading') return head + D.a.map((v, i) => { const w = (W - 16) / D.n, h = 20 + (H - 60) * ((v % 5 + 2) / 7); return `<rect class="dt-skr" x="${(8 + w * i + 3).toFixed(1)}" y="${(H - 24 - h).toFixed(1)}" width="${(w - 6).toFixed(1)}" height="${h.toFixed(1)}" rx="3" style="--dt-d:${i * 70}ms"/>`; }).join('') + '</svg>';
    const A = D.a, B = D.b, n = D.n, cat = !SERIES_KIND(kind), ax = s.axes;
    const ylab = !cat && (ax === 'labelled' || ax === 'ticks'), xlab = !cat && (ax === 'labelled' || ax === 'ticks' || ax === 'base');
    const direct = !cat && (s.legend === 'direct' || s.legend === 'both'), shape = s.legend === 'shape' || s.legend === 'both';
    const pl = ylab ? (big ? 42 : 34) : 8, pr = direct ? (big ? 78 : 62) : 8, pt = 10, pb = xlab ? 22 : 8;
    const pw = W - pl - pr, ph = H - pt - pb, mx = niceMax(Math.max(...A, ...B));
    const y = (v) => +(pt + ph * (1 - v / mx)).toFixed(1), g = pw / n, xc = (i) => +(pl + g * (i + 0.5)).toFixed(1), xe = (i) => +(pl + 6 + (pw - 12) * i / (n - 1)).toFixed(1);
    const centred = ['bars', 'dots', 'lollipop'].includes(kind), xp = centred ? xc : xe, lw = s.lw;
    const tx = (i) => `${D.labels[i]}: ${fmtV(A[i], s)}, ${D.sn[1].toLowerCase()} ${fmtV(B[i], s)}`;
    let out = head;
    if (!cat) {
      for (let k = 0; k <= 4; k++) {
        const v = mx * k / 4, yy = y(v);
        if (ax === 'faint' || ax === 'labelled' || (ax === 'base' && k === 0)) out += `<line class="dt-gl${k === 0 ? ' dt-gb' : ''}" x1="${pl}" x2="${W - pr}" y1="${yy}" y2="${yy}"/>`;
        if (ylab) out += `<text class="dt-ax dt-nu" x="${pl - 6}" y="${yy + 3.5}" text-anchor="end">${short(v)}</text>`;
      }
      if (xlab) for (let i = 0; i < n; i += n > 8 && !big ? 2 : 1) out += `<text class="dt-ax" x="${xp(i)}" y="${H - 6}" text-anchor="middle">${esc(D.labels[i])}</text>` + (ax === 'ticks' ? `<line class="dt-gl" x1="${xp(i)}" x2="${xp(i)}" y1="${H - pb}" y2="${H - pb + 4}"/>` : '');
    }
    const base = y(0);
    if (kind === 'hbars') {
      const rows = D.rows.slice().sort((p, q) => q.v - p.v).slice(0, 5), lb = big ? 116 : 88, rs = (H - 12) / rows.length, bh = Math.min(20, rs * 0.58), mxv = Math.max(...rows.map((r) => r.v));
      const pt2 = paint(s, K, rows.map((r) => r.v), rows.map((r) => r.ch));
      rows.forEach((r, i) => {
        const yy = 6 + rs * i + (rs - bh) / 2, w = Math.max(3, (W - lb - (big ? 66 : 50)) * r.v / mxv);
        out += `<text class="dt-ax dt-lb" x="${lb - 8}" y="${(yy + bh / 2 + 3.5).toFixed(1)}" text-anchor="end">${esc(r.name.length > (big ? 17 : 12) ? r.name.slice(0, big ? 16 : 11) + '…' : r.name)}</text>`
          + `<rect class="dt-m" x="${lb}" y="${yy.toFixed(1)}" width="${w.toFixed(1)}" height="${bh.toFixed(1)}" rx="${crOf(s, bh)}" style="color:${pt2.a(i)};fill:currentColor" data-t="${esc(r.name + ': ' + fmtV(r.v, s))}"/>`
          + `<text class="dt-ax dt-nu dt-vl" x="${(lb + w + 6).toFixed(1)}" y="${(yy + bh / 2 + 3.5).toFixed(1)}">${esc(fmtV(r.v, s))}</text>`;
      });
      return out + '</svg>';
    }
    if (kind === 'ring') {
      const rows = D.rows.slice().sort((p, q) => q.v - p.v).slice(0, 5), tot = rows.reduce((t, r) => t + r.v, 0), th = 8 + lw * 3, R = (H - 20) / 2 - th / 2, cx = 10 + R + th / 2, cy = H / 2, C = 2 * Math.PI * R;
      const pt2 = paint(s, K, rows.map((r) => r.v), rows.map((r) => r.ch)), round = s.cr >= 4, gap = round ? th * 0.45 : 2.5;
      let off = 0;
      rows.forEach((r, i) => {
        const len = r.v / tot * C, seg = Math.max(1, len - gap - (round ? th * 0.0 : 0));
        out += `<circle class="dt-m dt-seg" cx="${cx}" cy="${cy}" r="${R.toFixed(1)}" stroke-width="${th}" stroke-linecap="${round ? 'round' : 'butt'}" stroke-dasharray="${seg.toFixed(1)} ${(C - seg).toFixed(1)}" stroke-dashoffset="${(-(off + (round ? gap / 2 : gap / 2))).toFixed(1)}" transform="rotate(-90 ${cx} ${cy})" style="color:${pt2.a(i)}" data-t="${esc(r.name + ': ' + fmtV(r.v, s) + ' (' + Math.round(r.v / tot * 100) + '%)')}"/>`;
        off += len;
        if (s.legend !== 'none') out += `<rect x="${(cx + R + th + 18).toFixed(1)}" y="${(cy - rows.length * 9 + i * 18 - 4).toFixed(1)}" width="9" height="9" rx="${Math.min(s.cr, 4.5)}" style="color:${pt2.a(i)};fill:currentColor"/><text class="dt-ax dt-lb" x="${(cx + R + th + 33).toFixed(1)}" y="${(cy - rows.length * 9 + i * 18 + 4.5).toFixed(1)}">${esc(r.name.length > 18 ? r.name.slice(0, 17) + '…' : r.name)}</text>`;
      });
      return out + `<text class="dt-ax dt-big dt-nu" x="${cx}" y="${cy + 2}" text-anchor="middle">${esc(short(tot))}</text><text class="dt-ax" x="${cx}" y="${cy + 15}" text-anchor="middle">Total</text></svg>`;
    }
    const pa = paint(s, K, A, null), cb = pa.b;
    const dashB = shape ? ' stroke-dasharray="5 4"' : '';
    const pts = (V, f) => V.map((v, i) => `${i ? 'L' : 'M'}${xp(i)} ${y(v)}`).join('') + (f || '');
    const step = (V) => V.map((v, i) => (i ? `H${xp(i)}V${y(v)}` : `M${xp(0)} ${y(v)}`)).join('');
    const hit = (i, col) => `<circle class="dt-hit" cx="${xp(i)}" cy="${y(A[i])}" r="${big ? 9 : 7}" style="color:${col}" data-t="${esc(tx(i))}"/>`;
    if (kind === 'bars') {
      const bw = Math.max(3, g * 0.36);
      A.forEach((v, i) => {
        const hA = base - y(v), hB = base - y(B[i]);
        out += `<rect class="dt-m" x="${(xc(i) - bw - 0.5).toFixed(1)}" y="${y(v)}" width="${bw.toFixed(1)}" height="${hA.toFixed(1)}" rx="${crOf(s, bw)}" style="color:${pa.a(i)};fill:currentColor" data-t="${esc(tx(i))}"/>`
          + `<rect class="dt-m dt-b" x="${(xc(i) + 0.5 + (shape ? 0.75 : 0)).toFixed(1)}" y="${y(B[i]) + (shape ? 0.75 : 0)}" width="${(bw - (shape ? 1.5 : 0)).toFixed(1)}" height="${Math.max(0, hB - (shape ? 1.5 : 0)).toFixed(1)}" rx="${crOf(s, bw)}" style="color:${cb};${shape ? 'fill:none;stroke:currentColor;stroke-width:1.5' : 'fill:currentColor'}" data-t="${esc(tx(i))}"/>`;
      });
    } else if (kind === 'dots') {
      A.forEach((v, i) => {
        out += `<circle class="dt-m" cx="${xc(i)}" cy="${y(B[i])}" r="${2.4 + lw * 0.5}" style="color:${cb};${shape ? 'fill:none;stroke:currentColor;stroke-width:1.5' : 'fill:currentColor'}" data-t="${esc(tx(i))}"/>`
          + `<circle class="dt-m" cx="${xc(i)}" cy="${y(v)}" r="${3 + lw * 0.9}" style="color:${pa.a(i)};fill:currentColor" data-t="${esc(tx(i))}"/>`;
      });
    } else if (kind === 'lollipop') {
      A.forEach((v, i) => {
        out += `<line class="dt-stem" x1="${xc(i)}" x2="${xc(i)}" y1="${base}" y2="${y(v)}" style="color:${pa.a(i)};stroke-width:${lw}"/>`
          + `<circle class="dt-m" cx="${xc(i)}" cy="${y(v)}" r="${3.5 + lw}" style="color:${pa.a(i)};fill:currentColor" data-t="${esc(tx(i))}"/>`
          + `<rect class="dt-m dt-b" x="${xc(i) - 5}" y="${y(B[i]) - 1.5}" width="10" height="3" rx="${Math.min(s.cr, 1.5)}" style="color:${cb};${shape ? 'fill:none;stroke:currentColor;stroke-width:1' : 'fill:currentColor'}" data-t="${esc(tx(i))}"/>`;
      });
    } else {
      const area = kind === 'area', f = (V) => pts(V, `L${xp(n - 1)} ${base}L${xp(0)} ${base}Z`);
      if (area && !shape) out += `<path class="dt-ar2" d="${f(B)}" style="color:${cb}" opacity=".16"/>`;
      out += `<path class="dt-ln" d="${kind === 'steps' ? step(B) : pts(B)}" style="color:${cb};stroke-width:${Math.max(1, lw * 0.75)}"${dashB}/>`;
      if (area) out += `<path class="dt-ar2" d="${f(A)}" style="color:${pa.a(n - 1)}" opacity=".2"/>`;
      if (s.ccol === 'change') {
        for (let i = 1; i < n; i++) out += `<path class="dt-ln" d="M${xp(i - 1)} ${y(A[i - 1])}${kind === 'steps' ? `H${xp(i)}V${y(A[i])}` : `L${xp(i)} ${y(A[i])}`}" style="color:${pa.a(i)};stroke-width:${lw}"/>`;
      } else out += `<path class="dt-ln" d="${kind === 'steps' ? step(A) : pts(A)}" style="color:${pa.a(0)};stroke-width:${lw}"/>`;
      if (kind === 'steps') out += A.map((v, i) => `<rect class="dt-sq" x="${xp(i) - 2.5}" y="${y(v) - 2.5}" width="5" height="5" style="color:${pa.a(i)}"/>`).join('');
      out += `<circle class="dt-dot" cx="${xp(n - 1)}" cy="${y(A[n - 1])}" r="${lw + 2}" style="color:${pa.a(n - 1)}"/>` + A.map((_, i) => hit(i, pa.a(i))).join('');
    }
    if (direct) {
      const ya = y(A[n - 1]), yb = y(B[n - 1]), lx = W - pr + 8, dy = Math.abs(ya - yb) < 13 ? (ya <= yb ? -13 : 13) : 0;
      out += `<text class="dt-ax dt-dl" x="${lx}" y="${ya + 3.5}" style="color:${pa.a(n - 1)}">${esc(D.sn[0])}</text><text class="dt-ax dt-dl" x="${lx}" y="${yb + 3.5 - dy}" style="color:${cb}">${esc(D.sn[1])}</text>`;
    }
    return out + '</svg>';
  }
  function key(s, K, D, kind) {
    if (!['key', 'shape', 'both'].includes(s.legend) || !SERIES_KIND(kind)) return '';
    const sw = (col, label, outline) => `<span class="dt-key"><i class="dt-sw${LINEISH(kind) ? ' dt-swl' : ''}${outline ? ' dt-swo' : ''}" style="color:${col}"></i>${esc(label)}</span>`;
    const pa = paint(s, K, D.a, null), c = K.c, o2 = s.legend !== 'key';
    if (s.ccol === 'change') return sw(c.ok, 'Up') + sw(c.bad, 'Down') + sw(pa.b, D.sn[1], o2);
    return sw(pa.a(0), D.sn[0]) + sw(pa.b, D.sn[1], o2);
  }
  function chartBlock(s, K, D, o) {
    const kind = o.kind || s.chart, cat = !SERIES_KIND(kind), st = o.state;
    const read = `${D.labels[D.n - 1]}: ${fmtV(D.a[D.n - 1], s)}, ${D.sn[1].toLowerCase()} ${fmtV(D.b[D.n - 1], s)}`;
    return `<div class="dt-chart dt-k-${cl(kind)}"><div class="dt-ch"><b class="dt-ct">${esc(o.big || o.title ? D.title : '')}</b>${st ? '' : key(s, K, D, kind)}</div>${chart(s, K, D, o)}`
      + (o.live ? `<p class="dt-read" data-d="${esc(cat ? 'Point at a bar or segment to see its value.' : read)}">${esc(cat ? 'Point at a bar or segment to see its value.' : read)}</p>` : '') + '</div>';
  }

  /* ---- the whole subject, and a crop of it for each tile ---- */
  function wrap(s, K, inner, how) {
    return `<div class="kit dt dt-${how} ${cls(s)}" style="${kitCss(K)};${varsCss(vars(s))}">${inner}</div>`;
  }
  const numsTile = (s, K, D) => `<div class="dt-nt"><span class="dt-sl">${esc(D.stats[0].l)}</span><b class="dt-sv dt-nu">${esc(fmtV(D.stats[0].v, s))}</b>${[2, 1, 4].map((i) => `<div class="dt-nr"><span>${esc(D.rows[i % D.rows.length].name)}</span><b class="dt-nu">${esc(fmtV(D.rows[i % D.rows.length].v, s))}</b></div>`).join('')}</div>`;
  const colTile = (s, K, nums2) => `<div class="dt-nt dt-colt">${nums2.map((v) => `<div class="dt-nr"><span class="dt-nu">${esc(fmtV(v, Object.assign({}, s, { fmt: 'full' })))}</span></div>`).join('')}</div>`;

  function still(s, opt = {}) {
    const K = kit(), D = dataset(K), k = opt.tile;
    if (k) {
      const st = { rows: 3, cols: [0, 2, 3] };
      let inner;
      if (k === 'tbl') inner = table(s, K, D, st);
      else if (k === 'head') inner = table(s, K, D, { rows: 2, cols: [0, 2, 3] });
      else if (k === 'fmt') inner = numsTile(s, K, D);
      else if (k === 'fig' || k === 'align') inner = `<div class="dt-nt dt-colt dt-al-${cl(s.align)}">${[118870, 8215, 940, 12430].map((v) => `<div class="dt-nr"><span class="dt-nu">${esc(grp(v))}</span></div>`).join('')}<p class="dt-px">${esc(cap(nameOf(ALIGN, s.align)))}</p></div>`;
      else if (k === 'delta') inner = table(s, K, D, { rows: 3, cols: [0, 3] });
      else if (k === 'tiles') inner = stats(s, K, D, { n: 2 });
      else if (k === 'rowh') inner = table(s, K, D, { rows: 3, cols: [0, 2] }) + `<p class="dt-px">${rowH(s, K)}px rows</p>`;
      else if (k === 'status') inner = table(s, K, D, { rows: 3, cols: [0, 1] });
      else {
        const kind = k === 'axes' ? (['bars', 'line', 'area', 'steps', 'dots', 'lollipop'].includes(s.chart) ? s.chart : 'line') : k === 'cr' ? (['bars', 'hbars', 'ring'].includes(s.chart) ? s.chart : 'bars') : k === 'lw' ? (['line', 'area', 'steps', 'ring', 'lollipop'].includes(s.chart) ? s.chart : 'line') : s.chart;
        const sx = k === 'cr' || k === 'lw' ? Object.assign({}, s, { legend: s.legend === 'none' ? 'key' : s.legend }) : s;
        inner = chartBlock(sx, K, D, { kind, few: k === 'cr' ? 5 : 0 });
      }
      return wrap(s, K, inner, 'tile');
    }
    const state = opt.state;
    if (state) return wrap(s, K, stats(s, K, D, { n: 2, state }) + table(s, K, D, { rows: 3, cols: [0, 2, 3], state, hover: state === 'hover' ? 1 : -1, sel: state === 'sel' ? 1 : -1 }) + chartBlock(s, K, D, { state }), 'tile dt-full');
    return wrap(s, K, stats(s, K, D, { n: 2 }) + table(s, K, D, { rows: 4, cols: [0, 2, 3] }) + chartBlock(s, K, D, {}), 'tile dt-full');
  }

  function live(el, s) {
    const K = kit(), D = dataset(K);
    el.innerHTML = `<div class="kit dt dt-live ${cls(s)}" style="${kitCss(K)};${varsCss(vars(s))}">${stats(s, K, D, { n: 3 })}${table(s, K, D, { live: true })}${chartBlock(s, K, D, { big: true, live: true })}`
      + '<p class="dt-hintp k-dim">Click a column heading to sort. Click a row to select it. Point at the chart to read a value.</p></div>';
    const root = el.querySelector('.dt'), read = root.querySelector('.dt-read');
    root.addEventListener('click', (e) => {
      const h = e.target.closest('[data-sort]');
      if (h) {
        const c = +h.dataset.sort;
        SORT = SORT.col === c ? { col: c, dir: -SORT.dir } : { col: c, dir: c >= 2 ? -1 : 1 };
        live(el, s);
        const b = el.querySelector(`[data-sort="${c}"]`); if (b) b.focus({ preventScroll: true });
        return;
      }
      const r = e.target.closest('[data-r]');
      if (r) { SEL = SEL === r.dataset.r ? '' : r.dataset.r; root.querySelectorAll('[data-r]').forEach((x) => x.classList.toggle('dt-sel', x.dataset.r === SEL)); }
    });
    root.addEventListener('keydown', (e) => {
      const r = e.target.closest && e.target.closest('[data-r]');
      if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); r.click(); }
    });
    if (read) {
      root.addEventListener('pointerover', (e) => { const m = e.target.closest('[data-t]'); if (m) { read.textContent = m.dataset.t; root.querySelectorAll('.dt-on2').forEach((x) => x.classList.remove('dt-on2')); m.classList.add('dt-on2'); } });
      root.addEventListener('pointerleave', () => { read.textContent = read.dataset.d; root.querySelectorAll('.dt-on2').forEach((x) => x.classList.remove('dt-on2')); });
    }
  }

  /* ---- the example page: the numbers in its list rows ---- */
  const NUMCSS = { tab: 'tabular-nums', prop: 'proportional-nums', mono: 'tabular-nums', slash: 'tabular-nums slashed-zero', bold: 'tabular-nums' };
  const scene = (s) => ({ vars: {
    '--sc-dt-num': NUMCSS[s.fig] || 'tabular-nums', '--sc-dt-align': { left: 'left', center: 'center' }[s.align] || 'right',
    '--sc-dt-font': s.fig === 'mono' ? 'var(--sc-mono)' : 'inherit', '--sc-dt-wt': s.fig === 'bold' ? '650' : 'inherit',
  } });

  /* ---- checks and the proposal ---- */
  const ratioOf = (a, b) => { try { return kitHex(a) && kitHex(b) ? COLOUR.ratio(a, b) : null; } catch { return null; } };
  function warn(s) {
    const out = [], K = kit(), h = rowH(s, K), touch = TOUCH || (typeof VIEW !== 'undefined' && VIEW === 'phone');
    if (s.fig === 'prop') out.push({ k: 'fig', t: 'Proportional figures give every digit its own width, so numbers in a column do not line up and are harder to compare. Use equal-width figures for any column of numbers.' });
    if (s.align === 'left' || s.align === 'center') out.push({ k: 'align', t: `Numbers aligned ${s.align === 'left' ? 'left' : 'in the centre'} do not line up by size, so tens, hundreds and thousands look alike. Right-align numeric columns.` });
    if (touch && h < 32) out.push({ k: 'rowh', t: `Rows ${h}px tall are too small to tap on a touch screen. 44px is easy to hit; 32px is the least.` });
    else if (h < 24) out.push({ k: 'rowh', t: `Rows ${h}px tall leave no room around the words.` });
    const r = ratioOf(K.c.text2, K.c.page);
    if (r != null && r < 4.5) {
      if (['labelled', 'ticks', 'base'].includes(s.axes)) out.push({ k: 'axes', t: `Axis labels use the softer text colour, which is ${COLOUR.showRatio(r)} to 1 against the page. 4.5 to 1 is the least that stays readable.` });
      if (['quiet', 'plain'].includes(s.head)) out.push({ k: 'head', t: `Column headings use the softer text colour, which is ${COLOUR.showRatio(r)} to 1 against the page. 4.5 to 1 is the least that stays readable.` });
    }
    if (s.delta === 'tint' || s.delta === 'dot') out.push({ k: 'delta', t: 'Up and down are told apart by colour alone here, with no plus, minus or arrow. People who cannot tell green from red lose the meaning.' });
    if (s.status === 'dotonly') out.push({ k: 'status', t: 'The status is only a coloured dot with no word. Add the word, or an icon, so colour is not the only clue.' });
    const two = SERIES_KIND(s.chart) && s.ccol !== 'ink';
    if (s.legend === 'none' && two) out.push({ k: 'legend', t: 'The two series are told apart by colour alone with no labels. Add a key, labels at the line ends, or a different shape.' });
    if (s.legend === 'none' && s.chart === 'ring') out.push({ k: 'legend', t: 'The ring segments are told apart by colour alone. Add the names beside it.' });
    return out;
  }
  const nameOf = (list, v) => (list.find((x) => String(x[0]) === String(v)) || [v, String(v)])[1].toLowerCase();
  function notes(s) {
    const K = kit(), h = rowH(s, K), out = [];
    out.push(`Table: rows drawn as ${nameOf(TBL, s.tbl)}, header as ${nameOf(HEAD, s.head)}. Rows ${h}px tall (${s.rowh === 'kit' ? 'from the spacing foundation' : rem(h)}); statuses shown as ${nameOf(STAT_, s.status)}. Build as one table component with these as variants.`);
    out.push(`Numbers: written as ${nameOf(FMT, s.fmt)} (for example ${fmtV(12430, s)}), set in ${nameOf(FIG, s.fig)} figures (font-variant-numeric${s.fig === 'prop' ? ': proportional-nums' : ': tabular-nums'}), aligned ${s.align === 'center' ? 'in the centre' : s.align}. Change is shown as ${nameOf(DELTA, s.delta)}, using the success and danger colour tokens.`);
    out.push(`Stat tiles: ${nameOf(TILES_, s.tiles)}; each has a label, a big number and the change since last period.`);
    out.push(`Chart: ${nameOf(CHARTS, s.chart)}, colours: ${nameOf(CCOL, s.ccol)}, grid and axes: ${nameOf(AXES, s.axes)}, ${s.cr >= 99 ? 'fully rounded' : s.cr + 'px'} corners, ${s.lw}px lines; two series are told apart by ${nameOf(LEG, s.legend)}. Draw charts as inline SVG from the same colour tokens as the rest of the interface.`);
    return out;
  }
  const rem = (px) => +(px / 16).toFixed(3) + 'rem';

  /* ---- choices ---- */
  const TBL = [
    ['lines', 'Lines between rows', 'A thin line under every row. The classic, easy to follow across.'],
    ['stripes', 'Striped', 'Every other row lightly shaded, with no lines. Guides the eye across wide rows.'],
    ['bare', 'Borderless', 'No lines and no shading. Only space separates the rows, so it looks light.'],
    ['grid', 'Boxed grid', 'Every cell boxed in. Spreadsheet-like, and the clearest for many columns.'],
    ['box', 'In a card', 'The whole table sits in a rounded card with lines inside it.'],
    ['bars', 'Row bars', 'Each row is its own rounded bar with a small gap between. Friendly and easy to tap.'],
    ['rule', 'Heading rule only', 'One strong line under the headings and one at the end. Calm, like a printed report.'],
    ['cards', 'Cards, as on a phone', 'Each record becomes a small card with its numbers labelled. Made for narrow screens.'],
  ];
  const HEAD = [
    ['quiet', 'Quiet small capitals', 'Small, light capitals that name the column without shouting.'],
    ['bold', 'Bold', 'Headings in bold with a firm line under them.'],
    ['band', 'Tinted band', 'A softly coloured strip behind the headings.'],
    ['sticky', 'Raised, with a line', 'A heading row that stays put and casts a thin line when rows scroll under it.'],
    ['accent', 'Accent underline', 'Headings in the accent colour over a thick accent line.'],
    ['plain', 'Plain', 'The same size as the rows, only a little lighter. Nothing to notice.'],
    ['caps', 'Wide capitals between rules', 'Spaced capitals with a line above and below, like a ledger.'],
  ];
  const FMT = [
    ['full', 'Full number', '12,430. Every digit, with commas.'],
    ['short', 'Short form', '12.4k. Thousands and millions shortened, so columns stay narrow.'],
    ['unit', 'With its unit', 'The unit sits next to the number: $12,430.'],
    ['unitshort', 'Unit and short form', 'Both together: $12.4k. Compact and still clear.'],
    ['cents', 'Exact, to the cent', 'Two decimals every time: $12,430.00. For money that must add up.'],
    ['spaced', 'Spaced thousands', '12 430, with a thin space instead of a comma. Easier to read across languages.'],
  ];
  const FIG = [
    ['tab', 'Equal width', 'Every digit takes the same room, so numbers stack neatly in a column.'],
    ['prop', 'Proportional', 'Each digit has its own width. Looks natural in a sentence, but columns do not line up.'],
    ['mono', 'Code style', 'A typewriter-style font. Every digit lines up, with a technical feel.'],
    ['slash', 'Equal width, slashed zero', 'Equal widths and a zero with a slash, so it is never mistaken for the letter O.'],
    ['bold', 'Equal width, heavier', 'Equal widths in a stronger weight, so numbers stand out from the words.'],
  ];
  const ALIGN = [['right', 'Right edge', 'The ones line up on the right, so sizes read at a glance.'], ['left', 'Left edge', 'Numbers start at the left like words. Easy to scan, harder to compare.'], ['center', 'Centred', 'Numbers sit in the middle of the column. Tidy for short values only.']];
  const DELTA = [
    ['colour', 'Colour and sign', 'Green with a plus, red with a minus. Colour and sign say the same thing.'],
    ['arrow', 'Arrow and colour', 'A small arrow up or down beside the number, in green or red.'],
    ['chip', 'In a small pill', 'A tinted pill with the sign inside. Stands out in a busy table.'],
    ['sign', 'Sign only', 'A plain plus or minus in the normal text colour. Quiet and always clear.'],
    ['tint', 'Shaded cell', 'A soft green or red patch behind the number, with no sign.'],
    ['dot', 'Coloured dot', 'A green or red dot before the number, with no sign.'],
  ];
  const TILES_ = [
    ['plain', 'Number and change', 'A big number, its label and the change since last period, in a card.'],
    ['trend', 'With a small trend line', 'The same, plus a thin line under it showing how it got here.'],
    ['bar', 'With a progress bar', 'A bar fills toward a goal, with the percentage underneath.'],
    ['band', 'Label in a band', 'The label sits in a tinted strip across the top of the card.'],
    ['side', 'Accent edge', 'No box, only a coloured line down the left side.'],
    ['ring', 'With a progress ring', 'A small ring shows how far toward the goal.'],
    ['open', 'Open, with a top rule', 'No boxes. A line above each number and big, light figures.'],
    ['fill', 'Filled with colour', 'Solid accent colour behind white numbers. Loud, and impossible to miss.'],
  ];
  const CHARTS = [
    ['bars', 'Columns', 'Upright bars for each period, this period beside last.'],
    ['hbars', 'Ranked bars', 'Sideways bars with a name on each, longest first.'],
    ['line', 'Line', 'A line through every point. Best for how something moves over time.'],
    ['area', 'Filled line', 'A line with soft colour underneath, so the amount reads as well as the shape.'],
    ['steps', 'Steps', 'A line that holds its value and then jumps, for things that change in whole steps.'],
    ['dots', 'Dots', 'One dot per period with nothing joining them. Light, and honest about gaps.'],
    ['lollipop', 'Lollipops', 'A thin stem topped with a dot. Columns without the weight.'],
    ['ring', 'Ring', 'A doughnut that shows each record’s share of the whole.'],
  ];
  const CCOL = [
    ['accent', 'Accent only', 'Everything in the accent colour, with last period paler.'],
    ['grey', 'Accent and grey', 'Grey for the background story and accent for the one that matters.'],
    ['palette', 'Related colours', 'A small family of colours that belong with the accent, one for each series.'],
    ['change', 'Good and bad', 'Green where it rose and red where it fell, from point to point.'],
    ['mono', 'Shades of one colour', 'Light to strong versions of the accent, darker for bigger values.'],
    ['ink', 'Text colour', 'Black or white lines like a newspaper chart, with no colour at all.'],
  ];
  const LEG = [
    ['none', 'Nothing', 'No names on the chart. Fine only when the title says it all.'],
    ['key', 'A key underneath', 'Small colour swatches with the names, above the chart.'],
    ['direct', 'Names at the line ends', 'Each name written next to its own series, so no looking back and forth.'],
    ['shape', 'Different shapes, with a key', 'Last period drawn as outlines or dashes, plus a key. Reads without colour.'],
    ['both', 'Names and shapes', 'Names beside each series and a different shape for last period. The clearest.'],
  ];
  const STAT_ = [
    ['dot', 'Dot and word', 'A coloured dot with the status written beside it.'],
    ['text', 'Coloured word', 'The word alone in green, amber or red.'],
    ['pill', 'Pill', 'The word in a tinted pill.'],
    ['outline', 'Outlined pill', 'The word in a pill with just an outline. Lighter than a filled one.'],
    ['icon', 'Icon and word', 'A small tick, mark or cross with the word. Works without colour.'],
    ['plain', 'Plain words', 'The status in normal text with no colour at all.'],
    ['dotonly', 'Dot only', 'Just a coloured dot. Smallest, but colour is the only clue.'],
  ];
  const AXES = [
    ['none', 'None', 'No lines and no numbers around the marks. The shape alone.'],
    ['faint', 'Faint grid lines', 'Pale lines across the chart for the eye to follow, with no numbers.'],
    ['labelled', 'Grid lines with numbers', 'Pale lines with the amounts down the side and the periods along the bottom.'],
    ['base', 'Baseline and periods', 'One line at the bottom with the periods named under it.'],
    ['ticks', 'Numbers without lines', 'Amounts and periods in the margins with tick marks, but no lines across.'],
  ];
  const ROWH = [['kit', 'From Spacing', 'Row height follows the Spacing foundation, about 42px when none is set.'], [28, 'Tight', '28px. Many rows at once, like a spreadsheet.'], [32, 'Compact', '32px. A dense working table.'], [36, 'Snug', '36px. Close but not cramped.'], [40, 'Regular', '40px. The usual table row.'], [44, 'Touch-ready', '44px. Big enough for a fingertip.'], [48, 'Comfortable', '48px. Easy on the eye.'], [56, 'Roomy', '56px. Airy, for a few important rows.']];
  const CR = [[0, 'Square', 'Sharp corners on bars and ring ends.'], [2, 'Slight', '2px. Softens the corner a little.'], [4, 'Soft', '4px. Friendly, with round ring ends.'], [99, 'Pill', 'Fully rounded ends, like a capsule.']];
  const LW = [[1, 'Hairline', '1px. Fine and delicate.'], [1.5, 'Thin', '1.5px.'], [2, 'Regular', '2px. The usual line.'], [3, 'Strong', '3px. Easy to see small.'], [4, 'Bold', '4px. Heavy and confident.'], [5, 'Very bold', '5px. Poster weight.']];
  const mk = (arr) => arr.map((x) => o(x[0], x[1], x[2]));
  const TILES = { tbl: { wide: true }, head: { wide: true }, fmt: {}, fig: {}, align: {}, delta: {}, tiles: { wide: true }, chart: { wide: true }, ccol: { wide: true }, legend: { wide: true }, rowh: { wide: true }, status: { wide: true }, axes: { wide: true }, cr: { wide: true }, lw: { wide: true } };
  const groups = [
    { id: 'table', t: 'Table style', sec: 'Table', why: 'How the rows of a table are drawn: lines, shading, boxes or cards. This is most of the look of a table.', ctl: [ch('tbl', 'How rows are drawn', mk(TBL))] },
    { id: 'head', t: 'Column headings', short: 'Headings', sec: 'Table', why: 'How the row of column names looks. It should say what each column is without competing with the numbers.', ctl: [ch('head', 'Heading style', mk(HEAD))] },
    { id: 'numbers', t: 'Numbers', sec: 'Numbers', why: 'How figures are written, how their digits are set, which edge they line up on and how a rise or fall is shown.',
      ctl: [ch('fmt', 'How numbers are written', mk(FMT)), ch('fig', 'Digits', mk(FIG)), ch('align', 'Where numbers line up', mk(ALIGN)), ch('delta', 'Rises and falls', mk(DELTA))] },
    { id: 'tiles', t: 'Stat tiles', sec: 'Numbers', why: 'The big numbers at the top of a page: how each one is framed, and what sits with it.', ctl: [ch('tiles', 'Tile style', mk(TILES_))] },
    { id: 'chart', t: 'Chart style', sec: 'Charts', why: 'The kind of chart. Pick the one that shows the story: movement over time, ranking, or share of a whole.', ctl: [ch('chart', 'Kind of chart', mk(CHARTS))] },
    { id: 'colour', t: 'Chart colour', sec: 'Charts', why: 'How colour is used in the chart, and how two series are told apart without relying on colour alone.',
      ctl: [ch('ccol', 'Colours', mk(CCOL)), ch('legend', 'Naming the series', mk(LEG))] },
    { id: 'rows', extra: 1, t: 'Row height', sec: 'Details', why: 'How tall each table row is. It starts from the room set in Spacing; taller rows are easier to tap.',
      ctl: [ch('rowh', 'Height of a row', mk(ROWH)), rg('rowh', 'Exact row height', 24, 72, 1, 'px', 'Pixels tall.', { show: (s) => s.rowh !== 'kit' })] },
    { id: 'status', extra: 2, t: 'Status in cells', sec: 'Details', why: 'How a word like Active, Pending or Failed is shown inside a table cell.', ctl: [ch('status', 'How a status looks', mk(STAT_))] },
    { id: 'axes', extra: 3, t: 'Grid lines and axes', sec: 'Details', why: 'The lines and numbers around the chart that let you read exact values.', ctl: [ch('axes', 'Lines and labels', mk(AXES))] },
    { id: 'marks', extra: 4, t: 'Corners and lines', sec: 'Details', why: 'How round the ends of bars and rings are, and how thick lines are drawn.',
      ctl: [ch('cr', 'Corners of bars and rings', mk(CR)), ch('lw', 'Line thickness', mk(LW)), rg('lw', 'Exact line thickness', 1, 6, 0.5, 'px', 'Pixels thick.')] },
  ];

  const defaults = { tbl: 'lines', head: 'quiet', fmt: 'full', fig: 'tab', align: 'right', delta: 'colour', tiles: 'plain', chart: 'bars', ccol: 'accent', legend: 'key', rowh: 'kit', status: 'dot', axes: 'faint', cr: 2, lw: 2 };
  const L = (id, n, d, patch) => ({ id, n, d, patch: Object.assign({}, defaults, patch) });
  const looks = [
    L('product', 'Quiet product', 'Light lines, small headings and equal-width figures. Easy to scan and easy to forget, which is the point.', {}),
    L('editorial', 'Editorial report', 'Printed-report calm: wide rows, one rule under the headings and a single ink-coloured line.', { tbl: 'rule', head: 'caps', delta: 'sign', tiles: 'open', chart: 'line', ccol: 'ink', axes: 'base', status: 'text', rowh: 56, lw: 1.5, cr: 0, legend: 'direct' }),
    L('dashboard', 'Dense dashboard', 'Short rows, shaded stripes, short numbers and a trend under every tile. Shows a lot at once.', { tbl: 'stripes', head: 'band', fmt: 'short', fig: 'mono', delta: 'arrow', tiles: 'trend', chart: 'area', ccol: 'grey', axes: 'labelled', rowh: 32, legend: 'both' }),
    L('ledger', 'Ledger', 'Boxed cells, exact amounts to the cent and slashed zeros. Made for money that has to add up.', { tbl: 'grid', head: 'bold', fmt: 'cents', fig: 'slash', tiles: 'side', chart: 'steps', ccol: 'change', axes: 'labelled', status: 'text', rowh: 36, cr: 0 }),
    L('friendly', 'Friendly and round', 'Row bars, pills and rounded columns in a family of colours. Warm, and easy on the thumb.', { tbl: 'bars', head: 'plain', fmt: 'unitshort', delta: 'chip', tiles: 'ring', chart: 'bars', ccol: 'palette', axes: 'none', status: 'pill', rowh: 48, cr: 99, legend: 'shape' }),
    L('premium', 'Premium summary', 'A table in its own card, accent headings, lollipops and tinted tiles. Considered and spare.', { tbl: 'box', head: 'accent', fmt: 'unit', fig: 'bold', delta: 'arrow', tiles: 'band', chart: 'lollipop', ccol: 'mono', axes: 'ticks', status: 'icon', rowh: 52, lw: 1.5, legend: 'shape' }),
    L('scoreboard', 'Bold scoreboard', 'Filled tiles, ranked bars and heavy figures. Built to be read from across a room.', { tbl: 'bare', head: 'bold', fmt: 'short', fig: 'bold', delta: 'chip', tiles: 'fill', chart: 'hbars', ccol: 'palette', status: 'pill', rowh: 44, cr: 4 }),
    L('phone', 'Phone cards', 'Records as labelled cards and a ring for the share of the whole, with big touch targets.', { tbl: 'cards', head: 'quiet', fmt: 'unitshort', delta: 'arrow', tiles: 'plain', chart: 'ring', ccol: 'palette', status: 'dot', rowh: 48, cr: 4 }),
  ];

  const clampN = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
  function fix(s) {
    KEYS.forEach((k) => { if (typeof s[k] !== 'string' || !/^[\w-]+$/.test(s[k])) s[k] = defaults[k]; });
    if (s.rowh !== 'kit') s.rowh = Math.round(clampN(s.rowh, 24, 72, defaults.rowh === 'kit' ? 40 : defaults.rowh));
    s.cr = Math.round(clampN(s.cr, 0, 99, 2));
    s.lw = Math.round(clampN(s.lw, 1, 6, 2) * 2) / 2;
  }
  const summary = (s) => {
    const l = looks.find((x) => Object.keys(x.patch).every((k) => sameValue(x.patch[k], s[k])));
    return l ? l.n : `${nameOf(TBL, s.tbl)} table, ${nameOf(CHARTS, s.chart)} chart`;
  };

  STUDIO.add({
    id: 'data', ground: true, name: 'Data',
    title: () => 'tables, numbers and charts',
    defaults, today: X.today || {}, measured: !!X.measured,
    groups, keep: [], looks,
    fix, vars, still, live, scene, warn, notes, summary,
    states: [['rest', 'Resting'], ['hover', 'Row pointed at'], ['sel', 'Row selected'], ['loading', 'Loading'], ['empty', 'No data']],
    reach: [['system', 'The shared data styles', 'Change the table, stat tile and chart styles, so every data view follows them.'], ['one', 'Only the views shown', 'Change the tables and charts in the preview and leave the shared styles alone.']],
    tile: (c) => TILES[c.k] || {},
    tall: () => true,
  });
}
