// Render one short's frames: node render_short.mjs <short.html> <timeline.json> <out_dir> <fps>
// Loads the compositor, injects the timeline, and screenshots window.seek(t) for every frame.
import { createRequire } from "module";
import fs from "fs";
import { pathToFileURL } from "url";
const require = createRequire(process.env.PLAYWRIGHT_MODULES || "/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");

const [html, tlPath, out, fpsArg] = process.argv.slice(2);
const fps = Number(fpsArg || 30);
const tl = JSON.parse(fs.readFileSync(tlPath, "utf8"));
const browser = await chromium.launch({ args: ["--allow-file-access-from-files"] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
await page.addInitScript((s) => { window.SHORT = s; }, tl);
await page.goto(pathToFileURL(html).href);
await page.evaluate(() => window.ready);
const n = Math.round(tl.total * fps);
for (let i = 0; i < n; i++) {
  await page.evaluate((t) => window.seek(t), i / fps);
  await page.screenshot({ path: `${out}/f${String(i).padStart(5, "0")}.jpg`, type: "jpeg", quality: 92 });
  if (i % 150 === 0) process.stdout.write(`  frame ${i}/${n}\n`);
}
await browser.close();
