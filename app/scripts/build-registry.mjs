/** Builds the master capability registry — the authoritative release inventory.
 *
 *  Everything here is *discovered*, never transcribed. Screen counts in plans and
 *  READMEs are dated snapshots; this file is what the release gates, the route
 *  tests and the follow-up deck actually read. If a hand-written total ever
 *  disagrees with this output, the total is stale.
 *
 *      node scripts/build-registry.mjs
 *
 *  Emits:
 *    project-control/MASTER_REGISTRY.json      the full inventory
 *    project-control/STATUS.json               rollups per surface, module, agent
 *    project-control/TEST_STATUS.json          suite coverage derived from the specs
 *    project-control/BLOCKERS.json             computed blockers (flags that gate release)
 *    project-control/tracker/tracker-data.json dataset for the follow-up deck
 *    src/data/generated/master-registry.ts     typed export the app routes/tests read
 *    docs/SALIS_AUTO_MASTER_MATRIX.md          the per-capability matrix
 *    docs/MASTER_SCOPE_REGISTRY.md             inventory by surface
 *    docs/MASTER_GAP_REPORT.md                 what is missing, by severity
 *    docs/MASTER_RBAC_MATRIX.md                the live 14 x 28 matrix
 *    docs/MASTER_DEPENDENCY_GRAPH.md           wave/group dependency order
 *    docs/MASTER_AGENT_OWNERSHIP.md            path globs per agent
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { recordKeys, scanFile } from './lib/i18n-scan.mjs'
import { AUTH_ENDPOINT_CALLS, AUTH_WRITE_ONLY_SOURCES } from './lib/auth-endpoints.mjs'
import { arabicStateFrom, layoutFacts } from './lib/screen-facts.mjs'
import { routedShells } from './lib/route-shells.mjs'
import { ROUTE_REDIRECTS } from './lib/route-redirects.mjs'
import { computeI18nCoverage, renderI18nCoverage } from './lib/i18n-coverage.mjs'
import { passesScreenFrameQuery, passesTableLoading } from './lib/jsx-props.mjs'
import {
  contentOnlyLadder, contentOnlyLoadState, fetchesData, mayCarryContentOnly,
} from './lib/content-only.mjs'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const REPO = path.resolve(APP, '..')
const PROJECT = path.join(REPO, 'project')
const CONTROL = path.join(REPO, 'project-control')
const DOCS = path.join(REPO, 'docs')

const read = (p) => fs.readFileSync(p, 'utf8')
const readApp = (rel) => read(path.join(APP, rel))
/** The three shapes the date stamp is written in. Each captures the date, so
 *  the same list both locates a stamp and bounds what may be masked out of it. */
const STAMP_PATTERNS = [
  /"generatedAt":\s*"(\d{4}-\d{2}-\d{2})"/,
  /REGISTRY_GENERATED_AT = '(\d{4}-\d{2}-\d{2})'/,
  /build-registry\.mjs on (\d{4}-\d{2}-\d{2})/,
]

/** Replaces the date *inside each stamp* with a fixed placeholder, leaving any
 *  other date in the file alone. Anchoring to the stamp shapes rather than
 *  replacing the bare date value matters both ways: a data field that happens
 *  to hold the old stamp's date must not be masked away (that would hide real
 *  drift), and one holding a date the stamp has since moved past must not be
 *  left unmasked on one side only (that would put the churn back). */
const maskStamps = (text) =>
  STAMP_PATTERNS.reduce((t, re) => t.replace(re, (m, d) => m.replace(d, '0000-00-00')), text)

/** A checkout's line endings are the reader's, not the generator's: git's
 *  Windows default hands back CRLF for blobs stored as LF. Comparing raw would
 *  make every file differ on those machines and defeat the guard entirely. */
const normalise = (text) => text.replace(/\r\n/g, '\n')

/** Writes only when something other than the date changed, and reports whether
 *  it did — `null` for a file left alone.
 *
 *  Every generated file carries `generatedAt`, so a regeneration on a later day
 *  rewrote all twelve of them with one line different and nothing else. CI's
 *  "registry is current" step is a `git diff --exit-code`, so that turned a
 *  content check into a calendar check — red on any run dated after the last
 *  regeneration, for a diff of twelve identical date lines.
 *
 *  Deriving the stamp from the last commit rather than the wall clock narrowed
 *  it but did not close it: the stamp then moves on *every* commit, including
 *  the ones that touch nothing this script reads, so an unrelated commit a day
 *  later still reddened the step. Filtering `git log` by input path would fix
 *  that locally and break it on CI, where `actions/checkout` clones to depth 1
 *  and there is no history to filter.
 *
 *  So the guard is content, not history, and needs neither. Compare the new
 *  body against the old with the stamps masked out: identical means only the
 *  date moved, and the file on disk is left exactly as it is. The stamp
 *  therefore records when the content last changed, which is what a reader
 *  wants from it anyway, and regeneration is idempotent everywhere — shallow
 *  clone, deep clone, CRLF checkout, or no git at all. */
const write = (abs, body) => {
  if (fs.existsSync(abs)) {
    const prev = fs.readFileSync(abs, 'utf8')
    if (normalise(maskStamps(prev)) === normalise(maskStamps(body))) return null
  }
  fs.mkdirSync(path.dirname(abs), { recursive: true })
  fs.writeFileSync(abs, body)
  return path.relative(REPO, abs).split(path.sep).join('/')
}
/** Generated `.ts` files are JSON literals after the `= `, so this is exact
 *  rather than a regex approximation of the same thing. */
const literal = (rel) => {
  const s = readApp(rel)
  const i = s.indexOf('= [') >= 0 ? s.indexOf('= [') : s.indexOf('= {')
  const open = s[i + 2]
  const close = open === '[' ? s.lastIndexOf(']') : s.lastIndexOf('}')
  return JSON.parse(s.slice(i + 2, close + 1))
}

/** `screens.ts` is ported from the design bundle's own document set, which has
 *  listed the same screen under two source documents at least once
 *  (`DeclinedJobs`, byte-identical both times) — a duplicate entry the port
 *  script does not currently catch. Left alone, every consumer of the
 *  registry double-counts that one screen: its capability count, its e2e
 *  route sweep (a duplicate Playwright test title is a hard collection
 *  error), `smoke.mjs`'s crawl. First occurrence wins; a genuine future
 *  divergence between two same-name entries would still be silently resolved
 *  this way, so `tests/unit/generated-tables.test.ts`-style coverage on this
 *  file is the right place to catch that, not this function. */
function dedupeByName(screens) {
  const seen = new Map()
  for (const s of screens) if (!seen.has(s.name)) seen.set(s.name, s)
  return [...seen.values()]
}

// ── sources ──────────────────────────────────────────────────────────────────

const SCREENS = dedupeByName(literal('src/data/generated/screens.ts'))
// `spec-screens.ts` carries only the routing fields (the entry-chunk split in
// check-bundle.mjs); the prose — purpose, roles, group, screenshot — lives in
// `spec-screen-details.ts`. The registry wants the whole record, so merge the
// two back together here, keyed by spec id.
const SPEC_SCREEN_DETAILS = literal('src/data/generated/spec-screen-details.ts')
const SPEC_SCREENS = literal('src/data/generated/spec-screens.ts').map((s) => ({
  ...s,
  ...(SPEC_SCREEN_DETAILS[s.id] ?? {}),
}))
const NAV = literal('src/data/generated/nav.ts')
const rbacSrc = readApp('src/data/generated/rbac.ts')
const pickObject = (src, name) => {
  const start = src.indexOf(`export const ${name}`)
  const brace = src.indexOf('{', start)
  let depth = 0
  for (let i = brace; i < src.length; i++) {
    if (src[i] === '{') depth++
    else if (src[i] === '}' && --depth === 0) {
      /* A generated file may carry a `//` note inside the literal — a task
       * explaining why a screen sits in a module — and `JSON.parse` refuses
       * one. The note is documentation, not data, so full-line comments are
       * dropped before parsing. Only whole lines: a trailing `//` could sit
       * inside a string value, and stripping that would change the data. */
      const literal = src
        .slice(brace, i + 1)
        .split('\n')
        .filter((line) => !line.trim().startsWith('//'))
        .join('\n')
      return JSON.parse(literal)
    }
  }
  throw new Error(`could not read ${name}`)
}
const PERMS = pickObject(rbacSrc, 'PERMS')
const SCREEN_MODULE = pickObject(rbacSrc, 'SCREEN_MODULE')
const ROLES = JSON.parse(rbacSrc.slice(rbacSrc.indexOf('['), rbacSrc.indexOf('\n]') + 2))
/** Careful: the declaration is `readonly string[] = [...]`, so the first `]`
 *  after the name belongs to the *type*, not the array. Slicing to it yields an
 *  empty list and silently mis-flags every ungated screen. Find the `[` that
 *  follows the `=` instead. */
const ungatedStart = rbacSrc.indexOf('[', rbacSrc.indexOf('=', rbacSrc.indexOf('RBAC_UNGATED')))
const UNGATED = JSON.parse(rbacSrc.slice(ungatedStart, rbacSrc.indexOf(']', ungatedStart) + 1))

const routesSrc = readApp('src/routes/index.tsx')
/** The route table renders a feature-map screen through a lazy boundary, so the
 *  element that reads a `def` lives one file over. Both are the route table as
 *  far as this script is concerned — see KIT_COMPONENT. */
const featureRouteSrc = readApp('src/routes/FeatureScreenRoute.tsx')
/** The chrome the router actually gives each screen, read from the route table
 *  rather than guessed from the screen's name. See `lib/route-shells.mjs`. */
const ROUTED_SHELLS = routedShells(routesSrc + '\n' + readApp('src/routes/partnerPortals.tsx'))
/** `definitions.ts` is a barrel: the rows live in per-domain slices under
 *  `definitions/`, concatenated back in order. KIT_ROUTES scans route text, so
 *  read the barrel and every slice — a route in a slice is still a kit route. */
const FEATURE_DEFS_DIR = 'src/screens/feature/definitions'
const featureDefsSrc = [
  readApp('src/screens/feature/definitions.ts'),
  /* The slices are optional: until the split lands the barrel is the whole file. */
  ...(fs.existsSync(path.join(APP, FEATURE_DEFS_DIR)) ? fs.readdirSync(path.join(APP, FEATURE_DEFS_DIR)) : [])
    .filter((name) => name.endsWith('.ts'))
    .sort()
    .map((name) => readApp(`${FEATURE_DEFS_DIR}/${name}`)),
].join('\n')
const smokeSrc = readApp('scripts/smoke.mjs')

/** The 23 golden paths, and what the runner last measured them to be.
 *
 *  The plan names them; `scripts/golden-paths.mjs` runs journeys against them
 *  and writes `GOLDEN_PATHS.json`. Nothing here counts a path as anything —
 *  read it from the run record or say it has not been measured. The deck used
 *  to hold this as `ov.gp`, a checkbox in one browser's localStorage, which is
 *  why "0/23" could never move for any reason to do with the product.
 *
 *  An absent file is *not* zero passing: it is unknown, and `null` is how that
 *  is carried through the rollups. Twenty-three unwritten is the honest read of
 *  a run that has never happened. */
const GOLDEN_PATH_NAMES = JSON.parse(read(path.join(CONTROL, 'tracker/plan-structure.json'))).goldenPaths ?? []
const goldenRun = (() => {
  const file = path.join(CONTROL, 'GOLDEN_PATHS.json')
  if (!fs.existsSync(file)) return null
  try {
    const run = JSON.parse(read(file))
    return Array.isArray(run?.paths) ? run : null
  } catch (_) {
    return null // unreadable is unmeasured, never green
  }
})()
const goldenWith = (status) => (goldenRun ? goldenRun.paths.filter((p) => p.status === status) : [])
const goldenPassing = goldenRun ? goldenWith('PASSING').length : null
const goldenFailing = goldenRun ? goldenWith('FAILING').length : null
const goldenUnwritten = goldenRun ? goldenWith('UNWRITTEN').length : GOLDEN_PATH_NAMES.length

/** Which screens are wired to a real component. Read from the lookup tables
 *  rather than guessed from files, so a component that exists but reaches no
 *  route is still counted as missing — which is what it is. */
function screensIn(src, tableName) {
  const start = src.indexOf(`const ${tableName}`)
  if (start < 0) return new Set()
  const brace = src.indexOf('{', start)
  let depth = 0, end = brace
  for (let i = brace; i < src.length; i++) {
    if (src[i] === '{') depth++
    else if (src[i] === '}' && --depth === 0) { end = i; break }
  }
  const body = src.slice(brace + 1, end)
  const names = new Set()
  // Quoted keys — `'CustomerApp.Home': X`. A quoted string followed by a colon
  // is unambiguously a key, so no line anchor is needed; that anchor was the bug.
  for (const m of body.matchAll(/'([^']+)'\s*:/g)) names.add(m[1])
  // Shorthand or identifier keys — `JobCardDetail`. Neither a leading newline
  // nor a trailing comma may be required: `= { JobCardDetail }` on one line, and
  // a final entry with no trailing comma, must both count. Both forms are exactly
  // what the barrel template and the agent briefs demonstrate, and dropping them
  // miscounts a built screen as a placeholder — the §A1 failure this file exists
  // to prevent. Over-matching a value identifier (the `X` in `Name: X`) is
  // harmless: the set is only ever queried by real screen names, which a value is
  // not, so a false member is inert.
  for (const m of body.matchAll(/([A-Z][\w]*)\s*(?=[,:}\n]|$)/g)) names.add(m[1])
  return names
}

/** The per-domain barrels under `src/screens/domains/`.
 *
 *  W2 runs ten domain agents at once, and the three tables in routes/index.tsx
 *  were the file all ten of them would have had to edit — the exact contention
 *  DEPENDENCIES.json names as the worst failure mode. Each domain now declares
 *  its screens in a barrel nobody else touches. This has to read them too, or
 *  every screen the wave builds would be invisible here and the registry would
 *  under-report the product for the whole wave. */
function domainScreens() {
  const dir = path.join(APP, 'src/screens/domains')
  if (!fs.existsSync(dir)) return new Set()
  const names = new Set()
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.ts') && !file.endsWith('.tsx')) continue
    for (const n of screensIn(read(path.join(dir, file)), 'SCREENS')) names.add(n)
  }
  return names
}

const IMPL = {
  public: screensIn(routesSrc, 'PUBLIC_SCREENS'),
  app: screensIn(routesSrc, 'APP_SCREENS'),
  customerApp: screensIn(routesSrc, 'CUSTOMER_APP_SCREENS'),
  // F-024: split out of APP_SCREENS so these two could carry PortalShell
  // without moving that whole map's default shell — a fourth named block,
  // same shape as the three above it.
  procurementPortal: screensIn(routesSrc, 'PROCUREMENT_PORTAL_SCREENS'),
  domains: domainScreens(),
}
/** Routed screens that neither `screens.ts` nor `spec-screens.ts` lists.
 *
 *  Those two generated tables are where an entry comes from, so a screen routed
 *  by hand in `routes/index.tsx` was invisible here and to every gate that reads
 *  the registry (`check-design-coverage` first). Two shapes exist:
 *
 *    FLOOR_ROUTES = [{ name, path }]            staff screens behind RequireAccess
 *    <Route path="/x" element={<Comp />} />     public, ungated: a token link or
 *                                               a lobby display, no session
 *
 *  A `<Route>` that only redirects is not a screen, and one that wraps another
 *  screen's `RequireAccess` (the print views) is a view of that screen, so it
 *  is covered by that screen's entry; the assertion below checks it exists. */
const ROUTE_LITERALS = (() => {
  /* Every `const X_ROUTES = [{ name, path }, …] as const` table, not only
   * FLOOR_ROUTES: the finance, fleet & insurance, settings & HR and parts-flow
   * tables are the same shape, routed the same way behind RequireAccess. A
   * table of bare path strings (INBOX_ROUTES, the RETIRED_* redirects) has no
   * `name:` and matches nothing. */
  const floor = []
  /* The fleet flow keeps its table beside its lazy entries (fleetFlowRoutes.tsx):
   * routes/index.tsx sits at its size limit. */
  for (const src of [routesSrc, readApp('src/routes/fleetFlowRoutes.tsx'), readApp('src/routes/partnerPortals.tsx')]) {
    for (const table of src.matchAll(/const [A-Z_]+_ROUTES = \[/g)) {
      const block = src.slice(table.index, src.indexOf('] as const', table.index))
      for (const m of block.matchAll(/\{\s*name:\s*'([^']+)',\s*path:\s*'([^']+)'\s*\}/g)) {
        floor.push({ name: m[1], route: m[2], kind: 'floor' })
      }
    }
  }
  const direct = []
  const tags = [...routesSrc.matchAll(/<Route\s+path="(\/[^"]*)"/g)]
  tags.forEach((m, i) => {
    const chunk = routesSrc.slice(m.index, tags[i + 1]?.index ?? routesSrc.length)
    const route = m[1]
    if (route === '/' || /<Navigate\b/.test(chunk.slice(0, chunk.indexOf('/>') + 2))) return
    const view = /<RequireAccess\s+screen="([^"]+)"/.exec(chunk.slice(0, 300))
    if (view) return direct.push({ name: view[1], route, kind: 'view' })
    const comp = /element=\{\s*<([A-Z][\w]*)/.exec(chunk)
    if (comp) direct.push({ name: comp[1], route, kind: 'public' })
  })
  return [...floor, ...direct]
})()
/** The routed-only screens, shaped like a `screens.ts` row so the loop below
 *  builds them the way it builds every other screen. `built` is true by
 *  construction: a route that renders a component is not a placeholder. */
const ROUTED_ONLY = ROUTE_LITERALS.filter((r) => r.kind !== 'view')
  /* A route with a `:param` (`/parts/:id`, `/goods-receipt/:poId`) is left
   * out for now: the axe inventory, tablet and Arabic sweeps walk registry
   * routes literally and skip any with a `:`, so such an entry could never be
   * verified and would sit in the UX ratchet as a permanent gap. Registering
   * them waits on those sweeps learning a sample value per parameter. */
  .filter((r) => !r.route.includes(':'))
  .filter((r) => !SCREENS.some((s) => s.name === r.name || s.route === r.route))
  .filter((r) => !SPEC_SCREENS.some((s) => s.name === r.name || s.route === r.route))
  .map((r) => ({
    name: r.name,
    route: r.route,
    routedOnly: r.kind,
    purpose: r.kind === 'public'
      ? 'Routed with no session: reached from a link or a display, ungated by design.'
      : 'Staff screen routed from a `*_ROUTES` table in routes/index.tsx; it has no design or feature-map entry.',
    hasMobile: false,
  }))
