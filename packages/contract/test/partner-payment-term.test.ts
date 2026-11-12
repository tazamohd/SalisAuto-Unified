import { describe, expect, it } from 'vitest'
import {
  CUSTOMER_KINDS,
  PARTNER_KINDS,
  computeDueDate,
  crNumber,
  isCorporateCustomerKind,
  partnerCreate,
  partnerUpdate,
  paymentTermCreate,
  paymentTermSchedule,
  paymentTermUpdate,
  saudiIban,
  vatNumber,
  type PaymentTermLine,
} from '../src'

const balance = (days: number, endOfMonth = false): PaymentTermLine => ({ valueType: 'balance', days, endOfMonth })

describe('computeDueDate', () => {
  it('is the invoice date for no term (immediate payment)', () => {
    expect(computeDueDate('2026-11-07', null)).toBe('2026-11-07')
    expect(computeDueDate('2026-11-07', { lines: [balance(0)] })).toBe('2026-11-07')
  })

  it('adds the days of a net term, across a month and a year end', () => {
    expect(computeDueDate('2026-11-07', { lines: [balance(30)] })).toBe('2026-12-07')
    expect(computeDueDate('2026-12-15', { lines: [balance(30)] })).toBe('2027-01-14')
  })

  it('moves an end-of-month line to the last day of the month it lands in', () => {
    expect(computeDueDate('2026-11-07', { lines: [balance(0, true)] })).toBe('2026-11-30')
    expect(computeDueDate('2028-02-03', { lines: [balance(0, true)] })).toBe('2028-02-29')
    expect(computeDueDate('2026-01-20', { lines: [balance(15, true)] })).toBe('2026-02-28')
  })

  it('takes the latest line of a percent + balance term', () => {
    const term = {
      lines: [{ valueType: 'percent', percent: 30, days: 0, endOfMonth: false } as const, balance(60)],
    }
    expect(computeDueDate('2026-11-07', term)).toBe('2027-01-06')
  })

  it('refuses a malformed invoice date', () => {
    expect(() => computeDueDate('2026-02-30', null)).toThrow(RangeError)
    expect(() => computeDueDate('7/11/2026', null)).toThrow(RangeError)
  })
})

describe('paymentTermSchedule', () => {
  it('splits a total into integer instalments that sum exactly, remainder on the balance line', () => {
    const term = {
      lines: [
        { valueType: 'percent', percent: 33.33, days: 0, endOfMonth: false } as const,
        { valueType: 'fixed', valueHalalas: 1_000, days: 15, endOfMonth: false } as const,
        balance(30),
      ],
    }
    const schedule = paymentTermSchedule(10_001, '2026-11-07', term)
    expect(schedule).toEqual([
      { dueDate: '2026-11-07', amountHalalas: 3_333 },
      { dueDate: '2026-11-22', amountHalalas: 1_000 },
      { dueDate: '2026-12-07', amountHalalas: 5_668 },
    ])
    expect(schedule.reduce((s, i) => s + i.amountHalalas, 0)).toBe(10_001)
  })

  it('caps a fixed line at the total and keeps every amount an integer', () => {
    const term = { lines: [{ valueType: 'fixed', valueHalalas: 50_000, days: 0, endOfMonth: false } as const, balance(30)] }
    expect(paymentTermSchedule(12_345, '2026-11-07', term).map((i) => i.amountHalalas)).toEqual([12_345, 0])
    for (const total of [1, 7, 99, 100, 101, 333_333]) {
      const parts = paymentTermSchedule(total, '2026-11-07', {
        lines: [
          { valueType: 'percent', percent: 50, days: 0, endOfMonth: false },
          { valueType: 'percent', percent: 25, days: 10, endOfMonth: false },
          balance(20),
        ],
      })
      expect(parts.every((p) => Number.isInteger(p.amountHalalas))).toBe(true)
      expect(parts.reduce((s, p) => s + p.amountHalalas, 0)).toBe(total)
    }
  })

  it('is one instalment on the invoice date without a term, and keeps the sign of a refund', () => {
    expect(paymentTermSchedule(500, '2026-11-07', null)).toEqual([{ dueDate: '2026-11-07', amountHalalas: 500 }])
    const refund = paymentTermSchedule(-1_001, '2026-11-07', {
      lines: [{ valueType: 'percent', percent: 50, days: 0, endOfMonth: false }, balance(30)],
    })
    expect(refund.map((i) => i.amountHalalas)).toEqual([-501, -500])
  })
})

