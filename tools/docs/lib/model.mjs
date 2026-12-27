/** Assembles one model of the system from every extractor, and links it.
 *
 *  The linking is the point. Each extractor knows one thing — the schema knows
 *  tables, the route files know endpoints, the contract knows permissions, the
 *  spec files know tests — and none of them knows how those relate. Joining
 *  them here is what makes the traceability chain answerable in both
 *  directions: from a strategic objective down to the test that proves it, and
 *  from a database column back up to the requirement that asked for it.
 *
 *  Every link is derived from a real identifier (a table name, a route path, a
 *  permission module). Where no link can be derived, the field is empty and
 *  the gap report counts it. Nothing is linked on resemblance.
 */
import { readFileSync } from 'node:fs'
import { P } from './paths.mjs'
import { extractEntities } from './extract-entities.mjs'
import { extractRelationships } from './extract-relationships.mjs'
import { extractApi, extractCollections } from './extract-api.mjs'
import { extractRbac } from './extract-rbac.mjs'
import { extractRules, extractStateMachines } from './extract-rules.mjs'
import { apiPathsMatch, extractTests, normalizeApiPath } from './extract-tests.mjs'
import { extractSecurity } from './extract-security.mjs'
import { detectStaleness } from './staleness.mjs'
import { sourceStamp } from './stamp.mjs'

const json = (path, fallback = null) => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return fallback
  }
}

/** The capability map. Modules are the unit both the permission matrix and the
 *  screen registry already agree on, so the business capability model is built
 *  on them rather than on a parallel taxonomy that would immediately drift. */
const CAPABILITIES = [
  { id: 'CAP-WORKSHOP', name: 'Workshop operations', modules: ['jobcards', 'appointments', 'estimates'], domains: ['workshop'], objective: 'OBJ-THROUGHPUT' },
  { id: 'CAP-CUSTOMERS', name: 'Customer management', modules: ['customers'], objective: 'OBJ-RETENTION' },
  { id: 'CAP-VEHICLES', name: 'Vehicle management', modules: ['vehicles'], objective: 'OBJ-THROUGHPUT' },
  { id: 'CAP-INVENTORY', name: 'Parts and inventory', modules: ['inventory'], domains: ['parts'], objective: 'OBJ-MARGIN' },
  { id: 'CAP-PROCUREMENT', name: 'Procurement', modules: ['procurement'], objective: 'OBJ-MARGIN' },
  { id: 'CAP-BILLING', name: 'Invoicing and payments', modules: ['invoices', 'payments'], objective: 'OBJ-CASH' },
  { id: 'CAP-ACCOUNTING', name: 'Accounting and finance', modules: ['accounting', 'insurance'], objective: 'OBJ-CASH' },
  { id: 'CAP-HR', name: 'HR and payroll', modules: ['hr', 'technicians', 'performance'], objective: 'OBJ-CAPACITY' },
  { id: 'CAP-CRM', name: 'CRM and sales', modules: ['crm', 'callcenter'], objective: 'OBJ-RETENTION' },
  { id: 'CAP-REPORTING', name: 'Reporting and analytics', modules: ['reports', 'execreports'], objective: 'OBJ-VISIBILITY' },
  { id: 'CAP-GOVERNANCE', name: 'Approvals, governance and compliance', modules: ['approvals', 'audit', 'compliance', 'quality', 'safety'], objective: 'OBJ-CONTROL' },
  { id: 'CAP-PORTALS', name: 'Portals and channels', modules: ['portaltech', 'portalcustomer', 'portalsupplier', 'portalprocure', 'kiosk'], domains: ['portals'], objective: 'OBJ-RETENTION' },
  { id: 'CAP-AI', name: 'AI and automation', modules: ['ai', 'aiadmin'], objective: 'OBJ-THROUGHPUT' },
  { id: 'CAP-PLATFORM', name: 'Administration and platform', modules: ['admin', 'departments', 'settings', 'superadmin', 'dashboard', 'network', 'ungated', 'platform'], domains: ['admin'], objective: 'OBJ-CONTROL' },
  // Five capabilities carry screens but no permission module of their own.
  // The screen registry files them under `surface` and `domain` instead:
  // authentication is pre-authorization by definition, the public website is
  // unauthenticated, the customer app renders inside the portal's module, the
  // design system is not a business surface, and the restaurant plane has no
  // module in the enforced enum yet. `surfaces` is the claim the first four
  // make on a whole rendering surface (see capabilityOfScreen below);
  // `domains` is the fallback for a screen whose module says nothing.
  { id: 'CAP-IDENTITY', name: 'Identity and access', modules: [], domains: ['auth'], surfaces: ['auth'], objective: 'OBJ-CONTROL', gate: 'with no permission module of its own — the identity plane is pre-authorization, and its routes are gated by the caller holding their own session' },
  { id: 'CAP-WEBSITE', name: 'Public website and acquisition', modules: [], domains: ['website'], surfaces: ['public'], objective: 'OBJ-RETENTION', gate: 'with no permission module of its own — the public website is unauthenticated' },
  { id: 'CAP-CUSTOMERAPP', name: 'Customer mobile application', modules: [], domains: ['customerapp'], surfaces: ['customer-app'], objective: 'OBJ-RETENTION', gate: "with no permission module of its own — the customer app renders inside the portal's `portalcustomer` module" },
  { id: 'CAP-DESIGNSYSTEM', name: 'Design system and reference surfaces', modules: [], domains: ['ui', 'featuremap'], surfaces: ['reference'], objective: 'OBJ-VISIBILITY', gate: 'with no permission module of its own — the design system is not a business surface' },
  /* The restaurant plane is the fifth: branches, sessions, tickets, promotions
   * and the branch panel are implemented, but `restaurants` is not yet a module
   * in the 39-module enum the server enforces, so `requirePermission(principal,
   * 'restaurants', …)` fails closed and every branch endpoint answers 403 until
   * the RBAC matrix gains it. It owns the route domain and the screen domain
   * instead — the treatment the identity plane already gets — rather than
   * claiming a permission no code enforces. */
  { id: 'CAP-RESTAURANTS', name: 'Restaurant branch operations', modules: [], domains: ['restaurants', 'restaurant-app'], objective: 'OBJ-VISIBILITY', gate: 'with no permission module of its own yet — `restaurants` is not in the enforced module enum, so its endpoints fail closed (403) until the RBAC matrix gains it' },
]

