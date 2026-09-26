/** The UX ratchet: the registry's user-experience gaps may fall, never rise.
 *
 *  `check-no-fake` and `check-tokens` ratchet what they measure against
 *  `project-control/BASELINE.json`; the axe, tablet and RTL sweeps ratchet
 *  theirs in the same file. What none of them held was the registry's own
 *  per-screen verdicts — a screen could lose its RBAC module, its success
 *  state or its error state, and the only trace was a smaller number in
 *  STATUS.json that nothing compared with anything. This compares.
 *
 *  Every count is read from `MASTER_REGISTRY.json` (so `npm run registry`
 *  first — `npm run gates` does) or, for two facts the registry does not
 *  carry, from the tree itself. Each is a gap: lower is better.
 *
 *      node scripts/check-ux-ratchet.mjs                    # compare, exit 1 on a rise
 *      node scripts/check-ux-ratchet.mjs --update-baseline  # record lower counts
 *
 *  `--update-baseline` only ever lowers a number. Raising one to admit a
 *  regression is the thing the file exists to prevent, so the script refuses. */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const REPO = path.resolve(APP, '..')
const BASELINE = path.join(REPO, 'project-control', 'BASELINE.json')
const REGISTRY = path.join(REPO, 'project-control', 'MASTER_REGISTRY.json')
const updating = process.argv.includes('--update-baseline')

const { entries } = JSON.parse(fs.readFileSync(REGISTRY, 'utf8'))
const count = (pred) => entries.filter(pred).length
const writes = (e) => e.crud.create || e.crud.update || e.crud.delete

/** Hand-written source over 1,000 lines. Generated output and the Arabic
 *  dictionaries are data, not code anyone navigates, so they are not counted;
 *  everything else under src is. */
const LOC_LIMIT = 1000
const DATA_FILES = [/^src\/data\/generated\//, /^src\/data\/ar-[\w-]+\.ts$/]
function oversizedFiles() {
  const out = []
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) { walk(full); continue }
      if (!/\.tsx?$/.test(entry.name)) continue
      const rel = path.relative(APP, full).replace(/\\/g, '/')
      if (DATA_FILES.some((re) => re.test(rel))) continue
      const lines = fs.readFileSync(full, 'utf8').split('\n').length
      if (lines > LOC_LIMIT) out.push({ file: rel, lines })
    }
  }
  walk(path.join(APP, 'src'))
  return out.sort((a, b) => b.lines - a.lines)
}

const pkg = JSON.parse(fs.readFileSync(path.join(APP, 'package.json'), 'utf8'))
const oversized = oversizedFiles()

const current = {
  screensWithoutRbacModule: count((e) => !e.module),
  successStateOwed: count((e) => writes(e) && e.successState === 'MISSING'),
  loadingStateMissingOnDataBacked: count((e) => e.dataBacked && e.loadingState === 'MISSING'),
  errorStateMissingOnDataBacked: count((e) => e.dataBacked && e.errorState === 'MISSING'),
  emptyStateMissingOnDataBacked: count((e) => e.dataBacked && e.emptyState === 'MISSING'),
  axeUnswept: count((e) => e.accessibility !== 'DONE'),
  tabletUnverified: count((e) => e.tablet !== 'DONE'),
  arabicUnverifiedProduct: count((e) => e.category !== 'REFERENCE_ONLY' && e.arabic !== 'VERIFIED'),
  sourceFilesOver1000Loc: oversized.length,
  unusedStateLibraries: Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).filter((d) =>
    ['zustand', 'redux', '@reduxjs/toolkit', 'jotai', 'recoil', 'mobx'].includes(d),
  ).length,
}

const baselineFile = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : {}
const recorded = baselineFile.uxRatchet ?? {}

if (updating) {
  const next = { ...recorded }
  for (const [key, value] of Object.entries(current)) {
    if (recorded[key] === undefined || value < recorded[key]) next[key] = value
    else if (value > recorded[key]) {
      console.error(`check-ux-ratchet: refusing to raise ${key} from ${recorded[key]} to ${value}`)
      process.exit(1)
    }
  }
  fs.writeFileSync(BASELINE, JSON.stringify({ ...baselineFile, uxRatchet: next }, null, 2) + '\n')
  console.log('check-ux-ratchet: baseline recorded —', JSON.stringify(next))
  process.exit(0)
}

const rises = Object.entries(current).filter(
  ([key, value]) => recorded[key] !== undefined && value > recorded[key],
)
const unrecorded = Object.keys(current).filter((key) => recorded[key] === undefined)

for (const [key, value] of Object.entries(current)) {
  const was = recorded[key]
  const mark = was === undefined ? '(unrecorded)' : value < was ? `(below ${was}; run --update-baseline)` : ''
  console.log(`  ${key.padEnd(34)} ${String(value).padStart(4)} ${mark}`)
}
if (oversized.length) {
  console.log(`\n  files over ${LOC_LIMIT} lines:`)
  for (const f of oversized) console.log(`    ${String(f.lines).padStart(5)}  ${f.file}`)
}

if (unrecorded.length) {
  console.error(`\ncheck-ux-ratchet FAILED — no baseline for: ${unrecorded.join(', ')}`)
  process.exit(1)
}
if (rises.length) {
  console.error('\ncheck-ux-ratchet FAILED')
  for (const [key, value] of rises) console.error(`  ${key} rose to ${value} (baseline ${recorded[key]})`)
  process.exit(1)
}
console.log('\ncheck-ux-ratchet OK')
