/** Static gates for the SALIS AUTO marketing site.
 *
 *      node check.mjs
 *
 *  Run it after `node build.mjs && node build-resources.mjs`. The build itself
 *  is checked by the workflow, which rebuilds and then asks git whether any
 *  committed page moved; this file checks the things a rebuild cannot see.
 *
 *  The CSP gate is the one that would otherwise fail silently. script-src
 *  carries a sha256 of the inline bootstrap script, so editing that script by
 *  a single character makes every browser refuse to run it, and the page still
 *  looks fine locally because the policy only exists in the deploy configs.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const problems = [];
const fail = (file, msg) => problems.push(`${relative(ROOT, file).replace(/\\/g, '/')} - ${msg}`);

/** Every generated page, in a stable order. */
function pages(dir = ROOT) {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...pages(p));
    else if (name.endsWith('.html')) out.push(p);
  }
  return out;
}

const HTML = pages();
if (HTML.length < 90) problems.push(`only ${HTML.length} pages found; the resources build did not run`);

/* ── 1. the inline bootstrap script is constant, and both configs hash it ──── */
const inlineOf = (src) =>
  [...src.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)]
    .filter((m) => !/ld\+json/.test(m[1]))
    .map((m) => m[2].replace(/\r\n/g, '\n'));

const scripts = new Map();
for (const file of HTML) for (const body of inlineOf(readFileSync(file, 'utf8'))) {
  if (!scripts.has(body)) scripts.set(body, file);
}
if (scripts.size !== 1) {
  problems.push(
    `${scripts.size} distinct inline scripts; one sha256 cannot cover them all. ` +
      `Page-specific values belong in data- attributes on <html>. First seen in: ` +
      [...scripts.values()].map((f) => relative(ROOT, f)).join(', ')
  );
} else {
  const hash = createHash('sha256').update([...scripts.keys()][0]).digest('base64');
  for (const config of ['netlify.toml', 'vercel.json']) {
    const text = readFileSync(join(ROOT, config), 'utf8');
    if (!text.includes(`sha256-${hash}`)) {
      fail(join(ROOT, config), `script-src is missing 'sha256-${hash}' for the inline bootstrap script`);
    }
  }
}

/* ── 2. document structure ─────────────────────────────────────────────────── */
for (const file of HTML) {
  const src = readFileSync(file, 'utf8');
  const h1 = (src.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) fail(file, `${h1} <h1> elements; every page needs exactly one`);
  if (!/<link rel="canonical"/.test(src)) fail(file, 'no canonical link');
  if (!/<meta name="description"/.test(src)) fail(file, 'no meta description');
  if (!/class="skip"/.test(src)) fail(file, 'no skip link');
  for (const img of src.match(/<img[^>]*>/g) || []) {
    if (!/\balt=/.test(img)) fail(file, `img without alt: ${img.slice(0, 70)}`);
    if (!/\bwidth=/.test(img) || !/\bheight=/.test(img)) fail(file, `img without width/height: ${img.slice(0, 70)}`);
  }
}

/* ── 3. every local reference resolves ─────────────────────────────────────── */
const exists = (p) => { try { statSync(p); return true; } catch { return false; } };
for (const file of HTML) {
  const src = readFileSync(file, 'utf8');
  const seen = new Set();
  for (const m of src.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    const raw = m[1];
    if (seen.has(raw)) continue;
    seen.add(raw);
    if (/^(https?:|mailto:|tel:|data:|#)/.test(raw)) continue;
    const target = raw.split(/[?#]/)[0];
    if (!target) continue;
    const full = target.startsWith('/') ? join(ROOT, target.slice(1)) : resolve(dirname(file), target);
    if (!exists(full) && !exists(join(full, 'index.html'))) fail(file, `dead local reference: ${raw}`);
  }
}

/* ── 4. report ─────────────────────────────────────────────────────────────── */
if (problems.length) {
  console.error(`check: ${problems.length} problem(s) across ${HTML.length} pages\n`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(`check: ${HTML.length} pages, structure, local references and the CSP hash are consistent`);
