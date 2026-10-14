// Render HTML deliverables: receipts → PDF at each printable width (page height fitted to the
// content), plus PNG previews; e-mail pieces → PNG previews at given viewport widths.
import { createRequire } from "module";
import fs from "fs";
import path from "path";
const require = createRequire(process.env.PLAYWRIGHT_MODULES || "/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const J = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const browser = await chromium.launch();
fs.mkdirSync(J.pdf_dir, { recursive: true }); fs.mkdirSync(J.png_dir, { recursive: true });
for (const r of J.receipts) {
  for (const w of r.widths) {
    const ctx = await browser.newContext({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    await p.emulateMedia({ media: "print" });
    await p.goto("file://" + r.html, { waitUntil: "load" });
    await p.evaluate(async (w) => { document.documentElement.style.setProperty("--print-width", w + "mm"); await document.fonts.ready; }, w);
    const h = await p.evaluate(() => Math.ceil(document.querySelector(".receipt").getBoundingClientRect().height) + 4);
    await p.pdf({ path: path.join(J.pdf_dir, `${r.name}_${w}mm.pdf`), width: "80mm", height: `${h}px`, printBackground: true, pageRanges: "1" });
    if (w === 72 || w === 48) {
      await p.emulateMedia({ media: "screen" });
      await p.locator(".receipt").screenshot({ path: path.join(J.png_dir, `${r.name}_${w}mm.png`) });
    }
    await ctx.close();
  }
}
for (const s of J.shots) {
  const ctx = await browser.newContext({ viewport: { width: s.width, height: 800 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  await p.goto("file://" + s.html, { waitUntil: "load" });
  await p.evaluate(() => document.fonts.ready);
  fs.mkdirSync(path.dirname(s.png), { recursive: true });
  await p.screenshot({ path: s.png, fullPage: !!s.full });
  await ctx.close();
}
await browser.close();
console.log("html rendered", J.receipts.length, J.shots.length);
