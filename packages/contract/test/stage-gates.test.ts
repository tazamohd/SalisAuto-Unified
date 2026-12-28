import { describe, expect, it } from 'vitest'
import { JOB_STAGE_TRANSITIONS } from '../src/entities/jobCard'
import { INSPECTION_CHECKLIST, INSPECTION_POINT_COUNT } from '../src/entities/inspection-points'
import { ORG_DECISIONS } from '../src/entities/org-decisions'
import {
  NO_STAGE_GATE_FACTS,
  STAGE_GATE_DECISIONS,
  checkStageGates,
  checkJobCancellable,
  checkStageTransition,
  isWaivableStageGate,
  missingCheckInItems,
  missingInspectionPoints,
  mayCloseJobByHand,
  type StageGatePolicy,
} from '../src/rules/workshop'

/** The workshop flow's stage gates (phase 2), judged without a database. */
const ALL_ON: StageGatePolicy = {
  checkInComplete: true,
  inspectionComplete: true,
  findingsReviewed: true,
  customerApproval: true,
  workDone: true,
  invoiceIssued: true,
  paidAndSignedOff: true,
  qcRecorded: true,
}
const ALL_OFF: StageGatePolicy = {
  checkInComplete: false,
  inspectionComplete: false,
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

describe('a check-in and an inspection must be recorded before the card moves on', () => {
  const findings = INSPECTION_CHECKLIST.flatMap((c) => c.items.map((item) => ({ category: c.label as string, item: item as string })))

  it('needs the odometer, the fuel level and a complaint, and takes zero as a reading', () => {
    expect(missingCheckInItems({}).map((m) => m.en)).toEqual(['Odometer Reading', 'Fuel Level', "Customer's complaint"])
    expect(missingCheckInItems({ odometerKm: 0, fuelEighths: 0, complaint: 'Noise' })).toEqual([])
    expect(missingCheckInItems({ odometerKm: 0, fuelEighths: 0, reportedIssues: 'Noise', complaint: ' ' })).toEqual([])
    expect(missingCheckInItems({ odometerKm: 0, fuelEighths: 0, reportedIssues: ' ' })).toHaveLength(1)
  })

  it('names what is missing in both languages, and honours the switch', () => {
    const missing = facts({ checkInMissing: missingCheckInItems({ odometerKm: 5 }) })
    const refused = checkStageGates('checkin', 'inspection', ALL_ON, missing)
    expect(refused?.field).toBe('checkInComplete')
    expect(refused?.messages?.en).toContain('Fuel Level')
    expect(refused?.messages?.ar).toContain('مستوى الوقود')
    expect(checkStageGates('checkin', 'inspection', ALL_OFF, missing)).toBeNull()
  })

  it('counts distinct checklist points, not rows', () => {
    expect(INSPECTION_POINT_COUNT).toBe(21)
    expect(missingInspectionPoints(findings)).toEqual([])
    const repeated = Array.from({ length: 30 }, () => findings[0]!)
    expect(missingInspectionPoints(repeated)).toHaveLength(20)
    expect(missingInspectionPoints([{ category: 'Walkaround', item: 'Oil Level' }])).toHaveLength(21)
    expect(missingInspectionPoints([]).every((point) => /[\u0600-\u06FF]/.test(point.ar))).toBe(true)
  })

  it('judges what cannot be waived before what can', () => {
    const both = facts({ findingsAwaitingCheck: 1, inspectionMissing: missingInspectionPoints([]) })
    expect(checkStageGates('inspection', 'estimate', ALL_ON, both)?.field).toBe('findingsReviewed')
    expect(isWaivableStageGate('findingsReviewed')).toBe(false)
    expect(isWaivableStageGate('customerApproval')).toBe(false)
    expect(isWaivableStageGate('inspectionComplete')).toBe(true)
  })
})

describe('checkJobCancellable', () => {
  const clean = { stage: 'repair', status: 'in_progress', invoices: 0, payments: 0, issuedParts: 0, liveTimers: 0, signedEstimates: 0 }

  it('allows a card nothing was done on, up to repair', () => {
    for (const stage of ['checkin', 'inspection', 'estimate', 'repair']) {
      expect(checkJobCancellable({ ...clean, stage })).toBeNull()
    }
    for (const stage of ['qc', 'delivery', 'invoiced', 'closed']) {
      expect(checkJobCancellable({ ...clean, stage })?.field).toBe('stage')
    }
  })

  it('refuses each record that must be kept, naming it', () => {
    for (const field of ['invoices', 'payments', 'issuedParts', 'liveTimers', 'signedEstimates'] as const) {
      expect(checkJobCancellable({ ...clean, [field]: 1 })?.field).toBe(field)
    }
  })
})
