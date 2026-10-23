/** CC-07 — commission arithmetic, pure.
 *
 *  The rules live in `@salis/contract/rules` so the accrual route and this test
 *  agree by construction. The properties that matter: a percentage is exact in
 *  basis points, a fixed rule pays its fixed amount, `total` excludes VAT, and
 *  a reversal is proportional to the credited base so partial credit notes
 *  telescope to zero without over-paying.
 */
import { describe, expect, it } from 'vitest'
import {
  commissionAmountHalalas,
  commissionBaseHalalas,
  commissionReversalHalalas,
  computeCommission,
  lineKindTotalHalalas,
  netCommissionHalalas,
  ruleMatches,
  type CommissionInvoiceContext,
  type CommissionRuleInput,
} from '@salis/contract/rules'

const ctx = (over: Partial<CommissionInvoiceContext> = {}): CommissionInvoiceContext => ({
  subtotalHalalas: 100_000,
  discountHalalas: 5_000,
  totalHalalas: 109_250, // net 95_000 + 15 % VAT
  jobService: 'oil_change',
  lines: [
    { qty: 2, unitPriceHalalas: 20_000, kind: 'labour' },
    { qty: 1, unitPriceHalalas: 60_000, kind: 'part' },
    { qty: 1, unitPriceHalalas: 1_000, kind: 'fee' },
  ],
  ...over,
})

const rule = (over: Partial<CommissionRuleInput> = {}): CommissionRuleInput => ({
  earnerRole: 'technician',
  scope: 'role',
  type: 'percentage',
  rateBps: 1000,
  base: 'labour',
  trigger: 'paid',
  active: true,
  ...over,
})

describe('commission base arithmetic', () => {
  it('sums labour and part line values and ignores fees', () => {
    expect(lineKindTotalHalalas(ctx().lines, 'labour')).toBe(40_000)
    expect(lineKindTotalHalalas(ctx().lines, 'part')).toBe(60_000)
    expect(lineKindTotalHalalas(ctx().lines, 'fee')).toBe(1_000)
  })

  it('reads total as net of discount, excluding VAT', () => {
    expect(commissionBaseHalalas(ctx(), 'total')).toBe(95_000)
    expect(commissionBaseHalalas(ctx(), 'labour')).toBe(40_000)
    expect(commissionBaseHalalas(ctx(), 'parts')).toBe(60_000)
  })
})

describe('rule matching', () => {
  it('a role rule matches every invoice', () => {
    expect(ruleMatches(rule(), ctx())).toBe(true)
    expect(ruleMatches(rule({ active: false }), ctx())).toBe(false)
  })

  it('a service rule matches the invoice job service', () => {
    expect(ruleMatches(rule({ scope: 'service', service: 'oil_change' }), ctx())).toBe(true)
    expect(ruleMatches(rule({ scope: 'service', service: 'repair' }), ctx())).toBe(false)
    expect(ruleMatches(rule({ scope: 'service', service: null }), ctx())).toBe(false)
  })

  it('a canned-job rule matches invoice-line provenance', () => {
    const lines = [
      { qty: 1, unitPriceHalalas: 10_000, kind: 'part' as const, cannedJobId: '01JAAAAAAAAAAAAAAAAAAAAACJ' },
    ]
    expect(
      ruleMatches(rule({ scope: 'canned_job', cannedJobId: '01JAAAAAAAAAAAAAAAAAAAAACJ' }), ctx({ lines })),
    ).toBe(true)
    expect(
      ruleMatches(rule({ scope: 'canned_job', cannedJobId: '01JAAAAAAAAAAAAAAAAAAAAAXX' }), ctx({ lines })),
    ).toBe(false)
  })
})

