import { describe, expect, it } from 'vitest'
import {
  SUPPLIER_EINVOICE_NOT_CONFIGURED_MESSAGE,
  supplierOrderDecline,
  supplierQuoteCreate,
} from '../src/entities/partner-supplier'

const offer = (condition: 'oem' | 'aftermarket' | 'used', unitPriceHalalas = 1840) => ({
  condition,
  unitPriceHalalas,
  qtyAvailable: 4,
  deliveryWindow: 'today' as const,
})

describe('supplier quotation (partner portals · supplier)', () => {
  it('accepts one offer per condition, in halalas', () => {
    const parsed = supplierQuoteCreate.parse({ offers: [offer('oem'), offer('aftermarket', 900)] })
    expect(parsed.offers[1]?.unitPriceHalalas).toBe(900)
  })

  it('rejects two offers of the same condition', () => {
    expect(supplierQuoteCreate.safeParse({ offers: [offer('oem'), offer('oem', 1000)] }).success).toBe(false)
  })

  it('rejects no offers, four offers and a fractional price', () => {
    expect(supplierQuoteCreate.safeParse({ offers: [] }).success).toBe(false)
    expect(
      supplierQuoteCreate.safeParse({
        offers: [offer('oem'), offer('aftermarket'), offer('used'), offer('oem')],
      }).success,
    ).toBe(false)
    expect(supplierQuoteCreate.safeParse({ offers: [offer('oem', 18.4)] }).success).toBe(false)
  })

  it('rejects unknown keys', () => {
    expect(supplierQuoteCreate.safeParse({ offers: [offer('oem')], extra: 1 }).success).toBe(false)
  })
})

describe('supplier order decline', () => {
  it('needs a reason', () => {
    expect(supplierOrderDecline.safeParse({ reason: '  ' }).success).toBe(false)
    expect(supplierOrderDecline.safeParse({ reason: 'Out of stock' }).success).toBe(true)
  })
})

describe('refused e-invoice submission wording', () => {
  it('is present in both languages and does not claim submission', () => {
    expect(SUPPLIER_EINVOICE_NOT_CONFIGURED_MESSAGE.en).toMatch(/not available/i)
    expect(SUPPLIER_EINVOICE_NOT_CONFIGURED_MESSAGE.en).toMatch(/not marked as submitted/i)
    expect(SUPPLIER_EINVOICE_NOT_CONFIGURED_MESSAGE.ar.length).toBeGreaterThan(10)
  })
})
