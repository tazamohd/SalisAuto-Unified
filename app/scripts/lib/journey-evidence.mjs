/** Provenance for journey evidence — one implementation, used by the runner,
 *  the CI wrapper and the release gate.
 *
 *  Why this exists. `project-control/GOLDEN_PATHS.json` said 23/23 PASSING for
 *  three weeks while the tree around it changed, and the release gate read that
 *  file as today's measurement. A Playwright report is the same hazard one
 *  level down: a green file from another commit, or from the fixture lane
 *  instead of the live one, is indistinguishable from a current run unless the
 *  report says where it came from.
 *
 *  So every record this module builds carries: the release SHA and whether the
 *  working tree was dirty, the lane (`fixture`, `live-e2e`, `e2e-live`) and its
 *  mode (`fixture` or `live`), the roles an assertion was made for, the
 *  Playwright projects that ran, the dataset reset policy of that lane and the
 *  evidence timestamp. Reading a record back refuses one whose SHA, lane or
 *  mode does not match the run being judged; there is no fallback and no
 *  "close enough" comparison.
 *
 *  Pure functions only, plus one deliberate `git` call in `currentRelease`.
 */

import { execFileSync } from 'node:child_process'
import os from 'node:os'

/** The lanes that produce journey evidence. `mode` is the coarse distinction
 *  the brief asks for: the fixture lane proves navigation and honest refusal,
 *  the live lanes prove the write survived.
 *
 *  `dataset.policy` is a claim about a specific file, named in `dataset.source`,
 *  so a reviewer can check it rather than trust this comment. */
export const LANES = {
  fixture: {
    lane: 'fixture',
    mode: 'fixture',
    projects: ['desktop', 'mobile'],
    dataset: {
      reset: 'per browser context',
      policy:
        'In-memory fixture repository: the build has no VITE_API_URL. Every Playwright context starts from the seeded fixture, and a reload discards writes.',
      source: 'app/playwright.config.ts',
      database: null,
    },
  },
  'live-e2e': {
    lane: 'live-e2e',
    mode: 'live',
    projects: ['live'],
    dataset: {
      reset: 'once per CI job, before the first test',
      policy:
        'Fresh PostgreSQL 16 service container per CI job; migrations, seed and demo passwords run before the API starts. No reset between specs — each spec creates uniquely named records.',
      source: '.github/workflows/ci.yml (job live-e2e)',
      database: 'salis_live',
    },
  },
  'e2e-live': {
    lane: 'e2e-live',
    mode: 'live',
    projects: ['desktop'],
    dataset: {
      reset: 'once per run, before the browser starts',
      policy:
        'Dedicated database (E2E_DATABASE, default salis_auto_e2e) dropped and rebuilt from the committed migrations and seed by server/scripts/e2e-live-server.ts before the API starts.',
      source: 'server/scripts/e2e-live-server.ts',
      database: 'salis_auto_e2e',
    },
  },
}

/** Assertions that must be present AND passing for a lane to count as
 *  evidence. `title` is matched as a substring so a longer test name still
 *  satisfies it, while renaming or deleting the test fails the lane — which is
 *  the point: a report that quietly stopped exercising persistence must not
 *  read as a pass.
 *
 *  `kind` is `persistence`, `role`, `session` or `harness`. The record reports
 *  the kinds it actually required, so "persistence and role assertions were
 *  required" is data, not prose. */
