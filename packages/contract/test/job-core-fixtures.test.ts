/** Job core rules against the approved mockup numbers (fixtures A and B), the
 *  full auto-approval matrix, every single-item QC fail, and each release-gate
 *  check failing alone. Complements `job-core.test.ts`, which covers the basic
 *  happy paths (not repeated here). The mockup numbers are demo data and live
 *  in this test only. */
import { describe, expect, it } from 'vitest'
import { QC_ITEM_KEYS, qcRoundBody, type PayerType, type QcItemKey } from '../src'
import {
  RELEASE_CHECK_KEYS,
  billableLineInputs,
  computeVersionTotals,
  qcItemsForNextRound,
  qcRoundPassed,
  releaseGate,
  shouldAutoApprove,
  type VersionLineFacts,
} from '../src/rules'

const sar = (n: number) => Math.round(n * 100)
const L = (over: Partial<VersionLineFacts> = {}): VersionLineFacts => ({
  qty: 1,
  unitHalalas: 0,
  decision: 'pending',
  approvedHalalas: null,
  rework: false,
  ...over,
})

/** Fixture A: the insurance estimate. */
const insuranceLines = (): VersionLineFacts[] => [
  L({ unitHalalas: sar(1850) }), // 1 part
  L({ unitHalalas: sar(1420) }), // 2 part
  L({ qty: 4, unitHalalas: sar(150) }), // 3 labour 4 x 150.00
  L({ unitHalalas: sar(900) }), // 4 paint
  L({ unitHalalas: sar(380) }), // 5 part
  L({ qty: 2.5, unitHalalas: sar(140) }), // 6 labour 2.5 x 140.00
]

describe('fixture A: insurance estimate totals, to the halala', () => {
  it('requested side is 5,500.00 + VAT 825.00 = 6,325.00 before any decision', () => {
    const t = computeVersionTotals(insuranceLines())
    expect(t.requested).toEqual({ subtotalHalalas: 550_000, vatHalalas: 82_500, totalHalalas: 632_500 })
    // pending contributes 0 to the approved side
    expect(t.approved).toEqual({ subtotalHalalas: 0, vatHalalas: 0, totalHalalas: 0 })
  })

  it('line 2 adjusted to 1,280.00 and line 5 rejected gives 4,980.00 + 747.00 = 5,727.00', () => {
    const lines = insuranceLines().map((l, i) => {
      if (i === 1) return { ...l, decision: 'adjusted' as const, approvedHalalas: sar(1280) }
      if (i === 4) return { ...l, decision: 'rejected' as const }
      return { ...l, decision: 'approved' as const }
    })
    const t = computeVersionTotals(lines)
    expect(t.requested).toEqual({ subtotalHalalas: 550_000, vatHalalas: 82_500, totalHalalas: 632_500 })
    expect(t.approved).toEqual({ subtotalHalalas: 498_000, vatHalalas: 74_700, totalHalalas: 572_700 })
  })

  it('the decimal quantity 2.5 h is exact: 2.5 x 140.00 = 350.00', () => {
    const t = computeVersionTotals([L({ qty: 2.5, unitHalalas: sar(140), decision: 'approved' })])
    expect(t.approved.subtotalHalalas).toBe(35_000)
    expect(t.approved.vatHalalas).toBe(5_250)
  })

  it('an adjusted line is billed as one unit of the approved amount, whatever its qty', () => {
    const t = computeVersionTotals([L({ qty: 4, unitHalalas: sar(150), decision: 'adjusted', approvedHalalas: sar(500) })])
    expect(t.requested.subtotalHalalas).toBe(60_000)
    expect(t.approved.subtotalHalalas).toBe(50_000)
  })

  it('a rework line contributes 0 to requested and approved, at any price or decision', () => {
    const base = insuranceLines().map((l) => ({ ...l, decision: 'approved' as const }))
    const withRework = [...base, L({ unitHalalas: 999_999, decision: 'approved', rework: true }), L({ qty: 3, unitHalalas: 5, decision: 'pending', rework: true })]
    expect(computeVersionTotals(withRework)).toEqual(computeVersionTotals(base))
    expect(billableLineInputs(withRework)).toHaveLength(base.length)
  })

  it('billableLineInputs keeps approved lines whole, adjusted at the approved amount, and drops pending, rejected and rework', () => {
    const lines = [
      L({ qty: 2, unitHalalas: 1000, decision: 'approved' }),
      L({ qty: 2, unitHalalas: 1000, decision: 'adjusted', approvedHalalas: 1500 }),
      L({ decision: 'pending', unitHalalas: 1 }),
      L({ decision: 'rejected', unitHalalas: 1 }),
      L({ decision: 'approved', unitHalalas: 1, rework: true }),
      // an adjusted line that lost its amount is not billable (no guessing)
      L({ decision: 'adjusted', approvedHalalas: null, unitHalalas: 7 }),
    ]
    expect(billableLineInputs(lines).map((b) => b.input)).toEqual([
      { qty: 2, unitPriceHalalas: 1000 },
      { qty: 1, unitPriceHalalas: 1500 },
    ])
  })

  it('does not clamp an adjusted amount above the request: the pure rule trusts it, so the server must refuse it', () => {
    // Actual behaviour of computeVersionTotals: approved exceeds requested.
    // (The server refuses this input with a 422; see server/tests/job-core-wave1.test.ts.)
    const t = computeVersionTotals([L({ unitHalalas: 10_000, decision: 'adjusted', approvedHalalas: 25_000 })])
    expect(t.requested.subtotalHalalas).toBe(10_000)
    expect(t.approved.subtotalHalalas).toBe(25_000)
  })
})

