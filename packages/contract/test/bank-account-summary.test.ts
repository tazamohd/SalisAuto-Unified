import { describe, expect, it } from 'vitest'
import * as contract from '../src/entities/bank-reconciliation'

const summary = {
  accounts: [{
    account: null,
    lineCount: 2,
    matchedCount: 1,
    unmatchedCount: 1,
    creditHalalas: 101,
    debitHalalas: 302,
    netMovementHalalas: -201,
    matchedNetMovementHalalas: 101,
    unmatchedNetMovementHalalas: -302,
    lastStatementDate: '2026-11-18',
  }],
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
})
