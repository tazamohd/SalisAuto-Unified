/** The spare parts flow's pure rules (C4): sale pricing, the offer totals,
 *  the suggestion-only quote ranking, price expiry, the 3-way match, the
 *  expected credit, the P1 stepper, and the customer-facing schema that
 *  refuses any cost key. Fixture money is test-only. */
import { describe, expect, it } from 'vitest'
import {
  ORG_DECISIONS,
  PARTS_FLOW_MESSAGES,
  partsCustomerDecisionBody,
  partsCustomerOffer,
  purchaseOrderReceiptLine,
  supplierQuoteInput,
} from '../src'
import {
  expectedCreditHalalas,
  matchLine,
  matchStatus,
  partsOfferTotals,
  partsPriceExpired,
  partsStep,
  saleUnitFromCost,
  suggestSupplierQuote,
} from '../src/rules'

describe('sale pricing', () => {
  it('is cost × (1 + markup), half-up to the halala', () => {
    expect(saleUnitFromCost(23_000, 2_500)).toBe(28_750)
    expect(saleUnitFromCost(18_000, 2_500)).toBe(22_500)
    expect(saleUnitFromCost(1, 5_000)).toBe(2)
    expect(saleUnitFromCost(1, 4_999)).toBe(1)
    expect(saleUnitFromCost(10_000, 0)).toBe(10_000)
    expect(() => saleUnitFromCost(-1, 0)).toThrow(RangeError)
    expect(() => saleUnitFromCost(1, 1.5)).toThrow(RangeError)
  })

  it('totals the offer with VAT 15% computed', () => {
    expect(
      partsOfferTotals([
        { qty: 1, saleUnitHalalas: 13_000 },
        { qty: 2, saleUnitHalalas: 28_750 },
        { qty: 4, saleUnitHalalas: 22_500 },
      ]),
    ).toEqual({ subtotalHalalas: 160_500, vatHalalas: 24_075, totalHalalas: 184_575 })
  })

  it('has no markup default', () => {
    const decision = ORG_DECISIONS['inventory.partsMarkupBps']
    expect(decision).toBeDefined()
    expect('default' in decision).toBe(false)
    expect(decision.schema.safeParse(-1).success).toBe(false)
    expect(decision.schema.safeParse(2_500).success).toBe(true)
    expect(PARTS_FLOW_MESSAGES.markupUnset.ar.length).toBeGreaterThan(0)
  })
})

describe('the supplier suggestion', () => {
  const q = (id: string, partKind: 'oem' | 'aftermarket', unitCostHalalas: number, etaDays: number) => ({ id, partKind, unitCostHalalas, etaDays })

  it('ranks OEM first, then price, then ETA, then the earlier quote', () => {
    expect(suggestSupplierQuote([q('b', 'aftermarket', 100, 1), q('a', 'oem', 200, 5)])!.quoteId).toBe('a')
    expect(suggestSupplierQuote([q('a', 'oem', 200, 5), q('b', 'oem', 150, 9)])!.quoteId).toBe('b')
    expect(suggestSupplierQuote([q('a', 'oem', 150, 5), q('b', 'oem', 150, 2)])!.quoteId).toBe('b')
    expect(suggestSupplierQuote([q('b', 'oem', 150, 2), q('a', 'oem', 150, 2)])!.quoteId).toBe('a')
    expect(suggestSupplierQuote([q('x', 'aftermarket', 90, 0)])!.reason).toMatch(/No OEM/)
    expect(suggestSupplierQuote([])).toBeNull()
  })

  it('is labelled a suggestion only and is deterministic', () => {
    const quotes = [q('a', 'oem', 200, 5), q('b', 'aftermarket', 100, 1)]
    const s = suggestSupplierQuote(quotes)!
    expect(s.suggestionOnly).toBe(true)
    expect(s.label).toBe('اقتراح فقط · Suggestion only')
    expect(suggestSupplierQuote([...quotes].reverse())).toEqual(s)
  })
})

describe('price validity', () => {
  it('expires after the stored end of day, and with no price at all', () => {
    const until = '2026-11-29T20:59:59.999Z'
    expect(partsPriceExpired(until, new Date('2026-11-29T20:00:00Z'))).toBe(false)
    expect(partsPriceExpired(until, new Date('2026-11-29T21:00:00Z'))).toBe(true)
    expect(partsPriceExpired(null, new Date())).toBe(true)
  })
})

