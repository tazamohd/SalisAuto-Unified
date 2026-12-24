import { describe, expect, it } from 'vitest'
import * as contract from '../src/entities/bank-reconciliation'

/* An account with no opening balance: the balance side is null, all of it,
 * and a line's day is only there because a line exists. */
const unopened = {
  account: null,
  lineCount: 2,
  matchedCount: 1,
  unmatchedCount: 1,
  creditHalalas: 101,
  debitHalalas: 302,
  netMovementHalalas: -201,
  matchedNetMovementHalalas: 101,
  unmatchedNetMovementHalalas: -302,
  firstStatementDate: '2026-11-17',
  lastStatementDate: '2026-11-18',
  openingBalanceHalalas: null,
  openingAsOf: null,
  movementSinceOpeningHalalas: null,
  balanceHalalas: null,
}

/* The same account once an opening balance is recorded for it (FI6): the
 * balance is the opening balance plus the movement since the as-of day, and a
 * negative one is an overdrawn account. */
const opened = {
  ...unopened,
  account: ' Main ',
  openingBalanceHalalas: 1_000,
  openingAsOf: '2026-11-18',
  movementSinceOpeningHalalas: -3_000,
  balanceHalalas: -2_000,
}

const summary = {
  accounts: [unopened],
  totals: {
    accountCount: 1,
    lineCount: 2,
    matchedCount: 1,
    unmatchedCount: 1,
    creditHalalas: 101,
    debitHalalas: 302,
    netMovementHalalas: -201,
    matchedNetMovementHalalas: 101,
    unmatchedNetMovementHalalas: -302,
  },
}

describe('bankAccountSummary', () => {
  it('defines explicit integer halalas, signed movement, nullable imported labels and server totals', () => {
    expect(contract).toHaveProperty('bankAccountSummary')
    expect(contract.bankAccountSummary.parse(summary)).toEqual(summary)
    expect(contract.bankAccountSummary.safeParse({ ...summary, totals: { ...summary.totals, creditHalalas: 1.01 } }).success).toBe(false)
    expect(contract.bankAccountSummary.safeParse({ ...summary, totals: { ...summary.totals, netMovementHalalas: Number.MAX_SAFE_INTEGER + 1 } }).success).toBe(false)
    expect(contract.bankAccountSummary.safeParse({ ...summary, totals: { ...summary.totals, unmatchedCount: -1 } }).success).toBe(false)
    expect(contract.bankAccountSummary.safeParse({ ...summary, availableBalanceHalalas: 0 }).success).toBe(false)
  })

  it('reports an account’s balance only whole: the opening balance, its day, the movement since and the balance, or none of them', () => {
    const withAccount = (account: object) => ({ ...summary, accounts: [account] })

    /* An account that opens overdrawn, driven further overdrawn. */
    expect(contract.bankAccountSummary.parse(withAccount(opened))).toEqual(withAccount(opened))
    /* A new account: a balance and no line yet. */
    expect(
      contract.bankAccountSummary.safeParse(withAccount({ ...unopened, account: 'New', lineCount: 0, firstStatementDate: null, lastStatementDate: null, openingBalanceHalalas: 500, openingAsOf: '2026-11-20', movementSinceOpeningHalalas: 0, balanceHalalas: 500 })).success,
    ).toBe(true)

    /* Half a balance is no balance: each of the four without the others. */
    for (const field of ['openingBalanceHalalas', 'openingAsOf', 'movementSinceOpeningHalalas', 'balanceHalalas'] as const) {
      expect(contract.bankAccountSummary.safeParse(withAccount({ ...opened, [field]: null })).success, `${field} null`).toBe(false)
      const { [field]: _dropped, ...without } = opened
      expect(contract.bankAccountSummary.safeParse(withAccount(without)).success, `${field} missing`).toBe(false)
    }
    /* And the balance is the sum of its parts, to the halala: one halala off
     * is refused at the boundary rather than shown. */
    expect(contract.bankAccountSummary.safeParse(withAccount({ ...opened, balanceHalalas: -1_999 })).success).toBe(false)
    expect(contract.bankAccountSummary.safeParse(withAccount({ ...opened, movementSinceOpeningHalalas: -3_001 })).success).toBe(false)
    /* Money is whole halalas and the day is a real day. */
    expect(contract.bankAccountSummary.safeParse(withAccount({ ...opened, openingBalanceHalalas: 1000.5 })).success).toBe(false)
    expect(contract.bankAccountSummary.safeParse(withAccount({ ...opened, balanceHalalas: '2000' })).success).toBe(false)
    expect(contract.bankAccountSummary.safeParse(withAccount({ ...opened, openingAsOf: '2026-02-30' })).success).toBe(false)
    /* A day the contract would print but that is not a day. */
    expect(contract.bankAccountSummary.safeParse(withAccount({ ...unopened, lastStatementDate: '2026-13-01' })).success).toBe(false)
    /* The server computes the balance; nothing may send one in a summary. */
    expect(contract.bankAccountSummary.safeParse(withAccount({ ...unopened, availableBalanceHalalas: 0 })).success).toBe(false)
  })
})

