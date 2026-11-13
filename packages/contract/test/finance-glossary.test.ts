import { describe, expect, it } from 'vitest'
import { FINANCE_GLOSSARY, JOURNAL_TYPES, JOURNAL_TYPE_LABELS, MOVE_TYPES, TAX_TYPE_USES, enumLabel, financeTerm } from '../src'

describe('finance glossary (F1-09, H2)', () => {
  it('gives every term an English and an Arabic reading, the Arabic in Arabic script', () => {
    for (const [key, entry] of Object.entries(FINANCE_GLOSSARY)) {
      expect(entry.en.trim(), key).not.toBe('')
      expect(entry.ar, key).toMatch(/^[؀-ۿ\s()·،]+$/)
    }
  })

  it('reads a term in either language', () => {
    expect(financeTerm('journalItem', 'en')).toBe('Journal item')
    expect(financeTerm('journalItem', 'ar')).toBe('بند اليومية')
    expect(financeTerm('outstandingReceipts', 'ar')).toBe('المقبوضات المعلقة')
  })

  it('agrees with the contract label tables where both name the same thing', () => {
    expect(financeTerm('journalEntry', 'ar')).toBe(enumLabel(MOVE_TYPES, 'entry', 'ar'))
    expect(financeTerm('tax', 'ar')).toBe('الضريبة')
  })

  it('reads an enum value from its table, and the raw value for one the table does not name', () => {
    expect(enumLabel(TAX_TYPE_USES, 'purchase', 'ar')).toBe('المشتريات')
    expect(enumLabel(TAX_TYPE_USES, 'sale', 'en')).toBe('Sales')
    expect(enumLabel(TAX_TYPE_USES, 'nonsense', 'en')).toBe('nonsense')
  })

  it('labels every journal type', () => {
    expect(JOURNAL_TYPE_LABELS.map((l) => l.value).sort()).toEqual([...JOURNAL_TYPES].sort())
  })
})
