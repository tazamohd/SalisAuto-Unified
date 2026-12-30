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

/* ── 4. the published claims match the register ───────────────────────────── */
/**
 * VERIFIED_CLAIMS.md governs what this site is allowed to say, and the one
 * fact that has drifted more than once is the permission-module count: it was
 * 28, then 34, then 37, and the registry has moved again since. The site
 * carried that number in prose, in English and in Arabic, which is exactly
 * why it drifted — nothing ever compared it with the registry.
 *
 * So the count is read from project-control/PERMISSION_REGISTRY.json and the
 * rendered pages are checked against it. The HTML is checked rather than the
 * .mjs sources because the HTML is the deployed artifact.
 */

/** English number words, enough for every count this site has ever published. */
const EN_UNITS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
const EN_TENS = {
  ten: 10, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40,
  fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
/** Words that may sit between a number and its noun without ending the phrase. */
const EN_SKIP = new Set([
  'and', 'over', 'across', 'with', 'each', 'every', 'all', 'is', 'are', 'was',
  'were', 'the', 'a', 'an', 'permission', 'permissions', 'role', 'roles',
  'access', 'wide', 'up', 'out', 'rbac',
]);

/** Arabic number words. Both genders are listed: the site uses the feminine
 *  form with a feminine noun ("سبع وثلاثين وحدة") and the masculine in a
 *  nominative phrase ("سبعة وثلاثون وحدة"). Eight has three forms, because
 *  the accusative one is what a feminine noun takes ("ثماني وثلاثين وحدة") —
 *  without it the parser read that phrase as thirty. */
const AR_UNITS = {
  'إحدى': 1, 'اثنان': 2, 'اثنين': 2, 'اثنتان': 2, 'اثنتين': 2, 'ثلاثة': 3, 'ثلاث': 3,
  'أربعة': 4, 'اربع': 4, 'أربع': 4, 'خمسة': 5, 'خمس': 5, 'ستة': 6, 'ست': 6,
  'سبعة': 7, 'سبع': 7, 'ثمانية': 8, 'ثمان': 8, 'ثماني': 8, 'تسعة': 9, 'تسع': 9,
};
const AR_TENS = {
  'عشر': 10, 'عشرة': 10, 'عشرون': 20, 'عشرين': 20, 'ثلاثون': 30, 'ثلاثين': 30,
  'أربعون': 40, 'أربعين': 40, 'خمسون': 50, 'خمسين': 50, 'ستون': 60, 'ستين': 60,
  'سبعون': 70, 'سبعين': 70, 'ثمانون': 80, 'ثمانين': 80, 'تسعون': 90, 'تسعين': 90,
};

/** Strip the particles a number word may carry: the conjunction و and the
 *  definite article ال. "والثلاثين" is thirty, "السبع" is seven. */
function bareArabic(word) {
  let w = word;
  if (w.startsWith('و') && w.length > 1) w = w.slice(1);
  if (w.startsWith('ال') && w.length > 2) w = w.slice(2);
  return w;
}

/** The number the English words immediately before `index` spell, or null.
 *  `digit` says whether it was written as digits rather than as words. */
function englishNumberBefore(src, index) {
  const tokens = src.slice(Math.max(0, index - 70), index).match(/[A-Za-z0-9][A-Za-z0-9-]*/g) || [];
  let units = null;
  let tens = null;
  for (let i = tokens.length - 1; i >= 0; i--) {
    const token = tokens[i];
    if (/^\d+$/.test(token)) {
      if (units === null && tens === null) return { value: parseInt(token, 10), digit: true };
      break;
    }
    const parts = token.toLowerCase().split('-');
    let matched = false;
    for (let p = parts.length - 1; p >= 0; p--) {
      const word = parts[p];
      if (EN_UNITS[word] !== undefined) { units = EN_UNITS[word]; matched = true; }
      else if (EN_TENS[word] !== undefined) { tens = EN_TENS[word]; matched = true; }
      else break;
    }
    if (!matched) {
      if (EN_SKIP.has(token.toLowerCase())) continue;
      break;
    }
    if (units !== null && tens !== null) return { value: tens + units, digit: false };
  }
  if (units === null && tens === null) return null;
  return { value: tens === null ? units : tens + units, digit: false };
}

/** The number the Arabic words immediately before `index` spell, or null. */
function arabicNumberBefore(src, index) {
  const tokens = src.slice(Math.max(0, index - 80), index).match(/[؀-ۿ]+/g) || [];
  let units = null;
  let tens = null;
  for (let i = tokens.length - 1; i >= 0; i--) {
    const raw = tokens[i];
    // The counted noun carries the article: "الوحدات السبع والثلاثين" splits
    // into the article and the noun, and the article is not the end of the
    // number phrase.
    if (raw === 'ال') continue;
    const word = bareArabic(raw);
    if (AR_UNITS[word] !== undefined) { units = AR_UNITS[word]; continue; }
    if (AR_TENS[word] !== undefined) { tens = AR_TENS[word]; continue; }
    break;
  }
  if (units === null && tens === null) return null;
  return { value: tens === null ? units : tens + units };
}

/** The number the Arabic words immediately after `index` spell, or null.
 *
 *  Arabic puts the number after the noun in the construct form the site uses
 *  on the pricing page — "عبر الوحدات السبع والثلاثين" — and before it in the
 *  ordinary form — "سبع وثلاثين وحدة". Both have to be read. */
function arabicNumberAfter(src, index) {
  const tokens = src.slice(index, index + 50).match(/[؀-ۿ]+/g) || [];
  const found = [];
  for (const raw of tokens) {
    if (raw === 'ال') continue;
    const word = bareArabic(raw);
    if (AR_UNITS[word] !== undefined) { found.push(AR_UNITS[word]); continue; }
    if (AR_TENS[word] !== undefined) { found.push(AR_TENS[word]); continue; }
    break;
  }
  if (found.length === 0) return null;
  if (found.length === 1) return { value: found[0] };
  return { value: found[1] + found[0] };
}

/** Arabic-Indic digits, ٠١٢٣٤٥٦٧٨٩ → 0123456789. */
function fromArabicDigits(text) {
  return parseInt(text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)), 10);
}

