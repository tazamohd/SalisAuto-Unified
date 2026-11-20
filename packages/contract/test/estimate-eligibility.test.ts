import { describe, expect, it } from 'vitest'
import {
  ESTIMATE_STATUS_TRANSITIONS,
  estimateMayApprove,
  estimateMayReject,
  estimateStatus,
} from '../src/entities/estimate'

/** Which estimate states may be decided (SAL-11).
 *
 *  A draft is not a quote yet: the customer has been asked to agree to
 *  nothing. So it may not be approved, and the approvals queue does not list
 *  it as work waiting on a signature — the server's queue has read it this
 *  way since it was written, and the contract now agrees with it.
 *
 *  A rejection is the customer saying no, so an expired estimate may still be
 *  declined. An expired estimate is never approved: it is past the validity
 *  the customer was quoted. */

const EVERY_STATUS = estimateStatus.options

describe('estimate eligibility', () => {
  it('approves a sent estimate only', () => {
    expect(estimateMayApprove('sent')).toBe(true)
    for (const status of EVERY_STATUS.filter((s) => s !== 'sent')) {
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

  it('fails closed on a status the table does not name', () => {
    for (const helper of [estimateMayApprove, estimateMayReject]) {
      expect(helper('not-a-status')).toBe(false)
      expect(helper('')).toBe(false)
    }
  })

  it('is derived from the lifecycle table, not declared beside it', () => {
    const approvable = EVERY_STATUS.filter((status) =>
      (ESTIMATE_STATUS_TRANSITIONS[status] ?? []).includes('approved'),
    )
    expect(approvable).toEqual(['sent'])
    for (const status of EVERY_STATUS) {
      expect(estimateMayApprove(status), status).toBe(approvable.includes(status))
    }
  })

  it('leaves the draft no way to reach a decision', () => {
    /* The table is the server's enforcement: `assertTransition('estimate',
     * …)` reads it, so a draft that cannot reach `approved` is a draft the
     * approve route refuses. */
    expect(ESTIMATE_STATUS_TRANSITIONS.draft).not.toContain('approved')
    expect(ESTIMATE_STATUS_TRANSITIONS.draft).not.toContain('rejected')
    expect(ESTIMATE_STATUS_TRANSITIONS.sent).toContain('approved')
  })

  it('keeps both decisions final', () => {
    expect(ESTIMATE_STATUS_TRANSITIONS.approved).toEqual([])
    expect(ESTIMATE_STATUS_TRANSITIONS.rejected).toEqual([])
  })
})
