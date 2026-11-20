#!/usr/bin/env node
/** check-design-coverage — is the workshop-flow design port actually finished?
 *
 *  The other gates answer "is what we wrote sound". This one answers "is it
 *  there yet", for a 75-screen port across two compositions, two themes and
 *  two languages. Without it, "done" is a claim in a status file that nothing
 *  can contradict; with it, done is this command exiting 0 with a count of 0.
 *
 *  THE 72. Derived, not typed: `project/workshop-flow/canvas.json` holds 291
 *  boards keyed by filename, which collapse to 80 stems once the `.Dark`,
 *  `.Mobile` and `.Tablet` variants are folded together. Eight of those 80 are
 *  not deliverable screens, and two of them are one screen:
 *
 *    States, SystemStates   specify primitives, not screens (P8 built them)
 *    Sidebar, Stepper       shared chrome, in the canvas's own
 *                           "Shared components" section
 *    Dashboard.Bento        design directions B, C and D, in the canvas's
 *    Dashboard.Floor        "Design directions — A is the dashboard at the
 *    Dashboard.Night        top" section. A won; these three lost, confirmed
 *                           with the owner 2026-11-01. They are explorations,
 *                           not screens to build.
 *    Main + Dashboard       ONE screen. The Dashboard's desktop boards are
 *                           named Main{,.Dark} and its phone boards
 *                           Dashboard.Mobile{,.Dark} — different stems, same
 *                           x=0 column in both the Workshop-flow and Mobile
 *                           sections of the canvas.
 *
 *  80 − 7 non-screens − 1 merged = **72**.
 *
 *  This is worth spelling out because the figure quoted throughout the effort
 *  was 75, and 75 is wrong in a way that cancelled out: it excluded `Main`,
 *  which is a real screen, while counting the three dead design directions as
 *  three screens. A denominator that is wrong in both directions at once still
 *  looks plausible, and a wrong one means the port either can never reach zero
 *  or reaches it with screens missing. The script fails loudly if the
 *  arithmetic stops coming to 72, because a canvas revision should be a
 *  decision rather than a silent change of scope.
 *
 *  COMPOSITIONS ARE PER SCREEN, not a blanket rule. Most screens have a
 *  desktop and a phone board; the five customer-app screens
 *  (CustomerHome, CustomerBooking, CustomerEstimate, CustomerJob, CustomerPay)
 *  have light and dark only, because that app *is* the phone and its single
 *  composition is the phone one. Requiring a `.Mobile` board of them would be
 *  unsatisfiable, so each screen's expected boards are read off the canvas and
 *  `designMobileSource` is owed only by a screen that actually has one.
 *
 *  WHAT PORTED MEANS. A screen is ported when its registry entry points at the
 *  *workshop-flow* artboards. Every screen in the registry already has a
 *  `designSource`, because `project/` holds the previous bundle under the same
 *  names — so "has a designSource" would read as finished on day one. Pointing
 *  at `project/workshop-flow/` is the thing that is true only once someone has
 *  actually built against the new board.
 *
 *  Then, per screen: both compositions (desktop and mobile artboards), no
 *  PLACEHOLDER flag, an RBAC module, a declared data source, all four of
 *  loading / empty / error / success resolved, and a quadrant sweep covering
 *  all four theme × direction combinations.
 *
 *  RATCHET, in its own ledger. `project-control/BASELINE.json` is where the
 *  other ratchets live and AGENTS.md forbids touching it, so this keeps its
 *  own count in `project-control/design-port/COVERAGE.json`: the number of
 *  incomplete screens may fall and never rise. That is what lets this sit in
 *  `npm run gates` from the start — at 75 of 75 incomplete it passes, and it
 *  fails the moment a 76th appears or a ported screen regresses.
 *
 *  Usage:
 *    node scripts/check-design-coverage.mjs             # gate
 *    node scripts/check-design-coverage.mjs --verbose   # every screen's gaps
 *    node scripts/check-design-coverage.mjs --update    # lower the ledger
 */
import fs from 'node:fs'
import path from 'node:path'
import url from 'node:url'

const HERE = path.dirname(url.fileURLToPath(import.meta.url))
const APP = path.resolve(HERE, '..')
const ROOT = path.resolve(APP, '..')

