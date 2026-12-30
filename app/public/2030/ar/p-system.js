/* ═══════════════════════════════════════════════════════════════════════
   صفحة النظام — النسخة العربية. جدول بيانات واحد يُغذّي ثلاث طبقات عرض:
   المجموعة، جرد البطاقات ومصفوفة الصدق — فلا ينفصل الخيال عن الواقع
   في مكان دون الآخر.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var OS = window.SalisOS;
  var $ = OS.$, $$ = OS.$$, esc = OS.esc, reduced = OS.reduced;

  var pal = OS.palette();
  OS.onMood(function (p) { pal = p; });

  /* تحويل الأرقام الغربية إلى أرقام عربية شرقية للعرض */
  function toAr(n) {
    return String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; });
  }

  /* name    — اسمه في ٢٠٣٠
     then    — الوحدة التي تعمل اليوم، حرفيًا من المنتج
     blurb   — ما يُضيفه ٢٠٣٠
     mods    — قدرات حقيقية، مع تغيير ٢٠٣٠ على الجهة الأخرى */
  var SUB = [
    { key: 'board', name: 'اللوحة', then: 'Workshop', ring: 0,
      blurb: 'تسعة مرافق على شاشة واحدة. الجدول يقترح خطة بناءً على الشهادات والقطع التي وصلت فعلًا وما وُعد به العميل — والإنسان يوافق. كل حركة تُسجّل سطرًا في التدقيق، فـ&ldquo;لماذا تلك السيارة في المرفق ٦&rdquo; لها جواب.',
      mods: [['بطاقات العمل', 'بدون تغيير'], ['لوحة المرافق', 'تقترح الآن'], ['فحص متعدد النقاط مع درجة خطورة', 'بدون تغيير']] },
    { key: 'record', name: 'سجل المركبة', then: 'Registry', ring: 0,
      blurb: 'أحد عشر عامًا مما حدث لهذه السيارة، وما كانت تفعله حين تعطلت، ومن وقّع عليه. الشيء الوحيد الذي يتعلق به كل نظام فرعي آخر.',
      mods: [['المركبات، فك رمز VIN', 'بدون تغيير'], ['العملاء', 'بدون تغيير'], ['سجل الخدمة', 'يُقرأ آليًا الآن']] },
    { key: 'invoice', name: 'الفاتورة', then: 'Finance', ring: 0,
      blurb: 'المرحلة الثانية من هيئة الزكاة اليوم، والمرحلة الثانية في ٢٠٣٠ — هذه لا تحتاج تغييرًا. ما يتغير هو أن لا أحد يكتبها مرتين والعميل يحتفظ بنسخة تبقى بعد السيارة.',
      mods: [['فوترة إلكترونية، المرحلة الثانية - هيئة الزكاة', 'بدون تغيير'], ['ضريبة القيمة المضافة ١٥٪', 'بدون تغيير'], ['المدفوعات، مدى', 'بدون تغيير']] },
    { key: 'closing', name: 'الإقفال', then: 'Accounting', ring: 1,
      blurb: 'القيد المحاسبي يأتي من الفاتورة، والفاتورة تأتي من بطاقة العمل. الشهر يُقفل لأنه لم يكن مفتوحًا أصلًا؛ الإنسان يراجع بدلًا من أن يُعيد التجميع.',
      mods: [['دليل الحسابات', 'بدون تغيير'], ['قيود من الفواتير', 'بدون إعادة إدخال'], ['القوائم المالية', 'مستمرة']] },
    { key: 'signal', name: 'الإشارة', then: 'CRM and marketing', ring: 1,
      blurb: 'التذكير يخرج حين تكون السيارة بحاجة للخدمة وليس حين يقول التقويم — لأنه بحلول ٢٠٣٠ بيانات السيارة نفسها هي ما يُحدد &ldquo;الموعد&rdquo;.',
      mods: [['تذكيرات الخدمة', 'حسب الحالة'], ['حملات: رسائل نصية، بريد إلكتروني، واتساب', 'بدون تغيير'], ['الولاء', 'بدون تغيير']] },
    { key: 'bounds', name: 'الحدود', then: 'Administration', ring: 1,
      blurb: 'المنشأة، الفرع، المستخدم. أحد عشر فرعًا على عقد واحد، كلٌّ يرى أرضيته، والمجموعة ترى الكل ولا أحد يرى ما ليس له.',
      mods: [['المنشأة، الفرع، المستخدم', 'بدون تغيير'], ['١٦ دورًا، ٤٣ وحدة', 'بدون تغيير'], ['إعدادات الفرع', 'بدون تغيير']] },
    { key: 'identity', name: 'الهوية', then: 'Authentication', ring: 1,
      blurb: 'من سجّل الدخول، وعلى ماذا، وما سُمح له به. أقل الأنظمة الفرعية بريقًا في هذه الصفحة والأول الذي يسأل عنه المنظّم.',
      mods: [['سياسة كلمة المرور', 'بدون تغيير'], ['رمز تحقق عبر الرسائل', 'بدون تغيير'], ['التحكم بالجلسة', 'بدون تغيير']] },
    { key: 'core', name: 'النواة', then: 'AI platform', ring: 0,
      blurb: 'تقرأ منفذ التشخيص والسجل وتقول ما سيتعطل تاليًا، بنسبة الثقة التي اكتسبتها. تُجيب على الأسئلة بلغة واضحة من بيانات الورشة — وتُوثّق الأسطر التي استخدمتها.',
      mods: [['المساعد', 'يُوثّق مصادره الآن'], ['قاعدة المعرفة', 'بدون تغيير'], ['الوكلاء', 'يقترح ولا ينفّذ']] },
    { key: 'stock', name: 'المخزون', then: 'Parts and inventory', ring: 1,
      blurb: 'يُطلب حسب حجوزات الشهر القادم بدلًا من حد إعادة الطلب، يُرى عبر جميع الفروع الأحد عشر، ويُوفَّر في نفس اليوم من أي فرع يملكه.',
      mods: [['المخزون، الحد الأدنى', 'حسب التوقعات'], ['أوامر الشراء', 'بدون تغيير'], ['كتالوجات الموردين', 'تسعير فوري']] },
    { key: 'line', name: 'الخط', then: 'Call centre', ring: 2,
      blurb: 'كل محادثة عن سيارة — مكالمة، واتساب، حضور شخصي — في سلسلة واحدة مقابل مركبة واحدة، والمتابعة تُحجز قبل انتهاء المكالمة.',
      mods: [['تسجيل المكالمات', 'محادثة واحدة'], ['المواعيد', 'على مستوى الشبكة'], ['المتابعات', 'لا تُفقد أبدًا']] },
    { key: 'readouts', name: 'القراءات', then: 'Reports and analytics', ring: 2,
      blurb: 'رقم واحد لكل دور، وإذن بالتوقف عن القلق حتى يتحرك. المالك يرى المال؛ المستشار يرى اليوم؛ الفني يرى الساعة القادمة.',
      mods: [['لوحات حسب الدور', 'بدون تغيير'], ['تقارير مخصصة', 'اسأل بكلماتك'], ['مؤشرات الأداء، التنبيهات', 'تُرسل ولا تُطلب']] },
    { key: 'crew', name: 'الطاقم', then: 'Team and HR', ring: 2,
      blurb: 'السجلات، تواريخ الإقامة، الحضور والشهادات — والأخيرة تقرأها اللوحة قبل أن تُسند أي عمل لأحد.',
      mods: [['سجلات الموظفين، الإقامة', 'بدون تغيير'], ['الحضور', 'بدون تغيير'], ['الأداء', 'حسب النتائج']] },
    { key: 'doors', name: 'خمسة أبواب', then: 'Portals', ring: 2,
      blurb: 'العميل، الفني، المورّد، الأسطول، التأمين. خمسة مداخل، كلٌّ يرى شريحته ولا شيء بجانبها. الخمسة موجودة اليوم؛ ٢٠٣٠ يوسّع ما وراءها فقط.',
      mods: [['تطبيق العميل', 'بدون تغيير'], ['بوابة الفني', 'بدون تغيير'], ['بوابة المورّد', 'مخزون فوري'], ['بوابة مدير الأسطول', 'بدون تغيير'], ['بوابة شركة التأمين', 'بدون تغيير']] }
  ];

  /* كل دور يُعرّفه المنتج فعلًا. لا شيء منها يتغير بحلول ٢٠٣٠. */
  var ROLES = [
    ['المالك / الرئيس التنفيذي', 'الكل', 'يرى المال وشكل كل فرع دفعة واحدة'],
    ['المشرف العام', 'المنصة', 'يمسك المنصة نفسها ويُدقَّق أكثر من الجميع'],
    ['مدير الفرع', 'الفرع', 'يملك فرعًا واحدًا وكل ما يحدث فيه'],
    ['مستشار الخدمة', 'الفرع', 'يقف حيث يقف العميل؛ لا يوقّع وحده'],
    ['الفني', 'خاص', 'يرى الساعة القادمة، بالعربية، بيد واحدة فارغة'],
    ['مفتش الجودة', 'الفرع', 'التوقيع الثاني. لا يمكن أن يكون الأول'],
    ['أمين المستودع', 'الفرع', 'يحرّك المواد ويُسأل عن كل وحدة منها'],
    ['المحاسب', 'الكل', 'يقرأ كل دفتر ولا يكتب في أي مرفق'],
    ['مدير الموارد البشرية', 'الكل', 'يحتفظ بسجلات الطاقم وإشارة الإرهاق'],
    ['موظف الاستقبال', 'الفرع', 'البوابة. يتعرّف على الزائر بدون جلسة'],
    ['موظف مركز الاتصال', 'الكل', 'محادثة واحدة لكل مركبة عبر كل فرع'],
    ['مسؤول المشتريات', 'الكل', 'يُجيز الهندسة ويُصدر الطلبات ولا يستلمها'],
    ['المورّد', 'خارجي', 'يرى طلباته ولا شيء بجانبها'],
    ['العميل', 'ذاتي', 'يرى حياة واحدة — حياة المركبة — ويملك سجلها']
  ];

  /* عمود الصدق. أربع سنوات للأمام، الفجوة صغيرة بما يكفي لتُسمّى
     بدقة — وهذه حجة أقوى من أي صفة. */
  var TRUTH = [
    ['اللوحة تقترح جدول اليوم', 'لوحة مرافع يحرّك الإنسان العمل عبرها', 'منطق الجدولة'],
    ['منفذ السيارة يُقرأ عند كل استقبال', 'تكامل OBD موجود فعلًا', 'جعله روتينيًا'],
    ['&ldquo;ما الذي يتعطل تاليًا&rdquo; مع نسبة ثقة', 'فحص بدرجة خطورة وسجل كامل', 'نموذج + سنتان من البيانات'],
    ['المخزون يُطلب حسب حجوزات الشهر القادم', 'مخزون بحدود دنيا ونقاط إعادة طلب', 'توقعات'],
    ['تسع شاحنات تعمل من جدول الفرع', 'مواعيد، استقبال، فروع', 'مركبات وأشخاص'],
    ['محادثة واحدة لكل سيارة عبر كل قناة', 'تسجيل مكالمات ومواعيد', 'تكاملات القنوات'],
    ['المرحلة الثانية هيئة الزكاة، ضريبة القيمة المضافة، قيود من الفواتير', 'المرحلة الثانية هيئة الزكاة، ضريبة القيمة المضافة، قيود من الفواتير', 'لا شيء — يعمل حاليًا'],
    ['ستة عشر دورًا مُطبَّقة على كل كتابة', 'ستة عشر دورًا مُطبَّقة على كل كتابة', 'لا شيء — يعمل حاليًا']
  ];

  /* ── المجموعة ────────────────────────────────────────────────── */
  var CX = 500, CY = 372, RINGS = [172, 240, 292];

  function nodePos(i) {
    var a = (i / SUB.length) * Math.PI * 2 - Math.PI / 2;
    var r = RINGS[SUB[i].ring];
    return [CX + Math.cos(a) * r * 1.30, CY + Math.sin(a) * r * 0.90];
  }

  function drawConstellation() {
    var svg = $('#constelSvg');
    if (!svg) return;
    var parts = [];

    parts.push('<defs><radialGradient id="coreGlow"><stop offset="0%" stop-color="#0BB3FF" stop-opacity=".55"/>' +
               '<stop offset="100%" stop-color="#0BB3FF" stop-opacity="0"/></radialGradient></defs>');

    /* الأذرع أولًا ليكون الرسم تحت العقد */
    SUB.forEach(function (s, i) {
      var p = nodePos(i);
      parts.push('<line x1="' + CX + '" y1="' + CY + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) +
                 '" stroke="rgba(11,179,255,.16)" stroke-width="1"/>');
    });
    /* بعض الروابط بين الجيران — النقطة أنها تتحدث جانبيًا */
    [[0, 2], [2, 3], [0, 8], [4, 12], [7, 10], [1, 7], [9, 4], [5, 6]].forEach(function (pair) {
      var a = nodePos(pair[0]), b = nodePos(pair[1]);
      parts.push('<path d="M' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + ' Q ' + CX + ' ' + CY + ' ' +
                 b[0].toFixed(1) + ' ' + b[1].toFixed(1) + '" fill="none" stroke="rgba(249,115,22,.16)" stroke-width="1"/>');
    });

    parts.push('<circle cx="' + CX + '" cy="' + CY + '" r="118" fill="url(#coreGlow)"/>');
    parts.push('<circle cx="' + CX + '" cy="' + CY + '" r="52" fill="rgba(5,7,14,.9)" stroke="rgba(11,179,255,.6)"/>');
    parts.push('<text x="' + CX + '" y="' + (CY - 2) + '" text-anchor="middle" fill="#fff" ' +
               'font-family="ui-monospace, monospace" font-size="17" letter-spacing="1">الملز</text>');
    parts.push('<text x="' + CX + '" y="' + (CY + 14) + '" text-anchor="middle" fill="#0BB3FF" ' +
               'font-family="ui-monospace, monospace" font-size="13" letter-spacing="1">الرياض</text>');

    SUB.forEach(function (s, i) {
      var p = nodePos(i), right = p[0] >= CX;
      var axial = Math.abs(p[0] - CX) < 90;
      var lx = axial ? p[0] : p[0] + (right ? 20 : -20);
      var ly = axial ? p[1] + (p[1] < CY ? -20 : 30) : p[1] + 5;
      var anchor = axial ? 'middle' : (right ? 'start' : 'end');
      parts.push(
        '<g class="node-hit" data-i="' + i + '" tabindex="0" role="button" aria-label="' + esc(s.name) + '">' +
          '<circle class="halo" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="21" ' +
            'fill="rgba(11,179,255,.16)" opacity="0"/>' +
          '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="9" ' +
            'fill="#05070E" stroke="#0BB3FF" stroke-width="1.4"/>' +
          '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.6" fill="#0BB3FF"/>' +
          '<text x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" ' +
            'text-anchor="' + anchor + '">' + esc(s.name) + '</text>' +
        '</g>');
    });

    svg.innerHTML = parts.join('');

    var chosen = -1, detail = $('#constelDetail');
    function announce(on) { if (detail) detail.setAttribute('aria-live', on ? 'polite' : 'off'); }
    function select(i) {
      if (i === chosen) return;
      chosen = i;
      $$('.node-hit', svg).forEach(function (g, k) { g.classList.toggle('sel', k === i); });
      var s = SUB[i];
      $('#constelDetail').innerHTML =
        '<i class="corner tr"></i><i class="corner bl"></i>' +
        '<span class="tag">نظام فرعي ' + toAr(OS.pad(i + 1)) + ' / ' + toAr(13) + '</span>' +
        '<h3>' + s.name + '</h3>' +
        '<div class="then">اليوم: ' + s.then + '</div>' +
        '<p>' + s.blurb + '</p>' +
        '<ul>' + s.mods.map(function (m) {
          return '<li><span>' + m[0] + '</span><b>' + m[1] + '</b></li>';
        }).join('') + '</ul>' +
        '<div class="hint">العمود الأيمن يعمل حاليًا · العمود الأيسر هو ما يُضيفه ٢٠٣٠</div>';
    }

    $$('.node-hit', svg).forEach(function (g) {
      var i = parseInt(g.getAttribute('data-i'), 10);
      g.addEventListener('click', function () { auto = false; announce(true); select(i); });
      g.addEventListener('mouseenter', function () { if (auto) select(i); });
      g.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); auto = false; announce(true); select(i); }
      });
    });

    var auto = !reduced, k = 0;
    select(0);
    if (auto) {
      window.setInterval(function () {
        if (!auto) return;
        announce(false);
        k = (k + 1) % SUB.length;
        select(k);
      }, 5200);
    }
  }

  /* ── الجرد، الأدوار، مصفوفة الصدق ─────────────────────────── */
  function inventory() {
    $('#subsystemCards').innerHTML = SUB.map(function (s, i) {
      return '<article class="panel card rise">' +
        '<i class="corner tl"></i><i class="corner br"></i>' +
        '<div class="idx"><span>نظام فرعي ' + toAr(OS.pad(i + 1)) + '</span><b>يعمل اليوم</b></div>' +
        '<h3>' + s.name + '</h3>' +
        '<div class="then">' + s.then + '</div>' +
        '<p>' + s.blurb + '</p>' +
        '<ul>' + s.mods.map(function (m) { return '<li>' + m[0] + '</li>'; }).join('') + '</ul>' +
      '</article>';
    }).join('');
  }

  function roles() {
    $('#roleList').innerHTML = ROLES.map(function (r) {
      return '<div class="role"><div><h3 class="lvl4">' + r[0] + '</h3><p>' + r[2] + '</p></div>' +
             '<div class="where">' + r[1] + '</div></div>';
    }).join('');
  }

  function truth() {
    $('#truthRows').innerHTML = TRUTH.map(function (t) {
      var real = t[2].indexOf('لا شيء') === 0;
      return '<tr><th>' + t[0] + '</th><td style="text-align:start;color:var(--mist)">' + t[1] + '</td>' +
             '<td class="' + (real ? '' : 'em') + '">' + t[2] + '</td></tr>';
    }).join('');
  }

  OS.start(function () {
    drawConstellation();
    inventory();
    roles();
    truth();
  });
})();
