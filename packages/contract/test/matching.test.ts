import { describe, expect, it } from 'vitest'
import { planMatching, paymentStateFromResiduals } from '../src/rules/matching'
import { checkGatePassRelease } from '../src/rules/workshop'
import { matchingNumberOf } from '../src/entities/partial-reconcile'
import { methodCodeOf } from '../src/entities/payment-method-line'
import { registerPaymentBody } from '../src/entities/account-payment'

const line = (id: string, residualHalalas: number, dateMaturity: string | null, sort = 0) => ({
  id,
  residualHalalas,
  dateMaturity,
  sort,
})

describe('planMatching', () => {
  it('pays the oldest due date first, then by position', () => {
    const plan = planMatching(
      [line('c', 3_000, '2026-03-01'), line('a2', 1_000, '2026-01-01', 2), line('a1', 2_000, '2026-01-01', 1)],
      6_000,
    )
    expect(plan.partials).toEqual([
      { lineId: 'a1', amountHalalas: 2_000 },
      { lineId: 'a2', amountHalalas: 1_000 },
      { lineId: 'c', amountHalalas: 3_000 },
    ])
    expect(plan.remainderHalalas).toBe(0)
  })

  it('stops part-way through a line when the amount runs out', () => {
    const plan = planMatching([line('a', 5_000, '2026-01-01'), line('b', 5_000, '2026-02-01')], 7_500)
    expect(plan.partials).toEqual([
      { lineId: 'a', amountHalalas: 5_000 },
      { lineId: 'b', amountHalalas: 2_500 },
    ])
    expect(plan.remainderHalalas).toBe(0)
  })

  it('leaves the excess on account and skips lines with nothing open', () => {
    const plan = planMatching([line('done', 0, '2026-01-01'), line('a', 1_000, null)], 1_250)
    expect(plan.partials).toEqual([{ lineId: 'a', amountHalalas: 1_000 }])
    expect(plan.remainderHalalas).toBe(250)
  })

  it('plans nothing for a zero amount or no lines, and refuses a fraction', () => {
    expect(planMatching([line('a', 1_000, null)], 0)).toEqual({ partials: [], remainderHalalas: 0 })
    expect(planMatching([], 900)).toEqual({ partials: [], remainderHalalas: 900 })
    expect(() => planMatching([], 1.5)).toThrow(RangeError)
  })

  it('puts a line with no due date after every dated line', () => {
    const plan = planMatching([line('undated', 1_000, null), line('dated', 1_000, '2030-12-31')], 1_000)
    expect(plan.partials).toEqual([{ lineId: 'dated', amountHalalas: 1_000 }])
  })
})

describe('paymentStateFromResiduals', () => {
  it('reads not_paid, partial and paid from the residual', () => {
    const at = (residual: number) =>
      paymentStateFromResiduals({ totalHalalas: 10_000, receivableResidualHalalas: residual, matchedAgainstOutstandingHalalas: 0 })
    expect(at(10_000)).toBe('not_paid')
    expect(at(4_000)).toBe('partial')
    expect(at(0)).toBe('paid')
  })

  it('is in_payment when fully matched but some money still waits on an outstanding account', () => {
    expect(
      paymentStateFromResiduals({ totalHalalas: 10_000, receivableResidualHalalas: 0, matchedAgainstOutstandingHalalas: 3_000 }),
    ).toBe('in_payment')
    /* Partly matched against outstanding money is still partial, as in Odoo. */
    expect(
      paymentStateFromResiduals({ totalHalalas: 10_000, receivableResidualHalalas: 2_000, matchedAgainstOutstandingHalalas: 8_000 }),
    ).toBe('partial')
  })

  it('reads a zero-total document as paid', () => {
    expect(paymentStateFromResiduals({ totalHalalas: 0, receivableResidualHalalas: 0, matchedAgainstOutstandingHalalas: 0 })).toBe('paid')
  })
})

describe('checkGatePassRelease on account (decision D7)', () => {
  const base = { requiresPayment: true, issuedInvoices: 1, unpaidInvoices: 1 }

  it('releases an unpaid corporate invoice on account', () => {
    expect(checkGatePassRelease({ ...base, onAccountEligible: true, creditLimitExceeded: false })).toBeNull()
  })

  it('refuses on account when the credit limit is exceeded, naming the limit and the open amount in both languages', () => {
    const refused = checkGatePassRelease({
      ...base,
      onAccountEligible: true,
      creditLimitExceeded: true,
      creditLimitHalalas: 100_000,
      openReceivableHalalas: 125_050,
    })
    expect(refused?.field).toBe('gatePassRequiresPayment')
    expect(refused?.messages.en).toMatch(/SAR 1250\.50.*SAR 1000\.00/)
    expect(refused?.messages.ar).toMatch(/1250\.50.*1000\.00/)
  })

  it('keeps D-221 for a customer who is not on account', () => {
    const refused = checkGatePassRelease({ ...base, onAccountEligible: false, creditLimitExceeded: false })
    expect(refused?.message).toMatch(/^1 invoice\(s\)/)
  })

  it('still needs an issued invoice, on account or not', () => {
    expect(checkGatePassRelease({ ...base, issuedInvoices: 0, unpaidInvoices: 0, onAccountEligible: true })?.message).toMatch(
      /Issue the invoice/,
    )
  })
})

describe('payment helpers', () => {
  it('numbers matched groups A00001 onwards', () => {
    expect(matchingNumberOf(1)).toBe('A00001')
    expect(matchingNumberOf(123_456)).toBe('A123456')
    expect(() => matchingNumberOf(0)).toThrow(RangeError)
  })

  it('maps a counter tender to a method code', () => {
    expect(methodCodeOf('Mada')).toBe('Mada')
    expect(methodCodeOf('Card (moyasar)')).toBe('Credit')
    expect(methodCodeOf('Something else')).toBe('Cash')
  })

  it('validates the Register Payment body', () => {
    expect(registerPaymentBody.safeParse({ paymentType: 'inbound', invoiceIds: ['01ABC'] }).success).toBe(true)
    expect(registerPaymentBody.safeParse({ paymentType: 'inbound' }).success).toBe(false)
    expect(registerPaymentBody.safeParse({ paymentType: 'outbound', invoiceIds: ['01ABC'] }).success).toBe(false)
    expect(registerPaymentBody.safeParse({ paymentType: 'inbound', invoiceIds: ['a'], billIds: ['b'] }).success).toBe(false)
    expect(registerPaymentBody.safeParse({ paymentType: 'outbound', partnerId: 'p', amountHalalas: 0 }).success).toBe(false)
  })
})
