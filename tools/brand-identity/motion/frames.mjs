// Step CSS animations frame by frame and write PNG frames: frames/<scene>/f_00001.png
import { createRequire } from "module";
import fs from "fs"; import path from "path";
const require = createRequire(process.env.PLAYWRIGHT_MODULES || import.meta.url);
const { chromium } = require("playwright");
const HERE = path.dirname(new URL(import.meta.url).pathname);
const FPS = +(process.env.FPS || 30);
const only = process.argv[2] ? new RegExp(process.argv[2]) : null;
const scenes = JSON.parse(fs.readFileSync(path.join(HERE, "scenes.json"), "utf8")).filter(s => !only || only.test(s.name));
const browser = await chromium.launch();
async function run(s) {
  const dir = path.join(HERE, "frames", s.name); fs.mkdirSync(dir, { recursive: true });
  const page = await browser.newPage({ viewport: { width: s.w, height: s.h } });
  await page.goto("file://" + path.join(HERE, "html", s.name + ".html"));
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => document.getAnimations().forEach(a => a.pause()));
  const n = Math.round(s.dur * FPS);
  for (let i = 0; i < n; i++) {
    const t = (i / FPS) * 1000;
    await page.evaluate((t) => document.getAnimations().forEach(a => { a.currentTime = t; }), t);
    await page.screenshot({ path: path.join(dir, `f_${String(i + 1).padStart(5, "0")}.png`), omitBackground: !!s.transparent });
  }
  await page.close(); console.log("frames", s.name, n);
}
let i = 0;
await Promise.all(Array.from({ length: 4 }, async () => { while (i < scenes.length) await run(scenes[i++]); }));
await browser.close();
