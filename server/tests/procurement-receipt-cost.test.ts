/** D-02: a goods receipt values the stock it books.
 *
 *  The receive handler raised on-hand and wrote the movement but never touched
 *  the part's cost, so every receipt left stock at no cost (or at a stale one)
 *  and the later issue was valued wrong. The cost now comes from the purchase
 *  order line's unit price, through the same moving-average rule an inbound
 *  inventory movement uses. The ledger entry is posted once, at receipt level.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { startHarness, type Harness } from './harness'
import { allowUnpricedParts } from './legacy-parts'
import { client, expectStatus, idemKey } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  harness = await startHarness()
  await allowUnpricedParts(harness)
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

interface Part {
  _id: string
  stock: number
  costHalalas: number | null
}

async function readPart(id: string): Promise<Part> {
  return expectStatus(await api('owner').get('/api/v1/inventory/:id', { id }), 200) as Part
}

/** Raises, approves and receives one line; returns the order code. */
async function receive(sku: string, qty: number, unitPriceHalalas: number): Promise<string> {
  const po = expectStatus(
    await api('procurement').post('/api/v1/procurement/purchase-orders', undefined, {
      supplierName: 'Ad-hoc Supplier',
      lines: [{ description: 'Cost test', partSku: sku, qty, unitPriceHalalas }],
    }),
    201,
  ) as { code: string }
  expectStatus(await api('owner').post('/api/v1/procurement/purchase-orders/:id/approve', { id: po.code }), 200)
  const [line] = expectStatus(
    await api('procurement').get('/api/v1/procurement/purchase-orders/:id/lines', { id: po.code }),
    200,
  ).rows as { _id: string }[]
  expectStatus(
    await api('procurement').post(
      '/api/v1/procurement/purchase-orders/:id/receive',
      { id: po.code },
      { lines: [{ lineId: line!._id, qty }] },
      { headers: { 'idempotency-key': idemKey(`cost-${sku}`) } },
    ),
    200,
  )
  return po.code
}

async function receiptEntries(code: string): Promise<{ account: string; debit: number; credit: number }[]> {
  const rows = await withAuthPlane(harness.handle.db, async (tx) =>
    (await tx.execute(sql`
      select l.account_code, l.debit_halalas as debit, l.credit_halalas as credit
        from journal_lines l join journal_entries e on e.id = l.journal_entry_id
       where e.source = 'goods_receipt' and e.ref = ${code} and e.deleted_at is null
       order by l.account_code`)) as unknown as { account_code: string; debit: string; credit: string }[],
  )
  return rows.map((r) => ({ account: r.account_code, debit: Number(r.debit), credit: Number(r.credit) }))
}


/** Clears a part's cost, the way a part that predates the pricing rule
 *  carries none. */
async function clearCost(partId: string): Promise<void> {
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`update parts set cost_halalas = null where id = ${partId}`)
  })
}

describe('goods receipt costing', () => {
  it('gives an uncosted, empty part the line unit price as its cost', async () => {
    const part = expectStatus(
      await api('owner').post('/api/v1/inventory', undefined, {
        name: 'Receipt cost first',
        sku: 'D02-COST-001',
        priceHalalas: 9_000,
        costHalalas: 6_000,
        openingStock: 0,
      }),
      201,
    ) as Part
    /* A part with no cost on record is one that predates the pricing rule:
     * a new part cannot be created without one, so the only way a part has
     * none is that it was there before. The suite needs that state, so it is
     * written directly. */
    await clearCost(part._id)
    expect((await readPart(part._id)).costHalalas).toBeNull()

    const code = await receive('D02-COST-001', 7, 1_840)

    const after = await readPart(part._id)
    expect(after.stock).toBe(7)
    expect(after.costHalalas).toBe(1_840)

    /* One entry for the receipt, worth 7 x 1,840 = 12,880 halalas: stock in,
     * payable out. Not two — the movement is not posted a second time. */
    const lines = await receiptEntries(code)
    expect(lines.reduce((sum, l) => sum + l.debit, 0)).toBe(12_880)
    expect(lines.reduce((sum, l) => sum + l.credit, 0)).toBe(12_880)
    expect(lines.filter((l) => l.account === '1200').map((l) => l.debit)).toEqual([12_880])
  })

  it('moves the cost of a part that already holds stock to the moving average', async () => {
    const part = expectStatus(
      await api('owner').post('/api/v1/inventory', undefined, {
        name: 'Receipt cost average',
        sku: 'D02-COST-002',
        priceHalalas: 9_000,
        costHalalas: 3_000,
        openingStock: 10,
      }),
      201,
    ) as Part

    await receive('D02-COST-002', 10, 5_001)

    /* (10 x 3,000 + 10 x 5,001) / 20 = 4,000.5, rounded once to 4,001. */
    const after = await readPart(part._id)
    expect(after.stock).toBe(20)
    expect(after.costHalalas).toBe(4_001)
  })

  it('leaves the cost alone when the line is priced at zero', async () => {
    const part = expectStatus(
      await api('owner').post('/api/v1/inventory', undefined, {
        name: 'Receipt cost free',
        sku: 'D02-COST-003',
        priceHalalas: 9_000,
        costHalalas: 3_000,
        openingStock: 4,
      }),
      201,
    ) as Part

    await receive('D02-COST-003', 4, 0)

    const after = await readPart(part._id)
    expect(after.stock).toBe(8)
    expect(after.costHalalas).toBe(3_000)
  })
})
