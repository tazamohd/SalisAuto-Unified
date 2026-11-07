import { describe, expect, it } from 'vitest'
import {
  TAX_AMOUNT_TYPES,
  TAX_TREATMENTS,
  TAX_TYPE_USES,
  accountTaxCreate,
  accountTaxUpdate,
  taxAmountHalalas,
  taxLabel,
} from '../src'
import { allocateLineAmounts, allocateProportionally, computeInvoiceTotals } from '../src/rules'

describe('taxAmountHalalas', () => {
  it('rounds a percent tax half-up on basis points', () => {
    expect(taxAmountHalalas(10_000, { amountType: 'percent', amountBps: 1500 })).toBe(1500)
    expect(taxAmountHalalas(3, { amountType: 'percent', amountBps: 1500 })).toBe(0) // 0.45
    expect(taxAmountHalalas(4, { amountType: 'percent', amountBps: 1500 })).toBe(1) // 0.6
    expect(taxAmountHalalas(10, { amountType: 'percent', amountBps: 500 })).toBe(1) // 0.5 → up
    expect(taxAmountHalalas(30, { amountType: 'percent', amountBps: 500 })).toBe(2) // 1.5 → up
  })
  it('mirrors a negative base', () => {
    expect(taxAmountHalalas(-10, { amountType: 'percent', amountBps: 500 })).toBe(-1)
  })
  it('a fixed tax is its amount whatever the base', () => {
    expect(taxAmountHalalas(123_456, { amountType: 'fixed', amountBps: 250 })).toBe(250)
    expect(taxAmountHalalas(0, { amountType: 'fixed', amountBps: 250 })).toBe(250)
  })
  it('a zero rate is zero', () => {
    expect(taxAmountHalalas(99_999, { amountType: 'percent', amountBps: 0 })).toBe(0)
  })
  it('agrees with the invoice header arithmetic', () => {
    const totals = computeInvoiceTotals([{ qty: 1, unitPriceHalalas: 12_345 }], 345)
    expect(taxAmountHalalas(totals.subtotalHalalas - totals.discountHalalas, { amountType: 'percent', amountBps: 1500 })).toBe(
      totals.taxHalalas,
    )
  })
  it('refuses a fractional base or a negative rate', () => {
    expect(() => taxAmountHalalas(1.5, { amountType: 'percent', amountBps: 1500 })).toThrow(RangeError)
    expect(() => taxAmountHalalas(100, { amountType: 'percent', amountBps: -1 })).toThrow(RangeError)
  })
})

describe('tax schemas', () => {
  const base = { code: 'VAT15S', name: 'VAT 15%', typeTaxUse: 'sale', amountBps: 1500, treatment: 'standard' } as const
  it('accepts a template-shaped tax and fills the defaults', () => {
    const parsed = accountTaxCreate.parse(base)
    expect(parsed).toMatchObject({ amountType: 'percent', priceInclude: false, sequence: 0, active: true })
  })
  it('refuses an unknown use, treatment, a negative rate and a percent over 100 %', () => {
    expect(accountTaxCreate.safeParse({ ...base, typeTaxUse: 'x' }).success).toBe(false)
    expect(accountTaxCreate.safeParse({ ...base, treatment: 'x' }).success).toBe(false)
    expect(accountTaxCreate.safeParse({ ...base, amountBps: -1 }).success).toBe(false)
    expect(accountTaxCreate.safeParse({ ...base, amountBps: 10_001 }).success).toBe(false)
    expect(accountTaxCreate.safeParse({ ...base, amountType: 'fixed', amountBps: 10_001 }).success).toBe(true)
  })
  it('update is partial and strips unknown keys', () => {
    expect(accountTaxUpdate.parse({ active: false, _version: 3 })).toEqual({ active: false })
  })
  it('carries English and Arabic labels for every value', () => {
    for (const list of [TAX_TYPE_USES, TAX_AMOUNT_TYPES, TAX_TREATMENTS]) {
      for (const item of list) {
        expect(item.en.length).toBeGreaterThan(0)
        expect(item.ar.length).toBeGreaterThan(0)
      }
    }
    expect(taxLabel(TAX_TREATMENTS, 'exempt', 'ar')).toBe('معفى')
    expect(taxLabel(TAX_TREATMENTS, 'nope', 'en')).toBe('')
  })
})

describe('allocateLineAmounts', () => {
  it('sums to the header subtotal to the halala', () => {
    const lines = [
      { qty: 0.7, unitPriceHalalas: 45 },
      { qty: 0.7, unitPriceHalalas: 45 },
      { qty: 0.7, unitPriceHalalas: 45 },
    ]
    const parts = allocateLineAmounts(lines)
    expect(parts.reduce((a, b) => a + b, 0)).toBe(computeInvoiceTotals(lines).subtotalHalalas)
    expect(parts).toEqual([32, 31, 32])
  })
  it('is exact for whole-halala lines', () => {
    expect(allocateLineAmounts([{ qty: 2, unitPriceHalalas: 5_000 }, { qty: 1, unitPriceHalalas: 123 }])).toEqual([10_000, 123])
  })
})

describe('allocateProportionally', () => {
  it('adds up to the total', () => {
    const parts = allocateProportionally(1000, [1, 1, 1])
    expect(parts.reduce((a, b) => a + b, 0)).toBe(1000)
  })
  it('puts all on the first part when the weights are zero', () => {
    expect(allocateProportionally(7, [0, 0])).toEqual([7, 0])
  })
  it('never goes negative when a small total is spread over many weights', () => {
    const parts = allocateProportionally(5, [1, 1, 1, 1, 1, 1, 1])
    expect(parts.reduce((a, b) => a + b, 0)).toBe(5)
    expect(parts.every((p) => p >= 0)).toBe(true)
    expect(allocateProportionally(1000, [1, 1, 1])).toEqual([333, 334, 333])
  })
})
