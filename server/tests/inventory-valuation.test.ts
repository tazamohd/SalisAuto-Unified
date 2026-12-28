/** The authoritative stock valuation and the low-stock list (§A10).
 *
 *  The gap these close: the Inventory board and the Inventory Management
 *  dashboard read the parts collection and summed the rows they held, so a
 *  shop with more than 25 parts saw a page's worth of stock as the whole —
 *  and the money was summed in the browser, in floating point.
 *
 *  What is pinned here, against real Postgres and through the HTTP boundary:
 *
 *  - the aggregate covers **every** part in scope, not the first page (more
 *    than 25 records, so a page-1 read provably cannot produce the number);
 *  - the money is exact integer halalas, including the awkward ones;
 *  - the low / out counts use the same rule the screens' own chips draw, so
 *    the tile and the list are the same measurement;
 *  - reservations are counted: reserved units are on hand but not free;
 *  - the field rules decide what the wire carries, not the browser;
 *  - a concurrent movement cannot be lost by the aggregate;
 *  - another tenant's stock is another tenant's.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { startHarness, SEED, type Harness } from './harness'
import { allowUnpricedParts } from './legacy-parts'

let harness: Harness

interface Valuation {
  asOf: string
  trackedSkus: number
  unitsOnHand: number
  unitsReserved: number
  unitsAvailable: number
  lowCount: number
  outCount: number
  inStockCount: number
  costValueHalalas: number | null
  retailValueHalalas: number | null
  basis: 'cost' | 'retail' | 'units'
  partsWithoutCost: number
}

interface LowStockPage {
  rows: {
    _id: string
    sku: string
    name: string
    onHand: number
    reserved: number
    available: number
    reorderLevel: number
    shortfall: number
    priceHalalas: number | null
    costHalalas: number | null
  }[]
  page: { page: number; pageSize: number; total: number; totalPages: number }
}

let keySeq = 0
const freshKey = () => `val-move-${Date.now()}-${(keySeq += 1)}`

async function token(role: Parameters<Harness['token']>[0], overrides?: Parameters<Harness['token']>[1]) {
  return harness.token(role, overrides)
}

async function valuation(role: Parameters<Harness['token']>[0] = 'owner'): Promise<Valuation> {
  const response = await harness.app.inject({
    method: 'GET',
    url: '/api/v1/inventory/reports/valuation',
    headers: { authorization: `Bearer ${await token(role)}` },
  })
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as Valuation
}

async function lowStock(
  query: string,
  role: Parameters<Harness['token']>[0] = 'owner',
): Promise<LowStockPage> {
  const response = await harness.app.inject({
    method: 'GET',
    url: `/api/v1/inventory/reports/low-stock?${query}`,
    headers: { authorization: `Bearer ${await token(role)}` },
  })
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as LowStockPage
}

async function createPart(input: {
  sku: string
  openingStock?: number
  priceHalalas?: number
  costHalalas?: number
  reorderLevel?: number
}): Promise<{ _id: string; stock: number }> {
  const response = await harness.app.inject({
    method: 'POST',
    url: '/api/v1/inventory',
    headers: {
      authorization: `Bearer ${await token('owner')}`,
      'content-type': 'application/json',
    },
    payload: {
      name: `Valuation ${input.sku}`,
      sku: input.sku,
      priceHalalas: input.priceHalalas ?? 1000,
      /* A part cannot be added without a cost, so every part this suite
       * creates carries one. The parts that have none are the ones already
       * in the catalogue — those predate the rule. */
      costHalalas: input.costHalalas ?? 250,
      openingStock: input.openingStock ?? 0,
      reorderLevel: input.reorderLevel ?? 0,
    },
  })
  expect(response.statusCode, response.body).toBe(201)
  return response.json() as { _id: string; stock: number }
}

