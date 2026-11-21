#!/usr/bin/env node
/** The MVP screens that the registry ladder holds at DATA_BACKED for one
 *  reason only: no vitest+RTL file under `app/tests/` imports them with a
 *  static NAMED import from '@/screens/…'.
 *
 *  `app/scripts/build-registry.mjs` (VITEST_SCREEN_TESTS) credits a screen
 *  with a component test when a `.test.tsx` file matches
 *  `import { Name } from '@/screens/…'`. A dynamic `await import(…)`, a
 *  default import, or a relative path renders the screen just as well but is
 *  not matched — by design, so the count undercounts rather than guesses. A
 *  screen in that position does not need a new test; it needs the import form
 *  the detector reads, which is why each row below carries `existingTests`.
 *
 *  Reads the two generated sources of truth and writes
 *  `project-control/mvp/COMPONENT_TEST_QUEUE.json`. Nothing here edits a
 *  generated registry file.
 *
 *  Usage: node tools/tests/list-missing-component-tests.mjs [--write]
 */

import fs from 'node:fs'
import path from 'node:path'
import url from 'node:url'

const HERE = path.dirname(url.fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../..')
const APP = path.join(ROOT, 'app')
const CONTROL = path.join(ROOT, 'project-control')
const QUEUE = path.join(CONTROL, 'mvp/COMPONENT_TEST_QUEUE.json')

const read = (p) => fs.readFileSync(p, 'utf8')
const posix = (p) => p.split(path.sep).join('/')

/* ── 1. the two generated inputs ─────────────────────────────────────────── */

const registry = JSON.parse(read(path.join(CONTROL, 'MASTER_REGISTRY.json')))
const entries = registry.capabilities ?? registry.entries ?? []
const byScreenId = new Map(entries.map((e) => [e.screenId, e]))

/** The matrix is the scope/classification authority; the registry is the
 *  rung/data authority. A row is in the queue only when both agree. */
const matrixRows = (() => {
  const lines = read(path.join(CONTROL, 'mvp/MVP_CAPABILITY_MATRIX.csv')).split(/\r?\n/)
  const header = lines[0].split(',')
  const col = {
    screenId: header.indexOf('screenId'),
    capability: header.indexOf('capability'),
    route: header.indexOf('route'),
    module: header.indexOf('module'),
    surface: header.indexOf('surface'),
    repoStatus: header.indexOf('repoStatus'),
    deliveryClassification: header.indexOf('deliveryClassification'),
    mvpPriority: header.indexOf('mvpPriority'),
    scopeClass: header.indexOf('scopeClass'),
  }
  const out = []
  for (const line of lines.slice(1)) {
    if (!line.trim()) continue
    const cells = line.split(',')
    const row = {}
    for (const key of Object.keys(col)) row[key] = cells[col[key]]
    out.push(row)
  }
  return out
})()

/* ── 2. where each screen component lives ────────────────────────────────── */

/** The registry's `name` is the screen NAME the domain barrels key on
 *  ('Accounts-Payable'), not the React component ('AccountsPayable'). The
 *  mapping between the two lives in `app/src/screens/domains/*.ts`, which is
 *  also where the component's module is imported from — so both the export
 *  name and the file come out of the same parse.
 *
 *  screen name -> { component, specifier, file } */
const SCREEN_NAME_TO_COMPONENT = (() => {
  const byScreenName = new Map()
  const files = []
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.tsx?$/.test(entry.name)) files.push(full)
    }
  }
  /* The barrels under `screens/domains` first, then the route tables, which
   * name a handful of screens the barrels do not. */
  walk(path.join(APP, 'src/screens'))
  walk(path.join(APP, 'src/routes'))

  for (const file of files) {
    const src = read(file)
    /* Every `import { A, B } from '…'` / `import { X } from '…'` in this file,
     * so a component found in a barrel can be traced to its own module. */
    const importedFrom = new Map()
    for (const m of src.matchAll(/import\s*(?:type\s*)?\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/g)) {
      for (const raw of m[1].split(',')) {
        const parts = raw.trim().split(/\s+as\s+/)
        const local = (parts[1] ?? parts[0] ?? '').trim()
        if (local) importedFrom.set(local, m[2])
      }
    }
    /* `'Screen-Name': Component,` and `'Screen-Name': { component: Component`. */
    /* `'Screen-Name': lazyNamed(() => import('@/screens/x/Y'), 'Y')` — the
     * route table's own form, which names both module and export outright. */
    const LAZY = /['"]([A-Za-z][A-Za-z0-9.-]*)['"]\s*:\s*lazyNamed\(\s*\(\)\s*=>\s*import\(\s*['"]([^'"]+)['"]\s*\)\s*,\s*['"]([A-Za-z0-9_]+)['"]/g
    for (const m of src.matchAll(LAZY)) {
      const [, screenName, specifier, component] = m
      if (!byScreenName.has(screenName)) {
        byScreenName.set(screenName, { component, specifier, declaredIn: posix(path.relative(ROOT, file)) })
      }
    }
    /* `'Screen-Name': Component`, `'Screen-Name': { component: Component }`,
     * and the wrapper form a domain uses for a shell-less page,
     * `'Screen-Name': pub(Component)`. */
    const ENTRY = /(?:['"]([A-Za-z][A-Za-z0-9.-]*)['"]|^\s*([A-Z][A-Za-z0-9_]*))\s*:\s*(?:\{\s*component:\s*)?(?:[a-z][A-Za-z0-9_]*\(\s*)?([A-Z][A-Za-z0-9_]*)/gm
    for (const m of src.matchAll(ENTRY)) {
      const screenName = m[1] ?? m[2]
      const component = m[3]
      if (!screenName || byScreenName.has(screenName)) continue
      const specifier = importedFrom.get(component) ?? null
      byScreenName.set(screenName, { component, specifier, declaredIn: posix(path.relative(ROOT, file)) })
    }
  }
  return byScreenName
})()

/** Resolve a specifier as written in a domain file ('../accounting/Foo', or
 *  '@/screens/accounting/Foo') to the '@/screens/…' form the detector reads,
 *  plus the file on disk. */
function resolveScreenModule(specifier, declaredIn) {
  if (!specifier) return null
  let rel
  if (specifier.startsWith('@/')) rel = specifier.slice(2)
  else if (specifier.startsWith('.')) {
    const fromDir = path.dirname(path.join(ROOT, declaredIn))
    rel = posix(path.relative(path.join(APP, 'src'), path.resolve(fromDir, specifier)))
  } else return null
  if (rel.startsWith('..')) return null
  for (const candidate of [rel + '.tsx', rel + '.ts', rel + '/index.tsx', rel + '/index.ts']) {
    const onDisk = path.join(APP, 'src', candidate)
    if (fs.existsSync(onDisk)) {
      return { specifier: '@/' + rel, file: posix(path.relative(ROOT, onDisk)) }
    }
  }
  return null
}

/** Fallback: component export name -> module, read straight from the source
 *  tree, for a screen whose registry name already IS the component name. */
const SCREEN_EXPORTS = (() => {
  const byName = new Map()
  const screens = path.join(APP, 'src/screens')
  const EXPORTED = /export\s+(?:default\s+)?(?:function|const|class)\s+([A-Z][A-Za-z0-9_]*)/g
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        walk(full)
        continue
      }
      if (!/\.tsx$/.test(entry.name)) continue
      const rel = posix(path.relative(path.join(APP, 'src'), full))
      const specifier = '@/' + rel.replace(/\.tsx$/, '')
      for (const m of read(full).matchAll(EXPORTED)) {
        if (!byName.has(m[1])) byName.set(m[1], { specifier, file: posix(path.relative(ROOT, full)) })
      }
    }
  }
  if (fs.existsSync(screens)) walk(screens)
  return byName
})()

