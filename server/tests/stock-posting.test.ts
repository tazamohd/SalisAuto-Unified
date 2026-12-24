/** Stock movements reach the chart of accounts.
 *
 *  The stock ledger and the general ledger used to describe two different
 *  organizations: a movement wrote a row to `inventory_movements` and stopped
 *  there, so the only thing that ever credited 1200 Inventory was a goods
 *  receipt against a purchase order, and a part consumed on a job left the
 *  balance sheet carrying stock that was gone.
 *
 *  Every figure here is read back out of PostgreSQL rather than from the
 *  response, because the claim is that the ledger moved, not that a handler
 *  returned a number.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth'
import { SEED, startHarness, type Harness } from './harness'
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

let seq = 0
async function createPart(overrides: Record<string, unknown> = {}): Promise<{ _id: string; sku: string }> {
  seq += 1
  /* `costHalalas: undefined` asks for a part with no cost on record — a
   * state only a part that predates the pricing rule can be in, since a new
   * part cannot be created without one. A part that says nothing about its
   * cost is an ordinary priced one. */
  const wantsNoCost = 'costHalalas' in overrides
  const { costHalalas: _wanted, ...rest } = overrides as { costHalalas?: number }
  const created = await api('owner').post('/api/v1/inventory', undefined, {
    name: `Stock posting part ${seq}`,
    sku: `SP-INV-${String(seq).padStart(4, '0')}`,
    priceHalalas: 4_500,
    costHalalas: 3_000,
    openingStock: 10,
    ...rest,
  })
  const part = expectStatus(created, 201) as { _id: string; sku: string }
  if (wantsNoCost) await clearCost(part._id)
  return part
}

/** Clears a part's cost, the way a part that predates the pricing rule
 *  carries none. */
async function clearCost(partId: string): Promise<void> {
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`update parts set cost_halalas = null where id = ${partId}`)
  })
}

async function move(partId: string, body: Record<string, unknown>) {
  return api('owner').post('/api/v1/inventory/:id/movement', { id: partId }, body, {
    headers: { 'idempotency-key': idemKey('sp') },
  })
}

interface LedgerRow {
  id: string
  type: string
  qty: number
  delta: number
  journalEntryId: string | null
  journalEntryCode: string | null
  valuedHalalas: number
  postedAccounts: string[]
}

async function ledger(partId: string): Promise<LedgerRow[]> {
  const reply = await api('owner').get('/api/v1/inventory/:id/movements', { id: partId })
  expect(reply.status, reply.text).toBe(200)
  return (reply.body as { rows: LedgerRow[] }).rows
}

/** Reads on the platform-scope plane, so the assertion sees what was actually
 *  written rather than what a principal is allowed to see. */
async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => {
    const result = await tx.execute(statement)
    return result as unknown as T[]
  })
}

async function accountBalance(code: string): Promise<number> {
  const [row] = await rows<{ balance_halalas: string }>(
    sql`select balance_halalas from chart_of_accounts
          where code = ${code} and org_id = ${SEED.orgId}`,
  )
  return Number(row?.balance_halalas ?? 0)
}

async function entryOf(movementId: string) {
  const [entry] = await rows<{
    id: string
    status: string
    code: string
    debit_halalas: string
    credit_halalas: string
  }>(
    sql`select id, status, code, debit_halalas, credit_halalas
          from journal_entries
         where source = 'inventory_movement' and source_id = ${movementId}`,
  )
  return entry
}

async function linesOf(entryId: string) {
  return rows<{ account_code: string; debit_halalas: string; credit_halalas: string }>(
    sql`select account_code, debit_halalas, credit_halalas
          from journal_lines
         where journal_entry_id = ${entryId}
         order by sort`,
  )
}

