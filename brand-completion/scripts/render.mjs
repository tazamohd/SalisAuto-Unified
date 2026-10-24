// Render layered SVG masters to PDF/PNG with headless Chromium (vector PDF, live text).
//
//   node scripts/render.mjs jobs.json
//
// jobs.json: [{ svg, pdf?, proof?, png?, preview?, dpi?, maxPx?, previewPx?, fonts? }]
//   pdf     — print-candidate PDF: artwork + bleed, Guides layer hidden
//   proof   — proof PDF: Guides layer visible (trim, bleed, safe, die-lines)
//   png     — raster export without guides at `dpi` (default 300; capped by maxPx)
//   preview — small PNG with guides for the preview index
//   fonts   — [{ family, file, weight? }] inlined as @font-face, so a render does
//             not depend on the families being installed on the machine
// Fonts: install the families in brand/fonts (or set FONTCONFIG to include them).
import { createRequire } from "module";
import fs from "fs";
import path from "path";
const require = createRequire(process.env.PLAYWRIGHT_MODULES || "/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");

const jobs = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const MM = 96 / 25.4;

function fontCss(fonts) {
  if (!fonts || !fonts.length) return "";
  return fonts.map((f) => {
    const b64 = fs.readFileSync(f.file).toString("base64");
    const weight = f.weight || 400;
    return `@font-face{font-family:'${f.family}';src:url(data:font/ttf;base64,${b64}) format('truetype');`
      + `font-weight:${weight};font-style:normal;font-display:block;}`;
  }).join("\n");
}

function wrapper(svg, showGuides, fonts) {
  const m = svg.match(/<svg[^>]*\swidth="([\d.]+)(mm)?"[^>]*\sheight="([\d.]+)(mm)?"/);
  const w = parseFloat(m[1]), h = parseFloat(m[3]), mm = !!m[2];
  const u = mm ? "mm" : "px";
  const body = svg.replace(/<\?xml[^>]*>/, "");
  return {
    w, h, mm,
    html: `<!doctype html><html><head><meta charset="utf-8"><style>
${fontCss(fonts)}
@page{size:${w}${u} ${h}${u};margin:0}html,body{margin:0;padding:0;background:transparent}
body>svg{display:block;width:${w}${u};height:${h}${u}}${showGuides ? "" : "#layer-guides{display:none}"}
</style></head><body>${body}</body></html>`,
  };
}

async function run(job) {
  const svg = fs.readFileSync(job.svg, "utf8");
  const page = await browser.newPage();
  for (const [key, guides] of [["pdf", false], ["proof", true]]) {
    if (!job[key]) continue;
    const { html, w, h, mm } = wrapper(svg, guides, job.fonts);
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    fs.mkdirSync(path.dirname(job[key]), { recursive: true });
    await page.pdf({ path: job[key], width: `${w}${mm ? "mm" : "px"}`, height: `${h}${mm ? "mm" : "px"}`,
      printBackground: true, pageRanges: "1" });
  }
  for (const [key, guides] of [["png", false], ["preview", true]]) {
    if (!job[key]) continue;
    const { html, w, h, mm } = wrapper(svg, guides, job.fonts);
    const cssW = mm ? w * MM : w, cssH = mm ? h * MM : h;
    let scale;
    if (key === "png") {
      scale = mm ? (job.dpi || 300) / 96 : (job.scale || 1);
      const maxPx = job.maxPx || 8000;
      scale = Math.min(scale, maxPx / Math.max(cssW, cssH));
    } else {
      scale = (job.previewPx || 1400) / Math.max(cssW, cssH);
    }
    const ctx = await browser.newContext({ viewport: { width: Math.ceil(cssW), height: Math.ceil(cssH) }, deviceScaleFactor: scale });
    const p = await ctx.newPage();
    await p.setContent(html, { waitUntil: "load" });
    await p.evaluate(() => document.fonts.ready);
    fs.mkdirSync(path.dirname(job[key]), { recursive: true });
    await p.locator("body>svg").screenshot({ path: job[key], omitBackground: !!job.transparent });
    await ctx.close();
  }
  await page.close();
}

let i = 0, done = 0;
const N = Math.min(6, jobs.length);
await Promise.all(Array.from({ length: N }, async () => {
  while (i < jobs.length) {
    const job = jobs[i++];
    try { await run(job); done++; }
    catch (e) { console.error("FAIL", job.svg, e.message); process.exitCode = 1; }
  }
}));
await browser.close();
console.log(`rendered ${done}/${jobs.length}`);
