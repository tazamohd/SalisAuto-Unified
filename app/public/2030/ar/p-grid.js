/* ═══════════════════════════════════════════════════════════════════════
   صفحة الشبكة — لوحة التوريد، البوابات الخمس، وتغذيتان مُولّدتان
   (الطلبات وأرضية المستودع).
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var OS = window.SalisOS;
  var $ = OS.$, rand = OS.rand, pick = OS.pick, between = OS.between, pad = OS.pad, reduced = OS.reduced;

  var pal = OS.palette();
  OS.onMood(function (p) { pal = p; });

  /* ── أرقام عربية شرقية ─────────────────────────────────────────── */
  function toAr(n) {
    return String(n).replace(/[0-9]/g, function (d) {
      return String.fromCharCode(0x0660 + +d);
    });
  }

  /* ── التدفق: الموردون ← مستودع الفرع ← المرافق ────────────────── */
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
        ctx.fillText('مستودع الفرع', core[0], core[1] + r + 20);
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
          ctx.fillText('مرفق ' + toAr(pad(n + 1)), bp[0] + 12, bp[1] + 3.5);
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
    if (reduced) { frame(performance.now());  }
    else raf = requestAnimationFrame(frame);
  }

  /* ── خمسة أبواب ─────────────────────────────────────────────────── */
  var PORTALS = [
    { name: 'باب العميل', then: 'تطبيق العميل',
      body: 'حياة سيارة واحدة. الحجوزات، التقدير الذي ينتظر التوقيع، سجل الصيانة الذي ' +
            'يملكه العميل بالكامل، والفاتورة التي يحتفظ بها حتى بعد بيع السيارة.',
      sees: ['مركباته فقط ولا أحد غيره', 'التقديرات، للتوقيع أو الرفض',
             'المواعيد والتذكيرات', 'الفواتير، محفوظة طوال عمر السيارة'] },
    { name: 'باب الفني', then: 'بوابة الفني',
      body: 'تعليمات قصيرة وواضحة على الهاتف، بالعربية، يمكن تشغيلها بيد واحدة — لأن ' +
            'اليد الأخرى تحمل القطعة. ساعة الحضور، الساعة القادمة، ولا شيء عن المال.',
      sees: ['الأعمال المسندة إليه فقط', 'طلب قطع غيار مقابل العمل', 'ساعة الحضور والانصراف',
             'الأدلة والوثائق'] },
    { name: 'باب المورّد', then: 'بوابة المورّد',
      body: 'مخزون يدخل، طلبات تخرج. المورّد يرى الطلبات المقدمة إليه والتوفر الذي ' +
            'ينشره — ولا شيء على الإطلاق عن المورّد الذي بجانبه.',
      sees: ['طلباته فقط', 'كتالوجه وأسعاره', 'حالة التوصيل',
             'بدون بيانات عملاء، أبدًا'] },
    { name: 'باب الأسطول', then: 'بوابة مدير الأسطول',
      body: 'مركبات الشركة في الورشة في مكان واحد. مدير الأسطول يردّ على التقديرات، ويتابع كشف الحساب الشهري، ويطلب الصيانة — لحسابه هو ولا حساب غيره.',
      sees: ['حساب أسطوله فقط', 'التقديرات، للموافقة أو الرفض بندًا بندًا', 'حدّ اعتماد تلقائي يضبطه بنفسه، والعمل الإضافي يُعرض عليه دائمًا', 'كشف الحساب الشهري'] },
    { name: 'باب التأمين', then: 'بوابة شركة التأمين',
      body: 'المطالبات التي تنتظر ردّ المقيّم، كلٌّ ببنود تقديرها وصورها. يوافق على البند كله أو على جزء منه أو يرفضه — ويرى التقدير التكميلي حين يكشف الإصلاح عن عمل إضافي.',
      sees: ['مطالبات شركته فقط', 'موافقة كاملة أو جزئية أو رفض لكل بند', 'التقديرات التكميلية للعمل الإضافي', 'لا شيء عن شركات التأمين الأخرى أو هوامش الورشة'] }
  ];

  function portals() {
    $('#portalCards').innerHTML = PORTALS.map(function (p, i) {
      return '<article class="panel card rise">' +
        '<i class="corner tl"></i><i class="corner br"></i>' +
        '<div class="idx"><span>باب ' + toAr(pad(i + 1)) + '</span><b>محدود</b></div>' +
        '<h3>' + p.name + '</h3><div class="then">' + p.then + '</div>' +
        '<p>' + p.body + '</p>' +
        '<ul>' + p.sees.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' +
      '</article>';
    }).join('');
  }

  /* ── تغذيات مُولّدة ─────────────────────────────────────────────── */
  var PARTS = [
    ['أقراص فرامل أمامية ×٢', 'TOYOTA OEM'],
    ['فلتر المقصورة', 'DENSO GULF'],
    ['طقم جلب تعليق', 'GULF PARTS CO'],
    ['بطارية — ١٢ فولت AGM', 'BOSCH DIST.'],
    ['إطارات 225/45 R18 ×٤', 'AL-JAZIRA TYRES'],
    ['سائل تبريد، ٥ لتر', 'GULF PARTS CO'],
    ['مساحات زجاج، زوج', 'DENSO GULF'],
    ['ضاغط مكيّف', 'TOYOTA OEM']
  ];
  var STATES = [
    ['في الطريق', ''],
    ['عند الاستلام', ''],
    ['مسجّلة على العمل', ''],
    ['بانتظار الموافقة', 'em'],
    ['مركّبة', '']
  ];
  var NODES = [
    ['الرياض · الملز', 'فرع كامل', 9],
    ['الرياض · المخرج ٩', 'فرع كامل', 6],
    ['جدة · الرويس', 'فرع كامل', 7],
    ['الدمام · العدامة', 'فرع كامل', 5],
    ['الخبر · الكورنيش', 'خدمة سريعة', 3],
    ['مكة · العزيزية', 'خدمة سريعة', 3],
    ['المدينة · قربان', 'فرع كامل', 4],
    ['بريدة · الخليج', 'خدمة سريعة', 2],
    ['أبها · المنهل', 'خدمة سريعة', 2],
    ['تبوك · الفيصلية', 'خدمة سريعة', 2],
    ['حائل · النقرة', 'خدمة سريعة', 2],
    ['ينبع · الصناعية', 'قاعدة شاحنات', 0]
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
        '<td>' + toAr(Math.round(between(4, 58))) + ' د</td></tr>';
    }
    $('#orderRows').innerHTML = rows;
  }

  function storeLog() {
    var ul = $('#storeLog');
    var LINES = [
      ['قطعة موجودة في', 'فرع المخرج ٩', 0],
      ['حجز استلام', 'تصل ١١:٢٠', 0],
      ['استلام مقابل عمل', 'JC-4F2A', 0],
      ['منخفض — واحدة متبقية في المجموعة', 'فلتر المقصورة', 1],
      ['صرف إلى المرفق ٠٧', 'ر.س ١٬٤٣٠٫٠٠', 0],
      ['توقيع ثانٍ', 'مفتش الجودة', 0],
      ['انتظار — موافقة فوق الحد', 'PO 4471', 1],
      ['تحديث سعر المورّد', 'TOYOTA OEM', 0],
      ['إعادة طلب من التوقعات', '١٨ بندًا', 0],
      ['تركيب وتسعير', 'RUH 4821', 0]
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
      li.innerHTML = '<time>' + toAr(pad(d.getHours())) + ':' + toAr(pad(d.getMinutes())) + ':' + toAr(pad(d.getSeconds())) +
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
      var standing = n[1] === 'قاعدة شاحنات' ? 'شاحنات فقط' : 'مفتوح';
      return '<tr><th>' + n[0] + '</th>' +
        '<td style="text-align:start">' + n[1] + '</td>' +
        '<td>' + (n[2] ? toAr(n[2]) : '—') + '</td>' +
        '<td>' + toAr(Math.round(between(3, 26))) + '</td>' +
        '<td class="' + (standing === 'شاحنات فقط' ? 'no' : '') + '">' + standing + '</td></tr>';
    }).join('');
  }

  OS.start(function () { mesh(); portals(); orders(); storeLog(); nodeTable(); });
})();
