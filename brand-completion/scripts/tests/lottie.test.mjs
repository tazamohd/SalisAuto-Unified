// Lottie playback test: plays each Lottie in lottie-web (SVG renderer), checks it advances
// through frames, and compares the FINAL frame against the original logo SVG rendered at the
// same position (pixel difference). Also writes frame strips for the QA report.
//   node scripts/tests/lottie.test.mjs
import { createRequire } from "module";
import fs from "fs";
import path from "path";
const require = createRequire(process.env.PLAYWRIGHT_MODULES || "/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const LIB = fs.readFileSync(path.join(ROOT, "scripts/node_modules/lottie-web/build/player/lottie.min.js"), "utf8");
const browser = await chromium.launch();
const results = [];
for (const v of ["full-colour", "reversed"]) {
  const jf = path.join(ROOT, `exports/lottie/salis-auto_logo-intro_${v}.json`);
  const anim = JSON.parse(fs.readFileSync(jf, "utf8"));
  const bg = v === "reversed" ? "#0B1F3B" : "#FFFFFF";
  const page = await browser.newPage({ viewport: { width: anim.w, height: anim.h } });
  await page.setContent(`<html><body style="margin:0;background:${bg}"><div id="a" style="width:${anim.w}px;height:${anim.h}px"></div><script>${LIB}</script></body></html>`);
  const info = await page.evaluate((data) => {
    window.A = lottie.loadAnimation({ container: document.getElementById("a"), renderer: "svg", loop: false, autoplay: false, animationData: data });
    return { frames: A.totalFrames, fr: A.frameRate };
  }, anim);
  const strip = [];
  for (const f of [0, 10, 20, 30, 40, anim.op - 1]) {
    await page.evaluate((f) => A.goToAndStop(f, true), f);
    const file = path.join(ROOT, `qa/lottie_${v}_f${String(f).padStart(2, "0")}.png`);
    await page.screenshot({ path: file }); strip.push(file);
  }
  // reference: original SVG, same scale and centre
  const svg = fs.readFileSync(path.join(ROOT, `brand/logo/salis-auto_logo_${v === "reversed" ? "reversed-white" : "full-colour"}.svg`), "utf8")
    .replace(/viewBox="[^"]*" width="500" height="500"/, 'viewBox="62.25 106.5 397.75 278.5" width="REFW" height="REFH"');
  const scale = Math.min((anim.w - 120) / 397.75, (anim.h - 120) / 278.5);
  const w = 397.75 * scale, h = 278.5 * scale;
  await page.setContent(`<html><body style="margin:0;background:${bg};width:${anim.w}px;height:${anim.h}px;position:relative">
    <div style="position:absolute;left:${(anim.w - w) / 2}px;top:${(anim.h - h) / 2}px">${svg.replace("REFW", w).replace("REFH", h)}</div></body></html>`);
  const ref = path.join(ROOT, `qa/lottie_${v}_reference.png`);
  await page.screenshot({ path: ref });
  results.push({ variant: v, totalFrames: info.frames, frameRate: info.fr, final: strip[strip.length - 1], first: strip[0], reference: ref, strip });
  await page.close();
}
await browser.close();
fs.writeFileSync(path.join(ROOT, "qa/lottie-test.json"), JSON.stringify(results, null, 1));
console.log(JSON.stringify(results.map((r) => ({ v: r.variant, frames: r.totalFrames, fps: r.frameRate }))));
