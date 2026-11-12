import { describe, expect, it } from 'vitest'
import { JOB_STAGE_TRANSITIONS } from '../src/entities/jobCard'
import { ORG_DECISIONS } from '../src/entities/org-decisions'
import {
  NO_STAGE_GATE_FACTS,
  STAGE_GATE_DECISIONS,
  checkStageGates,
  checkStageTransition,
  mayCloseJobByHand,
  type StageGatePolicy,
} from '../src/rules/workshop'

/** The workshop flow's stage gates (phase 2), judged without a database. */
const ALL_ON: StageGatePolicy = {
  findingsReviewed: true,
  customerApproval: true,
  workDone: true,
  invoiceIssued: true,
  paidAndSignedOff: true,
  qcRecorded: true,
}
const ALL_OFF: StageGatePolicy = {
  findingsReviewed: false,
  customerApproval: false,
  workDone: false,
  invoiceIssued: false,
  paidAndSignedOff: false,
  qcRecorded: false,
}
const facts = (over: Partial<typeof NO_STAGE_GATE_FACTS>) => ({ ...NO_STAGE_GATE_FACTS, ...over })

describe('checkStageGates', () => {
  it('holds inspection while a finding waits on a supervisor check', () => {
    expect(checkStageGates('inspection', 'estimate', ALL_ON, facts({ findingsAwaitingCheck: 2 }))?.field).toBe('findingsReviewed')
    expect(checkStageGates('inspection', 'estimate', ALL_ON, facts({}))).toBeNull()
  })

  it('starts repair only on an estimate the shop approved and the customer signed', () => {
    expect(checkStageGates('estimate', 'repair', ALL_ON, facts({}))?.field).toBe('customerApproval')
    expect(checkStageGates('estimate', 'repair', ALL_ON, facts({ approvedAndSigned: true }))).toBeNull()
    // Going back to inspection is never gated.
    expect(checkStageGates('estimate', 'inspection', ALL_ON, facts({}))).toBeNull()
  })

  it('holds repair while a supplementary estimate is still open', () => {
    const refused = checkStageGates('estimate', 'repair', ALL_ON, facts({ approvedAndSigned: true, openEstimates: 1 }))
    expect(refused?.field).toBe('customerApproval')
    expect(refused?.message).toMatch(/still open/)
  })

  it('sends work to quality check only once every approved line is done', () => {
    expect(checkStageGates('repair', 'qc', ALL_ON, facts({ linesNotDone: 2 }))?.message).toMatch(/2 approved line/)
    expect(checkStageGates('repair', 'qc', ALL_OFF, facts({ linesNotDone: 2 }))).toBeNull()
  })

  it('sends work to quality check only with no live timer and no open hold', () => {
    expect(checkStageGates('repair', 'qc', ALL_ON, facts({ liveTimers: 1 }))?.message).toMatch(/timer/)
    expect(checkStageGates('repair', 'qc', ALL_ON, facts({ openHolds: 1 }))?.message).toMatch(/hold/)
    expect(checkStageGates('repair', 'qc', ALL_ON, facts({}))).toBeNull()
  })

  it('lets a card leave quality check only on a recorded result that matches the move', () => {
    expect(checkStageGates('qc', 'delivery', ALL_ON, facts({}))?.field).toBe('qcRecorded')
    expect(checkStageGates('qc', 'delivery', ALL_ON, facts({ latestQc: 'return' }))?.field).toBe('qcRecorded')
    expect(checkStageGates('qc', 'delivery', ALL_ON, facts({ latestQc: 'pass' }))).toBeNull()
    expect(checkStageGates('qc', 'repair', ALL_ON, facts({ latestQc: 'pass' }))?.message).toMatch(/why/)
    expect(checkStageGates('qc', 'repair', ALL_ON, facts({ latestQc: 'return' }))).toBeNull()
  })

  it('marks a card invoiced only once an invoice is issued', () => {
    expect(checkStageGates('delivery', 'invoiced', ALL_ON, facts({}))?.field).toBe('invoiceIssued')
    expect(checkStageGates('delivery', 'invoiced', ALL_ON, facts({ issuedInvoices: 1, unpaidInvoices: 1 }))).toBeNull()
  })

  it('closes a card only when paid in full and signed off', () => {
    expect(checkStageGates('invoiced', 'closed', ALL_ON, facts({ signedOff: true }))?.message).toMatch(/paid/)
    expect(
      checkStageGates('invoiced', 'closed', ALL_ON, facts({ issuedInvoices: 1, unpaidInvoices: 1, signedOff: true }))?.message,
    ).toMatch(/paid/)
    expect(checkStageGates('invoiced', 'closed', ALL_ON, facts({ issuedInvoices: 1 }))?.message).toMatch(/signed off/)
    expect(checkStageGates('invoiced', 'closed', ALL_ON, facts({ issuedInvoices: 1, signedOff: true }))).toBeNull()
  })

  it('never fails a gate the garage switched off', () => {
    const edges: [Parameters<typeof checkStageGates>[0], Parameters<typeof checkStageGates>[1]][] = [
      ['inspection', 'estimate'],
      ['estimate', 'repair'],
      ['repair', 'qc'],
      ['delivery', 'invoiced'],
      ['invoiced', 'closed'],
      ['qc', 'delivery'],
      ['qc', 'repair'],
    ]
    for (const [from, to] of edges) {
      expect(checkStageGates(from, to, ALL_OFF, facts({ findingsAwaitingCheck: 3, liveTimers: 1, openHolds: 1 }))).toBeNull()
    }
  })

  it('names a catalogued org decision for every gate', () => {
    for (const key of Object.values(STAGE_GATE_DECISIONS)) {
      expect(ORG_DECISIONS[key], key).toBeDefined()
    }
  })
})

describe('repair → estimate', () => {
  it('is a legal edge, for work found mid-repair', () => {
    expect(JOB_STAGE_TRANSITIONS.repair).toContain('estimate')
    expect(checkStageTransition('repair', 'estimate')).toBeNull()
  })
})

describe('closing a job card by hand', () => {
  it('is for advisors, managers and the owner — not the QC inspector or the technician', () => {
    expect(['owner', 'manager', 'advisor'].every((role) => mayCloseJobByHand(role as 'owner'))).toBe(true)
    expect(mayCloseJobByHand('qc')).toBe(false)
    expect(mayCloseJobByHand('technician')).toBe(false)
  })
})
