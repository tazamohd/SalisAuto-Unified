/** The MVP endpoint gate's own verdicts (`scripts/mvp-coverage-check.ts`).
 *
 *  The gate exists because a name-linked test is not a run: the registry can
 *  link `POST /invoices/:id/checkout` to a file that only ever calls it without
 *  a token, and the percentage still reads as covered. These cases pin the
 *  three verdicts apart — reached, auth-only, untouched — and pin that the gate
 *  reads the real manifest rather than a copy that could drift from it.
 *
 *  No database: this is arithmetic over the instrumented run's output, and the
 *  end-to-end proof that the instrumentation writes that output is
 *  `endpoint-coverage.setup.ts` plus a coverage run, not this file. */
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import {
  evaluate,
  loadMvpEndpoints,
  readHits,
  type MvpEndpoint,
} from '../scripts/mvp-coverage-check'

const dirs: string[] = []

function hitsDir(files: Record<string, unknown>): string {
  const dir = mkdtempSync(join(tmpdir(), 'mvp-coverage-'))
  dirs.push(dir)
  mkdirSync(dir, { recursive: true })
  for (const [name, body] of Object.entries(files)) {
    writeFileSync(join(dir, name), JSON.stringify(body))
  }
  return dir
}

const endpoint = (method: string, path: string): MvpEndpoint => ({
  method,
  path,
  steps: ['GP-MVP-01/REG-07'],
})

afterAll(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true })
})

describe('the manifest the gate reads', () => {
  it('is the checked-in MVP journey manifest, and its calls are unique', () => {
    const endpoints = loadMvpEndpoints()
    /* The three journeys name 105 calls over 89 distinct endpoints. If the
     * manifest gains a call this stays true; if a call is ever duplicated with
     * different spacing the gate would double-count it, so the key is checked. */
    expect(endpoints.length).toBeGreaterThanOrEqual(89)
    const keys = endpoints.map((e) => `${e.method} ${e.path}`)
    expect(new Set(keys).size).toBe(keys.length)
    expect(endpoints).toContainEqual(
      expect.objectContaining({
        method: 'POST',
        path: '/api/v1/invoices/:id/payments',
      }),
    )
    /* Every row names at least one journey step, so a failure can be traced
     * back to the step that needs it. */
    for (const e of endpoints) expect(e.steps.length).toBeGreaterThan(0)
  })
})

describe('readHits', () => {
  it('merges every hits file in the directory and ignores anything else', () => {
    const dir = hitsDir({
      'hits-1-a.json': { hits: { 'GET /api/v1/invoices': [200] } },
      'hits-2-b.json': { hits: { 'GET /api/v1/invoices': [403], 'POST /api/v1/jobs': [201] } },
      'report.json': { covered: 1, total: 2, percent: 50, uncovered: [], onlyUnauthenticated: [] },
    })
    const hits = readHits(dir)
    expect([...(hits.get('GET /api/v1/invoices') ?? [])].sort((a, b) => a - b)).toEqual([200, 403])
    expect([...(hits.get('POST /api/v1/jobs') ?? [])]).toEqual([201])
    expect(hits.size).toBe(2)
  })

  it('is empty rather than throwing when no run has happened', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mvp-coverage-empty-'))
    dirs.push(dir)
    expect(readHits(dir).size).toBe(0)
  })
})

describe('evaluate', () => {
  it('separates a reached handler from an auth-only refusal and from no request', () => {
    const dir = hitsDir({
      'hits-1-a.json': {
        hits: {
          'GET /api/v1/invoices': [200],
          'POST /api/v1/invoices/:id/checkout': [401],
        },
      },
    })
    const results = evaluate(
      [
        endpoint('GET', '/api/v1/invoices'),
        endpoint('POST', '/api/v1/invoices/:id/checkout'),
        endpoint('POST', '/api/v1/gateway-payments/:id/confirm'),
      ],
      readHits(dir),
    )
    expect(results.map((r) => r.verdict)).toEqual([
      'HANDLER_REACHED',
      'AUTH_ONLY',
      'UNTOUCHED',
    ])
  })

  it('records the statuses it judged on, so a report can be re-read', () => {
    const dir = hitsDir({
      'hits-1-a.json': { hits: { 'PATCH /api/v1/estimates/:id': [422, 200, 403] } },
    })
    const [result] = evaluate([endpoint('PATCH', '/api/v1/estimates/:id')], readHits(dir))
    expect(result.statuses).toEqual([200, 403, 422])
  })

  it('flags a write reached only on its happy path, but never a read', () => {
    const dir = hitsDir({
      'hits-1-a.json': {
        hits: { 'POST /api/v1/receipts': [201], 'GET /api/v1/receipts': [200] },
      },
    })
    const [write, read] = evaluate(
      [endpoint('POST', '/api/v1/receipts'), endpoint('GET', '/api/v1/receipts')],
      readHits(dir),
    )
    expect(write.refusalMissing).toBe(true)
    expect(read.refusalMissing).toBe(false)
  })

  it('does not flag a write that recorded a refusal alongside its success', () => {
    const dir = hitsDir({
      'hits-1-a.json': { hits: { 'POST /api/v1/invoices/:id/payments': [201, 422] } },
    })
    const [result] = evaluate([endpoint('POST', '/api/v1/invoices/:id/payments')], readHits(dir))
    expect(result.verdict).toBe('HANDLER_REACHED')
    expect(result.refusalMissing).toBe(false)
  })
})
