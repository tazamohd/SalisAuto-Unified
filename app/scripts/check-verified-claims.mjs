/** The verified-claims gate.
 *
 *  `VERIFIED_CLAIMS.md` (repo root) is the register of what the public website
 *  is allowed to say. It is a markdown file, so nothing enforced it: the
 *  permission-module figure drifted 28 → 34 → drift again, in two directions at
 *  once, before this gate existed. That is the failure mode this script closes —
 *  it is a gate, not a document.
 *
 *      node scripts/check-verified-claims.mjs           # the gate (zero = pass)
 *      node scripts/check-verified-claims.mjs --explain  # print the rule set
 *
 *  Unlike check-no-fake this is a hard zero-gate from the start: the public
 *  surface is small, the rules are finite, and there is no baseline debt to
 *  ratchet against. A new banned phrase should fail the build immediately.
 *
 *  The permission-module count is READ FROM THE REGISTRY rather than hardcoded,
 *  so adding a module and regenerating the registry updates the expectation
 *  automatically — the one drift class that caused this bug in the first place.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { moduleCounts } from './lib/site-2030-claims.mjs'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const REPO = path.resolve(APP, '..')
const PUBLIC = path.join(APP, 'src', 'screens', 'public')
const SITE_2030 = path.join(APP, 'public', '2030')
const DICTIONARIES = [
  path.join(APP, 'src', 'data', 'ar-overrides-1.ts'),
  path.join(APP, 'src', 'data', 'ar-overrides-2.ts'),
  path.join(APP, 'src', 'data', 'ar-overrides-3.ts'),
  path.join(APP, 'src', 'data', 'ar-overrides-4.ts'),
  path.join(APP, 'src', 'data', 'ar-overrides-6.ts'),
  path.join(APP, 'src', 'data', 'ar-overrides-certs.ts'),
  path.join(APP, 'src', 'data', 'ar-overrides-fleet.ts'),
  path.join(APP, 'src', 'data', 'ar-overrides-insurance.ts'),
  path.join(APP, 'src', 'data', 'ar-supplement.ts'),
]
const REGISTER = path.join(REPO, 'project-control', 'PERMISSION_REGISTRY.json')

if (process.argv.includes('--explain')) {
  console.info('See VERIFIED_CLAIMS.md at the repo root. Sections 1 (remove), 4 (ban list), 5 (ZATCA), 6 (sample data).')
  process.exit(0)
}

/* ── expectations read from the registry ─────────────────────────────────── */

const registry = JSON.parse(fs.readFileSync(REGISTER, 'utf8'))
const MODULES = registry.totals.modules
const ROLES_TOTAL = registry.totals.roles
/** `test` is the all-access demo account, not an operational role. */
const ROLES = ROLES_TOTAL - 1
if (typeof MODULES !== 'number') {
  console.error('PERMISSION_REGISTRY.json has no numeric totals.modules — cannot verify the published figure.')
  process.exit(1)
}

/* ── source reading ──────────────────────────────────────────────────────── */

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(abs, out)
    else if (/\.tsx?$/.test(entry.name)) out.push(abs)
  }
  return out
}

/** Everything a reader can see, and nothing they cannot.
 *
 *  Comments are blanked, `className` attributes are blanked (Tailwind's
 *  `leading-relaxed` is not the word "leading"), attribute names are blanked
 *  while their values are kept, and what remains is scanned as
 *  whole text — a JSX child and a `t('…')` argument are both user-visible, and
 *  catching only the second is how a banned phrase survives in a heading.
 *
 *  Blanked spans keep their length and their newlines, so an offset in the
 *  cleaned text is the same offset in the original: that is what makes a report
 *  line like `ar-overrides.ts:4032` point at the entry that actually matched
 *  rather than at whatever happens to sit at that index. */
function blankComments(source) {
  let out = ''
  let inBlock = false
  for (let i = 0; i < source.length; i++) {
    const ch = source[i]
    const next = source[i + 1]
    if (inBlock) {
      if (ch === '*' && next === '/') { out += '  '; i++; inBlock = false; continue }
      out += ch === '\n' ? '\n' : ' '
      continue
    }
    if (ch === '/' && next === '*') { out += '  '; i++; inBlock = true; continue }
    if (ch === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') { out += ' '; i++ }
      out += '\n'
      i--
      continue
    }
    out += ch
  }
  return out
}

