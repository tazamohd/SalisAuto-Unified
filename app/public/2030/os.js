/* ═══════════════════════════════════════════════════════════════════════
   SALIS AUTO // GARAGE OS 2030 — shared runtime.

   Every page in this site loads exactly two files: os.css and this one.
   The chrome — atmosphere, cold start, top bar with the site navigation,
   the section rail, the footer — is injected from here rather than copied
   into six HTML files, so there is one place to change it. Each page ships
   only its <main>, and the rail builds itself from the sections it finds.

   No dependencies, no network. Every figure anywhere on this site comes
   from the seeded generator below, so a reload tells the same story twice.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isAr = document.documentElement.lang === 'ar';
  // Arabic pages live one folder deeper (/2030/ar/), so shared assets sit one more level up.
  var LOGO = (isAr ? '../' : '') + 'assets/logo-blue-orange.png';
  var $  = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* mulberry32 — small, fast, deterministic. */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var rand = rng(20300312);
  function pick(list) { return list[Math.floor(rand() * list.length)]; }
  function between(lo, hi) { return lo + rand() * (hi - lo); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function esc(str) { return String(str).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
  }); }

  /* ── The site ────────────────────────────────────────────────────── */
  var PAGES = isAr ? [
    { file: 'index.html',          nav: 'الورشة',  note: 'يوم ثلاثاء في ٢٠٣٠، من الاستقبال إلى الخارج' },
    { file: 'industries.html', nav: 'القطاعات', note: 'الورش والمتاجر والموردون والأساطيل والتأمين وملاك السيارات' },
    { file: 'system.html',  nav: 'النظام',  note: 'ثلاثة عشر نظامًا فرعيًا، وماذا يعني كل واحد اليوم' },
    { file: 'grid.html',    nav: 'الشبكة',  note: 'القطع، التوريد، البوابات وأحد عشر فرعًا' },
    { file: 'access.html',  nav: 'التسعير', note: 'كم يكلّف وماذا يشمل' },
    { file: 'origin.html',  nav: 'الأصل',   note: 'من يبني هذا، ماذا يؤمنون، من يحتاجون' },
    { file: 'channel.html', nav: 'تواصل',   note: 'احجز عرضًا، اسأل سؤالًا، ناقش الصفحة' }
  ] : [
    { file: 'index.html',   nav: 'The Floor', note: 'A Tuesday in 2030, from the counter out' },
    { file: 'industries.html', nav: 'Industries', note: 'Garages, parts stores, suppliers, fleets, insurers and car owners' },
    { file: 'system.html',  nav: 'System',    note: 'Thirteen subsystems, and what each one is today' },
    { file: 'grid.html',    nav: 'Network',   note: 'Parts, sourcing, portals and eleven branches' },
    { file: 'access.html',  nav: 'Pricing',   note: 'What it costs and what comes with it' },
    { file: 'origin.html',  nav: 'Origin',    note: 'Who builds this, what they believe, who they need' },
    { file: 'channel.html', nav: 'Contact',   note: 'Book a demo, ask a question, argue with the page' }
  ];

  function currentFile() {
    var f = window.location.pathname.split('/').pop();
    return (!f || f === '') ? 'index.html' : f;
  }
  /* Which nav entry to light up: a business's landing and registration
     pages sit under Industries. */
  function navFile() {
    var f = currentFile();
    return /^(for|register)-/.test(f) ? 'industries.html' : f;
  }
  /* Pages marked data-real describe today's product, not the 2030 study. */
  var isReal = function () { return document.body.hasAttribute('data-real'); };

  /* ── Chrome ──────────────────────────────────────────────────────── */
  function wireMenu() {
    var btn = $('#menuBtn'), panel = $('#menuPanel');
    if (!btn || !panel || btn.getAttribute('data-wired')) return;
    btn.setAttribute('data-wired', '1');
    btn.addEventListener('click', function () {
      var open = panel.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.textContent = open ? (isAr ? 'إغلاق' : 'Close') : (isAr ? 'القائمة' : 'Menu');
    });
  }

  function injectChrome() {
    var here = currentFile();
    var navHere = navFile();
    var body = document.body;

    var atmos = document.createElement('div');
    atmos.innerHTML =
      '<div class="atmos" aria-hidden="true"></div>' +
      '<div class="grain" aria-hidden="true"></div>' +
      '<div class="scan" aria-hidden="true"></div>';
    while (atmos.firstChild) body.insertBefore(atmos.firstChild, body.firstChild);

    var navHtml = PAGES.map(function (p) {
      return '<a href="' + p.file + '"' + (p.file === navHere ? ' class="here" aria-current="page"' : '') +
             '>' + p.nav + '</a>';
    }).join('');

    var menuHtml = PAGES.map(function (p) {
      return '<a href="' + p.file + '"' + (p.file === navHere ? ' class="here" aria-current="page"' : '') +
             '>' + p.nav + '<span>' + p.note + '</span></a>';
    }).join('');

    var top = document.createElement('div');
    top.className = 'hud hud-top';
    top.innerHTML =
      '<a class="brand" href="index.html" aria-label="SALIS AUTO 2030 home">' +
        '<img src="' + LOGO + '" alt="" />' +
        '<b>SALIS&nbsp;AUTO</b><span class="opt">/ 2030</span>' +
      '</a>' +
      '<nav class="nav" aria-label="Site">' + navHtml + '</nav>' +
      '<div class="rhs">' +
        '<span class="opt">' + (isAr ? 'زمن الاستجابة' : 'LATENCY') + ' <b class="live" id="hudLat">—</b></span>' +
        '<span id="hudClock" class="live mono">—</span>' +
        '<span class="live"><i class="dot"></i>' + (isAr ? 'متصل' : 'ONLINE') + '</span>' +
        '<a class="lang-toggle" href="' + (isAr ? ('../' + here) : ('ar/' + here)) + '">' + (isAr ? 'EN' : 'عربي') + '</a>' +
        '<button class="menu-btn" id="menuBtn" type="button" aria-expanded="false" aria-controls="menuPanel">' + (isAr ? 'القائمة' : 'Menu') + '</button>' +
      '</div>';
    body.appendChild(top);

    var panel = document.createElement('div');
    panel.className = 'menu-panel';
    panel.id = 'menuPanel';
    panel.innerHTML = menuHtml;
    body.appendChild(panel);

    wireMenu();

    /* The rail reads the page rather than being told about it. */
    var secs = $$('main > section[id][data-label]');
    if (secs.length > 1) {
      var railEl = document.createElement('nav');
      railEl.className = 'hud hud-rail';
      railEl.id = 'rail';
      railEl.setAttribute('aria-label', 'Section navigation');
      railEl.innerHTML = secs.map(function (s) {
        return '<a href="#' + s.id + '" data-label="' + esc(s.getAttribute('data-label')) +
               '" aria-label="' + esc(s.getAttribute('data-label')) + '"></a>';
      }).join('');
      body.appendChild(railEl);
    }

    var foot = document.createElement('div');
    foot.className = 'hud hud-foot';
    foot.innerHTML = isReal()
      ? (isAr
        ? '<span>مرّر للتصفح</span><span class="dimtag">·</span><span>المنتج كما يُشحن اليوم</span>'
        : '<span>SCROLL TO TRAVERSE</span><span class="dimtag">·</span><span>THE PRODUCT AS IT SHIPS TODAY</span>')
      : (isAr
        ? '<span>مرّر للتصفح</span><span class="dimtag">·</span><span>دراسة تصميمية — ليست ادعاءً تجاريًا</span>'
        : '<span>SCROLL TO TRAVERSE</span><span class="dimtag">·</span><span>A DESIGN STUDY — NOT A PRODUCT CLAIM</span>');
    body.appendChild(foot);
  }

  function injectFooter() {
    if ($('footer')) return;                       // a page may bring its own
    var here = currentFile();
    var links = PAGES.filter(function (p) { return p.file !== here; })
      .map(function (p) { return '<li><a href="' + p.file + '">' + p.nav + '</a></li>'; }).join('');

    var f = document.createElement('footer');
    var sysRef = 'system.html';
    var gridRef = 'grid.html';
    var idxRef = 'index.html';
    var originRef = 'origin.html';
    var channelRef = 'channel.html';
    f.innerHTML = isAr ? (
      '<div class="site-map">' +
        '<div><h5>هذا الموقع</h5><ul>' + links + '</ul></div>' +
        '<div><h5>المنتج الحقيقي</h5><ul>' +
          '<li><a href="../../public-portal/landing">الموقع العام</a></li>' +
          '<li><a href="../../public-portal/pricing">التسعير</a></li>' +
          '<li><a href="../../public-portal/book-demo">احجز عرضًا</a></li>' +
          '<li><a href="../../login">تسجيل الدخول</a></li>' +
        '</ul></div>' +
        '<div><h5>مبني على</h5><ul>' +
          '<li><a href="' + sysRef + '">ثلاثة عشر نظامًا فرعيًا</a></li>' +
          '<li><a href="' + sysRef + '#roles">أربعة عشر دورًا</a></li>' +
          '<li><a href="' + gridRef + '#portals">ثلاث بوابات</a></li>' +
          '<li><a href="' + idxRef + '#chrono">٢٠٢٦ ← ٢٠٣٠</a></li>' +
        '</ul></div>' +
        '<div><h5>لمن سلس</h5><ul>' +
          '<li><a href="for-garages.html">الورش</a></li>' +
          '<li><a href="for-parts-stores.html">متاجر قطع الغيار</a></li>' +
          '<li><a href="for-suppliers.html">الموردون</a></li>' +
          '<li><a href="for-fleets.html">الأساطيل</a></li>' +
          '<li><a href="for-insurers.html">شركات التأمين</a></li>' +
          '<li><a href="for-car-owners.html">ملاك السيارات</a></li>' +
        '</ul></div>' +
        '<div><h5>الموقف</h5><ul>' +
          '<li><a href="' + originRef + '#principles">ما نؤمن به</a></li>' +
          '<li><a href="' + originRef + '#roles">وظائف مفتوحة</a></li>' +
          '<li><a href="' + channelRef + '">تواصل معنا</a></li>' +
        '</ul></div>' +
      '</div>' +
      '<div class="big">أربع سنوات إلى الأمام</div>' +
      '<p class="note">سلس أوتو — ٢٠٣٠ · دراسة تصميمية، ليست قائمة أسعار</p>' +
      '<p class="disclaimer">كل ورشة ومركبة ولوحة ورقم في هذا الموقع مُختلق لغرض الدراسة. ' +
      'ما ليس مُختلقًا هو القدرة وراء كل ادعاء: كل واحد منها هو امتداد لأربع سنوات مما ' +
      'يُشحن في المنتج اليوم — تسجيل الدخول، الفحص، التقدير، الإصلاح، مراقبة الجودة، ' +
      'التسليم، وسجل تدقيق لكل تغيير. حيث تذكر الصفحة رقمًا، اقرأه كتوضيح. ' +
      'حيث تذكر قدرة، صفحة النظام تُسمّي بالتحديد ما يجب بناؤه.</p>'
    ) : (
      '<div class="site-map">' +
        '<div><h5>This site</h5><ul>' + links + '</ul></div>' +
        '<div><h5>The real product</h5><ul>' +
          '<li><a href="../../public-portal/landing">Public site</a></li>' +
          '<li><a href="../../public-portal/pricing">Pricing</a></li>' +
          '<li><a href="../../public-portal/book-demo">Book a demo</a></li>' +
          '<li><a href="../../login">Sign in</a></li>' +
        '</ul></div>' +
        '<div><h5>Built on</h5><ul>' +
          '<li><a href="system.html">Thirteen subsystems</a></li>' +
          '<li><a href="system.html#roles">Fourteen roles</a></li>' +
          '<li><a href="grid.html#portals">Three portals</a></li>' +
          '<li><a href="index.html#chrono">2026 → 2030</a></li>' +
        '</ul></div>' +
        '<div><h5>Who it\u2019s for</h5><ul>' +
          '<li><a href="for-garages.html">Garages</a></li>' +
          '<li><a href="for-parts-stores.html">Spare parts stores</a></li>' +
          '<li><a href="for-suppliers.html">Suppliers</a></li>' +
          '<li><a href="for-fleets.html">Fleets</a></li>' +
          '<li><a href="for-insurers.html">Insurers</a></li>' +
          '<li><a href="for-car-owners.html">Car owners</a></li>' +
        '</ul></div>' +
        '<div><h5>Standing</h5><ul>' +
          '<li><a href="origin.html#principles">What we believe</a></li>' +
          '<li><a href="origin.html#roles">Open roles</a></li>' +
          '<li><a href="channel.html">Get in touch</a></li>' +
        '</ul></div>' +
      '</div>' +
      '<div class="big">FOUR YEARS OUT</div>' +
      '<p class="note">SALIS AUTO — 2030 · A DESIGN STUDY, NOT A PRICE LIST</p>' +
      '<p class="disclaimer">Every workshop, vehicle, plate and figure on this site is invented for ' +
      'the purpose of the study. What is not invented is the capability behind each claim: each one ' +
      'is a four-year extension of something the product ships today — check-in, inspection, ' +
      'estimate, repair, quality control, delivery, and an audit row for every change. Where a page ' +
      'states a number, read it as illustrative. Where it states a capability, the System page names ' +
      'exactly what would still have to be built.</p>'
    );
    /* A page about today's product says so instead of carrying the study's
       "everything here is invented" note, which would be wrong there. */
    if (isReal()) {
      var big = f.querySelector('.big'), note = f.querySelector('.note'), disc = f.querySelector('.disclaimer');
      if (big) big.textContent = isAr ? 'لكل طرف في الإصلاح' : 'FOR EVERY SIDE OF THE REPAIR';
      if (note) note.textContent = isAr ? 'سلس أوتو · المنتج كما يُشحن اليوم' : 'SALIS AUTO · THE PRODUCT AS IT SHIPS TODAY';
      if (disc) disc.textContent = isAr
        ? 'تصف هذه الصفحة قدرات المنتج الحالية. السيناريوهات أمثلة توضيحية وليست قصص عملاء، ولا تتضمن الصفحة أرقامًا عن عملاء أو نتائج. الفوترة الإلكترونية مبنية لمتطلبات المرحلة الثانية لهيئة الزكاة، والربط الإنتاجي مع منصة فاتورة قيد الإنجاز.'
        : 'This page describes what the product does today. Scenarios are illustrations, not customer stories, and the page states no customer or outcome figures. E-invoicing is built for ZATCA Phase 2; production onboarding with Fatoora is in progress.';
    }
    document.body.appendChild(f);
  }

  /* ── Cold start ──────────────────────────────────────────────────── */
  var BOOT = isAr ? [
    ['سلس أوتو', 'v2030.3 — إدارة الورشة'],
    ['فتح لوحة الأعمال', '٩ مرافق'],
    ['تحميل جدول اليوم', '٣١ عمل محجوز'],
    ['توصيل بوابة OBD', '١٨ مركبة مرتبطة'],
    ['قراءة سجل الصيانة', '١١ سنة في الملف'],
    ['بيانات هيئة الزكاة', 'تم التحقق'],
    ['تحميل ملفات الفنيين', '٤٨ حسابًا'],
    ['فحص القطع مقابل الحجوزات', '٦ نواقص محددة'],
    ['تنبيه — رافعة المرفق ٠٤', 'الفحص خلال ٩ أيام'],
    ['جاهز', 'صباح الخير']
  ] : [
    ['SALIS AUTO', 'v2030.3 — workshop management'],
    ['opening the job board', '9 bays'],
    ['loading today\u2019s schedule', '31 jobs booked'],
    ['connecting OBD gateway', '18 vehicles reporting'],
    ['reading service history', '11 years on file'],
    ['ZATCA credentials', 'verified'],
    ['restoring technician profiles', '48 accounts'],
    ['checking parts against bookings', '6 shortfalls flagged'],
    ['WARN bay 04 lift', 'inspection due in 9 days'],
    ['ready', 'good morning']
  ];

  var booted = false, startFns = [];

  function endBoot() {
    if (booted) return;
    booted = true;
    var el = $('#boot');
    if (el) {
      el.classList.add('done');
      window.setTimeout(function () { el.style.display = 'none'; }, 950);
    }
    document.body.classList.remove('booting');
    startFns.forEach(function (fn) { try { fn(); } catch (e) { /* one page must not stop the rest */ } });
    /* Page scripts inject cards, rails and tables of their own. Sweep again so
       those reveal on scroll like everything that was in the HTML to begin with. */
    reveals();
  }

  function coldStart() {
    if (!document.body.hasAttribute('data-boot')) { endBoot(); return; }
    /* Play the cold start once per browser session; returning to the home
       page (or switching language) should not cost the visitor another 3 s. */
    var SEEN = 'salis-2030-booted';
    try { if (window.sessionStorage.getItem(SEEN)) { endBoot(); return; } } catch (e) { /* private mode */ }
    try { window.sessionStorage.setItem(SEEN, '1'); } catch (e) { /* private mode */ }
    document.body.classList.add('booting');
    var el = document.createElement('div');
    el.id = 'boot';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.innerHTML =
      '<div class="boot-inner">' +
        '<div class="boot-mark"><img src="' + LOGO + '" alt="" /><b>SALIS AUTO</b></div>' +
        '<div class="boot-log mono" id="bootLog"></div>' +
        '<div class="boot-bar"><span id="bootBar"></span></div>' +
        '<div class="boot-cta">' +
          '<button class="boot-skip" id="bootSkip" type="button">' + (isAr ? 'تخطي التشغيل ←' : 'Skip cold start &rarr;') + '</button>' +
          '<span class="tag dimtag" id="bootPct">00%</span>' +
        '</div>' +
      '</div>';
    document.body.appendChild(el);
    $('#bootSkip').addEventListener('click', endBoot);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === 'Escape') endBoot();
    });

    var logEl = $('#bootLog'), barEl = $('#bootBar'), pctEl = $('#bootPct');
    if (reduced) { logEl.textContent = isAr ? 'سلس أوتو v2030.3 — جاهز.' : 'SALIS AUTO v2030.3 — ready.'; endBoot(); return; }

    var i = 0;
    (function step() {
      if (i >= BOOT.length) { window.setTimeout(endBoot, 620); return; }
      var line = BOOT[i], row = document.createElement('div');
      var warn = line[0].indexOf('WARN') === 0 || line[0].indexOf('تنبيه') === 0;
      row.innerHTML = '<i>' + (warn ? '' : '▸ ') + '</i>' +
        (warn ? '<s>' + line[0] + '</s>' : line[0]) + ' <i>·</i> ' +
        (warn ? '<s>' + line[1] + '</s>' : '<i>' + line[1] + '</i>');
      logEl.appendChild(row);
      logEl.scrollTop = logEl.scrollHeight;
      i++;
      var p = Math.round((i / BOOT.length) * 100);
      barEl.style.width = p + '%';
      pctEl.textContent = pad(p) + '%';
      window.setTimeout(step, i < 3 ? 260 : between(130, 340));
    })();
  }

  /* ── Clock, reveals, rail ────────────────────────────────────────── */
  function hud() {
    var now = new Date();
    var clock = $('#hudClock'), lat = $('#hudLat');
    if (clock) {
      /* The study is set on Tuesday 12 March 2030, the same date as the hero
         kicker and the invoice. The old clock took the month and day from the
         visitor's machine, so it contradicted both. Only the time of day runs. */
      clock.textContent = '2030·' + '03' + '·' + '12' + ' ' +
        pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds());
    }
    if (lat) lat.textContent = between(0.4, 2.9).toFixed(1) + ' MS';
  }

  function reveals() {
    var items = $$('.rise:not(.in), .era:not(.in)');
    if (!('IntersectionObserver' in window) || reduced) {
      items.forEach(function (n) { n.classList.add('in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (n, i) { n.style.transitionDelay = Math.min(i % 6, 5) * 70 + 'ms'; io.observe(n); });
  }

  function rail() {
    var links = $$('#rail a');
    if (!links.length || !('IntersectionObserver' in window)) return;
    var secs = links.map(function (a) { return $(a.getAttribute('href')); }).filter(Boolean);
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var idx = secs.indexOf(e.target);
        links.forEach(function (a, i) { a.classList.toggle('on', i === idx); });
      });
    }, { threshold: 0.3 });
    secs.forEach(function (s) { io.observe(s); });
  }

  /* ── Mood, palette, visibility ──────────────────────────────────── */
  var MOOD_KEY = 'salis-2030-mood';
  var moodFns = [];

  function currentMood() {
    return document.documentElement.getAttribute('data-mood') === 'light' ? 'light' : 'dark';
  }

  /* The canvases and the constellation read their colours from the sheet, so
     one switch in the CSS repaints every drawing on the page. */
  function palette() {
    var cs = window.getComputedStyle(document.documentElement);
    function v(name, fallback) { var x = cs.getPropertyValue(name); return (x || "").trim() || fallback; }
    return {
      mood: currentMood(),
      cyan: v('--cv-cyan', '#0BB3FF'),
      cyanRgb: v('--cv-cyan-rgb', '11,179,255'),
      ember: v('--cv-ember', '#F97316'),
      emberRgb: v('--cv-ember-rgb', '249,115,22'),
      blueRgb: v('--cv-blue-rgb', '10,94,215'),
      vertex: v('--cv-vertex', 'rgba(255,255,255,.55)'),
      labelRgb: v('--cv-label-rgb', '141,160,184'),
      glow: v('--cv-glow', 'rgba(11,179,255,.85)')
    };
  }

  function setMood(next) {
    next = next === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-mood', next);
    try { window.localStorage.setItem(MOOD_KEY, next); } catch (e) { /* private mode */ }
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    if (metas.length) {
      for (var mi = 1; mi < metas.length; mi++) metas[mi].parentNode.removeChild(metas[mi]);
      metas[0].removeAttribute('media');
      metas[0].setAttribute('content', next === 'light' ? '#F2F5F9' : '#05070E');
    }
    var btn = $('#moodBtn');
    if (btn) {
      var label = $('span', btn);
      if (label) label.textContent = next === 'light' ? (isAr ? 'داكن' : 'Dark') : (isAr ? 'فاتح' : 'Light');
      btn.setAttribute('aria-label', next === 'light'
        ? (isAr ? 'التبديل إلى المظهر الداكن' : 'Switch to dark mood')
        : (isAr ? 'التبديل إلى المظهر الفاتح' : 'Switch to light mood'));
    }
    var p = palette();
    moodFns.forEach(function (fn) { try { fn(p); } catch (e) { /* one drawing must not stop the rest */ } });
  }

  function wireMood() {
    var btn = $('#moodBtn');
    if (!btn || btn.getAttribute('data-wired')) return;
    btn.setAttribute('data-wired', '1');
    btn.addEventListener('click', function () {
      setMood(currentMood() === 'light' ? 'dark' : 'light');
    });
    setMood(currentMood());
  }

  /* Pause a canvas loop while it is off-screen or the tab is hidden. Both
     canvases on the floor page used to repaint for the whole session. */
  function onVisible(el, fn) {
    if (!el) return;
    var onScreen = true;
    function report() { fn(onScreen && !document.hidden); }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        onScreen = entries[entries.length - 1].isIntersecting;
        report();
      }, { rootMargin: '150px' }).observe(el);
    }
    document.addEventListener('visibilitychange', report);
  }

  /* ── Public surface for the page scripts ─────────────────────────── */
  window.SalisOS = {
    reduced: reduced,
    $: $, $$: $$, rand: rand, pick: pick, between: between, pad: pad, esc: esc,
    palette: palette, mood: currentMood, setMood: setMood,
    onMood: function (fn) { moodFns.push(fn); },
    onVisible: onVisible,
    /** Register work that should run once the cold start has cleared. */
    start: function (fn) { if (booted) fn(); else startFns.push(fn); }
  };

  function boot() {
    /* The built pages carry the chrome in their HTML, so it is only injected
       when it is missing. */
    if (!$('.hud-top')) injectChrome();
    wireMenu();
    wireMood();
    if (!$('footer')) injectFooter();
    reveals();
    rail();
    hud();
    window.setInterval(hud, 1000);
    coldStart();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
