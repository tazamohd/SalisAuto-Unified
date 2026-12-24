/** Regression: one goods receipt naming the same purchase-order line twice.
 *
 *  The receive handler loaded the order's lines once, under the lock, and then
 *  checked every entry in the body against that snapshot. Naming a line twice
 *  meant each entry was compared with the quantity received *before* the
 *  request, so `[6, 6]` against 10 ordered passed the over-receipt guard twice
 *  without approval. The two writes to `received_qty` both started from the
 *  stale value — the line ended at 6 — while the part was re-read each time and
 *  gained all 12. Stock, the ledger posting and `received_qty` disagreed, and
 *  the order stayed `receiving` for goods it had already over-received.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startHarness, type Harness } from './harness'
import { client, expectStatus, idemKey } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

async function onHand(partId: string): Promise<number> {
  return expectStatus(await api('owner').get('/api/v1/inventory/:id', { id: partId }), 200).stock as number
}

describe('POST /procurement/purchase-orders/:id/receive with a line named twice', () => {
  it('counts every entry against the ordered quantity', async () => {
    const part = expectStatus(
      await api('owner').post('/api/v1/inventory', undefined, {
        name: 'Receivable split',
        sku: 'GV1-RCV-003',
        priceHalalas: 5_000,
        costHalalas: 3_000,
        openingStock: 0,
      }),
      201,
    ) as { _id: string }
    const po = expectStatus(
      await api('procurement').post('/api/v1/procurement/purchase-orders', undefined, {
        supplierName: 'Ad-hoc Supplier',
        lines: [{ description: 'Split', partSku: 'GV1-RCV-003', qty: 10, unitPriceHalalas: 1_000 }],
      }),
      201,
    ) as { code: string }
    expectStatus(await api('owner').post('/api/v1/procurement/purchase-orders/:id/approve', { id: po.code }), 200)
    const [line] = expectStatus(
      await api('procurement').get('/api/v1/procurement/purchase-orders/:id/lines', { id: po.code }),
      200,
    ).rows as { _id: string }[]

    /* 6 + 6 = 12 against 10 ordered: an over-receipt, and without approval it
     * must be refused whole. */
    const split = await api('procurement').post(
      '/api/v1/procurement/purchase-orders/:id/receive',
      { id: po.code },
      { lines: [{ lineId: line!._id, qty: 6 }, { lineId: line!._id, qty: 6 }] },
      { headers: { 'idempotency-key': idemKey('split') } },
    )
    expectStatus(split, 422)
    expect(await onHand(part._id)).toBe(0)

    /* Within the ordered quantity, both entries count — on the shelf and on
     * the line alike. */
    const within = await api('procurement').post(
      '/api/v1/procurement/purchase-orders/:id/receive',
      { id: po.code },
      { lines: [{ lineId: line!._id, qty: 4 }, { lineId: line!._id, qty: 5 }] },
      { headers: { 'idempotency-key': idemKey('split') } },
    )
    expect(expectStatus(within, 200).status).toBe('receiving')
    expect(await onHand(part._id)).toBe(9)
    const [after] = expectStatus(
      await api('procurement').get('/api/v1/procurement/purchase-orders/:id/lines', { id: po.code }),
      200,
    ).rows as { receivedQty: number }[]
    expect(after!.receivedQty).toBe(9)

    /* The last unit completes the order. */
    const last = await api('procurement').post(
      '/api/v1/procurement/purchase-orders/:id/receive',
      { id: po.code },
      { lines: [{ lineId: line!._id, qty: 1 }] },
      { headers: { 'idempotency-key': idemKey('split') } },
    )
    expect(expectStatus(last, 200).status).toBe('received')
    expect(await onHand(part._id)).toBe(10)
  })
})
