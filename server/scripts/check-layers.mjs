/** The layer ratchet for the API: layering violations may fall, never rise.
 *
 *  The target shape is three layers per business module —
 *
 *      routes      parse the request, check permission, call a service, shape the reply
 *      service     the use-case: rules, state transitions, orchestration
 *      repository  the only place that talks to the database
 *
 *  — with imports pointing one way only: routes -> service -> repository.
 *  Most of the code predates that shape, so this does not demand it today. It
 *  counts the two violations that matter most and refuses a change that adds
 *  to either:
 *
 *    routeFilesQueryingTheDatabase   a file under src/routes/ that imports
 *                                    drizzle-orm, i.e. builds queries inline
 *    filesImportingFromRoutes        a file outside src/routes/ (other than the
 *                                    composition root, app.ts) that imports
 *                                    from src/routes/ — a lower layer reaching up
 *
 *    moduleFilesQueryingOutsideRepository
 *                                    a file under src/modules/<domain>/ other
 *                                    than a *.repository.ts that imports
 *                                    drizzle-orm. Modules are new and start
 *                                    clean, so this one is held at 0.
 *
 *  Where a layer lives:
 *
 *      src/routes/<domain>.ts                         routes (HTTP)
 *      src/modules/<domain>/<domain>.service.ts       service
 *      src/modules/<domain>/<domain>.repository.ts    repository
 *
 *  Route files stay under src/routes/ because the API registry, the endpoint
 *  docs and about 140 files already point there. A module's service never
 *  imports a route file; when it needs something a route file owns (the
 *  invoice ledger, for payments) the route hands it in as a small interface.
 *
 *  New route files should call a service; moving an existing one lowers the
 *  count, and `--update-baseline` records the lower number.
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
    if (entry.isDirectory()) out.push(...sourceFiles(full))
    else if (/\.ts$/.test(entry.name) && !/\.(test|d)\.ts$/.test(entry.name)) out.push(full)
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

const rel = (file) => path.relative(PKG, file).replace(/\\/g, '/')
const ROUTES = path.join(SRC, 'routes') + path.sep
const MODULES = path.join(SRC, 'modules') + path.sep
const COMPOSITION_ROOT = path.join(SRC, 'app.ts')
const importsDrizzle = (specs) => specs.some((s) => s === 'drizzle-orm' || s.startsWith('drizzle-orm/'))

const offenders = {
  routeFilesQueryingTheDatabase: [],
  filesImportingFromRoutes: [],
  moduleFilesQueryingOutsideRepository: [],
}
for (const file of sourceFiles(SRC)) {
  const specs = specifiers(fs.readFileSync(file, 'utf8'))
  const inRoutes = file.startsWith(ROUTES)
  if (inRoutes) {
    if (importsDrizzle(specs)) offenders.routeFilesQueryingTheDatabase.push(rel(file))
  } else if (file !== COMPOSITION_ROOT) {
    const reachesUp = specs.some(
      (s) => s.startsWith('.') && (path.resolve(path.dirname(file), s) + path.sep).startsWith(ROUTES),
    )
    if (reachesUp) offenders.filesImportingFromRoutes.push(rel(file))
  }
  if (file.startsWith(MODULES) && !file.endsWith('.repository.ts') && importsDrizzle(specs)) {
    offenders.moduleFilesQueryingOutsideRepository.push(rel(file))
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
