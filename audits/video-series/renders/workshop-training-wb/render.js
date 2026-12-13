/* SALIS AUTO workshop training film, whiteboard cut. One canvas renderer for the page and the capture.
   window.WB.renderFrame(t) draws the 1920×1080 frame at t seconds. Script, voice timing and narration come
   from ../workshop-training-generator (read-only); board notes come from notes.json. */
(function () {
  const W = 1920, H = 1080;
  const P = { ink: '#0B1F3B', ink2: '#1E3A5F', muted: '#5B6472', faint: '#D7E5FA', blue: '#0A5ED7', deep: '#0952C0', orange: '#F97316', neutral: '#94A3B8' };
  const S = { lang: 'en', data: null, notes: null, timing: null, logos: {}, captions: true, ctx: null, pen: null };

  // ---------- math ----------
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const k = (t, a, b) => clamp((t - a) / (b - a));
  const eio = x => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const lerp = (a, b, u) => a + (b - a) * u;
  const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const AR = () => S.lang === 'ar';
  const mx = x => (AR() ? W - x : x);
  const L = pair => (AR() ? pair[1] : pair[0]);
  const hasAr = s => /[؀-ۿ]/.test(s);

  // ---------- marker primitives (rough two-pass strokes that draw on) ----------
  function roughen(pts, seed, amp) {
    const out = []; let s = seed;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 26));
      for (let j = 0; j < n; j++) { const u = j / n; out.push([lerp(ax, bx, u) + (hash(s++) - 0.5) * amp, lerp(ay, by, u) + (hash(s++) - 0.5) * amp]); }
    }
    out.push(pts[pts.length - 1]); return out;
  }
  function partial(pts, prog) {
    if (prog >= 1) return { pts, head: null };
    const segs = []; let total = 0;
    for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); segs.push(l); total += l; }
    let left = total * prog; const out = [pts[0]];
    for (let i = 0; i < segs.length; i++) {
      if (left >= segs[i]) { out.push(pts[i + 1]); left -= segs[i]; continue; }
      const u = segs[i] ? left / segs[i] : 0, p = [lerp(pts[i][0], pts[i + 1][0], u), lerp(pts[i][1], pts[i + 1][1], u)];
      out.push(p); return { pts: out, head: p };
    }
    return { pts: out, head: out[out.length - 1] };
  }
  function trace(pts) { const c = S.ctx; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); }
  function stroke(pts, o = {}) {
    const prog = o.prog ?? 1; if (prog <= 0 || pts.length < 2) return;
    const c = S.ctx, w = o.w ?? 3;
    if (o.close) pts = pts.concat([pts[0]]);
    c.save(); c.globalAlpha *= o.alpha ?? 1; c.strokeStyle = o.color ?? P.ink; c.lineCap = 'round'; c.lineJoin = 'round';
    const seed = o.seed ?? Math.round(pts[0][0] * 3 + pts[0][1]);
    for (let pass = 0; pass < 2; pass++) {
      const r = partial(roughen(pts, seed + pass * 97, pass ? 2.6 : 1.6), prog);
      c.lineWidth = w * (pass ? 0.7 : 1.1); c.globalAlpha *= pass ? 0.55 : 1;
      trace(r.pts); c.stroke();
      if (r.head && !pass) S.pen = r.head;
    }
    c.restore();
  }
  function fill(pts, color, alpha = 1) {
    if (alpha <= 0) return;
    const c = S.ctx; c.save(); c.globalAlpha *= alpha; c.fillStyle = color; trace(roughen(pts, 3, 1.2)); c.closePath(); c.fill(); c.restore();
  }
  function rrPts(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2); const pts = [];
    const arc = (cx, cy, a0) => { for (let i = 0; i <= 6; i++) { const a = a0 + (i / 6) * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
    arc(x + w - r, y + r, -Math.PI / 2); arc(x + w - r, y + h - r, 0); arc(x + r, y + h - r, Math.PI / 2); arc(x + r, y + r, Math.PI);
    return pts;
  }
  function circPts(cx, cy, r, n = 48, a0 = -Math.PI / 2, sweep = Math.PI * 2) {
    const pts = []; for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * sweep; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return pts;
  }
  // outline draws on, then a light marker tint fills it ('#FFFFFF' fill = opaque paper)
  function shape(pts, o = {}) {
    const prog = o.prog ?? 1; if (prog <= 0) return;
    if (o.fill === '#FFFFFF') fill(pts, '#FFFFFF', 1);
    else if (o.fill) fill(pts, o.fill, (o.fa ?? 0.14) * k(prog, 0.55, 1));
    stroke(pts, { color: o.stroke ?? P.ink, w: o.lw ?? 3.2, prog: Math.min(1, prog * 1.25), close: true, seed: o.seed });
  }

  // ---------- mirrored layout helpers: every x below is written for English and mirrored for Arabic ----------
  const B = (x, y, w, h, o = {}) => shape(rrPts(AR() ? W - x - w : x, y, w, h, o.r ?? 16), o);
  const R = (cx, cy, r, o = {}) => shape(circPts(mx(cx), cy, r), o);
  const line = (pts, o = {}) => stroke(pts.map(([x, y]) => [mx(x), y]), o);
  function font(size, weight, kind, s) {
    const fam = hasAr(s) ? '"Noto Sans Arabic", "Segoe UI", sans-serif'
      : kind === 'mono' ? '"JetBrains Mono", ui-monospace, monospace' : kind === 'head' ? 'Montserrat, Inter, "Segoe UI", sans-serif' : 'Inter, "Segoe UI", sans-serif';
    return `${weight} ${size}px ${fam}`;
  }
  // text is "written" with a wipe in its own reading direction; align: start | center | end (logical)
  function T(s, x, y, o = {}) {
    const prog = o.prog ?? 1; if (prog <= 0 || !s) return;
    const c = S.ctx, size = o.size ?? 30, rtl = hasAr(s), al = o.align ?? 'center';
    c.save(); c.globalAlpha *= o.alpha ?? 1;
    c.font = font(size, o.weight ?? 600, o.kind, s); c.direction = rtl ? 'rtl' : 'ltr';
    c.textAlign = al === 'center' ? 'center' : (al === 'start') !== AR() ? 'left' : 'right';
    c.fillStyle = o.color ?? P.ink;
    const X = o.abs ? x : mx(x);
    if (prog < 1) {
      const w = c.measureText(s).width, x0 = c.textAlign === 'center' ? X - w / 2 : c.textAlign === 'right' ? X - w : X;
      const cw = w * prog, cx0 = rtl ? x0 + w - cw : x0;
      c.beginPath(); c.rect(cx0 - 4, y - size * 1.2, cw + 8, size * 1.7); c.clip();
      S.pen = [rtl ? cx0 : cx0 + cw, y - size * 0.3];
    }
    c.fillText(s, X, y); c.restore();
  }
  function wrap(s, maxW, size, weight = 500, kind) {
    const c = S.ctx; c.save(); c.font = font(size, weight, kind, s);
    const words = s.split(' '), lines = []; let ln = '';
    for (const wd of words) { const tt = ln ? ln + ' ' + wd : wd; if (c.measureText(tt).width > maxW && ln) { lines.push(ln); ln = wd; } else ln = tt; }
    if (ln) lines.push(ln); c.restore(); return lines;
  }
  function logo(which, cx, cy, size, prog = 1) {
    const img = S.logos[which]; if (!img || prog <= 0) return;
    const c = S.ctx; c.save(); c.beginPath(); const cw = size * prog;
    c.rect(AR() ? cx + size / 2 - cw : cx - size / 2, cy - size / 2, cw, size); c.clip();
    if (prog < 1) S.pen = [AR() ? cx + size / 2 - cw : cx - size / 2 + cw, cy];
    c.drawImage(img, cx - size / 2, cy - size / 2, size, size); c.restore();
  }
  const myLogo = () => (AR() ? 'arLight' : 'enLight');
  function arrow(x1, y1, x2, y2, prog = 1, color = P.ink2, w = 3.2) {
    if (prog <= 0) return;
    line([[x1, y1], [x2, y2]], { prog: Math.min(1, prog * 1.3), color, w });
    const a = Math.atan2(y2 - y1, (x2 - x1)), u = k(prog, 0.75, 1);
    if (u > 0) for (const s of [-1, 1]) line([[x2, y2], [x2 - 22 * Math.cos(a + s * 0.5), y2 - 22 * Math.sin(a + s * 0.5)]], { prog: u, color, w });
  }

  // ---------- doodle glyphs (centre in English x space) ----------
  function icon(kind, x, y, s, color = P.ink, prog = 1) {
    const cx = mx(x), cy = y, o = { color, w: Math.max(2.6, s * 0.06), prog, seed: Math.round(x + y) };
    const Pp = arr => arr.map(([a, b]) => [cx + a * s, cy + b * s]);
    const ci = (a, b, r, n, a0, sw) => circPts(cx + a * s, cy + b * s, r * s, n, a0, sw);
    switch (kind) {
      case 'car': stroke(Pp([[-.5, .16], [-.5, -.02], [-.28, -.06], [-.14, -.27], [.22, -.27], [.35, -.06], [.5, -.01], [.5, .16], [-.5, .16]]), o); stroke(ci(-.27, .19, .11, 14), o); stroke(ci(.27, .19, .11, 14), o); break;
      case 'card': stroke(rrPts(cx - .45 * s, cy - .32 * s, .9 * s, .64 * s, .08 * s), { ...o, close: true }); stroke(Pp([[-.45, -.12], [.45, -.12]]), o); stroke(Pp([[-.3, .08], [.1, .08]]), o); stroke(Pp([[-.3, .2], [-.05, .2]]), o); break;
      case 'people': stroke(ci(0, -.2, .17, 16), o); stroke(Pp([[-.34, .44], [-.3, .14], [0, .04], [.3, .14], [.34, .44]]), o); break;
      case 'cross': stroke(Pp([[-.12, -.4], [.12, -.4], [.12, -.12], [.4, -.12], [.4, .12], [.12, .12], [.12, .4], [-.12, .4], [-.12, .12], [-.4, .12], [-.4, -.12], [-.12, -.12], [-.12, -.4]]), o); break;
      case 'pen': stroke(Pp([[-.4, .4], [-.3, .12], [.25, -.43], [.43, -.25], [-.12, .3], [-.4, .4]]), o); break;
      case 'lock': stroke(rrPts(cx - .34 * s, cy - .05 * s, .68 * s, .5 * s, .07 * s), { ...o, close: true }); stroke(ci(0, -.05, .22, 18, Math.PI, Math.PI), o); stroke(Pp([[0, .12], [0, .28]]), o); break;
      case 'phone': stroke(rrPts(cx - .26 * s, cy - .46 * s, .52 * s, .92 * s, .08 * s), { ...o, close: true }); stroke(Pp([[-.06, .36], [.06, .36]]), o); break;
      case 'cal': stroke(rrPts(cx - .44 * s, cy - .36 * s, .88 * s, .76 * s, .06 * s), { ...o, close: true }); stroke(Pp([[-.44, -.14], [.44, -.14]]), o); stroke(Pp([[-.22, -.46], [-.22, -.28]]), o); stroke(Pp([[.22, -.46], [.22, -.28]]), o); break;
      case 'camera': stroke(rrPts(cx - .44 * s, cy - .24 * s, .88 * s, .58 * s, .08 * s), { ...o, close: true }); stroke(ci(0, .05, .16, 16), o); stroke(Pp([[-.2, -.24], [-.12, -.36], [.12, -.36], [.2, -.24]]), o); break;
      case 'key': stroke(ci(-.22, 0, .18, 16), o); stroke(Pp([[-.04, 0], [.45, 0], [.45, .14]]), o); stroke(Pp([[.28, 0], [.28, .12]]), o); break;
      case 'wrench': stroke(Pp([[-.42, .42], [.12, -.12]]), { ...o, w: o.w * 1.6 }); stroke(ci(.2, -.2, .2, 20, 0.6, 5.2), o); break;
      case 'shield': stroke(Pp([[0, -.45], [.38, -.3], [.34, .12], [0, .45], [-.34, .12], [-.38, -.3], [0, -.45]]), o); stroke(Pp([[-.15, 0], [-.03, .13], [.18, -.12]]), o); break;
      case 'check': stroke(Pp([[-.3, 0], [-.08, .22], [.32, -.22]]), { ...o, w: o.w * 1.3 }); break;
      case 'x': stroke(Pp([[-.25, -.25], [.25, .25]]), { ...o, w: o.w * 1.3 }); stroke(Pp([[.25, -.25], [-.25, .25]]), { ...o, w: o.w * 1.3, prog: k(prog, 0.4, 1) }); break;
      case 'magnifier': stroke(ci(-.08, -.08, .28, 24), o); stroke(Pp([[.12, .12], [.42, .42]]), { ...o, w: o.w * 1.5 }); break;
      case 'bell': stroke(Pp([[-.32, .22], [-.24, .1], [-.22, -.12], [-.1, -.3], [.1, -.3], [.22, -.12], [.24, .1], [.32, .22], [-.32, .22]]), o); stroke(Pp([[-.06, .32], [.06, .32]]), o); break;
      case 'qr': stroke(rrPts(cx - .42 * s, cy - .42 * s, .84 * s, .84 * s, .04 * s), { ...o, close: true });
        for (const [a, b] of [[-.3, -.3], [.1, -.3], [-.3, .1]]) stroke(rrPts(cx + a * s, cy + b * s, .2 * s, .2 * s, .02 * s), { ...o, close: true });
        for (let q = 0; q < 6; q++) stroke(Pp([[.12 + hash(q) * .2, .12 + hash(q + 4) * .2], [.16 + hash(q) * .2, .12 + hash(q + 4) * .2]]), o); break;
      case 'scanner': stroke(rrPts(cx - .3 * s, cy - .42 * s, .6 * s, .84 * s, .08 * s), { ...o, close: true }); stroke(rrPts(cx - .2 * s, cy - .32 * s, .4 * s, .3 * s, .03 * s), { ...o, close: true }); stroke(Pp([[0, .42], [0, .55], [.4, .62]]), o); break;
    }
  }
  // widgets
  function panel(x, y, w, h, title, pr) {
    B(x, y, w, h, { fill: '#FFFFFF', lw: 3, prog: pr, r: 18 });
    if (title) { T(title, x + 28, y + 44, { size: 24, weight: 700, color: P.muted, align: 'start', prog: k(pr, 0.4, 1), kind: 'mono' }); line([[x + 20, y + 64], [x + w - 20, y + 64]], { color: P.faint, w: 2.4, prog: k(pr, 0.5, 1) }); }
  }
  function field(x, y, w, label, val, pr, pv = pr) {
    T(label, x, y, { size: 21, weight: 600, color: P.muted, align: 'start', prog: pr });
    B(x, y + 12, w, 50, { lw: 2.4, stroke: P.ink2, prog: pr, r: 10 });
    T(val, x + 16, y + 47, { size: 26, weight: 600, color: P.blue, align: 'start', prog: pv });
  }
  function btn(x, y, w, label, pr, col = P.orange) {
    B(x, y, w, 58, { fill: col, fa: 0.18, stroke: col, lw: 3.4, prog: pr, r: 29 });
    T(label, x + w / 2, y + 39, { size: 25, weight: 700, color: col === P.orange ? '#C2410C' : col, prog: k(pr, 0.5, 1) });
  }
  function chk(x, y, label, pr, pc) {
    B(x, y - 24, 34, 34, { lw: 2.6, prog: pr, r: 6 });
    T(label, x + 52, y + 2, { size: 26, weight: 500, align: 'start', prog: pr });
    if (pc > 0) icon('check', x + 17, y - 7, 40, P.blue, pc);
  }
  function pill(x, y, w, label, col, pr, solid) {
    B(x, y, w, 50, { fill: col, fa: solid ? 0.9 : 0.12, stroke: col, lw: 3, prog: pr, r: 25 });
    T(label, x + w / 2, y + 34, { size: 23, weight: 700, color: solid ? '#FFFFFF' : col, prog: k(pr, 0.5, 1) });
  }
  function stamp(x, y, label, pr) {
    const c = S.ctx; if (pr <= 0) return; c.save(); c.translate(mx(x), y); c.rotate(AR() ? 0.08 : -0.08); c.translate(-mx(x), -y);
    const w = Math.max(220, label.length * 17 + 60); B(x - w / 2, y - 34, w, 64, { stroke: P.orange, lw: 4, prog: pr, r: 12 });
    T(label, x, y + 10, { size: 28, weight: 800, color: '#C2410C', prog: k(pr, 0.4, 1), kind: 'head' }); c.restore();
  }
  const say = (x, y, w, s, pr) => { B(x, y, w, 70, { lw: 2.6, prog: pr, r: 26 }); line([[x + 40, y + 70], [x + 26, y + 96], [x + 70, y + 70]], { w: 2.6, prog: pr }); T(s, x + w / 2, y + 46, { size: 25, weight: 600, color: P.ink2, prog: k(pr, 0.4, 1) }); };

  // ---------- timeline ----------
  const TM = () => S.timing[S.lang];
  function locate(tg) {
    const sc = TM().scenes; let i = 0;
    for (let q = 0; q < sc.length; q++) if (tg >= sc[q].start) i = q;
    const s = sc[i]; let j = -1;
    s.points.forEach((p, q) => { if (tg >= p.start - 0.05) j = q; });
    return { i, s, j, t: tg - s.start };
  }
  function makeG(tg, loc) {
    const pts = loc.s.points;
    return {
      ...loc, tg,
      k: (a, b) => k(loc.t, a, b),                                    // scene-local
      at: (j, off = 0, dur = 1.1) => (pts[j] ? k(tg, pts[j].start + off, pts[j].start + off + dur) : 0),
      v: j => (pts[j] ? pts[j].voice : 4),                            // voice length, for staggering inside a point
    };
  }

  // ---------- frame parts ----------
  function background() {
    const c = S.ctx; c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, W, H);
    const g = c.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, H * 1.05);
    g.addColorStop(0, 'rgba(11,31,59,0)'); g.addColorStop(1, 'rgba(11,31,59,0.07)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.save(); c.globalAlpha = 0.022; c.fillStyle = P.ink2;
    for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(hash(i) * W, hash(i + 9) * H, 160 + hash(i + 3) * 200, 26 + hash(i + 5) * 30, hash(i + 7) - 0.5, 0, Math.PI * 2); c.fill(); }
    c.restore();
  }
  function header(G, sc) {
    const a = G.k(0.1, 0.7), n = S.data.scenes.length - 2;
    const c = S.ctx; c.save(); c.globalAlpha = a; c.fillStyle = P.orange; c.fillRect(AR() ? mx(110) - 40 : 110, 52, 40, 5); c.restore();
    if (sc.step) T(L([`STEP ${String(sc.step).padStart(2, '0')} / ${n}`, `الخطوة ${sc.step} من ${n}`]), 110, 92, { size: 22, weight: 700, kind: 'mono', align: 'start', alpha: a });
    logo(myLogo(), mx(W - 140), 78, 110, G.k(0.1, 0.9));
    T(L(sc.title), 110, 172, { size: 60, weight: 800, kind: 'head', align: 'start', prog: G.k(0.25, 1.3) });
    const kid = (S.notes.scenes[G.i].kid) || sc.kid;
    if (kid) T(L(kid), 110, 226, { size: 30, weight: 600, color: '#C2410C', align: 'start', prog: G.k(1.1, 2.2) });
  }
  function notesCol(G) {
    const notes = S.notes.scenes[G.i].notes, x0 = 1150, w = 660;
    notes.forEach((nt, j) => {
      const pr = G.at(j, 0, 0.9); if (pr <= 0) return;
      const y = 280 + j * 158, h = 132, active = j === G.j;
      B(x0, y, w, h, { fill: '#FFFFFF', stroke: active ? P.orange : P.ink, lw: active ? 4.2 : 3, prog: pr, r: 20 });
      R(x0 + 60, y + h / 2, 32, { fill: active ? P.orange : P.blue, fa: 0.16, stroke: active ? P.orange : P.blue, lw: 3, prog: pr });
      T(String(j + 1), x0 + 60, y + h / 2 + 12, { size: 32, weight: 800, kind: 'head', color: active ? '#C2410C' : P.blue, prog: k(pr, 0.4, 1) });
      const lines = wrap(L(nt), 470, 30, 700);
      lines.slice(0, 2).forEach((ln, q) => T(ln, x0 + 112, y + h / 2 + 11 + (q - (Math.min(2, lines.length) - 1) / 2) * 42, { size: 30, weight: 700, align: 'start', prog: k(pr, 0.3 + q * 0.2, 1) }));
      if (j < G.j) icon('check', x0 + w - 46, y + h / 2, 52, P.blue, k(G.tg, TM().scenes[G.i].points[j + 1].start, TM().scenes[G.i].points[j + 1].start + 0.6));
    });
  }
  function rail(G) {
    const r = S.notes.scenes[G.i].rail; if (r === null || r === undefined) return;
    const pr = G.k(0.4, 1.4), y = 808, xs = [560, 720, 880, 1040, 1200, 1360];
    line([[xs[0], y], [xs[5], y]], { color: P.neutral, w: 3, prog: pr });
    xs.forEach((x, s) => {
      let st = r === 'all' ? -1 : s < r ? 0 : s === r ? 1 : -1;               // 0 done · 1 here · -1 ahead
      if (r === 'all' && G.j >= 1) st = G.tg > TM().scenes[G.i].points[1].start + 0.6 + s * (G.v(1) / 7) ? 0 : -1;
      const col = st === 1 ? P.orange : st === 0 ? P.blue : P.neutral;
      R(x, y, st === 1 ? 20 : 15, { fill: st === -1 ? '#FFFFFF' : col, fa: 0.9, stroke: col, lw: 3, prog: k(pr, s * 0.1, 0.5 + s * 0.1) });
      T(L(S.notes.rail[s]), x, y + 44, { size: 21, weight: st === 1 ? 800 : 600, color: st === 1 ? '#C2410C' : st === 0 ? P.deep : P.muted, prog: k(pr, 0.2 + s * 0.08, 0.5 + s * 0.08) });
    });
  }
  function caption(G) {
    if (!S.captions || G.j < 0) return;
    const pt = G.s.points[G.j], sp = S.data.scenes[G.i].points[G.j];
    const a = k(G.tg, pt.start - 0.1, pt.start + 0.25) * (1 - k(G.tg, pt.start + pt.dur - 0.15, pt.start + pt.dur + 0.1) * (G.j < G.s.points.length - 1 ? 0 : 1));
    if (a <= 0) return;
    let size = 30, lines = wrap(L(sp.vo), 1500, size, 500); if (lines.length > 3) { size = 26; lines = wrap(L(sp.vo), 1540, size, 500); }
    const lh = size * 1.45, bh = lines.length * lh + 30, by = H - 34 - bh, c = S.ctx;
    c.save(); c.globalAlpha = a;
    shape(rrPts(W / 2 - 800, by, 1600, bh, 16), { fill: '#FFFFFF', stroke: P.faint, lw: 2 });
    lines.forEach((ln, q) => T(ln, W / 2, by + 15 + lh * (q + 0.72), { size, weight: 500, color: P.ink, abs: true }));
    c.restore();
  }
  function marker() {
    if (!S.pen) return;
    const c = S.ctx, [x, y] = S.pen;
    c.save(); c.translate(x, y); c.rotate(AR() ? 0.55 : -0.55);
    c.fillStyle = 'rgba(11,31,59,0.16)'; c.fillRect(-2, 18, 34, 190);
    c.fillStyle = '#0B1F3B'; c.beginPath(); c.moveTo(-6, 0); c.lineTo(6, 0); c.lineTo(16, 40); c.lineTo(-16, 40); c.closePath(); c.fill();
    c.fillStyle = '#0A5ED7'; c.fillRect(-16, 40, 32, 150); c.fillStyle = '#F97316'; c.fillRect(-16, 150, 32, 16);
    c.fillStyle = '#FFFFFF'; c.globalAlpha = 0.25; c.fillRect(-11, 46, 6, 140); c.restore();
  }

  // ---------- the boards: drawing area x 110..1080, y 270..770 (English space) ----------
  const D = [];
  D[0] = G => {                                                       // intro: the garage is a hospital for cars
    logo(myLogo(), W / 2, 220, 210, G.at(0, 0, 1.4));
    T(L(S.data.scenes[0].title), 960, 420, { size: 76, weight: 800, kind: 'head', prog: G.at(0, 1.0, 1.6) });
    T(L(['From the first call to the gate', 'من أول اتصال إلى البوابة']), 960, 478, { size: 32, weight: 600, color: '#C2410C', prog: G.at(0, 2.4, 1.4) });
    const items = [['car', ['The car = the patient', 'السيارة = المريض']], ['card', ['The job card = its file', 'بطاقة العمل = ملفّها']], ['people', ['The team writes in it', 'الفريق يكتب فيها']]];
    items.forEach(([ic, lab], q) => {
      const x = 560 + q * 400, pr = G.at(1, 0.4 + q * G.v(1) / 4, 1.1);
      icon(ic, x, 600, 130, q === 0 ? P.blue : P.ink, pr);
      if (q === 0) icon('cross', x + 60, 548, 40, P.orange, pr);
      if (q === 2) icon('pen', x + 64, 560, 46, P.orange, pr);
      T(L(lab), x, 712, { size: 28, weight: 700, prog: k(pr, 0.4, 1) });
      if (q) arrow(x - 290, 600, x - 110, 600, pr, P.neutral);
    });
    const p2 = G.at(2, 0.2, 1.4);
    B(660, 752, 600, 76, { stroke: P.blue, lw: 3.6, prog: p2, r: 14 });
    T(L(["Ahmed's Toyota Camry 2022 · RUH 4821", 'كامري أحمد 2022 · RUH 4821']), 960, 802, { size: 30, weight: 700, color: P.deep, prog: k(p2, 0.3, 1) });
  };
  D[1] = G => {                                                       // the map: a board game of six squares
    panel(110, 290, 290, 440, L(['MENU', 'القائمة']), G.at(0, 0, 1));
    [['Dashboard', 'الرئيسية'], ['Workshop', 'الورشة'], ['Job journey', 'رحلة العمل'], ['Invoices', 'الفواتير']].forEach((m, q) => {
      const pr = G.at(0, 0.5 + q * 0.4, 0.7), hl = q === 2;
      if (hl) B(126, 370 + q * 80, 258, 58, { fill: P.orange, fa: 0.16, stroke: P.orange, lw: 3, prog: pr, r: 12 });
      T(L(m), q === 2 ? 170 : 146, 408 + q * 80, { size: 25, weight: hl ? 800 : 500, color: hl ? '#C2410C' : P.ink2, align: 'start', prog: pr });
    });
    const sq = [[460, 300], [660, 300], [860, 300], [860, 520], [660, 520], [460, 520]];
    sq.forEach(([x, y], s) => {
      const pr = G.at(1, 0.4 + s * G.v(1) / 8, 0.9);
      B(x, y, 170, 170, { fill: s === 0 ? P.orange : P.blue, fa: s === 0 ? 0.14 : 0.07, lw: 3.2, prog: pr, r: 14 });
      T(String(s + 1), x + 85, y + 64, { size: 46, weight: 800, kind: 'head', color: s === 0 ? '#C2410C' : P.blue, prog: pr });
      T(L(S.notes.rail[s]), x + 85, y + 128, { size: 22, weight: 700, prog: k(pr, 0.3, 1) });
      if (s) { const [px, py] = sq[s - 1]; arrow(px + (x > px ? 170 : x < px ? 0 : 85), py + (y > py ? 170 : 85), x + (x > px ? 0 : x < px ? 170 : 85), y + (y > py ? 0 : 85), pr, P.neutral, 2.6); }
      if (s) icon('lock', x + 140, y + 30, 40, P.ink2, G.at(2, 0.6 + s * 0.25, 0.6));
    });
    icon('car', 545, 284, 70, P.orange, G.at(2, 0.2, 1));
  };
  D[2] = G => {                                                       // booking
    icon('cal', 230, 400, 190, P.blue, G.at(0, 0, 1.2));
    R(262, 440, 30, { stroke: P.orange, lw: 3.6, prog: G.at(0, 0.8, 0.8) });
    panel(410, 290, 660, 470, L(['NEW BOOKING', 'حجز جديد']), G.at(0, 0.3, 1));
    field(440, 395, 290, L(['Customer', 'العميل']), L(['Ahmed', 'أحمد']), G.at(0, 1.2, 0.8), G.at(0, 1.8, 0.8));
    field(750, 395, 290, L(['Plate', 'اللوحة']), 'RUH 4821', G.at(0, 2.4, 0.8), G.at(0, 3.0, 0.8));
    field(440, 495, 600, L(['VIN · 17 characters', 'رقم الهيكل · 17 حرف']), '4T1B11HK3NU••••••', G.at(1, 0, 0.8), G.at(1, 0.6, 1.4));
    field(440, 595, 290, L(['Brand', 'الماركة']), 'Toyota Camry', G.at(1, 1.8, 0.6), G.at(1, 2.2, 0.8));
    field(750, 595, 290, L(['Year', 'سنة الصنع']), '2022', G.at(1, 1.8, 0.6), G.at(1, 2.6, 0.6));
    if (G.at(1, 2.2, 0.1) > 0) T('✦', 1060, 640, { size: 34, color: P.orange, prog: G.at(1, 2.4, 0.5) });
    pill(130, 560, 240, L(['Oil service', 'تغيير زيت']), P.blue, G.at(2, 0, 0.8));
    pill(130, 630, 240, L(['Sun · 10:30', 'الأحد · 10:30']), P.blue, G.at(2, 0.8, 0.8));
    btn(440, 690, 320, L(['Confirm booking', 'تأكيد الحجز']), G.at(2, 1.6, 0.8));
    stamp(920, 718, L(['Bay 2 held', 'المنصة 2 محجوزة']), G.at(2, 2.6, 0.8));
  };
  D[3] = G => {                                                       // the job card: the car's medical file
    btn(110, 300, 330, L(['+ New job card', '+ بطاقة عمل جديدة']), G.at(0, 0, 0.9), P.blue);
    icon('card', 280, 520, 300, P.ink, G.at(0, 0.8, 1.6));
    icon('car', 230, 512, 110, P.blue, G.at(0, 1.6, 1));
    T(L(["The car's file", 'ملف السيارة']), 280, 720, { size: 28, weight: 700, color: '#C2410C', prog: G.at(0, 2.2, 1) });
    [3, 2, 4, 5, 1, 2].forEach((n, s) => {
      const x = 500 + s * 95, pr = G.at(1, 0.3 + s * 0.35, 0.7);
      B(x, 300, 82, 100, { lw: 2.8, prog: pr, r: 12 });
      T(String(n), x + 41, 360, { size: 40, weight: 800, kind: 'head', color: n >= 4 ? '#C2410C' : P.blue, prog: pr });
      T(String(s + 1), x + 41, 392, { size: 18, weight: 600, color: P.muted, prog: pr });
    });
    const p2 = G.at(2, 0, 1.2);
    B(500, 470, 560, 200, { fill: P.blue, fa: 0.06, lw: 3.4, prog: p2, r: 18 });
    T('A3F8', 530, 530, { size: 36, weight: 800, kind: 'mono', color: P.blue, align: 'start', prog: p2 });
    T(L(["Ahmed · Toyota Camry 2022", 'أحمد · تويوتا كامري 2022']), 530, 582, { size: 26, weight: 600, align: 'start', prog: G.at(2, 0.6, 1) });
    T('RUH 4821', 530, 630, { size: 26, weight: 700, kind: 'mono', color: P.muted, align: 'start', prog: G.at(2, 1.0, 0.8) });
    const hp = G.at(2, 2.0, 0.6); if (hp > 0) line([[930, 700], [960, 640], [975, 690], [1000, 680], [930, 700]], { color: P.orange, w: 3.4, prog: hp });
  };
  D[4] = G => {                                                       // check-in
    icon('people', 200, 360, 150, P.blue, G.at(0, 0, 1));
    field(320, 315, 360, L(['Customer', 'العميل']), L(['Ahmed Al-Harbi', 'أحمد الحربي']), G.at(0, 0.6, 0.7), G.at(0, 1.2, 0.8));
    field(700, 315, 360, L(['Mobile', 'الجوال']), '05• ••• 4821', G.at(0, 1.6, 0.7), G.at(0, 2.2, 0.8));
    const p1 = G.at(1, 0, 1);
    B(130, 460, 380, 130, { fill: P.ink, fa: 0.06, lw: 3.4, prog: p1, r: 16 });
    T('48,210 km', 320, 545, { size: 52, weight: 800, kind: 'mono', color: P.ink, prog: G.at(1, 0.6, 1.2), abs: false });
    T(L(['Odometer · exactly as shown', 'العداد · بالضبط مثل الطبلون']), 320, 620, { size: 22, weight: 600, color: P.muted, prog: G.at(1, 1.0, 0.8) });
    icon('lock', 580, 525, 70, P.orange, G.at(1, 2.4, 0.8));
    T(L(['Lower than last time? Stop.', 'أقل من المرة الماضية؟ توقّف.']), 640, 512, { size: 25, weight: 700, color: '#C2410C', align: 'start', prog: G.at(1, 2.8, 1) });
    T(L(['A supervisor writes why.', 'المشرف يكتب السبب.']), 640, 552, { size: 25, weight: 500, align: 'start', prog: G.at(1, 3.6, 1) });
    const p2 = G.at(2, 0, 1);                                       // fuel, complaint, photos
    line(circPts(220, 740, 80, 24, Math.PI, Math.PI).map(([x, y]) => [x, y]), { w: 3.2, prog: p2 });
    line([[220, 740], [220 + 62 * Math.cos(-0.9), 740 + 62 * Math.sin(-0.9)]], { w: 3.6, color: P.orange, prog: G.at(2, 0.6, 0.6) });
    T('E', 152, 760, { size: 20, color: P.muted, prog: p2 }); T('F', 288, 760, { size: 20, color: P.muted, prog: p2 });
    say(360, 660, 400, L(['"Squeak when I brake"', '"صوت لما أدعس فرامل"']), G.at(2, 1.0, 1));
    icon('camera', 860, 690, 90, P.ink, G.at(2, 2.0, 0.8));
    for (let q = 0; q < 4; q++) B(930 + (q % 2) * 70, 640 + Math.floor(q / 2) * 60, 60, 48, { lw: 2.2, stroke: P.blue, prog: G.at(2, 2.6 + q * 0.3, 0.5), r: 6 });
  };
  D[5] = G => {                                                       // inspection: three colours (brand palette)
    [[['OK', 'سليم'], P.blue, true], [['Monitor', 'مراقبة'], P.orange, false], [['Needs repair', 'يحتاج إصلاح'], '#C2410C', true]].forEach(([lab, col, solid], q) => {
      const pr = G.at(0, 0.8 + q * 0.7, 0.8);
      R(200 + q * 200, 350, 50, { fill: col, fa: solid ? 0.85 : 0.12, stroke: col, lw: 3.6, prog: pr });
      T(L(lab), 200 + q * 200, 440, { size: 24, weight: 700, color: col, prog: k(pr, 0.3, 1) });
    });
    panel(110, 480, 960, 290, L(['CHECKLIST', 'قائمة الفحص']), G.at(1, 0, 0.9));
    [['Engine', 'المحرك'], ['Brakes', 'الفرامل'], ['Tyres', 'الإطارات'], ['Electrics', 'الكهرباء'], ['Fluids', 'السوائل'], ['Body', 'الهيكل']].forEach((g, q) => {
      const x = 150 + (q % 3) * 310, y = 600 + Math.floor(q / 3) * 80, pr = G.at(1, 0.6 + q * G.v(1) / 9, 0.6);
      const fail = q === 1;
      T(L(g), x, y, { size: 26, weight: 600, align: 'start', prog: pr });
      pill(x + 150, y - 34, 120, fail ? L(['Fail', 'فاشل']) : L(['Pass', 'ناجح']), fail ? '#C2410C' : P.blue, k(pr, 0.4, 1), true);
    });
    btn(700, 300, 330, L(['Submit inspection', 'إرسال الفحص']), G.at(2, 0.2, 0.8), P.blue);
    arrow(865, 370, 865, 440, G.at(2, 1.2, 0.6), P.orange);
    T(L(['Brakes → estimate', 'الفرامل ← عرض السعر']), 865, 470, { size: 24, weight: 700, color: '#C2410C', prog: G.at(2, 1.6, 0.8) });
  };
  D[6] = G => {                                                       // diagnosis: scanner, then the chain
    icon('car', 230, 370, 220, P.ink, G.at(0, 0, 1.2));
    icon('scanner', 470, 360, 120, P.blue, G.at(0, 0.8, 1));
    panel(580, 290, 490, 200, null, G.at(0, 1.4, 0.8));
    [['P0301', ['Misfire, cylinder 1', 'خلل احتراق، سلندر 1'], ['Critical', 'حرج'], '#C2410C'], ['P0420', ['Catalyst efficiency', 'كفاءة الدبة'], ['Advisory', 'تنبيه'], P.blue]].forEach(([code, d, lv, col], q) => {
      const y = 350 + q * 80, pr = G.at(0, 2.0 + q * 1.2, 0.9);
      T(code, 610, y, { size: 26, weight: 700, kind: 'mono', align: 'start', prog: pr });
      T(L(d), 610, y + 32, { size: 20, weight: 500, color: P.muted, align: 'start', prog: pr });
      pill(910, y - 32, 140, L(lv), col, k(pr, 0.4, 1), q === 0);
    });
    [[['Reception', 'الاستقبال'], 'people'], [['Parts price', 'تسعير القطع'], 'card'], [['Labour time', 'وقت العمالة'], 'wrench'], [['Customer', 'العميل'], 'phone']].forEach(([lab, ic], q) => {
      const x = 200 + q * 260, pr = G.at(1, 0.3 + q * G.v(1) / 6, 0.9);
      R(x, 640, 66, { fill: q === 3 ? P.orange : P.blue, fa: 0.1, stroke: q === 3 ? P.orange : P.blue, lw: 3.2, prog: pr });
      icon(ic, x, 640, 70, P.ink, k(pr, 0.3, 1));
      T(L(lab), x, 740, { size: 24, weight: 700, prog: k(pr, 0.4, 1) });
      if (q) arrow(x - 186, 640, x - 76, 640, pr, P.neutral);
    });
  };
  D[7] = G => {                                                       // the estimate (illustrative prices)
    panel(110, 290, 600, 480, L(['ESTIMATE · A3F8', 'عرض سعر · A3F8']), G.at(0, 0, 1));
    const row = (y, a, b, pr, bold) => { T(a, 140, y, { size: 26, weight: bold ? 800 : 500, align: 'start', prog: pr }); T(b, 680, y, { size: 26, weight: bold ? 800 : 600, kind: 'mono', align: 'end', color: bold ? '#C2410C' : P.ink, prog: pr }); };
    row(400, L(['Brake pads × 1', 'فحمات فرامل × 1']), '320.00', G.at(0, 1.4, 0.9));
    row(450, L(['Oil filter × 1', 'فلتر زيت × 1']), '45.00', G.at(0, 2.4, 0.9));
    row(500, L(['Labour · 2 h', 'عمالة · ساعتين']), '300.00', G.at(1, 0, 0.9));
    line([[140, 530], [680, 530]], { color: P.faint, w: 2.4, prog: G.at(1, 0.8, 0.6) });
    row(570, L(['VAT 15% · automatic', 'ضريبة 15% · تلقائي']), '99.75', G.at(1, 1.4, 0.9));
    row(630, L(['Total · SAR', 'الإجمالي · ريال']), '764.75', G.at(1, 2.6, 1), true);
    icon('wrench', 900, 400, 120, P.ink2, G.at(0, 0.2, 1));
    icon('x', 900, 400, 160, P.orange, G.at(0, 0.8, 0.6));
    T(L(['Price first, spanner second', 'السعر أول، المفتاح بعدين']), 900, 500, { size: 24, weight: 700, color: '#C2410C', prog: G.at(0, 1.2, 1) });
    btn(140, 680, 420, L(['Preview customer approval', 'معاينة اعتماد العميل']), G.at(2, 0, 0.8), P.blue);
    icon('phone', 900, 640, 180, P.ink, G.at(2, 1.0, 1));
    arrow(580, 709, 830, 660, G.at(2, 1.6, 0.8), P.orange);
  };
  D[8] = G => {                                                       // approval: no yes, no work
    icon('phone', 220, 440, 260, P.ink, G.at(0, 0, 1));
    T(L(['Secure link', 'رابط آمن']), 220, 390, { size: 22, weight: 700, color: P.blue, prog: G.at(0, 0.8, 0.6) });
    icon('check', 220, 460, 90, P.blue, G.at(0, 1.4, 0.8));
    stamp(470, 360, L(['Approved', 'تمت الموافقة']), G.at(0, 1.8, 0.8));
    B(370, 470, 330, 100, { lw: 2.8, prog: G.at(0, G.v(0) * 0.55, 0.9), r: 14 });
    T(L(['Declined work', 'المهام المرفوضة']), 535, 515, { size: 24, weight: 700, prog: G.at(0, G.v(0) * 0.55 + 0.4, 0.8) });
    T(L(['follow up later', 'تابعها بعدين']), 535, 552, { size: 20, color: P.muted, prog: G.at(0, G.v(0) * 0.55 + 0.8, 0.8) });
    icon('people', 840, 360, 130, P.blue, G.at(1, 0, 1));
    T(L(['Manager · Approvals', 'المدير · الاعتمادات']), 840, 460, { size: 23, weight: 700, prog: G.at(1, 0.6, 0.8) });
    const p = G.at(1, G.v(1) * 0.5, 1);
    B(130, 620, 940, 140, { stroke: P.orange, lw: 3.6, prog: p, r: 18 });
    icon('lock', 210, 690, 70, P.orange, p);
    T(L(['Golden rule', 'قاعدة ذهبية']), 290, 672, { size: 24, weight: 800, color: '#C2410C', align: 'start', kind: 'head', prog: k(p, 0.3, 1) });
    T(L(['You can never approve your own estimate.', 'ما تقدر أبداً تعتمد عرض سعر أنت كتبته.']), 290, 718, { size: 28, weight: 700, align: 'start', prog: k(p, 0.5, 1) });
  };
  D[9] = G => {                                                       // pick the technician
    [[['Khalid', 'خالد'], ['Engine', 'محرك'], 0.7], [['Omar', 'عمر'], ['Electrical', 'كهرباء'], 0.35], [['Saeed', 'سعيد'], ['Brakes', 'فرامل'], 0.5]].forEach(([nm, sk, busy], q) => {
      const x = 130 + q * 320, pr = G.at(0, 0.4 + q * 0.9, 1), pick = q === 1;
      B(x, 300, 290, 280, { fill: pick ? P.orange : '#FFFFFF', fa: 0.08, stroke: pick && G.j >= 1 ? P.orange : P.ink, lw: pick && G.j >= 1 ? 4.2 : 3, prog: pr, r: 18 });
      icon('people', x + 145, 370, 90, P.blue, pr);
      T(L(nm), x + 145, 460, { size: 28, weight: 800, prog: k(pr, 0.3, 1) });
      pill(x + 70, 478, 150, L(sk), P.blue, k(pr, 0.5, 1));
      line([[x + 30, 556], [x + 260, 556]], { color: P.faint, w: 10, prog: k(pr, 0.6, 1) });
      line([[x + 30, 556], [x + 30 + 230 * busy, 556]], { color: busy > 0.6 ? P.orange : P.blue, w: 10, prog: k(pr, 0.7, 1) });
    });
    btn(130, 640, 290, L(['Assign job', 'تعيين عمل']), G.at(1, 0, 0.8));
    arrow(440, 669, 600, 669, G.at(1, 1.0, 0.6), P.orange);
    B(620, 620, 300, 130, { lw: 3, prog: G.at(1, 1.6, 0.8), r: 16 });
    T(L(['Omar · A3F8', 'عمر · A3F8']), 770, 680, { size: 26, weight: 700, prog: G.at(1, 2.2, 0.8) });
    T(L(['on his screen now', 'على شاشته الآن']), 770, 720, { size: 21, color: P.muted, prog: G.at(1, 2.6, 0.8) });
    icon('bell', 980, 650, 70, P.orange, G.at(1, 2.8, 0.6));
  };
  D[10] = G => {                                                      // the repair on the job card
    panel(110, 290, 960, 200, L(['JOB CARD · A3F8', 'بطاقة عمل · A3F8']), G.at(0, 0, 0.9));
    [[['Customer', 'العميل'], ['Ahmed', 'أحمد']], [['Car', 'السيارة'], ['Camry 2022', 'كامري 2022']], [['Plate', 'اللوحة'], ['RUH 4821', 'RUH 4821']], [['Priority', 'الأولوية'], ['Normal', 'عادية']], [['Stage', 'المحطة'], ['Repair', 'الإصلاح']]].forEach(([a, b], q) => {
      const x = 140 + q * 186, pr = G.at(0, 0.8 + q * G.v(0) / 7, 0.7);
      T(L(a), x, 400, { size: 20, weight: 600, color: P.muted, align: 'start', prog: pr });
      T(L(b), x, 445, { size: 25, weight: 700, color: q === 4 ? '#C2410C' : P.ink, align: 'start', prog: pr });
    });
    icon('wrench', 200, 600, 120, P.ink, G.at(1, 0, 0.9));
    [[['Brake pads, front', 'فحمات أمامية'], '12 mo'], [['Oil filter', 'فلتر زيت'], '6 mo']].forEach(([nm, wr], q) => {
      const y = 570 + q * 64, pr = G.at(1, 0.6 + q * 1.2, 0.8);
      T(L(nm), 300, y, { size: 26, weight: 600, align: 'start', prog: pr });
      icon('shield', 620, y - 9, 40, P.blue, G.at(1, G.v(1) * 0.6 + q * 0.4, 0.6));
      T(L([`warranty ${wr}`, `ضمان ${wr.replace('mo', 'شهر')}`]), 652, y, { size: 21, weight: 600, color: P.blue, align: 'start', prog: G.at(1, G.v(1) * 0.6 + q * 0.4, 0.8) });
    });
    say(300, 680, 380, L(['Note: pads were 2 mm', 'ملاحظة: الفحمات 2 ملم']), G.at(1, 2.6, 0.9));
    btn(820, 560, 230, L(['Advance', 'تقديم']), G.at(2, 0, 0.8), P.blue);
    arrow(935, 630, 935, 720, G.at(2, 1.0, 0.7), P.orange);
    T(L(['→ Quality check', '← فحص الجودة']), 935, 752, { size: 24, weight: 700, color: '#C2410C', prog: G.at(2, 1.6, 0.8) });
  };
  D[11] = G => {                                                      // quality check: a second pair of eyes
    panel(110, 290, 560, 470, L(['QC CHECKLIST', 'قائمة الجودة']), G.at(0, 0, 0.9));
    [['Repair verified', 'الإصلاح تم'], ['Fluids topped up', 'السوائل معبّاة'], ['Test drive', 'تجربة القيادة'], ['Cleaned', 'النظافة'], ['Documents ready', 'الأوراق جاهزة']].forEach((it, q) => {
      const pr = G.at(0, 0.8 + q * G.v(0) / 7, 0.6);
      chk(150, 410 + q * 70, L(it), pr, k(pr, 0.6, 1));
    });
    icon('magnifier', 820, 360, 120, P.blue, G.at(0, 0.3, 1));
    T(L(['Second person', 'شخص ثاني']), 820, 460, { size: 24, weight: 700, prog: G.at(0, 1.0, 0.8) });
    const p = G.at(1, 0, 0.9);
    icon('people', 760, 590, 100, P.ink2, p);
    T(L(['Repair tech', 'فني الإصلاح']), 760, 680, { size: 22, weight: 600, color: P.muted, prog: p });
    icon('lock', 760, 730, 50, P.orange, G.at(1, G.v(1) * 0.55, 0.7));
    icon('people', 960, 590, 100, P.blue, G.at(1, 0.6, 0.9));
    btn(870, 650, 190, L(['Approve QC', 'اعتماد الجودة']), G.at(1, 1.2, 0.8), P.blue);
    icon('x', 760, 590, 120, P.orange, G.at(1, G.v(1) * 0.6, 0.6));
  };
  D[12] = G => {                                                      // delivery
    panel(110, 290, 560, 470, L(['DELIVERY', 'التسليم']), G.at(0, 0, 0.9));
    [['Customer notified', 'تم إبلاغ العميل'], ['Keys returned', 'المفاتيح رجعت'], ['Documents ready', 'الأوراق جاهزة'], ['Invoice attached', 'الفاتورة مرفقة'], ['Car cleaned', 'السيارة نظيفة']].forEach((it, q) => {
      const pr = G.at(0, 0.8 + q * G.v(0) / 7, 0.6);
      chk(150, 410 + q * 70, L(it), pr, k(pr, 0.6, 1));
    });
    B(730, 290, 340, 200, { lw: 3, prog: G.at(1, 0, 0.8), r: 16 });
    const sig = []; for (let q = 0; q <= 40; q++) { const u = q / 40; sig.push([760 + u * 280, 400 + Math.sin(u * 15) * 26 * (1 - u * 0.4) + Math.sin(u * 37) * 8]); }
    line(sig, { color: P.blue, w: 3.4, prog: G.at(1, 0.8, 1.4) });
    T(L(['Customer signature', 'توقيع العميل']), 900, 470, { size: 20, color: P.muted, prog: G.at(1, 0.4, 0.8) });
    field(730, 540, 340, L(['Odometer out', 'العداد عند الخروج']), '48,236 km', G.at(1, 2.2, 0.7), G.at(1, 2.8, 0.8));
    btn(730, 680, 340, L(['Complete delivery', 'تسليم المركبة']), G.at(2, 0, 0.8));
    icon('key', 1000, 260, 60, P.orange, G.at(2, 1.2, 0.6));
  };
  D[13] = G => {                                                      // invoice and payment
    icon('card', 210, 400, 200, P.ink2, G.at(0, 0, 1));
    T(L(['Approved estimate', 'عرض السعر المعتمد']), 210, 510, { size: 22, weight: 700, prog: G.at(0, 0.6, 0.8) });
    arrow(330, 400, 470, 400, G.at(0, 1.2, 0.6), P.orange);
    panel(500, 290, 400, 280, L(['TAX INVOICE', 'فاتورة ضريبية']), G.at(0, 1.6, 0.9));
    T('ZATCA', 530, 400, { size: 30, weight: 800, kind: 'head', color: P.blue, align: 'start', prog: G.at(0, 2.4, 0.7) });
    T(L(['VAT 15%', 'ضريبة 15%']), 530, 450, { size: 24, weight: 600, align: 'start', prog: G.at(0, 3.0, 0.7) });
    T('764.75 SAR', 530, 520, { size: 28, weight: 800, kind: 'mono', align: 'start', color: '#C2410C', prog: G.at(0, 3.6, 0.8) });
    icon('qr', 820, 470, 120, P.ink, G.at(0, 3.0, 1));
    [[['Unpaid', 'غير مدفوع'], P.neutral, false], [['Partly paid', 'جزئي'], P.blue, false], [['Overdue', 'متأخرة'], '#C2410C', false], [['Paid', 'مدفوع'], P.blue, true]].forEach(([lab, col, solid], q) => {
      pill(130 + q * 240, 620, 210, L(lab), col, G.at(1, 0.3 + q * 0.8, 0.7), solid);
    });
    btn(130, 700, 330, L(['Record payment', 'تسجيل دفعة']), G.at(1, G.v(1) * 0.6, 0.8), P.blue);
  };
  D[14] = G => {                                                      // the gate pass
    pill(130, 330, 180, L(['Paid', 'مدفوعة']), P.blue, G.at(0, 0.6, 0.7), true);
    arrow(330, 355, 420, 355, G.at(0, 1.2, 0.5), P.orange);
    B(440, 290, 330, 200, { fill: P.blue, fa: 0.06, lw: 3.4, prog: G.at(0, 1.4, 0.9), r: 18 });
    T(L(['GATE PASS', 'تصريح خروج']), 520, 345, { size: 24, weight: 800, kind: 'mono', align: 'start', prog: G.at(0, 1.8, 0.7) });
    T('RUH 4821', 520, 390, { size: 24, weight: 700, kind: 'mono', color: P.muted, align: 'start', prog: G.at(0, 2.1, 0.7) });
    icon('qr', 480, 440, 60, P.ink, G.at(0, 2.2, 0.8));
    const bp = G.at(0, G.v(0) * 0.6, 1);
    line([[860, 500], [860, 390]], { w: 6, prog: G.at(0, 2.6, 0.6) });
    const ang = -1.2 * bp;
    line([[860, 400], [860 + 170 * Math.cos(ang), 400 + 170 * Math.sin(ang)]], { w: 8, color: P.orange, prog: G.at(0, 2.8, 0.5) });
    icon('people', 960, 450, 90, P.ink2, G.at(0, 2.6, 0.8));
    btn(760, 530, 310, L(['Release vehicle', 'الإفراج عن المركبة']), G.at(0, G.v(0) * 0.7, 0.8), P.blue);
    const p = G.at(1, 0, 1);
    T('1×', 300, 700, { size: 120, weight: 800, kind: 'head', color: '#C2410C', prog: p });
    icon('qr', 560, 680, 90, P.ink, G.at(1, 0.6, 0.6)); icon('check', 640, 680, 60, P.blue, G.at(1, 1.0, 0.5));
    icon('qr', 800, 680, 90, P.neutral, G.at(1, 1.4, 0.6)); icon('x', 880, 680, 60, P.orange, G.at(1, 1.8, 0.5));
  };
  D[15] = G => {                                                      // outro: the chain and the golden rules
    const chain = S.data.scenes[15].chain, n = chain.length;
    chain.forEach((w, q) => {
      const row = q < 6 ? 0 : 1, col = row ? q - 6 : q, x = 150 + col * 275 + (row ? 137 : 0), y = 300 + row * 140;
      const pr = G.at(0, 0.3 + q * (G.v(0) - 0.6) / n, 0.7);
      B(x, y, 220, 84, { fill: q === n - 1 ? P.orange : P.blue, fa: 0.1, stroke: q === n - 1 ? P.orange : P.blue, lw: 3.2, prog: pr, r: 42 });
      T(L(w), x + 110, y + 53, { size: 28, weight: 800, prog: k(pr, 0.3, 1) });
      if (col) arrow(x - 52, y + 42, x - 8, y + 42, pr, P.neutral, 2.6);
      else if (row) line([[150 + 5 * 275 + 110, 384], [150 + 5 * 275 + 110, 410], [x + 110, 410], [x + 110, y]], { color: P.neutral, w: 2.6, prog: pr });
    });
    S.data.scenes[15].rules.forEach((r, q) => {
      const x = 130 + q * 560, pr = G.at(1, 0.8 + q * (G.v(1) - 2) / 3.4, 0.9);
      B(x, 560, 520, 190, { fill: '#FFFFFF', stroke: P.orange, lw: 3.6, prog: pr, r: 20 });
      R(x + 58, 620, 30, { fill: P.orange, fa: 0.9, stroke: P.orange, prog: pr });
      T(String(q + 1), x + 58, 632, { size: 30, weight: 800, kind: 'head', color: '#FFFFFF', prog: k(pr, 0.4, 1) });
      wrap(L(r), 380, 27, 700).slice(0, 3).forEach((ln, z) => T(ln, x + 110, 618 + z * 40, { size: 27, weight: 700, align: 'start', prog: k(pr, 0.3 + z * 0.2, 1) }));
    });
  };

  // ---------- frame ----------
  function total() { return TM().total; }
  function renderFrame(tg) {
    const c = S.ctx; S.pen = null; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
    tg = Math.min(tg, total() - 0.001);
    const loc = locate(tg), G = makeG(tg, loc), sc = S.data.scenes[loc.i];
    background();
    if (sc.kind === 'shot' || loc.i === 15) header(G, sc);
    if (sc.kind === 'shot') { notesCol(G); rail(G); }
    D[loc.i](G);
    caption(G);
    marker();
    const last = loc.i === S.data.scenes.length - 1;
    let cover = loc.i === 0 ? 1 - eio(G.k(0, 0.8)) : 0;
    if (last) cover = Math.max(cover, k(tg, total() - 1.4, total() - 0.2));
    if (cover > 0) { c.save(); c.globalAlpha = cover; c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, W, H); c.restore(); }
    if (loc.i > 0 && loc.t < 0.5) {                                   // eraser wipe between scenes
      const u = eio(loc.t / 0.5), ex = AR() ? W - u * (W + 300) : u * (W + 300) - 300;
      c.save(); c.fillStyle = '#FFFFFF'; if (AR()) c.fillRect(0, 0, ex + 150, H); else c.fillRect(ex + 150, 0, W, H);
      c.fillStyle = '#1E3A5F'; c.fillRect(ex, 0, 150, H); c.fillStyle = '#F97316'; c.fillRect(ex + (AR() ? 130 : 0), 0, 20, H); c.restore();
    }
  }
  async function init(canvas, data, notes, timing, logoSrc) {
    S.ctx = canvas.getContext('2d'); S.data = data; S.notes = notes; S.timing = timing;
    await Promise.all(Object.entries(logoSrc).map(([key, src]) => new Promise(res => { const im = new Image(); im.onload = () => { S.logos[key] = im; res(); }; im.onerror = res; im.src = src; })));
    const faces = ['800 60px Montserrat', '700 30px Inter', '500 30px Inter', '700 30px "Noto Sans Arabic"', '500 30px "Noto Sans Arabic"', '800 30px "Noto Sans Arabic"', '700 30px "JetBrains Mono"'];
    try { await Promise.all(faces.map(f => document.fonts.load(f, 'Aa سلس 1'))); } catch (e) { /* system faces */ }
  }
  window.WB = { init, renderFrame, total, locate, set: o => Object.assign(S, o), get state() { return S; } };
})();
