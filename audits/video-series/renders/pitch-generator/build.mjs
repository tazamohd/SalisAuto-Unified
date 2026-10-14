// Assemble out/index.html: page template + renderer + scene data + voice timing + inlined logos.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const assetRoots = [
  path.resolve(DIR, '../../../../app/public/assets'),
  path.resolve(DIR, '../../../../sites/salisauto/assets'),
  path.resolve(DIR, '../../../../tools/brand-identity/templates/assets/logo'),
];
const OUT = path.join(DIR, 'out');
fs.mkdirSync(OUT, { recursive: true });

const data = JSON.parse(fs.readFileSync(path.join(DIR, 'scenes.json'), 'utf8'));
let timing;
const tf = path.join(DIR, 'timing.json');
if (fs.existsSync(tf)) timing = JSON.parse(fs.readFileSync(tf, 'utf8'));
else {
  const starts = []; let acc = 0; for (const d of data.base) { starts.push(acc); acc += d; }
  const t = { durs: data.base, starts, lead: 0.45, leadFirst: 0.9, total: acc };
  timing = { en: t, ar: t };
}
function asset(name, fallback) {
  for (const root of assetRoots) {
    const file = path.join(root, name);
    if (fs.existsSync(file)) return file;
  }
  if (fallback) return asset(fallback);
  throw new Error(`Missing brand asset: ${name}`);
}
const svg = (name, fallback) => 'data:image/svg+xml;base64,' + fs.readFileSync(asset(name, fallback)).toString('base64');
const logos = {
  enDark: svg('logo-reversed-white.svg', 'logo_en_reversed.svg'), enLight: svg('logo-full-colour.svg', 'logo_en_full-colour.svg'),
  arDark: svg('logo-arabic-reversed-white.svg', 'logo_ar_reversed.svg'), arLight: svg('logo-arabic-full-colour.svg', 'logo_ar_full-colour.svg'),
};
const films = [
  ['salis-pitch-brand-en.mp4', 'Command deck · English', 'English voiceover · EN captions'],
  ['salis-pitch-brand-ar.mp4', 'Command deck · العربية', 'Arabic voiceover · RTL captions'],
  ['salis-pitch-whiteboard-en.mp4', 'Whiteboard · English', 'English voiceover · EN captions'],
  ['salis-pitch-whiteboard-ar.mp4', 'Whiteboard · العربية', 'Arabic voiceover · RTL captions'],
  ['salis-social-brand-en.mp4', '9:16 social cut · English', 'Vertical 1080×1920 · karaoke captions'],
  ['salis-social-brand-ar.mp4', '9:16 social cut · العربية', 'Vertical 1080×1920 · karaoke captions'],
  ['salis-social-whiteboard-en.mp4', '9:16 whiteboard · English', 'Vertical 1080×1920 · karaoke captions'],
  ['salis-social-whiteboard-ar.mp4', '9:16 whiteboard · العربية', 'Vertical 1080×1920 · karaoke captions'],
].filter(([f]) => fs.existsSync(path.join(OUT, f)) && !process.env.NO_FILMS)
 .map(([src, title, meta]) => ({ src, title, meta }));

const sf = path.join(DIR, 'timing-social.json');
const social = fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf, 'utf8')) : null;
const js = s => JSON.stringify(s).replace(/</g, '\\u003c');
const html = fs.readFileSync(path.join(DIR, 'page.html'), 'utf8')
  .replace('__RENDER__', () => fs.readFileSync(path.join(DIR, 'render.js'), 'utf8'))
  .replace('__DATA__', () => js(data))
  .replace('__TIMING__', () => js(timing))
  .replace('__LOGOS__', () => js(logos))
  .replace('__FILMS__', () => js(films))
  .replace('__SOCIAL__', () => js(social));
fs.writeFileSync(path.join(OUT, 'index.html'), html);
console.log('built', path.join(OUT, 'index.html'), (html.length / 1024).toFixed(0) + ' KB', 'films:', films.length);
