/** Billing core (C3) pure rules: kind and status, oldest-first and explicit
 *  allocation, the amount credit split, exposure, wouldExceed and the
 *  short-pay shortfall. Fixture money is test-only. */
import { describe, expect, it } from 'vitest'
import { billingAllocate, billingShortPay, ZATCA_NOT_CONFIGURED_MESSAGE } from '../src'
import {
  billingStatusOf,
  checkExplicitAllocations,
  computeExposure,
  computeInvoiceTotals,
  creditFromGross,
  defaultKind,
  kindRefusal,
  planOldestFirst,
  profileOfKind,
  shortfallOf,
  wouldExceed,
} from '../src/rules'

describe('kind', () => {
  it('maps b2b to standard and b2c to simplified; a buyer VAT number defaults to b2b', () => {
    expect([profileOfKind('b2b'), profileOfKind('b2c')]).toEqual(['standard', 'simplified'])
    expect([defaultKind('311111111100003'), defaultKind(null), defaultKind('')]).toEqual(['b2b', 'b2c', 'b2c'])
  })

  it('refuses b2b without the buyer VAT number or address, in both languages', () => {
    const vat = kindRefusal('b2b', { buyerVatNumber: null, hasBuyerAddress: true })
    expect(vat?.field).toBe('buyerVatNumber')
    expect(vat?.ar).toBeTruthy()
    expect(kindRefusal('b2b', { buyerVatNumber: '311111111100003', hasBuyerAddress: false })?.field).toBe('buyerAddress')
    expect(kindRefusal('b2c', { buyerVatNumber: null, hasBuyerAddress: false })).toBeNull()
  })
})

describe('billing status', () => {
  it('draft → sending → cleared | rejected', () => {
    expect(billingStatusOf({ status: 'draft', zatcaStatus: null, issuedAt: null })).toBe('draft')
    expect(billingStatusOf({ status: 'pending_clearance', zatcaStatus: 'pending_clearance', issuedAt: '2026-11-01' })).toBe('sending')
    expect(billingStatusOf({ status: 'unpaid', zatcaStatus: 'pending_reporting', issuedAt: '2026-11-01' })).toBe('sending')
    expect(billingStatusOf({ status: 'unpaid', zatcaStatus: 'cleared', issuedAt: '2026-11-01' })).toBe('cleared')
    expect(billingStatusOf({ status: 'paid', zatcaStatus: 'reported', issuedAt: '2026-11-01' })).toBe('cleared')
    expect(billingStatusOf({ status: 'rejected', zatcaStatus: 'rejected', issuedAt: '2026-11-01' })).toBe('rejected')
    expect(billingStatusOf({ status: 'unpaid', zatcaStatus: null, issuedAt: '2026-11-01' })).toBeNull()
  })

  it('the not-configured message is bilingual', () => {
    expect(ZATCA_NOT_CONFIGURED_MESSAGE.en).toMatch(/ZATCA/)
    expect(ZATCA_NOT_CONFIGURED_MESSAGE.ar.length).toBeGreaterThan(0)
  })
})

describe('oldest-first allocation', () => {
  const open = [
    { invoiceId: 'D', dueDate: '2026-10-15', issuedAt: '2026-09-01', balanceHalalas: 1_248_000 },
    { invoiceId: 'B', dueDate: '2026-09-15', issuedAt: '2026-08-01', balanceHalalas: 894_050 },
    { invoiceId: 'A', dueDate: '2026-09-01', issuedAt: '2026-08-02', balanceHalalas: 522_700 },
    { invoiceId: 'C', dueDate: '2026-10-01', issuedAt: '2026-08-03', balanceHalalas: 311_500 },
  ]

  it('pays the remittance fixture: 5,227.00 in full, then 8,640.50 of 8,940.50', () => {
    expect(planOldestFirst(open, 1_386_750)).toEqual([
      { invoiceId: 'A', amountHalalas: 522_700 },
      { invoiceId: 'B', amountHalalas: 864_050 },
    ])
  })

  it('breaks a due-date tie by issue date, and leaves any excess on the payment', () => {
    const tie = [
      { invoiceId: 'Y', dueDate: '2026-09-01', issuedAt: '2026-08-05', balanceHalalas: 100 },
      { invoiceId: 'X', dueDate: '2026-09-01', issuedAt: '2026-08-04', balanceHalalas: 100 },
    ]
    expect(planOldestFirst(tie, 150)).toEqual([
      { invoiceId: 'X', amountHalalas: 100 },
      { invoiceId: 'Y', amountHalalas: 50 },
    ])
    const plan = planOldestFirst(tie, 500)
    expect(plan.reduce((s, p) => s + p.amountHalalas, 0)).toBe(200)
    expect(() => planOldestFirst(tie, -1)).toThrow(RangeError)
  })
})

