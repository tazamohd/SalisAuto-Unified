/** Insurance flow (C6) pure rules and schemas: the coverage split, insurer
 *  totals (insurer pays = approved subtotal + VAT − deductible), the two
 *  invoices on release, the 24 h SLA, the repair-start checks, stages and
 *  customer steps, the suggestion-only missing-photo warning, and the I3
 *  settlement figures. Fixture money is test-only. */
import { describe, expect, it } from 'vitest'
import {
  INSURANCE_FLOW_MESSAGES,
  insuranceClaimLine,
  insuranceJobClaimUpsert,
  insurerDecision,
  remittanceCreate,
} from '../src'
import {
  claimStageOf,
  coverageSplitOf,
  customerStepsOf,
  deductibleIsInvoiceable,
  insuranceInvoiceSplit,
  insuranceRepairChecks,
  insuranceSlaOf,
  insurerTotalsOf,
  missingPhotoSuggestionOf,
  settlementKpisOf,
  settlementStatusOf,
  type ClaimProgressFacts,
} from '../src/rules'

const id = (n: number) => `01J${String(n).padStart(23, '0')}`

/* I2 approved lines: bumper 1,850 · headlamp adjusted to 1,280 · bonnet 600 ·
 * paint 900 · grille rejected · refit 350. */
const approved = [185_000, 128_000, 60_000, 90_000, 35_000].map((unitPriceHalalas) => ({ qty: 1, unitPriceHalalas }))

describe('coverage and totals', () => {
  it('I1 split on the requested total incl. VAT', () => {
    expect(coverageSplitOf(632_500, 50_000)).toEqual({ totalHalalas: 632_500, deductibleHalalas: 50_000, insurerShareHalalas: 582_500 })
    expect(coverageSplitOf(30_000, 50_000)).toEqual({ totalHalalas: 30_000, deductibleHalalas: 30_000, insurerShareHalalas: 0 })
  })

  it('I2: insurer pays 4,980.00 + 747.00 − 500.00 = 5,227.00', () => {
    expect(insurerTotalsOf({ requestedTotalHalalas: 632_500, approvedLines: approved, deductibleHalalas: 50_000 })).toEqual({
      requestedTotalHalalas: 632_500,
      approvedSubtotalHalalas: 498_000,
      approvedVatHalalas: 74_700,
      approvedTotalHalalas: 572_700,
      deductibleHalalas: 50_000,
      insurerPaysHalalas: 522_700,
    })
  })

  it('release raises the insurer B2B and the deductible B2C, each with its own VAT', () => {
    const s = insuranceInvoiceSplit(approved, 50_000)
    expect(s?.customer).toEqual({ subtotalHalalas: 43_478, vatHalalas: 6_522, totalHalalas: 50_000 })
    expect(s?.insurer).toEqual({ subtotalHalalas: 498_000, discountHalalas: 43_478, vatHalalas: 68_178, totalHalalas: 522_700 })
    expect((s?.customer?.totalHalalas ?? 0) + (s?.insurer?.totalHalalas ?? 0)).toBe(s?.approved.totalHalalas)
  })

  it('no deductible: insurer only; deductible above the approved total: customer only', () => {
    expect(insuranceInvoiceSplit(approved, 0)?.customer).toBeNull()
    const over = insuranceInvoiceSplit([{ qty: 1, unitPriceHalalas: 10_000 }], 50_000)
    expect(over?.customer).toEqual({ subtotalHalalas: 10_000, vatHalalas: 1_500, totalHalalas: 11_500 })
    expect(over?.insurer).toBeNull()
  })

  it('refuses a deductible no net amount reaches with 15% VAT', () => {
    expect(deductibleIsInvoiceable(311_500)).toBe(false)
    expect(insuranceInvoiceSplit(approved, 311_500)).toBeNull()
    expect(deductibleIsInvoiceable(50_000)).toBe(true)
    expect(deductibleIsInvoiceable(0)).toBe(true)
  })
})

describe('SLA and repair start', () => {
  it('24 h from submission, rounded down; breached at zero', () => {
    expect(insuranceSlaOf('2026-11-29T09:20:00Z', '2026-11-29T15:20:00Z')).toEqual({
      submittedAt: '2026-11-29T09:20:00Z',
      dueAt: '2026-11-30T09:20:00.000Z',
      hoursLeft: 18,
      breached: false,
    })
    expect(insuranceSlaOf('2026-11-29T09:20:00Z', '2026-11-30T09:20:00Z')).toMatchObject({ hoursLeft: 0, breached: true })
    expect(insuranceSlaOf(null)).toEqual({ submittedAt: null, dueAt: null, hoursLeft: null, breached: false })
  })

  it('needs the authorization AND the deductible paid', () => {
    expect(insuranceRepairChecks({ authorized: true, deductibleHalalas: 50_000, deductiblePaid: false }).map((c) => c.ok)).toEqual([true, false])
    expect(insuranceRepairChecks({ authorized: false, deductibleHalalas: 0, deductiblePaid: false }).map((c) => c.ok)).toEqual([false, true])
    const blocked = insuranceRepairChecks({ authorized: true, deductibleHalalas: 50_000, deductiblePaid: false })[1]
    expect(blocked?.blockingReasonAr).toBe(INSURANCE_FLOW_MESSAGES.deductibleUnpaid.ar)
  })
})

