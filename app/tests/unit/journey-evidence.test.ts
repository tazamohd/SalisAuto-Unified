/** The provenance rules the journey evidence depends on.
 *
 *  These are the rules that make a record attributable: a report must name the
 *  release and lane it ran on, a required persistence/role assertion must be
 *  present and passing, and a record cannot be read for another commit or lane.
 *  They are tested here because the alternative is finding out in CI that the
 *  guard was decorative.
 */
import { describe, expect, it } from 'vitest'
import {
  LANES,
  REQUIREMENTS,
  buildEvidenceRecord,
  evaluateRequirements,
  flattenTests,
  summarise,
  verifyGoldenRecord,
  verifyRecord,
  verifyReportProvenance,
} from '../../scripts/lib/journey-evidence.mjs'

const SHA = 'a'.repeat(40)
const OTHER_SHA = 'b'.repeat(40)
const RELEASE = { sha: SHA, source: 'test', dirty: false }

type Row = { file: string; title: string; project: string; status: string }

/** A Playwright report of the shape the runner reads, with `metadata` as the
 *  configs now stamp it. */
function report(rows: Row[], metadata: Record<string, unknown> = {}) {
  return {
    config: {
      metadata: { salisReleaseSha: SHA, salisLane: 'live-e2e', salisBaseURL: 'http://localhost:4273', ...metadata },
    },
    suites: [
      {
        title: '',
        specs: rows.map((row) => ({
          title: row.title,
          file: row.file,
          tests: [{ projectName: row.project, status: row.status, results: [{ duration: 10 }] }],
        })),
      },
    ],
    stats: { startTime: '2026-10-25T10:00:00.000Z', duration: 1200 },
  }
}

/** Every requirement for a lane, as a passing test. */
function requiredRows(lane: string, status = 'expected'): Row[] {
  return (REQUIREMENTS[lane] ?? []).map((requirement) => ({
    file: requirement.file,
    title: requirement.title,
    project: LANES[lane].projects[0],
    status,
  }))
}

describe('flattenTests / summarise', () => {
  it('maps Playwright statuses and keeps every project', () => {
    const tests = flattenTests(
      report([
        { file: 'live/a.spec.ts', title: 'one', project: 'desktop', status: 'expected' },
        { file: 'live/a.spec.ts', title: 'two', project: 'mobile', status: 'unexpected' },
        { file: 'live/a.spec.ts', title: 'three', project: 'mobile', status: 'skipped' },
        { file: 'live/a.spec.ts', title: 'four', project: 'mobile', status: 'flaky' },
      ]),
    )
    expect(tests.map((t) => t.status)).toEqual(['passed', 'failed', 'skipped', 'failed'])
    expect(summarise(tests)).toEqual({ tests: 4, passed: 1, failed: 2, skipped: 1 })
  })
})

describe('report provenance', () => {
  it('accepts a report stamped with this release and lane', () => {
    expect(verifyReportProvenance(report([]), { sha: SHA, lane: 'live-e2e' })).toEqual([])
  })

  it('refuses a report from another commit', () => {
    const reasons = verifyReportProvenance(report([], { salisReleaseSha: OTHER_SHA }), {
      sha: SHA,
      lane: 'live-e2e',
    })
    expect(reasons.join(' ')).toContain(OTHER_SHA)
  })

  it('refuses the other lane', () => {
    const reasons = verifyReportProvenance(report([], { salisLane: 'fixture' }), {
      sha: SHA,
      lane: 'live-e2e',
    })
    expect(reasons.join(' ')).toContain('lane fixture')
  })

  it('refuses an unstamped report instead of assuming it is current', () => {
    const reasons = verifyReportProvenance(report([], { salisReleaseSha: undefined, salisLane: undefined }), {
      sha: SHA,
      lane: 'live-e2e',
    })
    expect(reasons).toHaveLength(2)
  })
})

describe('required assertions', () => {
  it('counts a required test as passed only when every project passed', () => {
    const requirement = REQUIREMENTS['live-e2e'][0]
    const evaluated = evaluateRequirements(
      [requirement],
      [
        { file: 'live/customer-persistence.spec.ts', title: requirement.title, project: 'desktop', status: 'passed' },
        { file: 'live/customer-persistence.spec.ts', title: requirement.title, project: 'mobile', status: 'failed' },
      ],
    )
    expect(evaluated[0].status).toBe('failed')
  })

  it('reports a missing test rather than passing vacuously', () => {
    const evaluated = evaluateRequirements(REQUIREMENTS['live-e2e'], [])
    expect(evaluated.every((entry) => entry.status === 'missing')).toBe(true)
  })
})