describe('3-way match', () => {
  const facts = { orderedUnitHalalas: 18_000, receivedQty: 4 }
  it('waits for an invoice, matches, and flags each mismatch', () => {
    expect(matchLine({ ...facts, invoicedQty: null, invoicedUnitHalalas: null }).status).toBe('awaiting_invoice')
    expect(matchLine({ ...facts, invoicedQty: 4, invoicedUnitHalalas: 18_000 })).toEqual({ qtyMismatch: false, priceMismatch: false, status: 'matched' })
    expect(matchLine({ ...facts, invoicedQty: 5, invoicedUnitHalalas: 18_000 })).toEqual({ qtyMismatch: true, priceMismatch: false, status: 'mismatch' })
    expect(matchLine({ ...facts, invoicedQty: 4, invoicedUnitHalalas: 18_500 })).toEqual({ qtyMismatch: false, priceMismatch: true, status: 'mismatch' })
    expect(matchLine({ ...facts, invoicedQty: 3, invoicedUnitHalalas: 1 })).toEqual({ qtyMismatch: true, priceMismatch: true, status: 'mismatch' })
  })
  it('rolls lines up to the order', () => {
    expect(matchStatus([{ status: 'matched' }, { status: 'matched' }])).toBe('matched')
    expect(matchStatus([{ status: 'matched' }, { status: 'awaiting_invoice' }])).toBe('awaiting_invoice')
    expect(matchStatus([{ status: 'awaiting_invoice' }, { status: 'mismatch' }])).toBe('mismatch')
    expect(matchStatus([])).toBe('awaiting_invoice')
  })
  it('expects a credit at the order price', () => {
    expect(expectedCreditHalalas(1, 18_000)).toEqual({ subtotalHalalas: 18_000, vatHalalas: 2_700, totalHalalas: 20_700 })
    expect(expectedCreditHalalas(3, 333)).toEqual({ subtotalHalalas: 999, vatHalalas: 150, totalHalalas: 1_149 })
    /* GRN received value fixture: 1,180.00 = 460.00 + 720.00. */
    expect(2 * 23_000 + 4 * 18_000).toBe(118_000)
  })
})

describe('the P1 stepper', () => {
  it('follows the lines', () => {
    expect(partsStep('open', ['reserved'])).toBe('stock_check')
    expect(partsStep('open', ['reserved', 'rfq'])).toBe('supplier_quotes')
    expect(partsStep('open', ['picked', 'rfq'])).toBe('pick')
    expect(partsStep('sent_to_customer', ['picked'])).toBe('customer_approval')
    expect(partsStep('customer_approved', ['picked'])).toBe('purchase_order')
    expect(partsStep('customer_approved', ['reserved'])).toBe('issue')
    expect(partsStep('customer_approved', ['ordered', 'reserved'])).toBe('purchase_order')
    expect(partsStep('customer_approved', ['received', 'ordered'])).toBe('receiving')
    expect(partsStep('customer_approved', ['issued', 'returned_to_stock', 'declined'])).toBe('issue')
  })
})

describe('bodies', () => {
  it('needs a reason to reject, and no line list with it', () => {
    expect(partsCustomerDecisionBody.safeParse({ decision: 'reject' }).success).toBe(false)
    expect(partsCustomerDecisionBody.safeParse({ decision: 'reject', note: 'too dear', lineIds: ['01JAAAAAAAAAAAAAAAAAAAAAA1'] }).success).toBe(false)
    const ok = partsCustomerDecisionBody.parse({ decision: 'approve' })
    expect(ok.keepOldParts).toBe(false)
  })
  it('refuses a free or negative quote and more damaged than received', () => {
    expect(supplierQuoteInput.safeParse({ supplierId: '01JAAAAAAAAAAAAAAAAAAAAAA1', partKind: 'oem', unitCostHalalas: 0, etaDays: 1 }).success).toBe(false)
    expect(purchaseOrderReceiptLine.safeParse({ lineId: '01JAAAAAAAAAAAAAAAAAAAAAA1', qty: 2, damagedQty: 3 }).success).toBe(false)
    expect(purchaseOrderReceiptLine.safeParse({ lineId: '01JAAAAAAAAAAAAAAAAAAAAAA1', qty: 2, damagedQty: 2 }).success).toBe(true)
  })
  it('refuses any key on the customer view beyond sale prices', () => {
    const offer = {
      id: '01JAAAAAAAAAAAAAAAAAAAAAA1',
      code: 'PR-2026-0001',
      jobCode: 'JC-1',
      vehicleLabel: null,
      status: 'sent_to_customer',
      priceValidUntil: null,
      expired: false,
      keepOldParts: false,
      lines: [],
      totals: { subtotalHalalas: 0, vatHalalas: 0, totalHalalas: 0 },
      workshopPhone: null,
    }
    expect(partsCustomerOffer.safeParse(offer).success).toBe(true)
    expect(partsCustomerOffer.safeParse({ ...offer, markupBps: 2_500 }).success).toBe(false)
    const line = {
      lineId: '01JAAAAAAAAAAAAAAAAAAAAAA1',
      description: 'Disc',
      partSku: 'D-1',
      qty: 1,
      source: 'supplier',
      partKind: 'oem',
      etaDays: 2,
      saleUnitHalalas: 100,
      lineTotalHalalas: 100,
      state: 'picked',
    }
    expect(partsCustomerOffer.safeParse({ ...offer, lines: [line] }).success).toBe(true)
    expect(partsCustomerOffer.safeParse({ ...offer, lines: [{ ...line, unitCostHalalas: 80 }] }).success).toBe(false)
  })
})