const BLANKED = [
  /className\s*=\s*(?:"[^"]*"|'[^']*'|\{[\s\S]*?\})/g,
  /\bcn\(\s*(?:"[^"]*"|'[^']*'|`[^`]*`)/g,
  /* An attribute *name* is markup, not copy: `leading={…}` is a prop on
   * `MobileCardHeader`, not the banned word (§4 bans "leading" as marketing
   * copy, and FindGarage.tsx once reported a violation for naming that slot).
   * Only the name is blanked — the value that follows is still scanned. The
   * `=` must carry no space on either side, which is how JSX writes an
   * attribute and how prose does not, so copy like `t('leading = {x}')` keeps
   * being caught. */
  /[A-Za-z_$][\w$.:-]*(?==(?:"|'|`|\{))/g,
]

/** Replace a match with same-length whitespace, preserving newlines. */
function blank(match) {
  return match.replace(/[^\n]/g, ' ')
}

/** JSON-LD is not rendered page copy — it is a machine-readable description for
 *  a search index, and it carries `inLanguage: ['ar','en']` of its own. It is
 *  blanked so the translation rule below judges what a reader actually sees. */
function blankStructuredData(source) {
  let out = source
  let at = 0
  while ((at = out.indexOf('structuredData', at)) !== -1) {
    const open = out.indexOf('{', at)
    if (open === -1) break
    let depth = 0
    let end = open
    for (; end < out.length; end++) {
      if (out[end] === '{') depth++
      else if (out[end] === '}') { depth--; if (depth === 0) break }
    }
    const span = out.slice(at, end + 1)
    out = out.slice(0, at) + span.replace(/[^\n]/g, ' ') + out.slice(end + 1)
    at = end + 1
  }
  return out
}

function userVisible(source) {
  let text = blankStructuredData(blankComments(source))
  for (const re of BLANKED) text = text.replace(re, blank)
  return text
}

const files = [...walk(PUBLIC), ...DICTIONARIES].filter((f) => fs.existsSync(f))

const violations = []
function report(file, rule, text) {
  const rel = path.relative(REPO, file).replace(/\\/g, '/')
  violations.push({ rel, line: text.line, rule, excerpt: text.excerpt })
}

/** Find the source line for an index so the report is clickable. */
function locate(raw, index) {
  const line = raw.slice(0, index).split('\n').length
  const excerpt = raw.split('\n')[line - 1]?.trim().slice(0, 150) ?? ''
  return { line, excerpt }
}

/* ── the rules ───────────────────────────────────────────────────────────── */

/** §1/§2 + the registry: no published figure may disagree with the registry. */
/* Every module count this product has published and outgrown. The rule is
 * "no published figure may disagree with the registry", but the detector is a
 * ban list, so a figure only becomes catchable once it is added here — which
 * is why 37 shipped across the site, the courses and seven screens after main
 * added the 38th module (`impersonation`) and regenerated nothing, and why 38
 * then shipped the same way once `receiving` made the count 39. Adding a
 * number here is the step that turns the stated rule into an enforced one.
 *
 * 38 is listed as a bare `\b38\b` like the rest, which is safe only because
 * the two detectors below require the number to sit on the module noun: a
 * price (`2,380`), a row count (`38 rows have no part number`) and a card
 * count on SupplyChain all carry 38 legitimately and must keep doing so. The
 * two rendered figures now derive the count from the matrix itself
 * (`src/data/generated/platform-figures.ts`), so only the copy that spells the number out
 * in a translated string still needs this list. */
const STALE_NUMBERS = [
  'twenty-eight',
  'thirty-four',
  'thirty-seven',
  'thirty-eight',
  '\\b28\\b',
  '\\b34\\b',
  '\\b37\\b',
  '\\b38\\b',
  '٢٨',
  '٣٤',
  '٣٧',
  '٣٨',
  /* The Arabic copy spells the figure out as often as it writes it in digits,
   * and only the digits were listed here. That is how `ar-overrides-4.ts`
   * came to publish "ثمانٍ وثلاثين وحدة صلاحيات" under an English key that had
   * already been renamed to thirty-nine: `PreferencesProvider` merges the
   * override into the runtime dictionary, so the Arabic landing page served the
   * outgrown count while this gate reported zero violations. The site's own
   * `sites/salisauto/check.mjs` parses Arabic numerals and would have caught it;
   * this scanner could not see it at all.
   *
   * A counted feminine noun (وحدة) takes the feminine unit with an oblique ten
   * — "ثمانٍ وثلاثين" after a preposition, "ثمان وثلاثون" in a nominative
   * phrase, "الثماني والثلاثون" when definite — so all three shapes are listed.
   * `(?:ال)?` and not `ال?`, which would make the alif mandatory and match
   * nothing; the alternation is anchored on the module noun by the two
   * detectors below, exactly as the digits are. Measured against `main`, where
   * every figure is still 38: these catch all seven spelled-out instances and
   * nothing else across 197 dictionary and public files. */
  'ثمان(?:ية|ي)?ٍ?\\s+و?(?:ال)?ثلاث(?:ين|ون)',
  'سبع(?:ة)?\\s+و?(?:ال)?ثلاث(?:ين|ون)',
  'أربع(?:ة)?\\s+و?(?:ال)?ثلاث(?:ين|ون)',
  'ثمان(?:ية|ي)?ٍ?\\s+و?(?:ال)?عشر(?:ين|ون)',
  'ال(?:ثماني|ثمان|سبع|أربع)\\s+وال?ثلاث(?:ين|ون)',
]
const staleModuleRe = new RegExp(
  `(?:${STALE_NUMBERS.join('|')})[^\\n]{0,80}(?:permission|وحدة صلاحيات|وحدة)` +
    `|(?:permission|وحدة صلاحيات|وحدة)[^\\n]{0,80}(?:${STALE_NUMBERS.join('|')})`,
  'gi',
)

/* The same figure is published in shapes that carry no "permission" token at
 * all — "14 roles × 38 modules" on PlatformArchitecture, a bare "38 modules"
 * on the marketing site, "38 RBAC modules" in the courses. The rule above keys
 * on "permission", so all three read as clean: rewriting PlatformArchitecture
 * to 37 was still reported as 0 violations across 67 files. The window here is
 * deliberately tight — the number must sit directly on the noun — because
 * "modules" is ordinary vocabulary on these pages, whereas an outgrown count
 * standing on "modules" is always the matrix figure. */
const staleBareModuleRe = new RegExp(
  `(?:${STALE_NUMBERS.join('|')})\\s*(?:RBAC\\s+|permission\\s+)?(?:modules?|وحدات)`,
  'gi',
)

/** §4 ban list. `leading` is safe here because className is already stripped and
 *  so is every attribute *name*: `leading={…}` on `MobileCardHeader` is a prop,
 *  not a word a reader sees. Attribute values are still scanned, so
 *  `title="Leading platform"` is still caught. */
const BAN_LIST = [
  'leading',
  'world-class',
  'revolutionary',
  'seamless',
  'cutting-edge',
  'best-in-class',
  'state-of-the-art',
  'next-generation',
  'game-changing',
  'transform your business',
  'trusted by hundreds',
  'enterprise-grade',
  'all-in-one',
  'ai-powered',
  'سلس',
  'متكامل بالكامل',
]

/** §5. A Saudi compliance reviewer reads ZATCA copy literally. */
const ZATCA_BAN = [
  /ZATCA[\s-]*(certified|approved|recognised|recognized|compliant)/gi,
  /ZATCA\s+Phase[\s-]?2[\s-]*(certified|approved|compliant)/gi,
  /officially recognised by ZATCA/gi,
  /guarantees? (compliance|ZATCA)/gi,
  /handles all tax obligations/gi,
  /معتمد[^\n]{0,20}ZATCA/gi,
  /موافق عليه[^\n]{0,20}ZATCA/gi,
  /متوافق مع ZATCA/gi,
]

/** The register is internal: never rendered, never linked, never named. */
const INTERNAL_DOCS = [/VERIFIED_CLAIMS\.md/g, /LEGAL_REVIEW_REQUIRED\.md/g]

/** §6. Surfaces that render figures and must carry a visible sample-data mark. */
const SAMPLE_DATA_REQUIRED = [
  { file: 'PartsAccessories.tsx', why: 'renders catalogue prices' },
  { file: path.join('SupplyChain.tsx'), why: 'renders order and branch figures' },
  { file: path.join('landing', 'hud', 'FloorHud.tsx'), why: 'renders a bay board and inspection findings' },
  { file: path.join('landing', 'hud', 'LedgerHud.tsx'), why: 'renders invoice lines and approval ceilings' },
  { file: path.join('landing', 'hud', 'NetworkHud.tsx'), why: 'renders a branch map and a dispatch log' },
]

/** Every string in the Arabic dictionaries, merged the way PreferencesProvider
 *  merges them at runtime. */
const ARABIC = DICTIONARIES.concat(path.join(APP, 'src', 'data', 'generated', 'ar.ts'))
  .filter((f) => fs.existsSync(f))
  .map((f) => fs.readFileSync(f, 'utf8'))
  .join('\n')

/** §2 publishes "Arabic and English" as a product fact, so a public surface
 *  that is half-translated contradicts the site about itself. `check-i18n`
 *  covers literal `t('…')` keys but is blind to data-driven strings — a
 *  `{ value, label }` stat pair reaches `t()` by variable, so a label whose
 *  Arabic key does not match exactly renders English on an Arabic page and
 *  passes every static gate. That is not hypothetical: "Suggestions the
 *  technician confirms" vs "…or dismisses" shipped this way and was caught
 *  only by the runtime audit.
 *
 *  The `t(` is optional on purpose: a `{ value, label }` stat pair is a bare
 *  string that `StatBand` later passes to `t()` itself, so requiring the call
 *  would silently match nothing. */
const DATA_DRIVEN = /(?:label|description|title|value|subtitle|eyebrow):\s*(?:t\(\s*)?'((?:[^'\\]|\\.)*)'/g

for (const file of files) {
  const raw = fs.readFileSync(file, 'utf8')
  const clean = userVisible(raw)
  const isDictionary = DICTIONARIES.includes(file)

  const scan = (re, rule) => {
    re.lastIndex = 0
    let m
    while ((m = re.exec(clean)) !== null) {
      if (m[0] === '') { re.lastIndex++; continue }
      /* "Is SALIS AUTO ZATCA compliant?" is the reader asking, not the site
       * asserting. A question is not a claim; only a bare phrase is.
       *
       * The question mark is what makes it a question, so it is required here.
       * Treating a bare closing quote as one too meant any claim ending on its
       * string boundary was waved through: t('14 roles × 37 modules') scanned
       * clean while t('…37 modules today.') was caught. Closing punctuation is
       * still allowed to sit between the phrase and the mark. */
      if (/^\s*['"’”)\]]*\s*[?؟]/.test(clean.slice(m.index + m[0].length, m.index + m[0].length + 6))) continue
      report(file, rule, locate(raw, m.index))
    }
  }

  scan(staleModuleRe, `stale permission-module figure (registry says ${MODULES})`)
  scan(staleBareModuleRe, `stale module count (registry says ${MODULES})`)
  /* §4 governs the public website. The dictionaries also translate the
   * authenticated app, whose screens carry their own vocabulary, so the ban list
   * is enforced on the public surface only — while §5 phrasing and the
   * internal-doc rule are enforced on both, because an Arabic string that says
   * "ZATCA-compliant" is public copy the moment any public page renders it. */
  if (!isDictionary) {
    for (const term of BAN_LIST) scan(new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi'), `§4 banned term "${term}"`)
  }
  for (const re of ZATCA_BAN) scan(re, '§5 banned ZATCA/compliance phrasing')
  for (const re of INTERNAL_DOCS) scan(re, 'internal-only document named in public copy')

  if (!isDictionary) {
    DATA_DRIVEN.lastIndex = 0
    let d
    while ((d = DATA_DRIVEN.exec(clean)) !== null) {
      const key = d[1]
      /* Figures ("13", "6", "SAR") are intentionally left as Latin digits, and
       * a phone number, email address or URL is a data shape, not prose —
       * `scripts/lib/arabic-exempt.mjs` exempts the same three for the runtime
       * audit, and the two must agree. */
      if (/^[\d\s%×.,/+()—-]+$/.test(key)) continue
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(key)) continue
      if (/^(https?:|mailto:|tel:)/.test(key)) continue
      if (!ARABIC.includes(key)) {
        report(file, `§2 public string has no Arabic entry (renders English in Arabic mode): "${key}"`, locate(raw, d.index))
      }
    }
  }
}

/** The static 2030 site is the public homepage, and it is plain HTML and JS
 *  outside `src/`. Its module count is compared with the registry directly. */
const site2030 = fs
  .readdirSync(SITE_2030, { recursive: true })
  .filter((f) => /\.(html|js)$/.test(f))
  .map((f) => path.join(SITE_2030, f))
for (const file of site2030) {
  const raw = fs.readFileSync(file, 'utf8')
  for (const { value, index } of moduleCounts(raw)) {
    if (value !== MODULES) report(file, `publishes ${value} modules (registry says ${MODULES})`, locate(raw, index))
  }
  for (const re of ZATCA_BAN) {
    for (const m of raw.matchAll(re)) report(file, '§5 banned ZATCA/compliance phrasing', locate(raw, m.index))
  }
}

/** §6 — the Arabic half of the label matters as much as the English half. The
 *  two dictionaries are merged at runtime, so the label has to be in the merged
 *  set, not in each file. */
{
  const merged = DICTIONARIES.filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f, 'utf8')).join('\n')
  if (!/بيانات توضيحية/.test(merged)) {
    report(DICTIONARIES[0], '§6 missing the Arabic "Sample data" label (بيانات توضيحية)', { line: 1, excerpt: '' })
  }
}

for (const { file, why } of SAMPLE_DATA_REQUIRED) {
  const abs = path.join(PUBLIC, file)
  if (!fs.existsSync(abs)) continue
  const clean = userVisible(fs.readFileSync(abs, 'utf8'))
  if (!/Sample data/i.test(clean)) {
    report(abs, `§6 figure-bearing surface without a "Sample data" label (${why})`, { line: 1, excerpt: '' })
  }
}

/* The register itself must agree with the registry, or it causes the next drift. */
{
  const registerPath = path.join(REPO, 'VERIFIED_CLAIMS.md')
  if (fs.existsSync(registerPath)) {
    const text = fs.readFileSync(registerPath, 'utf8')
    const approved = /\|\s*\d+\s+permission modules\s*\|/i.exec(text)
    const line = text.slice(0, approved ? approved.index : 0).split('\n').length
    if (!approved) {
      report(registerPath, 'register has no approved permission-module row', { line, excerpt: '' })
    } else if (!approved[0].includes(String(MODULES))) {
      report(registerPath, `register's approved module count disagrees with the registry (${MODULES})`, { line, excerpt: approved[0] })
    }
  }
}

/* ── report ──────────────────────────────────────────────────────────────── */

const EXPECTED_ROLES = `roles=${ROLES} modules=${MODULES}`
if (violations.length === 0) {
  console.info(`verified-claims: 0 violations across ${files.length + site2030.length} public files (${EXPECTED_ROLES})`)
  process.exit(0)
}

console.error(`verified-claims: ${violations.length} violation(s) (${EXPECTED_ROLES})\n`)
for (const v of violations) {
  console.error(`  ${v.rel}:${v.line}  ${v.rule}`)
  if (v.excerpt) console.error(`      ${v.excerpt}`)
}
console.error('\nRule source: VERIFIED_CLAIMS.md at the repo root. Fix the copy; do not relax the rule.')
process.exit(1)