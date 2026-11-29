/** The role-handoff journey the 23 Nov 2026 audit walked, pinned over HTTP.
 *
 *  The audit followed one car through the roles that actually touch it and
 *  found the matrix refusing two hand-offs and over-serving a third:
 *
 *   - reception (`frontdesk`) opened the card (`jobcards:c`) but could not
 *     complete check-in — `POST /jobs/:id/transition` needs `jobcards:e` for
 *     checkin → inspection. `frontdesk` now holds `vce`.
 *   - the warehouse (`parts`) could raise a purchase order (`procurement:c`)
 *     but not receive it — the receive route needs `procurement:e`, which only
 *     purchasing held. The audit called that reversed; `parts` now holds `vce`.
 *   - the technician's portal fetches no customers and no estimates, yet
 *     `customers:v` and `estimates:v` let the role read every customer in the
 *     branch (spend totals included) and every estimate with amounts through
 *     the generic collections router. Both grants are revoked.
 *
 *  It also asked for proof that a `sent` estimate reaches the approval inbox
 *  and that the QC hand-off works once a job gets there; both are pinned here.
 *  (`workshop-qc.test.ts` and `workshop-full-flow.test.ts` prove the QC gate's
 *  rules in depth; this file proves the hand-off end to end from a fresh card.)
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ulid } from 'ulid'
import { presetOrgDecisions, startHarness, type Harness } from './harness'
import { client, expectStatus, idemKey } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
  /* The QC hand-off test walks a bare card to `qc` without the estimate /
   * signature chain `workshop-full-flow.test.ts` owns; the customer-approval
   * gate (D-215) is not this file's subject. Every other gate stays on. */
  await presetOrgDecisions(harness.env, { 'workshop.gateCustomerApproval': false })
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/** Reception registers the walk-in and opens the card — every step its own. */
async function frontdeskOpensCard(stamp: string): Promise<string> {
  const customer = expectStatus(
    await api('frontdesk').post('/api/v1/customers', undefined, {
      name: `Handoff ${stamp}`,
      phone: `+9665${String(Date.now()).slice(-8)}`,
    }),
    201,
  ) as { _id: string }
  const vehicle = expectStatus(
    await api('frontdesk').post('/api/v1/vehicles', undefined, {
      plate: `HA${stamp.slice(-8)}`,
      makeModel: 'Hyundai Tucson 2023',
      customerId: customer._id,
      mileageKm: 31_500,
    }),
    201,
  ) as { _id: string }
  const job = expectStatus(
    await api('frontdesk').post('/api/v1/jobs', undefined, {
      customerId: customer._id,
      vehicleId: vehicle._id,
      customerName: `Handoff ${stamp}`,
      vehicleLabel: 'Hyundai Tucson 2023',
      service: 'repair',
      complaint: 'Pulls to the right under braking.',
    }),
    201,
  ) as { _id: string; stage: string }
  expect(job.stage).toBe('checkin')
  return job._id
}

describe('reception completes check-in (frontdesk jobcards: vce)', () => {
  it('moves the card checkin → inspection with a frontdesk token, 200', async () => {
    const jobId = await frontdeskOpensCard(ulid())
    const moved = await api('frontdesk').post('/api/v1/jobs/:id/transition', { id: jobId }, { to: 'inspection' })
    expect(expectStatus(moved, 200).stage).toBe('inspection')
  })

  it('still refuses reception the QC gate: e is not approve authority', async () => {
    const jobId = await frontdeskOpensCard(ulid())
    const refused = await api('frontdesk').post('/api/v1/jobs/:id/transition', { id: jobId }, { to: 'closed' })
    expect(refused.status, refused.text).toBe(403)
  })
})

