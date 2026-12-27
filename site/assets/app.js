/* Salisco: menu, scroll effects and the contact form */
const html = document.documentElement;
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Language: the visitor's own choice wins, then the browser's language. */
const LANG_KEY = "salisco-lang";
let savedLang = null;
try { savedLang = localStorage.getItem(LANG_KEY); } catch (e) {}
if (location.pathname === "/" && (savedLang || (navigator.language || "").slice(0, 2)) === "ar") location.replace("/ar/");
document.querySelectorAll("a[hreflang]").forEach((a) => a.addEventListener("click", () => {
  try { localStorage.setItem(LANG_KEY, a.getAttribute("hreflang")); } catch (e) {}
}));

/* ---------- Mobile nav toggle (inner pages) ---------- */
(function mobileNav() {
  const btn = document.getElementById("navToggle");
  const links = document.getElementById("navLinks");
  if (!btn || !links) return;
  btn.addEventListener("click", () => {
    const open = links.classList.toggle("open");
    btn.setAttribute("aria-expanded", String(open));
  });
  links.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => {
    links.classList.remove("open");
    btn.setAttribute("aria-expanded", "false");
  }));
})();

/* ---------- Scroll progress + nav state ---------- */
const nav = document.getElementById("nav");
const prog = document.getElementById("scrollProgress");
function onScroll() {
  const st = window.scrollY;
  const h = document.documentElement.scrollHeight - window.innerHeight;
  if (prog) prog.style.width = (h > 0 ? (st / h) * 100 : 0) + "%";
  if (nav) nav.classList.toggle("scrolled", st > 12);
}
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

/* ---------- Reveal on scroll ---------- */
const reveals = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window && !reduce) {
  const io = new IntersectionObserver((entries, obs) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.style.setProperty("--d", e.target.getAttribute("data-d") || 0);
        e.target.classList.add("in");
        obs.unobserve(e.target);
      }
    });
  }, { threshold: 0.16, rootMargin: "0px 0px -8% 0px" });
  reveals.forEach((r) => io.observe(r));
} else {
  reveals.forEach((r) => r.classList.add("in"));
}