export const REQUIREMENTS = {
  fixture: [],
  'live-e2e': [
    {
      id: 'live-e2e.persistence.customer',
      kind: 'persistence',
      role: 'owner',
      file: 'live/customer-persistence.spec.ts',
      title: 'create a customer, reload, and see it from a fresh session',
    },
    {
      id: 'live-e2e.persistence.vehicle-stage',
      kind: 'persistence',
      role: 'owner',
      file: 'live/workshop-stage.spec.ts',
      title: 'add a vehicle and a job card, complete check-in, and read the stage back',
    },
    {
      id: 'live-e2e.persistence.invoice-paid',
      kind: 'persistence',
      role: 'owner',
      file: 'live/invoice-paid.spec.ts',
      title: 'send an invoice, record the full payment, and read it back paid',
    },
    {
      id: 'live-e2e.persistence.session',
      kind: 'session',
      role: 'owner',
      file: 'live/session-reload.spec.ts',
      title: 'a reload that loses the refresh response does not sign the user out',
    },
    {
      id: 'live-e2e.role.accountant-refused-screen',
      kind: 'role',
      role: 'accountant',
      file: 'live/role-scope.spec.ts',
      title: 'an accountant is refused a screen outside their role',
    },
    {
      id: 'live-e2e.role.technician-refused-api',
      kind: 'role',
      role: 'technician',
      file: 'live/role-scope.spec.ts',
      title: 'the API refuses a role that does not hold the module',
    },
    {
      id: 'live-e2e.role.owner-allowed',
      kind: 'role',
      role: 'owner',
      file: 'live/role-scope.spec.ts',
      title: 'the owner reaches the same screen',
    },
  ],
  'e2e-live': [
    {
      id: 'e2e-live.harness.live-api',
      kind: 'harness',
      role: 'owner',
      file: 'harness.spec.ts',
      title: 'the live build signs in through the API and reads seeded data',
    },
    {
      id: 'e2e-live.role.technician-refused',
      kind: 'role',
      role: 'technician',
      file: 'budget-management.spec.ts',
      title: 'a technician cannot open Budget Management and the API refuses the read',
    },
    {
      id: 'e2e-live.role.accountant-writes',
      kind: 'role',
      role: 'accountant',
      file: 'financial-settings.spec.ts',
      title: 'the accountant sets and clears the fiscal-year start month on Financial Settings',
    },
    {
      id: 'e2e-live.persistence.admin-setting',
      kind: 'persistence',
      role: 'owner',
      file: 'admin-settings.spec.ts',
      title: 'the owner sets a KPI target in SAR and it is stored in halalas',
    },
    {
      id: 'e2e-live.persistence.compliance',
      kind: 'persistence',
      role: 'owner',
      file: 'compliance-registers.spec.ts',
      title: 'Compliance Management: record an obligation, start it',
    },
    {
      id: 'e2e-live.persistence.portal-profile',
      kind: 'persistence',
      role: 'customer',
      file: 'portals-customer.spec.ts',
      title: 'Client Portal Profile saves the customer',
    },
  ],
}

const STATUS_MAP = {
  expected: 'passed',
  unexpected: 'failed',
  flaky: 'failed',
  skipped: 'skipped',
}

/** The release the working tree is at. `SALIS_RELEASE_SHA` wins (a caller that
 *  knows better, e.g. a CI job that checks out a merge commit), then
 *  `GITHUB_SHA`, then `git rev-parse HEAD`. The source is recorded so a reader
 *  can tell which one answered. `dirty` counts tracked modifications only:
 *  untracked build output is not part of the tree under test. */
export function currentRelease(cwd = process.cwd()) {
  const fromEnv = process.env.SALIS_RELEASE_SHA
  const fromCi = process.env.GITHUB_SHA
  let sha = null
  let source = null
  if (fromEnv) {
    sha = fromEnv.trim()
    source = 'SALIS_RELEASE_SHA'
  } else if (fromCi) {
    sha = fromCi.trim()
    source = 'GITHUB_SHA'
  } else {
    try {
      sha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' }).trim()
      source = 'git rev-parse HEAD'
    } catch {
      sha = 'unavailable'
      source = 'git unavailable'
    }
  }
  let dirty = null
  try {
    const status = execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], {
      cwd,
      encoding: 'utf8',
    })
    dirty = status.trim().length > 0
  } catch {
    dirty = null
  }
  return { sha, source, dirty }
}

/** Playwright JSON report → one entry per spec × project. `spec.file` is
 *  relative to the config's testDir; it is returned unchanged so callers can
 *  compare it with the requirement's own relative path. */
