/* SALIS AUTO site behaviour: language, header, mobile menu. No dependencies. */
(function () {
  var root = document.documentElement;
  var KEY = 'salisauto-lang';

  function apply(l) {
    root.lang = l;
    root.dir = l === 'ar' ? 'rtl' : 'ltr';
    var ttl = l === 'ar' ? root.dataset.titleAr : root.dataset.titleEn;
    if (ttl) document.title = ttl;
    try { localStorage.setItem(KEY, l); } catch (e) { /* storage may be unavailable */ }
  }

  var q = null;
  try { q = new URLSearchParams(location.search).get('lang'); } catch (e) { /* old browsers */ }
  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) { /* storage may be unavailable */ }
  apply(q === 'ar' || q === 'en' ? q : (saved === 'ar' ? 'ar' : 'en'));

  var toggle = document.getElementById('langToggle');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (toggle) toggle.addEventListener('click', function () {
    var next = root.lang === 'ar' ? 'en' : 'ar';
    if (reduce) return apply(next);
    root.classList.add('lang-switching');
    setTimeout(function () { apply(next); requestAnimationFrame(function () { root.classList.remove('lang-switching'); }); }, 160);
  });

  /* Sticky header: shrink the wordmark and add a shadow after 24px, transform only. */
  var header = document.getElementById('site-header');
  var scrolled = false;
  function onScroll() {
    var s = (window.scrollY || document.documentElement.scrollTop) > 24;
    if (s !== scrolled) { scrolled = s; header.classList.toggle('is-scrolled', s); }
  }
  if (header) { onScroll(); window.addEventListener('scroll', onScroll, { passive: true }); }

  /* Mobile menu */
  var burger = document.getElementById('menuToggle');
  var menu = document.getElementById('mobile-menu');
  if (burger && menu) {
    menu.hidden = false; menu.setAttribute('inert', '');
    [].slice.call(menu.children).forEach(function (a, i) { a.style.setProperty('--i', i); });
    function setMenu(open) {
      menu.classList.toggle('open', open);
      if (open) menu.removeAttribute('inert'); else menu.setAttribute('inert', '');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }
    burger.addEventListener('click', function () { setMenu(!menu.classList.contains('open')); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); burger.focus(); } });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  }

  /* Trace animation runs once on load; reduced motion is handled in CSS. */
  root.classList.add('is-ready');
})();