/* ---------- Count-up (stats) ---------- */
function countUp(el) {
  if (el.hasAttribute("data-plain") || reduce) return;
  const target = parseInt(el.getAttribute("data-count"), 10);
  if (isNaN(target)) return;
  const dur = 1100, start = performance.now();
  function tick(now) {
    const p = Math.min((now - start) / dur, 1);
    el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
const counters = document.querySelectorAll("[data-count]");
if ("IntersectionObserver" in window && !reduce) {
  const io2 = new IntersectionObserver((entries, obs) => {
    entries.forEach((e) => { if (e.isIntersecting) { countUp(e.target); obs.unobserve(e.target); } });
  }, { threshold: 0.6 });
  counters.forEach((c) => io2.observe(c));
}

/* ---------- Cursor spotlight on cards ---------- */
if (!reduce && window.matchMedia("(hover: hover)").matches) {
  document.querySelectorAll(".spotlight").forEach((card) => {
    card.addEventListener("mousemove", (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", (e.clientX - r.left) + "px");
      card.style.setProperty("--my", (e.clientY - r.top) + "px");
    });
  });

  /* ---------- Magnetic buttons ---------- */
  document.querySelectorAll(".magnetic").forEach((btn) => {
    btn.addEventListener("mousemove", (e) => {
      const r = btn.getBoundingClientRect();
      const x = e.clientX - r.left - r.width / 2;
      const y = e.clientY - r.top - r.height / 2;
      btn.style.transform = `translate(${x * 0.25}px, ${y * 0.3}px)`;
    });
    btn.addEventListener("mouseleave", () => { btn.style.transform = ""; });
  });

  /* ---------- Shape parallax (logo mark stays static) ---------- */
  const shapes = document.querySelectorAll(".shape");
  window.addEventListener("mousemove", (e) => {
    const dx = (e.clientX / window.innerWidth - 0.5);
    const dy = (e.clientY / window.innerHeight - 0.5);
    shapes.forEach((s, i) => {
      const k = (i + 1) * 8;
      s.style.marginLeft = (dx * k) + "px";
      s.style.marginTop = (dy * k) + "px";
    });
  }, { passive: true });
}

/* ============================================================
   Cinematic intro
   ============================================================ */
(function intro() {
  const el = document.getElementById("intro");
  if (!el) return;
  if (reduce) { el.classList.add("intro--done"); return; }
  document.body.classList.add("intro-lock");
  const done = () => { el.classList.add("intro--done"); document.body.classList.remove("intro-lock"); };
  // CSS animation hides it at ~2.6s; remove from flow shortly after, with a safety timeout.
  el.addEventListener("animationend", (e) => { if (e.animationName === "introOut") done(); });
  setTimeout(done, 2900);
})();

/* ============================================================
   Custom glow cursor
   ============================================================ */
(function glowCursor() {
  const cur = document.getElementById("cursor");
  if (!cur || reduce || !window.matchMedia("(hover: hover)").matches) return;
  let x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y;
  addEventListener("mousemove", (e) => { tx = e.clientX; ty = e.clientY; cur.classList.add("ready"); }, { passive: true });
  addEventListener("mousedown", () => cur.classList.add("down"));
  addEventListener("mouseup", () => cur.classList.remove("down"));
  addEventListener("mouseleave", () => cur.classList.remove("ready"));
  const hoverSel = "a, button, .magnetic, .pillar, .lang-toggle";
  document.querySelectorAll(hoverSel).forEach((h) => {
    h.addEventListener("mouseenter", () => cur.classList.add("hover"));
    h.addEventListener("mouseleave", () => cur.classList.remove("hover"));
  });
  (function loop() {
    x += (tx - x) * 0.18; y += (ty - y) * 0.18;
    cur.style.transform = `translate(${x}px, ${y}px)`;
    requestAnimationFrame(loop);
  })();
})();

/* ============================================================
   Interactive canvas constellation (cursor-reactive)
   ============================================================ */
(function constellation() {
  const cv = document.getElementById("fx");
  if (!cv || reduce) return;
  const ctx = cv.getContext("2d");
  let w, h, dpr, pts = [], raf, running = true;
  const mouse = { x: -999, y: -999 };
  const TINT = [ "47,128,230", "239,122,42", "91,140,255" ];

  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = cv.clientWidth; h = cv.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const target = Math.min(90, Math.round((w * h) / 16000));
    pts = [];
    for (let i = 0; i < target; i++) {
      pts.push({
        x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.25,
        r: Math.random() * 1.6 + 0.6, t: TINT[i % TINT.length]
      });
    }
  }

  function frame() {
    if (!running) return;
    ctx.clearRect(0, 0, w, h);
    const LINK = 130, MOUSE = 190;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h) p.vy *= -1;
      // gentle pull toward cursor
      const mdx = mouse.x - p.x, mdy = mouse.y - p.y;
      const md = Math.hypot(mdx, mdy);
      if (md < MOUSE) {
        const f = (1 - md / MOUSE) * 0.04;
        p.vx += (mdx / (md || 1)) * f; p.vy += (mdy / (md || 1)) * f;
        p.vx = Math.max(-0.8, Math.min(0.8, p.vx));
        p.vy = Math.max(-0.8, Math.min(0.8, p.vy));
        ctx.strokeStyle = `rgba(${p.t},${(1 - md / MOUSE) * 0.5})`;
        ctx.lineWidth = 0.7;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
      }
      // links to neighbours
      for (let j = i + 1; j < pts.length; j++) {
        const q = pts[j], dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy);
        if (d < LINK) {
          ctx.strokeStyle = `rgba(${p.t},${(1 - d / LINK) * 0.22})`;
          ctx.lineWidth = 0.6;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
        }
      }
      ctx.fillStyle = `rgba(${p.t},.85)`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    raf = requestAnimationFrame(frame);
  }

  addEventListener("mousemove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
  addEventListener("mouseleave", () => { mouse.x = -999; mouse.y = -999; });
  addEventListener("resize", size);
  document.addEventListener("visibilitychange", () => {
    running = !document.hidden;
    if (running) { size(); frame(); } else { cancelAnimationFrame(raf); }
  });
  size(); frame();
})();

/* ============================================================
   Drifting voxel cube field (deep-space ambiance)
   ============================================================ */
