import { describe, expect, it } from 'vitest'
import {
  MOVE_STATES,
  MOVE_TYPES,
  PAYMENT_STATES,
  computeResidual,
  isInvoiceMoveType,
  moveStateOfStatus,
  paymentStateOf,
} from '../src'

const accounts = new Map([
  ['ar', { reconcile: true }],
  ['ap', { reconcile: true }],
  ['rev', { reconcile: false }],
  ['vat', { reconcile: false }],
])

describe('move words', () => {
  it('names every move type, payment state and state in both languages', () => {
    for (const row of [...MOVE_TYPES, ...PAYMENT_STATES, ...MOVE_STATES]) {
      expect(row.en.length).toBeGreaterThan(0)
      expect(row.ar.length).toBeGreaterThan(0)
    }
    expect(MOVE_TYPES.map((t) => t.value)).toEqual(['entry', 'out_invoice', 'out_refund', 'in_invoice', 'in_refund'])
    expect(PAYMENT_STATES.map((t) => t.value)).toEqual(['not_paid', 'partial', 'in_payment', 'paid', 'reversed'])
  })

  it('derives state from status as the trigger does', () => {
    expect(moveStateOfStatus('draft')).toBe('draft')
    expect(moveStateOfStatus('posted')).toBe('posted')
    expect(moveStateOfStatus('cancelled')).toBe('cancel')
    expect(moveStateOfStatus('reversed')).toBe('cancel')
    expect(moveStateOfStatus('unposted')).toBe('draft')
  })

  it('treats every type but a plain entry as an invoice type', () => {
    expect(isInvoiceMoveType('entry')).toBe(false)
    expect(isInvoiceMoveType('out_invoice')).toBe(true)
    expect(isInvoiceMoveType('in_refund')).toBe(true)
    expect(isInvoiceMoveType('nonsense')).toBe(false)
  })
})

describe('computeResidual', () => {
  it('is the receivable of an invoice, ignoring revenue and VAT lines', () => {
    const lines = [
      { accountId: 'ar', debitHalalas: 11_500, creditHalalas: 0 },
      { accountId: 'rev', debitHalalas: 0, creditHalalas: 10_000 },
      { accountId: 'vat', debitHalalas: 0, creditHalalas: 1_500 },
    ]
    expect(computeResidual(lines, accounts)).toBe(11_500)
  })

  it('is a positive amount for a bill’s payable credit', () => {
    const lines = [
      { accountId: 'rev', debitHalalas: 10_000, creditHalalas: 0 },
      { accountId: 'vat', debitHalalas: 1_500, creditHalalas: 0 },
      { accountId: 'ap', debitHalalas: 0, creditHalalas: 11_500 },
    ]
    expect(computeResidual(lines, accounts)).toBe(11_500)
  })

  it('nets two lines on the same reconcilable account and accepts a plain record', () => {
    const lines = [
      { accountId: 'ar', debitHalalas: 5_000, creditHalalas: 0 },
      { accountId: 'ar', debitHalalas: 0, creditHalalas: 2_000 },
    ]
    expect(computeResidual(lines, { ar: { reconcile: true } })).toBe(3_000)
  })

  it('is zero when no line is on a reconcilable or known account', () => {
    expect(computeResidual([{ accountId: 'rev', debitHalalas: 100, creditHalalas: 0 }], accounts)).toBe(0)
    expect(computeResidual([{ accountId: 'missing', debitHalalas: 100, creditHalalas: 0 }], accounts)).toBe(0)
  })
})

describe('paymentStateOf', () => {
  it('reads not_paid, partial and paid from the residual', () => {
    expect(paymentStateOf(11_500, 11_500)).toBe('not_paid')
    expect(paymentStateOf(4_000, 11_500)).toBe('partial')
    expect(paymentStateOf(0, 11_500)).toBe('paid')
  })
})
