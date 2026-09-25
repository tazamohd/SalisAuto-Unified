// Render manifest.json -> PDF (vector, exact page size incl. bleed) + PNG.
// print (mm): PNG at entry.dpi. digital (px): PNG at 1x and @2x (entry.scale overrides).
import { createRequire } from "module";
import fs from "fs"; import path from "path";
const require = createRequire(process.env.PLAYWRIGHT_MODULES || import.meta.url);
const { chromium } = require("playwright");
const ROOT = path.dirname(new URL(import.meta.url).pathname);
const OUT = process.argv[2] || path.join(ROOT, "out");
const filter = process.argv[3] ? new RegExp(process.argv[3]) : null;
const man = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8")).filter(e => !filter || filter.test(e.html));
const MM = 96 / 25.4;
const browser = await chromium.launch();
let n = 0;
async function one(e) {
  const cssW = e.unit === "mm" ? e.w * MM : e.w, cssH = e.unit === "mm" ? e.h * MM : e.h;
  const dir = path.join(OUT, e.cat); fs.mkdirSync(dir, { recursive: true });
  const scales = e.unit === "mm" ? [e.dpi / 96] : (e.scale ? [e.scale] : [1, 2]);
  for (const s of scales) {
    // keep PNGs under Chromium's texture limit (~16k px)
    const eff = Math.min(s, 16000 / Math.max(cssW, cssH));
    const ctx = await browser.newContext({ viewport: { width: Math.round(cssW), height: Math.round(cssH) }, deviceScaleFactor: eff });
    const p = await ctx.newPage();
    await p.goto("file://" + path.join(ROOT, "html", e.html));
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(120);
    const suffix = e.unit === "mm" ? `_${Math.round(eff * 96)}dpi` : (s === 1 ? "" : `@${s}x`);
    await p.screenshot({ path: path.join(dir, `${e.name}${suffix}.png`), omitBackground: true });
    if (e.formats.includes("pdf") && s === scales[0])
      await p.pdf({ path: path.join(dir, `${e.name}.pdf`), width: `${e.w}${e.unit}`, height: `${e.h}${e.unit}`, printBackground: true, pageRanges: "1" });
    await ctx.close();
  }
  if (++n % 25 === 0) console.log(n, "/", man.length);
}
const conc = 4; let i = 0;
await Promise.all(Array.from({ length: conc }, async () => { while (i < man.length) await one(man[i++]); }));
await browser.close();
console.log("rendered", man.length);