/** The text a reader sees: markup and scripts out, words in. The count is
 *  published text, so the check reads text. Meta descriptions and image alts
 *  are attributes rather than markup, and they are published copy too — a
 *  page's description is what a search result shows — so they are read as
 *  well. */
function visibleText(html) {
  const attributes = [];
  for (const m of html.matchAll(/\b(?:content|alt)="([^"]*)"/gi)) attributes.push(m[1]);
  return [
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
    ...attributes,
  ].join(' ');
}

/** Words that mark a module count as a count of the permission matrix rather
 *  than a count of course modules — a training page says "8 hours (5 modules)". */
const PERMISSION_CONTEXT_EN = /\b(permission|permissions|role|roles|rbac|matrix|access)\b/i;
const PERMISSION_CONTEXT_AR = /(صلاحيات|صلاحيّة|دور|أدوار)/;

/** A count this size is a claim about the size of the matrix. The matrix has
 *  never been smaller than a dozen modules, so a count of twenty or more is
 *  a total; anything smaller is a subset — "two modules a manager cannot
 *  reach", or the "(5 modules)" of a training course's duration. */
const isTotal = (n) => n >= 20;

const registryPath = resolve(ROOT, '../../project-control/PERMISSION_REGISTRY.json');
let MODULES = null;
let MATRIX = null;
let MODULE_NAMES = [];
try {
  const registry = JSON.parse(readFileSync(registryPath, 'utf8'));
  MODULES = registry.totals.modules;
  MATRIX = registry.matrix;
  MODULE_NAMES = registry.modules;
} catch (err) {
  problems.push(`cannot read ${relative(ROOT, registryPath).replace(/\\/g, '/')} - ${err.message}`);
}

/** How many modules a role can reach, from the registry's matrix. */
function reachOf(role) {
  if (!MATRIX) return null;
  return MODULE_NAMES.filter((m) => (MATRIX[m]?.[role] || '') !== '').length;
}

/** The role a phrase is about, taken from the nearest role name before it. */
const ROLE_NAMES = [
  { key: 'superadmin', re: /super\s*admin/gi },
  { key: 'owner', re: /\bowner\b/gi },
  { key: 'manager', re: /\bmanager\b/gi },
];
function roleBefore(text, index) {
  const window = text.slice(Math.max(0, index - 260), index);
  let best = null;
  for (const role of ROLE_NAMES) {
    const hits = [...window.matchAll(role.re)];
    if (!hits.length) continue;
    const last = hits[hits.length - 1];
    if (!best || last.index > best.at) best = { key: role.key, at: last.index };
  }
  return best ? best.key : null;
}