const CANVAS = path.join(ROOT, 'project/workshop-flow/canvas.json')
const REGISTRY = path.join(ROOT, 'project-control/MASTER_REGISTRY.json')
const LEDGER = path.join(ROOT, 'project-control/design-port/COVERAGE.json')
const QUADRANT_DIR = path.join(APP, 'e2e/quadrants')
const PLAYWRIGHT_CONFIG = path.join(APP, 'playwright.config.ts')

const verbose = process.argv.includes('--verbose')
const updating = process.argv.includes('--update')

/** Stems that are not deliverable screens. See THE 72. */
const NOT_SCREENS = new Set([
  'States',
  'SystemStates',
  'Sidebar',
  'Stepper',
  'Dashboard.Bento',
  'Dashboard.Floor',
  'Dashboard.Night',
])

/** Stems that are the same screen under another name. The Dashboard's phone
 *  boards are `Dashboard.Mobile{,.Dark}` while its desktop boards are
 *  `Main{,.Dark}`; folded here so the screen has one identity and one row. */
const STEM_ALIAS = new Map([['Dashboard', 'Main']])

/** The four theme × direction combinations, named as the Playwright projects
 *  are so a missing one can be reported by the name a developer would run. */
const QUADRANTS = ['light-en', 'dark-en', 'light-ar', 'dark-ar']

function die(message) {
  console.error(`check-design-coverage: ${message}`)
  process.exit(2)
}

if (!fs.existsSync(CANVAS)) die(`no canvas at ${path.relative(ROOT, CANVAS)}`)
if (!fs.existsSync(REGISTRY)) die('no MASTER_REGISTRY.json — run scripts/build-registry.mjs first')

// ── The denominator ─────────────────────────────────────────────────────────

const canvas = JSON.parse(fs.readFileSync(CANVAS, 'utf8'))

/** Each screen's boards, keyed by the composition they draw. `desktop` is the
 *  board with no `.Mobile` in its name — for a customer-app screen that is its
 *  only composition and it draws a phone, which is why nothing here assumes
 *  `desktop` means "wide". */
const boardsByScreen = new Map()
const allStems = new Set()
for (const file of Object.keys(canvas.boards ?? {})) {
  const stem = file.replace(/\.dc\.html$/, '').replace(/\.(Dark|Mobile|Tablet)/g, '')
  allStems.add(stem)
  if (NOT_SCREENS.has(stem)) continue
  const screen = STEM_ALIAS.get(stem) ?? stem
  if (!boardsByScreen.has(screen)) boardsByScreen.set(screen, {})
  const slot =
    (file.includes('.Tablet') ? 'tablet' : file.includes('.Mobile') ? 'mobile' : 'desktop') +
    (file.includes('.Dark') ? 'Dark' : '')
  boardsByScreen.get(screen)[slot] = file
}

const screens = [...boardsByScreen.keys()].sort()

// A canvas revision that changes the count should be a decision, not a
// surprise. See THE 72 above for where the number comes from and why the 75
// quoted earlier in the effort was wrong in two directions at once.
const EXPECTED = 72
if (screens.length !== EXPECTED) {
  die(
    `the canvas now collapses to ${screens.length} screens, not ${EXPECTED}.\n` +
      `  ${allStems.size} stems, minus ${NOT_SCREENS.size} non-screens ` +
      `(${[...NOT_SCREENS].join(', ')}), minus ${STEM_ALIAS.size} folded into another ` +
      `screen (${[...STEM_ALIAS].map(([a, b]) => `${a}→${b}`).join(', ')}).\n` +
      '  If the canvas really did gain or lose a screen, change EXPECTED here and the ' +
      'ledger in project-control/design-port/WAVE-0.md in the same commit, and say which ' +
      'screen and why.',
  )
}

// ── What the registry says about each one ──────────────────────────────────

const registry = JSON.parse(fs.readFileSync(REGISTRY, 'utf8'))
const byName = new Map()
for (const entry of registry.entries ?? []) {
  // `name` is the screen's own identifier and what a board is named after.
  if (!byName.has(entry.name)) byName.set(entry.name, entry)
}

/** The registry's name for a screen, which is not always the canvas's.
 *
 *  The Dashboard is the case this exists for: its boards are `Main*` so the
 *  canvas identity is `Main`, while the registry — and the route, `/dashboard`
 *  — call it `Dashboard`. The alias is declared once, above, and read in both
 *  directions so neither side has to rename anything. */
const ALIASES_OF = new Map()
for (const [stem, screen] of STEM_ALIAS) {
  if (!ALIASES_OF.has(screen)) ALIASES_OF.set(screen, [])
  ALIASES_OF.get(screen).push(stem)
}