/* ── 3. tests that already reach these screens, by any import form ───────── */

const TEST_FILES = (() => {
  const out = []
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.test\.tsx?$/.test(entry.name)) out.push(full)
    }
  }
  walk(path.join(APP, 'tests'))
  return out.map((file) => ({ file, src: read(file), rtl: file.endsWith('.tsx') }))
})()

const NAMED_ALIAS_IMPORT = /import\s*\{([^}]+)\}\s*from\s*['"]@\/screens\/[^'"]+['"]/g
const RELATIVE_NAMED_IMPORT = /import\s*\{([^}]+)\}\s*from\s*['"][^'"]*\.\.?\/[^'"]*screens\/[^'"]+['"]/g

const clauseNames = (clause) => clause.split(',').map((raw) => raw.trim().split(/\s+as\s+/)[0].trim())

/** For one component name, every test file that reaches it and by which import
 *  form. `named` is the only form build-registry.mjs credits. */
function existingTestsFor(name) {
  const mention = new RegExp('\\b' + name + '\\b')
  const dynamic = new RegExp('\\{[^}]*\\b' + name + '\\b[^}]*\\}\\s*=\\s*await\\s+import\\(\\s*[\'"]@/screens/')
  const dflt = new RegExp('import\\s+' + name + '\\s+from\\s*[\'"][^\'"]*screens/')
  const hits = []
  for (const test of TEST_FILES) {
    if (!mention.test(test.src)) continue
    const forms = new Set()
    for (const m of test.src.matchAll(NAMED_ALIAS_IMPORT)) {
      if (clauseNames(m[1]).includes(name)) forms.add('named')
    }
    for (const m of test.src.matchAll(RELATIVE_NAMED_IMPORT)) {
      if (clauseNames(m[1]).includes(name)) forms.add('relative')
    }
    if (dynamic.test(test.src)) forms.add('dynamic')
    if (dflt.test(test.src)) forms.add('default')
    if (forms.size === 0) continue
    hits.push({ file: posix(path.relative(ROOT, test.file)), forms: [...forms].sort(), rtl: test.rtl })
  }
  return hits
}

/* ── 4. the queue ────────────────────────────────────────────────────────── */

/** The module column is finer-grained than the delivery order this queue is
 *  worked in, so each row carries the group its PR belongs to. */
const MODULE_GROUP = new Map(Object.entries({
  customers: 'customers',
  crm: 'customers',
  vehicles: 'vehicles',
  invoices: 'billing',
  payments: 'billing',
  billing: 'billing',
  workshop: 'workshop',
  jobs: 'workshop',
  technicians: 'workshop',
  timeclock: 'workshop',
  inventory: 'inventory',
  parts: 'inventory',
  procurement: 'procurement',
  accounting: 'accounting',
  portalcustomer: 'portals',
  portalsupplier: 'portals',
  portaltech: 'portals',
  portalprocure: 'portals',
  portalinsurer: 'portals',
  insurance: 'portals',
  'customer-app': 'customer-app',
  customerapp: 'customer-app',
  admin: 'platform-admin',
  settings: 'platform-admin',
  superadmin: 'platform-admin',
  dashboard: 'platform-admin',
  network: 'platform-admin',
  hr: 'hr',
  compliance: 'governance',
  safety: 'governance',
  quality: 'governance',
  auth: 'identity',
  identity: 'identity',
  ungated: 'public',
  public: 'public',
}))

const rows = []
for (const row of matrixRows) {
  if (row.scopeClass !== 'MVP') continue
  if (row.deliveryClassification !== 'NEEDS OWNERSHIP FIX') continue
  const entry = byScreenId.get(row.screenId)
  if (!entry || entry.status !== 'DATA_BACKED') continue

  /* The barrel mapping first (registry name -> component), then the plain
   * case where the registry name is itself the export. */
  const mapped = SCREEN_NAME_TO_COMPONENT.get(entry.name) ?? null
  let component = mapped ? mapped.component : entry.name
  let where = mapped ? resolveScreenModule(mapped.specifier, mapped.declaredIn) : null
  if (!where) {
    where = SCREEN_EXPORTS.get(component) ?? SCREEN_EXPORTS.get(entry.name) ?? null
    if (where && SCREEN_EXPORTS.has(entry.name) && !SCREEN_EXPORTS.has(component)) component = entry.name
  }
  const existingTests = existingTestsFor(component)
  const alreadyNamed = existingTests.some((t) => t.rtl === true && t.forms.includes('named'))

  let action = 'WRITE_TEST'
  if (!where) action = 'NO_SOURCE_FILE'
  else if (alreadyNamed) action = 'ALREADY_NAMED'
  else if (existingTests.length > 0) action = 'REWRITE_IMPORT'

  rows.push({
    screenId: row.screenId,
    component,
    specifier: where ? where.specifier : null,
    file: where ? where.file : null,
    route: row.route,
    module: row.module,
    moduleGroup: MODULE_GROUP.get(row.module) ?? row.module,
    surface: row.surface,
    capability: row.capability,
    mvpPriority: row.mvpPriority,
    dataSource: entry.dataSource ?? [],
    e2eContent: Boolean(entry.e2eContent),
    tests: entry.tests,
    action,
    existingTests,
    defect: null,
  })
}

rows.sort((a, b) => (a.moduleGroup + '/' + a.screenId).localeCompare(b.moduleGroup + '/' + b.screenId))

const byAction = {}
const byModuleGroup = {}
for (const r of rows) {
  byAction[r.action] = (byAction[r.action] ?? 0) + 1
  byModuleGroup[r.moduleGroup] = (byModuleGroup[r.moduleGroup] ?? 0) + 1
}

const payload = {
  generatedAt: new Date().toISOString().slice(0, 10),
  source: {
    registry: 'project-control/MASTER_REGISTRY.json',
    matrix: 'project-control/mvp/MVP_CAPABILITY_MATRIX.csv',
    detector: 'app/scripts/build-registry.mjs (VITEST_SCREEN_TESTS)',
  },
  rule: 'scopeClass=MVP AND deliveryClassification="NEEDS OWNERSHIP FIX" AND registry status=DATA_BACKED',
  total: rows.length,
  byAction,
  byModuleGroup,
  rows,
}

if (process.argv.includes('--write')) {
  fs.writeFileSync(QUEUE, JSON.stringify(payload, null, 2) + '\n')
  console.error('wrote ' + posix(path.relative(ROOT, QUEUE)) + ' — ' + rows.length + ' rows')
  console.error(JSON.stringify(byAction))
  console.error(JSON.stringify(byModuleGroup))
} else {
  process.stdout.write(JSON.stringify(payload, null, 2) + '\n')
}