async function move(
  partId: string,
  body: Record<string, unknown>,
  role: Parameters<Harness['token']>[0] = 'owner',
) {
  return harness.app.inject({
    method: 'POST',
    url: `/api/v1/inventory/${partId}/movement`,
    headers: {
      authorization: `Bearer ${await token(role)}`,
      'content-type': 'application/json',
      'idempotency-key': freshKey(),
    },
    payload: body,
  })
}

async function reserve(partId: string, qty: number) {
  return harness.app.inject({
    method: 'POST',
    url: `/api/v1/inventory/${partId}/reservation`,
    headers: {
      authorization: `Bearer ${await token('owner')}`,
      'content-type': 'application/json',
    },
    payload: { qty },
  })
}

beforeAll(async () => {
  harness = await startHarness()
  await allowUnpricedParts(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('the valuation covers the whole stock, not the first page', () => {
  it('counts every part, so more than 25 records cannot hide behind the page size', async () => {
    const before = await valuation('owner')
    /* Thirty parts — more than the collection's default page of 25. */
    for (let index = 0; index < 30; index += 1) {
      await createPart({
        sku: `VAL-MANY-${String(index).padStart(3, '0')}`,
        openingStock: 4,
        priceHalalas: 500,
        costHalalas: 250,
        reorderLevel: 1,
      })
    }
    const after = await valuation('owner')

    expect(after.trackedSkus - before.trackedSkus).toBe(30)
    expect(after.unitsOnHand - before.unitsOnHand).toBe(120)
    /* The same thirty parts, read the way a screen read them before: one
     * page. The collection answers with 25 rows and the caller saw a page. */
    const page = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/inventory',
      headers: { authorization: `Bearer ${await token('owner')}` },
    })
    expect(page.statusCode, page.body).toBe(200)
    expect((page.json() as { rows: unknown[] }).rows.length).toBeLessThanOrEqual(25)
  })

  it('sums the money in exact integer halalas', async () => {
    const before = await valuation('owner')
    /* Awkward prices: neither divides by 100 and neither is a round number,
     * so a float sum would drift. */
    await createPart({
      sku: 'VAL-MONEY-1',
      openingStock: 7,
      priceHalalas: 3333,
      costHalalas: 1777,
      reorderLevel: 1,
    })
    await createPart({
      sku: 'VAL-MONEY-2',
      openingStock: 3,
      priceHalalas: 101,
      costHalalas: 99,
      reorderLevel: 1,
    })
    const after = await valuation('owner')

    /* 7 × 1777 = 12 439 ; 3 × 99 = 297 ; 12 439 + 297 = 12 736 */
    expect(after.costValueHalalas).not.toBeNull()
    expect((after.costValueHalalas as number) - (before.costValueHalalas as number)).toBe(12736)
    /* 7 × 3333 = 23 331 ; 3 × 101 = 303 ; 23 331 + 303 = 23 634 */
    expect(after.retailValueHalalas).not.toBeNull()
    expect((after.retailValueHalalas as number) - (before.retailValueHalalas as number)).toBe(23634)
  })

  it('values the stock at cost even where a part carries no cost, and says how many', async () => {
    const before = await valuation('owner')
    /* A part nobody priced: what it cost is what the books say, which is
     * nothing. The stock is still stock. */
    const unpriced = await createPart({
      sku: 'VAL-NO-COST-1',
      openingStock: 5,
      priceHalalas: 500,
      reorderLevel: 1,
    })
    /* A part can no longer be added without a cost, so the unpriced one is a
     * legacy row: created, then its cost cleared in the database. */
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`update parts set cost_halalas = null where id = ${unpriced._id}`),
    )
    const after = await valuation('owner')

    /* The basis does not move off the cost because one part has no cost: the
     * sell price is a different answer to a different question. */
    expect(after.basis).toBe('cost')
    /* Five units at no cost add nothing to the value — they count as zero. */
    expect((after.costValueHalalas as number) - (before.costValueHalalas as number)).toBe(0)
    /* And the reply says how many parts are like that, so the screen can
     * warn that the figure is a lower bound. */
    expect(after.partsWithoutCost - before.partsWithoutCost).toBe(1)
    expect(after.unitsOnHand - before.unitsOnHand).toBe(5)
  })

  it('counts reserved units as on hand but not as available', async () => {
    const before = await valuation('owner')
    const part = await createPart({
      sku: 'VAL-RESERVE-1',
      openingStock: 20,
      priceHalalas: 100,
      costHalalas: 50,
      reorderLevel: 1,
    })
    const reserved = await reserve(part._id, 8)
    expect([200, 201]).toContain(reserved.statusCode)
    expect(reserved.statusCode, reserved.body).toBeLessThan(300)

    const after = await valuation('owner')
    expect(after.unitsOnHand - before.unitsOnHand).toBe(20)
    expect(after.unitsReserved - before.unitsReserved).toBe(8)
    expect(after.unitsAvailable - before.unitsAvailable).toBe(12)
  })
})

