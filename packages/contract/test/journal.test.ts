import { describe, expect, it } from 'vitest'
import {
  ACCOUNT_ROLES,
  ACCOUNT_ROLE_VALUES,
  accountJournalCreate,
  accountRoleSettingKey,
  companyAccountingSettingsUpdate,
  journalSequenceCode,
} from '../src'

describe('journalSequenceCode', () => {
  it('prints Odoo’s JOURNAL/YEAR/NNNNN, five digits', () => {
    expect(journalSequenceCode('INV', 2026, 1)).toBe('INV/2026/00001')
    expect(journalSequenceCode('CSH2', 2027, 42)).toBe('CSH2/2027/00042')
    expect(journalSequenceCode('BILL', 2026, 99_999)).toBe('BILL/2026/99999')
  })

  it('widens past 99999 rather than wrapping', () => {
    expect(journalSequenceCode('INV', 2026, 100_000)).toBe('INV/2026/100000')
  })

  it('refuses a number that is not a positive integer', () => {
    expect(() => journalSequenceCode('INV', 2026, 0)).toThrow(RangeError)
    expect(() => journalSequenceCode('INV', 2026, 1.5)).toThrow(RangeError)
  })
})

describe('accountJournalCreate', () => {
  it('takes a branch only for a cash journal', () => {
    expect(accountJournalCreate.safeParse({ code: 'CSH3', name: 'Cash', type: 'cash', cashBranchId: '01B' }).success).toBe(true)
    expect(accountJournalCreate.safeParse({ code: 'INV2', name: 'Sales', type: 'sale', cashBranchId: '01B' }).success).toBe(false)
  })

  it('takes an upper-case code of at most eight letters and digits', () => {
    expect(accountJournalCreate.safeParse({ code: 'inv', name: 'Sales', type: 'sale' }).success).toBe(false)
    expect(accountJournalCreate.safeParse({ code: 'INV/1', name: 'Sales', type: 'sale' }).success).toBe(false)
    expect(accountJournalCreate.safeParse({ code: 'ABCDEFGHI', name: 'Sales', type: 'sale' }).success).toBe(false)
  })
})

describe('ACCOUNT_ROLES', () => {
  it('labels every role in English and Arabic', () => {
    expect(ACCOUNT_ROLES).toHaveLength(25)
    for (const role of ACCOUNT_ROLES) {
      expect(role.en.length, role.role).toBeGreaterThan(0)
      expect(role.ar, role.role).toMatch(/[؀-ۿ]/)
    }
  })

  it('accepts every role key, null to unmap, and nothing else', () => {
    const all = Object.fromEntries(ACCOUNT_ROLE_VALUES.map((r) => [accountRoleSettingKey(r), null]))
    expect(companyAccountingSettingsUpdate.safeParse(all).success).toBe(true)
    expect(companyAccountingSettingsUpdate.safeParse({ incomeLabourAccountId: '01ABC' }).success).toBe(true)
    expect(companyAccountingSettingsUpdate.safeParse({ revenueAccountId: '01ABC' }).success).toBe(false)
  })
})
