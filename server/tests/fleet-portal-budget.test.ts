/** The fleet portal's money arithmetic, with no database: integer halalas,
 *  signed remainder, and the auto-approval threshold. */
import { describe, expect, it } from 'vitest'
import { fleetBudgetOf, fleetPortalDecisionBody, fleetPortalSettingsUpdate, fleetVehicleStateOf } from '@salis/contract'
import { daysOverdue, overAutoApprovalLimit } from '../src/modules/fleet-portal/fleet-portal.service'

describe('fleet budget arithmetic (halalas)', () => {
  it('commits spent + pending and leaves the signed remainder', () => {
    // SAR 13,305.50 spent, SAR 3,967.50 pending, SAR 30,000.00 budget.
    const budget = fleetBudgetOf(3_000_000, 1_330_550, 396_750)
    expect(budget.committedHalalas).toBe(1_727_300)
    expect(budget.remainingHalalas).toBe(1_272_700)
    expect(budget.overBudget).toBe(false)
  })

  it('goes negative rather than clamping when the fleet is over budget', () => {
    const budget = fleetBudgetOf(1_000_000, 900_000, 250_000)
    expect(budget.remainingHalalas).toBe(-150_000)
    expect(budget.overBudget).toBe(true)
  })

  it('is exactly at budget with nothing left, which is not over', () => {
    const budget = fleetBudgetOf(500_000, 300_000, 200_000)
    expect(budget.remainingHalalas).toBe(0)
    expect(budget.overBudget).toBe(false)
  })

  it('computes nothing from a budget that was never set', () => {
    const budget = fleetBudgetOf(null, 100, 50)
    expect(budget.remainingHalalas).toBeNull()
    expect(budget.overBudget).toBe(false)
    expect(budget.committedHalalas).toBe(150)
  })

  it('stays integer: no float ever enters the sum', () => {
    const budget = fleetBudgetOf(1_000_001, 333_333, 333_334)
    expect(Number.isInteger(budget.remainingHalalas)).toBe(true)
    expect(budget.remainingHalalas).toBe(333_334)
  })
})

describe('auto-approval limit', () => {
  it('needs a decision strictly above the limit', () => {
    expect(overAutoApprovalLimit(150_001, 150_000)).toBe(true)
    expect(overAutoApprovalLimit(150_000, 150_000)).toBe(false)
    expect(overAutoApprovalLimit(1, 150_000)).toBe(false)
  })

  it('treats no limit as nothing auto-approved', () => {
    expect(overAutoApprovalLimit(0, null)).toBe(true)
  })

  it('a limit of zero auto-approves nothing that costs anything', () => {
    expect(overAutoApprovalLimit(1, 0)).toBe(true)
    expect(overAutoApprovalLimit(0, 0)).toBe(false)
  })
})

describe('the contract', () => {
  it('refuses a question that asks nothing', () => {
    expect(fleetPortalDecisionBody.safeParse({ decision: 'ask' }).success).toBe(false)
    expect(fleetPortalDecisionBody.safeParse({ decision: 'ask', note: '   ' }).success).toBe(false)
    expect(fleetPortalDecisionBody.safeParse({ decision: 'ask', note: 'Which compressor?' }).success).toBe(true)
  })

  it('accepts approve and decline without a note, and refuses anything else', () => {
    expect(fleetPortalDecisionBody.safeParse({ decision: 'approve' }).success).toBe(true)
    expect(fleetPortalDecisionBody.safeParse({ decision: 'decline' }).success).toBe(true)
    expect(fleetPortalDecisionBody.safeParse({ decision: 'maybe' }).success).toBe(false)
  })

  it('takes money as integer halalas only and never a negative', () => {
    const base = { autoApprovalLimitHalalas: null, managerCustomerIds: [] }
    expect(fleetPortalSettingsUpdate.safeParse({ ...base, monthlyBudgetHalalas: 3_000_000 }).success).toBe(true)
    expect(fleetPortalSettingsUpdate.safeParse({ ...base, monthlyBudgetHalalas: 30000.5 }).success).toBe(false)
    expect(fleetPortalSettingsUpdate.safeParse({ ...base, monthlyBudgetHalalas: -1 }).success).toBe(false)
  })
})

describe('days overdue', () => {
  it('counts whole days past the due date, and none on or before it', () => {
    expect(daysOverdue('2026-12-22', '2026-12-30')).toBe(8)
    expect(daysOverdue('2026-12-30', '2026-12-30')).toBe(0)
    expect(daysOverdue('2027-01-02', '2026-12-30')).toBe(0)
  })
})

describe('where a car stands', () => {
  const state = (over: Partial<Parameters<typeof fleetVehicleStateOf>[0]>) =>
    fleetVehicleStateOf({ stage: 'estimate', waitingForParts: false, awaiting: 'none', latestDecision: null, ...over })

  it('puts what the manager owes before what the workshop is doing', () => {
    expect(state({ awaiting: 'decision', waitingForParts: true })).toBe('awaiting_approval')
    expect(state({ awaiting: 'question' })).toBe('question_open')
    expect(state({ waitingForParts: true })).toBe('waiting_parts')
  })

  it('is ready once the work is done, whatever paper is open', () => {
    expect(state({ stage: 'delivery', awaiting: 'decision' })).toBe('ready')
    expect(state({ stage: 'invoiced', latestDecision: 'declined' })).toBe('declined_ready')
  })

  it('shows a decline only while the work has not started', () => {
    expect(state({ latestDecision: 'declined' })).toBe('declined')
    expect(state({ stage: 'repair', latestDecision: 'declined' })).toBe('repair')
    expect(state({ stage: 'repair', latestDecision: 'approved' })).toBe('approved_in_repair')
  })

  it('otherwise names the stage', () => {
    for (const stage of ['checkin', 'inspection', 'estimate', 'qc'] as const) expect(state({ stage })).toBe(stage)
  })
})