/** The registry's name for a canvas screen, where the two simply differ.
 *
 *  `STEM_ALIAS` above folds two *canvas* stems into one screen, and happens to
 *  double as a registry lookup because the Dashboard's second stem is also its
 *  registry name. That coincidence does not generalise: the workshop flow's
 *  stage screens are drawn as `CheckIn`, `Inspection`, `Estimate`,
 *  `QualityCheck` and `Delivery`, and the app registers them as
 *  `WorkshopCheckIn`, `WorkshopInspection` and so on. One canvas stem, one
 *  screen, two names — which `STEM_ALIAS` cannot express without claiming a
 *  stem that does not exist.
 *
 *  So this is its own map, and it is deliberately explicit rather than a
 *  `Workshop` prefix rule: `KioskCheckIn` is also a check-in screen and is not
 *  this one, and a rule that guessed would have quietly matched it. Each entry
 *  is added as the port reaches that screen, or once the boards have been read
 *  against the screen (PLAN.md §2, class C resolved), so a wrong guess cannot
 *  sit here unnoticed ahead of the work.
 *
 *  It maps names only. The screen still has to earn its row: designSource,
 *  designMobileSource, no PLACEHOLDER, an RBAC module, a dataSource, all four
 *  states and all four quadrants are checked exactly as before. */
const REGISTRY_ALIAS = new Map([
  ['CheckIn', 'WorkshopCheckIn'],
  ['Inspection', 'WorkshopInspection'],
  ['Estimate', 'WorkshopEstimate'],
  // Workshop flow · appointments. BookAppointment needs none: the screen takes
  // the canvas name.
  ['AppointmentsCalendar', 'AppointmentCalendar'],
  ['CallScreen', 'CallCenter'],
  ['Arrivals', 'Reception-Queue'],
  // Settled by reading boards against screens, PLAN.md §2 class C resolved.
  ['Approvals', 'ApprovalInbox'],
  ['FleetAccount', 'FleetContract'],
  ['Receivables', 'Accounts-Receivable'],
  ['TechBoard', 'Service-Bay-Dashboard'],
  ['CustomerJob', 'CustomerApp.ServiceTracking'],
  ['CustomerHome', 'CustomerApp.Home'],
  ['CustomerPay', 'CustomerApp.Orders'],
  ['CustomerBooking', 'CustomerPortal.Booking'],
  ['CustomerEstimate', 'EstimateApproval'],
  ['PartsQuotes', 'PartsNetwork.Quotations'],
  ['PartsRequest', 'PartsNetwork.SendRequest'],
  ['RevenueReport', 'SalesReports'],
  ['ShiftRoster', 'Staff-Scheduling'],
  ['SupplierBills', 'Accounts-Payable'],
  ['SettingsTemplates', 'Templates'],
  ['Main', 'Dashboard'],
  ['QualityCheck', 'WorkshopQC'],
  ['SettingsZatca', 'ZATCA-Settings'],
  ['SettingsHome', 'Settings'],
  ['LeaveRequests', 'Leave-Requests'],
  ['Staff', 'Staff-Directory'],
  ['BankRecon', 'BankReconciliation'],
  ['Reviews', 'Customer-Reviews-Ratings'],
  ['PayrollPrep', 'Payroll-Management'],
  ['Delivery', 'WorkshopDelivery'],
  ['ProfitLoss', 'Profit-Analysis'],
  ['Claims', 'Insurance-Claims'],
  ['ClaimSettlement', 'Claim-Settlement'],
  // The staff-side profile (Sidebar active="customers"), not CustomerApp.Profile.
  ['CustomerProfile', 'CustomerDetail'],
  ['VehicleProfile', 'VehicleDetail'],
  // Settled by reading boards against screens, 2026-11-16 port lane.
  ['GoodsReceipt', 'Goods-Receipt'],
  ['PartDetail', 'Part-Detail'],
  ['QuoteNew', 'Quote-New'],
  ['TechMyJobs', 'Technician-Portal-My-Jobs'],
  ['TechnicianProfile', 'Technician-Portal-Profile'],
  // The single-guide board, not the Technician-Portal-Guides listing.
  ['RepairGuide', 'AR-Repair-Guide'],
  ['NotificationSettings', 'Notification-Settings'],
  ['SignIn', 'Login'],
  ['VerifyCode', 'OTPVerification'],
  ['WorkshopSetup', 'Onboarding'],
  ['DailyClose', 'Daily-Close'],
  ['ReportExport', 'Report-Export'],
  ['ReportsHome', 'Reports'],
  //  Owner's call, 2026-11-21 (NET-NEW-SCREENS-DECISION.md §S). Two screens
  //  could have carried this board; `admin/RolesPermissions` already draws the
  //  module x view/create/edit/approve matrix the board draws, so it carries
  //  it - and carries two boards, the older flat `project/RolesPermissions`
  //  as well. Without this pair the gate could only say «no registry entry»
  //  for SettingsRoles; with it, it names the regions still owed. It claims
  //  nothing: the screen reaches the ledger through PORTED.json alone, and the
  //  board's per-role discount limit is not built yet.
  ['SettingsRoles', 'RolesPermissions'],
])