describe('payment term contract', () => {
  const ok = { name: 'Net 30', nameAr: '30 يوماً', lines: [balance(30)] }

  it('accepts a term with exactly one balance line', () => {
    expect(paymentTermCreate.safeParse(ok).success).toBe(true)
    expect(
      paymentTermCreate.safeParse({
        ...ok,
        lines: [{ valueType: 'percent', percent: 40, days: 0, endOfMonth: false }, balance(30)],
      }).success,
    ).toBe(true)
  })

  it('refuses no lines, no balance line, two balance lines, and percents over 100', () => {
    expect(paymentTermCreate.safeParse({ ...ok, lines: [] }).success).toBe(false)
    expect(
      paymentTermCreate.safeParse({ ...ok, lines: [{ valueType: 'percent', percent: 100, days: 0, endOfMonth: false }] })
        .success,
    ).toBe(false)
    expect(paymentTermCreate.safeParse({ ...ok, lines: [balance(0), balance(30)] }).success).toBe(false)
    expect(
      paymentTermUpdate.safeParse({
        lines: [
          { valueType: 'percent', percent: 60, days: 0, endOfMonth: false },
          { valueType: 'percent', percent: 50, days: 10, endOfMonth: false },
          balance(30),
        ],
      }).success,
    ).toBe(false)
  })

  it('refuses a line whose value does not match its type', () => {
    expect(paymentTermCreate.safeParse({ ...ok, lines: [{ valueType: 'fixed', days: 0, endOfMonth: false }, balance(1)] }).success).toBe(false)
    expect(paymentTermCreate.safeParse({ ...ok, lines: [{ valueType: 'balance', percent: 10, days: 0, endOfMonth: false }] }).success).toBe(false)
    expect(paymentTermCreate.safeParse({ ...ok, lines: [{ valueType: 'balance', days: -1, endOfMonth: false }] }).success).toBe(false)
  })
})

describe('identifiers', () => {
  it('vatNumber: 15 digits starting and ending with 3', () => {
    expect(vatNumber.safeParse('300000000000003').success).toBe(true)
    expect(vatNumber.safeParse('310123456700003').success).toBe(true)
    expect(vatNumber.safeParse('30000000000003').success).toBe(false)
    expect(vatNumber.safeParse('200000000000003').success).toBe(false)
    expect(vatNumber.safeParse('300000000000004').success).toBe(false)
    expect(vatNumber.safeParse('3000000000000a3').success).toBe(false)
  })

  it('crNumber: 10 digits', () => {
    expect(crNumber.safeParse('1010123456').success).toBe(true)
    expect(crNumber.safeParse('101012345').success).toBe(false)
    expect(crNumber.safeParse('10101234567').success).toBe(false)
    expect(crNumber.safeParse('10101234a6').success).toBe(false)
  })

  it('saudiIban: SA + 22 characters passing mod-97, spaces tolerated', () => {
    expect(saudiIban.parse('SA03 8000 0000 6080 1016 7519')).toBe('SA0380000000608010167519')
    expect(saudiIban.safeParse('sa4420000001234567891234').success).toBe(true)
    expect(saudiIban.safeParse('SA0380000000608010167518').success).toBe(false)
    expect(saudiIban.safeParse('AE070331234567890123456').success).toBe(false)
    expect(saudiIban.safeParse('SA038000000060801016751').success).toBe(false)
  })
})

describe('partner contract', () => {
  it('labels every kind in English and Arabic', () => {
    for (const k of [...PARTNER_KINDS, ...CUSTOMER_KINDS]) {
      expect(k.en.length).toBeGreaterThan(0)
      expect(k.ar.length).toBeGreaterThan(0)
    }
    expect(['corporate', 'insurer', 'fleet'].every(isCorporateCustomerKind)).toBe(true)
    expect(isCorporateCustomerKind('individual')).toBe(false)
  })

  it('accepts a partner with identification and a National Address', () => {
    const parsed = partnerCreate.parse({
      kind: 'customer',
      name: 'Gulf Logistics',
      vatNumber: '310123456700003',
      crNumber: '1010123456',
      buildingNumber: '2929',
      street: 'King Fahd Road',
      streetAr: 'طريق الملك فهد',
      city: 'Riyadh',
      cityAr: 'الرياض',
      postalCode: '12271',
      additionalNumber: '7788',
      shortAddress: 'rrrd 2929',
      customerKind: 'fleet',
    })
    expect(parsed.shortAddress).toBe('RRRD2929')
  })

  it('refuses a bad VAT number, postal code or IBAN, and strips server-owned keys', () => {
    expect(partnerCreate.safeParse({ kind: 'customer', name: 'X', vatNumber: '12345' }).success).toBe(false)
    expect(partnerUpdate.safeParse({ postalCode: '1234' }).success).toBe(false)
    expect(partnerUpdate.parse({ customerId: 'x', name: 'Y' })).toEqual({ name: 'Y' })
    expect(partnerUpdate.safeParse({ iban: 'SA0380000000608010167518' }).success).toBe(false)
  })
})
