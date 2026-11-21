/** `stockMovementPosting` — what a stock movement does to the chart of
 *  accounts.
 *
 *  Pure rule tests: no database. The proof that the rule reaches a real
 *  ledger is `server/tests/stock-posting.test.ts`; this pins the decision the
 *  rule makes, which is the part both sides of the wire have to agree on.
 */
import { describe, expect, it } from 'vitest'
import { movementCreate } from '../src/entities/part'
import { STOCK_ACCOUNT, stockMovementPosting } from '../src/rules/inventory'

/** The two sides of the entry a movement posts, as `[account, debit, credit]`. */
function sides(posting: ReturnType<typeof stockMovementPosting>): [string, number, number][] {
  if (!posting) throw new Error('expected a posting')
  return posting.lines.map((line) => [line.accountCode, line.debitHalalas, line.creditHalalas])
}

describe('stockMovementPosting', () => {
  it('debits inventory and credits payables for a receipt', () => {
    const posting = stockMovementPosting({ type: 'in', qty: 5, unitCostHalalas: 3_000 })
    expect(posting?.valueHalalas).toBe(15_000)
    expect(sides(posting)).toEqual([
      [STOCK_ACCOUNT.inventory, 15_000, 0],
      [STOCK_ACCOUNT.accountsPayable, 0, 15_000],
    ])
  })

  it('debits cost of sales and credits inventory for a consumption', () => {
    const posting = stockMovementPosting({ type: 'out', qty: 2, unitCostHalalas: 3_000 })
    expect(sides(posting)).toEqual([
      [STOCK_ACCOUNT.costOfSales, 6_000, 0],
      [STOCK_ACCOUNT.inventory, 0, 6_000],
    ])
  })

  it('puts returned stock back and reverses the cost of sales with it', () => {
    const posting = stockMovementPosting({ type: 'return', qty: 1, unitCostHalalas: 4_500 })
    expect(sides(posting)).toEqual([
      [STOCK_ACCOUNT.inventory, 4_500, 0],
      [STOCK_ACCOUNT.costOfSales, 0, 4_500],
    ])
  })

  it('writes damage off as an expense', () => {
    const posting = stockMovementPosting({ type: 'damage', qty: 3, unitCostHalalas: 1_000 })
    expect(sides(posting)).toEqual([
      [STOCK_ACCOUNT.operatingExpenses, 3_000, 0],
      [STOCK_ACCOUNT.inventory, 0, 3_000],
    ])
  })

  it('puts a count difference on the variance side, in both directions', () => {
    expect(sides(stockMovementPosting({ type: 'adjust', qty: 2, unitCostHalalas: 500 }))).toEqual([
      [STOCK_ACCOUNT.inventory, 1_000, 0],
      [STOCK_ACCOUNT.operatingExpenses, 0, 1_000],
    ])
    expect(sides(stockMovementPosting({ type: 'adjust_down', qty: 2, unitCostHalalas: 500 }))).toEqual([
      [STOCK_ACCOUNT.operatingExpenses, 1_000, 0],
      [STOCK_ACCOUNT.inventory, 0, 1_000],
    ])
  })

  it('posts nothing for a transfer: the stock did not leave the organization', () => {
    expect(stockMovementPosting({ type: 'transfer', qty: 5, unitCostHalalas: 3_000 })).toBeNull()
  })

  it('posts nothing when the cost is not known — an unknown cost is not a zero cost', () => {
    expect(stockMovementPosting({ type: 'in', qty: 5, unitCostHalalas: null })).toBeNull()
    expect(stockMovementPosting({ type: 'in', qty: 5, unitCostHalalas: 0 })).toBeNull()
  })

  it('balances every entry it writes', () => {
    for (const type of ['in', 'out', 'return', 'damage', 'adjust', 'adjust_down'] as const) {
      const posting = stockMovementPosting({ type, qty: 3, unitCostHalalas: 1_250 })
      const debits = posting!.lines.reduce((sum, line) => sum + line.debitHalalas, 0)
      const credits = posting!.lines.reduce((sum, line) => sum + line.creditHalalas, 0)
      expect(debits, type).toBe(credits)
      expect(debits, type).toBe(3_750)
    }
  })
})

describe('movementCreate and the unit cost it may state', () => {
  it('accepts a stated cost on a receipt, a return and an upward count', () => {
    expect(movementCreate.safeParse({ type: 'in', qty: 2, unitCostHalalas: 1_250 }).success).toBe(true)
    expect(movementCreate.safeParse({ type: 'return', qty: 2, unitCostHalalas: 1_250 }).success).toBe(true)
    expect(movementCreate.safeParse({ type: 'adjust', qty: 2, unitCostHalalas: 1_250 }).success).toBe(true)
  })

  it('refuses a stated cost on a movement that releases stock', () => {
    for (const type of ['out', 'damage', 'adjust_down'] as const) {
      const parsed = movementCreate.safeParse({ type, qty: 2, unitCostHalalas: 1_250 })
      expect(parsed.success, type).toBe(false)
      if (!parsed.success) {
        expect(parsed.error.issues[0]?.path).toEqual(['unitCostHalalas'])
      }
    }
  })

  it('refuses a stated cost on a transfer, which posts nothing anyway', () => {
    const parsed = movementCreate.safeParse({
      type: 'transfer',
      qty: 2,
      toBranchId: '01JB7KQ2M4N8P0R2T4V6X8Z0AB',
      unitCostHalalas: 1_250,
    })
    expect(parsed.success).toBe(false)
    if (!parsed.success) expect(parsed.error.issues[0]?.path).toEqual(['unitCostHalalas'])
  })

  it('refuses a negative or fractional cost', () => {
    expect(movementCreate.safeParse({ type: 'in', qty: 2, unitCostHalalas: -1 }).success).toBe(false)
    expect(movementCreate.safeParse({ type: 'in', qty: 2, unitCostHalalas: 12.5 }).success).toBe(false)
  })
})