/* Motion layer: pointer tilt, scroll reveals, counted proof numbers. Transform and opacity only. */
(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && matchMedia('(pointer: fine)').matches;

  /* Tilt: at most 5 degrees on cards, 6 on the hero mock; a highlight follows the pointer. */
  if (!reduce && fine) {
    var tilts = [].slice.call(document.querySelectorAll('.domains > div:not(.wide), .tier, .roles > div, .hero-mock'));
    tilts.forEach(function (el) {
      el.classList.add('tilt');
      var max = el.classList.contains('tilt-deep') ? 6 : 5;
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        el.style.setProperty('--ry', ((px - 0.5) * 2 * max).toFixed(2) + 'deg');
        el.style.setProperty('--rx', ((0.5 - py) * 2 * max).toFixed(2) + 'deg');
        el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
        el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      });
      el.addEventListener('pointerleave', function () { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
    });
  }

  /* Reveals: only for blocks below the first viewport, so the page at rest is fully visible. */
  if (!reduce && 'IntersectionObserver' in window) {
    var vh = window.innerHeight;
    var blocks = [].slice.call(document.querySelectorAll('main section > .wrap > *, main section.wrap > *, .domains > div, .tier, .roles > div, .quotes > blockquote, .stage, .facts > li'))
      .filter(function (el) { return !el.closest('.tabpanel') && !el.classList.contains('cards') && !el.classList.contains('tabs'); });
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px' });
    blocks.forEach(function (el) {
      if (el.getBoundingClientRect().top < vh * 0.9) return;
      var idx = 0, sib = el; while ((sib = sib.previousElementSibling)) idx++;
      el.classList.add('reveal'); el.style.setProperty('--d', (Math.min(idx, 6) * 60) + 'ms'); io.observe(el);
    });
  }

  /* Proof numbers count from the baseline to the result, once, when seen. */
  var counters = [].slice.call(document.querySelectorAll('[data-count]'));
  if (counters.length && !reduce && 'IntersectionObserver' in window) {
    var cio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return; cio.unobserve(e.target);
        var el = e.target, to = +el.dataset.count, from = +el.dataset.from, unit = el.dataset.unit || '', pre = el.dataset.prefix || '';
        var t0 = null;
        function step(now) {
          if (!t0) t0 = now; var k = Math.min(1, (now - t0) / 1100); k = 1 - Math.pow(1 - k, 3);
          el.textContent = pre + Math.round(from + (to - from) * k) + unit;
          if (k < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { cio.observe(el); });
  }

  /* Paper to platform: the three papers fold into the slab once, when the AI stage enters view. */
  var stageEl = document.querySelector('.ai-stage');
  if (stageEl && 'IntersectionObserver' in window) {
    var fio = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { stageEl.classList.add('in'); fio.disconnect(); } }, { threshold: 0.35 });
    fio.observe(stageEl);
  }

  /* Hero entrance: eyebrow, headline, lede, buttons, status line, then the mock, 80 ms apart. */
  if (!reduce) {
    var heroCol = document.querySelector('.field.centred > .wrap, .hero .hero-grid > div:first-child, .phero .hero-grid > div:first-child, .phero .wrap:not(.hero-grid)');
    if (heroCol) { var kids = [].slice.call(heroCol.children); kids.forEach(function (k, i) { k.classList.add('seq'); k.style.setProperty('--i', i); }); var mock = document.querySelector('.hero-mock'); if (mock) { mock.classList.add('seq', 'seq-mock'); mock.style.setProperty('--i', kids.length); } }
  }

  /* Parallax on decorative layers: transform only, one rAF per scroll burst. */
  var para = [].slice.call(document.querySelectorAll('.hero > .trace, .phero > .trace, .ai-stage > .map-fallback, .proof > .trace'));
  if (para.length && !reduce) {
    var ticking = false;
    function place() {
      ticking = false; var vh = window.innerHeight;
      para.forEach(function (el) {
        var host = el.parentElement, r = host.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) return;
        var off = ((r.top + r.height / 2) - vh / 2) * (el.classList.contains('late') ? 0.08 : 0.14);
        el.style.setProperty('--py', off.toFixed(1) + 'px');
      });
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(place); } }, { passive: true });
    place();
  }

  root.classList.add('motion-ready');
})();