describe('a stock movement reaches the chart of accounts', () => {
  it('debits inventory and credits payables for a receipt, and moves the balances', async () => {
    const part = await createPart()
    const before = {
      inventory: await accountBalance('1200'),
      payables: await accountBalance('2000'),
    }

    expectStatus(await move(part._id, { type: 'in', qty: 5, ref: 'GRN-SP-1' }), 200)

    const [row] = await ledger(part._id)
    expect(row.type).toBe('in')
    expect(row.valuedHalalas).toBe(15_000) // 5 units at a cost of 3,000 halalas
    expect(row.postedAccounts).toEqual(['1200', '2000'])
    // Filed in the general journal (STOCK_POSTING_JOURNAL), numbered as its entries are.
    expect(row.journalEntryCode).toMatch(/^MISC\/\d{4}\/\d{5}$/)

    /* The entry itself is a posted, balanced double entry. */
    const entry = await entryOf(row.id)
    expect(entry, 'a receipt must write a journal entry').toBeTruthy()
    expect(entry!.status).toBe('posted')
    expect(Number(entry!.debit_halalas)).toBe(15_000)
    expect(Number(entry!.credit_halalas)).toBe(15_000)

    const lines = await linesOf(entry!.id)
    expect(lines).toEqual([
      { account_code: '1200', debit_halalas: '15000', credit_halalas: '0' },
      { account_code: '2000', debit_halalas: '0', credit_halalas: '15000' },
    ])

    /* And the chart of accounts moved with it. */
    expect(await accountBalance('1200')).toBe(before.inventory + 15_000)
    expect(await accountBalance('2000')).toBe(before.payables + 15_000)
  })

  it('debits cost of sales and credits inventory for a consumption', async () => {
    const part = await createPart()
    const before = {
      inventory: await accountBalance('1200'),
      costOfSales: await accountBalance('5000'),
    }

    expectStatus(await move(part._id, { type: 'out', qty: 2, ref: 'JC-SP-1' }), 200)

    const [row] = await ledger(part._id)
    expect(row.postedAccounts).toEqual(['5000', '1200'])
    expect(row.valuedHalalas).toBe(6_000)

    expect(await accountBalance('5000')).toBe(before.costOfSales + 6_000)
    expect(await accountBalance('1200')).toBe(before.inventory - 6_000)
  })

  it('values a receipt at the cost the movement states, when the part has none', async () => {
    const part = await createPart({ costHalalas: undefined })

    expectStatus(
      await move(part._id, { type: 'in', qty: 3, unitCostHalalas: 1_250, ref: 'GRN-SP-2' }),
      200,
    )

    const [row] = await ledger(part._id)
    expect(row.valuedHalalas).toBe(3_750)
    expect(row.postedAccounts).toEqual(['1200', '2000'])
  })

  it('carries a first receipt cost into the later issue that releases that stock', async () => {
    const part = await createPart({ costHalalas: undefined, openingStock: 0 })
    const before = await accountBalance('1200')

    expectStatus(
      await move(part._id, { type: 'in', qty: 3, unitCostHalalas: 1_250, ref: 'GRN-SP-3' }),
      200,
    )
    expectStatus(await move(part._id, { type: 'out', qty: 3, ref: 'JC-SP-3' }), 200)

    const movements = await ledger(part._id)
    expect(movements).toHaveLength(2)
    expect(movements.map((row) => row.valuedHalalas)).toEqual([3_750, 3_750])
    expect(movements.every((row) => row.journalEntryId !== null)).toBe(true)
    expect(await accountBalance('1200')).toBe(before)
  })

  it('refuses a stated cost on a movement that releases stock', async () => {
    const part = await createPart()
    const refused = await move(part._id, { type: 'out', qty: 1, unitCostHalalas: 1 })
    expect(refused.status, refused.text).toBe(400)
    expect((refused.body as { error: { field: string } }).error.field).toBe('unitCostHalalas')
    expect(await ledger(part._id)).toHaveLength(0)
  })

  it('does not post a movement it cannot value: an unknown cost is not a zero cost', async () => {
    const part = await createPart({ costHalalas: undefined })
    const before = await accountBalance('1200')

    expectStatus(await move(part._id, { type: 'in', qty: 4 }), 200)

    const [row] = await ledger(part._id)
    expect(row.type).toBe('in')
    expect(row.journalEntryId).toBeNull()
    expect(row.journalEntryCode).toBeNull()
    expect(row.valuedHalalas).toBe(0)
    expect(row.postedAccounts).toEqual([])
    expect(await entryOf(row.id)).toBeUndefined()
    /* The stock moved; the books did not pretend a zero-valued entry was
     * posted. */
    expect(await accountBalance('1200')).toBe(before)
  })

  it('posts nothing for a transfer: the stock did not leave the organization', async () => {
    const part = await createPart()
    const before = await accountBalance('1200')

    expectStatus(
      await move(part._id, {
        type: 'transfer',
        qty: 2,
        toBranchId: SEED.secondBranchId,
        reason: 'restock the second branch',
      }),
      200,
    )

    const rows = await ledger(part._id)
    expect(rows).toHaveLength(2)
    for (const row of rows) {
      expect(row.journalEntryId).toBeNull()
      expect(row.valuedHalalas).toBe(0)
      expect(row.postedAccounts).toEqual([])
    }
    expect(await accountBalance('1200')).toBe(before)
  })

  it('books a consumption against a job the same way a counter issue is booked', async () => {
    const part = await createPart()
    expectStatus(await move(part._id, { type: 'out', qty: 1 }), 200)

    const [row] = await ledger(part._id)
    const entry = await entryOf(row.id)
    expect(entry, 'a consumption must reach the books').toBeTruthy()
    expect(entry!.status).toBe('posted')
  })
})
