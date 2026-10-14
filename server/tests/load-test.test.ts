/** The RC3 load test's own arithmetic and target list (Batch 12, S14-T4).
 *
 *  The run itself needs a live API and is evidence, not a unit; what can rot
 *  silently is the list of ten — an endpoint renamed in a router keeps the
 *  script "passing" with a page of 404s counted as errors nobody reads. So the
 *  targets are checked against the route registry the docs toolchain derives
 *  from the routers. */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { percentile, TARGETS } from '../scripts/load-test'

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
