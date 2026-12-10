// Render the animatic to video: headless Chromium draws each frame, JPEGs are piped into ffmpeg.
//   LANG_VIDEO=en node capture.mjs -> out/_silent-wb-en.mp4
//   TEST="2,30,60" LANG_VIDEO=ar node capture.mjs -> preview/*.jpg
import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn, execSync } from 'child_process';
import { fileURLToPath, pathToFileURL } from 'url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.resolve(DIR, '../../../../app/package.json'));
const { chromium } = require('playwright-core');
const FPS = Number(process.env.FPS || 30);
const LANG = process.env.LANG_VIDEO || 'en';
const STYLE = 'wb';
const SOCIAL = false;
const TEST = process.env.TEST ? process.env.TEST.split(',').map(Number) : null;

function findChrome() {
  for (const p of [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe']) if (p && fs.existsSync(p)) return p;
  const base = path.join(os.homedir(), 'AppData/Local/ms-playwright');
  for (const d of (fs.existsSync(base) ? fs.readdirSync(base) : []).filter(d => d.startsWith('chromium-'))) {
    const p = path.join(base, d, 'chrome-win64', 'chrome.exe');
    if (fs.existsSync(p)) return p;
  }
  throw new Error('chromium not found under ' + base);
}
const FF = process.env.FFMPEG || (() => { try { return execSync('python -c "import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())"').toString().trim(); } catch { return 'ffmpeg'; } })();

const browser = await chromium.launch({ executablePath: findChrome(), args: ['--force-color-profile=srgb', '--hide-scrollbars'] });
const page = await browser.newPage({ viewport: SOCIAL ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(path.join(DIR, 'out', 'index.html')).href + `?capture&lang=${LANG}`);
await page.waitForFunction('window.animReady === true', null, { timeout: 60000 });
const total = await page.evaluate('window.animTotal');
const grab = async () => {
  const b64 = await page.evaluate(() => document.getElementById('cv').toDataURL('image/jpeg', 0.92).split(',')[1]);
  return Buffer.from(b64, 'base64');
};

if (TEST) {
  const out = path.join(DIR, 'preview'); fs.mkdirSync(out, { recursive: true });
  for (const t of TEST) {
    await page.evaluate(x => window.renderAt(x), t);
    fs.writeFileSync(path.join(out, `${SOCIAL ? 'social-' : ''}${STYLE}-${LANG}-${String(t).replace('.', '_')}.jpg`), await grab());
    console.log('preview', t);
  }
} else {
  const outFile = path.join(DIR, 'out', `_silent-${SOCIAL ? 'social-' : ''}${STYLE}-${LANG}.mp4`);
  const ff = spawn(FF, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-vf', 'scale=in_range=pc:out_range=tv', '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outFile], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n = Math.ceil(total * FPS), t0 = Date.now();
  for (let f = 0; f < n; f++) {
    await page.evaluate(x => window.renderAt(x), f / FPS);
    if (!ff.stdin.write(await grab())) await new Promise(r => ff.stdin.once('drain', r));
    if (f % 300 === 0) console.log(`[${STYLE}-${LANG}] ${f}/${n} (${((f + 1) / ((Date.now() - t0) / 1000)).toFixed(1)} fps)`);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  console.log(`[${STYLE}-${LANG}] done ->`, outFile);
}
await browser.close();