if (MODULES !== null) {
  for (const file of HTML) {
    const text = visibleText(readFileSync(file, 'utf8'));
    for (const m of text.matchAll(/\bmodules?\b/gi)) {
      const n = englishNumberBefore(text, m.index);
      if (!n) continue;
      if (!isTotal(n.value)) continue;
      if (!PERMISSION_CONTEXT_EN.test(text.slice(Math.max(0, m.index - 140), m.index + 40))) continue;
      if (n.value !== MODULES) {
        fail(file, `publishes ${n.value} permission modules; the registry says ${MODULES}`);
      }
    }
    for (const m of text.matchAll(/وحدة|وحدات/g)) {
      const n = arabicNumberBefore(text, m.index) || arabicNumberAfter(text, m.index + m[0].length);
      if (!n || !isTotal(n.value)) continue;
      if (!PERMISSION_CONTEXT_AR.test(text.slice(Math.max(0, m.index - 140), m.index + 40))) continue;
      if (n.value !== MODULES) {
        fail(file, `publishes ${n.value} permission modules in Arabic; the registry says ${MODULES}`);
      }
    }
    for (const m of text.matchAll(/([٠-٩]+)\s*(?:وحدة|وحدات)/g)) {
      const n = fromArabicDigits(m[1]);
      if (!isTotal(n)) continue;
      if (!PERMISSION_CONTEXT_AR.test(text.slice(Math.max(0, m.index - 140), m.index + 40))) continue;
      if (n !== MODULES) {
        fail(file, `publishes ${n} permission modules in Arabic numerals; the registry says ${MODULES}`);
      }
    }
    // "the owner role has access to 37 of the 38 RBAC modules" is two claims:
    // the total, and how much of it one role can reach. The registry's matrix
    // answers the second one, so both are checked here.
    for (const m of text.matchAll(/(\d+)\s+of the\s+(\d+)\s+(?:RBAC\s+)?modules/gi)) {
      const total = parseInt(m[2], 10);
      const reached = parseInt(m[1], 10);
      if (total !== MODULES) {
        fail(file, `publishes ${reached} of ${total} permission modules; the registry has ${MODULES}`);
      }
      const role = roleBefore(text, m.index);
      if (!role) continue;
      const reach = reachOf(role);
      if (reach !== null && reached !== reach) {
        fail(file, `says the ${role} role reaches ${reached} modules; the registry's matrix gives ${reach}`);
      }
    }
  }
}

/* The language ban list and the ZATCA phrasing rules, from VERIFIED_CLAIMS.md.
 * These are the two claim classes that do not depend on a number. */
const BANNED = [
  'leading', 'world-class', 'revolutionary', 'seamless', 'cutting-edge',
  'best-in-class', 'state-of-the-art', 'next-generation', 'transform your business',
  'game-changing', 'trusted by hundreds', 'enterprise-grade', 'AI-powered',
  'all-in-one',
];
const BANNED_AR = ['متوافق مع الزكاة والضريبة', 'معتمد من الهيئة', 'معتمد من فاتورة'];
const ZATCA_BANNED = [
  /zatca\s+(certified|approved|compliant)/i,
  /certified\s+by\s+zatca/i,
  /guarantees\s+compliance/i,
];

for (const file of HTML) {
  const src = readFileSync(file, 'utf8');
  const text = src.replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ');
  const lower = text.toLowerCase();
  for (const word of BANNED) {
    if (new RegExp(`\\b${word.replace(/ /g, '\\s+')}\\b`, 'i').test(lower)) {
      fail(file, `uses a banned phrase from VERIFIED_CLAIMS.md §4: "${word}"`);
    }
  }
  for (const word of BANNED_AR) {
    if (text.includes(word)) {
      fail(file, `uses a banned Arabic phrase from VERIFIED_CLAIMS.md §4: "${word}"`);
    }
  }
  for (const re of ZATCA_BANNED) {
    if (re.test(text)) {
      fail(file, `uses banned ZATCA phrasing from VERIFIED_CLAIMS.md §5: ${re}`);
    }
  }
}

/* ── 5. report ─────────────────────────────────────────────────────────────── */
if (problems.length) {
  console.error(`check: ${problems.length} problem(s) across ${HTML.length} pages\n`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(`check: ${HTML.length} pages, structure, local references, the CSP hash and the published claims are consistent`);
