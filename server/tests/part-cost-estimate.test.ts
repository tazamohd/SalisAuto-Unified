/** Task 3.3.1, decision D2: a part with no cost on record takes the price
 *  last recorded for it on a purchase order, and the figure says it is an
 *  estimate.
 *
 *  The gap this closes: a part nobody had costed could not be valued at all —
 *  the movement was recorded, the stock was right, and the entry was not
 *  posted. The estimate is only worth having if it is honest about being one,
 *  so the flag is the point of the test, not the number.
 *
 *  The rules under test:
 *  - a receipt that states no cost, on a part with no cost, takes the last
 *    purchase-order price for that SKU and marks it estimated;
 *  - a part that was never bought stays unvalued — an unknown cost is not a
 *    zero cost — and the movement is recorded without being posted;
 *  - a receipt that states its own cost supersedes the estimate.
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

interface Part {
  _id: string
  sku: string
  costHalalas: number | null
  costIsEstimated?: boolean
}

let seq = 0

/** A part with no cost on record: the case the decision is about. */
async function createPart(): Promise<Part> {
  seq += 1
  const created = await api('owner').post('/api/v1/inventory', undefined, {
    name: `Estimated cost part ${seq}`,
    sku: `EST-COST-${String(seq).padStart(4, '0')}`,
    priceHalalas: 4_500,
  })
  return expectStatus(created, 201) as Part
}

/** A purchase order that records a price for the part. */
async function recordPurchasePrice(sku: string, unitPriceHalalas: number): Promise<void> {
  const created = await api('procurement').post('/api/v1/procurement/purchase-orders', undefined, {
    supplierName: 'Estimate supplier',
    place: true,
    lines: [{ partSku: sku, description: `Bought ${sku}`, qty: 1, unitPriceHalalas }],
  })
  expectStatus(created, 201)
}

async function receive(id: string, qty: number, unitCostHalalas?: number): Promise<unknown> {
  const reply = await api('parts').post(
    '/api/v1/inventory/:id/movement',
    { id },
    { type: 'in', qty, ref: 'GRN-EST', ...(unitCostHalalas === undefined ? {} : { unitCostHalalas }) },
    { headers: { 'idempotency-key': idemKey('est') } },
  )
  return expectStatus(reply, 200)
}

async function readPart(id: string): Promise<Part> {
  return expectStatus(await api('owner').get('/api/v1/inventory/:id', { id }), 200) as Part
}

describe('a part with no cost on record', () => {
  it('takes the last purchase price and says the figure is an estimate', async () => {
    const part = await createPart()
    expect(part.costHalalas).toBeNull()
    await recordPurchasePrice(part.sku, 2_750)

    await receive(part._id, 2)

    const after = await readPart(part._id)
    expect(after.costHalalas).toBe(2_750)
    expect(after.costIsEstimated).toBe(true)
  })

  it('stays unvalued when the part has never been bought', async () => {
    const part = await createPart()

    await receive(part._id, 2)

    const after = await readPart(part._id)
    expect(after.costHalalas).toBeNull()
    expect(after.costIsEstimated).not.toBe(true)
  })

  it('a stated cost supersedes the estimate', async () => {
    const part = await createPart()
    await recordPurchasePrice(part.sku, 2_750)
    await receive(part._id, 2)
    expect((await readPart(part._id)).costIsEstimated).toBe(true)

    await receive(part._id, 1, 3_100)

    const after = await readPart(part._id)
    /* The books now carry a cost the movement stated, so the figure is no
     * longer an estimate. */
    expect(after.costIsEstimated).toBe(false)
    expect(after.costHalalas).not.toBeNull()
  })
})
