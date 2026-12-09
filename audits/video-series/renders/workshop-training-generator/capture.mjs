// Render the real-screen workshop training film: headless Chrome draws each frame of render.html,
// JPEGs are piped into ffmpeg.
//   LANG_VIDEO=en node capture.mjs               -> out/_silent-screens-en.mp4
//   TEST="2,30,60" LANG_VIDEO=ar node capture.mjs -> preview/ar-*.jpg
import { createRequire } from 'module';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { spawn, execSync } from 'child_process';
import { fileURLToPath } from 'url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(DIR, '../../../..');
const require = createRequire(path.join(ROOT, 'app/package.json'));
const { chromium } = require('playwright-core');
const EXE = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FPS = Number(process.env.FPS || 30);
const LANG = process.env.LANG_VIDEO || 'en';
const TEST = process.env.TEST ? process.env.TEST.split(',').map(Number) : null;
const FF = process.env.FFMPEG || execSync('python -c "import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())"').toString().trim();

// render.html fetches its data files, so it needs http, not file://
const TYPES = { '.html': 'text/html', '.json': 'application/json', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const p = path.normalize(path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
}).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const rel = path.relative(ROOT, DIR).split(path.sep).join('/');
const url = `http://127.0.0.1:${server.address().port}/${rel}/render.html?capture&lang=${LANG}`;

const browser = await chromium.launch({ executablePath: EXE, args: ['--force-color-profile=srgb', '--hide-scrollbars'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.on('pageerror', e => console.error('page error:', e.message));
await page.goto(url);
await page.waitForFunction('window.animReady === true', null, { timeout: 90000 });
const total = await page.evaluate('window.animTotal');
const grab = async () => Buffer.from(await page.evaluate(() => document.getElementById('cv').toDataURL('image/jpeg', 0.92).split(',')[1]), 'base64');

if (TEST) {
  const out = path.join(DIR, 'preview'); fs.mkdirSync(out, { recursive: true });
  for (const t of TEST) {
    await page.evaluate(x => window.renderAt(x), t);
    fs.writeFileSync(path.join(out, `${LANG}-${String(t).replace('.', '_')}.jpg`), await grab());
  }
  console.log('previews', TEST.join(','), 'total', total);
} else {
  fs.mkdirSync(path.join(DIR, 'out'), { recursive: true });
  const outFile = path.join(DIR, 'out', `_silent-screens-${LANG}.mp4`);
  const ff = spawn(FF, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-vf', 'scale=in_range=pc:out_range=tv', '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outFile], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n = Math.ceil(total * FPS), t0 = Date.now();
  for (let f = 0; f < n; f++) {
    await page.evaluate(x => window.renderAt(x), f / FPS);
    if (!ff.stdin.write(await grab())) await new Promise(r => ff.stdin.once('drain', r));
    if (f % 900 === 0) console.log(`[${LANG}] ${f}/${n} (${((f + 1) / ((Date.now() - t0) / 1000)).toFixed(1)} fps)`);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  console.log(`[${LANG}] done ->`, outFile);
}
await browser.close();
server.close();
