import { describe, expect, it } from 'vitest'
import {
  ACCOUNT_CLASSES,
  ACCOUNT_TYPES,
  DEFAULT_ACCOUNT_TYPE_FOR_CLASS,
  accountClassOf,
  accountCreate,
  accountGroupCreate,
  codeInGroupRange,
  narrowestCoveringGroup,
} from '../src/entities/account'

describe('account types (finance F1-01)', () => {
  it('lists Odoo’s 18 technical types, each with an English and an Arabic label', () => {
    expect(ACCOUNT_TYPES).toHaveLength(18)
    expect(new Set(ACCOUNT_TYPES.map((t) => t.value)).size).toBe(18)
    for (const type of ACCOUNT_TYPES) {
      expect(type.en).not.toBe('')
      expect(type.ar).toMatch(/[؀-ۿ]/)
    }
  })

  it('derives the five classes the ledger reads', () => {
    expect(accountClassOf('asset_receivable')).toBe('Assets')
    expect(accountClassOf('liability_credit_card')).toBe('Liabilities')
    expect(accountClassOf('equity_unaffected')).toBe('Equity')
    expect(accountClassOf('income_other')).toBe('Revenue')
    expect(accountClassOf('expense_direct_cost')).toBe('Expense')
    expect(accountClassOf('off_balance')).toBe('Assets')
    for (const cls of ACCOUNT_CLASSES) expect(accountClassOf(DEFAULT_ACCOUNT_TYPE_FOR_CLASS[cls])).toBe(cls)
  })

  it('refuses an unknown type and a malformed currency', () => {
    expect(accountCreate.safeParse({ code: '1000', name: 'Cash', accountType: 'asset' }).success).toBe(false)
    expect(accountCreate.safeParse({ code: '1000', name: 'Cash', accountType: 'asset_cash', currency: 'sar' }).success).toBe(false)
    expect(accountCreate.safeParse({ code: '1000', name: 'Cash', accountType: 'asset_cash', currency: 'SAR' }).success).toBe(true)
  })

  it('refuses a group range that ends before it starts, and places codes by prefix', () => {
    expect(accountGroupCreate.safeParse({ codePrefixStart: '13', codePrefixEnd: '11', name: 'x' }).success).toBe(false)
    expect(codeInGroupRange('1200', '11', '13')).toBe(true)
    expect(codeInGroupRange('1400', '11', '13')).toBe(false)
    expect(codeInGroupRange('2000', '1', '1')).toBe(false)
  })

  it('places a code in the narrowest covering group', () => {
    const groups = [
      { codePrefixStart: '1', codePrefixEnd: '1' },
      { codePrefixStart: '11', codePrefixEnd: '11' },
      { codePrefixStart: '11', codePrefixEnd: '12' },
    ]
    expect(narrowestCoveringGroup(groups, '1150')).toBe(groups[1])
    expect(narrowestCoveringGroup(groups, '1950')).toBe(groups[0])
    expect(narrowestCoveringGroup(groups, '2000')).toBeUndefined()
  })
})