describe('fixture B: parts approval', () => {
  it('1,605.00 + VAT 240.75 = 1,845.75', () => {
    const t = computeVersionTotals([
      L({ unitHalalas: sar(1000), decision: 'approved' }),
      L({ unitHalalas: sar(500), decision: 'approved' }),
      L({ unitHalalas: sar(105), decision: 'approved' }),
    ])
    expect(t.approved).toEqual({ subtotalHalalas: 160_500, vatHalalas: 24_075, totalHalalas: 184_575 })
    expect(t.requested).toEqual(t.approved)
  })

  it('rounds a half halala up once at the subtotal: 15% of 0.10 SAR is 1.5 halalas, billed as 2', () => {
    const t = computeVersionTotals([L({ unitHalalas: 10, decision: 'approved' })])
    expect(t.approved).toEqual({ subtotalHalalas: 10, vatHalalas: 2, totalHalalas: 12 })
  })

  it('rounds VAT on the sum, not per line: three lines of 10 halalas carry 5 halalas VAT, not 6', () => {
    const lines = [10, 10, 10].map((u) => L({ unitHalalas: u, decision: 'approved' }))
    expect(computeVersionTotals(lines).approved).toEqual({ subtotalHalalas: 30, vatHalalas: 5, totalHalalas: 35 })
  })

  it.each([
    [100_001, 15_000], // 15000.15 down
    [100_004, 15_001], // 15000.6 up
    [110, 17], // 16.5 up
    [30, 5], // 4.5 up
    [0, 0],
  ])('VAT of a %i halala subtotal is %i halalas', (subtotal, vat) => {
    const t = computeVersionTotals([L({ unitHalalas: subtotal, decision: 'approved' })])
    expect(t.approved.vatHalalas).toBe(vat)
    expect(t.approved.totalHalalas).toBe(subtotal + vat)
  })
})

describe('shouldAutoApprove matrix: payer x supplementary x limit', () => {
  const payers: PayerType[] = ['fleet', 'retail', 'insurance']
  const limit = 100_000
  const limits: [string, number | null, number][] = [
    ['null limit', null, 1],
    ['below the limit', limit, limit - 1],
    ['equal to the limit', limit, limit],
    ['above the limit', limit, limit + 1],
  ]
  const rows = payers.flatMap((payerType) =>
    [false, true].flatMap((supplementary) =>
      limits.map(([label, autoApprovalLimitHalalas, totalInclVatHalalas]) => ({
        payerType,
        supplementary,
        label,
        autoApprovalLimitHalalas,
        totalInclVatHalalas,
        // only a fleet, non-supplementary version with a limit and a total at or under it
        expected:
          payerType === 'fleet' &&
          !supplementary &&
          autoApprovalLimitHalalas !== null &&
          totalInclVatHalalas <= autoApprovalLimitHalalas,
      })),
    ),
  )

  it('covers all 24 combinations', () => expect(rows).toHaveLength(24))

  it.each(rows)('$payerType supplementary=$supplementary $label -> $expected', ({ label: _l, expected, ...args }) => {
    expect(shouldAutoApprove(args)).toBe(expected)
  })

  it('approves exactly the fleet / not supplementary / below or equal rows, and nothing else', () => {
    expect(rows.filter((r) => r.expected).map((r) => `${r.payerType}:${r.supplementary}:${r.label}`)).toEqual([
      'fleet:false:below the limit',
      'fleet:false:equal to the limit',
    ])
  })

  it('a zero limit still approves a zero total and nothing above it', () => {
    const base = { payerType: 'fleet' as const, supplementary: false, autoApprovalLimitHalalas: 0 }
    expect(shouldAutoApprove({ ...base, totalInclVatHalalas: 0 })).toBe(true)
    expect(shouldAutoApprove({ ...base, totalInclVatHalalas: 1 })).toBe(false)
  })
})

