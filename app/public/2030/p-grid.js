/* ═══════════════════════════════════════════════════════════════════════
   The Network page — the sourcing canvas, the five portals, and two
   generated feeds (orders and the store floor).
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var OS = window.SalisOS;
  var $ = OS.$, rand = OS.rand, pick = OS.pick, between = OS.between, pad = OS.pad, reduced = OS.reduced;
  var pal = OS.palette();
  OS.onMood(function (p) { pal = p; });

  /* ── The flow: suppliers → branch store → bays ───────────────────── */
  var LIBS = ['TOYOTA OEM', 'GULF PARTS CO', 'BOSCH DIST.', 'AL-JAZIRA TYRES', 'DENSO GULF'];

  function mesh() {
    var cv = $('#meshCanvas'), ctx = cv && cv.getContext('2d');
    if (!ctx) return;
    var w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function libPos(i) { return [w * 0.14, h * (0.20 + (i / (LIBS.length - 1)) * 0.60)]; }
    function bayPos(i) { return [w * 0.87, h * (0.13 + (i / 8) * 0.74)]; }
    function corePos() { return [w * 0.50, h * 0.50]; }

    var packets = [];
    function spawn() {
      packets.push({
        from: Math.floor(rand() * LIBS.length),
        to: Math.floor(rand() * 9),
        t: 0,
        sp: between(0.30, 0.62),
        pri: rand() < 0.18
      });
      if (packets.length > 14) packets.shift();
    }

    var t0 = performance.now(), lastSpawn = 0;
    function frame(now) {
      var t = (now - t0) / 1000, dt = 1 / 60;
      ctx.clearRect(0, 0, w, h);
      var core = corePos();

      /* Static wiring, so the flow has something to run along. */
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(' + pal.cyanRgb + ',.13)';
      for (var i = 0; i < LIBS.length; i++) {
        var p = libPos(i);
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(core[0], core[1]); ctx.stroke();
      }
      for (var b = 0; b < 9; b++) {
        var q = bayPos(b);
        ctx.beginPath(); ctx.moveTo(core[0], core[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
      }

      if (!reduced && now - lastSpawn > 620) { spawn(); lastSpawn = now; }

      packets.forEach(function (pk) {
        if (pk.t < 2) pk.t = Math.min(2, pk.t + pk.sp * dt * 2.2);
        var col = pk.pri ? pal.emberRgb : pal.cyanRgb;
        var a, bb, u;
        if (pk.t <= 1) { a = libPos(pk.from); bb = core; u = pk.t; }
        else { a = core; bb = bayPos(pk.to); u = pk.t - 1; }
        var x = a[0] + (bb[0] - a[0]) * u;
        var y = a[1] + (bb[1] - a[1]) * u;
        var fade = pk.t >= 2 ? 0 : 1;
        if (!fade) return;
        ctx.strokeStyle = 'rgba(' + col + ',.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(a[0] + (bb[0] - a[0]) * Math.max(0, u - 0.16),
                   a[1] + (bb[1] - a[1]) * Math.max(0, u - 0.16));
        ctx.lineTo(x, y); ctx.stroke();
        ctx.fillStyle = 'rgba(' + col + ',.95)';
        ctx.beginPath(); ctx.arc(x, y, 2.7, 0, Math.PI * 2); ctx.fill();
      });
      packets = packets.filter(function (pk) { return pk.t < 2; });

      /* Libraries */
      ctx.font = '10px ui-monospace, monospace';
      for (var l = 0; l < LIBS.length; l++) {
        var lp = libPos(l);
        ctx.save(); ctx.translate(lp[0], lp[1]); ctx.rotate(Math.PI / 4);
        ctx.strokeStyle = pal.cyan; ctx.lineWidth = 1.2; ctx.strokeRect(-4, -4, 8, 8);
        ctx.restore();
        if (w > 620) {
          ctx.fillStyle = 'rgba(' + pal.labelRgb + ',.8)';
          ctx.textAlign = 'end';
          ctx.fillText(LIBS[l], lp[0] - 12, lp[1] + 3.5);
        }
      }

      /* Branch store — a hexagon with a rotating inner ring */
      var r = Math.min(w, h) * 0.075;
      ctx.strokeStyle = 'rgba(' + pal.cyanRgb + ',.75)'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (var k = 0; k < 6; k++) {
        var ang = (k / 6) * Math.PI * 2 - Math.PI / 2;
        var px = core[0] + Math.cos(ang) * r, py = core[1] + Math.sin(ang) * r;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.stroke();
      ctx.save();
      ctx.translate(core[0], core[1]);
      ctx.rotate(reduced ? 0 : t * 0.9);
      ctx.strokeStyle = 'rgba(' + pal.emberRgb + ',.75)';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.52, 0.3, 2.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.52, 3.4, 5.6); ctx.stroke();
      ctx.restore();
      var glow = ctx.createRadialGradient(core[0], core[1], 0, core[0], core[1], r * 2.4);
      glow.addColorStop(0, 'rgba(' + pal.cyanRgb + ',.16)');
      glow.addColorStop(1, 'rgba(' + pal.cyanRgb + ',0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(core[0], core[1], r * 2.4, 0, Math.PI * 2); ctx.fill();
      if (w > 620) {
        ctx.fillStyle = pal.vertex; ctx.textAlign = 'center';
        ctx.fillText('BRANCH STORE', core[0], core[1] + r + 20);
      }

      /* Bays */
      for (var n = 0; n < 9; n++) {
        var bp = bayPos(n);
        ctx.save(); ctx.translate(bp[0], bp[1]); ctx.rotate(Math.PI / 4);
        ctx.strokeStyle = 'rgba(' + pal.cyanRgb + ',.7)'; ctx.lineWidth = 1.1;
        ctx.strokeRect(-3.5, -3.5, 7, 7);
        ctx.restore();
        if (w > 620) {
          ctx.fillStyle = 'rgba(' + pal.labelRgb + ',.8)'; ctx.textAlign = 'start';
          ctx.fillText('BAY ' + pad(n + 1), bp[0] + 12, bp[1] + 3.5);
        }
      }

      raf = live ? requestAnimationFrame(frame) : 0;
    }

    var raf = 0, live = !reduced;
    resize();
    window.addEventListener('resize', resize);
    for (var s = 0; s < 5; s++) spawn();
    /* Off-screen or hidden tab: stop repainting. */
    OS.onVisible(cv, function (on) {
      live = on && !reduced;
      if (live) { if (!raf) raf = requestAnimationFrame(frame); }
      else { cancelAnimationFrame(raf); raf = 0; }
    });
    OS.onMood(function () { if (reduced) frame(performance.now()); });
    if (reduced) frame(performance.now());
    else raf = requestAnimationFrame(frame);
  }

  /* ── Five doors ─────────────────────────────────────────────────── */
  var PORTALS = [
    { name: 'The customer door', then: 'Customer app',
      body: 'One car&rsquo;s life. Bookings, the estimate waiting for a signature, the service history ' +
            'they own outright, and the invoice they keep long after they have sold the car.',
      sees: ['Their own vehicles and no one else&rsquo;s', 'Estimates, to sign or decline',
             'Appointments and reminders', 'Invoices, kept for the car&rsquo;s life'] },
    { name: 'The technician door', then: 'Technician portal',
      body: 'Short, unambiguous instructions on a phone, in Arabic, operable with one hand — because ' +
            'the other one is holding the part. Time clock, the next hour, and nothing about money.',
      sees: ['Only jobs assigned to them', 'Parts request against the job', 'Time clock and attendance',
             'Guides and documentation'] },
    { name: 'The supplier door', then: 'Supplier portal',
      body: 'Stock in, orders out. A supplier sees the orders placed with it and the availability it ' +
            'publishes back — and nothing at all about the supplier beside it.',
      sees: ['Its own orders only', 'Its own catalogue and prices', 'Delivery state',
             'No customer data, ever'] },
    { name: 'The fleet door', then: 'Fleet manager portal',
      body: 'A company’s vehicles in the workshop, in one place. The fleet manager answers the estimates, follows the monthly statement and asks for service — for their own account and no other.',
      sees: ['Its own fleet account only', 'Estimates, to approve or decline line by line', 'An auto-approval limit it sets; extra work always asks again', 'The monthly statement'] },
    { name: 'The insurer door', then: 'Insurer portal',
      body: 'The claims waiting on an assessor’s answer, each with its estimate lines and photos. Approve a line, part of it or none of it — and see the supplementary estimate when the repair turns up more.',
      sees: ['Its own claims only', 'Approve, part-approve or decline each line', 'Supplementary estimates for extra work', 'Nothing about other insurers or the garage’s margins'] }
  ];

  function portals() {
    $('#portalCards').innerHTML = PORTALS.map(function (p, i) {
      return '<article class="panel card rise">' +
        '<i class="corner tl"></i><i class="corner br"></i>' +
        '<div class="idx"><span>DOOR ' + pad(i + 1) + '</span><b>SCOPED</b></div>' +
        '<h3>' + p.name + '</h3><div class="then">' + p.then + '</div>' +
        '<p>' + p.body + '</p>' +
        '<ul>' + p.sees.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' +
      '</article>';
    }).join('');
  }

  /* ── Synthetic feeds ─────────────────────────────────────────────── */
  var PARTS = [
    ['Front brake discs ×2', 'TOYOTA OEM'], ['Cabin filter', 'DENSO GULF'],
    ['Suspension bush set', 'GULF PARTS CO'], ['Battery — 12 V AGM', 'BOSCH DIST.'],
    ['Tyres 225/45 R18 ×4', 'AL-JAZIRA TYRES'], ['Coolant, 5 L', 'GULF PARTS CO'],
    ['Wiper blades, pair', 'DENSO GULF'], ['A/C compressor', 'TOYOTA OEM']
  ];
  var STATES = [['In transit', ''], ['At the counter', ''], ['Booked to job', ''],
                ['Awaiting approval', 'em'], ['Fitted', '']];
  var NODES = [
    ['Riyadh · Al-Malaz', 'Full branch', 9], ['Riyadh · Exit 9', 'Full branch', 6],
    ['Jeddah · Al-Ruwais', 'Full branch', 7], ['Dammam · Al-Adamah', 'Full branch', 5],
    ['Khobar · Corniche', 'Express', 3], ['Makkah · Al-Aziziyah', 'Express', 3],
    ['Madinah · Qurban', 'Full branch', 4], ['Buraidah · Al-Khaleej', 'Express', 2],
    ['Abha · Al-Manhal', 'Express', 2], ['Tabuk · Al-Faisaliyah', 'Express', 2],
    ['Hail · Al-Nuqrah', 'Express', 2], ['Yanbu · Al-Sinaiyah', 'Van base', 0]
  ];

  function orders() {
    var rows = '';
    for (var i = 0; i < 8; i++) {
      var part = PARTS[i], st = STATES[Math.floor(rand() * STATES.length)];
      var node = NODES[Math.floor(rand() * NODES.length)];
      rows += '<tr><th>' + part[0] + '</th>' +
        '<td style="text-align:start">' + part[1] + '</td>' +
        '<td style="text-align:start;color:var(--mist)">' + node[0] + '</td>' +
        '<td class="' + st[1] + '">' + st[0] + '</td>' +
        '<td>' + Math.round(between(4, 58)) + ' min</td></tr>';
    }
    $('#orderRows').innerHTML = rows;
  }

  function storeLog() {
    var ul = $('#storeLog');
    var LINES = [
      ['Part found at', 'Exit 9 branch', 0], ['Collection booked', 'arrives 11:20', 0],
      ['Received against job', 'JC-4F2A', 0], ['LOW — one left in the group', 'cabin filter', 1],
      ['Booked out to bay 07', 'SAR 1,430.00', 0], ['Second signature', 'QC inspector', 0],
      ['WAITING — approval over limit', 'PO 4471', 1], ['Supplier price updated', 'TOYOTA OEM', 0],
      ['Reorder raised from forecast', '18 lines', 0], ['Fitted and costed', 'RUH 4821', 0]
    ];
    ul.innerHTML = '';
    function push(ageMs) {
      var used = Array.prototype.map.call(ul.children, function (n) {
        return parseInt(n.getAttribute('data-i'), 10);
      });
      var free = [];
      for (var k = 0; k < LINES.length; k++) if (used.indexOf(k) === -1) free.push(k);
      if (!free.length) free = LINES.map(function (_, k) { return k; });
      var i = free[Math.floor(rand() * free.length)];
      var e = LINES[i], d = new Date(Date.now() - (ageMs || 0)), li = document.createElement('li');
      li.setAttribute('data-i', i);
      if (e[2]) li.className = 'e';
      li.innerHTML = '<time>' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) +
                     '</time><span>' + e[0] + ' <b>' + e[1] + '</b></span>';
      ul.insertBefore(li, ul.firstChild);
      while (ul.children.length > 9) ul.removeChild(ul.lastChild);
    }
    var ages = [0];
    for (var a = 1; a < 9; a++) ages.push(ages[a - 1] + between(15, 55) * 1000);
    for (var j = 8; j >= 0; j--) push(ages[j]);
    if (!reduced) window.setInterval(push, 2800);
  }

  function nodeTable() {
    $('#nodeRows').innerHTML = NODES.map(function (n) {
      var standing = n[1] === 'Van base' ? 'Vans only' : 'Open';
      return '<tr><th>' + n[0] + '</th>' +
        '<td style="text-align:start">' + n[1] + '</td>' +
        '<td>' + (n[2] || '—') + '</td>' +
        '<td>' + Math.round(between(3, 26)) + '</td>' +
        '<td class="' + (standing === 'Vans only' ? 'no' : '') + '">' + standing + '</td></tr>';
    }).join('');
  }

  OS.start(function () { mesh(); portals(); orders(); storeLog(); nodeTable(); });
})();
