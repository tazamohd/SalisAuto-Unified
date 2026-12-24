import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startHarness, type Harness } from './harness'

/** A new part must carry a cost.
 *
 *  A part with no cost on record cannot be valued when it moves: its stock
 *  never reaches the chart of accounts, and the stock figure is short by
 *  whatever that stock is worth. The stock valuation reports how many parts
 *  nobody priced, so the books say plainly that the figure is a lower bound
 *  — but a part added *now* is not one of them. So the cost is recorded
 *  once, when the part is added.
 *
 *  The parts already in the catalogue are left alone. Filling in what they
 *  cost is a separate decision, and a rule that priced the whole catalogue
 *  by itself would be a number nobody chose.
 */

let h: Harness

beforeAll(async () => {
  h = await startHarness()
}, 180_000)

afterAll(async () => {
  await h?.close()
})

async function createPart(payload: Record<string, unknown>) {
  const token = await h.token('owner')
  return h.app.inject({
    method: 'POST',
    url: '/api/v1/inventory',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    payload,
  })
}

describe('POST /inventory — a new part must be priced', () => {
  it('refuses a part with no cost on record', async () => {
    const response = await createPart({
      name: 'Unpriced part',
      sku: 'COST-REQ-1',
      priceHalalas: 1000,
      openingStock: 1,
    })
    expect(response.statusCode, response.body).toBe(400)
  })

  it('accepts a part with a cost, and keeps it', async () => {
    const response = await createPart({
      name: 'Priced part',
      sku: 'COST-REQ-2',
      priceHalalas: 1000,
      costHalalas: 600,
      openingStock: 1,
    })
    expect(response.statusCode, response.body).toBe(201)

    const token = await h.token('parts')
    const read = await h.app.inject({
      method: 'GET',
      url: '/api/v1/inventory?q=COST-REQ-2',
      headers: { authorization: `Bearer ${token}` },
    })
    expect(read.statusCode, read.body).toBe(200)
    const rows = (read.json() as { rows: { sku: string; costHalalas: number | null }[] }).rows
    expect(rows[0]?.costHalalas).toBe(600)
  })

  it('accepts a cost of zero — a part priced at nothing is a fact, not a missing one', async () => {
    const response = await createPart({
      name: 'Free part',
      sku: 'COST-REQ-3',
      priceHalalas: 1000,
      costHalalas: 0,
      openingStock: 1,
    })
    expect(response.statusCode, response.body).toBe(201)
  })
})
