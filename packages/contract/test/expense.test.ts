import { describe, expect, it } from 'vitest'
import * as contract from '../src'

describe('expense summary', () => {
  it('accepts whole-scope counts and refuses fractional or unsafe counts', () => {
    const summary = {
      total: 31, pending: 25, approved: 3, paid: 2, rejected: 1,
      categoryCount: 2,
      categories: [{ category: 'Parts', count: 30 }, { category: '', count: 1 }],
    }
    expect(contract.expenseSummary.parse(summary)).toEqual(summary)
    for (const total of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      expect(contract.expenseSummary.safeParse({ ...summary, total }).success).toBe(false)
    }
    expect(contract.expenseSummary.safeParse({ ...summary, categories: [{ category: 'Parts', count: -1 }] }).success).toBe(false)
  })
})
