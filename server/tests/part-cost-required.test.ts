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

async function patchPart(id: string, payload: Record<string, unknown>) {
  const token = await h.token('owner')
  return h.app.inject({
    method: 'PATCH',
    url: `/api/v1/inventory/${id}`,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    payload,
  })
}

async function readCost(sku: string): Promise<number | null | undefined> {
  const token = await h.token('parts')
  const read = await h.app.inject({
    method: 'GET',
    url: `/api/v1/inventory?q=${encodeURIComponent(sku)}`,
    headers: { authorization: `Bearer ${token}` },
  })
  expect(read.statusCode, read.body).toBe(200)
  const rows = (read.json() as { rows: { sku: string; costHalalas: number | null }[] }).rows
  return rows.find((row) => row.sku === sku)?.costHalalas
}

async function pricedPart(sku: string, costHalalas = 600): Promise<void> {
  const created = await createPart({
    name: `Part ${sku}`,
    sku,
    priceHalalas: 1000,
    costHalalas,
    openingStock: 1,
  })
  expect(created.statusCode, created.body).toBe(201)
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

  it('refuses a part whose cost is explicitly null', async () => {
    const response = await createPart({
      name: 'Null cost part',
      sku: 'COST-REQ-4',
      priceHalalas: 1000,
      costHalalas: null,
      openingStock: 1,
    })
    expect(response.statusCode, response.body).toBe(400)
  })
})

describe('PATCH /inventory/:id — an edit cannot leave a part without a cost', () => {
  it('refuses to clear a part\'s cost', async () => {
    await pricedPart('COST-EDIT-1', 600)

    const response = await patchPart('COST-EDIT-1', { costHalalas: null })
    expect(response.statusCode, response.body).toBe(400)
    expect(response.body).toContain('costHalalas')
    expect(await readCost('COST-EDIT-1')).toBe(600)
  })

  it('refuses a negative cost', async () => {
    await pricedPart('COST-EDIT-2', 600)

    const response = await patchPart('COST-EDIT-2', { costHalalas: -1 })
    expect(response.statusCode, response.body).toBe(400)
    expect(await readCost('COST-EDIT-2')).toBe(600)
  })

  it('keeps the cost when an edit does not name it', async () => {
    await pricedPart('COST-EDIT-3', 600)

    const response = await patchPart('COST-EDIT-3', { name: 'Renamed part' })
    expect(response.statusCode, response.body).toBe(200)
    expect(await readCost('COST-EDIT-3')).toBe(600)
  })

  it('stores a cost a person types, including zero', async () => {
    await pricedPart('COST-EDIT-4', 600)

    const changed = await patchPart('COST-EDIT-4', { costHalalas: 750 })
    expect(changed.statusCode, changed.body).toBe(200)
    expect(await readCost('COST-EDIT-4')).toBe(750)

    const free = await patchPart('COST-EDIT-4', { costHalalas: 0 })
    expect(free.statusCode, free.body).toBe(200)
    expect(await readCost('COST-EDIT-4')).toBe(0)
  })
})
