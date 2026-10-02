// Text-overflow check: renders each SVG master in Chromium and measures every live <text> in
// the Background/Artwork/Text layers (not Guides) against the safe area.
//   node scripts/tests/svg_bounds.mjs list.json out.json
// list.json: [{ svg, safe, unit }]   safe = margin from trim (mm or px)
import { createRequire } from "module";
import fs from "fs";
const require = createRequire(process.env.PLAYWRIGHT_MODULES || "/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const list = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const browser = await chromium.launch();
const page = await browser.newPage();
const out = [];
for (const item of list) {
  const svg = fs.readFileSync(item.svg, "utf8").replace(/<\?xml[^>]*>/, "");
  await page.setContent(`<html><body style="margin:0">${svg}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  const r = await page.evaluate((safe) => {
    const root = document.querySelector("body>svg");
    const [tw, th] = root.getAttribute("data-trim").split("x").map(Number);
    const b = Number(root.getAttribute("data-bleed") || 0);
    const box = { x0: b + safe, y0: b + safe, x1: b + tw - safe, y1: b + th - safe };
    const bad = [];
    let n = 0;
    for (const t of root.querySelectorAll("text")) {
      if (t.closest("#layer-guides") || t.closest("[transform*='rotate']")) continue;
      n++;
      const bb = t.getBBox();
      // account for nested transforms only via getCTM (no rotation here)
      const m = t.getCTM(), rm = root.getCTM();
      const sx = m.a / rm.a, tx = (m.e - rm.e) / rm.a, ty = (m.f - rm.f) / rm.a;
      const x0 = bb.x * sx + tx, y0 = bb.y * sx + ty, x1 = x0 + bb.width * sx, y1 = y0 + bb.height * sx;
      const tol = 0.4 + 0.004 * Math.max(tw, th);
      if (x0 < box.x0 - tol || y0 < box.y0 - tol || x1 > box.x1 + tol || y1 > box.y1 + tol)
        bad.push({ id: t.id, text: t.textContent.slice(0, 50), bbox: [x0, y0, x1, y1].map((v) => +v.toFixed(1)), safe: Object.values(box).map((v) => +v.toFixed(1)) });
    }
    return { n, bad };
  }, item.safe);
  out.push({ svg: item.svg, texts: r.n, outside_safe: r.bad });
}
await browser.close();
fs.writeFileSync(process.argv[3], JSON.stringify(out, null, 1));
const nb = out.filter((o) => o.outside_safe.length);
console.log(`svg_bounds: ${out.length} masters, ${out.reduce((a, o) => a + o.texts, 0)} text elements, ${nb.length} masters with text outside the safe area`);