describe('explicit allocation', () => {
  const open = new Map([
    ['A', 230_000],
    ['B', 345_000],
  ])

  it('accepts a list within each balance and the payment', () => {
    expect(checkExplicitAllocations([{ invoiceId: 'B', amountHalalas: 100_000 }], open, 300_000)).toBeNull()
  })

  it('refuses over an invoice, over the payment, a duplicate and a foreign invoice', () => {
    expect(checkExplicitAllocations([{ invoiceId: 'A', amountHalalas: 230_001 }], open, 300_000)?.field).toBe('allocations.0.amountHalalas')
    expect(
      checkExplicitAllocations(
        [
          { invoiceId: 'A', amountHalalas: 200_000 },
          { invoiceId: 'B', amountHalalas: 100_001 },
        ],
        open,
        300_000,
      )?.field,
    ).toBe('allocations')
    expect(
      checkExplicitAllocations(
        [
          { invoiceId: 'A', amountHalalas: 1 },
          { invoiceId: 'A', amountHalalas: 1 },
        ],
        open,
        300_000,
      )?.field,
    ).toBe('allocations.1.invoiceId')
    expect(checkExplicitAllocations([{ invoiceId: 'Z', amountHalalas: 1 }], open, 300_000)?.ar).toBeTruthy()
  })

  it('the body is a discriminated union on mode', () => {
    expect(billingAllocate.safeParse({ mode: 'oldest_first' }).success).toBe(true)
    expect(billingAllocate.safeParse({ mode: 'explicit', allocations: [{ invoiceId: '01J0000000000000000000000A', amountHalalas: 1 }] }).success).toBe(true)
    expect(billingAllocate.safeParse({ mode: 'explicit' }).success).toBe(false)
  })
})

describe('amount credit', () => {
  it('splits 300.00 into 260.87 + VAT 39.13, matching computeInvoiceTotals', () => {
    expect(creditFromGross(30_000)).toEqual({ netHalalas: 26_087, vatHalalas: 3_913 })
    const t = computeInvoiceTotals([{ qty: 1, unitPriceHalalas: 26_087 }])
    expect(t.totalHalalas).toBe(30_000)
  })

  it('is null when no whole-halala net reaches the gross, or for a non-positive amount', () => {
    expect(creditFromGross(311_500)).toBeNull()
    expect(creditFromGross(0)).toBeNull()
    expect(creditFromGross(-5)).toBeNull()
  })
})

describe('exposure and wouldExceed', () => {
  it('sums open balances and dates the oldest overdue invoice', () => {
    const e = computeExposure(
      [
        { dueDate: '2026-11-01', balanceHalalas: 230_000 },
        { dueDate: '2026-12-31', balanceHalalas: 345_000 },
        { dueDate: '2026-10-01', balanceHalalas: 0 },
      ],
      { limitHalalas: 1_000_000, onHold: false },
      '2026-11-29',
    )
    expect(e).toEqual({ usedHalalas: 575_000, limitHalalas: 1_000_000, onHold: false, overdue: true, oldestOverdueDays: 28 })
    expect([wouldExceed(e, 425_000), wouldExceed(e, 425_001)]).toEqual([false, true])
  })

  it('never exceeds without a limit', () => {
    const e = computeExposure([], { limitHalalas: null, onHold: true }, '2026-11-29')
    expect(e).toMatchObject({ usedHalalas: 0, overdue: false, oldestOverdueDays: null, onHold: true })
    expect(wouldExceed(e, 10 ** 9)).toBe(false)
  })
})

describe('short pay', () => {
  it('is what is left after the money and any credit already applied', () => {
    expect(shortfallOf({ totalHalalas: 894_050, creditAppliedHalalas: 0 }, 864_050)).toBe(30_000)
    expect(shortfallOf({ totalHalalas: 894_050, creditAppliedHalalas: 30_000 }, 864_050)).toBeNull()
    expect(shortfallOf({ totalHalalas: 100, creditAppliedHalalas: 0 }, 200)).toBeNull()
  })

  it('the body names a resolution', () => {
    expect(billingShortPay.safeParse({ receivedHalalas: 1, reason: 'x', resolution: 'accept' }).success).toBe(true)
    expect(billingShortPay.safeParse({ receivedHalalas: 1, reason: 'x', resolution: 'ignore' }).success).toBe(false)
  })
})