describe('buildEvidenceRecord', () => {
  it('records who, where, on what data, and every required assertion', () => {
    const record = buildEvidenceRecord({
      lane: 'live-e2e',
      report: report(requiredRows('live-e2e')),
      release: RELEASE,
      timestamp: '2026-10-25T10:00:00.000Z',
    })
    expect(record.verdict).toBe('pass')
    expect(record.releaseSha).toBe(SHA)
    expect(record.lane).toBe('live-e2e')
    expect(record.mode).toBe('live')
    expect(record.roles).toEqual(['accountant', 'owner', 'technician'])
    expect(record.requiredKinds).toEqual(['persistence', 'role', 'session'])
    expect(record.dataset.reset).toContain('once per CI job')
    expect(record.report.reportSha).toBe(SHA)
    expect(record.evidenceTimestamp).toBe('2026-10-25T10:00:00.000Z')
    expect(record.failureReasons).toEqual([])
  })

  it('fails when a required role assertion is absent', () => {
    const rows = requiredRows('live-e2e').filter((row) => !row.file.includes('role-scope'))
    const record = buildEvidenceRecord({ lane: 'live-e2e', report: report(rows), release: RELEASE })
    expect(record.verdict).toBe('fail')
    expect(record.failureReasons.join(' ')).toContain('live-e2e.role.accountant-refused-screen')
  })

  it('fails when a required assertion was skipped', () => {
    const rows = requiredRows('live-e2e').map((row) =>
      row.file.includes('invoice-paid') ? { ...row, status: 'skipped' } : row,
    )
    const record = buildEvidenceRecord({ lane: 'live-e2e', report: report(rows), release: RELEASE })
    expect(record.verdict).toBe('fail')
    expect(record.required.find((entry) => entry.id === 'live-e2e.persistence.invoice-paid')?.status).toBe('skipped')
  })

  it('fails when any unrequired test fails', () => {
    const rows = [...requiredRows('live-e2e'), { file: 'live/extra.spec.ts', title: 'x', project: 'live', status: 'unexpected' }]
    const record = buildEvidenceRecord({ lane: 'live-e2e', report: report(rows), release: RELEASE })
    expect(record.verdict).toBe('fail')
    expect(record.totals.failed).toBe(1)
  })
})

describe('reading a record back', () => {
  const record = buildEvidenceRecord({
    lane: 'live-e2e',
    report: report(requiredRows('live-e2e')),
    release: RELEASE,
  })

  it('accepts the record it was written for', () => {
    expect(verifyRecord(record, { sha: SHA, lane: 'live-e2e', mode: 'live' })).toEqual([])
  })

  it('refuses another commit', () => {
    expect(verifyRecord(record, { sha: OTHER_SHA, lane: 'live-e2e', mode: 'live' }).join(' ')).toContain(OTHER_SHA)
  })

  it('refuses another lane even at the same commit', () => {
    expect(verifyRecord(record, { sha: SHA, lane: 'e2e-live', mode: 'live' }).join(' ')).toContain('this check is e2e-live')
  })

  it('refuses another mode', () => {
    expect(verifyRecord(record, { sha: SHA, lane: 'live-e2e', mode: 'fixture' }).join(' ')).toContain('this check is fixture')
  })
})

describe('golden record provenance', () => {
  const current = {
    generatedAt: '2026-10-25T10:00:00.000Z',
    releaseSha: SHA,
    lane: 'fixture',
    mode: 'fixture',
    totals: { paths: 23 },
  }

  it('accepts a fixture record for this commit', () => {
    expect(verifyGoldenRecord(current, { sha: SHA })).toEqual([])
  })

  it('refuses the 2026-10-07 record that carried no commit at all', () => {
    const legacy = { generatedAt: '2026-10-07T18:49:47.305Z', totals: { paths: 23 } }
    expect(verifyGoldenRecord(legacy, { sha: SHA }).join(' ')).toContain('releaseSha')
  })

  it('refuses a record from another commit', () => {
    expect(verifyGoldenRecord({ ...current, releaseSha: OTHER_SHA }, { sha: SHA }).join(' ')).toContain(OTHER_SHA)
  })
})