describe('a balance withheld from a reader who does not see every branch', () => {
  const withheld = { ...opened, movementSinceOpeningHalalas: null, balanceHalalas: null, balanceWithheld: 'branch_scope' }
  const accepts = (account: object) => contract.bankAccountSummaryRow.safeParse(account).success

  it('carries the opening balance and its day, and says why the rest is missing', () => {
    expect(contract.bankAccountSummaryRow.parse(withheld)).toEqual(withheld)
  })

  it('is refused without its reason, with an unknown one, or beside any figure derived from hidden lines', () => {
    const { balanceWithheld: _reason, ...unexplained } = withheld
    expect(accepts(unexplained)).toBe(false)
    expect(accepts({ ...withheld, balanceWithheld: 'hidden_lines' })).toBe(false)
    expect(accepts({ ...withheld, balanceWithheld: null })).toBe(false)
    expect(accepts({ ...withheld, movementSinceOpeningHalalas: 5 })).toBe(false)
    expect(accepts({ ...withheld, balanceHalalas: 1_000 })).toBe(false)
    expect(accepts({ ...opened, balanceWithheld: 'branch_scope' })).toBe(false)
    expect(accepts({ ...withheld, hiddenLineCount: 3 })).toBe(false)
  })

  it('is not the same as no opening balance: there is nothing to withhold there', () => {
    expect(accepts(unopened)).toBe(true)
    expect(accepts({ ...unopened, balanceWithheld: 'branch_scope' })).toBe(false)
    expect(accepts({ ...withheld, openingAsOf: null })).toBe(false)
  })
})

describe('bankAccountOpeningBalance', () => {
  const input = { account: ' Main ', openingBalanceHalalas: -500_000, asOf: '2026-11-01' }

  it('accepts the label as the lines carry it, a signed whole number of halalas, and a real day', () => {
    expect(contract.bankAccountOpeningBalance.parse(input)).toEqual({ account: 'Main', openingBalanceHalalas: -500_000, asOf: '2026-11-01' })
    expect(contract.bankAccountOpeningBalance.parse({ ...input, openingBalanceHalalas: 0 })).toMatchObject({ openingBalanceHalalas: 0 })
  })

  it('refuses anything else, each a field the route can name', () => {
    const refused: [string, object][] = [
      ['no account', { openingBalanceHalalas: 1, asOf: '2026-11-01' }],
      ['a blank account', { ...input, account: '   ' }],
      ['a label over 120 characters', { ...input, account: 'x'.repeat(121) }],
      ['a fractional halala', { ...input, openingBalanceHalalas: 4500.5 }],
      ['a balance sent as text', { ...input, openingBalanceHalalas: '45000' }],
      ['a balance past an exact integer', { ...input, openingBalanceHalalas: Number.MAX_SAFE_INTEGER + 1 }],
      ['no day', { account: 'Main', openingBalanceHalalas: 1 }],
      ['a day that does not exist', { ...input, asOf: '2026-02-30' }],
      ['a date-time', { ...input, asOf: '2026-11-01T00:00:00Z' }],
      ['a balance the caller computed', { ...input, balanceHalalas: 1 }],
      ['the label under its import name', { ...input, bankAccount: 'Main' }],
    ]
    for (const [what, body] of refused) {
      const parsed = contract.bankAccountOpeningBalance.safeParse(body)
      expect(parsed.success, what).toBe(false)
    }
  })
})
