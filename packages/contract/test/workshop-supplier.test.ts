import { describe, expect, it } from 'vitest'
import {
  deliveryStageOf,
  matchSupplierInvoice,
  workshopSupplierOfferAccept,
} from '../src/entities/workshop-supplier'

describe('workshop supplier flow contract', () => {
  it('shows a dispatched order as on the road and an unanswered one as awaiting', () => {
    expect(deliveryStageOf(null)).toBe('awaiting')
    expect(deliveryStageOf('confirmed')).toBe('confirmed')
    expect(deliveryStageOf('dispatched')).toBe('on_the_road')
    expect(deliveryStageOf('delivered')).toBe('delivered')
    expect(deliveryStageOf('declined')).toBe('declined')
  })

  it('matches an invoice against the value actually received', () => {
    expect(matchSupplierInvoice(10_000, 10_000)).toBe('matched')
    expect(matchSupplierInvoice(12_000, 10_000)).toBe('billed_over_received')
    expect(matchSupplierInvoice(8_000, 10_000)).toBe('billed_under_received')
    expect(matchSupplierInvoice(10_000, 0)).toBe('not_received')
  })

  it('accepts only quantity, date and note: a price in the body is refused', () => {
    expect(workshopSupplierOfferAccept.safeParse({ qty: 2, expectedDate: '2026-12-01' }).success).toBe(true)
    expect(workshopSupplierOfferAccept.safeParse({ unitPriceHalalas: 1 }).success).toBe(false)
    expect(workshopSupplierOfferAccept.safeParse({ qty: 0 }).success).toBe(false)
  })
})
