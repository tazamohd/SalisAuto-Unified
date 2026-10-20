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

/** W10: the reason codes the public screen offers are exactly the codes the
 *  contract accepts. A label change is free; a code the server would refuse is
 *  caught here rather than by a customer whose decline bounces. */
describe('the public screen offers only codes the contract accepts', () => {
  const OFFERED = ['cost', 'timing', 'second_opinion', 'not_urgent', 'trust', 'other'] as const

  it('accepts every code the decline panel can send', () => {
    for (const reasonCategory of OFFERED) {
      const result = approvalLinkSign.safeParse({
        ...base,
        action: 'reject',
        reason: 'Not this time',
        reasonCategory,
      })
      expect(result.success, reasonCategory).toBe(true)
    }
  })

  it('still refuses a code the contract does not know', () => {
    const result = approvalLinkSign.safeParse({
      ...base,
      action: 'reject',
      reason: 'Not this time',
      reasonCategory: 'no_such_code',
    })
    expect(result.success).toBe(false)
  })
})
