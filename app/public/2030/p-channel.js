/* ═══════════════════════════════════════════════════════════════════════
   Contact page — a decorative waveform and the contact form, which posts
   to the public lead intake. The server rejects anything without consent.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var OS = window.SalisOS;
  var $ = OS.$, esc = OS.esc, between = OS.between, pad = OS.pad, rand = OS.rand, reduced = OS.reduced;
  var pal = OS.palette();
  OS.onMood(function (p) { pal = p; });

  function signal() {
    var cv = $('#signalCanvas'), ctx = cv && cv.getContext('2d');
    if (!ctx) return;
    var w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    function resize() {
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    var t0 = performance.now(), drift = $('#sigDrift'), lastDrift = 0;

    function frame(now) {
      var t = (now - t0) / 1000;
      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(' + pal.cyanRgb + ',.10)'; ctx.lineWidth = 1;
      for (var g = 1; g < 4; g++) {
        var y = (h / 4) * g;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      /* Two carriers: a steady one and a slower envelope that beats against it. */
      for (var pass = 0; pass < 2; pass++) {
        ctx.beginPath();
        for (var x = 0; x <= w; x += 2) {
          var u = x / w;
          var env = Math.sin(u * Math.PI);
          var v = Math.sin(u * 34 - t * (pass ? 1.6 : 2.6)) * (pass ? 0.30 : 0.42) +
                  Math.sin(u * 9 - t * 0.8) * 0.20;
          var y2 = h / 2 + v * env * h * 0.42;
          if (x === 0) ctx.moveTo(x, y2); else ctx.lineTo(x, y2);
        }
        ctx.strokeStyle = pass ? 'rgba(' + pal.emberRgb + ',.42)' : 'rgba(' + pal.cyanRgb + ',.9)';
        ctx.lineWidth = pass ? 1 : 1.6;
        ctx.stroke();
      }

      if (drift && now - lastDrift > 900) {
        drift.textContent = between(0.02, 0.94).toFixed(2);
        lastDrift = now;
      }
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
    if (reduced) { frame(performance.now()); if (drift) drift.textContent = '0.00'; }
    else raf = requestAnimationFrame(frame);
  }

  /* The form posts to the public lead intake (POST /api/v1/public/leads): a
     strict, rate-limited endpoint that writes to the SALIS AUTO CRM intake and
     refuses any submission without explicit consent. Same origin, so the
     site's connect-src 'self' already allows it. */
  var T = {
    role: 'Role', bays: 'Bays', source: 'salisauto.app/2030 contact',
    needName: 'Please add your name.',
    needReach: 'Please leave an email or a mobile number so we can reply.',
    badMail: 'That email address does not look complete.',
    badPhone: 'That mobile number does not look right. Digits, spaces and + only.',
    needConsent: 'Please tick the box so we are allowed to contact you about this request.',
    sending: 'Sending…',
    okHead: '<b>Received.</b> Thank you.',
    okBody: 'A person from the SALIS AUTO team will reply within one working day, using the email or number you gave.',
    tooMany: 'Too many messages from this connection in the last minute. Please wait a minute and send again.',
    serverErr: 'We could not take the message just now. Please try again, or <a href="/public-portal/book-demo">book a demo</a> instead.',
    netErr: 'The message did not leave your browser — check your connection and send again, or <a href="/public-portal/book-demo">book a demo</a> instead.',
    stateSent: 'SENT'
  };

  function digits(s) {
    /* Arabic-Indic and Eastern Arabic-Indic digits to ASCII, so a number typed
       on an Arabic keyboard passes the server's phone check. */
    return s.replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 0x0660); })
            .replace(/[۰-۹]/g, function (c) { return String(c.charCodeAt(0) - 0x06F0); });
  }

  function form() {
    var f = $('#channelForm');
    if (!f) return;
    var out = $('#receipt'), send = $('#fSend'), state = $('#sigState'), busy = false;

    function say(html, kind) {
      out.innerHTML = html;
      out.classList.add('on');
      out.classList.toggle('warn', kind === 'warn');
      out.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
    }
    function fail(msg, field) {
      say('▸ ' + esc(msg), 'warn');
      if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); }
    }

    f.addEventListener('input', function (e) {
      if (e.target && e.target.removeAttribute) e.target.removeAttribute('aria-invalid');
    });

    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      var name = $('#fName').value.trim();
      var mail = $('#fMail').value.trim();
      var phone = digits($('#fPhone').value.trim());
      var company = $('#fCompany').value.trim();
      var role = $('#fRole').value;
      var bays = $('#fBays').value;
      var msg = $('#fMsg').value.trim();

      if (!name) return fail(T.needName, $('#fName'));
      if (!mail && !phone) return fail(T.needReach, $('#fMail'));
      if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return fail(T.badMail, $('#fMail'));
      if (phone && !/^[+0-9][0-9\s()-]{5,23}$/.test(phone)) return fail(T.badPhone, $('#fPhone'));
      if (!$('#fConsent').checked) return fail(T.needConsent, $('#fConsent'));

      var body = {
        name: name.slice(0, 160),
        message: (T.role + ': ' + role + '\n' + T.bays + ': ' + bays + (msg ? '\n\n' + msg : '')).slice(0, 2000),
        source: T.source,
        consent: true
      };
      if (mail) body.email = mail;
      if (phone) body.phone = phone;
      if (company) body.company = company.slice(0, 200);

      busy = true;
      send.disabled = true;
      send.setAttribute('aria-busy', 'true');
      say('▸ ' + T.sending);

      fetch('/api/v1/public/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        credentials: 'omit',
        body: JSON.stringify(body)
      }).then(function (r) {
        if (r.status === 202 || r.ok) {
          say('▸ ' + T.okHead + '<br/><br/>' + T.okBody);
          if (state) state.textContent = T.stateSent;
          f.reset();
          return;
        }
        if (r.status === 429) { say('▸ ' + T.tooMany, 'warn'); return; }
        return r.json().catch(function () { return {}; }).then(function (j) {
          var m = (j && (j.message || (j.error && j.error.message))) || '';
          say('▸ ' + (r.status === 400 && m ? esc(m) : T.serverErr), 'warn');
        });
      }).catch(function () {
        say('▸ ' + T.netErr, 'warn');
      }).then(function () {
        busy = false;
        send.disabled = false;
        send.removeAttribute('aria-busy');
      });
    });
  }

  OS.start(function () { signal(); form(); });
})();
