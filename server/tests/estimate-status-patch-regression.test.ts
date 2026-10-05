/** Regression: `PATCH /estimates/:id` could approve (or reject) an estimate.
 *
 *  `estimateUpdate` carries `status`, and the PATCH handler wrote whatever it
 *  was given. PATCH needs only `estimates:e`, which an advisor holds with a
 *  SAR 5,000 ceiling. So an advisor could set their own SAR 115,000 estimate to
 *  `approved` — no ceiling check, no segregation of duties, `approvedBy` left
 *  null, no `approve` audit row — and `POST /estimates/:id/invoice` then
 *  invoiced it, because it checks only that the status is `approved`.
 *
 *  Approval and rejection now happen only through their own routes; an edit
 *  that names either status is a 422 `rule_violated` and moves nothing. The non-decision
 *  workflow states still move by edit.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startHarness, type Harness } from './harness'
import { client, expectStatus } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

async function bigEstimate() {
  return expectStatus(
    await api('advisor').post('/api/v1/estimates', undefined, {
      customerName: 'Regression Customer',
      vehicleLabel: 'Lexus LX 2024',
      lines: [{ description: 'Engine rebuild', kind: 'part', qty: 1, unitPriceHalalas: 10_000_000 }],
    }),
    201,
  ) as { id: string; _id: string; totalHalalas: number }
}

describe('PATCH /estimates/:id and the decision statuses', () => {
  it('refuses status approved from an editor, and the estimate cannot then be invoiced', async () => {
    const estimate = await bigEstimate()
    expect(estimate.totalHalalas).toBe(11_500_000)

    const patched = await api('advisor').patch('/api/v1/estimates/:id', { id: estimate.id }, { status: 'approved' })
    expectStatus(patched, 422)
    expect(patched.body.error.field).toBe('status')

    const read = expectStatus(await api('advisor').get('/api/v1/estimates/:id', { id: estimate.id }), 200)
    expect(read).toMatchObject({ status: 'draft', approvedBy: null })

    const invoiced = await api('accountant').post('/api/v1/estimates/:id/invoice', { id: estimate.id }, {
      dueDate: '2026-12-31',
    })
    expectStatus(invoiced, 422)
  })

  it('refuses status rejected from an editor', async () => {
    const estimate = await bigEstimate()
    expectStatus(await api('advisor').patch('/api/v1/estimates/:id', { id: estimate.id }, { status: 'rejected' }), 422)
    expect(expectStatus(await api('advisor').get('/api/v1/estimates/:id', { id: estimate.id }), 200).status).toBe('draft')
  })

  it('still moves the non-decision states by edit', async () => {
    const estimate = await bigEstimate()
    for (const status of ['sent', 'expired', 'draft']) {
      const patched = await api('advisor').patch('/api/v1/estimates/:id', { id: estimate.id }, { status })
      expect(expectStatus(patched, 200).status).toBe(status)
    }
  })
})