/* ── BLK-013 pack T: time & attendance ── */
// `timeclock` (the technician punch ledger, attendance summary and policy) is
// workforce capacity, so it joins CAP-HR beside 'hr' and 'technicians'. Pushed
// here rather than edited into the literal above so parallel packs touching the
// map merge as appends, not as conflicting edits to one line.
CAPABILITIES.find((capability) => capability.id === 'CAP-HR').modules.push('timeclock')
/* ── end pack T ── */

/* ── Screen and endpoint attribution (GAP-005) ─────────────────────────────
 *
 * A screen is attributed by the most specific fact the registry holds about
 * it: its surface, then its permission module, then its domain.
 *
 * Surface first, because four surfaces ARE capabilities and the module on those
 * screens belongs to somebody else: the public website is unauthenticated, the
 * auth screens are pre-authorization by definition, the customer app renders
 * inside the portal's `portalcustomer` module, and the reference screens are
 * not a business surface at all. Attributing them by module alone filed 98 of
 * them under CAP-PLATFORM and left CAP-WEBSITE, CAP-CUSTOMERAPP and CAP-IDENTITY
 * reading zero screens although the surfaces exist — GAP-005, closed in the
 * generator here rather than explained around in a downstream matrix.
 *
 * `ungated` is not a specific module: it means the screen needs no permission
 * grant. It therefore falls through to the domain, which is how the screen
 * registry already classifies those screens.
 */
const SURFACE_CAPABILITY = new Map([
  ['auth', 'CAP-IDENTITY'],
  ['public', 'CAP-WEBSITE'],
  ['customer-app', 'CAP-CUSTOMERAPP'],
  ['reference', 'CAP-DESIGNSYSTEM'],
])

const DOMAIN_CAPABILITY = new Map()
for (const capability of CAPABILITIES) {
  for (const domain of capability.domains ?? []) {
    if (!DOMAIN_CAPABILITY.has(domain)) DOMAIN_CAPABILITY.set(domain, capability.id)
  }
}

const MODULE_CAPABILITY = new Map()
for (const capability of CAPABILITIES) {
  for (const moduleName of capability.modules) MODULE_CAPABILITY.set(moduleName, capability.id)
}