describe('QC: six items, all six every round', () => {
  const allPass = (): Record<QcItemKey, { pass: boolean }> =>
    Object.fromEntries(QC_ITEM_KEYS.map((k) => [k, { pass: true }])) as Record<QcItemKey, { pass: boolean }>
  const itemsBody = (fail: readonly QcItemKey[] = []) =>
    QC_ITEM_KEYS.map((key) => (fail.includes(key) ? { key, pass: false, reason: 'Needs rework' } : { key, pass: true }))

  it('has exactly six items', () => expect(QC_ITEM_KEYS).toHaveLength(6))

  it('passes 6/6', () => {
    expect(qcRoundPassed(allPass())).toBe(true)
    expect(qcRoundBody.safeParse({ items: itemsBody() }).success).toBe(true)
  })

  it.each(QC_ITEM_KEYS.map((k) => [k]))('failing only %s means the round is not passed and the next round re-checks all six', (key) => {
    expect(qcRoundPassed({ ...allPass(), [key]: { pass: false } })).toBe(false)
    expect([...qcItemsForNextRound()].sort()).toEqual([...QC_ITEM_KEYS].sort())
    expect(qcRoundBody.safeParse({ items: itemsBody([key]) }).success).toBe(true)
  })

  it('a missing item is not a pass, for every item', () => {
    for (const key of QC_ITEM_KEYS) {
      const items = allPass() as Partial<Record<QcItemKey, { pass: boolean }>>
      delete items[key]
      expect(qcRoundPassed(items), key).toBe(false)
    }
  })

  it('only pass === true counts; a truthy non-boolean does not', () => {
    expect(qcRoundPassed({ ...allPass(), road_test: { pass: 'yes' as unknown as boolean } })).toBe(false)
  })

  it.each(QC_ITEM_KEYS.map((k) => [k]))('a fail on %s with no reason is refused, as is a blank reason', (key) => {
    const body = (reason?: string) => ({
      items: QC_ITEM_KEYS.map((k) => (k === key ? { key: k, pass: false, ...(reason === undefined ? {} : { reason }) } : { key: k, pass: true })),
    })
    expect(qcRoundBody.safeParse(body()).success).toBe(false)
    expect(qcRoundBody.safeParse(body('')).success).toBe(false)
    expect(qcRoundBody.safeParse(body('   ')).success).toBe(false)
    expect(qcRoundBody.safeParse(body('Weeping seal')).success).toBe(true)
  })

  it('rejects an unknown key, five items, seven items, a repeated key and extra fields', () => {
    const six = itemsBody()
    expect(qcRoundBody.safeParse({ items: [{ key: 'tyre_pressure', pass: true }, ...six.slice(1)] }).success).toBe(false)
    expect(qcRoundBody.safeParse({ items: six.slice(0, 5) }).success).toBe(false)
    expect(qcRoundBody.safeParse({ items: [...six, { key: 'road_test', pass: true }] }).success).toBe(false)
    expect(qcRoundBody.safeParse({ items: [six[0], six[0], ...six.slice(2)] }).success).toBe(false)
    expect(qcRoundBody.safeParse({ items: six, extra: 1 }).success).toBe(false)
    expect(qcRoundBody.safeParse({ items: [{ ...six[0], foo: 1 }, ...six.slice(1)] }).success).toBe(false)
  })

  it('refuses rework lines on a round that passed, accepts them on a failed one', () => {
    const rework = [{ type: 'labour', description: 'Re-seat caliper', qty: 1 }]
    expect(qcRoundBody.safeParse({ items: itemsBody(), rework }).success).toBe(false)
    expect(qcRoundBody.safeParse({ items: itemsBody(['no_leaks']), rework }).success).toBe(true)
  })

  it('a rework line takes no price: unit amounts are not accepted', () => {
    const rework = [{ type: 'labour', description: 'Re-seat caliper', qty: 1, unitHalalas: 5000 }]
    expect(qcRoundBody.safeParse({ items: itemsBody(['no_leaks']), rework }).success).toBe(false)
  })
})