(function cubeField() {
  const cv = document.getElementById("cubes");
  if (!cv || reduce) return;
  const ctx = cv.getContext("2d");
  let w, h, dpr, cubes = [], raf, running = true;
  const TINTS = [[200, 214, 235], [47, 128, 230], [239, 122, 42]];
  const rnd = (a, b) => a + Math.random() * (b - a);

  function make() {
    const depth = Math.random();
    return {
      x: Math.random() * w, y: Math.random() * h,
      s: 4 + depth * 15,
      vy: -(0.05 + depth * 0.16),
      vx: rnd(-0.05, 0.05),
      depth,
      wire: Math.random() < 0.55,
      tint: TINTS[(Math.random() * TINTS.length) | 0],
      a: 0.1 + depth * 0.45
    };
  }
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = cv.clientWidth; h = cv.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.min(60, Math.round((w * h) / 26000));
    cubes = []; for (let i = 0; i < n; i++) cubes.push(make());
  }
  function poly(p) { ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]); ctx.closePath(); ctx.fill(); }
  function cube(c) {
    const s = c.s, x = c.x, y = c.y;
    const top = [x, y - s], right = [x + s, y - s / 2], bot = [x, y], left = [x - s, y - s / 2];
    const ll = [x - s, y + s / 2], bl = [x, y + s], rl = [x + s, y + s / 2];
    const [r, g, b] = c.tint;
    if (c.wire) {
      ctx.strokeStyle = `rgba(${r},${g},${b},${c.a})`;
      ctx.lineWidth = Math.max(0.6, s * 0.055);
      ctx.beginPath();
      ctx.moveTo(...top); ctx.lineTo(...right); ctx.lineTo(...rl); ctx.lineTo(...bl); ctx.lineTo(...ll); ctx.lineTo(...left); ctx.closePath();
      ctx.moveTo(...left); ctx.lineTo(...bot); ctx.lineTo(...right); ctx.moveTo(...bot); ctx.lineTo(...bl);
      ctx.stroke();
    } else {
      ctx.fillStyle = `rgba(${r},${g},${b},${c.a})`; poly([top, right, bot, left]);
      ctx.fillStyle = `rgba(${(r * .5) | 0},${(g * .5) | 0},${(b * .5) | 0},${c.a})`; poly([left, bot, bl, ll]);
      ctx.fillStyle = `rgba(${(r * .76) | 0},${(g * .76) | 0},${(b * .76) | 0},${c.a})`; poly([right, bot, bl, rl]);
    }
  }
  function frame() {
    if (!running) return;
    ctx.clearRect(0, 0, w, h);
    for (const c of cubes) {
      c.x += c.vx; c.y += c.vy;
      if (c.y < -30) { c.y = h + 20; c.x = Math.random() * w; }
      if (c.x < -30) c.x = w + 20; if (c.x > w + 30) c.x = -20;
      cube(c);
    }
    raf = requestAnimationFrame(frame);
  }
  addEventListener("resize", size);
  document.addEventListener("visibilitychange", () => {
    running = !document.hidden;
    if (running) { size(); frame(); } else cancelAnimationFrame(raf);
  });
  size(); frame();
})();

/* ---------- Contact form: opens an email, says so ---------- */
(function contactForm() {
  const form = document.getElementById("contactForm");
  if (!form) return;
  const note = document.getElementById("formNote");
  const ar = html.lang === "ar";
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = form.name.value.trim(), email = form.email.value.trim(), msg = form.message.value.trim();
    if (!name || !email || !msg) {
      note.textContent = ar ? "يرجى تعبئة جميع الحقول." : "Please fill in all fields.";
      note.className = "form-note err"; return;
    }
    const subject = encodeURIComponent((ar ? "استفسار عبر موقع ساليسكو: " : "Salisco website enquiry: ") + name);
    const body = encodeURIComponent(msg + "\n\n" + name + "\n" + email);
    window.location.href = "mailto:info@saleisco.com?subject=" + subject + "&body=" + body;
    note.textContent = ar ? "جارٍ فتح تطبيق البريد…" : "Opening your email app…";
    note.className = "form-note ok";
  });
})();

/* ---------- Home: each card arrives slightly tilted and straightens as it takes its place ---------- */
(function stackingCards() {
  const list = document.getElementById("whoCards");
  if (!list) return;
  const cards = [...list.children], stacked = window.matchMedia("(min-width: 901px) and (min-height: 560px)");
  const tilt = [-1.4, 1.1, -0.8, 1.4];
  let queued = false;
  function place() {
    queued = false;
    const vh = window.innerHeight;
    cards.forEach((c, i) => {
      const inner = c.firstElementChild;
      if (!stacked.matches || reduce) { inner.style.transform = ""; return; }
      const r = c.getBoundingClientRect();
      const left = 1 - Math.max(0, Math.min(1, (vh - r.top) / (r.height * 0.75)));
      inner.style.transform = left ? "rotate(" + (tilt[i % 4] * left).toFixed(3) + "deg)" : "";
    });
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(place); } };
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue);
  place();
  /* Keyboard: bring a covered card back into view when its link gets focus. */
  list.addEventListener("focusin", (e) => {
    if (!stacked.matches || !e.target.matches(":focus-visible")) return;
    const i = cards.findIndex((c) => c.contains(e.target));
    const step = cards[0].offsetHeight + parseFloat(getComputedStyle(list).rowGap);
    window.scrollTo({ top: list.getBoundingClientRect().top + scrollY + i * step - parseFloat(getComputedStyle(cards[i]).top) - 1 });
  });
})();