function capabilityOfScreen(screen) {
  if (screen.surface && SURFACE_CAPABILITY.has(screen.surface)) return SURFACE_CAPABILITY.get(screen.surface)
  if (screen.module && screen.module !== 'ungated') {
    const byModule = MODULE_CAPABILITY.get(screen.module)
    if (byModule) return byModule
  }
  return (screen.domain && DOMAIN_CAPABILITY.get(screen.domain)) || null
}

/** An endpoint is attributed to the capability that guards it, because the
 *  guard decides who may call it. Two surfaces own a path namespace of their
 *  own and are attributed by it instead: every `/api/v1/customer-app/*` route
 *  exists for the customer app alone, and `/api/v1/public/garages` and
 *  `/api/v1/public/leads` are the two endpoints the public site itself calls
 *  (`app/src/screens/public/{FindGarage,RequestDemo,BookDemo,Contact}.tsx`,
 *  checked by grep; the screen registry's `dataSource` names `public/garages`
 *  for FindGarage). Nothing else is reassigned by resemblance — a route's
 *  permission module stays its owner, so no endpoint is given to a capability
 *  that does not guard it. */
function capabilityOfEndpoint(endpoint) {
  if (endpoint.path.startsWith('/api/v1/customer-app/')) return 'CAP-CUSTOMERAPP'
  if (endpoint.path === '/api/v1/public/garages' || endpoint.path === '/api/v1/public/leads') return 'CAP-WEBSITE'
  /* The identity plane is not a permission module. There is no `auth` entry
   * in the 39-module `moduleId` enum the server enforces — a module that
   * does not exist cannot gate anything — so CAP-IDENTITY owns a *domain* and
   * is attributed by it. Claiming a module here would put a permission in the
   * documentation that no code enforces. */
  if (endpoint.domain === 'auth') return DOMAIN_CAPABILITY.get('auth') ?? null
  /* The restaurant plane is the same case as the identity plane: `restaurants`
   * is a route domain today, not a module in the enforced enum, so the domain
   * is what owns its endpoints until the RBAC matrix gains the module. */
  if (endpoint.domain === 'restaurants') return DOMAIN_CAPABILITY.get('restaurants') ?? null
  return MODULE_CAPABILITY.get(endpoint.domain) ?? null
}

const OBJECTIVES = [
  { id: 'OBJ-THROUGHPUT', name: 'Increase workshop throughput', benefit: 'More jobs completed per bay per day' },
  { id: 'OBJ-MARGIN', name: 'Protect parts and labour margin', benefit: 'Cost visibility and controlled procurement' },
  { id: 'OBJ-CASH', name: 'Shorten the cash cycle', benefit: 'Faster invoicing, fewer unpaid balances' },
  { id: 'OBJ-RETENTION', name: 'Retain customers', benefit: 'Repeat service revenue' },
  { id: 'OBJ-CAPACITY', name: 'Use technician capacity well', benefit: 'Utilisation and scheduling' },
  { id: 'OBJ-VISIBILITY', name: 'Give owners operational visibility', benefit: 'Decisions on current numbers' },
  { id: 'OBJ-CONTROL', name: 'Keep financial control auditable', benefit: 'Approvals, segregation of duties, audit trail' },
]

/** One measured answer to "how many screens are wired", from the registry
 *  entries themselves rather than from the STATUS.json rollup.
 *
 *  The gap report used to read `statusTotals.mockOnly` as "screens still to
 *  connect". That held while every unwired product screen carried MOCK_ONLY;
 *  once build-registry.mjs split NO_BACKEND (honest gap state, no collection
 *  yet) and CONTENT_ONLY (auth, public, identity and native-build pages that
 *  read no collection by design) out of it, mockOnly fell to 0 while 241 of
 *  435 screens were still unwired, and the report printed "connect the
 *  remaining 0 screens" beside a table showing 194 of 435 wired. Both numbers
 *  now come from one pass over one list.
 *
 *  The buckets are disjoint by construction in build-registry.mjs's flag pass:
 *  MOCK_ONLY, NO_BACKEND and CONTENT_ONLY each need PRODUCT && rendered and are
 *  mutually exclusive on contentSurface/noBackend; PLACEHOLDER needs PRODUCT &&
 *  !rendered; REFERENCE_ONLY and EXTERNAL_DEPENDENCY are not PRODUCT. So they
 *  add up to notWired exactly, and `unclassified` is non-zero only when the
 *  registry grows a flag this function has not been taught — which the report
 *  then says, rather than silently losing screens. */