/** Boards whose screen is public by design: reached from a link with no
 *  session, so there is no signed-in role to gate and an RBAC module would be
 *  a fiction. Exempt from that one check only, and only while the registry
 *  still calls the entry `surface: 'public'` — a staff screen listed here by
 *  mistake still owes its module. Decided by the owner, 2026-11-12. */
const PUBLIC_BY_DESIGN = new Set(['CustomerEstimate'])

const entryFor = (screen) => {
  const names = [screen, ...(ALIASES_OF.get(screen) ?? [])]
  const aliased = REGISTRY_ALIAS.get(screen)
  if (aliased) names.push(aliased)
  for (const name of names) {
    const found = byName.get(name)
    if (found) return found
  }
  return undefined
}

/** A state field counts as resolved when it is DONE, or N/A for a screen that
 *  genuinely cannot have it — a static auth page has no empty state. "MISSING"
 *  and absent both count as owed. */
const resolved = (value) => value === 'DONE' || value === 'VERIFIED' || value === 'N/A'

/** Does this registry field point at the given workshop-flow board?
 *
 *  The board's own filename, not just the directory. Pointing `designSource`
 *  at some other screen's board would otherwise count as ported, which is the
 *  kind of copy-paste a 72-screen port invites. */
const pointsAt = (value, board) =>
  typeof value === 'string' && value.includes('workshop-flow/') && value.endsWith(`/${board}`)

/** Which quadrants a screen is swept in.
 *
 *  The convention the quadrant projects establish: one spec per screen under
 *  `e2e/quadrants/`, which every `<theme>-<lang>` project runs. A spec there
 *  is executed once per quadrant by construction, so its presence is the
 *  sweep — there is no per-quadrant file to find. Checked against the config
 *  so the two cannot drift: if the projects stop matching that directory, this
 *  reports every screen as unswept rather than quietly passing them all. */
const configSource = fs.existsSync(PLAYWRIGHT_CONFIG)
  ? fs.readFileSync(PLAYWRIGHT_CONFIG, 'utf8')
  : ''
/** The projects are named from a `${theme}-${lang}` template, so the literal
 *  "light-en" never appears in the config — look for the matrix entries the
 *  names are built from, and for the directory the projects run. */
const quadrantsWired =
  configSource.includes('quadrants/') &&
  QUADRANTS.every((name) => {
    const [theme, lang] = name.split('-')
    return new RegExp(`theme:\\s*'${theme}'\\s*,\\s*lang:\\s*'${lang}'`).test(configSource)
  })

function sweptQuadrants(name) {
  if (!quadrantsWired) return []
  const spec = path.join(QUADRANT_DIR, `${name}.spec.ts`)
  return fs.existsSync(spec) ? QUADRANTS : []
}

// ── The check ──────────────────────────────────────────────────────────────

