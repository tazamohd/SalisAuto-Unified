/** The RC3 load test's own arithmetic and target list (Batch 12, S14-T4).
 *
 *  The run itself needs a live API and is evidence, not a unit; what can rot
 *  silently is the list of ten — an endpoint renamed in a router keeps the
 *  script "passing" with a page of 404s counted as errors nobody reads. So the
 *  targets are checked against the route registry the docs toolchain derives
 *  from the routers.
 *
 *  The same goes for the parts MVP-23 added: the budgets a run is graded
 *  against, the machine-load sampling beside every latency, and the record of
 *  the tree that was measured. Each of them can rot silently — a budget file
 *  that is read but ignored, a busy fraction that always reports zero, a
 *  release record that names a commit but not the uncommitted work on top of
 *  it — and none of them shows up in a latency number. */
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  budgetFor,
  busyFraction,
  cpuTimes,
  loadBudgets,
  percentile,
  releaseState,
  TARGETS,
} from '../scripts/load-test'

describe('percentile', () => {
  it('is nearest-rank over an ascending array', () => {
    const values = Array.from({ length: 100 }, (_, i) => i + 1)
    expect(percentile(values, 50)).toBe(50)
    expect(percentile(values, 95)).toBe(95)
    expect(percentile(values, 99)).toBe(99)
    expect(percentile(values, 100)).toBe(100)
    expect(percentile([7], 95)).toBe(7)
    expect(percentile([], 95)).toBe(0)
  })
})

describe('the ten targets', () => {
  it('are ten distinct routes that exist in the API registry', () => {
    const registry = JSON.parse(
      readFileSync(resolve(__dirname, '..', '..', 'project-control', 'API_REGISTRY.json'), 'utf8'),
    ) as { endpoints: Array<{ method: string; path: string }> }
    const known = new Set(registry.endpoints.map((e) => `${e.method} ${e.path}`))
    expect(TARGETS).toHaveLength(10)
    expect(new Set(TARGETS.map((t) => t.id)).size).toBe(10)
    for (const target of TARGETS) {
      expect(known, `${target.method} ${target.path}`).toContain(`${target.method} ${target.path.split('?')[0]}`)
    }
  })
})

describe('the budgets a run is graded against', () => {
  it('falls back to the single proposed threshold when no file is given', () => {
    const budgets = loadBudgets('', 500, 0.01)
    expect(budgets.default).toEqual({ p95Ms: 500, errorRate: 0.01 })
    expect(budgets.endpoints).toEqual({})
    expect(budgets.source).toMatch(/PROPOSED/)
  })

  it('reads a budget file, with a per-endpoint override', () => {
    const dir = mkdtempSync(resolve(tmpdir(), 'salis-load-test-'))
    const path = resolve(dir, 'budgets.json')
    writeFileSync(
      path,
      JSON.stringify({
        source: 'the ratified pilot SLO set',
        default: { p95Ms: 300, errorRate: 0.01 },
        endpoints: { login: { p95Ms: 800 }, 'invoices-summary': { p95Ms: 500, errorRate: 0.005 } },
      }),
    )
    const budgets = loadBudgets(path, 500, 0.01)
    expect(budgets.source).toBe('the ratified pilot SLO set')
    expect(budgetFor(budgets, 'customers')).toEqual({ p95Ms: 300, errorRate: 0.01 })
    expect(budgetFor(budgets, 'login')).toEqual({ p95Ms: 800, errorRate: 0.01 })
    expect(budgetFor(budgets, 'invoices-summary')).toEqual({ p95Ms: 500, errorRate: 0.005 })
  })

  it('refuses a file it cannot read or a file with no default', () => {
    expect(() => loadBudgets(resolve(tmpdir(), 'salis-no-such-budgets.json'), 500, 0.01)).toThrow()
    const dir = mkdtempSync(resolve(tmpdir(), 'salis-load-test-'))
    const path = resolve(dir, 'no-default.json')
    writeFileSync(path, JSON.stringify({ endpoints: {} }))
    expect(() => loadBudgets(path, 500, 0.01)).toThrow(/default/)
  })

  it('grades the repository\'s own proposed pilot budgets without a hole', () => {
    const budgets = loadBudgets(
      resolve(__dirname, '..', '..', 'project-control', 'PILOT_SLO_BUDGETS.json'),
      500,
      0.01,
    )
    /* Every endpoint the tool measures must have a budget, and the sign-in
     * must not be graded by the read budget: its floor is a password hash. */
    for (const target of TARGETS) {
      const budget = budgetFor(budgets, target.id)
      expect(budget.p95Ms).toBeGreaterThan(0)
      expect(budget.errorRate).toBeGreaterThan(0)
    }
    expect(budgetFor(budgets, 'login').p95Ms).toBeGreaterThan(budgetFor(budgets, 'me').p95Ms)
  })
})

describe('the machine load beside every latency', () => {
  it('reports the busy share of the CPU over a window', () => {
    const before = cpuTimes()
    expect(before.total).toBeGreaterThan(0)
    expect(before.busy).toBeGreaterThanOrEqual(0)
    expect(busyFraction(before, before)).toBeNull()
    const after = { busy: before.busy + 100, total: before.total + 1000 }
    expect(busyFraction(before, after)).toBe(10)
  })

  it('reports a real fraction on this machine rather than a fixed number', () => {
    const fraction = busyFraction({ busy: 50, total: 100 }, { busy: 75, total: 150 })
    expect(fraction).toBe(50)
  })
})

describe('the tree a run measured', () => {
  it('names the commit and whether the tree was dirty', () => {
    const release = releaseState()
    expect(release.commit).toMatch(/^[0-9a-f]{7,40}$/)
    expect(typeof release.dirty).toBe('boolean')
    expect(release.dirty).toBe(release.dirtyPaths.length > 0)
  })
})