export function flattenTests(report) {
  const out = []
  const visit = (suite, file) => {
    const suiteFile = suite.file ?? file
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests ?? []) {
        out.push({
          file: spec.file ?? suiteFile ?? '',
          title: spec.title,
          project: test.projectName ?? '',
          status: STATUS_MAP[test.status] ?? String(test.status ?? 'unknown'),
          rawStatus: test.status ?? null,
          durationMs: (test.results ?? []).reduce((sum, r) => sum + (r.duration ?? 0), 0),
        })
      }
    }
    for (const child of suite.suites ?? []) visit(child, suiteFile ?? file)
  }
  for (const suite of report?.suites ?? []) visit(suite, undefined)
  return out
}

export function summarise(tests) {
  const totals = { tests: tests.length, passed: 0, failed: 0, skipped: 0 }
  for (const test of tests) {
    if (test.status === 'passed') totals.passed++
    else if (test.status === 'skipped') totals.skipped++
    else totals.failed++
  }
  return totals
}

/** Playwright names the file relative to `testDir`, which differs between the
 *  configs (`./e2e`, `./e2e/live`, `./e2e-live`). A requirement is written
 *  relative to the same testDir, so the comparison is on the trailing path. */
function sameFile(actual, wanted) {
  return actual === wanted || actual.endsWith('/' + wanted) || wanted.endsWith('/' + actual)
}

/** Each requirement is satisfied only by its own tests, all passing. A skipped
 *  required test is a failure here: nothing measured is not a pass. */
export function evaluateRequirements(requirements, tests) {
  return requirements.map((requirement) => {
    const matches = tests.filter(
      (test) => sameFile(test.file, requirement.file) && test.title.includes(requirement.title),
    )
    const failed = matches.filter((t) => t.status !== 'passed')
    let status
    let detail
    if (!matches.length) {
      status = 'missing'
      detail = `no test in ${requirement.file} matched ${JSON.stringify(requirement.title)}`
    } else if (failed.length) {
      status = failed.every((t) => t.status === 'skipped') ? 'skipped' : 'failed'
      detail = failed.map((t) => `${t.project}: ${t.status}`).join(', ')
    } else {
      status = 'passed'
      detail = matches.map((t) => `${t.project}: passed`).join(', ')
    }
    return {
      id: requirement.id,
      kind: requirement.kind,
      role: requirement.role,
      file: requirement.file,
      title: requirement.title,
      status,
      detail,
      projects: [...new Set(matches.map((t) => t.project))].sort(),
    }
  })
}

/** The report's own provenance, stamped by the Playwright configs. Refuses a
 *  report with no stamp rather than assuming it is current. */
export function verifyReportProvenance(report, expected) {
  const metadata = report?.config?.metadata ?? {}
  const reasons = []
  if (!metadata.salisReleaseSha) {
    reasons.push(
      'the Playwright report carries no salisReleaseSha; it cannot be attributed to a commit (configs without the stamp, or a report written before it existed)',
    )
  } else if (metadata.salisReleaseSha !== expected.sha) {
    reasons.push(
      `the report was produced for release ${metadata.salisReleaseSha}, this checkout is ${expected.sha}`,
    )
  }
  if (!metadata.salisLane) {
    reasons.push('the Playwright report carries no salisLane, so the fixture and live lanes cannot be told apart')
  } else if (metadata.salisLane !== expected.lane) {
    reasons.push(`the report was produced for lane ${metadata.salisLane}, this run is ${expected.lane}`)
  }
  return reasons
}

/** A record can be read only in the lane, mode and commit it was written for.
 *  Used by the runner's `--verify`, by CI after the run, and by the release
 *  gate, so the rule exists once. */
export function verifyRecord(record, expected) {
  const reasons = []
  if (!record || typeof record !== 'object') return ['the evidence record is not an object']
  if (record.releaseSha !== expected.sha) {
    reasons.push(`the record was written for release ${record.releaseSha ?? '(none)'}, this checkout is ${expected.sha}`)
  }
  if (record.lane !== expected.lane) {
    reasons.push(`the record is for lane ${record.lane ?? '(none)'}, this check is ${expected.lane}`)
  }
  if (record.mode !== expected.mode) {
    reasons.push(`the record is for mode ${record.mode ?? '(none)'}, this check is ${expected.mode}`)
  }
  if (record.verdict !== 'pass') {
    reasons.push(`the record's verdict is ${record.verdict ?? '(none)'}, not pass`)
  }
  for (const entry of record.required ?? []) {
    if (entry.status !== 'passed') {
      reasons.push(`required ${entry.kind} assertion ${entry.id} is ${entry.status}: ${entry.detail ?? ''}`.trim())
    }
  }
  return reasons
}

