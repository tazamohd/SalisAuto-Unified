/** Fleet flow (C5) pure rules and schemas: auto-approval (#06), the F2
 *  decision plan and totals, the F3 statement and payment amount, X1 aging
 *  and utilisation, the G4 collector check (#15) and release checks, and the
 *  supplement reminder. Fixture money is test-only and mirrors the design's
 *  arithmetic, never seeded anywhere. */
import { describe, expect, it } from 'vitest'
import {
  FLEET_FLOW_MESSAGES,
  fleetApprovalDecision,
  fleetApprovalLine,
  fleetCheckInCreate,
  fleetDisputeCreate,
  fleetPaymentNoticeCreate,
  fleetPickupCodeSet,
  fleetPortalTerms,
  fleetReleaseOverrideDecision,
  fleetStatementInvoice,
} from '../src'
import {
  agingBucketOf,
  canCancelServiceRequest,
  fleetAging,
  fleetAutoApproval,
  fleetCollectorCheck,
  fleetLineSplit,
  fleetPaymentAmount,
  fleetReleaseChecks,
  fleetSelectionTotals,
  fleetStatementFigures,
  missingCheckInPhotos,
  overdueOf,
  planFleetDecision,
  supplementReminderDue,
  type FleetLineFacts,
} from '../src/rules'

const id = (n: number) => `01J${String(n).padStart(23, '0')}`

describe('auto-approval (#06)', () => {
  it('is off without a limit, compares the total incl. VAT, and never takes a supplement', () => {
    expect(fleetAutoApproval({ supplementary: false, totalInclVatHalalas: 100, autoApprovalLimitHalalas: null })).toBe('off')
    expect(fleetAutoApproval({ supplementary: false, totalInclVatHalalas: 200_000, autoApprovalLimitHalalas: 200_000 })).toBe('auto_approved')
    expect(fleetAutoApproval({ supplementary: false, totalInclVatHalalas: 200_001, autoApprovalLimitHalalas: 200_000 })).toBe('over_limit')
    expect(fleetAutoApproval({ supplementary: true, totalInclVatHalalas: 100, autoApprovalLimitHalalas: 200_000 })).toBe('supplement')
    /* net 1,800.00 is under a 2,000.00 limit, but 2,070.00 incl. VAT is not */
    expect(fleetAutoApproval({ supplementary: false, totalInclVatHalalas: 207_000, autoApprovalLimitHalalas: 200_000 })).toBe('over_limit')
  })
})

const lines: FleetLineFacts[] = [
  { id: id(1), type: 'part', qty: 1, unitHalalas: 80_000, decision: 'pending', rework: false },
  { id: id(2), type: 'labour', qty: 2, unitHalalas: 22_000, decision: 'pending', rework: false },
  { id: id(3), type: 'part', qty: 1, unitHalalas: 184_000, decision: 'pending', rework: false },
  { id: id(4), type: 'labour', qty: 1, unitHalalas: 9_000, decision: 'pending', rework: true },
]

describe('F2 approval', () => {
  it('approve-selected approves the chosen lines and rejects every other pending line', () => {
    expect(planFleetDecision(lines, 'approve_selected', [id(1), id(2)])).toEqual({ approve: [id(1), id(2)], reject: [id(3)] })
    expect(planFleetDecision(lines, 'reject_all')).toEqual({ approve: [], reject: [id(1), id(2), id(3)] })
    expect(planFleetDecision(lines, 'ask_revision')).toEqual({ approve: [], reject: [] })
  })

  it('refuses a selection outside the pending lines (rework or unknown)', () => {
    expect(planFleetDecision(lines, 'approve_selected', [id(4)])).toBeNull()
    expect(planFleetDecision(lines, 'approve_selected', [id(9)])).toBeNull()
  })

  it('totals full vs approved with VAT apart; rework never counts', () => {
    const t = fleetSelectionTotals(lines, [id(1), id(2)])
    expect(t.requested).toEqual({ subtotalHalalas: 308_000, vatHalalas: 46_200, totalHalalas: 354_200 })
    expect(t.approved).toEqual({ subtotalHalalas: 124_000, vatHalalas: 18_600, totalHalalas: 142_600 })
  })

  it('splits a line into parts and labour; paint is labour', () => {
    expect(fleetLineSplit({ type: 'part', qty: 1, unitHalalas: 500 })).toEqual({ partsHalalas: 500, labourHalalas: 0, totalHalalas: 500 })
    expect(fleetLineSplit({ type: 'paint', qty: 2, unitHalalas: 500 })).toEqual({ partsHalalas: 0, labourHalalas: 1000, totalHalalas: 1000 })
  })

  it('reminds the fleet after 4 h on a supplement', () => {
    expect(supplementReminderDue('2026-11-29T08:00:00Z', '2026-11-29T11:59:59Z')).toBe(false)
    expect(supplementReminderDue('2026-11-29T08:00:00Z', '2026-11-29T12:00:00Z')).toBe(true)
  })

  it('the body: approve-selected needs lines, a revision needs a note, only approve takes lines', () => {
    expect(fleetApprovalDecision.safeParse({ action: 'approve_selected' }).success).toBe(false)
    expect(fleetApprovalDecision.safeParse({ action: 'ask_revision' }).success).toBe(false)
    expect(fleetApprovalDecision.safeParse({ action: 'reject_all', lineIds: [id(1)] }).success).toBe(false)
    expect(fleetApprovalDecision.safeParse({ action: 'approve_selected', lineIds: [id(1)] }).success).toBe(true)
    expect(fleetApprovalDecision.safeParse({ action: 'ask_revision', note: 'split labour' }).success).toBe(true)
  })
})

