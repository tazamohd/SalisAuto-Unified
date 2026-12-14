/** The layer ratchet for the app: layering violations may fall, never rise.
 *
 *  The target shape is one path from a screen to the network —
 *
 *      screens -> data hooks -> data/repository -> one request()
 *
 *  — and shared code that never depends on a screen: `components/`, `lib/` and
 *  `data/` are used by screens, not the other way round. Much of the code
 *  predates that shape, so this does not demand it today. It counts the two
 *  violations that matter most and refuses a change that adds to either:
 *
 *    filesCallingFetchOutsideData      a file outside src/data/ that calls
 *                                      fetch() itself instead of going through
 *                                      the shared request()
 *    sharedCodeImportingFromScreens    a file under src/components, src/lib or
 *                                      src/data that imports from src/screens
 *
 *  Moving a file onto the shared path lowers the count, and
 *  `--update-baseline` records the lower number.
 *
 *      node scripts/check-layers.mjs                    # compare, exit 1 on a rise
 *      node scripts/check-layers.mjs --list             # also name every offending file
 *      node scripts/check-layers.mjs --update-baseline  # record lower counts
 *
 *  `--update-baseline` only ever lowers a number. Raising one to admit a
 *  regression is the thing this file exists to prevent, so the script refuses. */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SRC = path.join(PKG, 'src')
const BASELINE = path.join(PKG, 'scripts', 'layers-baseline.json')
const updating = process.argv.includes('--update-baseline')
const listing = process.argv.includes('--list')

function sourceFiles(dir) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name !== '__tests__' && entry.name !== 'generated') out.push(...sourceFiles(full))
    } else if (/\.tsx?$/.test(entry.name) && !/\.(test|spec|d)\.tsx?$/.test(entry.name)) out.push(full)
  }
  return out
}

/** Every module specifier a file imports or re-exports from. */
function specifiers(text) {
  const out = []
  const re = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])([^'"\n]+)\1/g
  for (let m = re.exec(text); m; m = re.exec(text)) out.push(m[2])
  return out
}

/** Source with comments removed, so a sentence that mentions fetch() is not a call. */
const withoutComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')

const rel = (file) => path.relative(PKG, file).replace(/\\/g, '/')
const under = (name) => path.join(SRC, name) + path.sep
const DATA = under('data')
const SHARED = [under('components'), under('lib'), DATA]
const SCREENS = under('screens')

/** Where a specifier points inside src/, or null for a package. */
function resolveInSrc(file, spec) {
  if (spec.startsWith('@/')) return path.join(SRC, spec.slice(2)) + path.sep
  if (spec.startsWith('.')) return path.resolve(path.dirname(file), spec) + path.sep
  return null
}

const offenders = { filesCallingFetchOutsideData: [], sharedCodeImportingFromScreens: [] }
for (const file of sourceFiles(SRC)) {
  const text = fs.readFileSync(file, 'utf8')
  if (!file.startsWith(DATA) && /(?<![\w.$])fetch\s*\(|\b(?:window|globalThis|self)\.fetch\s*\(/.test(withoutComments(text))) {
    offenders.filesCallingFetchOutsideData.push(rel(file))
  }
  if (SHARED.some((dir) => file.startsWith(dir))) {
    const reachesUp = specifiers(text).some((spec) => {
      const target = resolveInSrc(file, spec)
      return target !== null && target.startsWith(SCREENS)
    })
    if (reachesUp) offenders.sharedCodeImportingFromScreens.push(rel(file))
  }
}
for (const list of Object.values(offenders)) list.sort()

const current = Object.fromEntries(Object.entries(offenders).map(([key, list]) => [key, list.length]))
const recorded = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : {}

if (updating) {
  const next = { ...recorded }
  for (const [key, value] of Object.entries(current)) {
    if (recorded[key] === undefined || value < recorded[key]) next[key] = value
    else if (value > recorded[key]) {
      console.error(`check-layers: ${key} rose from ${recorded[key]} to ${value}; the baseline only goes down.`)
      process.exit(1)
    }
  }
  fs.writeFileSync(BASELINE, `${JSON.stringify(next, null, 2)}\n`)
  console.log(`check-layers: baseline recorded — ${JSON.stringify(next)}`)
  process.exit(0)
}

if (listing) {
  for (const [key, list] of Object.entries(offenders)) {
    console.log(`${key} (${list.length})`)
    for (const file of list) console.log(`  ${file}`)
  }
}

let failed = false
for (const [key, value] of Object.entries(current)) {
  const ceiling = recorded[key]
  if (ceiling === undefined) {
    console.error(`check-layers: no baseline for ${key}; run with --update-baseline once.`)
    failed = true
  } else if (value > ceiling) {
    console.error(`check-layers: ${key} is ${value}, above the recorded ${ceiling}. Run with --list to see the files.`)
    failed = true
  } else if (value < ceiling) {
    console.log(`check-layers: ${key} fell from ${ceiling} to ${value} — record it with --update-baseline.`)
  }
}
if (failed) process.exit(1)
console.log(`check-layers: OK — ${Object.entries(current).map(([k, v]) => `${k} ${v}`).join(', ')}.`)