const KIT_ROUTES = new Set([...featureDefsSrc.matchAll(/route: '([^']+)'/g)].map((m) => m[1]))
/** Route coverage moved into the smoke runner itself: it reads this registry and
 *  checks every entry, so grepping it for route literals now matches nothing.
 *  Two distinct facts are worth tracking separately — that a route is visited at
 *  all, and that something specific is asserted about what it renders. A visit
 *  with no assertion is the weakest possible test, and counting it as coverage
 *  is how a suite comes to look thorough while proving very little. */
const SMOKE_READS_REGISTRY = /master-registry/.test(smokeSrc)
const SMOKE_CONTENT_ROUTES = new Set(
  [...smokeSrc.matchAll(/^\s*'([^']+)':\s*['"]/gm)].map((m) => m[1]).filter((r) => r.startsWith('/'))
)
const NAV_SCREENS = new Set(
  NAV.flatMap((g) => g.items ?? []).map((i) => i.screen).filter(Boolean)
)

/** The design bundle on disk — the check against a SCREEN_MAP that fell behind. */
const designFiles = fs.existsSync(PROJECT)
  ? fs.readdirSync(PROJECT).filter((f) => f.endsWith('.dc.html'))
  : []
const designDesktop = new Set(designFiles.filter((f) => !f.includes('.Mobile.')).map((f) => f.replace('.dc.html', '')))
const designMobile = new Set(designFiles.filter((f) => f.includes('.Mobile.')).map((f) => f.replace('.Mobile.dc.html', '')))

/** Screens built against the workshop-flow artboards rather than the older
 *  flat bundle in `project/`.
 *
 *  Read from a list rather than from what is on disk, and that is the whole
 *  point: `project/workshop-flow/` already holds all 291 boards, so "a new
 *  board exists" is true for every screen and would mark the entire port
 *  finished on day one. Being on this list means somebody built the screen
 *  against that board. `check-design-coverage.mjs` reads the registry rather
 *  than this file and still demands the RBAC module, the four states and the
 *  four-quadrant sweep, so listing a screen early cannot make it pass. */
const WORKSHOP_FLOW = path.join(PROJECT, 'workshop-flow')
const PORTED_FILE = path.join(REPO, 'project-control/design-port/PORTED.json')
const ported = new Set(
  fs.existsSync(PORTED_FILE)
    ? (JSON.parse(fs.readFileSync(PORTED_FILE, 'utf8')).screens ?? [])
    : []
)

/** The canvas's name for a screen the registry calls something else. The
 *  Dashboard's desktop boards are `Main{,.Dark}.dc.html` while its phone
 *  boards are `Dashboard.Mobile{,.Dark}.dc.html`.
 *
 *  The workshop flow's stage screens are the other case: drawn as `CheckIn`,
 *  `Inspection`, `Estimate`, `QualityCheck` and `Delivery`, registered as
 *  `WorkshopCheckIn` and friends. Entries are added as the port reaches each
 *  screen — `check-design-coverage.mjs` carries the same pairing in its own
 *  `REGISTRY_ALIAS`, pointing the other way, because that script asks "which
 *  registry entry is this board's?" and this one asks "which board is this
 *  entry's?".
 *
 *  Deliberately explicit rather than a `Workshop` prefix rule: `KioskCheckIn`
 *  is also a check-in screen and is not this one. */
const CANVAS_NAME = new Map([
  ['Dashboard', 'Main'],
  ['WorkshopCheckIn', 'CheckIn'],
  ['WorkshopInspection', 'Inspection'],
  ['WorkshopEstimate', 'Estimate'],
  // Workshop flow · appointments. BookAppointment needs no pair: the screen
  // takes the canvas name.
  ['AppointmentCalendar', 'AppointmentsCalendar'],
  ['CallCenter', 'CallScreen'],
  ['Reception-Queue', 'Arrivals'],
  // Settled by reading boards against screens, PLAN.md §2 class C resolved.
  // Inert until the screen is in PORTED.json: `isPorted` is the only reader.
  ['ApprovalInbox', 'Approvals'],
  ['FleetContract', 'FleetAccount'],
  // The technician knowledge base is the repair-guide board: its library, torque, time and code are real.
  ['TechnicianKB', 'RepairGuide'],
  // The template half of the vehicle checklist is the inspection-templates board.
  ['Vehicle-Checklist', 'InspectionTemplates'],
  ['Accounts-Receivable', 'Receivables'],
  ['Service-Bay-Dashboard', 'TechBoard'],
  ['Technician-Portal-My-Jobs', 'TechMyJobs'],
  ['Technician-Management', 'TechnicianProfile'],
  ['CustomerApp.ServiceTracking', 'CustomerJob'],
  ['CustomerApp.Home', 'CustomerHome'],
  ['CustomerApp.Orders', 'CustomerPay'],
  ['CustomerPortal.Booking', 'CustomerBooking'],
  ['EstimateApproval', 'CustomerEstimate'],
  ['PartsNetwork.Quotations', 'PartsQuotes'],
  ['PartsNetwork.SendRequest', 'PartsRequest'],
  ['SalesReports', 'RevenueReport'],
  ['Staff-Scheduling', 'ShiftRoster'],
  ['Accounts-Payable', 'SupplierBills'],
  ['Quote-New', 'QuoteNew'],
  ['Templates', 'SettingsTemplates'],
  ['WorkshopQC', 'QualityCheck'],
  ['ZATCA-Settings', 'SettingsZatca'],
  ['Settings', 'SettingsHome'],
  ['Leave-Requests', 'LeaveRequests'],
  ['Staff-Directory', 'Staff'],
  ['BankReconciliation', 'BankRecon'],
  ['Customer-Reviews-Ratings', 'Reviews'],
  ['Payroll-Management', 'PayrollPrep'],
  ['WorkshopDelivery', 'Delivery'],
  ['Profit-Analysis', 'ProfitLoss'],
  ['Insurance-Claims', 'Claims'],
  ['Claim-Settlement', 'ClaimSettlement'],
  // The staff-side profile (Sidebar active="customers"), not CustomerApp.Profile.
  ['CustomerDetail', 'CustomerProfile'],
  ['VehicleDetail', 'VehicleProfile'],
  ['Report-Export', 'ReportExport'],
  // The auth flow's three boards: sign-in, the one-time code, first-run setup.
  ['Login', 'SignIn'],
  ['OTPVerification', 'VerifyCode'],
  ['Onboarding', 'WorkshopSetup'],
  ['Daily-Close', 'DailyClose'],
  ['Reports', 'ReportsHome'],
  ['Part-Detail', 'PartDetail'],
  ['Goods-Receipt', 'GoodsReceipt'],
  ['Notification-Settings', 'NotificationSettings'],
  ['RolesPermissions', 'SettingsRoles'],
  ['Chat', 'Inbox'],
])

const isPorted = (name) => ported.has(name) || ported.has(CANVAS_NAME.get(name))

/** That screen's workshop-flow board, trying both stems, or null if the file
 *  is not there. Checked against the filesystem so a rename in the canvas
 *  surfaces as a missing source rather than a path that resolves to nothing. */
function flowBoard(name, suffix) {
  for (const stem of [name, CANVAS_NAME.get(name)]) {
    if (!stem) continue
    const file = `${stem}${suffix}.dc.html`
    if (fs.existsSync(path.join(WORKSHOP_FLOW, file))) return `project/workshop-flow/${file}`
  }
  return null
}

/** `[registryName, componentName]` for every screen the app declares.
 *
 *  A declaration maps the registry's name for a screen onto the component that
 *  renders it — `'General-Ledger': GeneralLedger` — and the two are spelled
 *  differently on purpose: the registry name comes from the spec, the component
 *  name is a JS identifier. Anything that detects a fact by reading a component
 *  therefore has to come back through this table, or it reports on a name the
 *  registry never asks about.
 *
 *  Three shapes, because the app uses three. Domain barrels declare a screen
 *  bare (`'General-Ledger': GeneralLedger`) or as an object naming a shell
 *  beside the component; the route table declares one as
 *  `lazyNamed(() => import(…), 'ExportName')`. Each shape missed is a block of
 *  the registry that reads as a gap because nothing looked, not because
 *  anything is wrong with the screen — the route-table shape alone accounted
 *  for all nineteen CustomerApp / PartsNetwork entries.
 *
 *  The key charset is `[\w.-]`, not `\w`: over half the registry is
 *  hyphenated — 205 of 424 entries — and a word class stops at the first
 *  hyphen, so those keys matched a fragment or nothing, silently capping every
 *  detector that reads this table. */
const BARREL_ALIASES = (() => {
  const pairs = []
  const OBJECT_FORM = /['"]?([\w.-]+?)['"]?\s*:\s*\{\s*component\s*:\s*(\w+)/g
  //  ScreenName: wrapper(ImportedName)   or   ScreenName: ImportedName,
  const BARE_FORM = /['"]?([\w.-]+?)['"]?\s*:\s*(?:\w+\()?\s*([A-Z]\w*)\s*\)?\s*[,}]/g
  //  ScreenName: lazyNamed(() => import('@/screens/…'), 'ExportName')
  const LAZY_NAMED = /(?:const\s+)?['"]?([\w.-]+)['"]?\s*[:=]\s*lazyNamed\(\s*\(\)\s*=>\s*import\(\s*'[^']+'\s*\)\s*,\s*'(\w+)'/gs
  const STRUCTURAL = new Set(['component', 'shell'])
  const collect = (src, patterns) => {
    for (const re of patterns) {
      for (const m of src.matchAll(re)) {
        if (STRUCTURAL.has(m[1])) continue
        pairs.push([m[1], m[2]])
      }
    }
  }
  const domainsDir = path.join(APP, 'src/screens/domains')
  if (fs.existsSync(domainsDir)) {
    for (const f of fs.readdirSync(domainsDir).filter((n) => n.endsWith('.ts'))) {
      try {
        collect(fs.readFileSync(path.join(domainsDir, f), 'utf8'), [OBJECT_FORM, BARE_FORM])
      } catch (_) { /* skip unreadable */ }
    }
  }
  collect(routesSrc, [LAZY_NAMED])
  return pairs
})()

/** Screen export -> the component it delegates to, across files.
 *
 *  `NativeAndroid` is eleven lines: it renders `<NativeAppPage build={ANDROID}/>`
 *  and nothing else, because the Android and iOS pages differ only in their
 *  platform's build facts. Every per-file detector below then measured the
 *  wrapper and found nothing — no `t()`, so "not translated"; no `isMobile`, so
 *  "no mobile layout" — and reported two screens as gaps on the strength of
 *  where the code lives rather than what it does.
 *
 *  So a wrapper inherits from what it renders. One level only, and only when
 *  the wrapper mounts exactly one imported local component: that resolves the
 *  delegation case without pretending to be a call graph, which is the same
 *  line `dataBackedScreens` draws for the in-file version of this. A component
 *  that renders two is a composition, not a delegation, and is left alone.
 *
 *  Scoped to local imports — a wrapper around `<Card>` inherits nothing, which
 *  is right: the fact belongs to the screen, not to the primitive. */
const WRAPPER_TARGET = (() => {
  const map = new Map()
  const screensDir = path.join(APP, 'src/screens')
  if (!fs.existsSync(screensDir)) return map
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) { walk(full); continue }
      if (!entry.name.endsWith('.tsx')) continue
      let src
      try { src = fs.readFileSync(full, 'utf8') } catch (_) { continue }

      /* Components imported from another module under src/screens. */
      const imported = new Set()
      for (const m of src.matchAll(/import\s*\{([^}]+)\}\s*from\s*'(\.[^']*|@\/screens\/[^']*)'/g)) {
        for (const spec of m[1].split(',')) {
          const name = spec.trim().replace(/^type\s+/, '').split(/\s+as\s+/).pop()?.trim()
          if (name && /^[A-Z]/.test(name)) imported.add(name)
        }
      }
      if (!imported.size) continue

      const marks = [...src.matchAll(/export\s+(?:default\s+)?function\s+(\w+)/g)]
      for (let i = 0; i < marks.length; i++) {
        const body = src.slice(marks[i].index, i + 1 < marks.length ? marks[i + 1].index : src.length)
        const mounted = [...imported].filter((name) => new RegExp(`<${name}\\b`).test(body))
        if (mounted.length === 1) map.set(marks[i][1], mounted[0])
      }
    }
  }
  walk(screensDir)
  return map
})()

/** Screens whose source file already carries a mobile layout.
 *
 *  This is how the builder upgrades a designed-mobile screen from MISSING → DONE
 *  once an agent has actually wired up the mobile layout.
 *
 *  Three signals count, and all three are the screen's own decision about how
 *  it looks on a phone:
 *
 *   - a `useIsMobile` / `isMobile` branch in the file — the screen renders a
 *     different tree at a narrow width;
 *   - `MobilePageHeader` — the screen brings the mobile page frame itself,
 *     which is the phone's title bar, back button and spacing;
 *   - `useMobileAppBar` — the screen tells the mobile chrome what to put in
 *     its app bar, which is the shell's phone header;
 *   - a responsive breakpoint of its own (`sm:`, `md:`, `lg:`, `xl:`) — the
 *     screen lays itself out for the width it is given, which is what
 *     "responsive" means;
 *   - a narrow frame of its own (`max-w-[480px]` and below) — the page is a
 *     phone page, the estimate approval a customer opens on their phone;
 *   - a mobile card layout (`MobileCardHeader`, `MobileCardRow`) — the
 *     screen renders as a stack of cards on a phone rather than a table;
 *   - the shared `FeatureHeader` / `Section` frame, whose own grid is
 *     responsive (`grid-cols-1 … sm:grid-cols-2 … xl:grid-cols-4`).
 *
 *  The last three were not counted, so the call-centre log, the estimate
 *  approval, the waiting-room board, the shared vehicle history, the
 *  customer LTV analysis and the business heatmaps were reported as
 *  `mobile: 'PARTIAL'` while each of them had a phone layout in front of it.
 *  The screens that use the shell's phone chrome, that lay themselves out for
 *  the width, that are a phone page outright, that render as cards on a phone
 *  or that sit in the shared responsive frame are mobile screens whatever
 *  else they do.
 */
const mobileImplemented = (() => {
  const names = new Set()
  const screensDir = path.join(APP, 'src/screens')
  if (!fs.existsSync(screensDir)) return names
  const MOBILE_SIGNALS = [
    'useIsMobile',
    'isMobile',
    'MobilePageHeader',
    'useMobileAppBar',
    'MobileCardHeader',
    'MobileCardRow',
  ]
  /* A breakpoint of its own, and a frame narrow enough to be a phone's. */
  const RESPONSIVE_BREAKPOINT = /className=[^>]*\b(?:sm|md|lg|xl):/
  const PHONE_FRAME = /max-w-\[(?:4\d0|3\d0|2\d0)px\]/
  /* The shared feature frame, whose grid is responsive on its own. */
  const SHARED_RESPONSIVE_FRAME = /<FeatureHeader\b/
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) { walk(full); continue }
      if (!entry.name.endsWith('.tsx')) continue
      try {
        const src = fs.readFileSync(full, 'utf8')
        const mobile =
          MOBILE_SIGNALS.some((signal) => src.includes(signal)) ||
          RESPONSIVE_BREAKPOINT.test(src) ||
          PHONE_FRAME.test(src) ||
          SHARED_RESPONSIVE_FRAME.test(src)
        if (!mobile) continue
        for (const m of src.matchAll(/export\s+(?:default\s+)?function\s+(\w+)/g)) {
          names.add(m[1])
        }
      } catch (_) { /* skip unreadable */ }
    }
  }
  walk(screensDir)

  // A thin wrapper has no branch of its own; the one it delegates to does.
  for (const [wrapper, target] of WRAPPER_TARGET) {
    if (!names.has(wrapper) && names.has(target)) names.add(wrapper)
  }

  /* Page-frame delegation: a screen whose whole page frame is `OpsPage` has
   * the mobile layout, because OpsKit's own file branches on useIsMobile and
   * renders the MobilePageHeader frame (the same claim Vehicles.tsx makes in
   * its own file). The wrapper rule above cannot see this — a screen body
   * composes many children besides the frame, and that rule deliberately
   * refuses compositions. Mounting the frame is the different signal: the
   * frame decides the page's layout at every width, whatever the body holds.
   * OpsPage is listed by name rather than by scanning for "any component from
   * a useIsMobile file", which would credit a screen for mounting one small
   * mobile-aware widget while its page stayed desktop-only. */
  const screensMountingOpsPage = (() => {
    const mounted = new Set()
    const walk2 = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) { walk2(full); continue }
        if (!entry.name.endsWith('.tsx')) continue
        try {
          const src = fs.readFileSync(full, 'utf8')
          if (!/<OpsPage\b/.test(src)) continue
          for (const m of src.matchAll(/export\s+(?:default\s+)?function\s+(\w+)/g)) {
            mounted.add(m[1])
          }
        } catch (_) { /* skip unreadable */ }
      }
    }
    walk2(screensDir)
    return mounted
  })()
  if (names.has('OpsPage')) for (const name of screensMountingOpsPage) names.add(name)

  /* Mobile-frame delegation, the same rule for the customer app.
   *
   * `CustomerAppShell` is a 430px phone frame with its own header and a
   * five-tab bottom bar (`data-shell-frame`, `max-w-[430px]`). A screen
   * rendered inside it is a phone screen by construction: there is no wider
   * layout to build and no desktop variant to branch on. The customer-app
   * screens — Wallet, Marketplace, Loans — were reported as `mobile:
   * 'PARTIAL'` for the want of a `useIsMobile` branch their file does not
   * need, because the shell decides the width for them.
   *
   * The set is taken from the router's own table
   * (`asDomain(CUSTOMER_APP_SCREENS, CustomerAppShell)` in
   * `src/routes/index.tsx`), not from the screens' own sources: a screen's
   * file never mentions the shell it is rendered in, so the frame cannot be
   * detected by mounting it. The names are the ones the route table gives
   * that frame. */
  const MOBILE_FRAME_SCREENS = new Set([
    'CustomerAppHome', 'CustomerAppGarage', 'CustomerAppAppointments',
    'CustomerAppServiceTracking', 'CustomerAppWallet', 'CustomerAppOrders',
    'CustomerAppMarketplace', 'CustomerAppNotifications', 'CustomerAppInsurance',
    'CustomerAppLoans', 'CustomerAppProfile',
    'NativeAndroid', 'NativeIOS',
  ])
  for (const name of MOBILE_FRAME_SCREENS) names.add(name)

  // Also resolve domain barrel aliases: a barrel maps ScreenName → ImportedComponent,
  // so if the ImportedComponent is in our set, the ScreenName should be too.
  for (const [screenName, componentName] of BARREL_ALIASES) {
    if (names.has(componentName)) names.add(screenName)
  }

  return names
})()

/** Component names this file imports from a relative path (`./config/TaxesConfig`,
 *  `../shared/Panel`): the screen's own building blocks, as opposed to the
 *  shared kit under `@/components`. */
const relativeImports = (src) => {
  const names = new Set()
  for (const m of src.matchAll(/import\s+\{([^}]*)\}\s*from\s*['"]\.\.?\/[^'"]*['"]/g)) {
    for (const clause of m[1].split(',')) {
      if (/^\s*type\s/.test(clause)) continue
      const local = clause.trim().split(/\s+as\s+/)
      const name = (local[1] ?? local[0]).trim()
      if (/^[A-Z]/.test(name)) names.add(name)
    }
  }
  return names
}

/** Screens whose source file imports Loading / ErrorState / EmptyState from
 *  the UI States module. Maps component name → { loading, error, empty }. */
const stateImplemented = (() => {
  const map = new Map()
  const screensDir = path.join(APP, 'src/screens')
  if (!fs.existsSync(screensDir)) return map
  /** The state heuristics, applied to any text: a whole file, or one export. */
  const statesIn = (src) => {
    /* `<ReportState isLoading error onRetry>` (accounting/PeriodControls.tsx)
     * is the shared loading-and-error pair the report screens render. */
    const reportState = /<ReportState\b[^>]*\berror=/.test(src)
    const screenFrameQuery = passesScreenFrameQuery(src)
    const loading = reportState || screenFrameQuery ||
      (src.includes('Loading') && (src.includes('isLoading') || src.includes('<Loading'))) ||
      passesTableLoading(src)
    const error = reportState || screenFrameQuery || src.includes('ErrorState') || (src.includes('isError') && src.includes('error'))
    /* `<FinanceList>` falls back to its own `<EmptyState>` when it has no rows
     * (components/finance/FinanceList.tsx), so a screen that lists through it
     * shows an empty state without naming one. */
    const empty = src.includes('EmptyState') || src.includes('GapCard') || src.includes('<FinanceList') ||
      (src.includes('empty') && (src.includes('length === 0') || src.includes('.length')))
    return { loading, error, empty }
  }
  /** Each export's own state facts, read from its body alone. A panel file can
   *  hold one component with every state beside another with none
   *  (`ai/AiShared.tsx`), so crediting a composer by the panel's whole file
   *  would hand it states the panel it mounts never renders. */
  const panelStates = new Map()
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) { walk(full); continue }
      if (!entry.name.endsWith('.tsx')) continue
      try {
        const src = fs.readFileSync(full, 'utf8')
        const starts = [...src.matchAll(/export\s+(?:default\s+)?function\s+(\w+)/g)]
        starts.forEach((m, i) => {
          panelStates.set(m[1], statesIn(src.slice(m.index, i + 1 < starts.length ? starts[i + 1].index : src.length)))
        })
        const { loading: hasLoading, error: hasError, empty: hasEmpty } = statesIn(src)
        const exported = starts.map((m) => m[1])
        if (!(hasLoading && hasError && hasEmpty)) {
          const relative = relativeImports(src)
          if (relative.size) composers.push({ exported, src, relative, own: { loading: hasLoading, error: hasError, empty: hasEmpty } })
        }
        if (!hasLoading && !hasError && !hasEmpty) continue
        for (const name of exported) {
          map.set(name, { loading: hasLoading, error: hasError, empty: hasEmpty })
        }
      } catch (_) { /* skip unreadable */ }
    }
  }
  /* A screen whose panels come from sibling files (`AccountingConfig`'s six
   * `./config/*Config.tsx` tabs) renders their states, not its own: the same
   * one-level, relative-import-only rule `dataBackedScreens` credits reads by. */
  const composers = []
  walk(screensDir)
  for (const { exported, src, relative, own } of composers) {
    const fromPanels = { loading: false, error: false, empty: false }
    for (const panel of relative) {
      const facts = panelStates.get(panel)
      if (!facts || !new RegExp(`<${panel}\\b`).test(src)) continue
      fromPanels.loading ||= facts.loading
      fromPanels.error ||= facts.error
      fromPanels.empty ||= facts.empty
    }
    if (!fromPanels.loading && !fromPanels.error && !fromPanels.empty) continue
    /* Merged, never replaced: a name exported by more than one file keeps
     * whatever the other file already earned. */
    for (const name of exported) {
      const prev = map.get(name) ?? own
      map.set(name, {
        loading: prev.loading || own.loading || fromPanels.loading,
        error: prev.error || own.error || fromPanels.error,
        empty: prev.empty || own.empty || fromPanels.empty,
      })
    }
  }

  for (const [screenName, componentName] of BARREL_ALIASES) {
    if (map.has(componentName) && !map.has(screenName)) map.set(screenName, map.get(componentName))
  }

  return map
})()

/** Screens that read through the repository seam, and the collections they ask
 *  for. Maps component name → { keys: string[] }.
 *
 *  `dataBacked` and `dataSource` were a hardcoded `false` and `[]`, so every
 *  product screen carried MOCK_ONLY — "renders, but from fixtures rather than
 *  an API" — whatever it actually did, the total read 0, and BLK-002 ("no
 *  capability is backed by real data") could never close. A flag that cannot
 *  clear says nothing about the thing it names.
 *
 *  What makes a screen data-backed is concrete here: `repository.ts` resolves
 *  to the HTTP client when VITE_API_URL is set and to fixtures when it is not,
 *  and the hooks below are the only way through that seam. A screen that calls
 *  one shows real rows against a real server; a screen that does not renders
 *  local constants and will not, however the build is configured. Nothing in
 *  `components/` calls the seam — the shared pieces take their data as props —
 *  so reading the screen's own source is the whole answer rather than a
 *  first approximation of it.
 *
 *  This measures wiring, not correctness: it says a screen asks the repository
 *  for a collection, not that what it renders is right. `useRecord` (one row by
 *  id: GET /:collection/:id) is a read through the same seam as `useEntity`. */
const SEAM_CALL =
  /\buse(PagedCollection|WholeCollection|Collection|Entity|Record|Create|Update|Delete|Bulk|ServerSearch|RegistryPage|RegisterList)\s*(?:<[^>]*>)?\s*\(\s*['"]([\w./-]+)['"]/g
const SEAM_ANY = /\buse(?:PagedCollection|WholeCollection|Collection|Entity|Record|Create|Update|Delete|Bulk|ServerSearch|RegistryPage|RegisterList|Repository)\b/

/** Screens that render the honest gap state instead of fixture rows: the
 *  `GapCard` component (BLK-004 bucket C) or the hand-written card the
 *  wave 6-9 triage left behind, recognisable by its "no data source yet"
 *  line. Neither reads the repository seam, so `dataBacked` is false, but
 *  neither renders invented data either — the thing MOCK_ONLY names. They
 *  carry NO_BACKEND instead: the collection does not exist yet to wire. */
const exportBodies = (src) => {
  const starts = [...src.matchAll(/export\s+(?:default\s+)?function\s+(\w+)/g)]
  const bodies = new Map()
  starts.forEach((m, i) => {
    bodies.set(m[1], src.slice(m.index, i + 1 < starts.length ? starts[i + 1].index : src.length))
  })
  return bodies
}

/** Does this body render or call `name`? The same test the in-file wrapper rule
 *  uses, lifted out so the cross-file pass cannot answer it differently. */
const mounts = (body, name) => new RegExp(`<${name}\\b|\\b${name}\\s*\\(`).test(body)

/** Every function declaration in the file (not only its exports), the same
 *  slice-to-next-start scan `exportBodies` does. A private helper component
 *  like `GapPanel` never appears in `exportBodies`, but it is exactly what
 *  `honestGapScreens` needs to see through to credit the screens that mount it. */
const localFunctionBodies = (src) => {
  const starts = [...src.matchAll(/(?:^|\n)function\s+(\w+)/g)]
  const bodies = new Map()
  starts.forEach((m, i) => {
    bodies.set(m[1], src.slice(m.index, i + 1 < starts.length ? starts[i + 1].index : src.length))
  })
  return bodies
}

/** Screens whose own body, or a file-local helper it calls, makes a data call
 *  (`useList`/`useGet`/`useCreate`/`useCollection`/`Collection<T>`/`fetch(`).
 *  The CONTENT_ONLY guard: such a screen can never carry that flag, whatever
 *  surface it sits on. Helpers are top-level `function` declarations and
 *  `const x = (…) =>` arrows, so `postAuth()` in PasswordScreens counts. */
const screensFetchingData = (() => {
  const names = new Set()
  const screensDir = path.join(APP, 'src/screens')
  if (!fs.existsSync(screensDir)) return names
  const helpersOf = (src) => {
    const starts = [...src.matchAll(/(?:^|\n)(?:async\s+)?function\s+(\w+)|(?:^|\n)const\s+(\w+)\s*=\s*(?:async\s*)?\(/g)]
    const bodies = new Map()
    starts.forEach((m, i) => {
      bodies.set(m[1] ?? m[2], src.slice(m.index, i + 1 < starts.length ? starts[i + 1].index : src.length))
    })
    return bodies
  }
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) { walk(full); continue }
      if (!entry.name.endsWith('.tsx')) continue
      const src = fs.readFileSync(full, 'utf8')
      const helpers = helpersOf(src)
      for (const [name, body] of exportBodies(src)) {
        if (fetchesData(body, helpers)) names.add(name)
      }
    }
  }
  walk(screensDir)
  for (const [screenName, componentName] of BARREL_ALIASES) {
    if (names.has(componentName)) names.add(screenName)
  }
  return names
})()

/** Every marker a screen renders itself, cross-file: `GapCard` (this bucket's
 *  own component), `hr/bits.tsx`'s `ConnectApi` (used across HR),
 *  `accounting/ReportControls.tsx`'s `ReportGap` (the same honest-gap card for
 *  a report with no server aggregate behind it — `CashFlowStatement` renders
 *  only this, no `useTrialBalance()`/collection call, because no journal entry
 *  carries an activity classification to report on), the literal "no data
 *  source yet" line a hand-written card carries in its own JSX, and "not
 *  available yet" — the phrase `customer-app/CustomerApp.tsx`'s
 *  `EmptyState`-based screens (`CustomerAppWallet`/`Orders`/`Marketplace`/
 *  `Notifications`) use for the same honest-no-backend state, one line in each
 *  export's own body rather than a shared component. `<EmptyState` itself is
 *  not a marker: 132 files render it for an ordinary "no rows yet" case on
 *  real, data-backed collections, so that tag alone says nothing about
 *  whether a screen is honest or mock. "not available yet" is this narrow on
 *  purpose — four files total, each already a documented gap
 *  (`auth/SSOLogin.tsx`, `auth/ProfileCompletion.tsx`,
 *  `network/Procurement.tsx`, and this bucket's four `CustomerApp` screens) —
 *  rather than a phrase likely to appear in a fabricated screen's copy by
 *  accident. A file-local wrapper — `network/PartsNetwork.tsx`'s `GapPanel`,
 *  `hr/StaffGap.tsx`'s `GapShell` — is resolved per file below, the same way
 *  `dataBackedScreens` resolves a wrapper that mounts a sibling. */
const GAP_MARKERS = [
  '<GapCard',
  '<NetworkGapPanel',
  '<ConnectApi',
  '<ReportGap',
  'no data source yet',
  'not available yet',
  /* `AIAssistant`'s toast: no AI/chat endpoint exists anywhere in the
   * contract, so every send shows this instead of a transcript — the
   * suggestion prompts above it are static copy, not fabricated data. */
  'not available on this deployment yet',
]
const rendersGapMarker = (body) => GAP_MARKERS.some((m) => body.includes(m))