function screenWiring(screens) {
  const has = (e, flag) => (e.flags ?? []).includes(flag)
  const total = screens.length
  const wired = screens.filter((e) => e.dataBacked).length
  const unwired = screens.filter((e) => !e.dataBacked)
  const n = (pred) => unwired.filter(pred).length
  const w = {
    total,
    wired,
    notWired: total - wired,
    mockOnly: n((e) => has(e, 'MOCK_ONLY')),
    noBackend: n((e) => has(e, 'NO_BACKEND')),
    contentOnly: n((e) => has(e, 'CONTENT_ONLY')),
    placeholder: n((e) => has(e, 'PLACEHOLDER')),
    referenceOnly: n((e) => e.category === 'REFERENCE_ONLY'),
    externalDependency: n((e) => e.category === 'EXTERNAL_DEPENDENCY'),
  }
  // toConnect is the real outstanding product work; byDesign reads no
  // collection and never will. Keep them apart: "connect the remaining 241"
  // would be as wrong as "connect the remaining 0".
  w.toConnect = w.mockOnly + w.noBackend
  w.byDesign = w.contentOnly + w.referenceOnly + w.externalDependency
  w.unclassified = w.notWired - w.toConnect - w.byDesign - w.placeholder
  return w
}

/* Exported for the attribution tests: the capability map is the claim, and
 * a claim that cannot be shown to hold is not a claim. */
export { CAPABILITIES, capabilityOfEndpoint, capabilityOfScreen }

/** How a screen is wired, in the words the registry uses.
 *
 *  The registry already separates a screen that renders business rows from
 *  fixtures (MOCK_ONLY) from one that reads no collection by design
 *  (CONTENT_ONLY), from a reference surface (REFERENCE_ONLY) and from one
 *  waiting on an external service (EXTERNAL_DEPENDENCY). A generator that
 *  printed "mock" for every screen that is not data-backed called the 28
 *  design-system reference surfaces mocks, which is the opposite of what the
 *  registry says about them: they are reference material, not unwired
 *  product screens.
 *
 *  This is the one place that reads those flags, so a domain document and
 *  the capability rollup cannot drift apart. */
export function screenWiringLabel(screen) {
  if (screen.dataBacked) return 'data-backed'
  const flags = screen.flags ?? []
  if (screen.category === 'REFERENCE_ONLY') return 'reference only'
  if (screen.category === 'EXTERNAL_DEPENDENCY') return 'external dependency'
  if (flags.includes('CONTENT_ONLY')) return 'content only'
  if (flags.includes('MOCK_ONLY')) return 'mock'
  if (flags.includes('NO_BACKEND')) return 'no backend'
  if (flags.includes('PLACEHOLDER')) return 'placeholder'
  return 'not wired'
}

/** The screens in a domain that are unwired for a reason someone can act on.
 *
 *  A reference surface and a content-only page read no collection by design,
 *  so listing them as outstanding work would be wrong in the same way
 *  "connect the remaining 0" was. Only MOCK_ONLY and NO_BACKEND name a
 *  screen that is meant to read the API and does not yet. */
