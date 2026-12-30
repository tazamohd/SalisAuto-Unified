import { describe, expect, it } from 'vitest'
import {
  ESTIMATE_STATUS_TRANSITIONS,
  estimateMayApprove,
  estimateMayReject,
  estimateStatus,
} from '../src/entities/estimate'

/** Which estimate states staff may decide (SAL-D2, product decision
 *  2026-12-19, reversing the earlier sent-only SAL-11 rule).
 *
 *  A draft or a sent estimate may be approved or declined: the shop's
 *  approval authorises the spend, and the customer's agreement is recorded
 *  separately. An expired estimate may be declined but never approved: it
 *  is past the validity the customer was quoted. Both decisions are final. */

const EVERY_STATUS = estimateStatus.options

describe('estimate eligibility', () => {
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
    expect(approvable).toEqual(['draft', 'sent'])
    for (const status of EVERY_STATUS) {
      expect(estimateMayApprove(status), status).toBe(approvable.includes(status))
    }
  })

  it('lets a draft reach either decision directly', () => {
    /* The table is the server's enforcement: `assertTransition('estimate',
     * …)` reads it, so these entries are what the approve and reject routes
     * accept. */
    expect(ESTIMATE_STATUS_TRANSITIONS.draft).toContain('approved')
    expect(ESTIMATE_STATUS_TRANSITIONS.draft).toContain('rejected')
    expect(ESTIMATE_STATUS_TRANSITIONS.sent).toContain('approved')
    expect(ESTIMATE_STATUS_TRANSITIONS.expired).not.toContain('approved')
  })

  it('keeps both decisions final', () => {
    expect(ESTIMATE_STATUS_TRANSITIONS.approved).toEqual([])
    expect(ESTIMATE_STATUS_TRANSITIONS.rejected).toEqual([])
  })
})