const honestGapScreens = (() => {
  const set = new Set()
  const screensDir = path.join(APP, 'src/screens')
  if (!fs.existsSync(screensDir)) return set
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) { walk(full); continue }
      if (!entry.name.endsWith('.tsx')) continue
      const src = fs.readFileSync(full, 'utf8')
      if (!GAP_MARKERS.some((m) => src.includes(m))) continue
      /* Every function in the file, not just its exports: a wrapper such as
       * `GapPanel`/`GapShell` is never itself a screen, but its own body is
       * where the marker actually lives, and an export credits by mounting
       * it, one level, the same rule `dataBackedScreens`' wrapper pass uses. */
      const bodies = new Map([...exportBodies(src), ...localFunctionBodies(src)])
      const localGapWrappers = [...bodies].filter(([, body]) => rendersGapMarker(body)).map(([name]) => name)
      /* Per export, not per file: a file can hold one screen that reads the
       * seam (network/Procurement.tsx's ProcurementPortal, via useCollection)
       * beside three that render nothing but an honest gap (its
       * PartsNetworkSendRequest/Quotations, PartsSupplyNetwork). A file-level
       * SEAM_ANY check would have thrown out the honest three for the wired
       * one's sake. */
      for (const [name, body] of exportBodies(src)) {
        if (SEAM_ANY.test(body)) continue
        if (rendersGapMarker(body) || localGapWrappers.some((w) => w !== name && mounts(body, w))) {
          set.add(name)
        }
      }
    }
  }
  walk(screensDir)
  return set
})()


/** The other way through the seam: `screens/accounting/useFinanceReports.ts`'s
 *  hooks read a server-computed aggregate (`financeReports.trialBalance()` and
 *  siblings) rather than a collection, so they carry no `CollectionKey` for
 *  `SEAM_CALL` to capture — a screen that calls only `useTrialBalance()` swept
 *  the MOCK_ONLY floor the same way `FinancialReports` did before it called
 *  `useCollection` in its own body. The label recorded in its place is the
 *  endpoint the hook actually reads, for the same reason `dataSource` records
 *  a collection name elsewhere: so the registry says what a screen is backed
 *  by, not just that it is. */