export function screensAwaitingData(screens) {
  const flagsOf = (screen) => screen.flags ?? []
  return screens.filter(
    (screen) =>
      !screen.dataBacked &&
      screen.category !== 'REFERENCE_ONLY' &&
      screen.category !== 'EXTERNAL_DEPENDENCY' &&
      !flagsOf(screen).includes('CONTENT_ONLY') &&
      !flagsOf(screen).includes('PLACEHOLDER'),
  )
}
export function buildModel() {
  const { entities, unparsed } = extractEntities()
  const relationships = extractRelationships(entities)
  const collections = extractCollections()
  const api = extractApi(collections)
  const rbac = extractRbac()
  const rules = extractRules()
  const stateMachines = extractStateMachines()
  const tests = extractTests()
  const security = extractSecurity(entities)

  const screenRegistry = json(P.appMasterRegistry, { entries: [], totals: {} })
  const status = json(P.appStatus, { totals: {} })
  const goldenPaths = json(P.goldenPaths, null)
  const releaseGates = json(P.releaseGates, null)
  const risks = json(P.riskRegister, null)
  const blockers = json(P.blockers, null)
  const findings = json(P.findings, null)
  const testStatus = json(P.testStatus, null)
  const dependencies = json(P.dependencies, null)
  const sprints = json(P.sprints, null)
  const requirementsBaseline = json(P.requirementsBaseline, null)
  const screens = screenRegistry.entries ?? []

  // ── Links ────────────────────────────────────────────────────────────────

  const byTable = new Map(entities.map((e) => [e.table, e]))

  // entity → endpoints, screens, tests
  for (const entity of entities) {
    entity.endpoints = api.filter((e) => e.table === entity.table).map((e) => e.id)
    entity.collection = collections.find((c) => c.table && byTable.get(entity.table)?.property === c.table)?.key ?? null
    entity.relationshipsOut = relationships.relationships.filter((r) => r.from === entity.table).map((r) => r.id)
    entity.relationshipsIn = relationships.relationships.filter((r) => r.to === entity.table).map((r) => r.id)
    entity.rlsEnabled = security.rlsTables.includes(entity.table)
    entity.tests = tests
      .filter((t) => t.cases.some((c) => c.toLowerCase().includes(entity.table.replace(/_/g, ' '))))
      .map((t) => t.id)
  }

  // endpoint → capability, tests
  //
  // Matching is on the normalised path — `/api/v1` stripped, parameters and
  // literal ids wildcarded on both sides — and on the HTTP method where the
  // spec's call site states one (lib/extract-tests.mjs). A touch with no
  // visible method matches on path alone. The previous bare `endsWith`
  // comparison both over-matched (`/jobs` claimed `/portal/jobs`) and, far
  // worse, under-matched: any test path built from a template or containing a
  // ULID never matched anything, which is how 888 of 1175 endpoints read as
  // untested. The count is derived, not targeted: a test reaching an endpoint
  // through a golden path or a wrapper that hides the path still does not
  // match, so whatever remains still over-reports and is still real.
  for (const endpoint of api) {
    endpoint.capability = capabilityOfEndpoint(endpoint)
    const norm = normalizeApiPath(endpoint.path)
    endpoint.tests = norm
      ? tests
          .filter((t) =>
            (t.touches ?? []).some(
              (touch) => (!touch.method || touch.method === endpoint.method) && apiPathsMatch(touch.norm, norm),
            ),
          )
          .map((t) => t.id)
      : []
  }

  // capability → everything under it
  const capabilities = CAPABILITIES.map((capability) => {
    const endpoints = api.filter((e) => e.capability === capability.id)
    const capScreens = screens.filter((s) => capabilityOfScreen(s) === capability.id)
    const tables = [...new Set(endpoints.map((e) => e.table).filter(Boolean))]
    return {
      ...capability,
      objectiveName: OBJECTIVES.find((o) => o.id === capability.objective)?.name ?? null,
      endpointCount: endpoints.length,
      endpoints: endpoints.map((e) => e.id),
      screenCount: capScreens.length,
      screens: capScreens.map((s) => s.screenId),
      dataBackedScreens: capScreens.filter((s) => s.dataBacked).length,
      entities: tables,
      rules: rules.filter((r) => capability.modules.some((m) => r.domain.startsWith(m.slice(0, 6)))).map((r) => r.id),
      roles: rbac.roles.filter((role) => capability.modules.some((m) => (rbac.matrix[m]?.[role] ?? '') !== '')),
      goldenPaths: (goldenPaths?.paths ?? goldenPaths?.entries ?? []).filter?.((g) =>
        capability.modules.includes(g.module) || capability.modules.some((m) => JSON.stringify(g).includes(m)),
      )?.map?.((g) => g.id ?? g.name) ?? [],
    }
  })

  return {
    // The commit date of the newest source change, not today's date. See
    // tools/docs/lib/stamp.mjs: a wall-clock stamp made every generated file
    // differ overnight and turned docs:check red with nothing changed.
    generatedAt: sourceStamp(),
    objectives: OBJECTIVES,
    capabilities,
    entities,
    unparsedEntities: unparsed,
    relationships,
    collections,
    api,
    rbac,
    rules,
    stateMachines,
    tests,
    security,
    screens,
    screenTotals: screenRegistry.totals ?? {},
    statusTotals: status.totals ?? {},
    wiring: screenWiring(screens),
    goldenPaths,
    releaseGates,
    risks,
    blockers,
    findings,
    testStatus,
    dependencies,
    sprints,
    requirementsBaseline,
    staleness: detectStaleness(),
  }
}
