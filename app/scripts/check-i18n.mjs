// Arabic-completeness gate: finds English `t('...')` keys with no Arabic.
//
// `t` (PreferencesProvider) resolves `rtl ? (LOOKUP[source] ?? source) : source`,
// so any literal passed to `t(...)` that is NOT a key in the lookup renders as
// English while the app runs in Arabic. This script statically scans src for
// literal-argument call sites, subtracts the union of the generated dictionary
// (`src/data/generated/ar.ts`) and the two hand-maintained ones
// (`src/data/ar-supplement.ts`, `src/data/ar-overrides.ts`), and fails if any
// key is left uncovered.
//
// It applies the same test to literal text props — `<Field label="…">`,
// `<DataTable caption="…">` — which the shared components translate, and fails
// on a literal on a raw HTML element, which nothing translates. Brand names,
// record data and data shapes are exempt by `lib/arabic-exempt.mjs`, the same
// rule `audit-arabic.mjs` applies in the browser.
//
// Dynamic calls — `t(variable)`, `t(a ?? 'b')`, `t(`x${y}`)`, `t('a' + b)` — are
// data-driven and can't be checked statically, so they're skipped and COUNTED
// (never silently dropped) so the residual gap stays visible. What they resolve
// to at runtime is checked by `audit-arabic.mjs`, which renders every route.
//
//   node scripts/check-i18n.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, resolve, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const appDir = resolve(here, '..')
const srcDir = resolve(appDir, 'src')

// ── Collect the source files to scan ─────────────────────────────────────────
function walk(dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    const p = resolve(dir, name)
    if (statSync(p).isDirectory()) out.push(...walk(p))
    else if (/\.tsx?$/.test(name) && !/\.d\.ts$/.test(name)) out.push(p)
  }
  return out
}

import { recordKeys, scanFile, scanTextProps } from './lib/i18n-scan.mjs'
import { isExempt } from './lib/arabic-exempt.mjs'

// ── Run ──────────────────────────────────────────────────────────────────────
// The hand-maintained overrides were sharded into three files (one lazy chunk
// each — see src/data/ar-overrides.ts); the union is what covers a key.
const covered = new Set([
  ...recordKeys(resolve(srcDir, 'data/generated/ar.ts')),
  ...recordKeys(resolve(srcDir, 'data/ar-supplement.ts')),
  ...recordKeys(resolve(srcDir, 'data/ar-overrides-1.ts')),
  ...recordKeys(resolve(srcDir, 'data/ar-overrides-2.ts')),
  ...recordKeys(resolve(srcDir, 'data/ar-overrides-3.ts')),
  ...recordKeys(resolve(srcDir, 'data/ar-overrides-supplier.ts')),
  ...recordKeys(resolve(srcDir, 'data/ar-overrides-fleet.ts')),
  ...recordKeys(resolve(srcDir, 'data/ar-overrides-insurer.ts')),
  ...recordKeys(resolve(srcDir, 'data/ar-overrides-workshop-partners.ts')),
  ...recordKeys(resolve(srcDir, 'data/ar-overrides-workshop-insurer.ts')),
  ...recordKeys(resolve(srcDir, 'data/ar-overrides-workshop-fleet.ts')),
  ...recordKeys(resolve(srcDir, 'data/ar-overrides-workshop-supplier.ts')),
])

const files = walk(srcDir).sort()
const propProblems = []
let propSites = 0
const allLiterals = new Set()
const missingByFile = new Map()
let literalSites = 0
let dynamicSites = 0

for (const file of files) {
  const text = readFileSync(file, 'utf8')
  const { literals, dynamic } = scanFile(text)
  // The component gallery documents props with sample copy; it is not UI.
  if (!/[\\/]screens[\\/]reference[\\/]/.test(file)) {
    for (const prop of scanTextProps(text)) {
      propSites++
      if (isExempt(prop.value)) continue
      if (prop.html) propProblems.push({ file, ...prop, why: 'literal on an HTML element is never translated — use {t(…)}' })
      else if (!covered.has(prop.value)) propProblems.push({ file, ...prop, why: 'no Arabic entry' })
    }
  }
  literalSites += literals.length
  dynamicSites += dynamic
  const missing = new Set()
  for (const key of literals) {
    allLiterals.add(key)
    if (!covered.has(key)) missing.add(key)
  }
  if (missing.size) missingByFile.set(relative(appDir, file), [...missing].sort())
}

const uncoveredKeys = new Set()
for (const keys of missingByFile.values()) for (const k of keys) uncoveredKeys.add(k)

console.log('i18n coverage check — Arabic completeness\n')
console.log(`  source files scanned : ${files.length}`)
console.log(`  literal t() sites    : ${literalSites} (${allLiterals.size} unique keys)`)
console.log(`  dynamic t() sites    : ${dynamicSites} (skipped — not statically checkable)`)
console.log(
  `  coverage             : ${allLiterals.size - uncoveredKeys.size} of ${allLiterals.size} unique literals covered`
)

console.log(`  literal text props   : ${propSites} (${propProblems.length} problem${propProblems.length === 1 ? '' : 's'})`)

if (propProblems.length) {
  console.log(`\n  TEXT PROPS — ${propProblems.length} literal prop(s) would render English in Arabic mode:\n`)
  for (const p of propProblems) {
    console.log(`  ${relative(appDir, p.file)}  <${p.tag} ${p.prop}=${JSON.stringify(p.value)}>  — ${p.why}`)
  }
}

if (uncoveredKeys.size === 0 && propProblems.length === 0) {
  console.log('\n  OK — every literal t() key and text prop has an Arabic translation.')
  process.exit(0)
}
if (uncoveredKeys.size === 0) {
  console.log('\n  Add Arabic for these in src/data/ar-supplement.ts (or exempt a brand or record')
  console.log('  value in scripts/arabic-audit-allow.json), then re-run.')
  process.exit(1)
}

console.log(`\n  MISSING — ${uncoveredKeys.size} key(s) would fall back to English in Arabic mode:\n`)
for (const [file, keys] of [...missingByFile].sort()) {
  console.log(`  ${file}`)
  for (const k of keys) console.log(`      ${JSON.stringify(k)}`)
}
console.log(`\n  Add Arabic for these in src/data/ar-overrides.ts, then re-run.`)
process.exit(1)
