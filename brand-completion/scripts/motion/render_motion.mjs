// Render motion sources frame by frame and encode with ffmpeg.
//   node scripts/motion/render_motion.mjs jobs.json
// job: { kind: "lottie", json, width, height, bg, scale, hold, out_mp4, out_gif?, gif_width? }
//      { kind: "scene", html, config, out_mp4, fps? }
// Frames go to a temp dir; ffmpeg (imageio-ffmpeg binary, or $FFMPEG) encodes H.264 yuv420p.
import { createRequire } from "module";
import fs from "fs";
import os from "os";
import path from "path";
import { execFileSync } from "child_process";
const require = createRequire(process.env.PLAYWRIGHT_MODULES || "/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const HERE = path.dirname(new URL(import.meta.url).pathname);
const FF = process.env.FFMPEG || execFileSync("python3", ["-c", "import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())"]).toString().trim();
const LIB = fs.readFileSync(path.join(HERE, "../node_modules/lottie-web/build/player/lottie.min.js"), "utf8");
const jobs = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const browser = await chromium.launch();
for (const j of jobs) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "motion-"));
  const fps = j.fps || 30;
  const page = await browser.newPage({ viewport: { width: j.width, height: j.height } });
  let n;
  if (j.kind === "lottie") {
    const anim = JSON.parse(fs.readFileSync(j.json, "utf8"));
    const w = anim.w * j.scale, h = anim.h * j.scale;
    await page.setContent(`<html><body style="margin:0;background:${j.bg};width:${j.width}px;height:${j.height}px;display:flex;align-items:center;justify-content:center;overflow:hidden">
      <div id="a" style="width:${w}px;height:${h}px"></div><script>${LIB}</script></body></html>`);
    await page.evaluate((d) => { window.A = lottie.loadAnimation({ container: document.getElementById("a"), renderer: "svg", loop: false, autoplay: false, animationData: d }); }, anim);
    n = anim.op + Math.round((j.hold || 1) * fps);
    for (let i = 0; i < n; i++) {
      await page.evaluate((f) => A.goToAndStop(f, true), Math.min(i, anim.op - 1));
      await page.screenshot({ path: path.join(tmp, `f_${String(i).padStart(5, "0")}.png`) });
    }
  } else {
    const cfg = JSON.parse(fs.readFileSync(j.config, "utf8"));
    await page.addInitScript((c) => { window.CONFIG = c; }, cfg);
    await page.goto("file://" + j.html, { waitUntil: "load" });
    await page.waitForFunction(() => window.READY === true);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const dur = await page.evaluate(() => window.DURATION);
    n = Math.round(dur * fps);
    for (let i = 0; i < n; i++) {
      await page.evaluate((t) => window.seek(t), i / fps);
      await page.screenshot({ path: path.join(tmp, `f_${String(i).padStart(5, "0")}.png`) });
    }
  }
  await page.close();
  fs.mkdirSync(path.dirname(j.out_mp4), { recursive: true });
  execFileSync(FF, ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", path.join(tmp, "f_%05d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p",
    "-crf", "19", "-preset", "medium", "-movflags", "+faststart", j.out_mp4]);
  if (j.out_gif) {
    const vf = `fps=20,scale=${j.gif_width || 640}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`;
    execFileSync(FF, ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", path.join(tmp, "f_%05d.png"), "-vf", vf, "-loop", "0", j.out_gif]);
  }
  if (j.poster) fs.copyFileSync(path.join(tmp, `f_${String(Math.floor(n * (j.posterAt ?? 0.98))).padStart(5, "0")}.png`), j.poster);
  if (j.contact) {
    for (const k of j.contact.at) fs.copyFileSync(path.join(tmp, `f_${String(Math.min(n - 1, Math.floor(n * k))).padStart(5, "0")}.png`), j.contact.prefix + `_${String(Math.round(k * 100)).padStart(3, "0")}.png`);
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log("motion", path.basename(j.out_mp4), n, "frames");
}
await browser.close();