/* Variant C layer: tabs, the settling card stack, reveals for the new blocks.
   Progressive throughout — without JavaScript every panel reads and the stack is a plain column. */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* no matchMedia */ }
  var wide = function () { return (window.innerWidth || root.clientWidth) > 768; };
  var all = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  /* ---------- tabs: roving tabindex, RTL-aware arrows, Home and End, a sliding indicator ---------- */
  function placeIndicator(tabs) {
    var ind = tabs.querySelector('.ind');
    var on = tabs.querySelector('.tab[aria-selected="true"]');
    if (!ind || !on) return;
    ind.style.setProperty('--x', on.offsetLeft + 'px');
    ind.style.setProperty('--w', on.offsetWidth);
  }
  function placeAll() { all('[data-tabs]').forEach(placeIndicator); }
  function select(tabs, tab, byPointer) {
    var list = all('.tab', tabs), panels = all('.tabpanel', tabs);
    list.forEach(function (t, i) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      var p = panels[i];
      if (!p) return;
      if (on) {
        p.removeAttribute('data-tab-hidden');
        if (byPointer && !reduce) { p.classList.remove('enter'); void p.offsetWidth; p.classList.add('enter'); }
      } else { p.setAttribute('data-tab-hidden', ''); p.classList.remove('enter'); }
    });
    placeIndicator(tabs);
    if (tab.scrollIntoView) { try { tab.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { /* older signature */ } }
  }
  all('[data-tabs]').forEach(function (tabs) {
    var list = all('.tab', tabs);
    list.forEach(function (tab, i) {
      tab.addEventListener('click', function () { select(tabs, tab, true); });
      tab.addEventListener('keydown', function (e) {
        var rtl = root.dir === 'rtl', next = null;
        if (e.key === 'ArrowRight') next = list[(i + (rtl ? -1 : 1) + list.length) % list.length];
        else if (e.key === 'ArrowLeft') next = list[(i + (rtl ? 1 : -1) + list.length) % list.length];
        else if (e.key === 'Home') next = list[0];
        else if (e.key === 'End') next = list[list.length - 1];
        if (!next) return;
        e.preventDefault();
        select(tabs, next, false);
        next.focus();
      });
    });
    placeIndicator(tabs);
  });
  window.addEventListener('resize', placeAll);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeAll);
  /* The language toggle swaps direction and label widths; re-measure when it does. */
  if (window.MutationObserver) new MutationObserver(function () { setTimeout(placeAll, 0); })
    .observe(root, { attributes: true, attributeFilter: ['dir', 'lang'] });

  /* ---------- the stack: rotation unwinds with scroll progress and locks at 0 degrees
     once a card has taken the viewport. Transform only; off below 769px and under reduced motion. ---------- */
  var cards = all('.cards .card');
  if (cards.length && !reduce && 'IntersectionObserver' in window) {
    var rots = cards.map(function (c) { return parseFloat(getComputedStyle(c).getPropertyValue('--rot')) || 0; });
    var locked = cards.map(function () { return false; });
    var ticking = false;
    function drive() {
      ticking = false;
      if (!wide()) { cards.forEach(function (c) { c.style.transform = ''; c.classList.remove('driving'); }); return; }
      var vh = window.innerHeight || root.clientHeight;
      cards.forEach(function (c, i) {
        if (locked[i]) return;
        var r = c.getBoundingClientRect();
        var p = Math.max(0, Math.min(1, (vh - r.top) / (r.height * 0.6)));
        c.classList.add('driving');
        c.style.transform = 'rotate(' + (rots[i] * (1 - p)).toFixed(3) + 'deg)';
      });
    }
    var sio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting || en.intersectionRatio < 0.6) return;
        var i = cards.indexOf(en.target);
        locked[i] = true;
        en.target.classList.remove('driving');
        en.target.style.transform = '';
        en.target.classList.add('settled');
        sio.unobserve(en.target);
      });
    }, { threshold: [0.6] });
    cards.forEach(function (c) { sio.observe(c); });
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(drive); } }, { passive: true });
    window.addEventListener('resize', function () { if (!ticking) { ticking = true; requestAnimationFrame(drive); } });
    drive();
  }

  /* ---------- reveals for the blocks the first pass does not reach, staggered by sibling index ---------- */
  if ('IntersectionObserver' in window && !reduce) {
    var vh0 = window.innerHeight || root.clientHeight;
    var below = [];
    all('.dk, .pc, .road li, .faq details, .connect > a, .rgi, .iso > div, .acct a').forEach(function (el) {
      if (el.closest('.tabpanel')) return;
      if (el.getBoundingClientRect().top <= vh0) return;
      var idx = 0, sib = el;
      while ((sib = sib.previousElementSibling) && idx < 6) idx++;
      el.style.setProperty('--i', idx);
      el.classList.add('rv', 'pre');
      below.push(el);
    });
    if (below.length) {
      var rio = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); rio.unobserve(en.target); } });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.1 });
      below.forEach(function (el) { rio.observe(el); });
    }
  }
})();
