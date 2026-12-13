// Assemble out/index.html: page + renderer + the screens cut's script and voice timing (read-only) + board notes + logos.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(DIR, '../workshop-training-generator');
const ASSETS = path.resolve(DIR, '../../../../app/public/assets');
const OUT = path.join(DIR, 'out');
fs.mkdirSync(OUT, { recursive: true });

const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const svg = f => 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(ASSETS, f)).toString('base64');
const logos = { enLight: svg('logo-full-colour.svg'), arLight: svg('logo-arabic-full-colour.svg') };
const films = [
  ['salis-workshop-wb-en.mp4', 'Whiteboard · English voiceover'],
  ['salis-workshop-wb-ar.mp4', 'Whiteboard · Arabic voiceover'],
].filter(([f]) => fs.existsSync(path.join(OUT, f)) && !process.env.NO_FILMS).map(([src, title]) => ({ src, title }));

const js = s => JSON.stringify(s).replace(/</g, '\\u003c');
const html = fs.readFileSync(path.join(DIR, 'page.html'), 'utf8')
  .replace('__RENDER__', () => fs.readFileSync(path.join(DIR, 'render.js'), 'utf8'))
  .replace('__DATA__', () => js(read(path.join(SRC, 'scenes.json'))))
  .replace('__NOTES__', () => js(read(path.join(DIR, 'notes.json'))))
  .replace('__TIMING__', () => js(read(path.join(SRC, 'timing.json'))))
  .replace('__LOGOS__', () => js(logos))
  .replace('__FILMS__', () => js(films));
fs.writeFileSync(path.join(OUT, 'index.html'), html);
console.log('built', path.join(OUT, 'index.html'), (html.length / 1024).toFixed(0) + ' KB', 'films:', films.length);