/** Build the record. Everything in it is either measured here or read from the
 *  report; nothing is copied from a previous run. */
export function buildEvidenceRecord({ lane, report, release, timestamp = new Date().toISOString() }) {
  const definition = LANES[lane]
  if (!definition) throw new Error(`unknown lane ${JSON.stringify(lane)}; known: ${Object.keys(LANES).join(', ')}`)
  const tests = flattenTests(report)
  const totals = summarise(tests)
  const required = evaluateRequirements(REQUIREMENTS[lane] ?? [], tests)
  const projects = [...new Set(tests.map((test) => test.project).filter(Boolean))].sort()
  const failures = tests
    .filter((test) => test.status !== 'passed' && test.status !== 'skipped')
    .map((test) => `${test.file} · ${test.title} (${test.project || 'no project'}): ${test.status}`)
  const unsatisfied = required.filter((entry) => entry.status !== 'passed')
  const reasons = []
  if (!tests.length) reasons.push('the report contains no tests')
  if (unsatisfied.length) {
    for (const entry of unsatisfied) {
      reasons.push(`required ${entry.kind} assertion ${entry.id} is ${entry.status} (${entry.detail})`)
    }
  }
  if (failures.length) reasons.push(`${failures.length} test(s) did not pass`)
  return {
    schemaVersion: 1,
    generator: 'app/scripts/journey-evidence.mjs',
    note: 'A run record, not a plan. Built from a Playwright JSON report whose config metadata names the release and lane; never hand-edit. Re-run the lane to replace it.',
    lane: definition.lane,
    mode: definition.mode,
    releaseSha: release.sha,
    releaseShaSource: release.source,
    releaseDirty: release.dirty,
    evidenceTimestamp: timestamp,
    environment: {
      ci: Boolean(process.env.CI),
      os: `${os.platform()} ${os.release()}`,
      node: process.version,
      baseURL: report?.config?.metadata?.salisBaseURL ?? null,
    },
    roles: [...new Set(required.map((entry) => entry.role).filter(Boolean))].sort(),
    projects,
    dataset: definition.dataset,
    report: {
      source: 'playwright-json',
      reportSha: report?.config?.metadata?.salisReleaseSha ?? null,
      reportLane: report?.config?.metadata?.salisLane ?? null,
      startedAt: report?.stats?.startTime ?? null,
      durationMs: report?.stats?.duration ?? null,
    },
    totals,
    required,
    requiredKinds: [...new Set(required.map((entry) => entry.kind))].sort(),
    verdict: reasons.length ? 'fail' : 'pass',
    failureReasons: reasons,
    tests,
  }
}

/** The golden record's side of the same rule: a fixture-lane record is current
 *  evidence only for the commit it was produced on. */
export function verifyGoldenRecord(record, expected) {
  const reasons = []
  if (!record || typeof record !== 'object') return ['the golden-path record is not an object']
  if (!record.releaseSha) {
    reasons.push('the golden-path record carries no releaseSha, so it cannot be attributed to a commit')
  } else if (record.releaseSha !== expected.sha) {
    reasons.push(`the golden-path record was written for release ${record.releaseSha}, this checkout is ${expected.sha}`)
  }
  if (record.lane !== 'fixture' || record.mode !== 'fixture') {
    reasons.push(
      `the golden-path record is lane ${record.lane ?? '(none)'} / mode ${record.mode ?? '(none)'}, expected fixture/fixture`,
    )
  }
  if (!record.generatedAt || Number.isNaN(Date.parse(record.generatedAt))) {
    reasons.push('the golden-path record has no readable generatedAt timestamp')
  }
  return reasons
}