describe('the low-stock counts use the rule the screens draw', () => {
  it('counts a part at or below its reorder level, and one with nothing on hand', async () => {
    const before = await valuation('owner')
    /* At its reorder point (5 ≤ 5): low. */
    await createPart({ sku: 'VAL-LOW-1', openingStock: 5, reorderLevel: 5, priceHalalas: 100, costHalalas: 50 })
    /* Above it (6 > 5): in stock. */
    await createPart({ sku: 'VAL-OK-1', openingStock: 6, reorderLevel: 5, priceHalalas: 100, costHalalas: 50 })
    /* Nothing on hand (0 ≤ 5): low and out. */
    await createPart({ sku: 'VAL-OUT-1', openingStock: 0, reorderLevel: 5, priceHalalas: 100, costHalalas: 50 })

    const after = await valuation('owner')
    expect(after.lowCount - before.lowCount).toBe(2)
    expect(after.outCount - before.outCount).toBe(1)
    expect(after.inStockCount - before.inStockCount).toBe(1)
  })

  it('lists the same parts the count names, worst shortfall first', async () => {
    const page = await lowStock('pageSize=200')
    const rows = page.rows
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      expect(row.onHand).toBeLessThanOrEqual(row.reorderLevel)
      expect(row.shortfall).toBe(Math.max(0, row.reorderLevel - row.onHand))
    }
    for (let index = 1; index < rows.length; index += 1) {
      expect(rows[index - 1]!.shortfall).toBeGreaterThanOrEqual(rows[index]!.shortfall)
    }
  })
})

describe('the low-stock list paginates', () => {
  it('serves more than 25 records over several pages without losing or repeating a row', async () => {
    /* Thirty more parts at their reorder point — the list must now hold more
     * rows than one page can. */
    for (let index = 0; index < 30; index += 1) {
      await createPart({
        sku: `VAL-PAGE-${String(index).padStart(3, '0')}`,
        openingStock: 2,
        reorderLevel: 4,
        priceHalalas: 100,
        costHalalas: 50,
      })
    }
    const first = await lowStock('pageSize=10&page=1')
    expect(first.page.pageSize).toBe(10)
    expect(first.page.total).toBeGreaterThan(25)
    expect(first.page.totalPages).toBe(Math.ceil(first.page.total / 10))
    expect(first.rows).toHaveLength(10)

    const seen = new Set<string>()
    for (let page = 1; page <= first.page.totalPages; page += 1) {
      const next = await lowStock(`pageSize=10&page=${page}`)
      for (const row of next.rows) {
        expect(seen.has(row._id)).toBe(false)
        seen.add(row._id)
      }
    }
    expect(seen.size).toBe(first.page.total)
  })

  it('refuses a page size the contract does not allow', async () => {
    const response = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/inventory/reports/low-stock?pageSize=500',
      headers: { authorization: `Bearer ${await token('owner')}` },
    })
    expect(response.statusCode).toBe(400)
  })
})