describe('stages, steps and the suggestion', () => {
  const none: ClaimProgressFacts = {
    claimEntered: false,
    hasLines: false,
    submitted: false,
    authorized: false,
    deductiblePaid: false,
    repairStarted: false,
    qcPassed: false,
    released: false,
    invoiced: false,
    settled: false,
  }

  it('I1 stage is the first not done', () => {
    expect(claimStageOf(none)).toBe('intake')
    expect(claimStageOf({ ...none, claimEntered: true, hasLines: true })).toBe('submit')
    expect(claimStageOf({ ...none, claimEntered: true, hasLines: true, submitted: true })).toBe('authorization')
    expect(claimStageOf({ ...none, settled: true })).toBe('settled')
  })

  it('I4: approved but deductible unpaid is the current step', () => {
    const s = customerStepsOf({ ...none, checkedIn: true, collected: false, submitted: true, authorized: true })
    expect(s.current).toBe('deductible')
    expect(s.done).toMatchObject({ checked_in: true, sent: true, approved: true, deductible: false })
  })

  it('the missing-photo warning is suggestion only and lists the lines', () => {
    const s = missingPhotoSuggestionOf([
      { lineId: id(1), photoCount: 3 },
      { lineId: id(5), photoCount: 0 },
      { lineId: id(7), photoCount: 0, rework: true },
    ])
    expect(s?.label).toBe('اقتراح فقط · Suggestion only')
    expect(s?.lineIds).toEqual([id(5)])
    expect(missingPhotoSuggestionOf([{ lineId: id(1), photoCount: 1 }])).toBeNull()
  })
})

describe('I3 settlement', () => {
  const today = '2026-11-29'
  const invoices = [
    { totalHalalas: 522_700, receivedHalalas: 522_700, shortPaidHalalas: 0, dueDate: '2026-11-20' },
    { totalHalalas: 894_050, receivedHalalas: 864_050, shortPaidHalalas: 30_000, dueDate: '2026-11-15' },
    { totalHalalas: 311_500, receivedHalalas: 0, shortPaidHalalas: 0, dueDate: '2026-10-26' },
    { totalHalalas: 1_248_000, receivedHalalas: 0, shortPaidHalalas: 0, dueDate: '2026-12-11' },
  ]

  it('payment status per invoice', () => {
    expect(invoices.map((i) => settlementStatusOf(i, today))).toEqual([
      { status: 'paid', days: 0 },
      { status: 'short_paid', days: 0 },
      { status: 'overdue', days: 34 },
      { status: 'within_terms', days: 12 },
    ])
  })

  it('KPIs: outstanding = invoiced − received − short-paid', () => {
    expect(settlementKpisOf(invoices, 2, today)).toEqual({
      invoicedHalalas: 2_976_250,
      invoiceCount: 4,
      receivedHalalas: 1_386_750,
      paymentCount: 2,
      shortPaidHalalas: 30_000,
      outstandingHalalas: 1_559_500,
      oldestOutstandingDays: 34,
    })
  })
})

describe('bodies, shapes and messages', () => {
  it('insurer decision: approve decides lines; reject and surveyor need a reason', () => {
    const line = { lineId: id(1), decision: 'approved' }
    expect(insurerDecision.safeParse({ action: 'approve' }).success).toBe(false)
    expect(insurerDecision.safeParse({ action: 'approve', decisions: [line] }).success).toBe(true)
    expect(insurerDecision.safeParse({ action: 'reject' }).success).toBe(false)
    expect(insurerDecision.safeParse({ action: 'reject', decisions: [line], reason: 'x' }).success).toBe(false)
    expect(insurerDecision.safeParse({ action: 'request_surveyor', reason: 'hidden damage' }).success).toBe(true)
  })

  it('claim data and remittance bodies are strict', () => {
    const claim = {
      insurerPartnerId: id(2),
      policyNumber: 'POL-1',
      najmNumber: 'NJ-1',
      liabilityPct: 100,
      coverageType: 'comprehensive',
      accidentDate: '2026-11-24',
      deductibleHalalas: 50_000,
    }
    expect(insuranceJobClaimUpsert.safeParse(claim).success).toBe(true)
    expect(insuranceJobClaimUpsert.safeParse({ ...claim, liabilityPct: 101 }).success).toBe(false)
    expect(insuranceJobClaimUpsert.safeParse({ ...claim, insurerPays: 1 }).success).toBe(false)
    expect(remittanceCreate.safeParse({ insurerPartnerId: id(2), receivedOn: today(), amountHalalas: 0, reference: 'R' }).success).toBe(false)
  })

  it('no insurer-facing line carries a cost key', () => {
    expect(Object.keys(insuranceClaimLine.shape).filter((k) => /cost/i.test(k))).toEqual([])
  })

  it('every message is bilingual', () => {
    for (const [key, m] of Object.entries(INSURANCE_FLOW_MESSAGES)) {
      expect(m.en.length, key).toBeGreaterThan(0)
      expect(/[؀-ۿ]/.test(m.ar), key).toBe(true)
    }
  })
})

function today(): string {
  return '2026-11-29'
}