describe('the warehouse receives stock (parts procurement: vce)', () => {
  async function approvedOrder(sku: string, qty: number) {
    /* The warehouse's own shelf: parts holds `inventory: vcedax`. */
    const part = expectStatus(
      await api('parts').post('/api/v1/inventory', undefined, {
        name: `Handoff receivable ${sku}`,
        sku,
        priceHalalas: 7_500,
        openingStock: 2,
      }),
      201,
    ) as { _id: string }
    const po = expectStatus(
      await api('procurement').post('/api/v1/procurement/purchase-orders', undefined, {
        supplierName: 'Handoff Supplier',
        lines: [{ description: 'Receivable', partSku: sku, qty, unitPriceHalalas: 1_200 }],
      }),
      201,
    ) as { _id: string; code: string }
    expectStatus(await api('owner').post('/api/v1/procurement/purchase-orders/:id/approve', { id: po.code }), 200)
    const lines = expectStatus(
      await api('parts').get('/api/v1/procurement/purchase-orders/:id/lines', { id: po.code }),
      200,
    ).rows as { _id: string }[]
    return { part, po, lineId: lines[0]!._id }
  }

  it('books a receipt with a parts token, 200, and the quantity lands on the shelf', async () => {
    const { part, po, lineId } = await approvedOrder(`HG1-${ulid().slice(-6)}`, 5)
    const received = await api('parts').post(
      '/api/v1/procurement/purchase-orders/:id/receive',
      { id: po.code },
      { lines: [{ lineId, qty: 3 }] },
      { headers: { 'idempotency-key': idemKey('handoff-parts') } },
    )
    const body = expectStatus(received, 200)
    expect(body.stocked).toEqual([expect.objectContaining({ partId: part._id, qty: 3, onHand: 5 })])

    /* Purchasing has not lost the dock: a further partial receipt by the
     * procurement role on the same order still books, so the audit's
     * "reversed" finding is fixed by widening, not by swapping. */
    const again = await api('procurement').post(
      '/api/v1/procurement/purchase-orders/:id/receive',
      { id: po.code },
      { lines: [{ lineId, qty: 2 }] },
      { headers: { 'idempotency-key': idemKey('handoff-proc') } },
    )
    expect(expectStatus(again, 200).stocked).toEqual([
      expect.objectContaining({ partId: part._id, qty: 2, onHand: 7 }),
    ])
  })
})

describe('the technician reads neither the customer book nor the estimate list', () => {
  it('GET /customers is 403 for a technician and still 200 for an advisor', async () => {
    const refused = await api('technician').get('/api/v1/customers')
    expect(refused.status, refused.text).toBe(403)
    expect(refused.body.error.code).toBe('forbidden')
    expectStatus(await api('advisor').get('/api/v1/customers'), 200)
  })

  it('GET /estimates is 403 for a technician and still 200 for an advisor', async () => {
    const refused = await api('technician').get('/api/v1/estimates')
    expect(refused.status, refused.text).toBe(403)
    expect(refused.body.error.code).toBe('forbidden')
    expectStatus(await api('advisor').get('/api/v1/estimates'), 200)
  })
})

describe('the QC hand-off, end to end from a fresh card', () => {
  it('qc records the pass and releases the car: qc → delivery is 200', async () => {
    const jobId = await frontdeskOpensCard(ulid())
    /* Reception hands in, the manager walks the work; the QC gate itself is
     * the qc role's, and every gate but customer approval is on. */
    expectStatus(await api('frontdesk').post('/api/v1/jobs/:id/transition', { id: jobId }, { to: 'inspection' }), 200)
    for (const to of ['estimate', 'repair', 'qc'] as const) {
      expectStatus(await api('manager').post('/api/v1/jobs/:id/transition', { id: jobId }, { to }), 200)
    }
    const checklist = expectStatus(await api('qc').get('/api/v1/workshop/qc-checklist'), 200) as {
      items: { key: string }[]
    }
    expectStatus(
      await api('qc').post('/api/v1/jobs/:id/qc-result', { id: jobId }, {
        result: 'pass',
        items: checklist.items.map((item) => ({ key: item.key, passed: true })),
      }),
      201,
    )
    const released = await api('qc').post('/api/v1/jobs/:id/transition', { id: jobId }, { to: 'delivery' })
    expect(expectStatus(released, 200).stage).toBe('delivery')
  })
})

describe('a sent estimate reaches the approval inbox', () => {
  it('shows up in GET /approvals for a manager, with its amount', async () => {
    const stamp = ulid()
    const estimate = expectStatus(
      await api('advisor').post('/api/v1/estimates', undefined, {
        customerName: `Inbox ${stamp}`,
        vehicleLabel: 'Kia Sportage 2021',
        lines: [{ description: 'Wheel alignment', kind: 'labour', qty: 1, unitPriceHalalas: 18_000 }],
      }),
      201,
    ) as { _id: string }
    expectStatus(await api('advisor').patch('/api/v1/estimates/:id', { id: estimate._id }, { status: 'sent' }), 200)

    const inbox = expectStatus(await api('manager').get('/api/v1/approvals'), 200) as {
      rows: { kind: string; entityId: string; status: string; amountHalalas: number }[]
    }
    const row = inbox.rows.find((item) => item.entityId === estimate._id)
    expect(row, 'the sent estimate is missing from the approval inbox').toBeDefined()
    expect(row).toMatchObject({ kind: 'estimate', status: 'sent' })
    expect(row!.amountHalalas).toBeGreaterThan(0)
  })
})
