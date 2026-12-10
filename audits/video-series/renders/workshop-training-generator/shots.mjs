// Capture the real SALIS screens for every training point, in English and Arabic.
// Needs the demo-data app running:  preview "app-fixtures"  (vite --mode fixtures on :5190).
//   node shots.mjs            -> shots/<lang>-sNN-pJ.jpg + shots/shots.json (highlight rects, 1920×1080 space)
//   LANGS=ar SCENES=5 node shots.mjs
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.resolve(DIR, '../../../../app/package.json'));
const { chromium } = require('playwright-core');
const EXE = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = process.env.APP || 'http://localhost:5190';
const VIEW = { width: 1600, height: 900 }, DPR = 1.2;           // 1920×1080 pixels
const LANGS = (process.env.LANGS || 'en,ar').split(',');
const ONLY = process.env.SCENES ? process.env.SCENES.split(',').map(Number) : null;
const data = JSON.parse(fs.readFileSync(path.join(DIR, 'scenes.json'), 'utf8'));
const OUT = path.join(DIR, 'shots');
fs.mkdirSync(OUT, { recursive: true });
const mapFile = path.join(OUT, 'shots.json');
const map = fs.existsSync(mapFile) ? JSON.parse(fs.readFileSync(mapFile, 'utf8')) : {};

// Demo-build disclaimers the live system never shows the garage team.
const HIDE = ['this build', 'هذه النسخة', 'No job card chosen', 'لم تُختر بطاقة عمل'];

const PAGE_JS = () => {
  const norm = s => (s || '').replace(/\s+/g, ' ').trim();
  const visible = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  window.__hide = phrases => {
    const has = e => phrases.some(ph => norm(e.textContent).includes(ph));
    const hits = [...document.querySelectorAll('p,span,div')].filter(has);
    for (const el of hits.filter(e => ![...e.children].some(has))) {
      const box = el.closest('[role=alert],[role=status]') || window.__card(el, 0, 240);
      if (!box) continue;
      box.style.display = 'none';
    }
  };
  window.__isCard = e => {
    const st = getComputedStyle(e);
    return parseFloat(st.borderTopLeftRadius) >= 6 && (parseFloat(st.borderTopWidth) > 0 || st.boxShadow !== 'none' || !/rgba\(0, 0, 0, 0\)|transparent/.test(st.backgroundColor));
  };
  window.__card = (el, minW, maxH) => {
    for (let b = el, i = 0; b && i < 12; b = b.parentElement, i++) {
      const r = b.getBoundingClientRect();
      if (maxH && r.height > maxH) return null;
      if (window.__isCard(b) && r.width >= (minW || 0)) return b;
    }
    return null;
  };
  window.__scroller = () => {
    const els = [...document.querySelectorAll('*')].filter(e => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 20);
    els.sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth);
    return els[0] || document.scrollingElement;
  };
  window.__find = (texts, o) => {
    for (const t of texts) {
      const want = norm(t);
      let c = [...document.querySelectorAll('body *')].filter(e => {
        if (!visible(e) || e.closest('[data-hidden-notice]')) return false;
        const tx = norm(e.textContent);
        const a = tx.toLowerCase(), b = want.toLowerCase();
        return o.starts ? a.startsWith(b) : a === b;
      });
      c = c.filter(e => ![...e.children].some(ch => c.includes(ch)));      // deepest match only
      if (o.main) c = c.filter(e => !e.closest('aside,nav'));
      if (o.btn) c = c.filter(e => e.closest('button,a')).map(e => e.closest('button,a'));
      const el = c[o.nth || 0] || c[0];
      if (!el) continue;
      let box = el;
      if (o.row) box = el.closest('tr') || el;
      for (let i = 0; i < (o.up || 0) && box.parentElement; i++) box = box.parentElement;
      if (o.card) box = window.__card(box, o.min || 0) || box;
      while (!o.card && o.min && box.getBoundingClientRect().width < o.min && box.parentElement) box = box.parentElement;
      box.setAttribute('data-hl', '1');
      return t;
    }
    return null;
  };
};

const browser = await chromium.launch({ executablePath: EXE, args: ['--force-color-profile=srgb', '--hide-scrollbars'] });
const missing = [];
for (const lang of LANGS) {
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: DPR, locale: lang === 'ar' ? 'ar-SA' : 'en-US' });
  await ctx.addInitScript(l => {
    localStorage.setItem('salis-role', 'advisor'); localStorage.setItem('salis-lang', l); localStorage.setItem('salis-theme', 'light');
  }, lang);
  await ctx.addInitScript(PAGE_JS);
  const page = await ctx.newPage();
  for (const [si, sc] of data.scenes.entries()) {
    if (sc.kind !== 'shot' || (ONLY && !ONLY.includes(si))) continue;
    await page.goto(BASE + sc.route, { waitUntil: 'networkidle' }).catch(() => {});
    await page.waitForTimeout(1500);
    await page.evaluate(h => window.__hide(h), HIDE);
    await page.addStyleTag({ content: '*{transition:none!important;animation:none!important} [data-acting-as]{display:none!important}' });
    let lastScroll = 0;
    for (const [pj, pt] of sc.points.entries()) {
      const key = `${lang}-s${String(si).padStart(2, '0')}-p${pj}`;
      await page.evaluate(() => document.querySelectorAll('[data-hl]').forEach(e => e.removeAttribute('data-hl')));
      const h = pt.hl || {};
      const texts = [...(lang === 'ar' ? [h.t[1], h.t[0]] : [h.t[0]]), ...(h.alt || [])].filter(Boolean);
      const hit = await page.evaluate(([texts, o]) => window.__find(texts, o), [texts, h]);
      let rect = null;
      if (!hit) missing.push(`${key}: ${texts.join(' | ')}`);
      else {
        if (h.scroll) {
          lastScroll = await page.evaluate(() => {
            const sc = window.__scroller(), el = document.querySelector('[data-hl]');
            const r = el.getBoundingClientRect(), vh = window.innerHeight;
            const target = sc.scrollTop + r.top - Math.max(90, (vh - r.height) / 2);
            sc.scrollTop = Math.max(0, Math.min(target, sc.scrollHeight - sc.clientHeight));
            return sc.scrollTop;
          });
        } else {
          await page.evaluate(y => { window.__scroller().scrollTop = y; }, lastScroll);
        }
        await page.waitForTimeout(350);
        rect = await page.evaluate(dpr => {
          const r = document.querySelector('[data-hl]').getBoundingClientRect();
          return [r.left, r.top, r.width, r.height].map(v => Math.round(v * dpr));
        }, DPR);
      }
      await page.mouse.move(0, 0);
      await page.screenshot({ path: path.join(OUT, key + '.jpg'), type: 'jpeg', quality: 90 });
      map[key] = { rect, hit, route: sc.route };
      console.log(key, hit ? `"${hit}"` : 'MISSING', rect || '');
    }
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(mapFile, JSON.stringify(map, null, 1));
if (missing.length) console.log('\nMISSING highlights:\n ' + missing.join('\n '));