describe('F1 / G1', () => {
  it('a request can be cancelled only before check-in', () => {
    expect([canCancelServiceRequest('requested'), canCancelServiceRequest('checked_in'), canCancelServiceRequest('cancelled')]).toEqual([
      true,
      false,
      false,
    ])
  })

  it('all six check-in photos are required', () => {
    expect(missingCheckInPhotos(['front', 'rear', 'left'])).toEqual(['right', 'dashboard', 'existing_damage'])
    const base = {
      serviceRequestId: null,
      plate: 'ABC 1234',
      vin: null,
      poNumber: null,
      odometerKm: 48_210,
      fuelLevel: 'half',
      dropOffDriverName: 'Driver',
      dropOffDriverIdLast4: '1234',
      complaint: 'Noise',
    }
    const five = ['front', 'rear', 'right', 'left', 'dashboard'].map((slot, i) => ({ slot, mediaId: id(i + 10) }))
    expect(fleetCheckInCreate.safeParse({ ...base, photos: five }).success).toBe(false)
    expect(fleetCheckInCreate.safeParse({ ...base, photos: [...five, { slot: 'existing_damage', mediaId: id(20) }] }).success).toBe(true)
  })

  it('terms: auto-approval needs a limit; the pickup code is six digits', () => {
    expect(fleetPortalTerms.safeParse({ autoApprovalEnabled: true, autoApprovalLimitHalalas: null, poRequired: true }).success).toBe(false)
    expect(fleetPortalTerms.safeParse({ autoApprovalEnabled: false, autoApprovalLimitHalalas: null, poRequired: false }).success).toBe(true)
    expect(fleetPickupCodeSet.safeParse({ code: '12345' }).success).toBe(false)
    expect(fleetPickupCodeSet.safeParse({ code: '123456' }).success).toBe(true)
  })
})

describe('F3 statement and payment', () => {
  it('balance = opening + invoiced − credit notes − payments', () => {
    const f = fleetStatementFigures({
      openingHalalas: 612_000,
      invoices: [414_000, 1_207_500, 272_625, 805_000, 1_786_500].map((totalHalalas) => ({ totalHalalas })),
      creditNotes: [{ totalHalalas: 272_625 }],
      payments: [],
    })
    expect(f.invoiced).toEqual({ count: 5, totalHalalas: 4_485_625 })
    expect(f.creditNotes).toEqual({ count: 1, totalHalalas: 272_625 })
    expect(f.balanceDueHalalas).toBe(4_825_000)
  })

  it('overdue-only, full and other amounts', () => {
    const open = [
      { balanceHalalas: 612_000, dueDate: '2026-11-24' },
      { balanceHalalas: 4_213_000, dueDate: '2026-12-31' },
    ]
    const o = overdueOf(open, '2026-11-29')
    expect(o).toEqual({ overdueHalalas: 612_000, overdueDays: 5 })
    const st = { balanceDueHalalas: 4_825_000, overdueHalalas: o.overdueHalalas }
    expect(fleetPaymentAmount('overdue_only', st)).toBe(612_000)
    expect(fleetPaymentAmount('full', st)).toBe(4_825_000)
    expect(fleetPaymentAmount('other', st, 100_000)).toBe(100_000)
    expect(fleetPaymentAmount('other', st, 4_825_001)).toBeNull()
    expect(fleetPaymentAmount('overdue_only', { balanceDueHalalas: 100, overdueHalalas: 0 })).toBeNull()
  })

  it('the bodies: other needs an amount, computed modes refuse one; disputes take the three fleet reasons', () => {
    const base = { statementId: id(1), method: 'bank_transfer', reference: 'TRF-1' }
    expect(fleetPaymentNoticeCreate.safeParse({ ...base, amountMode: 'other' }).success).toBe(false)
    expect(fleetPaymentNoticeCreate.safeParse({ ...base, amountMode: 'full', amountHalalas: 5 }).success).toBe(false)
    expect(fleetPaymentNoticeCreate.safeParse({ ...base, amountMode: 'full' }).success).toBe(true)
    expect(fleetDisputeCreate.safeParse({ invoiceLineId: null, reasonCode: 'short_pay', note: 'x' }).success).toBe(false)
    expect(fleetDisputeCreate.safeParse({ invoiceLineId: null, reasonCode: 'billed_twice', note: 'x' }).success).toBe(true)
  })
})