describe('release gate: each check failing alone', () => {
  const ok = {
    lines: [
      { decision: 'approved' as const, rework: false },
      { decision: 'adjusted' as const, rework: false },
    ],
    latestQcRound: { passed: true, roundNo: 2 },
    partsOutstanding: 0,
    partsMismatched: 0,
  }
  const failing = (key: string, facts: Parameters<typeof releaseGate>[0]) => {
    const r = releaseGate(facts)
    expect(r.canRelease, key).toBe(false)
    expect(r.checks.filter((c) => !c.ok).map((c) => c.key), key).toEqual([key])
    const blocked = r.checks.find((c) => c.key === key)!
    expect(blocked.blockingReason, key).toBeTruthy()
    expect(blocked.blockingReasonAr, key).toBeTruthy()
    for (const c of r.checks.filter((c) => c.ok)) {
      expect(c.blockingReason).toBeNull()
      expect(c.blockingReasonAr).toBeNull()
    }
  }

  it('exposes the three stable check keys, in order', () => {
    expect(Object.values(RELEASE_CHECK_KEYS)).toEqual(['lines_decided', 'qc_passed', 'parts_issued'])
    expect(releaseGate(ok).checks.map((c) => c.key)).toEqual(['lines_decided', 'qc_passed', 'parts_issued'])
  })

  it('releases when everything is in order', () => {
    const r = releaseGate(ok)
    expect(r.canRelease).toBe(true)
    expect(r.checks.every((c) => c.ok)).toBe(true)
  })

  it('lines_decided alone blocks, with the count in both languages', () => {
    failing(RELEASE_CHECK_KEYS.linesDecided, { ...ok, lines: [...ok.lines, { decision: 'pending', rework: false }, { decision: 'pending', rework: false }] })
    const r = releaseGate({ ...ok, lines: [{ decision: 'pending', rework: false }, { decision: 'pending', rework: false }] })
    expect(r.checks[0]!.blockingReason).toContain('2')
    expect(r.checks[0]!.blockingReasonAr).toContain('2')
  })

  it('qc_passed alone blocks for a failed round and for no round', () => {
    failing(RELEASE_CHECK_KEYS.qcPassed, { ...ok, latestQcRound: { passed: false, roundNo: 1 } })
    failing(RELEASE_CHECK_KEYS.qcPassed, { ...ok, latestQcRound: null })
  })

  it('parts_issued alone blocks for outstanding and for mismatched parts', () => {
    failing(RELEASE_CHECK_KEYS.partsIssued, { ...ok, partsOutstanding: 1 })
    failing(RELEASE_CHECK_KEYS.partsIssued, { ...ok, partsMismatched: 1 })
  })

  it('an extra payer check that fails blocks, and its reasons are carried through', () => {
    failing('insurer_authorisation', {
      ...ok,
      payerChecks: [{ key: 'insurer_authorisation', ok: false, blockingReason: 'No insurer authorisation', blockingReasonAr: 'لا يوجد تفويض من شركة التأمين' }],
    })
  })

  it('a payer check that passes does not block', () => {
    const r = releaseGate({ ...ok, payerChecks: [{ key: 'fleet_hold', ok: true, blockingReason: null, blockingReasonAr: null }] })
    expect(r.canRelease).toBe(true)
  })

  it('pending rework lines never block, rejected lines are decided', () => {
    const r = releaseGate({ ...ok, lines: [...ok.lines, { decision: 'pending', rework: true }, { decision: 'rejected', rework: false }] })
    expect(r.canRelease).toBe(true)
  })

  it('a card with no lines at all passes lines_decided (nothing is waiting)', () => {
    expect(releaseGate({ ...ok, lines: [] }).checks[0]!.ok).toBe(true)
  })

  it('every check can fail together and canRelease is still false with all three reasons', () => {
    const r = releaseGate({ lines: [{ decision: 'pending', rework: false }], latestQcRound: null, partsOutstanding: 2, partsMismatched: 0 })
    expect(r.canRelease).toBe(false)
    expect(r.checks.filter((c) => !c.ok)).toHaveLength(3)
  })
})
