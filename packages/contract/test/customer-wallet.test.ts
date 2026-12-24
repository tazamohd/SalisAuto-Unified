import { describe, expect, it } from 'vitest'
import {
  creditNoteRefundCreate,
  methodCodeOf,
  paymentCreate,
  paymentMethod,
  STORE_CREDIT_METHOD,
  walletCashOutCreate,
  walletReason,
} from '../src/entities'

describe('store credit as a way to settle', () => {
  it('pays an invoice and receives a refund', () => {
    expect(paymentCreate.safeParse({ amountHalalas: 5000, method: STORE_CREDIT_METHOD }).success).toBe(true)
    expect(creditNoteRefundCreate.safeParse({ amountHalalas: 5000, method: STORE_CREDIT_METHOD }).success).toBe(true)
  })

  it('is not a tender, so nothing else accepts it', () => {
    expect(paymentMethod.safeParse(STORE_CREDIT_METHOD).success).toBe(false)
  })

  it('has no payment method line, and says so rather than falling back to cash', () => {
    expect(() => methodCodeOf(STORE_CREDIT_METHOD)).toThrow()
  })
})

describe('walletCashOutCreate', () => {
  it('takes cash or a bank transfer of a positive amount', () => {
    expect(walletCashOutCreate.safeParse({ amountHalalas: 1, method: 'Cash' }).success).toBe(true)
    expect(walletCashOutCreate.safeParse({ amountHalalas: 1, method: 'Bank transfer' }).success).toBe(true)
    for (const amountHalalas of [0, -1, 1.5]) {
      expect(walletCashOutCreate.safeParse({ amountHalalas, method: 'Cash' }).success).toBe(false)
    }
    expect(walletCashOutCreate.safeParse({ amountHalalas: 1, method: 'Mada' }).success).toBe(false)
  })

  it('refuses a date or a balance sent by the client', () => {
    expect(walletCashOutCreate.safeParse({ amountHalalas: 1, method: 'Cash', paidOn: '2026-01-01' }).success).toBe(false)
  })
})

describe('walletReason', () => {
  it('needs words, not spaces', () => {
    expect(walletReason.safeParse({ reason: '   ' }).success).toBe(false)
    expect(walletReason.safeParse({ reason: 'Paid twice' }).success).toBe(true)
  })
})
