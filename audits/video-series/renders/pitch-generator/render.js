/* SALIS AUTO pitch animatic — one canvas renderer for the page and the video capture.
   window.SALIS.renderFrame(t) draws the 1920×1080 frame at time t (seconds).
   Two looks share every scene: 'brand' (navy command deck) and 'wb' (whiteboard, marker draw-on). */
(function () {
  let W = 1920, H = 1080;                          // 1080×1920 while rendering the 9:16 cut
  const PAL = {
    brand: { bg: '#0B1F3B', bg2: '#07152A', ink: '#FFFFFF', ink2: '#E6EAF0', muted: '#9BA4B0', faint: '#173963',
      raised: '#1E3A5F', card: '#0F2747', blue: '#0A5ED7', bright: '#0BB3FF', orange: '#F97316', neutral: '#94A3B8',
      paper: '#C8CED8', paperInk: '#5B6472', board: '#122A48' },
    wb: { bg: '#FFFFFF', bg2: '#F3F6FA', ink: '#0B1F3B', ink2: '#1E3A5F', muted: '#5B6472', faint: '#D7E5FA',
      raised: '#EEF3FA', card: '#FFFFFF', blue: '#0A5ED7', bright: '#0952C0', orange: '#F97316', neutral: '#94A3B8',
      paper: '#FFFFFF', paperInk: '#94A3B8', board: '#FFFFFF' },
  };
  const S = {
    lang: 'en', style: 'brand', data: null, timing: null, logos: {}, captions: true,
    ctx: null, P: PAL.brand, WB: false, pen: null, grain: null, portrait: false, cut: null,
  };

  // ---------- math ----------
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const k = (t, a, b) => clamp((t - a) / (b - a));
  const eo = x => 1 - Math.pow(1 - clamp(x), 3);
  const eio = x => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const back = x => { x = clamp(x); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const lerp = (a, b, u) => a + (b - a) * u;
  const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const AR = () => S.lang === 'ar';
  const mx = x => (AR() ? W - x : x);             // mirror a layout x for right-to-left
  const L = pair => (AR() ? pair[1] : pair[0]);
  const hasAr = s => /[؀-ۿ]/.test(s);

  // ---------- drawing primitives (crisp in brand, marker-rough + draw-on in whiteboard) ----------
  function roughen(pts, seed, amp) {
    const out = []; let s = seed;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 26));
      for (let j = 0; j < n; j++) {
        const u = j / n;
        out.push([lerp(ax, bx, u) + (hash(s++) - 0.5) * amp, lerp(ay, by, u) + (hash(s++) - 0.5) * amp]);
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }
  function partial(pts, prog) {
    if (prog >= 1) return { pts, head: null };
    const segs = []; let total = 0;
    for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); segs.push(l); total += l; }
    let left = total * prog; const out = [pts[0]];
    for (let i = 0; i < segs.length; i++) {
      if (left >= segs[i]) { out.push(pts[i + 1]); left -= segs[i]; continue; }
      const u = segs[i] ? left / segs[i] : 0;
      const p = [lerp(pts[i][0], pts[i + 1][0], u), lerp(pts[i][1], pts[i + 1][1], u)];
      out.push(p); return { pts: out, head: p };
    }
    return { pts: out, head: out[out.length - 1] };
  }
  function trace(pts) { const c = S.ctx; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); }
  function toScreen(x, y) { const m = S.ctx.getTransform(); return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]; }

  function stroke(pts, o = {}) {
    const prog = o.prog ?? 1; if (prog <= 0) return;
    const c = S.ctx, w = o.w ?? 3, color = o.color ?? S.P.ink;
    if (o.close) pts = pts.concat([pts[0]]);
    c.save(); c.globalAlpha *= o.alpha ?? 1; c.strokeStyle = color; c.lineCap = 'round'; c.lineJoin = 'round';
    if (S.WB) {
      const seed = o.seed ?? 7;
      for (let pass = 0; pass < 2; pass++) {
        const r = partial(roughen(pts, seed + pass * 97, pass ? 2.6 : 1.6), prog);
        c.lineWidth = w * (pass ? 0.7 : 1.1); c.globalAlpha *= pass ? 0.55 : 1;
        trace(r.pts); c.stroke();
        if (r.head && !pass) S.pen = toScreen(r.head[0], r.head[1]);
      }
    } else {
      if (o.glow) { c.shadowColor = color; c.shadowBlur = o.glow; }
      c.lineWidth = w; trace(partial(pts, prog).pts); c.stroke();
    }
    c.restore();
  }
  function fill(pts, color, alpha = 1) {
    const c = S.ctx; c.save(); c.globalAlpha *= alpha; c.fillStyle = color;
    trace(S.WB ? roughen(pts, 3, 1.2) : pts); c.closePath(); c.fill(); c.restore();
  }
  function rrPts(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2); const pts = [];
    const arc = (cx, cy, a0) => { for (let i = 0; i <= 6; i++) { const a = a0 + (i / 6) * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
    arc(x + w - r, y + r, -Math.PI / 2); arc(x + w - r, y + h - r, 0); arc(x + r, y + h - r, Math.PI / 2); arc(x + r, y + r, Math.PI);
    return pts;
  }
  function circPts(cx, cy, r, n = 56, a0 = -Math.PI / 2, sweep = Math.PI * 2) {
    const pts = []; for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * sweep; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return pts;
  }
  // A shape: in brand it fades/rises in; in whiteboard its outline is drawn, then a light marker tint fills it.
  function shape(pts, o = {}) {
    const prog = o.prog ?? 1; if (prog <= 0) return;
    const c = S.ctx; c.save(); c.globalAlpha *= o.alpha ?? 1;
    if (S.WB) {
      if (o.fill === '#FFFFFF') fill(pts, '#FFFFFF', 1);                 // paper-white shapes occlude what's behind
      else if (o.fill && o.fill !== 'none') fill(pts, o.wbFill ?? o.fill, (o.wbFillAlpha ?? 0.14) * k(prog, 0.55, 1));
      stroke(pts, { color: o.stroke ?? S.P.ink, w: o.lw ?? 3.2, prog: Math.min(1, prog * 1.25), close: true, seed: o.seed });
    } else {
      c.globalAlpha *= eo(prog);
      if (o.shadow) { c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = o.shadow; c.shadowOffsetY = o.shadow / 3; }
      if (o.fill && o.fill !== 'none') fill(pts, o.fill);
      c.shadowColor = 'transparent';
      if (o.stroke) stroke(pts, { color: o.stroke, w: o.lw ?? 2, close: true, glow: o.glow });
    }
    c.restore();
  }
  const box = (x, y, w, h, o = {}) => shape(rrPts(x, y, w, h, o.r ?? 18), o);
  const ring = (cx, cy, r, o = {}) => shape(circPts(cx, cy, r), o);

  function font(size, weight, kind, s) {
    const fam = hasAr(s) ? '"Noto Sans Arabic", "Segoe UI", sans-serif'
      : kind === 'mono' ? '"JetBrains Mono", ui-monospace, monospace'
      : kind === 'head' ? 'Montserrat, Inter, "Segoe UI", sans-serif' : 'Inter, "Segoe UI", sans-serif';
    return `${weight} ${size}px ${fam}`;
  }
  // Text: brand fades and rises; whiteboard is "written" with a wipe in the reading direction.
  function text(s, x, y, o = {}) {
    const prog = o.prog ?? 1; if (prog <= 0 || !s) return;
    const c = S.ctx, size = o.size ?? 40, rtl = hasAr(s);
    c.save(); c.globalAlpha *= o.alpha ?? 1;
    c.font = font(size, o.weight ?? 600, o.kind ?? 'body', s);
    c.direction = rtl ? 'rtl' : 'ltr'; c.textAlign = o.align ?? 'center'; c.textBaseline = 'alphabetic';
    if ('letterSpacing' in c) c.letterSpacing = (o.track ?? 0) + 'px';
    c.fillStyle = o.color ?? S.P.ink;
    if (S.WB && prog < 1) {
      const w = c.measureText(s).width, al = c.textAlign;
      const x0 = al === 'center' ? x - w / 2 : al === 'right' ? x - w : x;
      const cw = w * prog, cx0 = rtl ? x0 + w - cw : x0;
      c.beginPath(); c.rect(cx0 - 4, y - size * 1.2, cw + 8, size * 1.7); c.clip();
      S.pen = toScreen(rtl ? cx0 : cx0 + cw, y - size * 0.3);
    } else if (!S.WB) {
      c.globalAlpha *= eo(prog); y += (1 - eo(prog)) * size * 0.35;
    }
    if (o.glow && !S.WB) { c.shadowColor = o.color; c.shadowBlur = o.glow; }
    c.fillText(s, x, y);
    c.restore();
  }
  function wrap(s, maxW, size, weight = 500, kind = 'body') {
    const c = S.ctx; c.save(); c.font = font(size, weight, kind, s);
    const words = s.split(' '), lines = []; let line = '';
    for (const wd of words) { const tt = line ? line + ' ' + wd : wd; if (c.measureText(tt).width > maxW && line) { lines.push(line); line = wd; } else line = tt; }
    if (line) lines.push(line); c.restore(); return lines;
  }
  function logo(which, cx, cy, size, prog = 1, alpha = 1) {
    const img = S.logos[which]; if (!img || prog <= 0) return;
    const c = S.ctx; c.save(); c.globalAlpha *= alpha;
    if (S.WB) { c.beginPath(); const cw = size * prog; c.rect(AR() ? cx + size / 2 - cw : cx - size / 2, cy - size / 2, cw, size); c.clip(); if (prog < 1) S.pen = toScreen(AR() ? cx + size / 2 - cw : cx - size / 2 + cw, cy); }
    else { c.globalAlpha *= eo(prog); const s = 0.92 + 0.08 * eo(prog); c.translate(cx, cy); c.scale(s, s); c.translate(-cx, -cy); }
    c.drawImage(img, cx - size / 2, cy - size / 2, size, size); c.restore();
  }
  const mainLogo = () => (S.WB ? (AR() ? 'arLight' : 'enLight') : (AR() ? 'arDark' : 'enDark'));

  // ---------- small icon glyphs (stroked, so they draw on in whiteboard) ----------
  function icon(kind, cx, cy, s, color, prog = 1) {
    const o = { color, w: Math.max(2.5, s * 0.07), prog, seed: Math.round(cx + cy) };
    const P = (arr) => arr.map(([x, y]) => [cx + x * s, cy + y * s]);
    switch (kind) {
      case 'box': stroke(P([[-.4, -.1], [0, -.3], [.4, -.1], [.4, .3], [0, .5], [-.4, .3], [-.4, -.1], [0, .1], [.4, -.1]]), o); stroke(P([[0, .1], [0, .5]]), o); break;
      case 'wrench': stroke(P([[-.42, .42], [.12, -.12]]), { ...o, w: o.w * 1.6 }); stroke(circPts(cx + .2 * s, cy - .2 * s, .2 * s, 20, 0.6, 5.2), o); break;
      case 'card': stroke(rrPts(cx - .45 * s, cy - .3 * s, .9 * s, .6 * s, .08 * s), { ...o, close: true }); stroke(P([[-.45, -.1], [.45, -.1]]), o); stroke(P([[-.3, .15], [-.05, .15]]), o); break;
      case 'chat': stroke(rrPts(cx - .45 * s, cy - .35 * s, .9 * s, .6 * s, .18 * s), { ...o, close: true }); stroke(P([[-.2, .25], [-.3, .45], [0, .25]]), o); break;
      case 'pulse': stroke(P([[-.5, .05], [-.2, .05], [-.1, -.3], [.05, .35], [.15, .05], [.5, .05]]), o); break;
      case 'shield': stroke(P([[0, -.45], [.38, -.3], [.34, .12], [0, .45], [-.34, .12], [-.38, -.3], [0, -.45]]), o); stroke(P([[-.15, 0], [-.03, .13], [.18, -.12]]), o); break;
      case 'car': stroke(P([[-.45, .15], [-.45, -.02], [-.25, -.05], [-.12, -.25], [.2, -.25], [.32, -.05], [.45, 0], [.45, .15], [-.45, .15]]), o); stroke(circPts(cx - .25 * s, cy + .18 * s, .1 * s, 14), o); stroke(circPts(cx + .25 * s, cy + .18 * s, .1 * s, 14), o); break;
      case 'doc': stroke(P([[-.3, -.42], [.15, -.42], [.3, -.27], [.3, .42], [-.3, .42], [-.3, -.42]]), o); stroke(P([[-.15, -.1], [.15, -.1]]), o); stroke(P([[-.15, .1], [.15, .1]]), o); break;
      case 'check': stroke(P([[-.3, 0], [-.08, .22], [.32, -.22]]), { ...o, w: o.w * 1.3 }); break;
      case 'loop': stroke(circPts(cx, cy, .35 * s, 30, -1.2, 5.4), o); stroke(P([[.08, -.46], [.2, -.33], [.04, -.22]]), o); break;
      case 'people': stroke(circPts(cx, cy - .18 * s, .16 * s, 16), o); stroke(P([[-.32, .42], [-.28, .14], [0, .04], [.28, .14], [.32, .42]]), o); break;
      case 'key': stroke(circPts(cx - .2 * s, cy, .18 * s, 16), o); stroke(P([[-.02, 0], [.45, 0], [.45, .14]]), o); stroke(P([[.28, 0], [.28, .12]]), o); break;
    }
  }

  // ---------- frame chrome ----------
  function background(sceneIdx, t) {
    const c = S.ctx, P = S.P;
    if (S.WB) {
      c.fillStyle = P.bg; c.fillRect(0, 0, W, H);
      const g = c.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, H * 1.05);
      g.addColorStop(0, 'rgba(11,31,59,0)'); g.addColorStop(1, 'rgba(11,31,59,0.07)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.save(); c.globalAlpha = 0.022; c.fillStyle = P.ink2;         // faint eraser ghosts: a used board
      for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(hash(i) * W, hash(i + 9) * H, 160 + hash(i + 3) * 200, 26 + hash(i + 5) * 30, hash(i + 7) - 0.5, 0, Math.PI * 2); c.fill(); }
      c.restore();
      return;
    }
    const g = c.createLinearGradient(0, 0, W * 0.4, H); g.addColorStop(0, P.bg); g.addColorStop(1, P.bg2);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const problem = sceneIdx < 3;
    const glow = c.createRadialGradient(W * 0.78, H * 0.12, 0, W * 0.78, H * 0.12, H * 0.9);
    glow.addColorStop(0, problem ? 'rgba(148,163,184,0.10)' : 'rgba(10,94,215,0.28)'); glow.addColorStop(1, 'rgba(10,94,215,0)');
    c.fillStyle = glow; c.fillRect(0, 0, W, H);
    if (!problem) {                                                // command-deck dot grid
      c.save(); c.fillStyle = P.faint; c.globalAlpha = 0.9;
      for (let x = 60; x < W; x += 60) for (let y = 60; y < H; y += 60) c.fillRect(x - 1, y - 1, 2, 2);
      c.restore();
    }
  }
  function grain(t, amount) {
    if (S.WB || !S.grain) return;
    const c = S.ctx; c.save(); c.globalAlpha = amount; c.globalCompositeOperation = 'overlay';
    const ox = Math.floor(hash(Math.floor(t * 24)) * 256), oy = Math.floor(hash(Math.floor(t * 24) + 5) * 256);
    c.translate(-ox, -oy); c.fillStyle = c.createPattern(S.grain, 'repeat'); c.fillRect(0, 0, W + 256, H + 256); c.restore();
  }
  function chrome(i, t, d) {
    const sc = S.data.scenes[i], P = S.P, a = k(t, 0.1, 0.6);
    const num = String(i + 1).padStart(2, '0');
    const x = mx(84), al = AR() ? 'right' : 'left';
    const c = S.ctx; c.save(); c.globalAlpha = a; c.fillStyle = P.orange; c.fillRect(AR() ? x - 36 : x, 58, 36, 5); c.restore();
    text(`${num} / 12`, x, 104, { size: 22, weight: 700, kind: 'mono', color: P.ink, align: al, alpha: a });
    text(L(sc.tag), AR() ? x - 128 : x + 128, 104, { size: 20, weight: 600, kind: 'mono', color: P.muted, align: al, alpha: a, track: AR() ? 0 : 3 });
    if (i !== 3 && i !== 11) logo(mainLogo(), mx(W - 120), 92, 120, 1, 0.9 * a);
  }
  function headline(i, t, o = {}) {
    const sc = S.data.scenes[i], P = S.P, y = o.y ?? 196;
    const prim = L(sc.onscreen), sec = AR() ? sc.onscreen[0] : sc.onscreen[1];
    const pr = S.WB ? k(t, 0.2, 1.4) : k(t, 0.15, 0.9);
    text(prim, W / 2, y, { size: o.size ?? 62, weight: 800, kind: 'head', color: P.ink, prog: pr, track: AR() ? 0 : -1 });
    if (sec !== prim) text(sec, W / 2, y + 56, { size: 30, weight: 500, color: P.muted, prog: S.WB ? k(t, 1.2, 2.2) : k(t, 0.5, 1.2) });
  }
  function caption(i, t, d) {
    if (!S.captions || i === 11) return;
    const sc = S.data.scenes[i], P = S.P, line = L(sc.vo), c = S.ctx;
    const tm = S.timing[S.lang]; const lead = i === 0 ? tm.leadFirst : tm.lead;
    const a = k(t, lead - 0.2, lead + 0.2) * (1 - k(t, d - 0.25, d));
    if (a <= 0) return;
    const lines = wrap(line, 1480, 32, 500); const lh = 46, bh = lines.length * lh + 36, by = H - 44 - bh;
    c.save(); c.globalAlpha = a;
    if (S.WB) { box(W / 2 - 790, by, 1580, bh, { r: 16, fill: '#FFFFFF', stroke: P.faint, lw: 2 }); }
    else { box(W / 2 - 790, by, 1580, bh, { r: 16, fill: 'rgba(7,21,42,0.78)', stroke: 'rgba(11,179,255,0.18)', lw: 1.5 }); }
    lines.forEach((ln, j) => text(ln, W / 2, by + 50 + j * lh, { size: 32, weight: 500, color: S.WB ? P.ink : P.ink2 }));
    c.restore();
  }
  function marker() {
    if (!S.WB || !S.pen) return;
    const c = S.ctx, [x, y] = S.pen;
    c.save(); c.translate(x, y); c.rotate(AR() ? 0.55 : -0.55);
    c.fillStyle = 'rgba(11,31,59,0.16)'; c.fillRect(-2, 18, 34, 190);                      // soft shadow
    c.fillStyle = '#0B1F3B'; c.beginPath(); c.moveTo(-6, 0); c.lineTo(6, 0); c.lineTo(16, 40); c.lineTo(-16, 40); c.closePath(); c.fill();
    c.fillStyle = '#0A5ED7'; c.fillRect(-16, 40, 32, 150);
    c.fillStyle = '#F97316'; c.fillRect(-16, 150, 32, 16);
    c.fillStyle = '#FFFFFF'; c.globalAlpha = 0.25; c.fillRect(-11, 46, 6, 140);
    c.restore();
  }

  // ---------- scenes ----------
  const scenes = [];

  // 1 — Hook: paper, WhatsApp and guesswork
  scenes[0] = (t, d) => {
    const P = S.P, c = S.ctx;
    const z = 1 + 0.07 * eio(t / d);
    c.save(); c.translate(W / 2, H * 0.55); c.scale(z, z); c.translate(-W / 2, -H * 0.55);
    const bx = mx(250) - (AR() ? 860 : 0);
    box(bx, 300, 860, 520, { r: 14, fill: P.board, stroke: S.WB ? P.ink : '#27446A', lw: 3, prog: S.WB ? k(t, 0.1, 1.2) : k(t, 0, 0.8), wbFill: '#94A3B8', wbFillAlpha: 0.08 });
    const cards = [[80, 60, -0.08], [330, 40, 0.06], [580, 70, -0.04], [120, 290, 0.07], [380, 280, -0.06], [620, 300, 0.05]];
    cards.forEach(([cx, cy, rot], j) => {
      const pr = S.WB ? k(t, 0.9 + j * 0.45, 1.5 + j * 0.45) : k(t, 0.3 + j * 0.25, 0.9 + j * 0.25);
      if (pr <= 0) return;
      c.save(); c.translate(bx + cx + 95, 300 + cy + 95); c.rotate(rot + Math.sin(t * 1.3 + j) * 0.01); c.translate(-95, -95);
      box(0, 0, 190, 180, { r: 4, fill: P.paper, stroke: S.WB ? P.ink2 : null, lw: 2.4, prog: pr, shadow: 12 });
      for (let l = 0; l < 4; l++) stroke([[20, 50 + l * 30], [20 + 150 * (0.55 + hash(j * 7 + l) * 0.45), 50 + l * 30]], { color: P.paperInk, w: 3, prog: k(pr, 0.4 + l * 0.12, 0.7 + l * 0.12), seed: j * 11 + l });
      if (!S.WB) { c.fillStyle = 'rgba(60,45,30,0.18)'; c.beginPath(); c.ellipse(130 + hash(j) * 30, 130, 26, 16, 0.4, 0, Math.PI * 2); c.fill(); }   // oil smudge
      ring(95, 14, 9, { fill: P.neutral, stroke: S.WB ? P.ink : null, prog: pr });
      c.restore();
    });
    // phone
    const px = mx(1330) - (AR() ? 330 : 0), buzz = (Math.sin(t * 70) * 3) * (Math.sin(t * 2.2) > 0.4 ? 1 : 0);
    c.save(); c.translate(buzz, 0);
    box(px, 290, 330, 560, { r: 44, fill: S.WB ? '#FFFFFF' : '#0A1628', stroke: S.WB ? P.ink : '#2B4466', lw: 4, prog: S.WB ? k(t, 1.4, 2.4) : k(t, 0.5, 1.2) });
    const n = Math.min(4, Math.floor(k(t, 1.4, d - 1) * 5));
    for (let m = 0; m < n; m++) {
      const yy = 350 + m * 108, pr = S.WB ? k(t, 2.3 + m * 0.7, 2.9 + m * 0.7) : 1;
      box(px + 24, yy, 282, 90, { r: 16, fill: S.WB ? P.raised : '#1B2F4D', stroke: S.WB ? P.ink2 : null, lw: 2, prog: pr });
      text(L([`New message · ${['09:41', '10:02', '10:17', '10:26'][m]}`, `رسالة جديدة · ${['09:41', '10:02', '10:17', '10:26'][m]}`]), px + (AR() ? 290 : 40), yy + 38, { size: 20, weight: 700, color: P.ink2, align: AR() ? 'right' : 'left', prog: pr });
      text(L([['Is my car ready?', 'Price for brakes?', 'Can you call me?', 'Where is my car?'][m], ['هل سيارتي جاهزة؟', 'كم سعر الفرامل؟', 'ممكن تتصل بي؟', 'وين سيارتي؟'][m]]), px + (AR() ? 290 : 40), yy + 70, { size: 19, weight: 500, color: P.muted, align: AR() ? 'right' : 'left', prog: pr });
    }
    const unread = Math.floor(3 + k(t, 1.2, d) * 14);
    ring(px + (AR() ? 20 : 310), 300, 30, { fill: S.WB ? '#FFFFFF' : P.ink2, stroke: S.WB ? P.orange : null, lw: 3, prog: S.WB ? k(t, 2.2, 2.8) : k(t, 1.0, 1.4) });
    text(String(unread), px + (AR() ? 20 : 310), 311, { size: 28, weight: 800, kind: 'mono', color: S.WB ? P.orange : P.bg, prog: S.WB ? k(t, 2.6, 2.9) : k(t, 1.0, 1.4) });
    c.restore();
    // invoices sliding off the desk
    for (let m = 0; m < 3; m++) {
      const u = eio(k(t, 2.2 + m * 0.9, 4.6 + m * 0.9));
      if (u <= 0) continue;
      c.save(); const ix = mx(900 + m * 70 + u * 260), iy = 700 + u * 170 + m * 12;
      c.translate(ix, iy); c.rotate((AR() ? -1 : 1) * (0.1 + u * 0.5)); c.globalAlpha = 1 - k(u, 0.75, 1);
      box(-80, -100, 160, 200, { r: 4, fill: P.paper, stroke: S.WB ? P.ink2 : null, lw: 2.2, shadow: 14, prog: S.WB ? k(u, 0, 0.4) : 1 });
      text(L(['INVOICE', 'فاتورة']), 0, -56, { size: 20, weight: 800, kind: 'mono', color: P.paperInk, prog: S.WB ? k(u, 0.3, 0.6) : 1 });
      for (let l = 0; l < 4; l++) stroke([[-54, -20 + l * 26], [40 - hash(m + l) * 40, -20 + l * 26]], { color: P.paperInk, w: 2.5, prog: S.WB ? k(u, 0.4, 0.7) : 1, seed: 40 + m * 4 + l });
      c.restore();
    }
    c.restore();
    headline(0, t);
  };

  // 2 — Scale: 23.7M vehicles, ageing fleet
  scenes[1] = (t, d) => {
    const P = S.P;
    headline(1, t);
    const cols = 16, rows = 7, gx = mx(170) - (AR() ? 1040 : 0), gy = 330, cw = 1040 / cols, ch = 470 / rows;
    const shown = k(t, 0.4, d - 1.5), N = cols * rows;
    for (let q = 0; q < N; q++) {
      const order = hash(q * 3.7), ci = q % cols, ri = Math.floor(q / cols);
      const cx = gx + ci * cw + cw / 2, cy = gy + ri * ch + ch / 2;
      const dist = Math.hypot(ci - cols / 2, ri - rows / 2) / 9;
      const at = dist * 0.7 + order * 0.3;
      const pr = S.WB ? k(shown, at * 0.85, at * 0.85 + 0.12) : k(shown, at * 0.85, at * 0.85 + 0.08);
      if (pr <= 0) continue;
      icon('car', cx, cy, 52, q % 11 === 0 ? P.blue : (S.WB ? P.ink2 : P.neutral), S.WB ? pr : 1);
      if (!S.WB) { S.ctx.save(); S.ctx.globalAlpha = 1 - pr; S.ctx.fillStyle = P.bg; S.ctx.fillRect(cx - 30, cy - 30, 60, 60); S.ctx.restore(); }
    }
    const rx = mx(1500), al = 'center';
    const val = 23.7 * eo(k(t, 0.6, 3.4));
    text(val.toFixed(1) + 'M', rx, 470, { size: 150, weight: 800, kind: 'head', color: P.ink, align: al, prog: S.WB ? k(t, 0.6, 1.6) : k(t, 0.4, 0.9) });
    text(L(['vehicles in Saudi Arabia', 'مركبة في السعودية']), rx, 525, { size: 30, weight: 600, color: P.muted, prog: S.WB ? k(t, 1.6, 2.4) : k(t, 0.8, 1.3) });
    // fleet-age gauge
    const gcx = rx, gcy = 790, gr = 150, gp = S.WB ? k(t, 2.2, 3.4) : k(t, 1.6, 2.2);
    stroke(circPts(gcx, gcy, gr, 40, Math.PI, Math.PI), { color: S.WB ? P.ink2 : P.raised, w: 18, prog: gp, seed: 5 });
    const age = lerp(5.2, 7.8, eio(k(t, 2.8, d - 1.2))), frac = (age - 4) / 6;
    stroke(circPts(gcx, gcy, gr, 40, Math.PI, Math.PI * frac), { color: P.orange, w: 18, prog: gp, seed: 6, glow: 14 });
    const na = Math.PI + Math.PI * frac;
    stroke([[gcx + Math.cos(na) * (gr - 70), gcy + Math.sin(na) * (gr - 70)], [gcx + Math.cos(na) * (gr - 24), gcy + Math.sin(na) * (gr - 24)]], { color: P.ink, w: 6, prog: gp, seed: 8 });
    text(age.toFixed(1) + L([' yrs', ' سنة']), gcx, gcy - 16, { size: 44, weight: 800, kind: 'mono', color: P.ink, prog: gp });
    text(L(['average fleet age', 'متوسط عمر الأسطول']), gcx, gcy + 44, { size: 24, weight: 600, color: P.muted, prog: gp });
  };

  // 3 — Why now: ZATCA mandatory, 75% offline
  scenes[2] = (t, d) => {
    const P = S.P, c = S.ctx;
    headline(2, t);
    stroke([[W / 2, 330], [W / 2, 860]], { color: S.WB ? P.faint : P.raised, w: 3, prog: k(t, 0.3, 1.2), seed: 3 });
    // stamp
    const sx = mx(560), sy = 590, land = S.WB ? 1 : k(t, 0.6, 1.3), sc = S.WB ? 1 : lerp(1.8, 1, eo(land));
    const sp = S.WB ? k(t, 0.8, 2.6) : land;
    c.save(); c.translate(sx, sy); c.rotate(-0.12); c.scale(sc, sc); c.globalAlpha = S.WB ? 1 : eo(land);
    stroke(circPts(0, 0, 185, 64), { color: P.blue, w: 10, prog: sp, seed: 21 });
    stroke(circPts(0, 0, 150, 64), { color: P.blue, w: 4, prog: sp, seed: 22 });
    text('ZATCA', 0, -8, { size: 66, weight: 800, kind: 'head', color: P.blue, prog: S.WB ? k(t, 1.8, 2.5) : 1, track: 4 });
    text('FATOORA · فاتورة', 0, 44, { size: 26, weight: 700, color: P.blue, prog: S.WB ? k(t, 2.4, 3.0) : 1 });
    icon('check', 0, 100, 70, P.orange, S.WB ? k(t, 3.0, 3.4) : 1);
    c.restore();
    const f = k(t, 1.25, 2.3);                                      // orange flare on impact
    if (f > 0 && f < 1) stroke(circPts(sx, sy, 190 + f * 120, 64), { color: P.orange, w: 6 * (1 - f), alpha: 1 - f, glow: 30 });
    text(L(['e-invoicing is mandatory', 'الفوترة الإلكترونية إلزامية']), sx, 850, { size: 30, weight: 700, color: P.ink, prog: S.WB ? k(t, 3.3, 4.2) : k(t, 1.5, 2.0) });
    // pie
    const pxc = mx(1360), pyc = 590, r = 190, pp = S.WB ? k(t, 3.0, 5.5) : k(t, 2.0, 4.4);
    const offA = Math.PI * 2 * 0.75 * eio(pp), dir = AR() ? -1 : 1;
    const seg = (a0, a1, col, alpha) => { const pts = [[pxc, pyc]]; const n = 50; for (let q = 0; q <= n; q++) { const a = a0 + (a1 - a0) * q / n; pts.push([pxc + Math.cos(a) * r, pyc + Math.sin(a) * r]); } fill(pts, col, alpha); };
    ring(pxc, pyc, r, { fill: 'none', stroke: S.WB ? P.ink2 : P.raised, lw: 3, prog: S.WB ? k(t, 2.6, 3.4) : k(t, 1.8, 2.2) });
    if (offA > 0) seg(-Math.PI / 2, -Math.PI / 2 + dir * offA, S.WB ? P.neutral : '#3A4A60', S.WB ? 0.55 : 1);
    if (pp >= 1) seg(-Math.PI / 2 + dir * offA, -Math.PI / 2 + dir * Math.PI * 2, P.blue, k(t, 4.4, 5.0) * (S.WB ? 0.8 : 1));
    ring(pxc, pyc, 96, { fill: S.WB ? '#FFFFFF' : P.bg, prog: k(t, 2.0, 2.4) });
    text(Math.round(75 * eio(pp)) + '%', pxc, pyc + 18, { size: 64, weight: 800, kind: 'mono', color: P.ink, prog: k(t, 2.0, 2.4) });
    text(L(['of workshops still offline', 'من الورش ما زالت خارج الرقمنة']), pxc, 850, { size: 30, weight: 700, color: P.ink, prog: S.WB ? k(t, 5.2, 6.2) : k(t, 3.0, 3.5) });
  };

  // 4 — The reveal: blade sweep, paper to tiles, logo
  scenes[3] = (t, d) => {
    const P = S.P, c = S.ctx;
    const bladeX = lerp(-200, W + 200, eio(k(t, 0.3, 2.2)));
    const bx = AR() ? W - bladeX : bladeX;
    const cols = 6, rows = 3, tw = 250, th = 150, gx = (W - cols * tw - (cols - 1) * 24) / 2, gy = 300;
    const dim = 1 - 0.7 * k(t, 2.6, 3.4);
    for (let q = 0; q < cols * rows; q++) {
      const ci = q % cols, ri = Math.floor(q / cols);
      const sx = 120 + hash(q * 5.1) * (W - 360), sy = 280 + hash(q * 2.3) * 520, srot = (hash(q) - 0.5) * 0.7;
      const tx = gx + ci * (tw + 24), ty = gy + ri * (th + 24);
      const passed = AR() ? bx < sx + 90 : bx > sx + 90;
      const u = passed ? eo(k(t, 0.3 + (AR() ? (W - sx) : sx) / W * 1.9, 0.9 + (AR() ? (W - sx) : sx) / W * 1.9)) : 0;
      const x = lerp(sx, tx, u), y = lerp(sy, ty, u), rot = lerp(srot, 0, u), w = lerp(170, tw, u), h = lerp(160, th, u);
      c.save(); c.globalAlpha = dim; c.translate(x + w / 2, y + h / 2); c.rotate(rot);
      if (u < 1) box(-w / 2, -h / 2, w, h, { r: 4, fill: P.paper, alpha: 1 - u, stroke: S.WB ? P.ink2 : null, lw: 2 });
      if (u > 0) {
        box(-w / 2, -h / 2, w, h, { r: 14, fill: S.WB ? P.faint : P.card, stroke: P.blue, lw: 2.5, alpha: u, prog: S.WB ? u : 1, wbFillAlpha: 0.35 });
        stroke([[-w / 2 + 22, -h / 2 + 34], [-w / 2 + 22 + 80, -h / 2 + 34]], { color: P.bright, w: 5, alpha: u, prog: u, seed: q });
        stroke([[-w / 2 + 22, -h / 2 + 70], [w / 2 - 30, -h / 2 + 70]], { color: S.WB ? P.neutral : P.raised, w: 4, alpha: u, prog: u, seed: q + 50 });
        stroke([[-w / 2 + 22, -h / 2 + 100], [-w / 2 + 22 + (w - 60) * hash(q + 3), -h / 2 + 100]], { color: S.WB ? P.neutral : P.raised, w: 4, alpha: u, prog: u, seed: q + 90 });
      }
      c.restore();
    }
    if (t > 0.25 && t < 2.3) {                                       // the blade
      if (S.WB) { stroke([[bx, 250], [bx + 20, 880]], { color: P.blue, w: 14, alpha: 0.85, seed: 77 }); }
      else {
        const g = c.createLinearGradient(bx - 160, 0, bx + 160, 0);
        g.addColorStop(0, 'rgba(11,179,255,0)'); g.addColorStop(0.5, 'rgba(11,179,255,0.55)'); g.addColorStop(1, 'rgba(11,179,255,0)');
        c.fillStyle = g; c.fillRect(bx - 160, 0, 320, H);
        c.fillStyle = '#FFFFFF'; c.fillRect(bx - 2, 0, 4, H);
      }
    }
    const lp = S.WB ? k(t, 2.8, 4.2) : k(t, 2.7, 3.6);
    if (!S.WB && lp > 0) { const g = c.createRadialGradient(W / 2, 520, 0, W / 2, 520, 420); g.addColorStop(0, `rgba(10,94,215,${0.45 * lp})`); g.addColorStop(1, 'rgba(10,94,215,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    logo(mainLogo(), W / 2, 530, 470, lp);
    text(AR() ? 'SALIS AUTO' : 'سلس أوتو', W / 2, 820, { size: 40, weight: 700, color: P.muted, prog: S.WB ? k(t, 4.2, 5.0) : k(t, 3.4, 4.0), track: AR() ? 6 : 0 });
  };

  // 5 — Lifecycle: one workflow, end to end
  const NODES = [['Intake & VIN', 'الاستقبال و VIN', 'car'], ['Estimate', 'التقدير', 'doc'], ['Job card', 'بطاقة العمل', 'wrench'], ['Parts', 'القطع', 'box'],
    ['ZATCA e-invoice', 'الفاتورة الإلكترونية', 'check'], ['Payment', 'الدفع', 'card'], ['Retention', 'الاحتفاظ', 'loop']];
  scenes[4] = (t, d) => {
    const P = S.P, c = S.ctx;
    headline(4, t);
    const drift = lerp(30, -30, eio(t / d));
    c.save(); c.translate(AR() ? -drift : drift, 0);
    const y = 560, n = NODES.length, x0 = 190, sp = (W - 380) / (n - 1);
    const step = (d - 2.2) / n;
    const at = q => 0.7 + q * step;
    stroke([[mx(x0), y], [mx(x0 + sp * (n - 1)), y]], { color: S.WB ? P.faint : P.raised, w: 6, prog: S.WB ? k(t, 0.3, 1.2) : k(t, 0, 0.6), seed: 2 });
    const reach = clamp((t - at(0)) / (step * (n - 1)));
    stroke([[mx(x0), y], [mx(x0 + sp * (n - 1)), y]], { color: P.blue, w: 6, prog: reach, glow: 16, seed: 3 });
    NODES.forEach(([en, ar, ic], q) => {
      const x = mx(x0 + q * sp), on = k(t, at(q), at(q) + 0.35), appear = S.WB ? k(t, 0.4 + q * 0.12, 1.0 + q * 0.12) : 1;
      const zatca = q === 4, col = zatca ? P.orange : P.blue;
      ring(x, y, 62, { fill: S.WB ? '#FFFFFF' : P.card, stroke: on > 0 ? col : (S.WB ? P.ink2 : P.raised), lw: on > 0 ? 5 : 3, prog: appear, glow: on > 0 ? 18 : 0 });
      icon(ic, x, y, 62, on > 0 ? (zatca ? P.orange : (S.WB ? P.blue : P.ink)) : P.neutral, S.WB ? appear : 1);
      if (zatca && on > 0 && on < 1) stroke(circPts(x, y, 62 + on * 60), { color: P.orange, w: 5 * (1 - on), alpha: 1 - on, glow: 24 });
      text(AR() ? ar : en, x, y + 120, { size: 28, weight: 700, color: on > 0 ? P.ink : P.muted, prog: S.WB ? k(t, at(q), at(q) + 0.5) : k(t, 0.5, 0.9) });
      text(String(q + 1).padStart(2, '0'), x, y - 92, { size: 20, weight: 700, kind: 'mono', color: on > 0 ? col : P.muted, prog: S.WB ? on : k(t, 0.5, 0.9) });
    });
    c.restore();
  };

  // 6 — Capabilities montage
  const MODULES = [['Inventory · TecDoc', 'المخزون · TecDoc', 'box'], ['Technician tracking', 'تتبّع الفنيين', 'people'], ['Payments', 'المدفوعات', 'card'],
    ['WhatsApp reminders', 'تذكيرات واتساب', 'chat'], ['OBD diagnostics', 'تشخيص OBD', 'pulse'], ['Governance', 'الحوكمة', 'shield']];
  scenes[5] = (t, d) => {
    const P = S.P, c = S.ctx;
    headline(5, t, { size: 46 });
    const cw = 500, ch = 230, gxs = [W / 2 - cw * 1.5 - 30, W / 2 - cw / 2, W / 2 + cw / 2 + 30];
    MODULES.forEach(([en, ar, ic], q) => {
      const ci = AR() ? 2 - (q % 3) : q % 3, ri = Math.floor(q / 3);
      const x = gxs[ci], y = 330 + ri * (ch + 34), start = 0.4 + q * 0.42;
      const pop = S.WB ? k(t, start, start + 0.9) : back(k(t, start, start + 0.45));
      if (pop <= 0) return;
      c.save(); if (!S.WB) { c.translate(x + cw / 2, y + ch / 2); c.scale(0.85 + 0.15 * pop, 0.85 + 0.15 * pop); c.translate(-x - cw / 2, -y - ch / 2); }
      box(x, y, cw, ch, { r: 20, fill: S.WB ? P.faint : P.card, stroke: S.WB ? P.ink : 'rgba(11,179,255,0.35)', lw: 2.5, prog: S.WB ? pop : clamp(pop), wbFillAlpha: 0.3 });
      const ix = AR() ? x + cw - 80 : x + 80;
      ring(ix, y + ch / 2, 46, { fill: S.WB ? '#FFFFFF' : 'rgba(10,94,215,0.22)', stroke: P.blue, lw: 2.5, prog: S.WB ? k(pop, 0.3, 0.7) : 1 });
      icon(ic, ix, y + ch / 2, 58, S.WB ? P.blue : P.bright, S.WB ? k(pop, 0.5, 0.9) : 1);
      // labels flip EN <-> AR in rhythm
      const flipT = (t - start - 0.6) / 1.3, phase = Math.floor(Math.max(0, flipT)) % 2, fr = Math.max(0, flipT) % 1;
      const showAr = AR() ? phase === 0 : phase === 1;
      const sy = flipT > 0 && fr > 0.82 ? Math.abs(Math.cos((fr - 0.82) / 0.18 * Math.PI)) : 1;
      const lbl = showAr ? ar : en, tx = AR() ? x + cw - 150 : x + 150;
      c.save(); c.translate(0, y + ch / 2); c.scale(1, S.WB ? 1 : sy); c.translate(0, -(y + ch / 2));
      text(lbl, tx, y + ch / 2 + 12, { size: 32, weight: 700, color: P.ink, align: AR() ? 'right' : 'left', prog: S.WB ? k(pop, 0.6, 1) : 1 });
      c.restore();
      stroke([[tx, y + ch / 2 + 44], [tx + (AR() ? -1 : 1) * 90, y + ch / 2 + 44]], { color: P.orange, w: 4, prog: S.WB ? k(pop, 0.9, 1) : k(t, start + 0.3, start + 0.7), seed: q });
      c.restore();
    });
  };

  // 7 — SAHEL AI: heartbeat over the operation
  scenes[6] = (t, d) => {
    const P = S.P, c = S.ctx, cx = W / 2, cy = 580;
    if (!S.WB) { c.save(); c.globalAlpha = 0.25; for (let q = 0; q < 18; q++) { const ci = q % 6, ri = Math.floor(q / 6); box(150 + ci * 280, 300 + ri * 180, 250, 150, { r: 14, fill: P.card, stroke: P.faint, lw: 1.5 }); } c.restore();
      c.fillStyle = `rgba(3,10,22,${0.55 * k(t, 0, 0.8)})`; c.fillRect(0, 0, W, H); }
    headline(6, t);
    // ECG line
    const ecg = []; for (let x = 60; x <= W - 60; x += 6) { const ph = ((x - 60) % 380) / 380; let yy = 0; if (ph > 0.42 && ph < 0.46) yy = -60; else if (ph >= 0.46 && ph < 0.5) yy = 90; else if (ph >= 0.5 && ph < 0.55) yy = -140; else if (ph >= 0.55 && ph < 0.6) yy = 40; ecg.push([AR() ? W - x : x, cy + yy * 0.6]); }
    stroke(ecg, { color: P.bright, w: 4, prog: S.WB ? k(t, 0.3, 2.4) : k(t, 0.2, 1.8), glow: 18, seed: 12, alpha: S.WB ? 0.9 : 0.8 });
    // agents
    const ag = [['Parts', 'القطع', 'box'], ['Bays', 'الورشة', 'wrench'], ['Billing', 'الفوترة', 'card'], ['Customers', 'العملاء', 'people'], ['Stock', 'المخزون', 'doc'], ['Compliance', 'الامتثال', 'shield']];
    ag.forEach(([en, ar, ic], q) => {
      const a = -Math.PI / 2 + (q / ag.length) * Math.PI * 2 + t * 0.12, rx = 400, ry = 190;
      const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry, pr = S.WB ? k(t, 1.8 + q * 0.3, 2.4 + q * 0.3) : k(t, 1.2 + q * 0.15, 1.7 + q * 0.15);
      stroke([[cx, cy], [x, y]], { color: P.blue, w: 2, prog: pr, alpha: 0.7, seed: q + 3 });
      const pulse = (t * 1.1 + q / 6) % 1;
      if (!S.WB && pr >= 1) { c.save(); c.fillStyle = P.bright; c.globalAlpha = 1 - pulse; c.beginPath(); c.arc(lerp(cx, x, pulse), lerp(cy, y, pulse), 5, 0, Math.PI * 2); c.fill(); c.restore(); }
      ring(x, y, 40, { fill: S.WB ? '#FFFFFF' : P.card, stroke: P.blue, lw: 3, prog: pr });
      icon(ic, x, y, 44, S.WB ? P.blue : P.ink, pr);
      text(AR() ? ar : en, x, y + 70, { size: 20, weight: 600, color: P.muted, prog: pr });
    });
    // heart
    const beat = t % 1.1, pulse = 1 + 0.08 * Math.exp(-Math.pow((beat - 0.1) / 0.05, 2)) + 0.05 * Math.exp(-Math.pow((beat - 0.28) / 0.05, 2));
    const hp = S.WB ? k(t, 0.6, 1.8) : k(t, 0.5, 1.2);
    c.save(); c.translate(cx, cy); c.scale(pulse, pulse); c.translate(-cx, -cy);
    if (!S.WB && hp > 0) { const g = c.createRadialGradient(cx, cy, 0, cx, cy, 260); g.addColorStop(0, `rgba(11,179,255,${0.45 * hp})`); g.addColorStop(1, 'rgba(11,179,255,0)'); c.fillStyle = g; c.fillRect(cx - 300, cy - 300, 600, 600); }
    ring(cx, cy, 100, { fill: S.WB ? '#FFFFFF' : P.blue, stroke: S.WB ? P.blue : P.bright, lw: 5, prog: hp, glow: 30 });
    text('SAHEL', cx, cy + 16, { size: 44, weight: 800, kind: 'head', color: S.WB ? P.blue : '#FFFFFF', prog: S.WB ? k(t, 1.6, 2.2) : hp, track: 3 });
    c.restore();
    // advisory cards
    const adv = [['Low stock: brake pads · reorder 24', 'مخزون منخفض: فحمات الفرامل · اطلب 24'], ['Estimate follow-up due · 3 customers', 'متابعة تقديرات مستحقة · 3 عملاء'], ['Rebalance technician load · Bay 3', 'إعادة توزيع أحمال الفنيين · المنصة 3']];
    adv.forEach((a, q) => {
      const pr = S.WB ? k(t, 4.0 + q * 0.7, 4.8 + q * 0.7) : eo(k(t, 3.4 + q * 0.5, 3.9 + q * 0.5)); if (pr <= 0) return;
      const w = 540, x = (q % 2 === 0) === !AR() ? W - w - 60 : 60, y = [300, 700, 820][q] - (q === 2 ? 0 : 0);
      const off = S.WB ? 0 : (1 - pr) * ((q % 2 === 0) === !AR() ? 80 : -80);
      box(x + off, y, w, 76, { r: 14, fill: S.WB ? '#FFFFFF' : 'rgba(15,39,71,0.95)', stroke: P.orange, lw: 2, prog: S.WB ? pr : 1, alpha: S.WB ? 1 : pr });
      text(L(a), AR() ? x + off + w - 28 : x + off + 28, y + 48, { size: 23, weight: 600, color: P.ink, align: AR() ? 'right' : 'left', prog: S.WB ? k(pr, 0.4, 1) : 1, alpha: S.WB ? 1 : pr });
    });
  };

  // 8 — Market size: three hero numbers
  scenes[7] = (t, d) => {
    const P = S.P;
    const heads = [['The opportunity', 'الفرصة']];
    text(L(heads[0]), W / 2, 200, { size: 44, weight: 800, kind: 'head', color: P.ink, prog: S.WB ? k(t, 0.2, 1.0) : k(t, 0.1, 0.6) });
    const items = [[v => v.toFixed(1) + 'M', 23.7, ['vehicles in Saudi Arabia', 'مركبة في السعودية']],
      [v => '$' + v.toFixed(2) + 'B', 2.47, ['service market by 2030', 'سوق الخدمات بحلول 2030']],
      [v => v.toFixed(1) + '%', 9.8, ['garage-software CAGR', 'نمو برمجيات الورش سنوياً']]];
    const gap = (d - 2.4) / 3;
    items.forEach(([fmt, val, lbl], q) => {
      const x = mx(360 + q * 600), t0 = 0.5 + q * gap, u = eo(k(t, t0, t0 + 1.5));
      const pr = S.WB ? k(t, t0, t0 + 0.6) : k(t, t0, t0 + 0.3);
      text(fmt(val * u), x, 560, { size: 136, weight: 800, kind: 'head', color: P.ink, prog: pr, track: -3, glow: 0 });
      stroke([[x - 190, 620], [x + 190, 620]], { color: S.WB ? P.faint : P.raised, w: 12, prog: pr, seed: q });
      stroke([[AR() ? x + 190 : x - 190, 620], [AR() ? x - 190 : x + 190, 620]], { color: P.orange, w: 12, prog: u, glow: 16, seed: q + 5 });
      text(L(lbl), x, 690, { size: 30, weight: 600, color: P.muted, prog: S.WB ? k(t, t0 + 0.8, t0 + 1.6) : k(t, t0 + 0.3, t0 + 0.8) });
    });
    text('Sources: psmarketresearch.com · arabwheels.sa · businessresearchinsights.com', W / 2, 800, { size: 19, weight: 500, kind: 'mono', color: P.muted, prog: k(t, d - 3, d - 2.4), alpha: 0.8 });
  };

  // 9 — Business model: tiers + add-ons on a recurring loop
  scenes[8] = (t, d) => {
    const P = S.P, c = S.ctx;
    headline(8, t);
    const cx = W / 2, cy = 590, rx = 790, ry = 225;
    const orbit = circPts(cx, cy, 1, 90).map(([x, y]) => [cx + (x - cx) * rx, cy + (y - cy) * ry]);
    stroke(orbit, { color: S.WB ? P.faint : P.faint, w: 3, prog: S.WB ? k(t, 0.4, 2.0) : k(t, 0.2, 1.6), seed: 4 });
    const chips = [['e-invoicing', 'فوترة إلكترونية'], ['WhatsApp', 'واتساب'], ['SAHEL AI', 'SAHEL AI']];
    const drawChip = (q, front) => {
      const a = -Math.PI / 2 + q * (Math.PI * 2 / 3) + t * 0.55 * (AR() ? -1 : 1), x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
      if ((Math.sin(a) > 0) !== front) return;
      const pr = S.WB ? k(t, 3.0 + q * 0.4, 3.6 + q * 0.4) : k(t, 2.4 + q * 0.2, 2.8 + q * 0.2);
      const lbl = L(chips[q]); c.save(); c.font = font(24, 700, 'body', lbl); const w = c.measureText(lbl).width + 56; c.restore();
      box(x - w / 2, y - 26, w, 52, { r: 26, fill: S.WB ? '#FFFFFF' : P.orange, stroke: P.orange, lw: 2.5, prog: pr });
      text(lbl, x, y + 9, { size: 24, weight: 700, color: S.WB ? P.orange : '#FFFFFF', prog: pr });
    };
    [0, 1, 2].forEach(q => drawChip(q, false));
    const tiers = [['Starter', 'أساسي', 1], ['Professional', 'احترافي', 2], ['Enterprise', 'مؤسسي', 3]];
    tiers.forEach(([en, ar, lvl], q) => {
      const qi = AR() ? 2 - q : q, x = cx + (qi - 1) * 440, mid = q === 1, h = mid ? 400 : 350, y = 430 + (mid ? -25 : 0);
      const pr = S.WB ? k(t, 0.8 + q * 0.6, 1.8 + q * 0.6) : eo(k(t, 0.4 + q * 0.25, 1.0 + q * 0.25));
      c.save(); if (!S.WB) c.translate(0, (1 - pr) * 120);
      box(x - 190, y, 380, h, { r: 22, fill: S.WB ? (mid ? P.faint : '#FFFFFF') : (mid ? '#12356A' : P.card), stroke: mid ? P.blue : (S.WB ? P.ink : P.faint), lw: mid ? 4 : 2.5, prog: S.WB ? pr : 1, alpha: S.WB ? 1 : pr, shadow: 30, wbFillAlpha: 0.35 });
      text(AR() ? ar : en, x, y + 80, { size: 36, weight: 800, kind: 'head', color: P.ink, prog: S.WB ? k(pr, 0.5, 1) : 1, alpha: S.WB ? 1 : pr });
      for (let b = 0; b < 3; b++) stroke([[x - 110, y + 150 + b * 44], [x - 110 + (b < lvl ? 220 : 90), y + 150 + b * 44]], { color: b < lvl ? P.blue : (S.WB ? P.faint : P.raised), w: 10, prog: S.WB ? k(pr, 0.6, 1) : pr, seed: q * 5 + b, alpha: S.WB ? 1 : pr });
      text(L(['per branch · per seat', 'لكل فرع · لكل مقعد']), x, y + h - 40, { size: 22, weight: 600, kind: AR() ? 'body' : 'mono', color: P.muted, prog: S.WB ? k(pr, 0.8, 1) : 1, alpha: S.WB ? 1 : pr });
      c.restore();
    });
    [0, 1, 2].forEach(q => drawChip(q, true));
  };

  // 10 — The moat: four shields; global tools fall away
  scenes[9] = (t, d) => {
    const P = S.P, c = S.ctx;
    headline(9, t, { size: 50 });
    for (let q = 0; q < 5; q++) {
      const fall = eio(k(t, 1.0 + q * 0.12, 2.6 + q * 0.12)), x = 260 + q * 350, y = 330 + fall * 600;
      if (fall >= 1) continue;
      c.save(); c.translate(x, y); c.rotate(fall * (q % 2 ? 0.6 : -0.5)); c.globalAlpha = (S.WB ? 0.9 : 0.55) * (1 - fall);
      box(-120, -40, 240, 80, { r: 10, fill: S.WB ? '#FFFFFF' : '#2A3446', stroke: P.neutral, lw: 2, prog: S.WB ? k(t, 0.2, 0.8) : 1 });
      text(L(['Global tool', 'أداة عالمية']), 0, 10, { size: 24, weight: 600, color: P.neutral, prog: S.WB ? k(t, 0.5, 0.9) : 1 });
      c.restore();
    }
    const sh = [['KSA-native compliance', 'امتثال سعودي أصيل', 'check'], ['True bilingual · RTL', 'ثنائي اللغة حقاً', 'chat'], ['Multi-tenant for chains', 'متعدد المستأجرين للسلاسل', 'people'], ['SAHEL AI', 'SAHEL AI', 'pulse']];
    sh.forEach(([en, ar, ic], q) => {
      const x = mx(360 + q * 400), y = 600, t0 = 1.8 + q * 0.35;
      const pr = S.WB ? k(t, t0, t0 + 0.9) : back(k(t, t0, t0 + 0.45)); if (pr <= 0) return;
      const s = S.WB ? 1 : pr;
      c.save(); c.translate(x, y); c.scale(s, s); c.translate(-x, -y);
      const pts = [[0, -150], [125, -105], [115, 40], [0, 150], [-115, 40], [-125, -105]].map(([a, b]) => [x + a, y + b]);
      shape(pts, { fill: S.WB ? P.faint : P.card, stroke: P.blue, lw: 4, prog: S.WB ? pr : 1, glow: 14, wbFillAlpha: 0.4 });
      icon(ic, x, y - 10, 110, S.WB ? P.blue : P.bright, S.WB ? k(pr, 0.5, 1) : 1);
      c.restore();
      const lines = wrap(AR() ? ar : en, 300, 27, 700);
      lines.forEach((ln, j) => text(ln, x, y + 205 + j * 36, { size: 27, weight: 700, color: P.ink, prog: S.WB ? k(t, t0 + 0.8, t0 + 1.3) : k(t, t0 + 0.2, t0 + 0.6) }));
    });
  };

  // 11 — The ask: use of funds + milestones (illustrative)
  scenes[10] = (t, d) => {
    const P = S.P, c = S.ctx;
    headline(10, t);
    const cx = mx(560), cy = 590, r = 180;
    const parts = [[0.40, P.blue, ['Product', 'المنتج']], [0.30, P.bright, ['Go-to-market', 'الوصول للسوق']], [0.15, P.orange, ['SAHEL AI', 'SAHEL AI']], [0.15, P.neutral, ['Compliance & Ops', 'الامتثال والتشغيل']]];
    let a0 = -Math.PI / 2; const dir = AR() ? -1 : 1;
    stroke(circPts(cx, cy, r, 64), { color: S.WB ? P.faint : P.raised, w: 58, prog: S.WB ? k(t, 0.3, 1.0) : k(t, 0.1, 0.5), seed: 9 });
    parts.forEach(([frac, col, lbl], q) => {
      const t0 = 0.7 + q * 0.55, pr = k(t, t0, t0 + 0.6);
      if (pr > 0) stroke(circPts(cx, cy, r, 40, a0 + dir * 0.02, dir * (Math.PI * 2 * frac - 0.04)), { color: col, w: 58, prog: eo(pr), seed: 30 + q });
      a0 += dir * Math.PI * 2 * frac;
      const lx = mx(900), ly = 440 + q * 76;
      box(AR() ? lx - 28 : lx, ly - 26, 28, 28, { r: 6, fill: col, stroke: S.WB ? col : null, prog: pr, wbFillAlpha: 0.9 });
      text(L(lbl), AR() ? lx - 50 : lx + 50, ly, { size: 30, weight: 600, color: P.ink, align: AR() ? 'right' : 'left', prog: S.WB ? k(pr, 0.2, 1) : pr });
      text(Math.round(frac * 100) + '%', mx(1400), ly, { size: 32, weight: 700, kind: 'mono', color: P.ink, align: AR() ? 'left' : 'right', prog: S.WB ? k(pr, 0.6, 1) : pr });
    });
    text(L(['Use of funds', 'استخدام التمويل']), cx, cy + 12, { size: 30, weight: 700, color: P.ink, prog: S.WB ? k(t, 1.0, 1.8) : k(t, 0.6, 1.0) });
    // illustrative badge
    const bp = k(t, 1.2, 1.6); box(mx(900) - (AR() ? 190 : 0), 330, 190, 46, { r: 23, fill: 'none', stroke: P.orange, lw: 2.5, prog: bp });
    text(L(['ILLUSTRATIVE', 'توضيحي']), mx(995), 361, { size: 20, weight: 700, kind: AR() ? 'body' : 'mono', color: P.orange, prog: bp, track: AR() ? 0 : 2 });
    // milestones
    const ms = [['Riyadh pilot', 'تجربة الرياض'], ['Paid workshops', 'ورش مدفوعة'], ['Chains', 'السلاسل'], ['GCC', 'الخليج']];
    const my = 790, x0 = 900, x1 = 1700, mp = k(t, 3.2, d - 1.2);
    stroke([[mx(x0), my], [mx(x1), my]], { color: S.WB ? P.ink2 : P.raised, w: 4, prog: S.WB ? k(t, 2.8, 3.4) : 1, seed: 17 });
    stroke([[mx(x0), my], [mx(x1), my]], { color: P.blue, w: 4, prog: mp, glow: 12, seed: 18 });
    ms.forEach((m, q) => {
      const x = mx(lerp(x0, x1, q / 3)), on = mp >= q / 3 - 0.001 && t > 3.2;
      ring(x, my, 14, { fill: on ? P.blue : (S.WB ? '#FFFFFF' : P.bg), stroke: P.blue, lw: 3, prog: S.WB ? k(t, 3.0 + q * 0.2, 3.3 + q * 0.2) : 1, wbFillAlpha: on ? 0.9 : 0 });
      text(L(m), x, my + 52, { size: 22, weight: 600, color: on ? P.ink : P.muted, prog: S.WB ? k(t, 3.2 + q * 0.3, 3.7 + q * 0.3) : k(t, 2.8, 3.2) });
    });
  };

  // 12 — Close
  scenes[11] = (t, d) => {
    const P = S.P, c = S.ctx, sc = S.data.scenes[11];
    const lp = S.WB ? k(t, 0.2, 1.6) : k(t, 0.1, 1.0);
    if (!S.WB && lp > 0) { const g = c.createRadialGradient(W / 2, 400, 0, W / 2, 400, 520); g.addColorStop(0, `rgba(10,94,215,${0.35 * lp})`); g.addColorStop(1, 'rgba(10,94,215,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    logo(mainLogo(), W / 2, 390, 400, lp);
    const up = eio(k(t, 1.2, 2.2));
    stroke([[W / 2 - 280 * up, 628], [W / 2 + 280 * up, 628]], { color: P.orange, w: 8, glow: 26, seed: 3, prog: up > 0 ? 1 : 0 });
    text(L(sc.onscreen), W / 2, 730, { size: 52, weight: 800, kind: 'head', color: P.ink, prog: S.WB ? k(t, 1.8, 3.4) : k(t, 1.6, 2.4) });
    text(AR() ? sc.onscreen[0] : sc.onscreen[1], W / 2, 790, { size: 30, weight: 500, color: P.muted, prog: S.WB ? k(t, 3.2, 4.2) : k(t, 2.2, 2.9) });
    text('tazamohd@gmail.com', W / 2, 880, { size: 30, weight: 700, kind: 'mono', color: S.WB ? P.blue : P.bright, prog: S.WB ? k(t, 4.0, 4.8) : k(t, 2.8, 3.4) });
    text(L(["Let's talk.", 'لنتحدّث.']), W / 2, 940, { size: 26, weight: 600, color: P.muted, prog: S.WB ? k(t, 4.6, 5.2) : k(t, 3.2, 3.8) });
  };

  // ---------- 9:16 social cutdown: portrait layouts (1080×1920) for the scenes the cut uses ----------
  // Safe zones: top ~250 px and bottom ~360 px stay clear of the Reels / TikTok / Shorts interface.
  const PS = {};
  function pChrome(i, t) { if (i !== 3 && i !== 11) logo(mainLogo(), W / 2, 240, 130, 1, 0.9 * k(t, 0.1, 0.6)); }
  function pHeadline(i, t, o = {}) {
    const sc = S.data.scenes[i], P = S.P, prim = o.text ? L(o.text) : L(sc.onscreen);
    const sec = o.text ? null : (AR() ? sc.onscreen[0] : sc.onscreen[1]);
    const size = o.size ?? 64, lines = wrap(prim, 930, size, 800, 'head'), lh = size * 1.14;
    const pr = S.WB ? k(t, 0.2, 1.5) : k(t, 0.12, 0.8);
    let y = o.y ?? 420;
    lines.forEach((ln, j) => text(ln, W / 2, y + j * lh, { size, weight: 800, kind: 'head', color: P.ink,
      prog: S.WB ? k(pr, j / lines.length, (j + 1) / lines.length) : k(pr, j * 0.25, 0.75 + j * 0.25) }));
    y += (lines.length - 1) * lh;
    if (sec && sec !== prim) wrap(sec, 900, 32, 500).forEach((ln, j) =>
      text(ln, W / 2, y + 58 + j * 44, { size: 32, weight: 500, color: P.muted, prog: S.WB ? k(t, 1.3, 2.2) : k(t, 0.5, 1.2) }));
    return y;
  }
  // Karaoke captions: words laid out in reading order, the spoken word lifted onto a blue pill.
  function pCaption(i, t, d, j) {
    if (!S.captions || i === 11) return;
    const P = S.P, c = S.ctx, tm = S.timing[S.lang], line = L(S.data.scenes[i].vo), rtl = hasAr(line);
    const lead = j === 0 ? tm.leadFirst : tm.lead, voDur = tm.vo[j];
    const a = k(t, lead - 0.25, lead + 0.15) * (1 - k(t, d - 0.25, d)); if (a <= 0) return;
    const size = 42, lh = 60, maxW = 880;
    c.save(); c.font = font(size, 700, 'body', line); c.direction = rtl ? 'rtl' : 'ltr';
    const words = line.split(' '), space = Math.max(c.measureText(' ').width, size * 0.32), ws = words.map(w => c.measureText(w).width);
    const rows = []; let row = [], rw = 0;
    words.forEach((w, q) => { const add = (row.length ? space : 0) + ws[q]; if (rw + add > maxW && row.length) { rows.push({ row, rw }); row = [q]; rw = ws[q]; } else { row.push(q); rw += add; } });
    if (row.length) rows.push({ row, rw });
    c.restore();
    const chars = words.map(w => w.length + 1), totalC = chars.reduce((x, y) => x + y, 0);
    const u = clamp((t - lead) / Math.max(voDur, 0.1));
    let acc = 0, active = -1; for (let q = 0; q < words.length; q++) { acc += chars[q] / totalC; if (u < acc) { active = q; break; } }
    if (u >= 1) active = -1;
    const bh = rows.length * lh + 44, by = 1560 - bh;
    c.save(); c.globalAlpha = a;
    box(70, by, 940, bh, { r: 22, fill: S.WB ? '#FFFFFF' : 'rgba(7,21,42,0.82)', stroke: S.WB ? P.faint : 'rgba(11,179,255,0.22)', lw: 2 });
    rows.forEach((r, ri) => {
      const y = by + 22 + lh * ri + lh * 0.72;
      let x = rtl ? W / 2 + r.rw / 2 : W / 2 - r.rw / 2;
      r.row.forEach(q => {
        const w = ws[q], x0 = rtl ? x - w : x, on = q === active, past = active === -1 ? u >= 1 : q < active;
        if (on) box(x0 - 10, y - size * 0.9, w + 20, size * 1.25, { r: 12, fill: P.blue, stroke: null, wbFill: P.blue, wbFillAlpha: 0.9 });
        text(words[q], x, y, { size, weight: 700, align: rtl ? 'right' : 'left',
          color: on ? '#FFFFFF' : (past || u === 0 ? (S.WB ? P.ink : '#FFFFFF') : (S.WB ? P.muted : '#9BA4B0')) });
        x += rtl ? -(w + space) : w + space;
      });
    });
    c.restore();
  }
  function pCard(x, y, rot, j, pr) {
    const P = S.P, c = S.ctx; if (pr <= 0) return;
    c.save(); c.translate(x + 95, y + 90); c.rotate(rot); c.translate(-95, -90);
    box(0, 0, 190, 180, { r: 4, fill: P.paper, stroke: S.WB ? P.ink2 : null, lw: 2.4, prog: pr, shadow: 12 });
    for (let l = 0; l < 4; l++) stroke([[20, 50 + l * 30], [20 + 150 * (0.55 + hash(j * 7 + l) * 0.45), 50 + l * 30]], { color: P.paperInk, w: 3, prog: k(pr, 0.4 + l * 0.12, 0.7 + l * 0.12), seed: j * 11 + l });
    if (!S.WB) { c.fillStyle = 'rgba(60,45,30,0.18)'; c.beginPath(); c.ellipse(130 + hash(j) * 30, 130, 26, 16, 0.4, 0, Math.PI * 2); c.fill(); }
    ring(95, 14, 9, { fill: P.neutral, stroke: S.WB ? P.ink : null, prog: pr });
    c.restore();
  }

  PS[0] = (t, d) => {                                                   // hook
    const P = S.P, c = S.ctx, z = 1 + 0.07 * eio(t / d);
    c.save(); c.translate(W / 2, 950); c.scale(z, z); c.translate(-W / 2, -950);
    box(90, 620, 900, 470, { r: 14, fill: P.board, stroke: S.WB ? P.ink : '#27446A', lw: 3, prog: S.WB ? k(t, 0.1, 1.1) : k(t, 0, 0.7), wbFill: '#94A3B8', wbFillAlpha: 0.08 });
    [[40, 40, -0.08], [340, 30, 0.06], [640, 50, -0.04], [70, 255, 0.07], [370, 250, -0.06]].forEach(([cx, cy, rot], j) =>
      pCard(90 + cx, 620 + cy, rot + Math.sin(t * 1.3 + j) * 0.01, j, S.WB ? k(t, 0.8 + j * 0.4, 1.4 + j * 0.4) : k(t, 0.25 + j * 0.2, 0.8 + j * 0.2)));
    const pw = 300, px = AR() ? 100 : W - 100 - pw, py = 990, buzz = Math.sin(t * 70) * 3 * (Math.sin(t * 2.2) > 0.4 ? 1 : 0);
    c.save(); c.translate(buzz, 0);
    box(px, py, pw, 350, { r: 38, fill: S.WB ? '#FFFFFF' : '#0A1628', stroke: S.WB ? P.ink : '#2B4466', lw: 4, prog: S.WB ? k(t, 1.2, 2.1) : k(t, 0.4, 1.0), shadow: 30 });
    const msgs = [['Is my car ready?', 'هل سيارتي جاهزة؟'], ['Price for brakes?', 'كم سعر الفرامل؟'], ['Where is my car?', 'وين سيارتي؟']];
    msgs.slice(0, Math.min(3, Math.floor(k(t, 1.2, d - 1) * 4))).forEach((m, q) => {
      const yy = py + 50 + q * 96, pr = S.WB ? k(t, 2.1 + q * 0.6, 2.6 + q * 0.6) : 1;
      box(px + 20, yy, pw - 40, 80, { r: 14, fill: S.WB ? '#FFFFFF' : '#1B2F4D', stroke: S.WB ? P.ink2 : null, lw: 2, prog: pr });
      text(L(m), AR() ? px + pw - 38 : px + 38, yy + 50, { size: 24, weight: 600, color: P.ink2, align: AR() ? 'right' : 'left', prog: pr });
    });
    ring(AR() ? px + 18 : px + pw - 18, py + 6, 30, { fill: S.WB ? '#FFFFFF' : P.ink2, stroke: S.WB ? P.orange : null, lw: 3, prog: S.WB ? k(t, 2.0, 2.5) : k(t, 0.9, 1.3) });
    text(String(Math.floor(3 + k(t, 1.2, d) * 14)), AR() ? px + 18 : px + pw - 18, py + 17, { size: 28, weight: 800, kind: 'mono', color: S.WB ? P.orange : P.bg, prog: S.WB ? k(t, 2.3, 2.6) : k(t, 0.9, 1.3) });
    c.restore();
    for (let m = 0; m < 2; m++) {
      const u = eio(k(t, 1.8 + m * 1.0, 4.2 + m * 1.0)); if (u <= 0) continue;
      c.save(); c.translate(mx(300 + m * 60 - u * 120), 1040 + u * 220); c.rotate((AR() ? 1 : -1) * (0.1 + u * 0.45)); c.globalAlpha = 1 - k(u, 0.75, 1);
      box(-80, -100, 160, 200, { r: 4, fill: P.paper, stroke: S.WB ? P.ink2 : null, lw: 2.2, shadow: 14, prog: S.WB ? k(u, 0, 0.4) : 1 });
      text(L(['INVOICE', 'فاتورة']), 0, -56, { size: 20, weight: 800, kind: 'mono', color: P.paperInk, prog: S.WB ? k(u, 0.3, 0.6) : 1 });
      c.restore();
    }
    c.restore();
    pHeadline(0, t);
  };

  PS[2] = (t, d) => {                                                   // why now
    const P = S.P, c = S.ctx;
    pHeadline(2, t);
    const sx = mx(290), sy = 840, land = S.WB ? 1 : k(t, 0.5, 1.2), sc = (S.WB ? 1 : lerp(1.8, 1, eo(land))) * 0.8, sp = S.WB ? k(t, 0.7, 2.4) : land;
    c.save(); c.translate(sx, sy); c.rotate(-0.12); c.scale(sc, sc); c.globalAlpha = S.WB ? 1 : eo(land);
    stroke(circPts(0, 0, 185, 64), { color: P.blue, w: 10, prog: sp, seed: 21 });
    stroke(circPts(0, 0, 150, 64), { color: P.blue, w: 4, prog: sp, seed: 22 });
    text('ZATCA', 0, -8, { size: 66, weight: 800, kind: 'head', color: P.blue, prog: S.WB ? k(t, 1.7, 2.4) : 1, track: 4 });
    text('FATOORA · فاتورة', 0, 44, { size: 26, weight: 700, color: P.blue, prog: S.WB ? k(t, 2.3, 2.9) : 1 });
    icon('check', 0, 100, 70, P.orange, S.WB ? k(t, 2.9, 3.3) : 1);
    c.restore();
    const f = k(t, 1.15, 2.2); if (f > 0 && f < 1) stroke(circPts(sx, sy, 155 + f * 110, 64), { color: P.orange, w: 6 * (1 - f), alpha: 1 - f, glow: 30 });
    const pxc = mx(790), r = 150, pp = S.WB ? k(t, 2.6, 4.8) : k(t, 1.8, 3.8), dir = AR() ? -1 : 1, offA = Math.PI * 2 * 0.75 * eio(pp);
    const seg = (a0, a1, col, al) => { const pts = [[pxc, sy]]; for (let q = 0; q <= 50; q++) { const a = a0 + (a1 - a0) * q / 50; pts.push([pxc + Math.cos(a) * r, sy + Math.sin(a) * r]); } fill(pts, col, al); };
    ring(pxc, sy, r, { fill: 'none', stroke: S.WB ? P.ink2 : P.raised, lw: 3, prog: S.WB ? k(t, 2.2, 3.0) : k(t, 1.6, 2.0) });
    if (offA > 0) seg(-Math.PI / 2, -Math.PI / 2 + dir * offA, S.WB ? P.neutral : '#3A4A60', S.WB ? 0.55 : 1);
    if (pp >= 1) seg(-Math.PI / 2 + dir * offA, -Math.PI / 2 + dir * Math.PI * 2, P.blue, k(t, 3.8, 4.4) * (S.WB ? 0.8 : 1));
    ring(pxc, sy, 76, { fill: S.WB ? '#FFFFFF' : P.bg, prog: k(t, 1.8, 2.2) });
    text(Math.round(75 * eio(pp)) + '%', pxc, sy + 16, { size: 50, weight: 800, kind: 'mono', color: P.ink, prog: k(t, 1.8, 2.2) });
    wrap(L(['e-invoicing is mandatory', 'الفوترة الإلكترونية إلزامية']), 380, 30, 700).forEach((ln, q) => text(ln, sx, 1070 + q * 40, { size: 30, weight: 700, color: P.ink, prog: S.WB ? k(t, 3.1, 3.9) : k(t, 1.4, 1.9) }));
    wrap(L(['of workshops still offline', 'من الورش خارج الرقمنة']), 380, 30, 700).forEach((ln, q) => text(ln, pxc, 1070 + q * 40, { size: 30, weight: 700, color: P.ink, prog: S.WB ? k(t, 4.6, 5.4) : k(t, 2.8, 3.3) }));
  };

  PS[3] = (t, d) => {                                                   // reveal
    const P = S.P, c = S.ctx;
    const bladeX = lerp(-200, W + 200, eio(k(t, 0.3, 1.9))), bx = AR() ? W - bladeX : bladeX;
    const cols = 3, rows = 4, tw = 280, th = 150, gap = 20, gx = (W - cols * tw - (cols - 1) * gap) / 2, gy = 560;
    const dim = 1 - 0.7 * k(t, 2.3, 3.1);
    for (let q = 0; q < cols * rows; q++) {
      const ci = q % cols, ri = Math.floor(q / cols);
      const sx = 60 + hash(q * 5.1) * (W - 300), sy = 540 + hash(q * 2.3) * 700, srot = (hash(q) - 0.5) * 0.7;
      const tx = gx + ci * (tw + gap), ty = gy + ri * (th + gap), rel = (AR() ? W - sx : sx) / W;
      const u = (AR() ? bx < sx + 90 : bx > sx + 90) ? eo(k(t, 0.3 + rel * 1.6, 0.9 + rel * 1.6)) : 0;
      const x = lerp(sx, tx, u), y = lerp(sy, ty, u), rot = lerp(srot, 0, u), w = lerp(170, tw, u), h = lerp(160, th, u);
      c.save(); c.globalAlpha = dim; c.translate(x + w / 2, y + h / 2); c.rotate(rot);
      if (u < 1) box(-w / 2, -h / 2, w, h, { r: 4, fill: P.paper, alpha: 1 - u, stroke: S.WB ? P.ink2 : null, lw: 2 });
      if (u > 0) {
        box(-w / 2, -h / 2, w, h, { r: 14, fill: S.WB ? P.faint : P.card, stroke: P.blue, lw: 2.5, alpha: u, prog: S.WB ? u : 1, wbFillAlpha: 0.35 });
        stroke([[-w / 2 + 22, -h / 2 + 34], [-w / 2 + 102, -h / 2 + 34]], { color: P.bright, w: 5, alpha: u, prog: u, seed: q });
        stroke([[-w / 2 + 22, -h / 2 + 70], [w / 2 - 30, -h / 2 + 70]], { color: S.WB ? P.neutral : P.raised, w: 4, alpha: u, prog: u, seed: q + 50 });
      }
      c.restore();
    }
    if (t > 0.25 && t < 2.0) {
      if (S.WB) stroke([[bx, 500], [bx + 20, 1300]], { color: P.blue, w: 14, alpha: 0.85, seed: 77 });
      else { const g = c.createLinearGradient(bx - 140, 0, bx + 140, 0); g.addColorStop(0, 'rgba(11,179,255,0)'); g.addColorStop(0.5, 'rgba(11,179,255,0.55)'); g.addColorStop(1, 'rgba(11,179,255,0)'); c.fillStyle = g; c.fillRect(bx - 140, 0, 280, H); c.fillStyle = '#FFFFFF'; c.fillRect(bx - 2, 0, 4, H); }
    }
    const lp = S.WB ? k(t, 2.5, 3.9) : k(t, 2.4, 3.3);
    if (!S.WB && lp > 0) { const g = c.createRadialGradient(W / 2, 880, 0, W / 2, 880, 520); g.addColorStop(0, `rgba(10,94,215,${0.5 * lp})`); g.addColorStop(1, 'rgba(10,94,215,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    logo(mainLogo(), W / 2, 880, 600, lp);
    text(AR() ? 'SALIS AUTO' : 'سلس أوتو', W / 2, 1250, { size: 44, weight: 700, color: P.muted, prog: S.WB ? k(t, 3.9, 4.6) : k(t, 3.1, 3.7), track: AR() ? 6 : 0 });
  };

  PS[4] = (t, d) => {                                                   // workflow, top to bottom
    const P = S.P;
    pHeadline(4, t);
    const n = NODES.length, x = mx(250), y0 = 600, sp = 112, step = (d - 2.0) / n, at = q => 0.6 + q * step;
    stroke([[x, y0], [x, y0 + sp * (n - 1)]], { color: S.WB ? P.faint : P.raised, w: 6, prog: S.WB ? k(t, 0.3, 1.1) : k(t, 0, 0.5), seed: 2 });
    stroke([[x, y0], [x, y0 + sp * (n - 1)]], { color: P.blue, w: 6, prog: clamp((t - at(0)) / (step * (n - 1))), glow: 16, seed: 3 });
    NODES.forEach(([en, ar, ic], q) => {
      const y = y0 + q * sp, on = k(t, at(q), at(q) + 0.3), appear = S.WB ? k(t, 0.3 + q * 0.1, 0.9 + q * 0.1) : 1, zatca = q === 4, col = zatca ? P.orange : P.blue;
      ring(x, y, 44, { fill: S.WB ? '#FFFFFF' : P.card, stroke: on > 0 ? col : (S.WB ? P.ink2 : P.raised), lw: on > 0 ? 5 : 3, prog: appear, glow: on > 0 ? 18 : 0 });
      icon(ic, x, y, 46, on > 0 ? (zatca ? P.orange : (S.WB ? P.blue : P.ink)) : P.neutral, S.WB ? appear : 1);
      if (zatca && on > 0 && on < 1) stroke(circPts(x, y, 44 + on * 50), { color: P.orange, w: 5 * (1 - on), alpha: 1 - on, glow: 24 });
      text(String(q + 1).padStart(2, '0'), mx(140), y + 8, { size: 22, weight: 700, kind: 'mono', color: on > 0 ? col : P.muted, prog: S.WB ? on : k(t, 0.4, 0.8) });
      text(AR() ? ar : en, mx(330), y + 13, { size: 38, weight: 700, color: on > 0 ? P.ink : P.muted, align: AR() ? 'right' : 'left', prog: S.WB ? k(t, at(q), at(q) + 0.45) : k(t, 0.4, 0.8) });
    });
  };

  PS[6] = (t, d) => {                                                   // SAHEL
    const P = S.P, c = S.ctx, cx = W / 2, cy = 880;
    if (!S.WB) { c.fillStyle = `rgba(3,10,22,${0.5 * k(t, 0, 0.8)})`; c.fillRect(0, 0, W, H); }
    pHeadline(6, t);
    const ecg = []; for (let x = 40; x <= W - 40; x += 6) { const ph = ((x - 40) % 330) / 330; let yy = 0; if (ph > 0.42 && ph < 0.46) yy = -60; else if (ph >= 0.46 && ph < 0.5) yy = 90; else if (ph >= 0.5 && ph < 0.55) yy = -140; else if (ph >= 0.55 && ph < 0.6) yy = 40; ecg.push([AR() ? W - x : x, cy + yy * 0.55]); }
    stroke(ecg, { color: P.bright, w: 4, prog: S.WB ? k(t, 0.3, 2.2) : k(t, 0.2, 1.6), glow: 18, seed: 12, alpha: 0.85 });
    const ag = [['Parts', 'القطع', 'box'], ['Bays', 'الورشة', 'wrench'], ['Billing', 'الفوترة', 'card'], ['Customers', 'العملاء', 'people'], ['Stock', 'المخزون', 'doc'], ['Compliance', 'الامتثال', 'shield']];
    ag.forEach(([en, ar, ic], q) => {
      const a = -Math.PI / 2 + (q / 6) * Math.PI * 2 + t * 0.14, x = cx + Math.cos(a) * 330, y = cy + Math.sin(a) * 230;
      const pr = S.WB ? k(t, 1.6 + q * 0.25, 2.1 + q * 0.25) : k(t, 1.0 + q * 0.12, 1.5 + q * 0.12);
      stroke([[cx, cy], [x, y]], { color: P.blue, w: 2, prog: pr, alpha: 0.7, seed: q + 3 });
      const pulse = (t * 1.1 + q / 6) % 1;
      if (!S.WB && pr >= 1) { c.save(); c.fillStyle = P.bright; c.globalAlpha = 1 - pulse; c.beginPath(); c.arc(lerp(cx, x, pulse), lerp(cy, y, pulse), 5, 0, Math.PI * 2); c.fill(); c.restore(); }
      ring(x, y, 38, { fill: S.WB ? '#FFFFFF' : P.card, stroke: P.blue, lw: 3, prog: pr });
      icon(ic, x, y, 42, S.WB ? P.blue : P.ink, pr);
      text(AR() ? ar : en, x, y + 66, { size: 22, weight: 600, color: P.muted, prog: pr });
    });
    const beat = t % 1.1, pulse = 1 + 0.08 * Math.exp(-Math.pow((beat - 0.1) / 0.05, 2)) + 0.05 * Math.exp(-Math.pow((beat - 0.28) / 0.05, 2));
    const hp = S.WB ? k(t, 0.5, 1.6) : k(t, 0.4, 1.0);
    c.save(); c.translate(cx, cy); c.scale(pulse, pulse); c.translate(-cx, -cy);
    if (!S.WB && hp > 0) { const g = c.createRadialGradient(cx, cy, 0, cx, cy, 240); g.addColorStop(0, `rgba(11,179,255,${0.45 * hp})`); g.addColorStop(1, 'rgba(11,179,255,0)'); c.fillStyle = g; c.fillRect(cx - 280, cy - 280, 560, 560); }
    ring(cx, cy, 92, { fill: S.WB ? '#FFFFFF' : P.blue, stroke: S.WB ? P.blue : P.bright, lw: 5, prog: hp, glow: 30 });
    text('SAHEL', cx, cy + 15, { size: 40, weight: 800, kind: 'head', color: S.WB ? P.blue : '#FFFFFF', prog: S.WB ? k(t, 1.4, 2.0) : hp, track: 3 });
    c.restore();
    const adv = [['Low stock: brake pads · reorder 24', 'مخزون منخفض: فحمات الفرامل · اطلب 24'], ['Estimate follow-up due · 3 customers', 'متابعة تقديرات مستحقة · 3 عملاء'], ['Rebalance technician load · Bay 3', 'إعادة توزيع أحمال الفنيين · المنصة 3']];
    const at0 = S.WB ? 3.0 : 2.2, slot = Math.max(1.2, (d - at0 - 0.3) / 3), q = Math.floor((t - at0) / slot);
    if (t >= at0 && q < 3) {
      const lt = t - at0 - q * slot, pr = S.WB ? k(lt, 0, 0.7) : eo(k(lt, 0, 0.35)), out = q < 2 ? k(lt, slot - 0.25, slot) : 0;
      c.save(); c.globalAlpha = 1 - out; c.translate(0, S.WB ? 0 : (1 - pr) * 40);
      box(90, 1200, 900, 80, { r: 16, fill: S.WB ? '#FFFFFF' : 'rgba(15,39,71,0.96)', stroke: P.orange, lw: 2.5, prog: S.WB ? pr : 1, alpha: S.WB ? 1 : pr });
      text(L(adv[q]), W / 2, 1251, { size: 28, weight: 600, color: P.ink, prog: S.WB ? k(pr, 0.4, 1) : 1, alpha: S.WB ? 1 : pr });
      c.restore();
    }
  };

  PS[7] = (t, d) => {                                                   // market, stacked
    const P = S.P;
    pHeadline(7, t, { text: ['The opportunity', 'الفرصة'], size: 56 });
    const items = [[v => v.toFixed(1) + 'M', 23.7, ['vehicles in Saudi Arabia', 'مركبة في السعودية']],
      [v => '$' + v.toFixed(2) + 'B', 2.47, ['service market by 2030', 'سوق الخدمات بحلول 2030']],
      [v => v.toFixed(1) + '%', 9.8, ['garage-software CAGR', 'نمو برمجيات الورش سنوياً']]];
    const gap = (d - 2.2) / 3;
    items.forEach(([fmt, val, lbl], q) => {
      const y = 690 + q * 250, t0 = 0.4 + q * gap, u = eo(k(t, t0, t0 + 1.3)), pr = S.WB ? k(t, t0, t0 + 0.6) : k(t, t0, t0 + 0.3);
      text(fmt(val * u), W / 2, y, { size: 124, weight: 800, kind: 'head', color: P.ink, prog: pr, track: -3 });
      stroke([[W / 2 - 200, y + 42], [W / 2 + 200, y + 42]], { color: S.WB ? P.faint : P.raised, w: 12, prog: pr, seed: q });
      stroke([[mx(W / 2 - 200), y + 42], [mx(W / 2 + 200), y + 42]], { color: P.orange, w: 12, prog: u, glow: 16, seed: q + 5 });
      text(L(lbl), W / 2, y + 96, { size: 32, weight: 600, color: P.muted, prog: S.WB ? k(t, t0 + 0.7, t0 + 1.4) : k(t, t0 + 0.3, t0 + 0.8) });
    });
    text('psmarketresearch.com · arabwheels.sa · businessresearchinsights.com', W / 2, 1330, { size: 17, weight: 500, kind: 'mono', color: P.muted, prog: k(t, d - 2.8, d - 2.2), alpha: 0.8 });
  };

  PS[11] = (t, d) => {                                                  // close
    const P = S.P, c = S.ctx, sc = S.data.scenes[11];
    const lp = S.WB ? k(t, 0.2, 1.5) : k(t, 0.1, 0.9);
    if (!S.WB && lp > 0) { const g = c.createRadialGradient(W / 2, 760, 0, W / 2, 760, 560); g.addColorStop(0, `rgba(10,94,215,${0.4 * lp})`); g.addColorStop(1, 'rgba(10,94,215,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    logo(mainLogo(), W / 2, 740, 540, lp);
    const up = eio(k(t, 1.1, 2.0));
    if (up > 0) stroke([[W / 2 - 300 * up, 1050], [W / 2 + 300 * up, 1050]], { color: P.orange, w: 9, glow: 26, seed: 3 });
    const lines = wrap(L(sc.onscreen), 920, 58, 800, 'head');
    lines.forEach((ln, q) => text(ln, W / 2, 1160 + q * 68, { size: 58, weight: 800, kind: 'head', color: P.ink, prog: S.WB ? k(t, 1.6 + q * 0.8, 2.4 + q * 0.8) : k(t, 1.5 + q * 0.15, 2.2 + q * 0.15) }));
    const yb = 1160 + (lines.length - 1) * 68;
    text('tazamohd@gmail.com', W / 2, yb + 110, { size: 34, weight: 700, kind: 'mono', color: S.WB ? P.blue : P.bright, prog: S.WB ? k(t, 3.4, 4.2) : k(t, 2.6, 3.2) });
    text(L(["Let's talk.", 'لنتحدّث.']), W / 2, yb + 170, { size: 30, weight: 600, color: P.muted, prog: S.WB ? k(t, 4.0, 4.6) : k(t, 3.0, 3.6) });
  };

  // ---------- timeline ----------
  function durs() { return S.timing[S.lang].durs; }
  function total() { return durs().reduce((a, b) => a + b, 0); }
  function sceneAt(t) {
    const ds = durs(); let acc = 0;
    for (let i = 0; i < ds.length; i++) { if (t < acc + ds[i] || i === ds.length - 1) return { i, t: Math.max(0, t - acc), d: ds[i], start: acc }; acc += ds[i]; }
  }
  function renderFrame(tg) {
    const c = S.ctx; S.P = PAL[S.style]; S.WB = S.style === 'wb'; S.pen = null;
    W = S.portrait ? 1080 : 1920; H = S.portrait ? 1920 : 1080;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
    const { i: j, t, d } = sceneAt(Math.min(tg, total() - 0.001));
    const i = S.cut ? S.cut[j] : j;                                  // j = position in this cut, i = storyboard scene
    background(i, t);
    if (S.portrait) {
      const punch = 1 + 0.035 * (1 - eo(k(t, 0, 0.5)));             // social punch-in on every cut
      c.save(); c.translate(W / 2, H / 2); c.scale(punch, punch); c.translate(-W / 2, -H / 2);
      PS[i](t, d); c.restore();
      pChrome(i, t); pCaption(i, t, d, j);
    } else { scenes[i](t, d); chrome(i, t, d); caption(i, t, d); }
    marker();
    if (i < 3) grain(tg, 0.10);
    const P = S.P;                                                   // scene transitions
    const fin = j === 0 ? k(t, 0, 0.8) : k(t, 0, S.WB ? 0.45 : 0.3);
    let cover = 1 - eo(fin);
    if (i === 11) cover = Math.max(cover, k(t, d - 1.3, d - 0.1));
    if (cover > 0) { c.save(); c.globalAlpha = cover; c.fillStyle = S.WB ? '#FFFFFF' : (j === 0 || i === 11 ? '#000000' : P.bg); c.fillRect(0, 0, W, H); c.restore(); }
    if (S.WB && j !== 0 && t < 0.45) {                               // whiteboard eraser wipe between scenes
      const u = eio(t / 0.45), ex = AR() ? W - u * (W + 300) : u * (W + 300) - 300;
      c.save(); c.fillStyle = '#FFFFFF'; if (AR()) c.fillRect(0, 0, ex + 150, H); else c.fillRect(ex + 150, 0, W, H);
      c.fillStyle = '#1E3A5F'; c.fillRect(ex, 0, 150, H); c.fillStyle = '#F97316'; c.fillRect(ex + (AR() ? 130 : 0), 0, 20, H); c.restore();
    }
  }
  function makeGrain() {
    const g = document.createElement('canvas'); g.width = g.height = 256; const gc = g.getContext('2d');
    const im = gc.createImageData(256, 256); for (let q = 0; q < im.data.length; q += 4) { const v = Math.random() * 255; im.data[q] = im.data[q + 1] = im.data[q + 2] = v; im.data[q + 3] = 255; }
    gc.putImageData(im, 0, 0); S.grain = g;
  }
  async function init(canvas, data, timing, logoSrc) {
    S.ctx = canvas.getContext('2d'); S.data = data; S.timing = timing; makeGrain();
    await Promise.all(Object.entries(logoSrc).map(([key, src]) => new Promise(res => { const im = new Image(); im.onload = () => { S.logos[key] = im; res(); }; im.onerror = res; im.src = src; })));
    const faces = ['800 60px Montserrat', '700 30px Inter', '500 30px Inter', '700 30px "Noto Sans Arabic"', '500 30px "Noto Sans Arabic"', '800 30px "Noto Sans Arabic"', '700 30px "JetBrains Mono"'];
    try { await Promise.all(faces.map(f => document.fonts.load(f, 'Aa سلس 1'))); } catch (e) { /* fall back to system faces */ }
  }
  window.SALIS = { init, renderFrame, sceneAt, total, durs, set: (o) => Object.assign(S, o), get state() { return S; }, W, H };
})();
