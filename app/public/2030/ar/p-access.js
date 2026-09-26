/* ═══════════════════════════════════════════════════════════════════════
   صفحة التسعير — ثلاث باقات ومصفوفة المقارنة. الأسعار مُختلقة؛
   زر التبديل يُعيد حساب نفس الرقم المُختلق.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var OS = window.SalisOS;
  var $ = OS.$, $$ = OS.$$;

  var STRATA = [
    {
      name: 'ورشة', forWho: 'موقع واحد', price: 1450, feature: false,
      note: 'حتى ٦ مرافق · ١٥ مقعدًا',
      has: ['جميع الأنظمة الفرعية الثلاثة عشر', 'جميع الأدوار الأربعة عشر، ١٥ مقعدًا',
            'بوابات العميل والفني', 'الفوترة الإلكترونية — المرحلة الثانية من هيئة الزكاة',
            'قراءات OBD عند الاستقبال', 'مخزون بحدود دنيا ونقاط إعادة طلب'],
      off: ['رؤية المخزون على مستوى المجموعة', 'شاحنات الخدمة في الجدول', 'البيانات داخل حدودك']
    },
    {
      name: 'مجموعة', forWho: 'عدة فروع', price: 4900, feature: true,
      note: 'حتى ٩ مرافق لكل موقع، ٦ مواقع · ٧٠ مقعدًا',
      has: ['كل ما في ورشة', 'جميع الأدوار الأربعة عشر، ٧٠ مقعدًا',
            'بوابة المورّد أيضًا', 'عرض مخزون موحد عبر كل الفروع',
            'شاحنات الخدمة تُجدول من نفس الجدول', 'طلب بناءً على التنبؤ',
            'تقارير المجموعة عبر المواقع'],
      off: ['البيانات داخل حدودك']
    },
    {
      name: 'مؤسسة', forWho: 'مشغّل بقواعده الخاصة', price: null, feature: false,
      note: 'مواقع غير محدودة · حدودك، اتفاقياتك',
      has: ['كل ما في مجموعة', 'مواقع وشاحنات ومقاعد غير محدودة',
            'البيانات داخل حدودك', 'اتفاقيات المورّدين الخاصة بك',
            'طبقة الامتياز والمشغّلين المتعددين', 'دعم مخصص واتفاقية مستوى خدمة'],
      off: []
    }
  ];

  var MATRIX = [
    ['— ما يُضيفه ٢٠٣٠ —', null, null, null],
    ['اللوحة تقترح الجدول', 'موقع واحد', 'عبر المواقع', 'غير محدود'],
    ['شاحنات الخدمة في الجدول', '—', '٤', 'غير محدود'],
    ['عرض مخزون موحد عبر الفروع', '—', 'نعم', 'نعم'],
    ['تنبؤات &laquo;ماذا يتعطل بعد ذلك&raquo;', 'نعم', 'نعم', 'نعم'],
    ['أين تعيش البيانات', 'عندنا', 'عندنا', 'حدودك'],
    ['— ما يُشحن اليوم —', null, null, null],
    ['ثلاثة عشر نظامًا فرعيًا، ٢٨ وحدة', 'الكل', 'الكل', 'الكل'],
    ['أربعة عشر دورًا، مُطبّقة لكل عملية كتابة', 'الكل', 'الكل', 'الكل'],
    ['الفوترة الإلكترونية — المرحلة الثانية من هيئة الزكاة', 'نعم', 'نعم', 'نعم'],
    ['العربية والإنجليزية، من اليمين لليسار', 'نعم', 'نعم', 'نعم'],
    ['سطر تدقيق لكل تغيير', 'نعم', 'نعم', 'نعم'],
    ['تصدير كامل، في أي وقت', 'نعم', 'نعم', 'نعم'],
    ['بوابات العميل / الفني / المورّد', 'بوابتان', '٣ بوابات', '٣ بوابات']
  ];

  var mode = 'cycle';

  function priceOf(s) {
    if (s.price === null) return { big: 'لنتحدث', em: '', per: 'يُسعّر بحسب مواقعك' };
    if (mode === 'year') {
      return { big: (Math.round(s.price * 12 * 0.85 / 100) * 100).toLocaleString('ar-SA'),
               em: 'ر.س', per: 'لكل فرع، سنويًا · خصم ١٥٪' };
    }
    return { big: s.price.toLocaleString('ar-SA'), em: 'ر.س', per: 'لكل فرع، شهريًا' };
  }

  function render() {
    $('#strataCards').innerHTML = STRATA.map(function (s) {
      var p = priceOf(s);
      return '<article class="panel stratum rise' + (s.feature ? ' feature' : '') + '">' +
        '<i class="corner tl"></i><i class="corner br"></i>' +
        '<div class="name">' + s.name + '</div>' +
        '<div class="for">' + s.forWho + '</div>' +
        '<div class="price">' + (p.em ? '<em>' + p.em + '</em>' : '') + p.big + '</div>' +
        '<div class="per">' + p.per + '</div>' +
        '<ul>' +
          s.has.map(function (h) { return '<li>' + h + '</li>'; }).join('') +
          s.off.map(function (o) { return '<li class="off">' + o + '</li>'; }).join('') +
        '</ul>' +
        '<a class="btn' + (s.feature ? '' : ' ghost') + '" href="channel.html">اطلب رقمًا حقيقيًا</a>' +
        '<div class="foot-note">' + s.note + '<br/>رقم توضيحي — اطلب منا رقمًا حقيقيًا</div>' +
      '</article>';
    }).join('');
  }

  function matrix() {
    $('#matrixRows').innerHTML = MATRIX.map(function (r) {
      if (r[1] === null) {
        return '<tr><th colspan="4" style="color:var(--cyan);font-family:\'SalisMono\',monospace;' +
               'font-size:10px;letter-spacing:.24em;background:rgba(11,179,255,.05)">' +
               r[0].replace(/—/g, '').trim() + '</th></tr>';
      }
      return '<tr><th>' + r[0] + '</th>' + r.slice(1).map(function (c) {
        return '<td class="' + (c === '—' ? 'no' : '') + '">' + c + '</td>';
      }).join('') + '</tr>';
    }).join('');
  }

  OS.start(function () {
    render();
    matrix();
    $$('#cycleToggle button').forEach(function (b) {
      b.addEventListener('click', function () {
        mode = b.getAttribute('data-mode');
        $$('#cycleToggle button').forEach(function (o) { o.classList.toggle('on', o === b); });
        render();
      });
    });
  });
})();
