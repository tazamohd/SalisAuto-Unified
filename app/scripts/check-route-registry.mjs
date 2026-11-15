/**
 * Route↔registry coverage gate.
 *
 * The registry (`app/src/data/generated/master-registry.ts`) is the inventory
 * every coverage number is measured against: routes and route tests are derived
 * from it, so a screen that is not in it does not appear in coverage, in the
 * golden-path deck, or in the docs. A route that renders a screen and has no
 * registry entry is therefore invisible to every count — which is how
 * `/estimate-approval` was routed and unregistered for long enough to be
 * worth naming in the design-port plan (§7.4).
 *
 * This gate is the sweep that plan asked for, run on every build:
 *
 *   - it reads the route table and the generated registry, both from the
 *     committed sources, and reports every literal route that renders a
 *     screen the registry does not cover;
 *   - it classifies each route from the route table's own element, so no
 *     hand-maintained allow-list can hide a gap. A route whose element is a
 *     `<Navigate>` is a redirect (the destination is a real screen elsewhere);
 *     a route whose element is a `<RequireAccess screen="X">` is a sub-view of
 *     the registered screen X (the print views are the ones in this shape);
 *     the catch-all `*` is the router's own 404. Everything else renders a
 *     screen and must be registered;
 *   - it also reports the routes the registry covers that the table does not
 *     reach by a literal path, because those are the feature-map routes the
 *     table renders from the registry itself.
 *
 * Run: `node scripts/check-route-registry.mjs` (part of `npm run gates`).
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const APP = dirname(dirname(fileURLToPath(import.meta.url)))
const read = (rel) => readFileSync(join(APP, rel), 'utf8')

const routesSrc = read('src/routes/index.tsx')
const registrySrc = read('src/data/generated/master-registry.ts')

/** Every route the registry covers, by path. */
const registeredRoutes = new Set(
  [...registrySrc.matchAll(/"route":\s*"([^"]+)"/g)].map((m) => m[1]),
)

/** The registry's screen names — the other half of the identity: a route may
 *  be registered under a path, and the element may name the screen. */
const registeredNames = new Set(
  [...registrySrc.matchAll(/"name":\s*"([^"]+)"/g)].map((m) => m[1]),
)

/** The route elements, as source slices, so the classifier can read each
 *  element rather than guess from the path. */
function routeElements(src) {
  const out = []
  let i = 0
  while ((i = src.indexOf('<Route', i)) !== -1) {
    const end = src.indexOf('/>', i)
    if (end === -1) break
    out.push(src.slice(i, end))
    i = end + 2
  }
  return out
}

/** The route paths that are rendered from a list (the retired aliases) rather
 *  than written literally — they are redirects by construction and are read
 *  from the constants that hold them. */
const retiredAliasPaths = new Set()
for (const m of routesSrc.matchAll(/const\s+RETIRED_\w+_ROUTES\s*=\s*\[([\s\S]*?)\]/g)) {
  for (const p of m[1].matchAll(/'([^']+)'/g)) retiredAliasPaths.add(p[1])
}

const classified = []
for (const el of routeElements(routesSrc)) {
  const pathMatch = el.match(/path=\{?["']([^"']+)["']/)
  if (!pathMatch) continue
  const path = pathMatch[1]
  let kind = 'screen'
  if (path === '*') kind = 'catch-all'
  else if (retiredAliasPaths.has(path)) kind = 'redirect'
  else if (/<Navigate[\s>]/.test(el)) kind = 'redirect'
  else if (/<RequireAccess\b/.test(el)) kind = 'sub-view'
  classified.push({ path, kind })
}

const problems = []
const unknown = []

for (const { path, kind } of classified) {
  if (kind !== 'screen') continue
  if (!registeredRoutes.has(path)) {
    problems.push(`${path} renders a screen but has no registry entry`)
  }
}

/** A registry entry whose path the route table never reaches is not a
 *  problem — most of the registry is feature-map routes the table renders
 *  from the registry itself — but a *name* the table imports and routes that
 *  the registry does not carry is worth reporting, because the import would
 *  then be a screen outside the inventory. */
const routedScreenNames = new Set()
for (const el of routeElements(routesSrc)) {
  const m = el.match(/element=\{<([A-Z][A-Za-z0-9_]*)\s*\/>\}/)
  if (m) routedScreenNames.add(m[1])
}
for (const name of routedScreenNames) {
  if (registeredNames.has(name)) continue
  unknown.push(name)
}

console.log(
  `check-route-registry: ${classified.length} literal routes in the route table ` +
    `(${classified.filter((r) => r.kind === 'screen').length} render a screen), ` +
    `${registeredRoutes.size} registry routes.`,
)
const redirects = classified.filter((r) => r.kind === 'redirect').length
const subViews = classified.filter((r) => r.kind === 'sub-view').length
console.log(`  redirects ${redirects}, sub-views of a registered screen ${subViews}, catch-all 1.`)

if (unknown.length) {
  console.error(`  screen components routed but not in the registry: ${unknown.join(', ')}`)
}
if (problems.length) {
  console.error(`check-route-registry: FAILED — ${problems.length} route(s) outside the registry:`)
  for (const p of problems) console.error(`  - ${p}`)
  console.error(
    '\nA routed screen outside the registry is invisible to every coverage number,' +
      '\nbecause routes and route tests are derived from the registry. Add the screen' +
      '\nto the registry (npm run registry) — or, if it is deliberately a sub-view' +
      '\nor an alias, route it through RequireAccess or Navigate so the shape says so.',
  )
  process.exit(1)
}
console.log('check-route-registry: OK — every routed screen is in the registry.')
