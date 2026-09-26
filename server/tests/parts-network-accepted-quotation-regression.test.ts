/** Regression: an accepted parts-network quotation could be moved back out of
 *  `accepted` by an ordinary edit.
 *
 *  Accepting a quotation is one transaction: the quotation becomes accepted,
 *  its siblings are rejected, the request becomes `ordered` and an order is
 *  raised at the quoted price. The contract keeps `accepted` out of the update
 *  schema so an edit cannot fake that — but nothing kept an edit from undoing
 *  it. PATCH or bulk-update with `status: 'pending' | 'withdrawn' | 'rejected'`
 *  answered 200, leaving a placed order resting on a quotation the record said
 *  was pending or withdrawn (with `acceptedAt` still stamped). The writer now
 *  refuses any status change away from `accepted` with 409.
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

async function request(partName: string, qty = 2) {
  return expectStatus(
    await api('procurement').post('/api/v1/parts-network/requests', undefined, { partName, qty, urgency: 'normal' }),
    201,
  )
}

async function quotation(requestId: string, unitPriceHalalas: number, qtyAvailable = 10) {
  return expectStatus(
    await api('procurement').post('/api/v1/parts-network/quotations', undefined, {
      requestId,
      memberName: 'Quoting Dealer',
      unitPriceHalalas,
      qtyAvailable,
    }),
    201,
  )
}

describe('an accepted quotation', () => {
  it('keeps an accepted quotation accepted: it cannot be moved back out by an edit', async () => {
    const req = await request('Door handle', 1)
    const q = await quotation(req._id, 9_000, 1)
    const accepted = expectStatus(
      await api('procurement').post('/api/v1/parts-network/quotations/:id/accept', { id: q._id }, {}),
      201,
    )
    for (const status of ['pending', 'withdrawn', 'rejected']) {
      const bulk = await api('procurement').post('/api/v1/parts-network/quotations/bulk-update', undefined, {
        ids: [q._id],
        patch: { status },
      })
      expect(bulk.status, `${status}: ${bulk.text}`).toBe(409)
      const single = await api('procurement').patch('/api/v1/parts-network/quotations/:id', { id: q._id }, { status })
      expect(single.status, `${status}: ${single.text}`).toBe(409)
    }
    const reread = await api('procurement').get('/api/v1/parts-network/quotations/:id', { id: q._id })
    expect(expectStatus(reread, 200).status).toBe('accepted')
    const orderRead = await api('procurement').get('/api/v1/parts-network/orders/:id', { id: accepted.order._id })
    expect(expectStatus(orderRead, 200).quotationId).toBe(q._id)
  })

  it('still takes an edit that leaves its status alone', async () => {
    const req = await request('Wing mirror', 1)
    const q = await quotation(req._id, 4_000, 1)
    expectStatus(await api('procurement').post('/api/v1/parts-network/quotations/:id/accept', { id: q._id }, {}), 201)
    const edited = await api('procurement').patch('/api/v1/parts-network/quotations/:id', { id: q._id }, { notes: 'Delivered Tuesday' })
    expect(expectStatus(edited, 200)).toMatchObject({ status: 'accepted', notes: 'Delivered Tuesday' })
  })
})