describe('commission amount', () => {
  it('computes a percentage exactly from basis points', () => {
    expect(commissionAmountHalalas(rule({ rateBps: 1000 }), 40_000)).toBe(4_000)
    expect(commissionAmountHalalas(rule({ rateBps: 250 }), 40_000)).toBe(1_000)
    expect(commissionAmountHalalas(rule({ rateBps: 3333 }), 30_000)).toBe(9_999)
  })

  it('a fixed rule pays its fixed amount whatever the base', () => {
    expect(commissionAmountHalalas(rule({ type: 'fixed', fixedHalalas: 5_000, rateBps: null }), 0)).toBe(5_000)
  })

  it('never pays on a zero base or zero rate', () => {
    expect(commissionAmountHalalas(rule({ rateBps: 0 }), 40_000)).toBe(0)
    expect(commissionAmountHalalas(rule({ rateBps: 1000 }), 0)).toBe(0)
  })

  it('computeCommission returns the matching base and amount', () => {
    const result = computeCommission(rule({ base: 'labour', rateBps: 1000 }), ctx())
    expect(result).toEqual({ matches: true, baseKind: 'labour', baseAmountHalalas: 40_000, amountHalalas: 4_000 })
    const noMatch = computeCommission(rule({ scope: 'service', service: 'repair' }), ctx())
    expect(noMatch.matches).toBe(false)
    expect(noMatch.amountHalalas).toBe(0)
  })
})

describe('commission reversal', () => {
  it('reverses in proportion to the credited base', () => {
    const accrued = { baseKind: 'labour' as const, baseAmountHalalas: 40_000, amountHalalas: 4_000 }
    expect(commissionReversalHalalas(accrued, 20_000)).toBe(2_000)
    expect(commissionReversalHalalas(accrued, 40_000)).toBe(4_000)
  })

  it('rounds half-up and never exceeds the original accrual', () => {
    const accrued = { baseKind: 'labour' as const, baseAmountHalalas: 3, amountHalalas: 1 }
    expect(commissionReversalHalalas(accrued, 1)).toBe(0)
    expect(commissionReversalHalalas(accrued, 2)).toBe(1)
    expect(commissionReversalHalalas(accrued, 99)).toBe(1)
  })

  it('is zero when there is nothing to reverse', () => {
    const accrued = { baseKind: 'total' as const, baseAmountHalalas: 0, amountHalalas: 4_000 }
    expect(commissionReversalHalalas(accrued, 10_000)).toBe(0)
  })

  /* A fixed-amount rule pays its amount whatever the base, so an accrual can
   * sit on a base of zero: a labour-based fixed rule on a parts-only invoice.
   * The credited base is zero as well, so the ratio cannot tell "the invoice
   * was cancelled" from "nothing was credited" — and the employee used to keep
   * the commission on a cancelled invoice. The caller passes the fact it has. */
  it('reverses a fixed accrual on a zero base in full once the invoice is fully credited', () => {
    const accrued = { baseKind: 'labour' as const, baseAmountHalalas: 0, amountHalalas: 4_000 }
    expect(commissionReversalHalalas(accrued, 0, { invoiceFullyCredited: true })).toBe(4_000)
    expect(commissionReversalHalalas(accrued, 10_000, { invoiceFullyCredited: true })).toBe(4_000)
  })

  it('leaves a zero-base accrual alone while the invoice still stands', () => {
    const accrued = { baseKind: 'labour' as const, baseAmountHalalas: 0, amountHalalas: 4_000 }
    expect(commissionReversalHalalas(accrued, 0, { invoiceFullyCredited: false })).toBe(0)
    expect(commissionReversalHalalas(accrued, 10_000)).toBe(0)
  })

  it('still reverses proportionally when there is a base to divide', () => {
    const accrued = { baseKind: 'labour' as const, baseAmountHalalas: 40_000, amountHalalas: 4_000 }
    expect(commissionReversalHalalas(accrued, 20_000, { invoiceFullyCredited: false })).toBe(2_000)
    expect(commissionReversalHalalas(accrued, 40_000, { invoiceFullyCredited: true })).toBe(4_000)
  })
})

describe('net commission', () => {
  it('nets accruals against reversals', () => {
    expect(netCommissionHalalas([{ amountHalalas: 4_000 }, { amountHalalas: -1_500 }])).toBe(2_500)
  })
})
