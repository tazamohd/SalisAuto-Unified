// Scroll-through screenshots of each screen (inner scroll container), for planning shots.
import { createRequire } from 'module';
import fs from 'fs'; import path from 'path';
import { fileURLToPath } from 'url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.resolve(DIR, '../../../../app/package.json'));
const { chromium } = require('playwright-core');
const exe = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ROUTES = (process.env.ROUTES || '').split(',').filter(Boolean);
const LANG = process.env.L || 'en', ROLE = process.env.ROLE || 'advisor';
const b = await chromium.launch({ executablePath: exe });
const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } });
await ctx.addInitScript(([r, l]) => { localStorage.setItem('salis-role', r); localStorage.setItem('salis-lang', l); localStorage.setItem('salis-theme', 'light'); }, [ROLE, LANG]);
const p = await ctx.newPage();
fs.mkdirSync(path.join(DIR, 'survey2'), { recursive: true });
for (const r of ROUTES) {
  await p.goto('http://localhost:5190' + r, { waitUntil: 'networkidle' }).catch(() => {});
  await p.waitForTimeout(1200);
  const h = await p.evaluate(() => {
    const els = [...document.querySelectorAll('*')].filter(e => { const s = getComputedStyle(e); return /(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 20; });
    els.sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth);
    const el = els[0] || document.scrollingElement; el.setAttribute('data-scroller', '1'); return el.scrollHeight;
  });
  const shots = [];
  for (let y = 0, i = 0; y < h && i < 6; y += 760, i++) {
    await p.evaluate(y => { document.querySelector('[data-scroller]').scrollTop = y; }, y);
    await p.waitForTimeout(300);
    const f = path.join(DIR, 'survey2', `${LANG}-${r.split('?')[0].replace(/\//g, '')}-${i}.jpg`);
    await p.screenshot({ path: f, type: 'jpeg', quality: 60 }); shots.push(f);
  }
  console.log(r, h, shots.length);
}
await b.close();
