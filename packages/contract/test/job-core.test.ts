import { describe, expect, it } from 'vitest'
import { QC_ITEM_KEYS, jobPayerBody, lineDecisionInput, qcRoundBody } from '../src'
import { computeVersionTotals, qcItemsForNextRound, qcRoundPassed, releaseGate, shouldAutoApprove } from '../src/rules'

const line = (over: Partial<Parameters<typeof computeVersionTotals>[0][number]> = {}) => ({
  qty: 1,
  unitHalalas: 10_000,
  decision: 'approved' as const,
  approvedHalalas: null,
  rework: false,
  ...over,
})

describe('computeVersionTotals', () => {
  it('computes requested and approved with VAT 15% apart', () => {
    const t = computeVersionTotals([line(), line({ qty: 2, unitHalalas: 5_000, decision: 'pending' })])
    expect(t.requested).toEqual({ subtotalHalalas: 20_000, vatHalalas: 3_000, totalHalalas: 23_000 })
    expect(t.approved).toEqual({ subtotalHalalas: 10_000, vatHalalas: 1_500, totalHalalas: 11_500 })
  })

  it('counts rework as zero on both sides and rejected as zero approved', () => {
    const t = computeVersionTotals([
      line({ rework: true, unitHalalas: 99_999 }),
      line({ decision: 'rejected', unitHalalas: 4_000 }),
    ])
    expect(t.requested.subtotalHalalas).toBe(4_000)
    expect(t.approved).toEqual({ subtotalHalalas: 0, vatHalalas: 0, totalHalalas: 0 })
  })

  it('uses the approved amount for an adjusted line', () => {
    const t = computeVersionTotals([line({ decision: 'adjusted', approvedHalalas: 7_000, qty: 2 })])
    expect(t.requested.subtotalHalalas).toBe(20_000)
    expect(t.approved).toEqual({ subtotalHalalas: 7_000, vatHalalas: 1_050, totalHalalas: 8_050 })
  })

  it('never lets an adjusted amount above the request count for more than was asked', () => {
    const t = computeVersionTotals([line({ decision: 'adjusted', approvedHalalas: 25_000, qty: 1 })])
    expect(t.requested.subtotalHalalas).toBe(10_000)
    expect(t.approved.subtotalHalalas).toBe(10_000)
  })
})

describe('qcRoundPassed', () => {
  const all = (pass: boolean) => Object.fromEntries(QC_ITEM_KEYS.map((k) => [k, { pass }]))

  it('passes only at 6/6', () => {
    expect(qcRoundPassed(all(true))).toBe(true)
    expect(qcRoundPassed({ ...all(true), no_leaks: { pass: false } })).toBe(false)
  })

  it('fails when an item is missing', () => {
    const five = all(true)
    delete five.road_test
    expect(qcRoundPassed(five)).toBe(false)
  })

  it('makes the next round re-check all six after a fail', () => {
    expect([...qcItemsForNextRound()]).toEqual([...QC_ITEM_KEYS])
  })

  it('refuses a round body with fewer than six items, a repeat, or a fail with no reason', () => {
    const items = QC_ITEM_KEYS.map((key) => ({ key, pass: true }))
    expect(qcRoundBody.safeParse({ items }).success).toBe(true)
    expect(qcRoundBody.safeParse({ items: items.slice(1) }).success).toBe(false)
    expect(qcRoundBody.safeParse({ items: [...items.slice(1), items[1]] }).success).toBe(false)
    expect(qcRoundBody.safeParse({ items: [{ key: 'road_test', pass: false }, ...items.slice(1)] }).success).toBe(false)
  })
})

describe('shouldAutoApprove', () => {
  const base = { payerType: 'fleet' as const, supplementary: false, totalInclVatHalalas: 100_000, autoApprovalLimitHalalas: 100_000 }
  it('approves a fleet version at or under the limit', () => {
    expect(shouldAutoApprove(base)).toBe(true)
  })
  it('never for a supplement, an unset limit, another payer, or over the limit', () => {
    expect(shouldAutoApprove({ ...base, supplementary: true })).toBe(false)
    expect(shouldAutoApprove({ ...base, autoApprovalLimitHalalas: null })).toBe(false)
    expect(shouldAutoApprove({ ...base, payerType: 'insurance' })).toBe(false)
    expect(shouldAutoApprove({ ...base, payerType: 'retail' })).toBe(false)
    expect(shouldAutoApprove({ ...base, totalInclVatHalalas: 100_001 })).toBe(false)
  })
})

describe('releaseGate', () => {
  const ok = {
    lines: [{ decision: 'approved' as const, rework: false }],
    latestQcRound: { passed: true, roundNo: 1 },
    partsOutstanding: 0,
    partsMismatched: 0,
  }
  it('releases when lines are decided, QC passed and parts issued', () => {
    expect(releaseGate(ok).canRelease).toBe(true)
  })
  it('ignores rework lines and treats rejected as decided', () => {
    const r = releaseGate({ ...ok, lines: [...ok.lines, { decision: 'pending', rework: true }, { decision: 'rejected', rework: false }] })
    expect(r.canRelease).toBe(true)
  })
  it('blocks on a pending line, a failed or missing round, and parts', () => {
    expect(releaseGate({ ...ok, lines: [{ decision: 'pending', rework: false }] }).canRelease).toBe(false)
    expect(releaseGate({ ...ok, latestQcRound: { passed: false, roundNo: 2 } }).canRelease).toBe(false)
    expect(releaseGate({ ...ok, latestQcRound: null }).canRelease).toBe(false)
    expect(releaseGate({ ...ok, partsOutstanding: 1 }).canRelease).toBe(false)
    const mismatch = releaseGate({ ...ok, partsMismatched: 1 })
    expect(mismatch.checks.find((c) => c.key === 'parts_issued')).toMatchObject({ ok: false })
    expect(mismatch.checks.find((c) => c.key === 'parts_issued')?.blockingReasonAr).toBeTruthy()
  })
  it('honours a payer check', () => {
    const r = releaseGate({ ...ok, payerChecks: [{ key: 'fleet_hold', ok: false, blockingReason: 'On hold', blockingReasonAr: 'موقوف' }] })
    expect(r.canRelease).toBe(false)
    expect(r.checks.map((c) => c.key)).toEqual(['lines_decided', 'qc_passed', 'parts_issued', 'fleet_hold'])
  })
})

describe('request shapes', () => {
  it('needs an amount and a reason for an adjusted line', () => {
    const id = '01JABCDEFGHJKMNPQRSTVWXYZ0'
    expect(lineDecisionInput.safeParse({ lineId: id, decision: 'adjusted', reason: 'x' }).success).toBe(false)
    expect(lineDecisionInput.safeParse({ lineId: id, decision: 'adjusted', approvedHalalas: 5, reason: 'x' }).success).toBe(true)
    expect(lineDecisionInput.safeParse({ lineId: id, decision: 'rejected' }).success).toBe(false)
    expect(lineDecisionInput.safeParse({ lineId: id, decision: 'approved' }).success).toBe(true)
  })
  it('makes a fleet or insurance payer name a partner', () => {
    expect(jobPayerBody.safeParse({ payerType: 'fleet', payerPartnerId: null }).success).toBe(false)
    expect(jobPayerBody.safeParse({ payerType: 'retail', payerPartnerId: null }).success).toBe(true)
  })
})
