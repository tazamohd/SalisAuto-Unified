import { describe, expect, it } from 'vitest'
import {
  ESTIMATE_STATUS_TRANSITIONS,
  estimateMayApprove as contractMayApprove,
  estimateMayReject as contractMayReject,
  estimateStatus,
} from '@contract'
import {
  estimateMayApprove,
  estimateMayReject,
} from '@/screens/workshop/estimate-eligibility'
import { ESTIMATES } from '@/data/generated/tables'

/** Which estimate states may be decided (SAL-11).
 *
 *  A draft is not a quote yet — the customer has been asked to agree to
 *  nothing — so it may not be approved, and it is not work waiting on a
 *  signature. A sent quote is. An expired one may be declined, never
 *  approved. The server's own approvals queue already read the world this
 *  way: it selects `sent` estimates.
 *
 *  The app does not depend on `@salis/contract`, so the rule is transcribed
 *  into `screens/workshop/estimate-eligibility.ts`. This file is what holds
 *  the copy to the contract. */

const EVERY_STATUS = estimateStatus.options

describe('the app copy agrees with the contract (SAL-11)', () => {
  it('decides approve and reject identically for every status', () => {
    for (const status of EVERY_STATUS) {
      expect(estimateMayApprove(status), `approve ${status}`).toBe(contractMayApprove(status))
      expect(estimateMayReject(status), `reject ${status}`).toBe(contractMayReject(status))
    }
  })

  it('fails closed on a status the contract does not declare', () => {
    for (const status of ['not-a-status', '', 'SENT']) {
      expect(estimateMayApprove(status), status).toBe(contractMayApprove(status))
      expect(estimateMayReject(status), status).toBe(contractMayReject(status))
    }
  })
})

describe('the eligibility rule', () => {
  it('approves a sent estimate only', () => {
    expect(estimateMayApprove('sent')).toBe(true)
    for (const status of ['draft', 'approved', 'rejected', 'expired']) {
      expect(estimateMayApprove(status), status).toBe(false)
    }
  })

  it('declines a sent or expired estimate, and nothing else', () => {
    expect(estimateMayReject('sent')).toBe(true)
    expect(estimateMayReject('expired')).toBe(true)
    for (const status of ['draft', 'approved', 'rejected']) {
      expect(estimateMayReject(status), status).toBe(false)
    }
  })

  it('agrees with the lifecycle table it is derived from', () => {
    /* Approval is the move to `approved`, so the approvable states are
     * exactly the ones whose table lists it. The helper cannot drift from
     * the table without this failing. */
    const approvable = EVERY_STATUS.filter((status) =>
      (ESTIMATE_STATUS_TRANSITIONS[status] ?? []).includes('approved'),
    )
    expect(approvable).toEqual(['sent'])
    for (const status of EVERY_STATUS) {
      expect(estimateMayApprove(status), status).toBe(approvable.includes(status))
    }
  })
})

describe('the fixture estimates (SAL-11)', () => {
  it('carries a draft and a sent estimate to prove the case exists', () => {
    expect(ESTIMATES.some((row) => row.status === 'draft')).toBe(true)
    expect(ESTIMATES.some((row) => row.status === 'sent')).toBe(true)
  })

  it('makes a draft not actionable and a sent estimate actionable', () => {
    const draft = ESTIMATES.find((row) => row.status === 'draft')!
    const sent = ESTIMATES.find((row) => row.status === 'sent')!
    expect(estimateMayApprove(draft.status)).toBe(false)
    expect(estimateMayReject(draft.status)).toBe(false)
    expect(estimateMayApprove(sent.status)).toBe(true)
    expect(estimateMayReject(sent.status)).toBe(true)
  })
})
