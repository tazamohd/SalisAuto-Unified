// Quick look at every workshop screen in demo-data mode (app-fixtures on :5190).
import { createRequire } from 'module';
import fs from 'fs'; import os from 'os'; import path from 'path';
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
for (const r of ROUTES) {
  await p.goto('http://localhost:5190' + r, { waitUntil: 'networkidle' }).catch(() => {});
  await p.waitForTimeout(1200);
  const f = path.join(DIR, 'survey', `${LANG}-${r.replace(/[\/?=&]+/g, '_')}.jpg`);
  await p.screenshot({ path: f, type: 'jpeg', quality: 70, fullPage: !!process.env.FULL });
  console.log(r, '->', p.url());
}
await b.close();