const REPORT_HOOK_CALL = /\buse(TrialBalanceByPeriod|GeneralLedger|PartnerLedger|Aging|TrialBalance|InvoicesSummary|TaxReturn|InsuranceClaimsSummary|LoansSummary|NetIncomeByYear|FeedbackSummary|TimesheetSummary|AiUsageSummary|SupportQueueSummary|BayBoard|QcResults|QcSummary|ChecklistSummary|WalkaroundSummary|ServiceTemplateSummary|TyreSummary|StorageSummary|LoanerSummary|FinancialStatements|CashFlow|AccountActivity|Budgets|BiOverview|ProfitReport|BusinessHeatmap|KpiReport|CustomerValue|OpenPayables|LowStock)\s*\(/g
const REPORT_HOOK_ANY = /\buse(?:TrialBalanceByPeriod|GeneralLedger|PartnerLedger|Aging|TrialBalance|InvoicesSummary|TaxReturn|InsuranceClaimsSummary|LoansSummary|NetIncomeByYear|FeedbackSummary|TimesheetSummary|AiUsageSummary|SupportQueueSummary|BayBoard|QcResults|QcSummary|ChecklistSummary|WalkaroundSummary|ServiceTemplateSummary|TyreSummary|StorageSummary|LoanerSummary|FinancialStatements|CashFlow|AccountActivity|Budgets|BiOverview|ProfitReport|BusinessHeatmap|KpiReport|CustomerValue|OpenPayables|LowStock)\b/
const REPORT_HOOK_ENDPOINT = {
  TrialBalance: 'accounting/reports/trial-balance',
  /* `useFinanceReports.ts`'s period-scoped reads. `GeneralLedger` and
   * `TrialBalance` read only these, so without them both screens read as
   * having no backend (BLK-013) while calling `GET /accounting/reports/*`. */
  TrialBalanceByPeriod: 'accounting/reports/trial-balance-by-period',
  GeneralLedger: 'accounting/reports/general-ledger',
  Aging: 'accounting/reports/aging',
  PartnerLedger: 'accounting/reports/partner-ledger',
  InvoicesSummary: 'invoices/summary',
  TaxReturn: 'accounting/tax/return',
  InsuranceClaimsSummary: 'insurance/claims/summary',
  LoansSummary: 'loans/summary',
  NetIncomeByYear: 'accounting/reports/net-income-by-year',
  FeedbackSummary: 'crm/reports/feedback-summary',
  TimesheetSummary: 'hr/reports/timesheet-summary',
  AiUsageSummary: 'ai/reports/usage-summary',
  SupportQueueSummary: 'support/reports/queue-summary',
  /* BLK-013 wave 2 — pack AA (Finance/BI): screens/accounting/useFinanceStatements.ts
   * and screens/bi/useBiReports.ts. */
  FinancialStatements: 'accounting/reports/statements',
  CashFlow: 'accounting/reports/cash-flow',
  AccountActivity: 'accounting/reports/account-activity',
  Budgets: 'budgets',
  BiOverview: 'bi/reports/overview',
  ProfitReport: 'bi/reports/profit',
  BusinessHeatmap: 'bi/reports/heatmap',
  KpiReport: 'bi/reports/kpis',
  CustomerValue: 'crm/reports/customer-value',
  /* `src/data/stock-reports.ts`. Both hooks read a registered endpoint
   * (GET /api/v1/procurement/reports/open-payables and
   * GET /api/v1/inventory/reports/low-stock), and neither was listed here, so
   * a screen whose only read is one of them was credited with no backend.
   * That is how `Purchase-Agent-Payments` (F-082) came to carry MOCK_ONLY
   * while calling the open-payables report and posting captures through
   * POST /accounting/supplier-bills/:id/payments - and, being the one
   * mock-only product screen left, it alone raised BLK-004 to CRITICAL and
   * failed release gate RB-02. Same omission, same remedy as the
   * `useFinanceReports` note above. */
  OpenPayables: 'procurement/reports/open-payables',
  LowStock: 'inventory/reports/low-stock',
  // ── BLK-013 wave 2 · pack AC ── (hooks in screens/workshop-ops/useWorkshopOps.ts)
  BayBoard: 'workshop/bays/board',
  QcResults: 'workshop/qc/results',
  QcSummary: 'workshop/qc/summary',
  ChecklistSummary: 'workshop/checklists/summary',
  WalkaroundSummary: 'workshop/walkarounds/summary',
  ServiceTemplateSummary: 'workshop/service-templates/summary',
  TyreSummary: 'vehicles/tyres/summary',
  StorageSummary: 'vehicle-storage/summary',
  LoanerSummary: 'loaners/summary',
}

/** One endpoint label, in the shape `dataSource` already uses: no leading
 *  slash, no query string, and an interpolated id written as `:id` so two calls
 *  on the same route collapse to one label rather than to as many labels as
 *  there were ids in the source.
 *
 *  `null` when the path opens with an interpolation — a factory that takes the
 *  route from its caller — because there is no endpoint to name and `:id` would
 *  name nothing. Callers skip it, so nothing is recorded: the seam may be real
 *  but this cannot say what it reads, and saying nothing is the smaller claim. */
const endpointLabel = (raw) => {
  const label = raw
    .replace(/\$\{[^}]*\}/g, ':id')
    .replace(/[?`].*$/, '')
    .replace(/^\/+|\/+$/g, '')
  return label && !label.startsWith(':') ? label : null
}

/** The third way through the seam: the bespoke, live-only API objects
 *  `data/repository.ts` exports beside the repository itself — `auditLogApi`,
 *  `approvals`, `workshopReports`, `diagnostics` and their siblings. Each is
 *  declared `API_URL ? create…(API_URL) : null`, so it is the HTTP client or it
 *  is nothing: there is no fixture behind one, by design, because an audit trail
 *  or a QC pass rate invented locally would be the fabrication that seam
 *  refuses. The screens that read them call the object directly, inside
 *  `useQuery`, rather than through a `useCollection` family hook, so `SEAM_CALL`
 *  never saw them. `admin/AuditLog` — wired to a real, tested `GET /audit-log`,
 *  with no fixture anywhere in its path — carried MOCK_ONLY, "renders, but from
 *  fixtures rather than an API", which was not an approximation of the truth
 *  about it but the reverse of it (F-041).
 *
 *  Derived from `repository.ts`, not listed here, and that is the one place this
 *  improves on `REPORT_HOOK_ENDPOINT` above. A hand-written list of a growing
 *  set is a measurement that stops being true without saying so: `auditLogApi`
 *  was the eleventh such object and nothing told the registry it existed. All
 *  eleven share one declaration shape and one URL shape, so the file that owns
 *  them can be read instead, and a twelfth is picked up by the next
 *  `npm run registry` with no edit here.
 *
 *  What is recorded is the endpoint the *called method* requests —
 *  `approvals.list()` is `approvals`, `diagnostics.integrations()` is
 *  `diagnostics/integrations` — so the registry says what a screen is backed by
 *  and not merely that it is. Seven screens that already read a collection were
 *  silent about their bespoke read until now, which is a quieter version of the
 *  same defect: `WorkshopReports` said it was backed by `jobs` and `technicians`
 *  and not by the server-computed report it actually displays.
 *
 *  A screen that imports an accessor only to null-check it and show the honest
 *  gap notice makes no call and is credited with nothing; `accounting/GapReports`
 *  does exactly that and keeps its flag. It measures wiring like the hooks
 *  above: that the screen asks this endpoint for this data, not that what comes
 *  back is rendered correctly. */
const BESPOKE_APIS = (() => {
  const apis = new Map() // accessor → Map<method, endpoints[]>
  let src = ''
  /* `repository.ts` is a barrel over `data/repository/`, where the accessors
   * and their factories actually live (split by seam, and not necessarily in the
   * same file as each other), so the parse runs over the barrel and every file
   * behind it read as one text. */
  try {
    const dir = 'src/data/repository'
    /* Like the definitions slices, the directory is optional. */
    src = [readApp('src/data/repository.ts'),
      ...(fs.existsSync(path.join(APP, dir)) ? fs.readdirSync(path.join(APP, dir)) : []).filter((f) => f.endsWith('.ts')).sort()
        .map((f) => readApp(`${dir}/${f}`))].join('\n')
    /* A Windows checkout carries CRLF, and the factory's end is found with
     * `\n}\n`: without this every factory ran to the end of the whole text and
     * its methods picked up the next file's endpoints, so the registry read
     * differently on Windows than in CI. */
    src = src.replace(/\r\n/g, '\n')
  } catch (_) { return apis }

  for (const [, accessor, factory] of src.matchAll(
    /export const (\w+)\s*:\s*[\w<>,[\] ]+\|\s*null\s*=\s*API_URL[\s\n]*\?[\s\n]*(?:\/\* @__PURE__ \*\/\s*)?(\w+)\(API_URL\)/g)) {
    const start = src.indexOf(`export function ${factory}(`)
    if (start < 0) continue
    const close = src.indexOf('\n}\n', start)
    let body = src.slice(start, close < 0 ? src.length : close)
    /* A factory may route its URLs through a local helper — `const device = (id)
     * => `${root}/diagnostics/devices/${id}`` — so the paths are one expansion
     * away rather than in the method. Inlining that helper once reaches them
     * without interpreting the file. */
    for (const [, name, template] of body.matchAll(/const (\w+) = \([^)]*\) =>\s*`([^`]*)`/g)) {
      body = body.replace(new RegExp(`\\$\\{${name}\\([^}]*\\)\\}`, 'g'), template)
    }
    /* Methods sit at four spaces inside the returned object literal; a
     * continuation line inside one is indented further. Anchoring on that keeps
     * `reportUrl(` on its own line from reading as a method of its own and
     * taking the endpoint with it. */
    /* Both method shapes the factories use: shorthand (`list() {`) and an
     * arrow property (`queue: () => request(…)`, as `createWorkshopFloorApi`
     * writes every one of its methods). Reading only the first left that
     * accessor's screens with no data source at all. */
    /* A one-method factory may return its object on one line —
     * `return { get: () => request(`${root}/system/status`) }` in
     * `apis-system-status.ts` — so the opening `return {` is a method's
     * start too, or that accessor reads as having no methods at all. */
    const methods = [...body.matchAll(/(?:\n {4}|\breturn \{ )(?:async )?(\w+)(?:\(|:\s*(?:async\s*)?\()/g)]
    const byMethod = new Map()
    methods.forEach((m, i) => {
      const segment = body.slice(m.index, i + 1 < methods.length ? methods[i + 1].index : body.length)
      const endpoints = new Set()
      const record = (raw) => { const label = endpointLabel(raw); if (label) endpoints.add(label) }
      for (const hit of segment.matchAll(/\$\{root\}(\/[^`]*)/g)) record(hit[1])
      for (const hit of segment.matchAll(/reportUrl\(baseUrl,\s*'([^']+)'/g)) record(hit[1])
      if (endpoints.size) byMethod.set(m[1], [...endpoints])
    })
    if (byMethod.size) apis.set(accessor, byMethod)
  }
  return apis
})()

/** Names this file imports from `data/repository`. A screen is credited for
 *  `approvals.list()` only when `approvals` is that module's export, because
 *  these are ordinary words: seventeen screen files say "approvals" or
 *  "diagnostics" in a heading, a feature blurb or a gap notice, and one more
 *  keeps a local `diagnostics` basket of parts. The import is what separates
 *  the four that hold the accessor from the eighteen that hold the word. */
const repositoryImports = (src) => {
  const names = new Set()
  for (const m of src.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*['"][^'"]*data\/repository(?:\/[\w-]+)?['"]/g)) {
    for (const clause of m[1].split(',')) {
      const local = clause.trim().replace(/^type\s+/, '').split(/\s+as\s+/)
      names.add((local[1] ?? local[0]).trim())
    }
  }
  return names
}

/** `network/Procurement.tsx`'s procurement seam predates `useCollection`: it
 *  is a typed API object (`ProcurementApi`), null on a fixture build and a
 *  real HTTP client otherwise (`repository.ts`'s `procurement`, gated on
 *  `API_URL` the same way every collection is) — the same seam by a
 *  different door, so `SEAM_CALL` never sees it. `ProcurementRequisitions`
 *  is the one export that reads only through it with no `useCollection`
 *  call of its own to be credited by. */
const PROCUREMENT_API_CALL = /\bprocurementApi\(\)/

/** `workshop/inspection-api.ts`'s `fetchHealthCheckReport` is the same shape
 *  again: a real `GET /jobs/:id/health-check-report` call, live-only,
 *  rejecting with a named error rather than a fixture fallback when it
 *  isn't. `CustomerHealthCheckReport.tsx` reads it via `useQuery`, so
 *  `SEAM_CALL` never sees a collection key to credit. */
const HEALTH_CHECK_API_CALL = /\bfetchHealthCheckReport\(/

/** `admin/Profile.tsx`'s own two calls, `useSession()`'s `updateProfile`/
 *  `changePassword` — a real `PATCH /auth/me` / `POST /auth/change-password`
 *  pair, live-only, the same shape yet again: a seam through a hook that
 *  isn't `useCollection`. */
const PROFILE_API_CALL = /\b(?:updateProfile|changePassword)\(/

/** `admin/api.ts`'s `listStaff` — real, live-only, the same
 *  `screens/*\/api.ts` convention `PROCUREMENT_API_CALL` and
 *  `HEALTH_CHECK_API_CALL` already read through. `UsersTeams.tsx` calls it
 *  for the whole of its table; `SEAM_CALL` only knows `useCollection`. */
const STAFF_API_CALL = /\blistStaff\(/

/** The auth screens' own calls live in `lib/auth-endpoints.mjs`. Each is a
 *  route the screen calls directly; the write-only ones are listed in
 *  `WRITE_ONLY_SOURCES` below, which is what makes loading, empty and error
 *  `N/A` rather than owed. */
/** The auth endpoints that are writes with nothing to read back into a list. */
const WRITE_ONLY_ENDPOINTS = new Set(['public/leads', 'auth/biometric/enrol', 'auth/sso'])
/** `dailyCloseApi.get/save` — the branch cash box's live-only client
 *  (`data/repository/apis-daily-close.ts`, `GET|POST /daily-close`). It is
 *  imported by its own subpath rather than the `repository` barrel, so the
 *  barrel-import rule above cannot credit it. */
const DAILY_CLOSE_API_CALL = /\bdailyCloseApi\s*[!?]?\.\s*(?:get|save)\(/

/** `registry/customers-list.ts`'s hook: `GET /customer-register` with a server,
 *  the `customers` fixtures without one. The screen's only other seam call is
 *  `useDelete`, so without this it read as a screen that only writes. */
const CUSTOMER_REGISTER_CALL = /\buseCustomersList\(/
/** `registry/vehicles-list.ts`'s hook, the same shape over `GET /vehicle-register`. */
const VEHICLE_REGISTER_CALL = /\buseVehiclesList\(/

/** Which letter of CRUD each seam hook is.
 *
 *  `crud` was `{ create: false, read: built, update: false, delete: false }` on
 *  every one of the 424 entries — three constants and a rename of `built`. So
 *  the registry said no capability anywhere can create, edit or delete
 *  anything, while thirty screens call these hooks and the server answers
 *  forty-three write routes. A field that is the same for every row measures
 *  nothing about any row.
 *
 *  These hooks are the only way through the repository seam, so the call is
 *  the evidence: a screen that calls `useDelete('customers')` can delete a
 *  customer, and a screen that calls none of them cannot, however the build is
 *  configured. Read is `useCollection` / `usePagedCollection` / `useEntity` —
 *  reading real rows, not `built`, which only ever meant "a component
 *  renders".
 *
 *  `useWholeCollection` is the same read a page at a time (every row, for a
 *  screen that totals the whole set). `SEAM_CALL` above already names it, so
 *  the registry kept listing the collection such a screen reads, but it was
 *  missing here: a screen whose only read is that hook was recorded as reading
 *  nothing. `InventoryReports` switched its one read to it for a report that
 *  must not stop at page 1, and the screen lost its read and the CRUD total
 *  one — while its data source still said `parts`. */
const CRUD_OF_HOOK = {
  Collection: 'read', PagedCollection: 'read', WholeCollection: 'read', Entity: 'read', Record: 'read', ServerSearch: 'read', RegistryPage: 'read', RegisterList: 'read',
  Create: 'create', Update: 'update', Delete: 'delete',
}
const NO_CRUD = { create: false, read: false, update: false, delete: false }
const mergeCrud = (a, b) => ({
  create: Boolean(a?.create || b?.create),
  read: Boolean(a?.read || b?.read),
  update: Boolean(a?.update || b?.update),
  delete: Boolean(a?.delete || b?.delete),
})
/** `useBulk` is the one hook whose letter is not in its name — the action
 *  decides, at the call site — so the caller's own body is what says which. */
const crudFrom = (calls, body) => {
  const crud = { ...NO_CRUD }
  for (const call of calls) {
    const letter = CRUD_OF_HOOK[call[1]]
    if (letter) { crud[letter] = true; continue }
    if (/kind:\s*['"]update['"]/.test(body)) crud.update = true
    if (/kind:\s*['"]delete['"]/.test(body)) crud.delete = true
  }
  return crud
}

/** Each exported function's own source, from its signature to the next one.
 *  `crm/Crm.tsx` exports ten screens, so a file-wide read would have credited
 *  every one of them with everything any of them does. */
const dataBackedScreens = (() => {
  const map = new Map()
  /** Exports that fetch nothing themselves but import local components; resolved
   *  against `map` once every file has been scanned. */
  const composers = []
  const screensDir = path.join(APP, 'src/screens')
  if (!fs.existsSync(screensDir)) return map

  /** Attributed per exported function, not per file. `crm/Crm.tsx` exports ten
   *  screens and each fetches its own collection, so crediting the file's whole
   *  set to all of them would have said LeadPipeline reads aiAgents. Each
   *  export owns the source from its own signature to the next one. */
  const scan = (src) => {
    const direct = new Map()
    const imported = repositoryImports(src)
    /* A screen whose read sits in a private helper component it mounts
     * (`GlobalizationLayer` renders `LocaleSettingsCard`, which calls
     * `orgSettingsApi.effective()`) is backed by that read. One level only,
     * like the sibling rule below. */
    const helperBodies = localFunctionBodies(src)
    for (const [name, ownBody] of exportBodies(src)) {
      let body = ownBody
      for (const [helper, helperBody] of helperBodies) {
        if (helper !== name && mounts(ownBody, helper)) body += '\n' + helperBody
      }
      const calls = [...body.matchAll(SEAM_CALL)]
      const reportCalls = [...body.matchAll(REPORT_HOOK_CALL)]
      const keys = new Set(calls.map((c) => c[2]))
      for (const call of reportCalls) keys.add(REPORT_HOOK_ENDPOINT[call[1]])
      /* A method call on a bespoke accessor this file imports. `!`, `?.` and a
       * bare dot all appear at these call sites; an unknown method name adds
       * nothing, so a renamed accessor fails closed rather than guessing. */
      for (const [, object, method] of body.matchAll(/\b(\w+)\s*[!?]?\.\s*(\w+)\s*\(/g)) {
        if (!imported.has(object)) continue
        for (const endpoint of BESPOKE_APIS.get(object)?.get(method) ?? []) keys.add(endpoint)
      }
      /* The same call through a type cast: `(systemStatusApi as
       * NonNullable<typeof systemStatusApi>).get()`, the form a `useQuery`
       * gated on `enabled: api !== null` takes. The loop above needs the
       * accessor right before the dot, so `SystemStatus` read as mock-only. */
      for (const [, object, method] of body.matchAll(/\(\s*(\w+)\s+as\s+[^()]*\)\s*[!?]?\.\s*(\w+)\s*\(/g)) {
        if (!imported.has(object)) continue
        for (const endpoint of BESPOKE_APIS.get(object)?.get(method) ?? []) keys.add(endpoint)
      }
      /* `procurementApi()` reaches the same `procurement` accessor through a
       * call rather than a property, so the loop above cannot see it: it looks
       * for `object.method(`, and here the object *is* the call. Kept as its own
       * test for that reason, not as a duplicate of one. */
      const usesProcurementApi = PROCUREMENT_API_CALL.test(body)
      if (usesProcurementApi) { keys.add('requisitions'); keys.add('purchaseOrders') }
      const usesHealthCheckApi = HEALTH_CHECK_API_CALL.test(body)
      if (usesHealthCheckApi) keys.add('inspectionFindings')
      const usesProfileApi = PROFILE_API_CALL.test(body)
      if (usesProfileApi) keys.add('auth/me')
      const usesStaffApi = STAFF_API_CALL.test(body)
      if (usesStaffApi) keys.add('admin/staff')
      /* The auth screens' own calls, matched against the screen's *own* body
       * rather than the extended one. The extension adds the file's other
       * functions to every screen that mounts one of them, and a file-local
       * helper's slice runs to the next declaration — which, in a file whose
       * next declaration is an export, carries that export's code with it.
       * Matching the auth routes against the screen that calls them keeps
       * each route with the screen that owns it: `VerificationScreens.tsx`
       * holds the OTP screen and the second factor side by side, and the
       * second factor's route belongs to the second factor alone.
       *
       * The optional third element is the CRUD letter, and it is what says a
       * screen *reads* a route rather than writes it: a screen that reads
       * owes the loading, empty and error states of a read, even where the
       * route is one another screen only writes to (`auth/me` is
       * `Profile`'s write pair and `OrganizationSelection`'s read). */
      let authRead = false
      for (const [pattern, label, letter] of AUTH_ENDPOINT_CALLS) {
        if (!pattern.test(ownBody)) continue
        keys.add(label)
        if (letter === 'read') authRead = true
      }
      const usesDailyCloseApi = DAILY_CLOSE_API_CALL.test(body)
      const usesCustomerRegister = CUSTOMER_REGISTER_CALL.test(body)
      if (usesCustomerRegister) keys.add('customer-register')
      const usesVehicleRegister = VEHICLE_REGISTER_CALL.test(body)
      if (usesVehicleRegister) keys.add('vehicle-register')
      if (usesDailyCloseApi) keys.add('daily-close')
      const crud = crudFrom(calls, body)
      if (authRead) crud.read = true
      if (reportCalls.length || usesProcurementApi || usesHealthCheckApi || usesStaffApi || usesDailyCloseApi || usesCustomerRegister || usesVehicleRegister) crud.read = true
      if (usesProfileApi) crud.update = true
      /* Every seam call a write and nothing else reached (no report hook, no
       * bespoke accessor): a form like QuoteNew, which POSTs and reads
       * nothing, so it has no loading, empty or error state of a read. */
      const seamKeys = new Set(calls.map((c) => c[2]))
      /* Endpoints outside the seam that only ever write (a lead form's POST, a
       * passkey enrolment) count as writes here too: such a form reads
       * nothing, so it owes no loading, empty or error state of a read. */
      const extraKeys = [...keys].filter((k) => !seamKeys.has(k))
      if (extraKeys.some((k) => WRITE_ONLY_ENDPOINTS.has(k))) crud.create = true
      const writeOnly = (calls.length > 0 || extraKeys.length > 0) &&
        calls.every((c) => /^(Create|Update|Delete|Bulk)$/.test(c[1])) &&
        extraKeys.every((k) => WRITE_ONLY_ENDPOINTS.has(k)) && !crud.read
      direct.set(name, { body, keys: [...keys].sort(), crud, writeOnly })
    }
    /* A screen that renders a sibling from the same file rather than fetching
     * for itself — the three Campaigns wrappers are exactly this — is backed by
     * whatever that sibling reads. One level only: this resolves the wrapper
     * case without pretending to be a call graph. */
    for (const [name, own] of direct) {
      if (own.keys.length) continue
      const inherited = new Set()
      let crud = { ...NO_CRUD }
      for (const [other, sib] of direct) {
        if (other === name || !sib.keys.length) continue
        if (mounts(own.body, other)) {
          for (const k of sib.keys) inherited.add(k)
          crud = mergeCrud(crud, sib.crud)
        }
      }
      if (inherited.size) { own.keys = [...inherited].sort(); own.crud = crud }
    }
    return direct
  }

  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) { walk(full); continue }
      if (!entry.name.endsWith('.tsx')) continue
      try {
        const src = fs.readFileSync(full, 'utf8')
/* Cheap reject, and it has to admit every seam the scan can find or the
         * scan never runs on the file that holds one — so this is the union of
         * every seam's admission test, not any one of them. The last clause is
         * wide on purpose: importing from `data/repository` only makes a file
         * worth scanning, and the scan then decides on a call — it is what
         * lets `HEALTH_CHECK_API_CALL` (inspection-api.ts's own file imports
         * `RepositoryError` from here) through without a fourth named clause. */
        if (!SEAM_ANY.test(src) && !REPORT_HOOK_ANY.test(src)
          && !PROCUREMENT_API_CALL.test(src)
          && !HEALTH_CHECK_API_CALL.test(src)
          && !PROFILE_API_CALL.test(src)
          && !STAFF_API_CALL.test(src)
          && !AUTH_ENDPOINT_CALLS.some(([pattern]) => pattern.test(src))
          && !DAILY_CLOSE_API_CALL.test(src)
          && !CUSTOMER_REGISTER_CALL.test(src)
          && !/data\/repository(?:\/[\w-]+)?['"]/.test(src)) {
          /* No seam of its own, but it may compose panels that have one. */
          const relative = relativeImports(src)
          if (relative.size) {
            for (const [name, body] of exportBodies(src)) composers.push({ name, body, relative })
          }
          continue
        }
        const scanned = scan(src)
        const relative = relativeImports(src)
        if (relative.size) {
          for (const [name, { body, keys }] of scanned) {
            if (!keys.length) composers.push({ name, body, relative })
          }
        }
        for (const [name, { keys, crud, writeOnly }] of scanned) {
          if (!keys.length) continue
          const prev = map.get(name)
          map.set(name, {
            keys: [...new Set([...(prev?.keys ?? []), ...keys])].sort(),
            crud: mergeCrud(prev?.crud, crud),
            /* Write-only only if every definition of the name is. */
            writeOnly: Boolean(writeOnly) && (prev ? Boolean(prev.writeOnly) : true),
          })
        }
      } catch (_) { /* skip unreadable */ }
    }
  }
  walk(screensDir)

  /* A screen built from panels that live in sibling files — `AccountingConfig`
   * renders six tabs, each its own `./config/*Config.tsx` reading its own
   * collection — fetches nothing in its own body, so the in-file sibling rule
   * above cannot see it and it read as mock-only. It is backed by what the
   * panels it mounts read. One level, and only through a relative import, so
   * a shared primitive (`<Card>`) or a same-named component elsewhere credits
   * nothing. */
  for (const { name, body, relative } of composers) {
    const inherited = new Set()
    let crud = { ...NO_CRUD }
    for (const panel of relative) {
      const facts = map.get(panel)
      if (!facts?.keys.length || !mounts(body, panel)) continue
      for (const k of facts.keys) inherited.add(k)
      crud = mergeCrud(crud, facts.crud)
    }
    if (!inherited.size || map.has(name)) continue
    map.set(name, { keys: [...inherited].sort(), crud, writeOnly: false })
  }

  /* Through the barrel, same as the detectors above. Without this the registry
   * asks about `Customers-List` while this map only knows `CustomersList`, so a
   * wired screen registered under a spec name reads as unwired for ever. */
  for (const [screenName, componentName] of BARREL_ALIASES) {
    if (map.has(componentName) && !map.has(screenName)) map.set(screenName, map.get(componentName))
  }

  return map
})()

/** What each screen lets a user *do* — create, read, update, delete — measured
 *  from the write hooks reachable from the screen.
 *
 *  Reading is direct: a screen calls `useCollection` itself, which is why
 *  `dataSource` above is answered from the screen's own body. Writing is not.
 *  Every edit in this app happens in a form the screen mounts — `Customers`
 *  renders `<CustomerFormModal>`, and `useCreate('customers')` and
 *  `useUpdate('customers')` are inside that modal, in another file. Reading
 *  only the screen's own body therefore reports zero updates across the whole
 *  product while seventeen forms patch rows through the seam: a different
 *  wrong constant, not a measurement.
 *
 *  So this follows the edge that actually carries the write — component A
 *  mounts component B — across files, to a fixpoint. It is deliberately narrow:
 *  the only files walked are `src/screens`, because nothing in `components/`,
 *  `providers/` or `lib/` calls a mutation hook at all, and the only edge is a
 *  JSX mount or a direct call of an imported name. It says a user on this
 *  screen can reach this write, not that the write is correct.
 */
/** Does this body tell the user a write went through?
 *
 *  `successState` was the literal 'MISSING' on every entry because nothing
 *  looked. The product has two success surfaces, both polite live regions so a
 *  screen reader hears the outcome as well as a sighted user seeing it: the
 *  shared toast, where a call whose argument is not `error: true` is the
 *  confirmation, and `SuccessState` (components/ui/States.tsx), the panel a
 *  flow that ends on its confirmation renders in place of its form. Read through the same mount graph as CRUD below, so a screen
 *  is credited when the modal it mounts confirms the save, and not otherwise.
 *
 *  Only an object literal is read, and one that sets `error: true` is the
 *  failure half of the same toast; anything else — `error: !ok`, no `error` at
 *  all — can report success, which is what this asks. */
const SUCCESS_CALL = /\b(?:toast\.)?show\(\s*\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/g
const confirmsSuccess = (body) =>
  /<SuccessState\b/.test(body) ||
  [...body.matchAll(SUCCESS_CALL)].some((m) => !/\berror:\s*true\b/.test(m[1]))
const screenSuccess = new Set()

/** A screen with a write owes the user a confirmation; a screen with none has
 *  nothing to confirm, and 'N/A' says so rather than parking every read-only
 *  report on 'MISSING' forever. */
/** Data sources a screen only ever writes to. `auth/me` is `Profile`'s
 *  `updateProfile`/`changePassword` pair (PROFILE_API_CALL): the screen reads
 *  the signed-in user from the session, which cannot be `authenticated`
 *  without one, so there is no load of its own to wait for, fail or find
 *  empty. Its write failures are reported by error toasts, which the success
 *  state above already reads. */
/*  `CustomerRegister` and `Data-Import-Export` are the same shape: every call
 *  is a mutation the user fires (register / resend / verify an OTP; a dry run,
 *  a commit, an export download), each reporting its own pending and failure
 *  state inline, and neither screen loads anything when it opens. */
const WRITE_ONLY_SOURCES = new Set([
  'auth/me',
  'public/customers/register', 'public/customers/resend-otp', 'public/customers/verify-otp',
  'data-import/:id',
  ...AUTH_WRITE_ONLY_SOURCES,
])

/** Reads whose answer is never empty, so an empty state would be one the
 *  screen cannot reach. `templates` always carries the server's built-in
 *  prompt templates ahead of the org's own (server/src/ai/templates.ts,
 *  `listTemplates`); `org-settings/effective` always answers every field,
 *  `null` with source 'unset' where nothing is configured, which the screen
 *  already shows as "Not set". Only 'empty' is waived: both still load and
 *  can still fail. */
const NEVER_EMPTY_SOURCES = new Set(['templates', 'org-settings/effective'])

/** Loading, error and empty are states of a READ. A built screen whose every
 *  data source is write-only has none to show, and 'N/A' says so rather than
 *  holding it at 'MISSING' forever — the same reasoning `successStateOf`
 *  applies to a screen that writes nothing. */
const loadStateOf = (name, built, which) => {
  if (!built) return 'MISSING'
  const keys = dataBackedScreens.get(name)?.keys ?? []
  /* A screen that reads owes the three states of a read, even when the route
   * it reads is one another screen only writes to: `auth/me` is `Profile`'s
   * write pair and `OrganizationSelection`'s read, and the second one renders
   * a loading, an empty and an error state. The write-only rule below is
   * about a screen that reads nothing at all. */
  const reads = Boolean(dataBackedScreens.get(name)?.crud.read)
  if (!reads && keys.length && keys.every((k) => WRITE_ONLY_SOURCES.has(k))) return 'N/A'
  if (dataBackedScreens.get(name)?.writeOnly) return 'N/A'
  if (which === 'empty' && keys.length && keys.every((k) => NEVER_EMPTY_SOURCES.has(k))) return 'N/A'
  return stateImplemented.get(name)?.[which] ? 'DONE' : 'MISSING'
}

const successStateOf = (name, built) => {
  if (!built) return 'MISSING'
  const crud = screenCrud.get(name)
  if (!crud || !(crud.create || crud.update || crud.delete)) return 'N/A'
  return screenSuccess.has(name) ? 'DONE' : 'MISSING'
}

const screenCrud = (() => {
  const map = new Map()
  const screensDir = path.join(APP, 'src/screens')
  if (!fs.existsSync(screensDir)) return map

  /** `@/screens/...` and relative specifiers only, and only where they land on
   *  a real file inside `src/screens` — an unresolved import is an edge this
   *  cannot see, which is a smaller claim than pretending it is not there. */
  const resolve = (spec, fromFile) => {
    const base = spec.startsWith('@/screens/') ? path.join(APP, 'src', spec.slice(2))
      : spec.startsWith('.') ? path.resolve(path.dirname(fromFile), spec)
      : null
    if (!base || !base.startsWith(screensDir)) return null
    for (const cand of [`${base}.tsx`, `${base}.ts`, path.join(base, 'index.tsx'), path.join(base, 'index.ts')]) {
      if (fs.existsSync(cand)) return cand
    }
    return null
  }

  /** file → { exports: Map<name, {body, crud}>, imports: Map<localName, file> } */
  const files = new Map()
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) { walk(full); continue }
      /* Hooks too: `useJobStage()` is where every workshop stage screen's
       * write and its confirmation live, and `mounts` already matches a call. */
      if (!/\.tsx?$/.test(entry.name) || /\.test\.tsx?$/.test(entry.name)) continue
      let src
      try { src = fs.readFileSync(full, 'utf8') } catch (_) { continue }
      const exports = new Map()
      for (const [name, body] of exportBodies(src)) {
        exports.set(name, { body, crud: crudFrom([...body.matchAll(SEAM_CALL)], body), success: confirmsSuccess(body) })
      }
      const imports = new Map()
      for (const m of src.matchAll(/import\s*\{([^}]+)\}\s*from\s*'([^']+)'/g)) {
        const target = resolve(m[2], full)
        if (!target) continue
        for (const clause of m[1].split(',')) {
          const local = clause.trim().split(/\s+as\s+/)
          const imported = local[0].replace(/^type\s+/, '').trim()
          if (imported) imports.set((local[1] ?? imported).trim(), { file: target, imported })
        }
      }
      files.set(full, { exports, imports })
    }
  }
  walk(screensDir)

  /* To a fixpoint rather than one hop: a screen mounts a modal which mounts the
   * form that writes, and stopping at one hop would report the screen as
   * read-only. Bounded so a cycle cannot spin. */
  for (let round = 0; round < 8; round++) {
    let changed = false
    for (const [file, { exports, imports }] of files) {
      for (const [, own] of exports) {
        const merge = (other) => {
          if (other.success && !own.success) { own.success = true; changed = true }
          const next = mergeCrud(own.crud, other.crud)
          if (JSON.stringify(next) === JSON.stringify(own.crud)) return
          own.crud = next
          changed = true
        }
        for (const [name, sib] of exports) {
          if (sib !== own && mounts(own.body, name)) merge(sib)
        }
        for (const [local, { file: target, imported }] of imports) {
          if (target === file || !mounts(own.body, local)) continue
          const hit = files.get(target)?.exports.get(imported)
          if (hit) merge(hit)
        }
      }
    }
    if (!changed) break
  }

  for (const [, { exports }] of files) {
    for (const [name, { crud, success }] of exports) {
      if (success) screenSuccess.add(name)
      if (!crud.create && !crud.read && !crud.update && !crud.delete) continue
      map.set(name, mergeCrud(map.get(name), crud))
    }
  }
  for (const [screenName, componentName] of BARREL_ALIASES) {
    if (screenSuccess.has(componentName)) screenSuccess.add(screenName)
  }

  /* Through the barrel, same as every other detector: the registry asks about
   * `Customers-List` while this map knows `CustomersList`. */
  for (const [screenName, componentName] of BARREL_ALIASES) {
    if (map.has(componentName) && !map.has(screenName)) map.set(screenName, map.get(componentName))
  }

  return map
})()

/** Routes the smoke suite actually loads at a tablet viewport, read from its
 *  own table so the two cannot drift. Today that is four routes. */
const SMOKE_TABLET_ROUTES = new Set(
  [...smokeSrc.matchAll(/\{\s*w:\s*(\d+)\s*,\s*h:\s*\d+\s*,\s*label:\s*'[^']*'\s*,\s*route:\s*'([^']+)'/g)]
    .filter((m) => Number(m[1]) >= 768 && Number(m[1]) <= 1024)
    .map((m) => m[2])
)

/** Routes the smoke suite actually renders right-to-left, read the same way.
 *  A route qualifies only where the run asserts `documentElement.dir`, so the
 *  set is what a browser has confirmed flips, not a list I keep by hand. */
const RTL_VERIFIED_ROUTES = new Set(
  [...smokeSrc.matchAll(/BASE\s*\+\s*'([^']+)'/g)]
    .filter((m, i, all) => {
      /* Look only as far as the next navigation: an assertion after that one
       * belongs to the route it loaded, not to this one. */
      const end = all[i + 1]?.index ?? smokeSrc.length
      return /documentElement\.dir/.test(smokeSrc.slice(m.index, end))
    })
    .map((m) => m[1])
)

/** Whether a browser checks every route in Arabic on every CI run.
 *
 *  `audit-arabic.mjs` loads each registry route with the app in Arabic — desktop
 *  and 390px — and fails on any English left on screen, whether it slipped past
 *  `t()` or reached it with no entry. That is the certification the static facts
 *  below cannot give: they can only see literal keys, so any screen with a
 *  dynamic `t()` stayed PARTIAL however complete it was. Read from the workflow,
 *  not assumed: deleting the CI step revokes the claim on the next regeneration.
 *  Parameterised routes are skipped by the audit (no id to load them with), and
 *  so are they here. Reference galleries are audited like any other route since
 *  Sprint 3: their identifiers render inside `translate="no"` and their demo
 *  rows through the dictionaries, so there is nothing correct left to exempt. */
const ARABIC_AUDITED_IN_CI = (() => {
  const workflow = path.join(APP, '../.github/workflows/ci.yml')
  const audit = path.join(APP, 'scripts/audit-arabic.mjs')
  if (!fs.existsSync(workflow) || !fs.existsSync(audit)) return false
  return /npm run audit-arabic\b/.test(fs.readFileSync(workflow, 'utf8'))
})()
const arabicAuditedRoute = (route) =>
  ARABIC_AUDITED_IN_CI && !route.includes(':')

/** Whether a browser walks every route at tablet widths on every CI run.
 *
 *  Read the same way, and for the same reason. `e2e/tablet.spec.ts` opens each
 *  registry route at eight tablet viewports and asserts it fits, so a route the
 *  sweep walks and does not flag is verified by a browser rather than inferred
 *  from a breakpoint in its source. Deleting the CI job revokes the claim on
 *  the next regeneration.
 *
 *  Tablet verification used to be four routes read out of `smoke.mjs`, which is
 *  why STATUS.json reported 4 of 435 tablet-verified while TEST_STATUS.json —
 *  written by this same script, from this same spec — reported 435 of 435. One
 *  generator, two numbers, two orders of magnitude apart, because one half read
 *  where the fact used to live. */
const TABLET_SWEPT_IN_CI = (() => {
  const workflow = path.join(APP, '../.github/workflows/ci.yml')
  const spec = path.join(APP, 'e2e/tablet.spec.ts')
  if (!fs.existsSync(workflow) || !fs.existsSync(spec)) return false
  return /e2e\/tablet\.spec\.ts/.test(fs.readFileSync(workflow, 'utf8'))
})()

/** Routes the tablet sweep walked and found overflowing, from the ratchet it
 *  asserts against. Being on this list means a browser looked and it was
 *  broken, which is the opposite of verified — so these stay PARTIAL however
 *  complete their source looks. */
const TABLET_OVERFLOW_ROUTES = (() => {
  const file = path.join(APP, '../project-control/BASELINE.json')
  if (!fs.existsSync(file)) return new Set()
  const recorded = JSON.parse(fs.readFileSync(file, 'utf8')).tabletOverflowRoutes ?? {}
  return new Set(Object.keys(recorded).map((k) => k.split(' ').slice(1).join(' ')))
})()

/* No category clause, deliberately. This predicate used to exclude
 * REFERENCE_ONLY, and the exclusion never fired: the call sites pass
 * `s.category`, which no screen spec carries — the entry's category is
 * computed below from its surface. So it was dead, and reviving it by passing
 * the computed value would have *under*-reported, not corrected: the sweep
 * builds its screen list as `REGISTRY.map(...)` with no category filter, so it
 * walks the reference galleries exactly like any other route, and audit-arabic
 * says so about itself in its own header. Credit what the browser visits. */
const tabletSweptRoute = (route) =>
  TABLET_SWEPT_IN_CI &&
  !route.includes(':') &&
  !TABLET_OVERFLOW_ROUTES.has(route)

/** Whether a browser walks every route mirrored, on every CI run.
 *
 *  Read exactly like the tablet sweep above, and added for the same reason it
 *  was: the record had fallen behind the evidence. `RTL_VERIFIED_ROUTES` below
 *  parses `scripts/smoke.mjs` for the one route that asserts
 *  `documentElement.dir`, and that was the whole of this repository's browser
 *  RTL coverage when it was written. `e2e/rtl-layout.spec.ts` now opens every
 *  registered capability with the app in Arabic, at desktop and phone, and
 *  asserts both that the document really is RTL and that the mirrored layout
 *  fits its viewport. Reporting 1 of 435 against that is the same defect as
 *  reporting 4 of 435 tablet-verified while the sweep walked all 435 — and
 *  this one was introduced by the commit that added the sweep, which is
 *  precisely how these drift.
 *
 *  Geometry only, and the distinction matters for what it licenses: this says
 *  the mirrored layout fits, not that the words are Arabic. `audit-arabic.mjs`
 *  owns the text half and neither subsumes the other. */
const RTL_SWEPT_IN_CI = (() => {
  const workflow = path.join(APP, '../.github/workflows/ci.yml')
  const spec = path.join(APP, 'e2e/rtl-layout.spec.ts')
  if (!fs.existsSync(workflow) || !fs.existsSync(spec)) return false
  return /e2e\/rtl-layout\.spec\.ts/.test(fs.readFileSync(workflow, 'utf8'))
})()

/** Routes the RTL sweep walked and found overflowing, from the ratchet it
 *  asserts against. A browser looked and it burst its viewport, which is the
 *  opposite of verified. */
const RTL_OVERFLOW_ROUTES = (() => {
  const file = path.join(APP, '../project-control/BASELINE.json')
  if (!fs.existsSync(file)) return new Set()
  const recorded = JSON.parse(fs.readFileSync(file, 'utf8')).rtlOverflowRoutes ?? {}
  return new Set(Object.keys(recorded).map((k) => k.split(' ').slice(1).join(' ')))
})()

/* No category clause, for the reason given on `tabletSweptRoute` above:
 * e2e/rtl-layout.spec.ts loops the generated registry unfiltered too. */
const rtlSweptRoute = (route) =>
  RTL_SWEPT_IN_CI &&
  !route.includes(':') &&
  !RTL_OVERFLOW_ROUTES.has(route)
/** Which screens a vitest test actually renders, and which kind of test does
 *  it, read from the test files' own imports.
 *
 *  Every entry carried `tests: { unit: false, integration: false, … }` as a
 *  literal in the constructor below, and TEST_STATUS.json said the unit,
 *  component and integration suites were `present: false, covered: 0` with the
 *  note "W1 — Agent 07". Agent 07 is `done` in AGENTS_LIVE.json, the app has
 *  146 vitest files and 4,266 passing cases, and CI has run them on every push
 *  for weeks. The notes are placeholders that were never replaced by a
 *  detector, so the repository's own regression record reported that its
 *  largest suite did not exist — the same defect as the tablet count reading 4
 *  of 435 while the sweep walked all 435, and the same one `docs/unification/
 *  scan/G-quality-release.md` already recorded against this file without
 *  anyone closing it.
 *
 * A test that imports a screen component renders that screen; that is the
 *  whole claim, and it is checkable. `.test.tsx` files render through React
 *  Testing Library, so they are the component suite; `.test.ts` files exercise
 *  a module directly, so they are the unit suite. Two import forms carry that
 *  claim and both are matched:
 *
 *  - the named-import form (`import { JobCards } from '@/screens/…'`), and
 *  - the awaited dynamic form (`const { JobCards } = await import('@/screens/…')`).
 *
 *  The second form is not a weaker claim: the test destructures the screen out
 *  of the module and renders it, exactly as the first does. It was written
 *  that way so the screen is loaded after the repository mock is in place.
 *  Reading only the first form reported four screens — CustomerApp Wallet,
 *  CustomerApp Marketplace, CustomerApp Loans and Shared Vehicle History — as
 *  having no component test, when each already had one with real assertions
 *  in it. A detector that cannot see a test is not a measurement of coverage.
 *
 *  A screen reached some other way is still counted as untested rather than
 *  guessed at — this undercounts and never overcounts. */
const VITEST_SCREEN_TESTS = (() => {
  const byComponent = new Map() // component name -> { component: bool, unit: bool, files: Set }
  const testsDir = path.join(APP, 'tests')
  const files = []
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.test\.tsx?$/.test(entry.name)) files.push(full)
    }
  }
  walk(testsDir)

  for (const file of files) {
    const rtl = file.endsWith('.tsx')
    const src = read(file)
    /* The two forms that both mean "this test renders this screen".
     *
     * The dynamic form is anchored on the `const {` that opens it. Without
     * that anchor `[^}]+` runs backwards over the newline and swallows the
     * previous statement's tail, so the captured "name" arrives as
     * "
\n  const { CustomerAppWallet" — which no longer starts with a
     * capital, and the screen was then counted as untested while its test
     * sat in the same directory. */
    const IMPORTS = [
      /import\s*\{([^}]+)\}\s*from\s*['"]@\/screens\/[^'"]+['"]/g,
      /const\s*\{([^}]+)\}\s*=\s*await\s+import\(\s*['"]@\/screens\/[^'"]+['"]\s*\)/g,
    ]
    for (const pattern of IMPORTS) {
      for (const m of src.matchAll(pattern)) {
        for (const raw of m[1].split(',')) {
          /* `Foo as Bar` imports Foo; the local alias is not the component. */
          const name = raw.trim().split(/\s+as\s+/)[0].trim()
          if (!name || !/^[A-Z]/.test(name)) continue
          const rec = byComponent.get(name) ?? { component: false, unit: false, files: new Set() }
          if (rtl) rec.component = true
          else rec.unit = true
          rec.files.add(path.relative(APP, file).split(path.sep).join('/'))
          byComponent.set(name, rec)
        }
      }
    }
  }

  /* Through the barrel, same as every other detector here. */
  for (const [screenName, componentName] of BARREL_ALIASES) {
    if (byComponent.has(componentName) && !byComponent.has(screenName)) {
      byComponent.set(screenName, byComponent.get(componentName))
    }
  }
  return { byComponent, fileCount: files.length }
})()

/** Routes `e2e/a11y.spec.ts` actually sweeps with axe, read from its own table.
 *
 *  `accessibility` was the literal 'MISSING' on all 435 entries and the a11y
 *  suite was `present: false` — while the axe sweep runs in CI as its own job,
 *  ratcheted against BASELINE.json. Twelve routes have genuinely been audited
 *  by a browser; the rest genuinely have not. Both halves of that were being
 *  reported wrongly by reporting one number for all of them.
 *
 *  Since batch 9 `e2e/a11y-inventory.spec.ts` runs axe over every registered
 *  route at both viewports with no allowance, so the twelve are now the
 *  role-specific half and the inventory is the whole. */
const AXE_SWEPT_ROUTES = (() => {
  const routes = new Set()
  const file = path.join(APP, 'e2e/a11y.spec.ts')
  if (fs.existsSync(file)) {
    const src = read(file)
    const block = /const SCREENS[^=]*=\s*\[([\s\S]*?)\n\]/.exec(src)?.[1] ?? ''
    for (const m of block.matchAll(/path:\s*'([^']+)'/g)) routes.add(m[1])
  }
  /* The inventory sweep walks the generated registry itself, so every route
   * this file emits is one it checks — the same test the tablet sweep's
   * detector applies: it imports master-registry and loops over REGISTRY.
   *
   * And, like the tablet, Arabic and RTL detectors, the claim is revoked when
   * CI stops invoking the sweep. This branch used to read the spec file alone,
   * so deleting the `a11y-inventory` job would have left all 466 entries
   * claiming `accessibility: 'DONE'` off a spec nothing ran — the same shape
   * of defect as reading tablet coverage out of smoke.mjs after the sweep
   * moved. Presence in ci.yml is the weakest honest form of this check: it
   * says a job names the spec, not that the job is green, and the sweep's own
   * zero-allowance assertion is what makes green mean anything. */
  const inventory = path.join(APP, 'e2e/a11y-inventory.spec.ts')
  const inventorySweptInCi = (() => {
    const workflow = path.join(APP, '../.github/workflows/ci.yml')
    if (!fs.existsSync(workflow)) return false
    return /e2e\/a11y-inventory\.spec\.ts/.test(read(workflow))
  })()
  if (fs.existsSync(inventory) && inventorySweptInCi) {
    const src = read(inventory)
    if (/from ['"][^'"]*master-registry['"]/.test(src) && /for \(const \w+ of REGISTRY\)/.test(src)) {
      for (const s of SCREENS) routes.add(s.route)
      for (const s of SPEC_SCREENS) routes.add(s.route)
      /* The routed-only entries are in the generated registry too, so the
       * inventory's loop over REGISTRY walks them like any other. */
      for (const s of ROUTED_ONLY) routes.add(s.route)
    }
  }
  return routes
})()

/** The per-entry test record, from the detectors above rather than from a
 *  literal. `integration` stays false everywhere and says so at the suite
 *  level: `msw` is in package.json and imported by nothing, so the
 *  vitest+MSW integration suite the plan names has never been written. That
 *  is a real gap, and reporting it as one is the point — it is not the same
 *  claim as "the unit suite does not exist", which was false. */
const testsOf = (name, route) => {
  const rec = VITEST_SCREEN_TESTS.byComponent.get(name)
  return {
    unit: !!rec?.unit,
    component: !!rec?.component,
    integration: false,
    e2e: SMOKE_READS_REGISTRY || SMOKE_CONTENT_ROUTES.has(route),
  }
}

/** Axe has genuinely run over this route, in CI, ratcheted. Anything else is
 *  unaudited — which is 'MISSING', the same word, now meaning it rather than
 *  being the only word available. */
const accessibilityStateOf = (route) => (AXE_SWEPT_ROUTES.has(route) ? 'DONE' : 'MISSING')

/** Per-screen layout facts — whether the file hard-codes a physical direction,
 *  and whether it carries a breakpoint in the tablet range — keyed by component
 *  name. The two predicates live in `lib/screen-facts.mjs` so a test can show
 *  each firing and not firing; see the note there on why that matters. */
const screenIntl = (() => {
  const map = new Map()
  const screensDir = path.join(APP, 'src/screens')
  if (!fs.existsSync(screensDir)) return map
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) { walk(full); continue }
      if (!entry.name.endsWith('.tsx')) continue
      try {
        const src = fs.readFileSync(full, 'utf8')
        // A screen may carry its breakpoints in a stylesheet it imports rather
        // than in Tailwind variants; read those too, or its tablet layout is
        // invisible to the detector.
        let css = ''
        for (const imp of src.matchAll(/^import\s+'(\.[^']*\.css)'/gm)) {
          const sheet = path.resolve(path.dirname(full), imp[1])
          if (fs.existsSync(sheet)) css += fs.readFileSync(sheet, 'utf8')
        }
        const facts = layoutFacts(src, css)
        for (const m of src.matchAll(/export\s+(?:default\s+)?function\s+(\w+)/g)) {
          const prev = map.get(m[1])
          map.set(m[1], prev
            ? { physical: prev.physical || facts.physical,
                tabletBreakpoints: prev.tabletBreakpoints || facts.tabletBreakpoints }
            : { ...facts })
        }
      } catch (_) { /* skip unreadable */ }
    }
  }
  walk(screensDir)
  for (const [screenName, componentName] of BARREL_ALIASES) {
    if (map.has(componentName) && !map.has(screenName)) map.set(screenName, map.get(componentName))
  }
  return map
})()

/** Per-screen Arabic state, decided by the same scanner `check-i18n` runs.
 *
 *  Deliberately not a regex of my own: my first attempt counted a key as
 *  untranslated when the gate counted it dynamic, so the registry claimed ten
 *  Arabic gaps on a codebase the gate reports fully covered. `scanFile` draws
 *  the literal/dynamic line once, and both readers now sit on that line. */
const arabicFacts = (() => {
  const map = new Map()
  const screensDir = path.join(APP, 'src/screens')
  if (!fs.existsSync(screensDir)) return map
  let covered
  try {
    covered = new Set([
      ...recordKeys(path.join(APP, 'src/data/generated/ar.ts')),
      ...recordKeys(path.join(APP, 'src/data/ar-supplement.ts')),
      ...recordKeys(path.join(APP, 'src/data/ar-overrides-1.ts')),
      ...recordKeys(path.join(APP, 'src/data/ar-overrides-2.ts')),
      ...recordKeys(path.join(APP, 'src/data/ar-overrides-3.ts')),
      ...recordKeys(path.join(APP, 'src/data/ar-overrides-4.ts')),
      ...recordKeys(path.join(APP, 'src/data/ar-overrides-6.ts')),
      ...recordKeys(path.join(APP, 'src/data/ar-overrides-certs.ts')),
      ...recordKeys(path.join(APP, 'src/data/ar-overrides-fleet.ts')),
      ...recordKeys(path.join(APP, 'src/data/ar-overrides-insurance.ts')),
    ])
  } catch (_) {
    return map // no dictionary to judge against; leave every screen unclaimed
  }
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) { walk(full); continue }
      if (!entry.name.endsWith('.tsx')) continue
      try {
        const { literals, dynamic } = scanFile(fs.readFileSync(full, 'utf8'))
        const facts = {
          /* A screen with no `t()` at all is not "fully translated" — it is
           * not translated. Certifying it on an empty set is the same false
           * clear as the constants this replaced, from the other side. */
          translated: literals.length > 0,
          uncovered: literals.some((k) => !covered.has(k)),
          dynamic: dynamic > 0,
        }
        for (const m of fs.readFileSync(full, 'utf8').matchAll(/export\s+(?:default\s+)?function\s+(\w+)/g)) {
          const prev = map.get(m[1])
          map.set(m[1], prev
            ? { translated: prev.translated || facts.translated,
                uncovered: prev.uncovered || facts.uncovered,
                dynamic: prev.dynamic || facts.dynamic }
            : { ...facts })
        }
      } catch (_) { /* skip unreadable */ }
    }
  }
  walk(screensDir)
  /* A wrapper that calls no `t()` of its own contributes nothing to judge it
   * by; the component it delegates to is what the visitor actually reads. Only
   * an empty contribution inherits — a wrapper with its own strings keeps its
   * own verdict, merged the same way two exports in one file are. */
  for (const [wrapper, target] of WRAPPER_TARGET) {
    const own = map.get(wrapper)
    const inherited = map.get(target)
    if (!inherited) continue
    if (!own || (!own.translated && !own.dynamic)) map.set(wrapper, inherited)
  }
  for (const [screenName, componentName] of BARREL_ALIASES) {
    if (map.has(componentName) && !map.has(screenName)) map.set(screenName, map.get(componentName))
  }
  return map
})()

/** Every spec screen with no component of its own is rendered by the feature
 *  kit's single view, so that file is what a visitor to one of those routes
 *  actually sees, and it is what these three facts are true or false of. The
 *  component's name is read from the route table rather than written here.
 *
 *  Read from both halves of that table. When the feature definitions moved
 *  behind React.lazy to get them out of the entry chunk (F-047), the `def={...}`
 *  element left routes/index.tsx for routes/FeatureScreenRoute.tsx, this match
 *  went null, and 28 feature-map screens silently reclassified from NO_BACKEND
 *  to MOCK_ONLY — BLK-004 went from 10 to 38 with nothing about the product
 *  having changed. Detection that reads one hardcoded file is detection that
 *  breaks when the file is refactored; the fix is to read where it renders. */
const KIT_COMPONENT =
  (routesSrc + featureRouteSrc).match(/<(\w+)\s+def=\{/)?.[1] ?? null

/** The source a screen's facts come from: its own component, or the kit view
 *  where the kit is what renders the route. `undefined` means neither — the
 *  screen cannot be measured from here, which is not the same as being wrong,
 *  and the three helpers below must not report it as a gap. */
const factsFor = (map, name, route) =>
  map.get(name) ?? (KIT_COMPONENT && KIT_ROUTES.has(route) ? map.get(KIT_COMPONENT) : undefined)

/** Does the visitor to this route see the honest gap state? Resolved the same
 *  way as every other fact: through the barrel alias (registry name → component
 *  name), or through the kit view where the kit renders the route. The kit
 *  itself counts as honest: `definitions.ts` reproduces the reference app's
 *  empties with every stat at zero rather than inventing rows. */
const honestGapByRegistryName = (() => {
  const set = new Set(honestGapScreens)
  for (const [screenName, componentName] of BARREL_ALIASES) {
    if (set.has(componentName)) set.add(screenName)
  }
  return set
})()
const isHonestGap = (name, route) =>
  honestGapByRegistryName.has(name) ||
  (!IMPL.domains.has(name) && KIT_COMPONENT !== null && KIT_ROUTES.has(route))

const tabletStateOf = (name, route, built) => {
  if (!built) return 'MISSING'
  if (tabletSweptRoute(route)) return 'DONE'
  if (SMOKE_TABLET_ROUTES.has(route)) return 'DONE'
  const facts = factsFor(screenIntl, name, route)
  if (!facts) return 'PARTIAL' // built; nothing readable to judge it by
  return facts.tabletBreakpoints ? 'PARTIAL' : 'MISSING'
}
const arabicStateOf = (name, route, built) => {
  if (!built) return 'MISSING'
  if (arabicAuditedRoute(route)) return 'VERIFIED'
  const facts = factsFor(arabicFacts, name, route)
  if (!facts) return 'PARTIAL'
  return arabicStateFrom(facts)
}
/** What a screen can actually do to a collection. `built` still gates it — a
 *  screen no route renders cannot do anything — but every letter above that is
 *  read from the source rather than asserted. */
const crudOf = (name, built) => (built && screenCrud.get(name)) || { ...NO_CRUD }

const rtlStateOf = (name, route, built) => {
  if (!built) return 'MISSING'
  /* A hard-coded physical direction stays disqualifying even where the sweep
   * passed, and that is not conservatism for its own sake: the sweep asserts
   * the mirrored layout FITS, never that it mirrored correctly. A screen that
   * pins an element with `left:` sits on the wrong side in Arabic and still
   * fits its viewport perfectly, so the browser cannot clear this and the
   * source fact is the better evidence. */
  if (factsFor(screenIntl, name, route)?.physical) return 'MISSING'
  if (rtlSweptRoute(route)) return 'VERIFIED'
  return RTL_VERIFIED_ROUTES.has(route) ? 'VERIFIED' : 'PARTIAL'
}

// ── classification ───────────────────────────────────────────────────────────

/** Surface and owning agent, in priority order. First match wins.
 *
 *  The third column is the shell this surface is *meant* to render in, and it
 *  is no longer what the registry reports. `routedShells` reads the actual
 *  answer out of `routes/index.tsx`; this one is the fallback for a screen the
 *  route table never names, and the two disagreeing is worth knowing about —
 *  `shellIntent` below records the disagreement rather than hiding it.
 *
 *  They disagreed about the kiosk. This table called its chrome `KioskShell`, a
 *  component that has never existed, while the route gave it `PortalShell` and
 *  with it the signed-in operator's name and a Logout button on a terminal
 *  facing the public. A column that states an intention is not much use for
 *  catching that; one that states what the router does is. */
const SURFACE_RULES = [
  [/^UI\./,                     'reference',    'none',              'ui',          '04'],
  [/^(Index|FlowSpec|RBACSpec)$/, 'reference',  'none',              'ui',          '02'],
  [/^PublicPortal\./,           'public',       'PublicShell',       'website',     '17'],
  [/^Native\./,                 'native',       'CustomerAppShell',  'portals',     '16'],
  [/^KioskCheckIn/,             'kiosk',        'none',              'portals',     '16'],
  [/^CallCenter/,               'call-center',  'AppShell',          'portals',     '16'],
  [/^(CustomerPortal|TechnicianPortal|SupplierPortal|ProcurementPortal)/, 'portal', 'PortalShell', 'portals', '16'],
  [/^CustomerApp\./,            'customer-app', 'CustomerAppShell',  'customerapp', '16'],
  [/^(Splash|Welcome|LanguageSelection|RegionSelection|Login|Register|SSOLogin|SocialLogin|ForgotPassword|ResetPassword|OTPVerification|TwoFactorVerification|CreatePIN|BiometricSetup|RoleSelection|WorkspaceSelection|OrganizationSelection|ProfileCompletion|InviteAcceptance|Onboarding|TermsConditions|PrivacyPolicy|CookiePolicy|Maintenance|Error404|Unauthorized|SessionExpired|AccountLocked|LogoutConfirmation|CustomerRegister)$/,
                                'auth',         'AuthLayout',        'auth',        '06'],
  [/^(Dashboard|JobCards|JobDetail|JobCardDetail|Workshop|Appointments|AppointmentCalendar|OBDDiagnostics|DiagnosticReport|TechnicianKB|TechnicianSchedule|Technicians|Estimates|EstimateDetail|ApprovalInbox|CustomerApproval|WorkshopReports)/,
                                'app',          'AppShell',          'workshop',    '08'],
  [/^(Customers|CustomerDetail|CustomerFeedback|Vehicles|VehicleDetail|FleetManagement|FleetContract|Lead|Opportunities|Campaigns|EmailMarketing|SMSCampaigns|WhatsAppCampaigns|CustomerSegments|CRM)/,
                                'app',          'AppShell',          'crm',         '09'],
  [/^(Inventory|Parts)/,        'app',          'AppShell',          'parts',       '10'],
  [/^(Procurement|PurchaseOrder)/, 'app',       'AppShell',          'procurement', '11'],
  [/^(Invoice|Payments|ChartOfAccounts|JournalEntries|Expenses|Receipts|Departments|BankReconciliation|TaxManagement|Financial|Executive|Operational|BIDashboard|Reports|ReportsAnalytics|CustomReports|SalesReports|InsuranceReports|LoanReports|InventoryReports)/,
                                'app',          'AppShell',          'accounting',  '12'],
  [/^HRPayroll/,                'app',          'AppShell',          'hr',          '14'],
  [/^(AI|Agent|ConversationHistory|PromptLibrary|KnowledgeBase|WorkflowBuilder|AutomationRules|ModelSettings)/,
                                'app',          'AppShell',          'ai',          '15'],
]
const DEFAULT_RULE = ['app', 'AppShell', 'admin', '—']
const classify = (name) => {
  const hit = SURFACE_RULES.find(([re]) => re.test(name))
  return hit ? { surface: hit[1], shell: hit[2], domain: hit[3], owner: hit[4] } : {
    surface: DEFAULT_RULE[0], shell: DEFAULT_RULE[1], domain: DEFAULT_RULE[2], owner: DEFAULT_RULE[3],
  }
}

/** Surface for a routed-only screen. A public one is a customer- or
 *  lobby-facing page with no chrome; a floor one is a workshop staff screen. */
const routedOnlyClass = (kind) =>
  kind === 'public'
    ? { surface: 'public', shell: 'none', domain: 'portals', owner: '16' }
    : { surface: 'app', shell: 'AppShell', domain: 'workshop', owner: '08' }

const DOMAIN_LABEL = {
  workshop: 'Workshop & Mini ERP', crm: 'Customers, vehicles & CRM', parts: 'Parts & inventory',
  procurement: 'Procurement', accounting: 'Accounting & reporting', hr: 'HR & payroll',
  ai: 'AI & automation', admin: 'Administration', auth: 'Auth & onboarding',
  portals: 'Portals, call centre & kiosk', customerapp: 'Customer mobile app',
  website: 'Public website', ui: 'Shared UI & reference', featuremap: 'Feature map (no design)',
}
const DOMAIN_GROUP = {
  workshop: 'G5', crm: 'G4/G8', parts: 'G6', procurement: 'G6', accounting: 'G7', hr: 'G8',
  ai: 'G9', admin: 'G9', auth: 'G3', portals: 'G10', customerapp: 'G10', website: 'G11',
  ui: 'G2', featuremap: 'G12',
}
const DOMAIN_AGENT = {
  workshop: '08', crm: '09', parts: '10', procurement: '11', accounting: '12', hr: '14',
  ai: '15', admin: '25', auth: '06', portals: '16', customerapp: '16', website: '17',
  ui: '04', featuremap: '08–17',
}

/** Capabilities that need a credential, a device or a paid service we do not
 *  have. They still ship UI + adapter + failure state (§40) — they are exempt
 *  only from "renders real data", and each names its dependency. */
const EXTERNAL = {
  'Drone Inspection': 'drone hardware + flight service',
  'VR Showroom': 'VR headset + 3D asset pipeline',
  'Quantum Computing': 'no available quantum backend',
  'Wearable Integration': 'wearable device SDK',
  'Security Cameras': 'on-site NVR/RTSP feed',
  'Digital Signage': 'signage player hardware',
  'Blockchain Service History': 'chain endpoint + wallet',
  'Smart Contracts': 'chain endpoint + wallet',
  'Voice Commands': 'speech provider credential',
  'Voice Command Interface': 'speech provider credential',
  'AR Repair Guide': 'AR device + tracked models',
  'AR Overlay': 'AR device + tracked models',
  'Drone Inspection ': 'drone hardware + flight service',
  // Added in the featuremap triage pass (project-control/FEATUREMAP_TRIAGE.md):
  // same test as the entries above — a named external system, not "this is
  // unbuilt" or "the name says AI/smart". Ambiguous cases (predictive
  // maintenance, dynamic pricing, routing optimisation, a plain VIN decode
  // call) are left as PRODUCT backlog rather than guessed into this list.
  'Vehicle Tracking': 'GPS/telematics device',
  'Fleet Tracking': 'GPS/telematics device fleet',
  'Telematics Integration': 'telematics provider integration',
  'License Plate Recognition': 'camera + LPR vision service',
  'Computer Vision QC': 'computer-vision model service',
  'Video Consultations': 'video-calling provider (SDK + credentials)',
  'Stripe Payment Processing': 'Stripe API credentials',
  'ML Fraud Detection': 'trained fraud-detection model service',
  'Neural Network Prediction': 'trained model-serving infrastructure',
  'IoT Dashboard': 'IoT device fleet + telemetry ingestion',
  'Edge Computing': 'edge compute infrastructure',
  'Digital Twin Viewer': '3D twin model + live sensor feed',
  'Sustainable Energy Monitoring': 'energy-monitoring hardware/sensors',
  'Mobile Device Management': 'MDM platform integration',
  'Document OCR': 'OCR provider credential',
  'SMS Integration': 'SMS gateway credential',
  'Social Media Integration': 'social platform API credentials',
  'Social Media Monitoring': 'social listening provider credential',
  'Google My Business': 'Google Business Profile API credential',
  // Batch 8 (AI1/AI3): 'AI Chatbot', 'AI Chatbot Assistant' and 'AI Service
  // Advisor' left this list when they were retired into the one assistant
  // surface (an LLM provider is now an optional, env-configured dependency of
  // AIAssistant, which answers 503 without it). 'Smart Damage Assessment'
  // left it when the advisory, observation-driven draft was built — it no
  // longer waits on a computer-vision model.
  // The two native shell surfaces (D-Native.Android, D-Native.iOS). Same test
  // as the entries above — a named external system, not "this is unbuilt":
  // both screens are built and their build facts are gate-verified
  // (check-native-claims.mjs), and CI builds an unsigned debug APK / simulator
  // app off main (.github/workflows/mobile.yml). What they wait on is the
  // stores: the Google Play and Apple developer accounts, the signing key and
  // certificates' custody, and the store review — none of which the
  // repository can hold. docs/gov-access/native-store-release.md carries the
  // open questions; the register row is G-34.
  'Native.Android': 'Google Play developer account + Android signing key',
  'Native.iOS': 'Apple Developer Program account + signing certificate and provisioning profile',
}

/** `EXTERNAL`'s keys are spec titles ("ML Fraud Detection"); a design screen's
 *  title is its hyphenated name ("ML-Fraud-Detection"). Before batch 8 the two
 *  loops below looked the keys up by raw title, and the design loop not at
 *  all, so the four deferred AI screens (ML Fraud Detection, Neural Network
 *  Prediction, Voice Commands, Voice Command Interface) — all design screens —
 *  were counted as unbuilt PRODUCT work while their own screen comments said
 *  EXTERNAL_DEPENDENCY. One normalised lookup, used by both loops. */
const externalFor = (title) => EXTERNAL[title] ?? EXTERNAL[String(title).replace(/-/g, ' ').trim()]

/** The modules that are a portal rather than a module a portal reads from.
 *  Kept in step with `PORTAL_SURFACE` in `src/data/rbac.ts` — the confinement
 *  below is the same rule `canScreen` applies, and a registry that reported the
 *  raw grant would name roles that cannot open the screen. */
const PORTAL_SURFACE = ['portalcustomer', 'portaltech', 'portalsupplier', 'portalprocure', 'portalfleet', 'portalinsurer']
const SELF_SCOPED = new Set(ROLES.filter((r) => r.scope === 'self').map((r) => r.id))
/** Kept in step with `SCREEN_ROLES` in `src/data/rbac.ts`: screens only some
 *  of a module's holders may open. */
const SCREEN_ROLES = {
  Backup: ['owner'],
  'Data-Backup': ['owner'],
  'Parts-Approval': ['customer'],
  'Parts-Desk': ['owner', 'superadmin', 'manager', 'advisor', 'technician', 'qc', 'parts', 'accountant', 'hr', 'frontdesk', 'callcenter', 'procurement', 'test'],
  'Parts-Receiving': ['owner', 'superadmin', 'manager', 'advisor', 'technician', 'qc', 'parts', 'accountant', 'hr', 'frontdesk', 'callcenter', 'procurement', 'test'],
  'Fleet-Manager-Home': ['fleet_manager', 'test'],
  'Fleet-Manager-Approvals': ['fleet_manager', 'test'],
  'Fleet-Manager-Statement': ['fleet_manager', 'test'],
  'Insurer-Review': ['insurer_assessor', 'test'],
  'Customer-Claim-Tracker': ['customer'],
}

/** Kept in step with `SCREEN_ALSO_VIEWS` in `src/data/rbac.ts`. */
const SCREEN_ALSO_VIEWS = {
  'Insurance-Claims': 'accounting',
  'Claim-Settlement': 'accounting',
  ClaimDetail: 'accounting',
  ClaimSubmit: 'accounting',
  'Insurance-Settlement': 'accounting',
}

const permissionsFor = (screen) => {
  const mod = SCREEN_MODULE[screen]
  if (!mod) return { module: UNGATED.includes(screen) ? 'ungated' : null, permissions: [] }
  const grants = PERMS[mod] ?? {}
  /* A `self`-scoped role holds operational modules so its portal's data loads;
   * `canScreen` still keeps it off the operational screen. This column answers
   * "who can open this screen", so it answers the same way. */
  const confined = !PORTAL_SURFACE.includes(mod)
  return {
    module: mod,
    permissions: Object.entries(grants)
      .filter(([role, actions]) => actions && !(confined && SELF_SCOPED.has(role)))
      .filter(([role]) => !SCREEN_ROLES[screen] || SCREEN_ROLES[screen].includes(role))
      .filter(([role]) => !SCREEN_ALSO_VIEWS[screen] || PERMS[SCREEN_ALSO_VIEWS[screen]]?.[role]?.includes('v'))
      .map(([role, actions]) => `${role}:${actions}`),
  }
}

// ── build the entries ────────────────────────────────────────────────────────

const NOT_STARTED = { desktop: 'MISSING', tablet: 'MISSING', mobile: 'MISSING', responsive: 'MISSING',
  arabic: 'MISSING', rtl: 'MISSING', accessibility: 'MISSING' }

const entries = []

for (const s of [...SCREENS, ...ROUTED_ONLY]) {
  const { surface, shell: intendedShell, domain, owner } = s.routedOnly
    ? routedOnlyClass(s.routedOnly)
    : classify(s.name)
  /* What the router does, falling back to the surface's intention only for a
   * screen the route table never names — a spec screen with no route yet. */
  const shell = ROUTED_SHELLS.get(s.name) ?? intendedShell
  const built =
    Boolean(s.routedOnly) ||
    IMPL.public.has(s.name) ||
    IMPL.app.has(s.name) ||
    IMPL.customerApp.has(s.name) ||
    IMPL.procurementPortal.has(s.name) ||
    IMPL.domains.has(s.name)
  const isReference = surface === 'reference'
  const external = isReference ? undefined : externalFor(s.name)
  const category = isReference ? 'REFERENCE_ONLY' : external ? 'EXTERNAL_DEPENDENCY' : 'PRODUCT'
  const { module, permissions } = permissionsFor(s.name)
  const hasMobileDesign = s.hasMobile || designMobile.has(s.name)

  entries.push({
    screenId: `D-${s.name}`,
    name: s.name,
    title: s.name.replace(/\./g, ' · '),
    route: s.route,
    surface,
    shell: built ? shell : shell,
    module,
    permissions,
    category,
    domain,
    owner,
    source: ['design'],
    designSource: isPorted(s.name)
      ? flowBoard(s.name, '')
      : designDesktop.has(s.name)
        ? `project/${s.name}.dc.html`
        : null,
    designMobileSource: isPorted(s.name)
      ? flowBoard(s.name, '.Mobile')
      : hasMobileDesign
        ? `project/${s.name}.Mobile.dc.html`
        : null,
    featureMapSource: null,
    mobileType: hasMobileDesign ? 'A-designed' : surface === 'native' ? 'native-frame' : 'B-responsive',
    purpose: s.purpose,
    // Coverage. `built` means the route renders a real component — it is the
    // floor, not the Definition of Done, so nothing above DONE is claimed here.
    desktop: built ? 'DONE' : 'MISSING',
    tablet: tabletStateOf(s.name, s.route, built),
    mobile: built && mobileImplemented.has(s.name) ? 'DONE' : built && !hasMobileDesign ? 'PARTIAL' : 'MISSING',
    responsive: built && mobileImplemented.has(s.name) ? 'DONE' : built && !hasMobileDesign ? 'PARTIAL' : 'MISSING',
    arabic: arabicStateOf(s.name, s.route, built),
    rtl: rtlStateOf(s.name, s.route, built),
    loadingState: loadStateOf(s.name, built, 'loading'),
    emptyState: loadStateOf(s.name, built, 'empty'),
    errorState: loadStateOf(s.name, built, 'error'),
    successState: successStateOf(s.name, built),
    accessibility: accessibilityStateOf(s.route),
    dataBacked: built && dataBackedScreens.has(s.name),
    dataSource: (built && dataBackedScreens.get(s.name)?.keys) || [],
    crud: crudOf(s.name, built),
    approval: false, export: false, print: false, notifications: false, audit: false,
    tests: testsOf(s.name, s.route),
    e2eContent: SMOKE_CONTENT_ROUTES.has(s.route),
    visualTests: false,
    accessibilityTests: AXE_SWEPT_ROUTES.has(s.route),
    securityTests: false, performanceTest: false,
    inNav: NAV_SCREENS.has(s.name),
    status: built ? 'IMPLEMENTED' : 'DISCOVERED',
    blockers: external ? [`EXTERNAL_DEPENDENCY: ${external}`] : [],
    dependencies: [],
    evidence: [],
    flags: [],
  })
}

for (const s of SPEC_SCREENS) {
  if (s.designScreen) continue // already covered by its design entry
  const kit = KIT_ROUTES.has(s.route)
  // A domain barrel claiming this name means an agent built the real screen,
  // which outranks the feature kit's generic rendering of the same spec.
  const owned = IMPL.domains.has(s.name)
  const external = externalFor(s.title)
  // The router sends this address to its canonical screen (route-redirects.json).
  const redirected = s.route in ROUTE_REDIRECTS
  entries.push({
    screenId: `F-${s.id}`,
    name: s.name,
    title: s.title,
    route: s.route,
    surface: 'app',
    /* The router, not an assumption — the same correction the design loop
     * above already makes. This branch hardcoded `AppShell`, so every spec
     * screen a domain barrel renders in portal chrome was recorded as living
     * in the 28-module operational sidebar: the fifteen technician portal and
     * technician app screens, the purchase-agent and client-portal sets, all
     * described as something the router has never done. See
     * `lib/route-shells.mjs`, which exists because this claim had drifted
     * once before. `AppShell` remains the fallback for a spec screen the
     * route table never names. */
    shell: ROUTED_SHELLS.get(s.name) ?? 'AppShell',
    ...permissionsFor(s.name),
    category: redirected ? 'REDIRECT' : external ? 'EXTERNAL_DEPENDENCY' : 'PRODUCT',
    domain: 'featuremap',
    owner: DOMAIN_AGENT.featuremap,
    source: ['feature-map'],
    /* A feature-map screen ported onto a workshop-flow board (PORTED.json,
     * via CANVAS_NAME) points at that board, as the design loop above does. */
    /* A feature-map screen the port has claimed in PORTED.json points at its
     * workshop-flow board like a design screen does; otherwise it has none. */
    /* A feature-map screen the port has since built against a workshop-flow
     * board (Customer-Reviews-Ratings is Reviews) gets that board here too;
     * for every other one `isPorted` is false and this stays null. */
    designSource: isPorted(s.name) ? flowBoard(s.name, '') : null,
    designMobileSource: isPorted(s.name) ? flowBoard(s.name, '.Mobile') : null,
    featureMapSource: s.screenshot ? `project/${s.screenshot}` : null,
    mobileType: 'B-responsive',
    purpose: s.purpose,
    desktop: owned ? 'DONE' : kit ? 'PARTIAL' : 'MISSING',
    tablet: tabletStateOf(s.name, s.route, owned || kit),
    /* The same `mobileImplemented` verdict the design loop above reads: an
     * owned spec screen whose file carries a real useIsMobile branch has a
     * mobile layout, and the hard 'PARTIAL' this used to be could never see
     * it — a featuremap screen was capped at TESTED by construction, however
     * much responsive code its owner wrote. The kit fallback keeps PARTIAL:
     * the generic kit renders one responsive table and claims no designed
     * mobile layout of its own. */
    mobile: owned && mobileImplemented.has(s.name) ? 'DONE' : owned || kit ? 'PARTIAL' : 'MISSING',
    responsive: owned && mobileImplemented.has(s.name) ? 'DONE' : owned || kit ? 'PARTIAL' : 'MISSING',
    arabic: arabicStateOf(s.name, s.route, owned || kit),
    rtl: rtlStateOf(s.name, s.route, owned || kit),
    loadingState: loadStateOf(s.name, owned || kit, 'loading'),
    emptyState: loadStateOf(s.name, owned || kit, 'empty'),
    errorState: loadStateOf(s.name, owned || kit, 'error'),
    successState: successStateOf(s.name, owned || kit),
    accessibility: accessibilityStateOf(s.route),
    dataBacked: (owned || kit) && dataBackedScreens.has(s.name),
    dataSource: ((owned || kit) && dataBackedScreens.get(s.name)?.keys) || [],
    crud: crudOf(s.name, owned || kit),
    approval: false, export: false, print: false, notifications: false, audit: false,
    tests: testsOf(s.name, s.route),
    /* The smoke run holds a redirected address to its destination's text. */
    e2eContent: SMOKE_CONTENT_ROUTES.has(ROUTE_REDIRECTS[s.route] ?? s.route),
    visualTests: false,
    accessibilityTests: AXE_SWEPT_ROUTES.has(s.route),
    securityTests: false, performanceTest: false,
    inNav: false,
    status: owned || kit ? 'IMPLEMENTED' : 'DISCOVERED',
    blockers: external ? [`EXTERNAL_DEPENDENCY: ${external}`] : [],
    dependencies: [],
    evidence: [],
    flags: [],
  })
}

/** A hand-off whose old screen is no longer in the design inventory (4.1.3).
 *
 *  `route-redirects.json` is the one list the router, the smoke run and the
 *  e2e spec read. A pair whose old route is also a feature-map screen is
 *  recorded REDIRECT by the SPEC loop above. A pair whose old screen was a
 *  design board that has since been retired has no row left to carry the
 *  route, so the hand-off itself is recorded here, borrowing the canonical
 *  screen's coverage metadata: the old address is not a screen, it renders
 *  nothing and is skipped by the sweeps like every other REDIRECT entry. */
const redirectRoutes = new Set(entries.map((e) => e.route))
for (const [from, to] of Object.entries(ROUTE_REDIRECTS)) {
  if (redirectRoutes.has(from)) continue
  const dest = entries.find((e) => e.route === to)
  const slug = from.replace(/^\//, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '')
  const name = slug.split('-').filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join('-')
  entries.push({
    ...(dest ?? {}),
    screenId: `R-${slug}`,
    name,
    title: name.replace(/-/g, ' '),
    route: from,
    surface: dest?.surface ?? 'app',
    shell: dest?.shell ?? 'AppShell',
    module: dest?.module ?? null,
    permissions: dest?.permissions ?? [],
    category: 'REDIRECT',
    domain: dest?.domain ?? 'workshop',
    owner: dest?.owner ?? '08',
    source: ['route-redirect'],
    designSource: null,
    designMobileSource: null,
    featureMapSource: null,
    mobileType: dest?.mobileType ?? 'B-responsive',
    purpose: `Hands off to ${to}.`,
    e2eContent: SMOKE_CONTENT_ROUTES.has(to),
    inNav: false,
    status: 'IMPLEMENTED',
    blockers: [],
    dependencies: [],
    evidence: [],
    flags: [],
  })
}

/** Every route `routes/index.tsx` names must have a registry entry — its own,
 *  or, for a print view, that of the screen it is a view of. Without this a
 *  screen routed outside the generated tables is not in the registry, and
 *  `check-design-coverage` cannot see it. Runs inside `npm run registry`, so
 *  `npm run gates` fails the same way a missing entry would. Prints names and
 *  routes only: a developer tool, not user-facing text. */
const REGISTERED_ROUTES = new Set(entries.map((e) => e.route))
const REGISTERED_NAMES = new Set(entries.map((e) => e.name))
/* `:param` routes are held out of ROUTED_ONLY until the sweeps can visit
 * them (see there); they are listed on every run so they stay visible. */
const PARAM_ROUTES_HELD = ROUTE_LITERALS.filter((r) => r.kind !== 'view' && r.route.includes(':'))
const UNREGISTERED_ROUTES = ROUTE_LITERALS.filter((r) => !PARAM_ROUTES_HELD.includes(r)).filter((r) =>
  r.kind === 'view' ? !REGISTERED_NAMES.has(r.name) : !REGISTERED_ROUTES.has(r.route)
)
if (PARAM_ROUTES_HELD.length) {
  console.log(`  held out until the sweeps take a sample id: ${PARAM_ROUTES_HELD.map((r) => r.route).join(', ')}`)
}
if (UNREGISTERED_ROUTES.length) {
  console.error('routes in src/routes/index.tsx with no MASTER_REGISTRY entry:')
  for (const r of UNREGISTERED_ROUTES) console.error(`  ${r.route}  (${r.name}, ${r.kind})`)
  process.exitCode = 1
}

// ── computed flags ───────────────────────────────────────────────────────────

const byRoute = new Map()
for (const e of entries) {
  if (!byRoute.has(e.route)) byRoute.set(e.route, [])
  byRoute.get(e.route).push(e)
}

for (const e of entries) {
  const f = e.flags
  const product = e.category === 'PRODUCT'
  const rendered = e.status === 'IMPLEMENTED'

  if (product && !rendered) f.push('PLACEHOLDER')          // renders PendingScreen today
  if (byRoute.get(e.route).length > 1) f.push('DUPLICATE') // two entries claim one route
  if (rendered && e.mobileType === 'A-designed' && e.mobile !== 'DONE') f.push('MOBILE_MISSING')
  if (rendered && e.mobile === 'MISSING' && e.mobileType !== 'native-frame') f.push('DESKTOP_ONLY')
  if (rendered && e.tablet === 'MISSING') f.push('TABLET_MISSING')
  if (rendered && e.arabic !== 'VERIFIED') f.push('ARABIC_MISSING')
  /* Only a real hazard, not merely "no RTL run has looked at this". The flag
   * says broken; firing it on every clean-but-unexercised screen is what made
   * it meaningless. Absence of verification is carried by `rtl: 'PARTIAL'`. */
  if (rendered && e.rtl === 'MISSING') f.push('RTL_BROKEN')
  if (product && !e.tests.e2e) f.push('UNTESTED')
  if (product && e.tests.e2e && !e.e2eContent && rendered) f.push('NO_CONTENT_ASSERTION')
  /* MOCK_ONLY names a screen that renders business rows from fixtures when it
   * should be reading them through the repository seam. The auth and public
   * surfaces read no collection by design: a login form talks to /auth, a
   * pricing page has no rows to fetch. Counting them under BLK-004 made the
   * blocker 62 screens larger than the wiring work it names and, since none
   * of them could ever call `useCollection`, kept it from closing. They carry
   * CONTENT_ONLY instead so the registry still says why `dataBacked` is false. */
  /* `RolesPermissions` is the one screen whose entire content is
   * `@/data/rbac` — the compiled RBAC matrix `packages/contract/src/rbac.ts`
   * generates at build time. Changing what it shows is a contract change and
   * a regeneration (RB-13's own review notes say as much), never a runtime
   * write, so there is no collection for it to be `dataBacked` by design —
   * the same reason the auth/public surfaces carry CONTENT_ONLY rather than
   * MOCK_ONLY. Named rather than a general "imports @/data/rbac" rule: most
   * of that import's other readers are action screens using it alongside a
   * real collection, where the rule must not fire. */
  const staticMatrixContent = e.name === 'RolesPermissions'
  /* `UserSettings` and `CustomerApp.Profile` used to sit here as the two
   * identity-only screens: `useSession()` and `usePreferences()` and nothing a
   * `useCollection` could read even in principle, which is why they were named
   * rather than caught by a rule. Both have since grown the real persisted
   * behaviour their designs show — `CustomerApp.Profile` reads and edits the
   * signed-in customer's own record (`GET/PATCH /portal/customer/profile`) and
   * files its data-erasure request through `POST /customer-app/erasure-requests`;
   * `UserSettings` reads the signed-in user's own account record and persists
   * language/theme per user (`GET/PATCH /user-preferences`, `user_prefs`,
   * 0168) while still applying the choice through `PreferencesProvider`
   * first. Each is credited `dataBacked` by its accessor calls under the
   * normal rules, so the named exemption is removed rather than widened: a
   * screen that falls back to identity-only rendering would need its own
   * named line again, on its own facts. */
  /* `Native.Android`/`Native.iOS` render `native-build.ts`, a build-time
   * constant `scripts/check-native-claims.mjs` verifies against the actual
   * native projects (version against the manifest/plist, each capability
   * against an installed Capacitor plugin, each gap against one being
   * absent) — the same "checked artifact, not a runtime row" shape
   * `staticMatrixContent` already carries for the RBAC matrix. There is no
   * collection for either screen to be `dataBacked` by; the number on the
   * screen is honest because a CI gate would fail if it drifted from the
   * project it describes, not because a server returned it. */
  const verifiedBuildContent = e.name === 'Native.Android' || e.name === 'Native.iOS'
  /* `Sales-Guide` (BLK-013 wave 2, pack AG) is a training handbook for
   * service advisors — the stages of a service sale, suggested answers to
   * objections, links to the real tools. Its reference screen
   * (project/spec-shots/235-Sales-Guide.png) shows fixed guidance and no
   * record of anything: nothing is created, no customer or figure appears,
   * so there is no collection it could read even in principle. It used to
   * render a GapCard waiting for a `salesGuide` collection that would only
   * ever have held the same fixed text. Named, like the entries above, rather
   * than a rule a fabricated screen could fall into by accident; the screen
   * itself claims no statistic (see its docblock). */
  const guideContent = e.name === 'Sales-Guide'
  const contentSurface =
    e.surface === 'auth' || e.surface === 'public' || staticMatrixContent || verifiedBuildContent || guideContent
  const noBackend = isHonestGap(e.name, e.route)
  if (product && rendered && !e.dataBacked && !contentSurface && !noBackend) f.push('MOCK_ONLY')
  /* The guard (`lib/content-only.mjs`): the label is earned by the source, not
   * the surface. An auth/public screen that calls `fetch` or a collection hook
   * itself is not content-only; it carries DIRECT_FETCH instead, so the
   * registry says why, and its load states stay owed. */
  const fetches = screensFetchingData.has(e.name)
  if (product && rendered && !e.dataBacked && contentSurface && !mayCarryContentOnly({ contentSurface, fetches })) {
    f.push('DIRECT_FETCH')
  }
  if (product && rendered && !e.dataBacked && mayCarryContentOnly({ contentSurface, fetches })) {
    f.push('CONTENT_ONLY')
    /* The ladder rule: a content-only auth page has no read, so loading,
     * empty and error are 'N/A' (one it genuinely renders stays 'DONE'). */
    if (contentOnlyLadder(e)) {
      e.loadingState = contentOnlyLoadState(e.loadingState)
      e.emptyState = contentOnlyLoadState(e.emptyState)
      e.errorState = contentOnlyLoadState(e.errorState)
    }
  }
  if (product && rendered && !e.dataBacked && !contentSurface && noBackend) f.push('NO_BACKEND')
  if (product && e.surface !== 'auth' && e.surface !== 'public' && !e.module) f.push('NO_RBAC_MODULE')
}

/** A `.dc.html` on disk that no registry entry claims. This is the check that
 *  catches SCREEN_MAP.md falling behind the design bundle. */
const registeredNames = new Set(entries.map((e) => e.name))
const unregistered = [...designDesktop].filter((n) => !registeredNames.has(n))

/** A screen component that no route reaches. Walks imports from routes/index.tsx
 *  outward, so a component used only by another screen still counts as reached. */
function reachableScreenFiles() {
  const screensDir = path.join(APP, 'src/screens')
  const all = []
  ;(function walk(dir) {
    // Code-point order, as Linux readdir already returns it: Windows returns
    // case-insensitive order, which reshuffled BLK-010 on every Windows run.
    const entries = fs.readdirSync(dir, { withFileTypes: true })
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    for (const f of entries) {
      const p = path.join(dir, f.name)
      if (f.isDirectory()) walk(p)
      else if (f.name.endsWith('.tsx') || f.name.endsWith('.ts')) all.push(p)
    }
  })(screensDir)

  // Both alias and relative imports — a helper module pulled in as './types'
  // is reached just as surely as one imported as '@/screens/...'.
  // Dynamic imports — `import('@/screens/domains/workshop')` — must be walked
  // too, otherwise every screen loaded through `lazyBarrel()` or `lazyNamed()`
  // appears orphaned.
  const importsOf = (src) => [
    ...src.matchAll(/from '([^']+)'/g),
    ...src.matchAll(/import\('([^']+)'\)/g),
  ].map((m) => m[1])
  const resolve = (spec, fromFile) => {
    const base = spec.startsWith('@/') ? path.join(APP, 'src', spec.slice(2))
      : spec.startsWith('.') ? path.resolve(path.dirname(fromFile), spec)
      : null
    if (!base) return null
    for (const cand of [`${base}.tsx`, `${base}.ts`, path.join(base, 'index.tsx'), path.join(base, 'index.ts')]) {
      if (fs.existsSync(cand)) return cand
    }
    return null
  }
  const routesFile = path.join(APP, 'src/routes/index.tsx')
  const reached = new Set()
  const queue = importsOf(routesSrc).map((s) => resolve(s, routesFile)).filter(Boolean)
  while (queue.length) {
    const file = queue.pop()
    if (reached.has(file)) continue
    reached.add(file)
    for (const spec of importsOf(read(file))) {
      const r = resolve(spec, file)
      if (r && !reached.has(r)) queue.push(r)
    }
  }
  return { all, reached }
}
const { all: screenFiles, reached } = reachableScreenFiles()

/** Unreachable on purpose, and reviewed as such.
 *
 *  A file here carries its own doc comment disclosing that it is deliberately
 *  unwired, not forgotten. Remove an entry once that disclosure is retired —
 *  the work it deferred lands, or the file is deleted; add one only with the
 *  same kind of disclosure written at the file itself, or this list becomes
 *  where dead code hides silently. Every other unreachable file is a bug.
 *
 *  - `landing/homepage/SocialProofBand.tsx` — a reserved social-proof
 *    section with no real testimonials or logos to fill it yet. Its own doc
 *    comment: "Phase 1 omits this section... not composed into Landing.tsx
 *    yet for that reason."
 *  - `public/sections/*` (10 files) — the approved public-site section
 *    library. Nine of its nineteen members are composed into the public
 *    pages; these ten are not composed into any page yet, so no route
 *    reaches them. They are the same library the site is built from, not a
 *    superseded copy of something else, so they are kept rather than
 *    deleted — each carries the disclosure at the file itself.
 *  - `feature/layouts.ts` and `feature/FeatureLayouts.tsx` — the
 *    feature-screen layout system. The behaviour half is live and asserted
 *    by `tests/unit/feature-definitions.test.ts`; the renderer half is not
 *    composed into the generic feature-screen kit yet. Deleting the
 *    renderer half would strand the tested half, so both are kept, each
 *    with the disclosure at the file itself.
 */
const RETAINED_REFERENCE = [
  'src/screens/feature/FeatureLayouts.tsx',
  'src/screens/feature/layouts.ts',
  'src/screens/public/landing/homepage/SocialProofBand.tsx',
  'src/screens/public/sections/CtaBanner.tsx',
  'src/screens/public/sections/Hero.tsx',
  'src/screens/public/sections/HowItWorks.tsx',
  'src/screens/public/sections/LeadField.tsx',
  'src/screens/public/sections/LeadOutcome.tsx',
  'src/screens/public/sections/PartnerLogos.tsx',
  'src/screens/public/sections/Testimonials.tsx',
  'src/screens/public/sections/TrustBand.tsx',
  'src/screens/public/sections/ValueProposition.tsx',
]

/* Repository-relative, '/'-separated and sorted by code unit, so this list is
 * the same on every platform. It is committed -- BLK-010's detail, the gap
 * report's "Screen files no route reaches", and MASTER_REGISTRY's
 * orphanScreenFiles -- and the CI gate re-runs this generator and fails if
 * what it produces differs from what was committed. `path.relative` gives
 * backslashes on Windows, and the directory walk's order is whatever the
 * filesystem hands back, so a registry generated on Windows could never match
 * one generated on Linux: the gate failed on separators and on case ordering
 * alone, with nothing in the repository actually out of date. */
const unreached = screenFiles
  .filter((f) => !reached.has(f))
  .map((f) => path.relative(APP, f).split(path.sep).join('/'))
  .sort()
const retainedFiles = unreached.filter((f) => RETAINED_REFERENCE.includes(f))
const orphanFiles = unreached.filter((f) => !RETAINED_REFERENCE.includes(f))

// A path that stops existing should fail loudly rather than sit in the list
// forever pretending to protect something.
const staleRetained = RETAINED_REFERENCE.filter((f) => !fs.existsSync(path.join(APP, f)))
if (staleRetained.length) {
  console.error(`  RETAINED_REFERENCE names files that no longer exist: ${staleRetained.join(', ')}`)
  process.exitCode = 1
}

/** What the tablet sweep actually covers, read from the sweep itself.
 *
 *  `e2e/tablet.spec.ts` declares its viewports as a literal table, so the
 *  viewport count reported here is the count that ran rather than a figure
 *  typed into this file and left to rot. No spec, no coverage.
 *
 *  The screen count used to come the same way — counting `{ path: }` object
 *  literals in a hand-written `SCREENS` array. BLK-008 was exactly that
 *  array being a six-screen sample rather than the inventory. The spec now
 *  builds `SCREENS` from every entry in `src/data/generated/master-registry`
 *  (`SCREENS = REGISTRY.map(...)`, the same registry `entries` below is
 *  built from) instead of a literal array, so a literal-counting regex would
 *  silently read back 1. Detect that shape by the import instead, and read
 *  the count from `entries.length` — still the numbers that ran, since the
 *  registry the spec imports at test time is the same one written here. */
const tabletSpecPath = path.join(APP, 'e2e/tablet.spec.ts')
const tabletSweep = (() => {
  if (!fs.existsSync(tabletSpecPath)) return { present: false, viewports: 0, screens: 0 }
  const src = read(tabletSpecPath)
  const block = (name) => (new RegExp(`const ${name} = \\[([\\s\\S]*?)\\n\\]`).exec(src) ?? [, ''])[1]
  const portrait = (block('PORTRAIT').match(/\{\s*name:/g) ?? []).length
  const sweepsFullRegistry = /from ['"][^'"]*master-registry['"]/.test(src) && /SCREENS = REGISTRY\b/.test(src)
  const screens = sweepsFullRegistry
    ? entries.length
    : (block('SCREENS').match(/\{\s*path:/g) ?? []).length
  // Landscape is derived from portrait in the spec, so each device is two.
  return { present: portrait > 0, viewports: portrait * 2, screens }
})()

// ── the status ladder ────────────────────────────────────────────────────────

/* `CapabilityStatus` declares twelve values and registry-types.ts says what
 * they are for: "Progression, not a boolean. IMPLEMENTED only means a real
 * component renders — it is the floor, not the Definition of Done."
 * build-map.mjs tells an agent that "PRODUCTION_READY is the top of an
 * eight-rung status ladder". Until now this generator emitted exactly two of
 * them, IMPLEMENTED and DISCOVERED, so `productionReady` in STATUS.json was 0
 * for every screen in the product and always would be: nothing could ever set
 * it. A total that cannot move is not a measurement.
 *
 * The rungs below are cumulative — each requires everything under it — and
 * every one is read from evidence this file already computes. The middle is
 * deliberately moderate, so the ladder discriminates rather than parking the
 * whole inventory on one rung; the top is deliberately strict, so reaching it
 * means something.
 *
 *   IMPLEMENTED       a real component renders (the floor, unchanged)
 *   DATA_BACKED       + it reads a real collection through the repository
 *   TESTED            + a browser asserts its content, and a vitest test
 *                       imports and renders the screen itself
 *   VISUAL_VERIFIED   + desktop, tablet and mobile layouts are all done
 *   PRODUCTION_READY  + Arabic and RTL are browser-verified, and it has
 *                       loading, empty and error states
 *
 * Two fields joined the top rung in batch 9, once each had a detector that
 * could say yes. `successState` was the literal 'MISSING' everywhere, so
 * requiring it would have put the rung at zero by construction; it is now
 * read from the toast and `SuccessState` calls a screen's writes reach, and a
 * screen that writes nothing is 'N/A', which does not hold it back.
 * `accessibility` covered the twelve routes axe swept; the inventory sweep
 * now covers every route, which is the condition this note set for it.
 *
 * Off the ladder entirely: REFERENCE_ONLY is a category, not an achievement;
 * REDIRECT is an address that hands off to another entry's screen;
 * and an entry with an open blocker is BLOCKED wherever it would otherwise
 * sit — a blocked screen is not "nearly ready", it is stopped. */
const ladderRungOf = (e) => {
  if (e.category === 'REFERENCE_ONLY') return 'REFERENCE_ONLY'
  if (e.category === 'REDIRECT') return 'REDIRECT'
  if (e.status !== 'IMPLEMENTED') return e.status
  if (e.blockers.length) return 'BLOCKED'
  if (e.category !== 'PRODUCT') return 'IMPLEMENTED'

  /* CONTENT_ONLY auth pages read nothing by design, so the data rung is
   * satisfied for them; every rung above it still applies (DECISIONS.md,
   * 2026-11-29). The flag itself is guarded in `lib/content-only.mjs`. */
  if (!e.dataBacked && !contentOnlyLadder(e)) return 'IMPLEMENTED'
  if (!(e.e2eContent && e.tests.component)) return 'DATA_BACKED'
  if (!(e.desktop === 'DONE' && e.tablet === 'DONE' && e.mobile === 'DONE')) return 'TESTED'
  if (!(e.arabic === 'VERIFIED' && e.rtl === 'VERIFIED' &&
        e.loadingState !== 'MISSING' && e.emptyState !== 'MISSING' && e.errorState !== 'MISSING' &&
        e.accessibility === 'DONE' && e.successState !== 'MISSING')) {
    return 'VISUAL_VERIFIED'
  }
  return 'PRODUCTION_READY'
}

/* What the top rung is waiting on, per requirement, over the capabilities that
 * have cleared everything below it. A zero at the top is only useful if it
 * says why it is zero — otherwise it reads exactly like the structural zero it
 * replaced. */
const topRungBlockers = () => {
  const at = entries.filter((e) => ladderRungOf(e) === 'VISUAL_VERIFIED')
  const missing = (pred) => at.filter(pred).length
  return {
    capabilitiesOneRungBelow: at.length,
    waitingOn: {
      rtl: missing((e) => e.rtl !== 'VERIFIED'),
      arabic: missing((e) => e.arabic !== 'VERIFIED'),
      emptyState: missing((e) => e.emptyState === 'MISSING'),
      errorState: missing((e) => e.errorState === 'MISSING'),
      loadingState: missing((e) => e.loadingState === 'MISSING'),
      accessibility: missing((e) => e.accessibility !== 'DONE'),
      successState: missing((e) => e.successState === 'MISSING'),
    },
  }
}

/* `rendered` and the flag pass above both mean "a real component renders",
 * which they read off `status === 'IMPLEMENTED'`. Raising entries up the
 * ladder would silently empty both, so the set is taken first and the rollups
 * below use it. */
const RENDERS_REAL_COMPONENT = new Set(
  entries.filter((e) => e.status === 'IMPLEMENTED').map((e) => e.screenId)
)
/* Use this, never `status === 'IMPLEMENTED'`, below this line. Once the ladder
 * raises an entry to DATA_BACKED or above, that comparison is false for a
 * screen that renders perfectly well, and every count built on it silently
 * collapses to the floor's population. */
const rendersRealComponent = (e) => RENDERS_REAL_COMPONENT.has(e.screenId)
const ladderSummary = topRungBlockers()
for (const e of entries) e.status = ladderRungOf(e)

// ── rollups ──────────────────────────────────────────────────────────────────

const product = entries.filter((e) => e.category === 'PRODUCT')
const rendered = entries.filter((e) => RENDERS_REAL_COMPONENT.has(e.screenId))
const rtlVerified = entries.filter((e) => e.rtl === 'VERIFIED').length
const count = (list, pred) => list.filter(pred).length

const totals = {
  capabilities: entries.length,
  product: product.length,
  referenceOnly: count(entries, (e) => e.category === 'REFERENCE_ONLY'),
  externalDependency: count(entries, (e) => e.category === 'EXTERNAL_DEPENDENCY'),
  redirect: count(entries, (e) => e.category === 'REDIRECT'),
  rendered: rendered.length,
  placeholder: count(entries, (e) => e.flags.includes('PLACEHOLDER')),
  designedMobileOwed: count(entries, (e) => e.flags.includes('MOBILE_MISSING')),
  untested: count(entries, (e) => e.flags.includes('UNTESTED')),
  mockOnly: count(entries, (e) => e.flags.includes('MOCK_ONLY')),
  noBackend: count(entries, (e) => e.flags.includes('NO_BACKEND')),
  dataBacked: count(entries, (e) => e.dataBacked),
  e2eCovered: count(entries, (e) => e.tests.e2e),
  contentAsserted: count(entries, (e) => e.e2eContent),
  renderedWithoutAssertion: count(entries, (e) => rendersRealComponent(e) && !e.e2eContent),
  hasLoadingState: count(entries, (e) => e.loadingState === 'DONE'),
  hasErrorState: count(entries, (e) => e.errorState === 'DONE'),
  hasEmptyState: count(entries, (e) => e.emptyState === 'DONE'),
  hasSuccessState: count(entries, (e) => e.successState === 'DONE'),
  axeSwept: count(entries, (e) => e.accessibility === 'DONE'),
  successStateOwed: count(entries, (e) => e.successState === 'MISSING' && (e.crud.create || e.crud.update || e.crud.delete)),
  tabletVerified: count(entries, (e) => e.tablet === 'DONE'),
  arabicVerified: count(entries, (e) => e.arabic === 'VERIFIED'),
  rtlHazards: count(entries, (e) => e.rtl === 'MISSING'),
  goldenPaths: GOLDEN_PATH_NAMES.length,
  goldenPathsMeasured: Boolean(goldenRun),
  goldenPathsPassing: goldenPassing,
  goldenPathsFailing: goldenFailing,
  goldenPathsUnwritten: goldenUnwritten,
  crudCreate: count(entries, (e) => e.crud.create),
  crudRead: count(entries, (e) => e.crud.read),
  crudUpdate: count(entries, (e) => e.crud.update),
  crudDelete: count(entries, (e) => e.crud.delete),
  unregisteredDesigns: unregistered.length,
  orphanScreenFiles: orphanFiles.length,
  productionReady: count(entries, (e) => e.status === 'PRODUCTION_READY'),
}

const groupBy = (list, key) => list.reduce((acc, e) => {
  const k = typeof key === 'function' ? key(e) : e[key]
  ;(acc[k] ??= []).push(e)
  return acc
}, {})

const rollup = (list) => ({
  total: list.length,
  rendered: count(list, (e) => rendersRealComponent(e)),
  placeholder: count(list, (e) => e.flags.includes('PLACEHOLDER')),
  mobileOwed: count(list, (e) => e.flags.includes('MOBILE_MISSING')),
  e2e: count(list, (e) => e.tests.e2e),
  dataBacked: count(list, (e) => e.dataBacked),
})

const bySurface = Object.fromEntries(Object.entries(groupBy(entries, 'surface')).map(([k, v]) => [k, rollup(v)]))
const byDomain = Object.fromEntries(Object.entries(groupBy(entries, 'domain')).map(([k, v]) => [k, rollup(v)]))
const byModule = Object.fromEntries(
  Object.entries(groupBy(entries.filter((e) => e.module), 'module')).map(([k, v]) => [k, rollup(v)])
)

// ── emit ─────────────────────────────────────────────────────────────────────

/** The date the *inputs* last changed, not the date this ran.
 *
 *  A wall-clock stamp makes every generated file differ on any later day, which
 *  turns the "registry is current" CI check into a calendar check: it would have
 *  failed every run dated after the commit, for a diff of twelve identical date
 *  lines. Deriving it from the last commit keeps regeneration idempotent between
 *  commits, so that check tests content drift, which is what it is for.
 *
 *  `SOURCE_DATE` still overrides, and a repository with no commits yet falls
 *  back to today. */
function inputDate() {
  if (process.env.SOURCE_DATE) return process.env.SOURCE_DATE
  try {
    return execFileSync('git', ['log', '-1', '--format=%cs'], { cwd: REPO, encoding: 'utf8' }).trim()
      || new Date().toISOString().slice(0, 10)
  } catch {
    return new Date().toISOString().slice(0, 10)
  }
}
const stamp = inputDate()
const outputs = []

outputs.push(write(path.join(CONTROL, 'MASTER_REGISTRY.json'), JSON.stringify({
  generatedAt: stamp,
  generator: 'app/scripts/build-registry.mjs',
  note: 'Discovered from the repository. Never hand-edit; re-run the generator.',
  totals,
  unregisteredDesigns: unregistered,
  orphanScreenFiles: orphanFiles,
  entries,
}, null, 2) + '\n'))

outputs.push(write(path.join(CONTROL, 'STATUS.json'), JSON.stringify({
  generatedAt: stamp, totals,
  /* The ladder, with its top rung's zero explained. `productionReady: 0` was
   * true before this existed too, but for the wrong reason — nothing could
   * set it. It is measured now, and what it is waiting on is named, so the
   * next person reads a work item instead of a mystery. */
  statusLadder: {
    note: 'Cumulative rungs from app/scripts/build-registry.mjs. REFERENCE_ONLY and REDIRECT are categories ' +
      'rather than rungs, and BLOCKED replaces whatever rung an entry with an open blocker ' +
      'would otherwise hold.',
    rungs: Object.fromEntries(
      ['DISCOVERED', 'IMPLEMENTED', 'DATA_BACKED', 'TESTED', 'VISUAL_VERIFIED',
       'PRODUCTION_READY', 'BLOCKED', 'REFERENCE_ONLY', 'REDIRECT']
        .map((rung) => [rung, count(entries, (e) => e.status === rung)])
    ),
    topRung: ladderSummary,
  },
  bySurface, byDomain, byModule,
}, null, 2) + '\n'))

/** Counted once, here, so the suite notes below and the per-entry records
 *  above cannot disagree about the same fact. */
const screensWithComponentTest = count(entries, (e) => e.tests?.component)
const screensWithUnitTest = count(entries, (e) => e.tests?.unit)

/** Whether the Playwright suite still has its 390x844 project. `mobile` read
 *  `present: false, note: 'W3 — Agent 18'` while that project ran every spec
 *  on every push and release gate RB-13 decided on its results. */
const MOBILE_PROJECT_EXISTS = /name:\s*'mobile'/.test(
  fs.existsSync(path.join(APP, 'playwright.config.ts')) ? readApp('playwright.config.ts') : ''
)
const screensWithMobileDone = count(entries, (e) => e.mobile === 'DONE')

/** The server suite, by file. `api` reported `covered: 0, of: 0` — zero of
 *  zero — while 54 spec files ran green in CI against a real database. */
const SERVER_TEST_DIR = path.join(REPO, 'server', 'tests')
const SERVER_TEST_FILES = fs.existsSync(SERVER_TEST_DIR)
  ? fs.readdirSync(SERVER_TEST_DIR).filter((f) => /\.test\.ts$/.test(f)).length
  : 0

/** The specs that decide the security gates, named rather than counted. */
const SECURITY_SPECS = fs.existsSync(SERVER_TEST_DIR)
  ? fs.readdirSync(SERVER_TEST_DIR)
      .filter((f) => /^(rbac-lab|rbac-parity|authz-matrix|authz-sod|isolation|security)\.test\.ts$/.test(f))
      .map((f) => `server/tests/${f}`)
  : []

outputs.push(write(path.join(CONTROL, 'TEST_STATUS.json'), JSON.stringify({
  generatedAt: stamp,
  suites: {
    /* These four said `present: false, covered: 0` with the note "W1 — Agent 07"
     * until 2026-09-23, while the app's 146 vitest files ran green in CI on
     * every push and Agent 07 was `done` in AGENTS_LIVE.json. The notes were
     * placeholders nobody replaced with a detector, so this file — the
     * regression record W4's exit criteria are written against — reported that
     * the largest suite in the repository did not exist.
     * docs/unification/scan/G-quality-release.md recorded that contradiction
     * and it stayed open. They are read from the test files now. */
    unit:        { runner: 'vitest', present: VITEST_SCREEN_TESTS.fileCount > 0,
                   covered: screensWithUnitTest, of: entries.length,
                   note: `${VITEST_SCREEN_TESTS.fileCount} vitest file(s) under app/tests; ` +
                     `${screensWithUnitTest} screen(s) are exercised by a .test.ts directly. Most unit ` +
                     `tests target modules rather than screens, so this fraction understates the suite ` +
                     `and is not its coverage — it is only the part of it a screen registry can see.` },
    component:   { runner: 'vitest+RTL', present: screensWithComponentTest > 0,
                   covered: screensWithComponentTest, of: entries.length,
                   note: `${screensWithComponentTest} screen(s) are imported and rendered by a .test.tsx ` +
                     `under app/tests. tests/route-smoke.test.tsx is deliberately excluded: it names ` +
                     `screens in a string list and renders them through the router, asserting only that ` +
                     `something rendered, so counting it would credit every route with the weakest ` +
                     `possible test.` },
    integration: { runner: 'vitest+MSW', present: false, covered: 0, of: entries.length,
                   note: 'never written — msw is in app/package.json and imported by nothing, so no ' +
                     'test exercises a screen against a mocked transport. Unlike the three beside it, ' +
                     'this zero is real.' },
    api:         { runner: 'vitest (server)', present: SERVER_TEST_FILES > 0,
                   covered: null, of: null,
                   note: `${SERVER_TEST_FILES} spec file(s) under server/tests, run by the ` +
                     `"Server / Unit Tests" CI job against a real PostgreSQL with row-level security ` +
                     `in force. Coverage is per endpoint rather than per screen, so it is reported by ` +
                     `docs/09_SYSTEM_ANALYSIS/REQUIREMENTS_TRACEABILITY_MATRIX.md, not counted here — ` +
                     `null rather than 0, which would read as none.` },
    routeSmoke:  { runner: 'playwright', present: true,  covered: totals.e2eCovered, of: entries.length,
                   note: 'scripts/smoke.mjs — route checks parsed from the spec' },
    goldenPaths: goldenRun
      ? { runner: 'playwright', present: true, covered: goldenPassing, of: GOLDEN_PATH_NAMES.length,
          note: `scripts/golden-paths.mjs — ${goldenFailing} failing, ${goldenUnwritten} unwritten` }
      : { runner: 'playwright', present: false, covered: null, of: GOLDEN_PATH_NAMES.length,
          note: 'never run — no project-control/GOLDEN_PATHS.json, so nothing is known, not zero passing' },
    mobile:      { runner: 'playwright', present: MOBILE_PROJECT_EXISTS, covered: null, of: null,
                   note: MOBILE_PROJECT_EXISTS
                     ? `playwright.config.ts defines a mobile project at 390x844 that every spec runs in, ` +
                       `and scripts/golden-paths.mjs records the result per project — which is what ` +
                       `release gate RB-13 reads to decide whether a phone-facing workflow completes. ` +
                       `That is workflow completion, not layout quality: app/scripts/mobile-audit.mjs ` +
                       `measures horizontal overflow separately, and ${screensWithMobileDone} of ` +
                       `${entries.length} screens have a mobile design implemented (the per-entry ` +
                       `\`mobile\` field). None of those three is a per-screen pass count, so this ` +
                       `reports null rather than inventing one.`
                     : 'no mobile project in playwright.config.ts' },
    tablet:      { runner: 'playwright', present: tabletSweep.present,
                   covered: tabletSweep.screens, of: entries.length,
                   note: tabletSweep.present
                     ? `e2e/tablet.spec.ts — ${tabletSweep.viewports} viewports x ${tabletSweep.screens} screens` +
                       (tabletSweep.screens >= entries.length
                         ? ' (every registered capability)'
                         : ', one per layout family') +
                       ', plus a rotation across the 860px breakpoint'
                     : 'W3 — Agent 18' },
    rtl:         { runner: 'playwright', present: RTL_SWEPT_IN_CI || RTL_VERIFIED_ROUTES.size > 0,
                   covered: rtlVerified, of: entries.length,
                   note: RTL_SWEPT_IN_CI
                     ? `e2e/rtl-layout.spec.ts opens every registered capability in Arabic at desktop ` +
                       `and 390px and asserts documentElement.dir is rtl with no horizontal overflow — ` +
                       `${rtlVerified} of ${entries.length} verified. The shortfall is screens whose ` +
                       `source hard-codes a physical direction: the sweep proves a layout FITS, never ` +
                       `that it mirrored correctly, so it cannot clear those. Geometry only — whether ` +
                       `the words are Arabic is audit-arabic.mjs's claim, not this one.`
                     : `scripts/smoke.mjs asserts documentElement.dir flips to rtl on ` +
                       `${RTL_VERIFIED_ROUTES.size} route(s). The Arabic dictionary is checked separately ` +
                       `and completely by check-i18n; this is the browser half, and it is one route, not ` +
                       `the inventory.` },
    a11y:        { runner: 'axe', present: AXE_SWEPT_ROUTES.size > 0,
                   covered: AXE_SWEPT_ROUTES.size, of: entries.length,
                   note: `e2e/a11y.spec.ts sweeps ${AXE_SWEPT_ROUTES.size} route(s) with axe-core in its ` +
                     `own CI job, one per shell family, serious/critical failing outright and colour ` +
                     `contrast ratcheted per screen in BASELINE.json. The static half (check-a11y, ` +
                     `lint:a11y) covers every file.` },
    visual:      { runner: null, present: false, covered: 0, of: entries.length,
                   note: 'not running — e2e/visual.spec.ts exists for the hero routes, but it is opt-in ' +
                     '(VISUAL=1), no CI job sets it and no baseline screenshot is committed, so nothing ' +
                     'is compared and no screen is visually verified in the regression sense. e2e/tablet.spec.ts ' +
                     'asserts layout properties (no overflow, the right shell, hittable controls) across ' +
                     'eight viewports, which is what stands in for it today and is not the same claim.' },
    security:    { runner: 'vitest (server)', present: SECURITY_SPECS.length > 0,
                   covered: null, of: null,
                   note: `${SECURITY_SPECS.join(', ')} — the RBAC lab, the permission matrix and its ` +
                     `server/client parity, segregation of duties, and cross-tenant isolation. These are ` +
                     `what release gates RB-04, RB-05 and RB-08 read; they decide per assertion, not per ` +
                     `screen, so a screen count would misdescribe them.` },
  },
}, null, 2) + '\n'))

/** Blockers are computed, not authored — a blocker you have to remember to add
 *  is a blocker you forget to add. The token gate records its own counts, so
 *  read them rather than duplicating the hue analysis here. */
const baselinePath = path.join(CONTROL, 'BASELINE.json')
const brandViolations = fs.existsSync(baselinePath)
  ? JSON.parse(read(baselinePath)).forbiddenColours ?? 0
  : 0

// BLK-003 cannot be computed from the registry the way the others are — no
// repo scan can prove a credential was rotated on GitHub's side. It clears
// only when project-control/SECRET_ROTATION_LOG.json carries a dated,
// attributed entry for it, so "cleared" stays an auditable record rather than
// a line someone quietly deleted.
const rotationLogPath = path.join(CONTROL, 'SECRET_ROTATION_LOG.json')
const rotationLog = fs.existsSync(rotationLogPath)
  ? JSON.parse(read(rotationLogPath)).rotations ?? []
  : []
const patsRotationConfirmed = rotationLog.some((r) => r.id === 'BLK-003')

/** NO_BACKEND screens whose backend has landed while the screen itself is not
 *  wired to it yet. They stay in BLK-013's inventory, because NO_BACKEND is
 *  read from the screen (what the visitor sees is still the gap state), not
 *  from this list. What changes is the remaining work, which is named: wire
 *  the screen. Each endpoint is checked against the server's route source, so
 *  an entry naming a route that does not exist claims nothing. Delete an
 *  entry once its screen reads the endpoint; the screen then leaves the
 *  inventory by itself. */
const BACKEND_LANDED = {}
const serverRouteSource = (() => {
  const dir = path.join(REPO, 'server', 'src', 'routes')
  if (!fs.existsSync(dir)) return ''
  return fs
    .readdirSync(dir, { recursive: true })
    .filter((f) => String(f).endsWith('.ts'))
    .map((f) => read(path.join(dir, String(f))))
    .join('\n')
})()
const routeDeclared = (endpoint) => {
  const [method, route] = endpoint.split(' ')
  return new RegExp(`app\\.${method.toLowerCase()}\\(\\s*['\`]${route.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}['\`]`).test(serverRouteSource)
}
const backendLandedFor = (name) => {
  const landed = BACKEND_LANDED[name]
  if (!landed || !landed.endpoints.every(routeDeclared)) return {}
  return { backend: { status: 'LANDED', endpoints: landed.endpoints, remaining: landed.remaining } }
}

/** BLK-013's per-screen inventory: every registry entry that still carries
 *  NO_BACKEND. Written into BLOCKERS.json so agents, the dashboard and the
 *  release-gate evidence can list the 42 (or whatever the count is) rather
 *  than only cite a total. Cleared per screen as each collection lands. */
const noBackendScreens = entries
  .filter((e) => (e.flags ?? []).includes('NO_BACKEND'))
  .map((e) => ({
    screenId: e.screenId,
    name: e.name,
    title: e.title,
    route: e.route,
    surface: e.surface,
    module: e.module ?? null,
    domain: e.domain ?? null,
    purpose: e.purpose ?? null,
    owner: e.owner ?? null,
    ...backendLandedFor(e.name),
  }))
  .sort((a, b) => (a.route || '').localeCompare(b.route || '') || a.screenId.localeCompare(b.screenId))
const backendLandedCount = noBackendScreens.filter((s) => s.backend).length

const blockers = [
  totals.placeholder && { id: 'BLK-001', severity: 'BLOCKER', title: `${totals.placeholder} product routes render PendingScreen`,
    detail: 'Violates the no-placeholder rule. Cleared only when every PRODUCT entry renders a real component.', owner: '01', wave: 'W2' },
  !totals.dataBacked && { id: 'BLK-002', severity: 'BLOCKER', title: 'No capability is backed by real data',
    detail: 'No server, database, persistence or server-side authorization exists. Gates the Definition of Done for every screen.', owner: '05', wave: 'W1' },
  !patsRotationConfirmed && { id: 'BLK-003', severity: 'BLOCKER', title: 'Three GitHub PATs were exposed in chat and are not confirmed rotated',
    detail: 'Rotate, then add secret scanning to CI. Do not reuse the exposed credentials.', owner: '06', wave: 'W0' },
  totals.mockOnly && { id: 'BLK-004', severity: 'CRITICAL', title: `${totals.mockOnly} rendered capabilities are mock-only`,
    detail: 'They render, but read fixtures rather than an API. Auth and public pages read no collection by design, and honest gap states (NO_BACKEND) are counted under BLK-013, not here. Cleared per capability as G4+ lands.', owner: '05', wave: 'W2' },
  totals.noBackend && { id: 'BLK-013', severity: 'HIGH',
    title: backendLandedCount
      ? `${totals.noBackend - backendLandedCount} rendered capabilities have no backend collection yet; ${backendLandedCount} more ${backendLandedCount === 1 ? 'has its' : 'have their'} backend and ${backendLandedCount === 1 ? 'awaits' : 'await'} screen wiring`
      : `${totals.noBackend} rendered capabilities have no backend collection yet`,
    detail: 'They show an honest empty state naming the missing collection rather than fixture data. Cleared per capability as the API grows to serve it.' +
      (backendLandedCount
        ? ' A screen whose entry carries `backend.status: LANDED` has its endpoint served and tested; it stays listed until the screen reads it, and `backend.remaining` names that work.'
        : ''),
    owner: '05', wave: 'W3',
    inventorySource: 'project-control/MASTER_REGISTRY.json flags:NO_BACKEND',
    inventoryCount: noBackendScreens.length,
    backendLandedCount,
    screens: noBackendScreens },
  totals.untested && { id: 'BLK-005', severity: 'CRITICAL', title: `${totals.untested} product capabilities have no route check`,
    detail: 'Route coverage is generated from this registry once the test harness lands.', owner: '07', wave: 'W1' },
  totals.renderedWithoutAssertion && { id: 'BLK-012', severity: 'HIGH',
    title: `${totals.renderedWithoutAssertion} rendering capabilities are visited but assert nothing`,
    detail: 'The route is checked but no content assertion covers it. A visit with no assertion is the weakest possible test.',
    owner: '07', wave: 'W2' },
  totals.designedMobileOwed && { id: 'BLK-006', severity: 'HIGH', title: `${totals.designedMobileOwed} built screens owe their designed mobile layout`,
    detail: 'A .Mobile.dc.html exists and is not yet implemented. Card lists, not narrowed tables.', owner: '18', wave: 'W3' },
  !fs.existsSync(path.join(APP, 'src/components/ui/Modal.tsx')) && { id: 'BLK-007', severity: 'CRITICAL', title: 'No modal system, so 23 CTAs do nothing',
    detail: 'Blocks every create/edit/delete flow in the ERP.', owner: '04', wave: 'W1' },
  (!tabletSweep.present
    ? { id: 'BLK-008', severity: 'HIGH', title: 'No tablet verification anywhere',
        detail: '768/820/834/1024, portrait and landscape, has never been checked.', owner: '18', wave: 'W3' }
    : tabletSweep.screens < entries.length
      ? {
          id: 'BLK-008', severity: 'MEDIUM',
          title: `Tablet verification samples ${tabletSweep.screens} screens, not the full inventory (${entries.length})`,
          detail:
            `e2e/tablet.spec.ts checks ${tabletSweep.viewports} viewports (768/820/834/1024, portrait ` +
            `and landscape) plus a rotation across the 860px breakpoint, against ${tabletSweep.screens} of ` +
            `${entries.length} registered screens. It asserts no horizontal overflow, the shell the ` +
            'width implies, and touch-target size. That is a sample, not the inventory: a screen ' +
            'outside those families can still break at tablet width. Cleared when the sweep runs ' +
            'over every registered capability.',
          owner: '18', wave: 'W3',
        }
      : false),
  totals.unregisteredDesigns && { id: 'BLK-009', severity: 'MEDIUM', title: `${totals.unregisteredDesigns} designs are not in the registry`,
    detail: `Design files with no SCREEN_MAP entry: ${unregistered.join(', ')}`, owner: '02', wave: 'W0' },
  totals.orphanScreenFiles && { id: 'BLK-010', severity: 'MEDIUM', title: `${totals.orphanScreenFiles} screen files are unreachable from any route`,
    detail: orphanFiles.join(', '), owner: '02', wave: 'W0' },
  goldenFailing && { id: 'BLK-013', severity: 'BLOCKER', title: `${goldenFailing} golden paths fail`,
    detail: 'A journey walked the path and the product could not complete it. "No critical golden-path failure" is a release blocker.', owner: '23', wave: 'W4' },
  goldenUnwritten && { id: 'BLK-014', severity: 'HIGH', title: `${goldenUnwritten} golden paths have no journey`,
    detail: goldenRun
      ? 'No spec in app/e2e declares these paths, so nothing is known about them. Unwritten is not passing.'
      : 'The runner has never run — project-control/GOLDEN_PATHS.json does not exist. Run `npm run golden`.',
    owner: '23', wave: 'W4' },
  brandViolations && { id: 'BLK-011', severity: 'MEDIUM', title: `${brandViolations} hardcoded colours sit in a forbidden hue band`,
    detail: 'The brand permits blue and orange only. Run scripts/check-tokens.mjs for the offenders.', owner: '04', wave: 'W1' },
].filter(Boolean)

outputs.push(write(path.join(CONTROL, 'BLOCKERS.json'), JSON.stringify({
  generatedAt: stamp, open: blockers.length, blockers,
}, null, 2) + '\n'))

/** Dataset for the follow-up deck. Same shape build-tracker-data.mjs emitted,
 *  now sourced from the registry so the deck and the gates cannot disagree. */
const domainOrder = ['workshop', 'crm', 'parts', 'procurement', 'accounting', 'hr', 'ai', 'admin',
  'auth', 'portals', 'customerapp', 'website', 'ui', 'featuremap']
const trackerDomains = domainOrder
  .filter((id) => entries.some((e) => e.domain === id))
  .map((id) => ({
    id,
    label: DOMAIN_LABEL[id] ?? id,
    group: DOMAIN_GROUP[id] ?? '—',
    agent: DOMAIN_AGENT[id] ?? '—',
    items: entries.filter((e) => e.domain === id).map((e) => ({
      name: e.title,
      route: e.route,
      status: rendersRealComponent(e) ? (e.source[0] === 'feature-map' ? 'kit' : 'built') : 'pending',
      mobile: e.mobileType === 'A-designed' ? 'designed' : 'responsive',
      mobileDone: e.mobile === 'DONE',
      source: e.source[0] === 'feature-map' ? 'spec' : 'design',
      category: e.category,
    })),
  }))
outputs.push(write(path.join(CONTROL, 'tracker/tracker-data.json'), JSON.stringify({
  generatedAt: stamp,
  domains: trackerDomains,
  totals: { total: entries.length, built: totals.rendered, designedMobile: count(entries, (e) => e.mobileType === 'A-designed') },
}, null, 2) + '\n'))

/** The typed slice the app itself reads — routes and generated tests bind to
 *  this, so adding a capability to the registry adds its route check for free. */
outputs.push(write(path.join(APP, 'src/data/generated/master-registry.ts'),
`// GENERATED by scripts/build-registry.mjs — do not edit by hand.
// The authoritative capability inventory. Routes and route tests are derived
// from this, so a capability cannot exist without appearing in coverage.
import type { RegistryEntry } from '../registry-types'

export const REGISTRY_GENERATED_AT = '${stamp}'

export const REGISTRY: readonly RegistryEntry[] = ${JSON.stringify(
  entries.map((e) => ({
    screenId: e.screenId, name: e.name, title: e.title, route: e.route, surface: e.surface,
    shell: e.shell, module: e.module, category: e.category, domain: e.domain, owner: e.owner,
    mobileType: e.mobileType, status: e.status, flags: e.flags, inNav: e.inNav,
    designSource: e.designSource, designMobileSource: e.designMobileSource,
    featureMapSource: e.featureMapSource,
  })), null, 2)}
`))

/* BLK-013 wave 2 — pack AH: Globalization Layer's translation coverage, which
 * needs the source and the dictionaries and so can only be measured here. */
outputs.push(write(path.join(APP, 'src/data/generated/i18n-coverage.ts'), renderI18nCoverage(computeI18nCoverage(APP))))

// ── documents ────────────────────────────────────────────────────────────────

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)
const bar = (a, b) => {
  const n = Math.round((pct(a, b) / 100) * 20)
  return '█'.repeat(n) + '░'.repeat(20 - n)
}
const genHeader = (title, sub) =>
  `<!-- GENERATED by app/scripts/build-registry.mjs on ${stamp}. Do not edit by hand. -->\n\n# ${title}\n\n${sub}\n`

outputs.push(write(path.join(DOCS, 'SALIS_AUTO_MASTER_MATRIX.md'),
  genHeader('SALIS AUTO — Master Capability Matrix',
    `${totals.capabilities} capabilities · ${totals.rendered} rendering · ${totals.placeholder} placeholder · ${totals.dataBacked} data-backed.`) +
  '\n| Capability | Route | Surface | Module | Desktop | Tablet | Mobile | AR | RTL | Data | RBAC | Tests | Status |\n' +
  '|---|---|---|---|---|---|---|---|---|---|---|---|---|\n' +
  entries.map((e) => [
    e.title, `\`${e.route}\``, e.surface, e.module ?? '—',
    e.desktop, e.tablet, e.mobile, e.arabic, e.rtl,
    e.dataBacked ? 'DONE' : 'MISSING',
    e.permissions.length ? `${e.permissions.length} roles` : '—',
    e.tests.e2e ? 'route' : '—',
    e.category === 'PRODUCT' ? e.status : e.category,
  ].join(' | ')).map((r) => `| ${r} |`).join('\n') + '\n'))

outputs.push(write(path.join(DOCS, 'MASTER_SCOPE_REGISTRY.md'),
  genHeader('SALIS AUTO — Scope Registry',
    'Every capability the product must ship, by surface and domain. Regenerate rather than edit.') +
  `\n## Totals\n\n| Metric | Count |\n|---|---|\n` +
  Object.entries(totals).map(([k, v]) =>
    `| ${k.replace(/([A-Z])/g, ' $1').toLowerCase()} | ${
      v === null ? 'unmeasured' : typeof v === 'boolean' ? (v ? 'yes' : 'no') : v} |`).join('\n') +
  `\n\n## By surface\n\n| Surface | Total | Rendering | Placeholder | Mobile owed | Route-tested |\n|---|---|---|---|---|---|\n` +
  Object.entries(bySurface).map(([k, v]) =>
    `| ${k} | ${v.total} | ${v.rendered} | ${v.placeholder} | ${v.mobileOwed} | ${v.e2e} |`).join('\n') +
  `\n\n## By domain\n\n| Domain | Agent | Group | Progress | Rendering | Total |\n|---|---|---|---|---|---|\n` +
  Object.entries(byDomain).map(([k, v]) =>
    `| ${DOMAIN_LABEL[k] ?? k} | ${DOMAIN_AGENT[k] ?? '—'} | ${DOMAIN_GROUP[k] ?? '—'} | \`${bar(v.rendered, v.total)}\` ${pct(v.rendered, v.total)}% | ${v.rendered} | ${v.total} |`).join('\n') +
  `\n\n## By RBAC module\n\n| Module | Capabilities | Rendering |\n|---|---|---|\n` +
  Object.entries(byModule).sort().map(([k, v]) => `| ${k} | ${v.total} | ${v.rendered} |`).join('\n') + '\n'))

/** Every flag the generator can raise, and what raises it. Keyed here rather
 *  than inline in the table so a flag at zero still prints a row: a flag that
 *  disappears when it clears leaves a reader unable to tell "checked, clear"
 *  from "no longer checked", which is the same ambiguity as a flag that never
 *  clears. RTL_BROKEN reads 0 today and that is a result, not an absence. */
const FLAG_MEANINGS = {
  PLACEHOLDER: 'product route renders PendingScreen',
  MOCK_ONLY: 'renders, but from fixtures rather than an API',
  NO_BACKEND: 'shows the honest gap state: no collection exists yet for it to read',
  CONTENT_ONLY: 'auth or public surface: renders content, reads no collection by design',
  DIRECT_FETCH: 'auth or public surface that calls fetch or a collection hook itself, so it is not content-only and its load states are owed',
  UNTESTED: 'no route check in the smoke suite',
  TABLET_MISSING: 'no md:/lg: layout in the source — nothing written for 768–1024',
  ARABIC_MISSING: 'Arabic not certified: outside the CI Arabic audit, with an untranslated or dynamic key',
  RTL_BROKEN: 'a hard-coded physical side (ml-/pr-/text-left) the RTL flip will not mirror',
  MOBILE_MISSING: 'a .Mobile design exists and is not built',
  DESKTOP_ONLY: 'renders on desktop with no mobile treatment',
  DUPLICATE: 'two entries claim one route',
  NO_RBAC_MODULE: 'no RBAC module maps to this screen',
  NO_CONTENT_ASSERTION: 'the route is visited but nothing is asserted about it',
}
const flagCounts = entries.flatMap((e) => e.flags).reduce(
  (a, f) => ((a[f] = (a[f] ?? 0) + 1), a),
  Object.fromEntries(Object.keys(FLAG_MEANINGS).map((f) => [f, 0]))
)
outputs.push(write(path.join(DOCS, 'MASTER_GAP_REPORT.md'),
  genHeader('SALIS AUTO — Master Gap Report',
    'Computed from the registry. Every line is a query, not an opinion.') +
  `\n## Open blockers\n\n| ID | Severity | Title | Owner | Wave |\n|---|---|---|---|---|\n` +
  blockers.map((b) => `| ${b.id} | ${b.severity} | ${b.title} | ${b.owner} | ${b.wave} |`).join('\n') +
  `\n\n## BLK-013 — screens with no backend collection\n\n` +
  `${noBackendScreens.length} product screens render an honest gap state (` +
  '`NO_BACKEND`) because no collection exists for them yet. ' +
  'Full inventory is also on `project-control/BLOCKERS.json` under `BLK-013.screens`.\n\n' +
  (noBackendScreens.length
    ? '| Screen ID | Name | Route | Surface | Module | Domain | Purpose |\n|---|---|---|---|---|---|---|\n' +
      noBackendScreens.map((s) =>
        `| ${s.screenId} | ${s.name} | \`${s.route ?? '—'}\` | ${s.surface} | ${s.module ?? '—'} | ${s.domain ?? '—'} | ${(s.purpose ?? '—').replace(/\|/g, '\\|')} |`,
      ).join('\n')
    : '_None — every product screen has a backend collection._') +
  (backendLandedCount
    ? '\n\nBackend landed, screen wiring pending: ' +
      noBackendScreens
        .filter((s) => s.backend)
        .map((s) => `${s.screenId} ${s.name} reads nothing yet from ${s.backend.endpoints.map((e) => `\`${e}\``).join(', ')} (${s.backend.remaining})`)
        .join('; ') +
      '.'
    : '') +
  `\n\n## Flags across the inventory\n\n| Flag | Count | Meaning |\n|---|---|---|\n` +
  Object.entries(flagCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([f, n]) => `| ${f} | ${n} | ${FLAG_MEANINGS[f] ?? '—'} |`).join('\n') +
  `\n\n## Golden paths\n\n${goldenRun
    ? `Measured by \`app/scripts/golden-paths.mjs\` — ${goldenPassing} passing, ${goldenFailing} failing, ` +
      `${goldenUnwritten} unwritten of ${GOLDEN_PATH_NAMES.length}. UNWRITTEN means no journey exists yet; ` +
      'it is not a pass and it is not a failure.\n\n' +
      '| Path | Status | Journey | Detail |\n|---|---|---|---|\n' +
      goldenRun.paths.map((g) =>
        `| ${g.path} | ${g.status} | ${g.id ? `\`${g.id}\`` : '—'} | ${(g.error ?? '').replace(/\n/g, ' · ').slice(0, 160) || '—'} |`).join('\n')
    : `_Never measured. \`project-control/GOLDEN_PATHS.json\` does not exist, so all ${GOLDEN_PATH_NAMES.length} read UNWRITTEN — ` +
      'which is "nobody has checked", not "checked and passing" and not "checked and failing". Run `npm run golden`._'}` +
  `\n\n## Designs not in the registry\n\n${unregistered.length ? unregistered.map((u) => `- \`project/${u}.dc.html\``).join('\n') : '_None — the registry covers every design file._'}` +
  `\n\n## Screen files no route reaches\n\n${orphanFiles.length ? orphanFiles.map((o) => `- \`app/${o.split(path.sep).join('/')}\``).join('\n') : '_None._'}` +
  `\n\n## Retained as reference, deliberately not routed\n\nPre-kit implementations of feature-map routes that render \`FeatureScreenView\` today. Kept as the reference for building the real screen; routing one would put a legacy screen back in front of users. See \`RETAINED_REFERENCE\` in \`app/scripts/build-registry.mjs\`.\n\n${retainedFiles.length ? retainedFiles.map((o) => `- \`app/${o.split(path.sep).join('/')}\``).join('\n') : '_None._'}` +
  `\n\n## Placeholder routes by domain\n\n| Domain | Placeholder | Total |\n|---|---|---|\n` +
  Object.entries(byDomain).filter(([, v]) => v.placeholder).sort((a, b) => b[1].placeholder - a[1].placeholder)
    .map(([k, v]) => `| ${DOMAIN_LABEL[k] ?? k} | ${v.placeholder} | ${v.total} |`).join('\n') + '\n'))

const MODULES = [...new Set(Object.keys(PERMS))].sort()
outputs.push(write(path.join(DOCS, 'MASTER_RBAC_MATRIX.md'),
  genHeader('SALIS AUTO — RBAC Matrix (live)',
    `${ROLES.length} roles × ${MODULES.length} modules, read from \`PERMS\` in the generated data layer. ` +
    'Actions: v=view, c=create, e=edit, d=delete, a=approve, x=export (x is export, never delete: reading it as delete once granted delete to ~20 role/module cells — see project/handoff/RBAC.md). This is the matrix the app enforces — ' +
    'the server must be asserted equal to it, not written from this page.') +
  `\n| Module | ${ROLES.map((r) => r.id).join(' | ')} |\n|---|${ROLES.map(() => '---').join('|')}|\n` +
  MODULES.map((m) => `| ${m} | ${ROLES.map((r) => PERMS[m]?.[r.id] || '·').join(' | ')} |`).join('\n') +
  `\n\n## Approval ceilings\n\n| Role | Scope | Ceiling (SAR) |\n|---|---|---|\n` +
  ROLES.map((r) => `| ${r.label} | ${r.scope} | ${r.limit === null ? '∞' : r.limit.toLocaleString('en-US')} |`).join('\n') + '\n'))

/** Ownership and the dependency graph are authored as JSON and rendered here,
 *  so the prose can never disagree with what the orchestrator actually reads. */
const OWNERSHIP = JSON.parse(read(path.join(CONTROL, 'OWNERSHIP.json')))
const DEPS = JSON.parse(read(path.join(CONTROL, 'DEPENDENCIES.json')))

const capsFor = (agentId) => entries.filter((e) => e.owner === agentId).length
outputs.push(write(path.join(DOCS, 'MASTER_AGENT_OWNERSHIP.md'),
  genHeader('SALIS AUTO — Agent Ownership',
    'Who owns which paths. An agent does not edit another agent\'s files; a needed change outside your boundary is a request, not an edit.') +
  `\n## Serialised through Agent ${OWNERSHIP.shared.arbiter}\n\n${OWNERSHIP.shared.rule}\n\n` +
  OWNERSHIP.shared.paths.map((p) => `- \`${p}\``).join('\n') +
  `\n\n## Agents\n\n| # | Agent | Team | Capabilities owned | Paths |\n|---|---|---|---|---|\n` +
  OWNERSHIP.agents.map((a) => {
    const n = capsFor(a.id)
    const paths = (a.owns ?? []).length ? a.owns.map((p) => `\`${p}\``).join('<br>') : (a.sweeps ?? []).join('<br>') || '—'
    // A temporary grant is the one part of ownership most likely to be read
    // wrongly — it says a file is editable by somebody the permanent table says
    // it is not. Leaving it in the JSON and out of the document would make the
    // document quietly wrong about the only entry anyone needs to check twice.
    const granted = (a.grants ?? []).map((p) => `\`${p}\` *(granted)*`).join('<br>')
    return `| ${a.id} | ${a.name} | ${a.team} | ${n || '—'} | ${[paths, granted].filter(Boolean).join('<br>')} |`
  }).join('\n')
  + (OWNERSHIP.agents.some((a) => a.grantNote)
      ? '\n\n## Temporary grants\n\n' +
        OWNERSHIP.agents.filter((a) => a.grantNote)
          .map((a) => `**Agent ${a.id} — ${a.name}.** ${a.grantNote}`).join('\n\n')
      : '')
  + '\n'))

outputs.push(write(path.join(DOCS, 'MASTER_DEPENDENCY_GRAPH.md'),
  genHeader('SALIS AUTO — Dependency Graph',
    'What must land before what. Every edge is a technical dependency with its reason, not a preference.') +
  `\n## Waves\n\n| Wave | Name | Requires | Agents | Exit condition |\n|---|---|---|---|---|\n` +
  DEPS.waves.map((w) => `| ${w.id} | ${w.name} | ${w.requires.join(', ') || '—'} | ${w.agents.join(', ')} | ${w.exit} |`).join('\n') +
  `\n\n## Critical path\n\n\`${DEPS.criticalPath.join('\` → \`')}\`\n` +
  `\n## Edges\n\n| Blocks | Because |\n|---|---|\n` +
  DEPS.edges.map((e) => `| **${e.from}** → ${e.to} | ${e.why} |`).join('\n') +
  `\n\n## Safe to run concurrently\n\n` +
  DEPS.parallelSafe.map((set) => `- ${set.join(' · ')}`).join('\n') +
  `\n\n## Known contention points\n\n| File | Note |\n|---|---|\n` +
  Object.entries(DEPS.contention).map(([f, n]) => `| \`${f}\` | ${n} |`).join('\n') + '\n'))

console.log(`registry: ${totals.capabilities} capabilities · ${totals.rendered} rendering · ` +
  `${totals.placeholder} placeholder · ${totals.designedMobileOwed} mobile owed · ${blockers.length} blockers`)
console.log(`  crud measured: ${totals.crudRead} read · ${totals.crudCreate} create · ` +
  `${totals.crudUpdate} update · ${totals.crudDelete} delete`)
console.log(goldenRun
  ? `  golden paths: ${goldenPassing} passing · ${goldenFailing} failing · ${goldenUnwritten} unwritten of ${GOLDEN_PATH_NAMES.length}`
  : `  golden paths: unmeasured — no GOLDEN_PATHS.json (run \`npm run golden\`); all ${GOLDEN_PATH_NAMES.length} read unwritten`)
if (unregistered.length) console.log(`  unregistered designs: ${unregistered.join(', ')}`)
if (orphanFiles.length) console.log(`  orphan screen files: ${orphanFiles.join(', ')}`)
if (retainedFiles.length) console.log(`  retained as reference, not routed: ${retainedFiles.length}`)
const changed = outputs.filter(Boolean)
for (const w of changed) console.log(`  wrote ${w}`)
const unchanged = outputs.length - changed.length
if (unchanged) console.log(`  ${unchanged} unchanged`)
