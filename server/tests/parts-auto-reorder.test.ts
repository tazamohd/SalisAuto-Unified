/** F-056 — Parts Auto Reorder is the last no-backend capability.
 *
 *  The feature-map route `/parts-auto-reorder` is a spec-only name; the real
 *  component is `AutomatedReordering` (F-060) reading the `automatedReordering`
 *  collection — `inventory/reorder-rules`, module `inventory`. This suite pins
 *  the server contract the screen depends on: the list serves the four seeded
 *  coherence rows with their threshold fields, every role the RBAC matrix
 *  grants on `inventory` can read them, every role it does not cannot, and a
 *  neighbouring org sees none of them.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SEED_COHERENCE_EXTRAS } from '../scripts/seed'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
const SEEDED = SEED_COHERENCE_EXTRAS.automatedReordering

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

function get(url: string, bearer?: string) {
  return harness.app.inject({
    method: 'GET',
    url: `/api/v1${url}`,
    headers: bearer ? { authorization: `Bearer ${bearer}` } : {},
  })
}

describe('GET /inventory/reorder-rules — F-056 Parts Auto Reorder', () => {
  it('serves the seeded rules with threshold fields for the owner', async () => {
    const token = await harness.token('owner')
    const res = await get('/inventory/reorder-rules', token)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as { rows: Record<string, unknown>[]; page: { total: number } }
    expect(body.rows).toHaveLength(SEEDED)
    expect(body.page.total).toBe(SEEDED)
    const triggered = body.rows.filter((r) => r.status === 'triggered')
    const active = body.rows.filter((r) => r.status === 'active')
    expect(triggered.length).toBeGreaterThan(0)
    expect(active.length).toBeGreaterThan(0)
    for (const row of body.rows) {
      expect(row).toHaveProperty('partSku')
      expect(row).toHaveProperty('reorderAt')
      expect(row).toHaveProperty('orderQty')
      expect(row).toHaveProperty('status')
      expect(Number(row.reorderAt)).toBeGreaterThan(0)
      expect(Number(row.orderQty)).toBeGreaterThan(0)
    }
  })

  it('is readable by every role the RBAC matrix grants on inventory', async () => {
    for (const role of ['manager', 'parts', 'technician', 'accountant', 'procurement'] as const) {
      const token = await harness.token(role)
      const res = await get('/inventory/reorder-rules', token)
      expect(res.statusCode, `${role}: ${res.body}`).toBe(200)
      const body = res.json() as { rows: unknown[] }
      expect(body.rows.length, role).toBe(SEEDED)
    }
  })

  it('rejects unauthenticated requests', async () => {
    const res = await get('/inventory/reorder-rules')
    expect(res.statusCode).toBe(401)
  })

  it('rejects roles the RBAC matrix does not grant on inventory', async () => {
    for (const role of ['hr', 'frontdesk', 'supplier', 'customer'] as const) {
      const token = await harness.token(role)
      const res = await get('/inventory/reorder-rules', token)
      expect(res.statusCode, `${role}: ${res.body}`).toBe(403)
    }
  })

  it('filters by status=triggered', async () => {
    const token = await harness.token('owner')
    const res = await get('/inventory/reorder-rules?filter[status]=triggered', token)
    expect(res.statusCode).toBe(200)
    const body = res.json() as { rows: Record<string, unknown>[] }
    expect(body.rows.length).toBeGreaterThan(0)
    for (const row of body.rows) expect(row.status).toBe('triggered')
  })

  it('returns an empty set for a neighbouring org', async () => {
    const token = await harness.token('owner', { orgId: SEED.otherOrgId })
    const res = await get('/inventory/reorder-rules', token)
    expect(res.statusCode).toBe(200)
    const body = res.json() as { rows: unknown[]; page: { total: number } }
    expect(body.rows).toHaveLength(0)
    expect(body.page.total).toBe(0)
  })
})
