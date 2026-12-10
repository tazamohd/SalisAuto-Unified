/* SALIS AUTO 2030 — head boot.
   Runs before the body renders, from a file rather than inline, because the
   live site sends script-src 'self' with no inline allowance. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;

  /* Mood: ?mood= wins, then the stored choice, then the system preference. */
  try {
    var q = new URLSearchParams(location.search).get('mood');
    var stored = null;
    try { stored = window.localStorage.getItem('salis-2030-mood'); } catch (e) { /* private mode */ }
    var m = q || stored;
    if (m !== 'light' && m !== 'dark') {
      m = (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) ? 'light' : 'dark';
    }
    root.setAttribute('data-mood', m);
    if (q) { try { window.localStorage.setItem('salis-2030-mood', q); } catch (e) { /* private mode */ } }
  } catch (e) { /* keep the markup default */ }

  root.classList.remove('no-js');

  /* Preload the two fonts, but only over http(s): a crossorigin preload cannot
     be satisfied from file://, where it becomes a console error. */
  if (location.protocol === 'http:' || location.protocol === 'https:') {
    var base = (doc.currentScript && doc.currentScript.src || '').replace(/boot\.js(\?.*)?$/, '');
    var fonts = ['fonts/montserrat-latin.woff2', 'fonts/jetbrains-mono-latin.woff2'];
    if (root.lang === 'ar') fonts.push('fonts/noto-sans-arabic-arabic.woff2');
    fonts.forEach(function (f) {
      var l = doc.createElement('link');
      l.rel = 'preload';
      l.as = 'font';
      l.type = 'font/woff2';
      l.crossOrigin = 'anonymous';
      l.href = base + f;
      doc.head.appendChild(l);
    });
  }
})();