const report = []
for (const name of screens) {
  const entry = entryFor(name)
  const gaps = []

  const boards = boardsByScreen.get(name) ?? {}

  if (!entry) {
    gaps.push('no registry entry')
  } else {
    if (!pointsAt(entry.designSource, boards.desktop))
      gaps.push(`designSource is not ${boards.desktop}`)
    // Owed only by a screen that has a phone board. The customer-app screens
    // have none, because that app is the phone — see COMPOSITIONS above.
    if (boards.mobile && !pointsAt(entry.designMobileSource, boards.mobile))
      gaps.push(`designMobileSource is not ${boards.mobile}`)
    if ((entry.flags ?? []).includes('PLACEHOLDER')) gaps.push('flagged PLACEHOLDER')
    const publicByDesign = PUBLIC_BY_DESIGN.has(name) && entry.surface === 'public'
    if (!publicByDesign && (!entry.module || entry.module === 'ungated')) gaps.push('no RBAC module')
    if (!Array.isArray(entry.dataSource) || entry.dataSource.length === 0)
      gaps.push('no dataSource')
    for (const state of ['loadingState', 'emptyState', 'errorState', 'successState']) {
      if (!resolved(entry[state])) gaps.push(`${state.replace('State', '')} state owed`)
    }
  }

  const swept = sweptQuadrants(name)
  const unswept = QUADRANTS.filter((q) => !swept.includes(q))
  if (unswept.length) gaps.push(`unswept: ${unswept.join(', ')}`)

  report.push({ name, gaps })
}

const incomplete = report.filter((r) => r.gaps.length > 0)
const done = screens.length - incomplete.length

// ── Output ─────────────────────────────────────────────────────────────────

console.log('\nDesign port coverage — the workshop-flow screens\n')
console.log(`  screens on the canvas   : ${screens.length}`)
console.log(`  ported and swept        : ${done}`)
console.log(`  still incomplete        : ${incomplete.length}`)
if (!quadrantsWired) {
  console.log(
    '\n  NOTE: the quadrant projects are not wired to e2e/quadrants/ in\n' +
      '  playwright.config.ts, so no screen can count as swept. Every screen\n' +
      "  below will list all four quadrants until that is true.",
  )
}

if (verbose) {
  console.log('')
  for (const { name, gaps } of report) {
    if (!gaps.length) console.log(`  ✓ ${name}`)
    else console.log(`  · ${name.padEnd(22)} ${gaps.join(' · ')}`)
  }
} else if (incomplete.length) {
  console.log('\n  First few still owed (--verbose for all):\n')
  for (const { name, gaps } of incomplete.slice(0, 5)) {
    console.log(`  · ${name.padEnd(22)} ${gaps.slice(0, 3).join(' · ')}`)
  }
}

// ── Ratchet ────────────────────────────────────────────────────────────────

const previous = fs.existsSync(LEDGER) ? JSON.parse(fs.readFileSync(LEDGER, 'utf8')) : null

if (updating) {
  if (previous && incomplete.length > previous.screensIncomplete) {
    die(
      `refusing to raise the ledger: ${previous.screensIncomplete} → ${incomplete.length}. ` +
        'This number may fall and never rise.',
    )
  }
  fs.mkdirSync(path.dirname(LEDGER), { recursive: true })
  fs.writeFileSync(
    LEDGER,
    `${JSON.stringify(
      {
        note:
          'Workshop-flow design port coverage, written by ' +
          'app/scripts/check-design-coverage.mjs --update. screensIncomplete may fall and ' +
          'never rise; the port is finished when it is 0. Kept here rather than in ' +
          'BASELINE.json, which AGENTS.md forbids editing.',
        updatedAt: new Date().toISOString().slice(0, 10),
        screensTotal: screens.length,
        screensIncomplete: incomplete.length,
        incomplete: incomplete.map((r) => r.name),
      },
      null,
      2,
    )}\n`,
  )
  console.log(`\ncheck-design-coverage: ledger set — ${incomplete.length} incomplete\n`)
  process.exit(0)
}

if (!previous) {
  console.log(
    '\ncheck-design-coverage: no ledger yet — run with --update to record the ' +
      'starting count.\n',
  )
  process.exit(0)
}

if (incomplete.length > previous.screensIncomplete) {
  const added = incomplete
    .map((r) => r.name)
    .filter((name) => !(previous.incomplete ?? []).includes(name))
  console.error(
    `\ncheck-design-coverage FAILED\n` +
      `  incomplete screens rose to ${incomplete.length} (ledger ${previous.screensIncomplete})` +
      (added.length ? `\n  newly incomplete: ${added.join(', ')}` : '') +
      '\n  A ported screen regressed, or a new board arrived unported. This number may ' +
      'fall and never rise.\n',
  )
  process.exit(1)
}

console.log(
  `\ncheck-design-coverage OK — ${done} of ${screens.length} ported and swept, ` +
    `${incomplete.length} owed (ledger ${previous.screensIncomplete})` +
    (incomplete.length < previous.screensIncomplete
      ? '\n  Below the ledger: run --update to lower it.'
      : '') +
    '\n',
)
