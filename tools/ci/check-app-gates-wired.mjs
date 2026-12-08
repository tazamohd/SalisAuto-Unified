#!/usr/bin/env node
/** Fails the build when a check-only frontend gate stops being enforced by CI.
 *
 *  Every gate below exists as a script in `app/package.json` and is cheap
 *  (static scans, no browser, no database). Each one originally shipped as a
 *  script without a CI step and drifted exactly that way: the bundle budget
 *  quietly grew past its ceiling (F-047) and the static a11y linter was
 *  written for CI ("there is no chromium in CI here") but never added to it,
 *  while another job's comment claimed it ran here. A gate outside CI is a
 *  script, not a gate — so this is the gate that keeps the gates wired.
 *
 *  Deliberately NOT required here: `coverage` (opt-in via ENDPOINT_COVERAGE
 *  and the coverage script) and `certify` (the release boundary, not a
 *  per-push gate). `audit-arabic` and `check-a11y`'s browser halves run in
 *  their own jobs and need a chromium runner, so they are enforced by those
 *  jobs' presence, not this list.
 *
 *  When you add a check-only frontend script, add it to REQUIRED in the same
 *  commit and this file names the step you still owe CI.
 *
 *  Run: node tools/ci/check-app-gates-wired.mjs   (repo root)
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
// Optional override so the negative case (a ci.yml without a gate step) can
// be exercised against a stripped copy without touching the real workflow.
const ciPath = process.argv[2] ? resolve(process.argv[2]) : join(ROOT, '.github', 'workflows', 'ci.yml')
const ci = readFileSync(ciPath, 'utf8')
const pkg = JSON.parse(readFileSync(join(ROOT, 'app', 'package.json'), 'utf8'))

const REQUIRED = [
  'check-a11y',
  'check-bundle',
  'check-claims',
  'check-headers',
  'check-i18n',
  'check-layers',
  'check-native',
  'check-no-fake',
  'check-permissions',
  'check-store',
  'check-sw',
  'check-tokens',
  'check-ux',
  'expand-assertions',
  'lint:a11y',
  'lint:css',
  'registry',
]

const missing = []
for (const name of REQUIRED) {
  if (!(pkg.scripts && pkg.scripts[name])) {
    missing.push(`${name}: listed here but no such script in app/package.json`)
  } else if (!new RegExp(`npm run ${name}(?![\\w-])`).test(ci)) {
    missing.push(`${name}: never invoked as 'npm run ${name}' in .github/workflows/ci.yml`)
  }
}

if (missing.length > 0) {
  console.error('Frontend gates exist as scripts but are not enforced by CI:')
  for (const line of missing) console.error(`  - ${line}`)
  console.error(
    '\nAdd a step to the build job in .github/workflows/ci.yml (or remove the script) — a gate outside CI is a script, not a gate.',
  )
  process.exit(1)
}
console.log(
  `check-app-gates-wired: OK — all ${REQUIRED.length} check-only frontend gates are invoked by ci.yml.`,
)
