/* ═══════════════════════════════════════════════════════════════════════
   الورشة — المشاهد الخاصة بهذه الصفحة: مركبة البطل، لوحة المرافق،
   قراءات التشخيص، خريطة الفروع، خط الزمن الرباعي، بطاقة الفاتورة
   ووحدة التحكم. الإطار المشترك في os.js.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var OS = window.SalisOS;
  var $ = OS.$, $$ = OS.$$, rand = OS.rand, pick = OS.pick, between = OS.between;
  var reduced = OS.reduced;

  var pal = OS.palette();
  OS.onMood(function (p) { pal = p; });

  function toAr(n) {
    return String(n).replace(/[0-9]/g, function (d) {
      return String.fromCharCode(0x0660 + +d);
    });
  }
  function pad(n) { return toAr(OS.pad(n)); }

  /* ── قراءات المرافق ─────────────────────────────────────────────── */
  var METERS = [
    { v: '#rv1', b: '#rb1', lo: 62, hi: 94, unit: '٪' },
    { v: '#rv2', b: '#rb2', lo: 74, hi: 98, unit: '٪' },
    { v: '#rv3', b: '#rb3', lo: 80, hi: 99, unit: '٪' },
    { v: '#rv4', b: '#rb4', lo: 3,  hi: 17, unit: '٪' }
  ];
  function telemetry() {
    METERS.forEach(function (m) {
      var n = Math.round(between(m.lo, m.hi));
      $(m.v).textContent = toAr(n) + m.unit;
      $(m.b).style.width = n + '%';
    });
    var coreN = $('#coreN');
    if (coreN) coreN.textContent = toAr(Math.round(between(78, 94))) + '٪';
    $('#mFlow').textContent = toAr(Math.round(between(24, 38)));
    $('#mTime').innerHTML = toAr(Math.round(between(18, 52))) + '<em>د</em>';
  }

  function spectrum() {
    var host = $('#spectrum');
    if (!host.children.length) {
      for (var i = 0; i < 40; i++) host.appendChild(document.createElement('i'));
    }
    Array.prototype.forEach.call(host.children, function (bar, i) {
      var base = Math.sin((i / 40) * Math.PI) * 62;
      bar.style.height = Math.max(3, base * between(0.35, 1.15)) + '%';
    });
  }

  /* ── لوحة التحكم ────────────────────────────────────────────────── */
  var BAY_JOBS = [
    ['فرامل أمامية — أقراص وتيل', 'RUH 4821 · تويوتا كامري، ٢٠٢٧'],
    ['صيانة ٤٠٬٠٠٠ كم', 'RUH 1157 · هايلكس أسطول'],
    ['هندسة التعليق', 'JED 9930 · شاحنة نقل طويلة'],
    ['ضاغط تكييف — تحت الضمان', 'DMM 2204 · خدمة ساحلية'],
    ['فحص صحة بطارية كهربائية', 'RUH 0071 · كهربائية، ٢٠٢٩'],
    ['خدمة سائل التبريد', 'RUH 6612 · حزمة صحراوية'],
    ['لوحة جسم — مطالبة تأمين', 'JED 3390 · بانتظار المقيّم'],
    ['قراءة تشخيصية — عطل متقطع', 'TBK 8115 · العميل ينتظر'],
    ['زيارة مباشرة — بدون حجز', 'RUH 5540 · قيد التعريف']
  ];
  var STATES = ['قيد الإصلاح', 'مراقبة الجودة', 'اختبار طريق', 'تشخيص', 'بانتظار الموافقة', 'جاهز للاستلام'];

  function bays() {
    var host = $('#bays');
    var html = '';
    for (var i = 0; i < 9; i++) {
      var job = BAY_JOBS[i];
      var alert = (i === 3 || i === 8);
      var state = alert ? (i === 3 ? 'بانتظار قطعة' : 'بدون حجز') : pick(STATES);
      html +=
        '<article class="panel bay rise' + (alert ? ' alert' : '') + '">' +
          '<i class="corner tl"></i><i class="corner br"></i>' +
          '<div class="id"><b>مرفق ' + pad(i + 1) + '</b><span>الملز</span></div>' +
          '<h3 class="lvl4">' + job[0] + '</h3>' +
          '<div class="sub">' + job[1] + '</div>' +
          '<div class="state"><i class="dot"></i>' + state + '</div>' +
          '<div class="foot"><span>الوقت المتوقع <b>' + toAr(Math.round(between(3, 26))) + ' د</b></span>' +
          '<span>الفني <b>' + pick(['أ. راشد', 'م. إدريس', 'س. حداد', 'ك. نور']) + '</b></span></div>' +
        '</article>';
    }
    host.innerHTML = html;
  }

  /* ── قراءات التشخيص ─────────────────────────────────────────────── */
  var DIAG = [
    ['تيل الفرامل الأمامية', 'معدل التآكل مقارنة بآخر ثلاث صيانات لهذا السائق.', '~٢٬٤٠٠ كم', false],
    ['البطارية — الوحدة ٧', 'تشحن ٤٠ ثانية أبطأ من البقية. ليست عطلًا بعد؛ تستحق المراقبة.', 'مراقبة', false],
    ['سائل التبريد', 'صيفان في الرياض على هذا السائل. قبل يونيو.', '~٩٠ يوم', false],
    ['جلبة خلفية يسرى', 'طرقات على الأسطح الخشنة؛ تتطابق مع ٦١ من نفس الطراز.', 'هذه الزيارة', true],
    ['ضاغط التكييف', 'الضغط يتغير. تحت الضمان حتى نوفمبر — قدّم المطالبة الآن.', 'هذه الزيارة', true]
  ];
  function diag() {
    $('#diagList').innerHTML = DIAG.map(function (d) {
      return '<div><div><div class="t">' + d[0] + '</div><div class="d">' + d[1] + '</div></div>' +
             '<div class="v' + (d[3] ? ' warn' : '') + '">' + d[2] + '</div></div>';
    }).join('');
  }

  /* ── خط الزمن ───────────────────────────────────────────────────── */
  var ERAS = [
    ['٢٠٢٦', 'يُشحن الآن', 'بطاقة العمل، وكل ما يتعلق بها',
     'تسجيل الدخول، فحص متعدد النقاط مع درجة خطورة، تقدير يُوقّع على هاتف العميل، فوترة إلكترونية المرحلة الثانية، قطع غيار، إدارة علاقات العملاء، موارد بشرية وثلاث بوابات. أربعة عشر دورًا، أربعة وثلاثون وحدة، وسطر تدقيق لكل تغيير.'],
    ['٢٠٢٧', 'التالي', 'المنفذ، يُقرأ في كل زيارة',
     'تكامل OBD يتوقف عن كونه اختياريًا. كل سيارة تدخل يُسحب منها الأكواد والقيم الحية عند التسجيل وتُكتب في سجل المركبة — فيتوقف التاريخ عن كونه ما تذكّر أحد كتابته.'],
    ['٢٠٢٨', 'ثم', 'المخزون يُطلب حسب الجدول، لا الحد الأدنى',
     'عامان من بيانات الأعمال يكفيان للتنبؤ. الرف يبدأ بالطلب حسب حجوزات الشهر القادم بدلًا من مستوى إعادة الطلب، والمال المجمّد عليه يتوقف عن كونه تحوطًا ضد الخطأ.'],
    ['٢٠٢٩', 'ثم', 'التقدير يُعدّ قبل الاستقبال',
     'الحجز والتاريخ وآخر قراءة تشخيصية ينتجون مسودة تقدير يُحررها المستشار بدلًا من كتابتها. المهمة تتحول من الكتابة إلى الحكم، وهذا كان الهدف دائمًا.'],
    ['٢٠٣٠', 'أنت هنا', 'الورشة تتوقف عن التخمين',
     'اللوحة تُجدول نفسها والإنسان يوافق. بيانات السيارة تقول ما سيتعطل ومتى تقريبًا. أحد عشر فرعًا وتسع شاحنات يعملون من جدول واحد. لا شيء هنا يحتاج اختراعًا — فقط السنوات الأربع أعلاه.']
  ];

  function chrono() {
    $('#chronoRail').innerHTML = ERAS.map(function (e, i) {
      return '<article class="era' + (i === ERAS.length - 1 ? ' now' : '') + '">' +
        '<div class="yr">' + e[0] + '<small>' + e[1] + '</small></div>' +
        '<div><h3>' + e[2] + '</h3><p>' + e[3] + '</p></div></article>';
    }).join('');
  }

  /* ── مشهد البطل: حقل متحرك + مركبة خدمة سلكية ─────────────────── */
  function heroScene() {
    var cv = $('#heroCanvas'), ctx = cv.getContext('2d');
    if (!ctx) return;
    var w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);

    var PROFILE = [
      [-2.55, -0.08], [-2.62, 0.24], [-2.28, 0.54], [-1.30, 0.64], [-0.72, 1.02],
      [0.38, 1.06], [1.28, 0.72], [1.98, 0.58], [2.52, 0.42], [2.66, 0.08],
      [2.46, -0.20], [1.55, -0.34], [-1.55, -0.34], [-2.32, -0.24]
    ];
    var verts = [], edges = [], n = PROFILE.length;
    [-0.92, 0.92].forEach(function (z, side) {
      PROFILE.forEach(function (p) { verts.push([p[0], p[1], z]); });
      for (var i = 0; i < n; i++) edges.push([side * n + i, side * n + ((i + 1) % n)]);
    });
    for (var i = 0; i < n; i += 2) edges.push([i, n + i]);

    [[1.58, -0.92], [1.58, 0.92], [-1.58, -0.92], [-1.58, 0.92]].forEach(function (wheel) {
      var start = verts.length;
      for (var k = 0; k < 12; k++) {
        var t = (k / 12) * Math.PI * 2;
        verts.push([wheel[0] + Math.cos(t) * 0.42, -0.30 + Math.sin(t) * 0.42, wheel[1]]);
      }
      for (var k2 = 0; k2 < 12; k2++) edges.push([start + k2, start + ((k2 + 1) % 12)]);
    });

    var stars = [];
    function seedStars() {
      stars.length = 0;
      var count = Math.round(Math.min(190, (w * h) / 9000));
      for (var i = 0; i < count; i++) {
        stars.push({ x: rand() * w, y: rand() * h, r: between(0.4, 1.7), s: between(0.05, 0.34), o: between(0.14, 0.7) });
      }
    }
    function resize() {
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedStars();
    }

    var stage = $('.hero-stage');
    var pointer = { x: 0, y: 0 };
    window.addEventListener('pointermove', function (e) {
      pointer.x = (e.clientX / window.innerWidth - 0.5);
      pointer.y = (e.clientY / window.innerHeight - 0.5);
    }, { passive: true });

    function project(v, ry, rx, cx, cy, scale) {
      var cosY = Math.cos(ry), sinY = Math.sin(ry);
      var x = v[0] * cosY - v[2] * sinY;
      var z = v[0] * sinY + v[2] * cosY;
      var cosX = Math.cos(rx), sinX = Math.sin(rx);
      var y = v[1] * cosX - z * sinX;
      z = v[1] * sinX + z * cosX;
      var d = 7.4 / (7.4 - z);
      return [cx + x * scale * d, cy - y * scale * d, z];
    }

    var t0 = performance.now();
    function frame(now) {
      var t = (now - t0) / 1000;
      ctx.clearRect(0, 0, w, h);

      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        s.x -= s.s; if (s.x < -4) { s.x = w + 4; s.y = Math.random() * h; }
        ctx.globalAlpha = s.o;
        ctx.fillStyle = i % 9 === 0 ? pal.ember : pal.cyan;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;

      var hy = h * 0.78;
      var sweep = ((t * 0.16) % 1);
      ctx.strokeStyle = 'rgba(' + pal.cyanRgb + ',.10)'; ctx.lineWidth = 1;
      for (var g = 0; g < 16; g++) {
        var p = ((g / 16) + sweep) % 1;
        var yy = hy + Math.pow(p, 2.4) * (h - hy) * 1.5;
        if (yy > h) continue;
        ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(w, yy); ctx.stroke();
      }

      var box = stage ? stage.getBoundingClientRect() : null;
      var cr = cv.getBoundingClientRect();
      var cx = box ? (box.left - cr.left) + box.width / 2 : w * 0.5;
      var cy = box ? (box.top - cr.top) + box.height / 2 : h * 0.5;
      var scale = box ? Math.min(box.width * 0.155, box.height * 0.30) : Math.min(w, h) * 0.10;
      var ry = t * 0.22 + pointer.x * 0.5;
      var rx = -0.16 + Math.sin(t * 0.4) * 0.05 + pointer.y * 0.22;
      var hover = Math.sin(t * 0.9) * scale * 0.05;

      var pts = verts.map(function (v) { return project(v, ry, rx, cx, cy + hover, scale); });

      ctx.lineWidth = 1.3;
      ctx.shadowColor = pal.glow;
      ctx.shadowBlur = 9;
      for (var e = 0; e < edges.length; e++) {
        var A = pts[edges[e][0]], B = pts[edges[e][1]];
        var depth = (A[2] + B[2]) / 2;
        var alpha = 0.22 + Math.max(0, (depth + 1) / 2) * 0.70;
        ctx.strokeStyle = 'rgba(' + pal.cyanRgb + ',' + alpha.toFixed(3) + ')';
        ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
      }
      ctx.shadowBlur = 0;
      var live = Math.floor(t * 3) % pts.length;
      for (var v2 = 0; v2 < pts.length; v2++) {
        var P = pts[v2];
        ctx.fillStyle = v2 === live ? pal.ember : pal.vertex;
        ctx.beginPath(); ctx.arc(P[0], P[1], v2 === live ? 3.2 : 1.2, 0, Math.PI * 2); ctx.fill();
      }
      var grad = ctx.createRadialGradient(cx, cy + scale * 1.5, 0, cx, cy + scale * 1.5, scale * 2.6);
      grad.addColorStop(0, 'rgba(' + pal.cyanRgb + ',.16)');
      grad.addColorStop(1, 'rgba(' + pal.cyanRgb + ',0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(cx, cy + scale * 1.55, scale * 2.4, scale * 0.34, 0, 0, Math.PI * 2); ctx.fill();

      raf = live ? requestAnimationFrame(frame) : 0;
    }

    var raf = 0, live = !reduced;
    resize();
    window.addEventListener('resize', resize);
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

  /* ── مشهد الأسطول: عقد ومسارات توزيع ────────────────────────────── */
  var NODES = [
    ['الرياض · الملز', 0.52, 0.46, 1],
    ['الرياض · مخرج ٩', 0.56, 0.52, 0],
    ['جدة · الرويس', 0.24, 0.60, 1],
    ['الدمام · العدامة', 0.78, 0.36, 0],
    ['الخبر · الكورنيش', 0.80, 0.44, 0],
    ['مكة · العزيزية', 0.26, 0.66, 0],
    ['المدينة · قربان', 0.28, 0.42, 0],
    ['بريدة · الخليج', 0.44, 0.34, 0],
    ['أبها · المنهل', 0.30, 0.84, 0],
    ['تبوك · الفيصلية', 0.18, 0.22, 0],
    ['حائل · النقرة', 0.38, 0.28, 0],
    ['ينبع · الصناعية', 0.20, 0.50, 0]
  ];

  function fleetScene() {
    var cv = $('#fleetCanvas'), ctx = cv.getContext('2d');
    if (!ctx) return;
    var w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    function resize() {
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function P(nd) { return [40 + nd[1] * (w - 80), 34 + nd[2] * (h - 78)]; }

    var arcs = [];
    function spawnArc() {
      var a = Math.floor(rand() * NODES.length), b = Math.floor(rand() * NODES.length);
      if (a === b) return;
      arcs.push({ a: a, b: b, t: 0, fade: 1, sp: between(0.22, 0.46), pri: NODES[a][3] === 1 || NODES[b][3] === 1 });
      if (arcs.length > 8) arcs.shift();
    }

    var t0 = performance.now(), lastSpawn = 0;
    function frame(now) {
      var dt = 1 / 60, t = (now - t0) / 1000;
      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(' + pal.cyanRgb + ',.16)'; ctx.lineWidth = 1;
      ctx.beginPath();
      var shape = [[0.10, 0.18], [0.42, 0.06], [0.72, 0.14], [0.92, 0.34], [0.86, 0.62],
                   [0.62, 0.88], [0.34, 0.92], [0.16, 0.66], [0.08, 0.40]];
      shape.forEach(function (s, i) {
        var x = 40 + s[0] * (w - 80), y = 34 + s[1] * (h - 78);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.closePath(); ctx.stroke();
      ctx.fillStyle = 'rgba(' + pal.blueRgb + ',.06)'; ctx.fill();

      if (!reduced && now - lastSpawn > 900) { spawnArc(); lastSpawn = now; }

      arcs = arcs.filter(function (arc) { return arc.fade > 0.02; });
      arcs.forEach(function (arc) {
        var A = P(NODES[arc.a]), B = P(NODES[arc.b]);
        var mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2 - Math.abs(B[0] - A[0]) * 0.28 - 20;
        if (arc.t < 1) arc.t = Math.min(1, arc.t + arc.sp * dt * 2.4);
        else arc.fade *= reduced ? 1 : 0.955;
        var col = arc.pri ? pal.emberRgb : pal.cyanRgb;
        var f = arc.fade;

        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(' + col + ',' + (0.16 * f).toFixed(3) + ')';
        ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.quadraticCurveTo(mx, my, B[0], B[1]); ctx.stroke();

        function at(u) {
          var iu = 1 - u;
          return [iu * iu * A[0] + 2 * iu * u * mx + u * u * B[0],
                  iu * iu * A[1] + 2 * iu * u * my + u * u * B[1]];
        }
        var tail = Math.max(0, arc.t - 0.26);
        ctx.strokeStyle = 'rgba(' + col + ',' + (0.75 * f).toFixed(3) + ')';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (var q = 0; q <= 10; q++) {
          var pt = at(tail + (arc.t - tail) * (q / 10));
          if (q === 0) ctx.moveTo(pt[0], pt[1]); else ctx.lineTo(pt[0], pt[1]);
        }
        ctx.stroke();

        var head = at(arc.t);
        ctx.fillStyle = 'rgba(' + col + ',' + (0.95 * f).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(head[0], head[1], 2.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(' + col + ',' + (0.16 * f).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(head[0], head[1], 9, 0, Math.PI * 2); ctx.fill();
      });

      NODES.forEach(function (nd, i) {
        var p = P(nd), pri = nd[3] === 1;
        var puls = pri ? 1 + Math.sin(t * 2 + i) * 0.35 : 1;
        ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(Math.PI / 4);
        ctx.strokeStyle = pri ? pal.ember : pal.cyan; ctx.lineWidth = 1.2;
        ctx.strokeRect(-3.4, -3.4, 6.8, 6.8);
        ctx.fillStyle = pri ? 'rgba(' + pal.emberRgb + ',.9)' : 'rgba(' + pal.cyanRgb + ',.55)';
        ctx.fillRect(-1.6, -1.6, 3.2, 3.2);
        ctx.restore();
        if (pri) {
          ctx.strokeStyle = 'rgba(' + pal.emberRgb + ',' + (0.35 / puls).toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(p[0], p[1], 11 * puls, 0, Math.PI * 2); ctx.stroke();
        }
        if (w > 620) {
          ctx.font = '9px ui-monospace, monospace';
          ctx.fillStyle = 'rgba(' + pal.labelRgb + ',.75)';
          ctx.textAlign = 'right';
          ctx.fillText(nd[0], p[0] - 10, p[1] + 3);
          ctx.textAlign = 'start';
        }
      });

      raf = live ? requestAnimationFrame(frame) : 0;
    }

    var raf = 0, live = !reduced;
    resize();
    window.addEventListener('resize', resize);
    for (var s = 0; s < 4; s++) spawnArc();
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

  /* ── سجل التوزيع ────────────────────────────────────────────────── */
  var EVENTS = [
    ['شاحنة في الطريق إلى', 'RUH 4821', 0], ['تقدير موافق عليه من الهاتف', 'JED 9930', 0],
    ['قراءة تشخيصية رُفعت', 'DMM 2204', 0], ['قطعة جُمعت من مخرج ٩', 'أقراص فرامل', 0],
    ['انتظار — القطعة لم تصل بعد', 'مرفق ٠٤', 1], ['عمل نُقل إلى مرفق ٠٧', 'وافق المستشار', 0],
    ['فاتورة صدرت', 'ر.س ٢٬٦٤٠٫٠٠', 0], ['زيارة مباشرة طوبقت مع السجل', 'RUH 5540', 0],
    ['انتظار — العميل لم يُردّ عليه', 'RUH 0071', 1], ['شاحنة أنهت في الموقف', 'فحص بطارية', 0],
    ['العميل استلم', 'RUH 1157', 0], ['طلب إعادة تزويد من التنبؤ', '١٨ بند', 0]
  ];
  function logStream() {
    var ul = $('#logList');
    ul.innerHTML = '';   /* the baked rows are the no-JS fallback, not the feed */
    function push(ageMs) {
      var used = Array.prototype.map.call(ul.children, function (n) {
        return parseInt(n.getAttribute('data-i'), 10);
      });
      var free = [];
      for (var k = 0; k < EVENTS.length; k++) if (used.indexOf(k) === -1) free.push(k);
      if (!free.length) free = EVENTS.map(function (_, k) { return k; });
      var idx = free[Math.floor(rand() * free.length)];
      var e = EVENTS[idx];
      var li = document.createElement('li');
      li.setAttribute('data-i', idx);
      if (e[2]) li.className = 'e';
      var d = new Date(Date.now() - (ageMs || 0));
      li.innerHTML = '<time>' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) +
                     '</time><span>' + e[0] + ' <b>' + e[1] + '</b></span>';
      ul.insertBefore(li, ul.firstChild);
      while (ul.children.length > 9) ul.removeChild(ul.lastChild);
    }
    var ages = [0];
    for (var i = 1; i < 9; i++) ages.push(ages[i - 1] + between(15, 55) * 1000);
    for (var j = 8; j >= 0; j--) push(ages[j]);
    if (!reduced) window.setInterval(push, 2600);
  }

  /* ── ميل بطاقة الفاتورة ─────────────────────────────────────────── */
  function holoTilt() {
    var card = $('#holo'), stage = card.parentNode;
    function reset() { card.style.transform = 'rotateX(0deg) rotateY(0deg)'; }
    if (reduced) { reset(); return; }
    stage.addEventListener('pointermove', function (e) {
      var r = stage.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width - 0.5;
      var py = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = 'rotateY(' + (px * 17).toFixed(2) + 'deg) rotateX(' + (-py * 13).toFixed(2) + 'deg)';
    }, { passive: true });
    stage.addEventListener('pointerleave', reset);
    window.setInterval(function () {
      var hex = '0123456789ABCDEF', out = [];
      for (var g = 0; g < 3; g++) {
        var s = '';
        for (var i = 0; i < 4; i++) s += hex[Math.floor(rand() * 16)];
        out.push(s);
      }
      $('#holoHash').textContent = out.join('·');
    }, 3400);
  }

  /* ── وحدة التحكم ────────────────────────────────────────────────── */
  var out = $('#deckOut');
  function say(html, cls) {
    var line = document.createElement('div');
    if (cls) line.className = cls;
    line.innerHTML = html;
    out.appendChild(line);
    out.scrollTop = out.scrollHeight;
  }

  var COMMANDS = {
    help: function () {
      say('<u>الأوامر المتاحة</u>');
      say('  <b>status</b>    الفرع الآن، سطر لكل منطقة');
      say('  <b>bays</b>      ماذا تفعل المرافق التسعة الآن');
      say('  <b>branches</b>  شبكة الفروع والشاحنات في المملكة');
      say('  <b>diag</b>      ماذا يتعطل تاليًا على لوحة معينة');
      say('  <b>invoice</b>   افتح آخر فاتورة صدرت');
      say('  <b>year</b>      انتقل في خط الزمن — جرّب <b>year 2028</b>');
      say('  <b>whoami</b>    من يعتقد النظام أنك');
      say('  <b>salis</b>     ما هذا فعلاً');
      say('  <b>clear</b>     امسح وحدة التحكم');
    },
    status: function () {
      say('<u>فرع الملز — الرياض</u>');
      say('  المرافق ................. <b>٧ من ٩ قيد الاستخدام</b>');
      say('  أعمال محجوزة اليوم .... <b>' + toAr(Math.round(between(24, 38))) + '</b>');
      say('  نموذج التنبؤ ........... <b>' + toAr(Math.round(between(78, 94))) + '٪ ثقة</b>');
      say('  فروع متصلة ........... <b>١١ فرع، ٩ شاحنات</b>');
      say('  الفوترة الإلكترونية ...... <b>المرحلة الثانية، البيانات صالحة</b>');
      say('  يحتاج انتباه ............ <s>مرفق ٠٤ ينتظر قطعة منذ ٠٩:٤٠</s>');
    },
    bays: function () {
      $$('#bays .bay').forEach(function (b, i) {
        var name = $('h4', b).textContent, state = $('.state', b).textContent.trim();
        var alert = b.classList.contains('alert');
        say('  مرفق ' + pad(i + 1) + '  ' + (alert ? '<s>' + state + '</s>' : '<b>' + state + '</b>') + '  —  ' + name);
      });
    },
    branches: function () {
      NODES.forEach(function (nd) {
        say('  ' + (nd[3] ? '<s>◆</s>' : '<b>◆</b>') + '  ' + nd[0] +
            '  <b>' + toAr(Math.round(between(4, 34))) + '</b> عمل اليوم');
      });
    },
    diag: function (arg) {
      var plate = (arg || 'RUH 4821').toUpperCase();
      say('▸ قراءة المنفذ والتاريخ لـ <u>' + plate + '</u> …');
      DIAG.forEach(function (d) {
        say('  ' + (d[3] ? '<s>' : '<b>') + d[2] + (d[3] ? '</s>' : '</b>') + '  ' + d[0] + ' — ' + d[1]);
      });
      say('  ثقة النموذج <b>' + toAr(Math.round(between(78, 94))) + '٪</b> — تنبؤ، ليس وعدًا');
    },
    invoice: function () {
      say('<u>فاتورة · المرحلة الثانية · صادرة ٢٠٣٠-٠٣-١٢</u>');
      say('  قراءة تشخيصية وفحص .............. <b>ر.س   ١٨٠٫٠٠</b>');
      say('  عمالة — مرفق ٠٧، ٢٫٤ ساعة ....... <b>ر.س   ٧٢٠٫٠٠</b>');
      say('  أقراص وتيل فرامل أمامية ........... <b>ر.س ١٬٤٣٠٫٠٠</b>');
      say('  خدمة سائل تبريد — موافق عليه ...... <b>ر.س   ٣١٠٫٠٠</b>');
      say('  ضريبة القيمة المضافة ١٥% .......... <b>ر.س   ٣٩٦٫٠٠</b>');
      say('  الإجمالي ............................ <b>ر.س ٣٬٠٣٦٫٠٠</b>');
      say('  التوقيع <b>' + $('#holoHash').textContent + '</b> — العميل يحتفظ بنسخة');
    },
    year: function (arg) {
      var y = parseInt(arg, 10);
      var era = null;
      ERAS.forEach(function (e) { if (parseInt(e[0], 10) === y || e[0] === '٢٠' + arg) era = e; });
      if (!era) {
        var arYears = { '2026': '٢٠٢٦', '2027': '٢٠٢٧', '2028': '٢٠٢٨', '2029': '٢٠٢٩', '2030': '٢٠٣٠' };
        ERAS.forEach(function (e) { if (arYears[arg] && e[0] === arYears[arg]) era = e; });
      }
      if (!era) {
        say('<s>لا شيء على خط الزمن عند ' + (arg || '—') + '.</s> يشمل: ' +
            ERAS.map(function (e) { return '<b>' + e[0] + '</b>'; }).join('، '));
        return;
      }
      say('▸ <u>' + era[0] + '</u> — ' + era[1]);
      say('  <b>' + era[2] + '</b>');
      say('  ' + era[3]);
      document.getElementById('chrono').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    },
    whoami: function () {
      say('  زائر · <b>غير مسجّل الدخول</b> · للقراءة فقط');
      say('  لا حساب، لا جلسة، لا سجل عنك. هذه الصفحة لم يكن لديها ما تفقده.');
    },
    salis: function () {
      say('<u>ما هذه الصفحة فعلاً</u>');
      say('  دراسة تصميمية لسلس أوتو — نظام إدارة ورش سيارات متكامل:');
      say('  جدولة، بطاقات عمل، فحوصات، تقديرات، قطع غيار، فوترة إلكترونية،');
      say('  إدارة علاقات عملاء، موارد بشرية وبوابات. هذا المنتج حقيقي ويُشحن اليوم.');
      say('  <s>كل ورشة ولوحة ورقم في هذه الصفحة مُختلق.</s>');
      say('  ما ليس مُختلقًا هو القدرة: كل ادعاء هنا يبعد أربع سنوات عما يعمل فعلاً.');
      say('  انظر <b>system</b> للنسخة المفصّلة سطرًا بسطر.');
      say('  الموقع الحقيقي: <b>../../public-portal/landing</b>');
    },
    system: function () {
      say('▸ التفاصيل الكاملة في صفحتها: <b>../system.html</b>');
      say('  ثلاثة عشر نظامًا فرعيًا، اسم ٢٠٣٠ واسم ٢٠٢٦ جنبًا إلى جنب.');
    },
    clear: function () { out.innerHTML = ''; }
  };
  COMMANDS.ls = COMMANDS.help;
  COMMANDS['?'] = COMMANDS.help;

  function runCommand(raw) {
    var input = raw.trim();
    if (!input) return;
    say('<span class="you">◂ ' + input.replace(/[<>&]/g, '') + '</span>');
    var parts = input.split(/\s+/);
    var cmd = parts.shift().toLowerCase();
    var arg = parts.join(' ');
    if (COMMANDS[cmd]) COMMANDS[cmd](arg);
    else say('<s>' + cmd + ': ليس أمرًا هنا.</s> جرّب <b>help</b>.');
    say('');
  }

  function deck() {
    out.innerHTML = '';
    say('سلس أوتو v2030.3 — واجهة محلية، فرع الملز.');
    say('بدون شبكة، بدون خادم، بدون بيانات مركبات. اكتب <b>help</b>.');
    say('');
    $('#deckForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var el = $('#deckInput');
      runCommand(el.value);
      el.value = '';
    });
    var chips = ['help', 'status', 'bays', 'branches', 'diag RUH 4821', 'year 2028', 'salis'];
    $('#chips').innerHTML = chips.map(function (c) {
      return '<button class="chip" type="button" data-cmd="' + c + '">' + c + '</button>';
    }).join('');
    $$('#chips .chip').forEach(function (b) {
      b.addEventListener('click', function () { runCommand(b.getAttribute('data-cmd')); });
    });
  }

  /* ── التشغيل ─────────────────────────────────────────────────────── */
  OS.start(function () {
    bays(); diag(); chrono();
    telemetry(); spectrum();
    logStream(); deck(); holoTilt();
    heroScene(); fleetScene();

    $('#ctaEnter').addEventListener('click', function () {
      document.getElementById('lattice').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    });

    if (!reduced) {
      window.setInterval(telemetry, 3200);
      window.setInterval(spectrum, 260);
    }
  });
})();
