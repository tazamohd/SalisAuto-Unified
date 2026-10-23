import { describe, expect, it } from 'vitest'
import { approvalLinkSign } from '../../../packages/contract/src/entities/approval'

const base = {
  signatureShape: 'typed',
  fullName: 'Mohammed Hassan',
  consent: true,
  challengeId: '01JCHALLENGE0000000000000A',
} as const

/** CC-09 W10: a customer's public reject must carry both the free-text reason
 *  and a declined-job reason code, so the rejection cannot be recorded without
 *  a reason and the declined-jobs report can bucket it. */
describe('approvalLinkSign reject reason', () => {
  it('refuses a reject without a reason', () => {
    const result = approvalLinkSign.safeParse({ ...base, action: 'reject', reasonCategory: 'cost' })
    expect(result.success).toBe(false)
    expect(result.error?.issues.some((issue) => issue.path.includes('reason'))).toBe(true)
  })

  it('refuses a reject without a declined-job reason code', () => {
    const result = approvalLinkSign.safeParse({ ...base, action: 'reject', reason: 'Too late' })
    expect(result.success).toBe(false)
    expect(result.error?.issues.some((issue) => issue.path.includes('reasonCategory'))).toBe(true)
  })

  it('accepts a reject with both a reason and a reason code', () => {
    const result = approvalLinkSign.safeParse({
      ...base,
      action: 'reject',
      reason: 'Too late',
      reasonCategory: 'timing',
    })
    expect(result.success).toBe(true)
  })
})