describe('X1 aging', () => {
  it('buckets by days past due', () => {
    const t = '2026-11-29'
    expect(['2026-11-29', '2026-11-28', '2026-10-30', '2026-10-29', '2026-09-30', '2026-09-29', '2026-08-31', '2026-08-30'].map((d) => agingBucketOf(d, t))).toEqual([
      'current',
      'd1_30',
      'd1_30',
      'd31_60',
      'd31_60',
      'd61_90',
      'd61_90',
      'd90_plus',
    ])
  })

  it('totals and utilisation (32% and 96%)', () => {
    const a = fleetAging(
      [
        { balanceHalalas: 4_213_000, dueDate: '2026-12-20' },
        { balanceHalalas: 612_000, dueDate: '2026-11-24' },
      ],
      15_000_000,
      '2026-11-29',
    )
    expect(a.totalHalalas).toBe(4_825_000)
    expect(a.buckets).toEqual({ current: 4_213_000, d1_30: 612_000, d31_60: 0, d61_90: 0, d90_plus: 0 })
    expect(a.utilisationPct).toBe(32)
    const b = fleetAging(
      [
        { balanceHalalas: 4_015_500, dueDate: '2026-12-20' },
        { balanceHalalas: 3_650_000, dueDate: '2026-10-28' },
      ],
      8_000_000,
      '2026-11-29',
    )
    expect(b.buckets.d31_60).toBe(3_650_000)
    expect(b.utilisationPct).toBe(96)
    expect(fleetAging([], null, '2026-11-29').utilisationPct).toBeNull()
  })
})

describe('G4 release', () => {
  it('collector check (#15): different driver by name or ID', () => {
    const base = { codeMatches: true, dropOffDriverName: 'Fahad  Ali', dropOffDriverIdLast4: '1234' }
    expect(fleetCollectorCheck({ ...base, collectorName: 'fahad ali', collectorIdLast4: '1234' })).toEqual({ codeMatches: true, differentDriver: false })
    expect(fleetCollectorCheck({ ...base, collectorName: 'Fahad Ali', collectorIdLast4: '9999' }).differentDriver).toBe(true)
    expect(fleetCollectorCheck({ ...base, codeMatches: false, collectorName: 'Saad', collectorIdLast4: '1234' })).toEqual({
      codeMatches: false,
      differentDriver: true,
    })
  })

  const facts = {
    releaseMode: 'on_account' as const,
    creditUsedHalalas: 7_665_500,
    creditLimitHalalas: 8_000_000,
    invoiceTotalHalalas: 724_500,
    onHold: false,
    overdueDays: 32,
    overrideApproved: false,
    paid: false,
  }

  it('blocks over the limit and when overdue, with the overage', () => {
    const r = fleetReleaseChecks(facts)
    expect(r.blocked).toBe(true)
    expect(r.creditUsedAfterHalalas).toBe(8_390_000)
    expect(r.overLimitHalalas).toBe(390_000)
    expect(r.checks.filter((c) => !c.ok).map((c) => c.key)).toEqual(['fleet_credit', 'fleet_overdue'])
    expect(r.checks.find((c) => c.key === 'fleet_credit')?.blockingReasonAr).toBe(FLEET_FLOW_MESSAGES.releaseOverLimit.ar)
  })

  it('an allow-once override or a payment unblocks; a fleet within terms releases', () => {
    expect(fleetReleaseChecks({ ...facts, overrideApproved: true }).blocked).toBe(false)
    expect(fleetReleaseChecks({ ...facts, paid: true }).blocked).toBe(false)
    expect(
      fleetReleaseChecks({ ...facts, creditUsedHalalas: 4_825_000, creditLimitHalalas: 15_000_000, invoiceTotalHalalas: 1_207_500, overdueDays: null }),
    ).toMatchObject({ blocked: false, creditUsedAfterHalalas: 6_032_500 })
    expect(fleetReleaseChecks({ ...facts, onHold: true, overdueDays: null, creditUsedHalalas: 0 }).checks.map((c) => c.ok)).toEqual([true, false, true])
  })

  it('pay-at-release fleets are gated by payment alone', () => {
    expect(fleetReleaseChecks({ ...facts, releaseMode: 'pay_at_release' }).blocked).toBe(true)
    expect(fleetReleaseChecks({ ...facts, releaseMode: 'pay_at_release', paid: true }).blocked).toBe(false)
  })

  it('a declined override needs a reason', () => {
    expect(fleetReleaseOverrideDecision.safeParse({ decision: 'decline' }).success).toBe(false)
    expect(fleetReleaseOverrideDecision.safeParse({ decision: 'allow_once' }).success).toBe(true)
  })
})

describe('portal shapes and messages', () => {
  it('no fleet-facing line or invoice shape carries a cost key', () => {
    for (const shape of [fleetApprovalLine, fleetStatementInvoice]) {
      expect(Object.keys(shape.shape).filter((k) => /cost/i.test(k))).toEqual([])
    }
  })

  it('every message is bilingual', () => {
    for (const [key, m] of Object.entries(FLEET_FLOW_MESSAGES)) {
      expect(m.en.length, key).toBeGreaterThan(0)
      expect(/[؀-ۿ]/.test(m.ar), key).toBe(true)
    }
  })
})
