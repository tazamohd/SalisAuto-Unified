import { describe, expect, it } from 'vitest'
import {
  ESTIMATE_STATUS_TRANSITIONS,
  estimateMayApprove as contractMayApprove,
  estimateMayEdit as contractMayEdit,
  estimateMayReject as contractMayReject,
  estimateStatus,
} from '@contract'
import {
  estimateMayApprove,
  estimateMayEdit,
  estimateMayReject,
} from '@/screens/workshop/estimate-eligibility'
import { ESTIMATES } from '@/data/generated/tables'

/** Which estimate states staff may decide (SAL-D2, product decision
 *  2026-12-19, reversing the earlier sent-only SAL-11 rule).
 *
 *  A draft or a sent estimate may be approved or declined. An expired one
 *  may be declined, never approved. Both decisions are final.
 *
 *  The app does not depend on `@salis/contract`, so the rule is transcribed
 *  into `screens/workshop/estimate-eligibility.ts`. This file is what holds
 *  the copy to the contract. */

const EVERY_STATUS = estimateStatus.options

describe('the app copy agrees with the contract (SAL-D2)', () => {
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

describe('editing an estimate (BOARD-010)', () => {
  it('is over once it is settled or the customer has signed, in the app as in the contract', () => {
    for (const status of EVERY_STATUS) {
      const open = status !== 'approved' && status !== 'rejected'
      expect(estimateMayEdit({ status, customerSignedAt: null }), status).toBe(open)
      expect(contractMayEdit({ status, customerSignedAt: null }), status).toBe(open)
      for (const mayEdit of [estimateMayEdit, contractMayEdit]) {
        expect(mayEdit({ status, customerSignedAt: '2026-10-30T08:00:00Z' }), `signed ${status}`).toBe(false)
      }
    }
  })
})

describe('the eligibility rule', () => {
  it('approves a draft or a sent estimate, and nothing else', () => {
    expect(estimateMayApprove('draft')).toBe(true)
    expect(estimateMayApprove('sent')).toBe(true)
    for (const status of ['approved', 'rejected', 'expired']) {
      expect(estimateMayApprove(status), status).toBe(false)
    }
  })

  it('declines a draft, sent or expired estimate, and nothing else', () => {
    for (const status of ['draft', 'sent', 'expired']) {
      expect(estimateMayReject(status), status).toBe(true)
    }
    for (const status of ['approved', 'rejected']) {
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
    expect(approvable).toEqual(['draft', 'sent'])
    for (const status of EVERY_STATUS) {
      expect(estimateMayApprove(status), status).toBe(approvable.includes(status))
    }
  })
})

describe('the fixture estimates (SAL-D2)', () => {
  it('carries a draft and a sent estimate to prove the case exists', () => {
    expect(ESTIMATES.some((row) => row.status === 'draft')).toBe(true)
    expect(ESTIMATES.some((row) => row.status === 'sent')).toBe(true)
  })

  it('makes both a draft and a sent estimate actionable', () => {
    const draft = ESTIMATES.find((row) => row.status === 'draft')!
    const sent = ESTIMATES.find((row) => row.status === 'sent')!
    expect(estimateMayApprove(draft.status)).toBe(true)
    expect(estimateMayReject(draft.status)).toBe(true)
    expect(estimateMayApprove(sent.status)).toBe(true)
    expect(estimateMayReject(sent.status)).toBe(true)
  })
})