describe('the field rules decide what the wire carries', () => {
  it('hides the money from a role that may not see it, and says so in the basis', async () => {
    /* An advisor may see inventory but may see neither cost nor the sell
     * price (FIELD_RULES). */
    const advisor = await valuation('advisor')
    expect(advisor.costValueHalalas).toBeNull()
    expect(advisor.retailValueHalalas).toBeNull()
    expect(advisor.basis).toBe('units')
    /* The counts are not money and stay readable. */
    expect(advisor.trackedSkus).toBeGreaterThan(0)
  })

  it('gives a role that may see cost the cost figure', async () => {
    const parts = await valuation('parts')
    expect(parts.costValueHalalas).not.toBeNull()
    expect(parts.costValueHalalas).toBeGreaterThan(0)
    /* The stock is valued at cost, and the count of the parts nobody priced
     * is reported beside the figure: when that count is above zero the
     * figure is a lower bound, not a different basis. */
    expect(parts.basis).toBe('cost')
    expect(parts.basis).not.toBe('units')
  })

  it('refuses a role with no inventory grant at all', async () => {
    const response = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/inventory/reports/valuation',
      headers: { authorization: `Bearer ${await token('hr')}` },
    })
    expect(response.statusCode).toBe(403)
  })

  it('refuses the low-stock list to a role with no inventory grant', async () => {
    const response = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/inventory/reports/low-stock',
      headers: { authorization: `Bearer ${await token('callcenter')}` },
    })
    expect(response.statusCode).toBe(403)
  })
})

describe('a concurrent movement is not lost', () => {
  it('adds every concurrent receipt exactly once', async () => {
    const part = await createPart({
      sku: 'VAL-CONC-1',
      openingStock: 0,
      priceHalalas: 100,
      costHalalas: 60,
      reorderLevel: 0,
    })
    const before = await valuation('owner')
    const responses = await Promise.all(
      Array.from({ length: 5 }, () => move(part._id, { type: 'in', qty: 10 })),
    )
    for (const response of responses) expect(response.statusCode, response.body).toBe(200)

    const after = await valuation('owner')
    /* Fifty units arrived — not forty, not sixty. */
    expect(after.unitsOnHand - before.unitsOnHand).toBe(50)
  })

  it('lets only one of two concurrent issues take the last units', async () => {
    const part = await createPart({
      sku: 'VAL-RACE-1',
      openingStock: 10,
      priceHalalas: 100,
      costHalalas: 60,
      reorderLevel: 0,
    })
    const before = await valuation('owner')
    const responses = await Promise.all([
      move(part._id, { type: 'out', qty: 10 }),
      move(part._id, { type: 'out', qty: 10 }),
    ])
    const statuses = responses.map((response) => response.statusCode).sort()
    expect(statuses).toEqual([200, 422])

    const after = await valuation('owner')
    expect(after.unitsOnHand - before.unitsOnHand).toBe(-10)
  })
})

describe('another tenant has its own stock', () => {
  it('does not count the other organization\'s parts', async () => {
    const mine = await valuation('owner')
    const otherToken = await token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      sub: '01JBBBBBBBBBBBBBBBBBBOWNER',
    })
    const response = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/inventory/reports/valuation',
      headers: { authorization: `Bearer ${otherToken}` },
    })
    expect(response.statusCode, response.body).toBe(200)
    const other = response.json() as Valuation
    expect(other.trackedSkus).not.toBe(mine.trackedSkus)
    expect(other.unitsOnHand).not.toBe(mine.unitsOnHand)
  })

  it('does not list the other organization\'s low-stock parts', async () => {
    const mine = await lowStock('pageSize=200')
    const otherToken = await token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      sub: '01JBBBBBBBBBBBBBBBBBBOWNER',
    })
    const response = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/inventory/reports/low-stock?pageSize=200',
      headers: { authorization: `Bearer ${otherToken}` },
    })
    expect(response.statusCode, response.body).toBe(200)
    const other = response.json() as LowStockPage
    const mineIds = new Set(mine.rows.map((row) => row._id))
    for (const row of other.rows) expect(mineIds.has(row._id)).toBe(false)
  })
})
