#!/usr/bin/env node
/** check-design-coverage — is the workshop-flow design port actually finished?
 *
 *  The other gates answer "is what we wrote sound". This one answers "is it
 *  there yet", for a 75-screen port across two compositions, two themes and
 *  two languages. Without it, "done" is a claim in a status file that nothing
 *  can contradict; with it, done is this command exiting 0 with a count of 0.
 *
 *  THE 75. Derived, not typed: `project/workshop-flow/canvas.json` holds 291
 *  boards keyed by filename, which collapse to 80 distinct screen names once
 *  the `.Dark`, `.Mobile` and `.Tablet` variants are folded together. Five of
 *  those 80 are not screens — States and SystemStates specify primitives,
 *  Sidebar and Stepper are chrome, Main is the shell frame — leaving exactly
 *  the 75 the plan counts. They are excluded by name below, and the script
 *  fails loudly if that arithmetic ever stops working, because a canvas
 *  revision that adds a board should not silently change the denominator.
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

/** Boards that specify primitives or chrome rather than a screen. See THE 75. */
const NOT_SCREENS = new Set(['States', 'SystemStates', 'Sidebar', 'Stepper', 'Main'])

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
const boardsByScreen = new Map()
for (const file of Object.keys(canvas.boards ?? {})) {
  const name = file.replace(/\.dc\.html$/, '').replace(/\.(Dark|Mobile|Tablet)/g, '')
  if (!boardsByScreen.has(name)) boardsByScreen.set(name, [])
  boardsByScreen.get(name).push(file)
}

const screens = [...boardsByScreen.keys()].filter((name) => !NOT_SCREENS.has(name)).sort()

// A canvas revision that changes the count should be a decision, not a
// surprise: the plan, the stream briefs and the ledger all say 75.
const EXPECTED = 75
if (screens.length !== EXPECTED) {
  die(
    `the canvas now collapses to ${screens.length} screens, not ${EXPECTED}.\n` +
      `  ${boardsByScreen.size} distinct names, minus ${NOT_SCREENS.size} non-screens ` +
      `(${[...NOT_SCREENS].join(', ')}).\n` +
      '  If the canvas really did gain or lose a screen, update EXPECTED here and the ' +
      'ledger prose in project-control/design-port/WAVE-0.md in the same change.',
  )
}

// ── What the registry says about each one ──────────────────────────────────

const registry = JSON.parse(fs.readFileSync(REGISTRY, 'utf8'))
const byName = new Map()
for (const entry of registry.entries ?? []) {
  // `name` is the screen's own identifier and what a board is named after.
  if (!byName.has(entry.name)) byName.set(entry.name, entry)
}

/** A state field counts as resolved when it is DONE, or N/A for a screen that
 *  genuinely cannot have it — a static auth page has no empty state. "MISSING"
 *  and absent both count as owed. */
const resolved = (value) => value === 'DONE' || value === 'VERIFIED' || value === 'N/A'

const inWorkshopFlow = (value) =>
  typeof value === 'string' && value.includes('workshop-flow/')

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
  const entry = byName.get(name)
  const gaps = []

  if (!entry) {
    gaps.push('no registry entry')
  } else {
    if (!inWorkshopFlow(entry.designSource)) gaps.push('designSource not a workshop-flow board')
    if (!inWorkshopFlow(entry.designMobileSource))
      gaps.push('designMobileSource not a workshop-flow board')
    if ((entry.flags ?? []).includes('PLACEHOLDER')) gaps.push('flagged PLACEHOLDER')
    if (!entry.module || entry.module === 'ungated') gaps.push('no RBAC module')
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
