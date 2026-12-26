/** A refusal to approve says why, in both languages. The screens show the
 *  server's reason only when it comes with an Arabic half; without one the
 *  approver was told their role was at fault, when the rule is that somebody
 *  else has to approve. */
import { describe, expect, it } from 'vitest'
import type { Principal } from '../src/db/tenant'
import { ApiError } from '../src/http/errors'
import { requireDifferentApprover } from '../src/security/permissions'
import { sodRefusal } from '../src/security/sod'

const approver = { userId: 'user-1', role: 'advisor' } as unknown as Principal

describe('approving something you raised yourself', () => {
  it('is refused with the reason in English and Arabic', () => {
    let refusal: unknown
    try {
      requireDifferentApprover(approver, 'user-1')
    } catch (error) {
      refusal = error
    }
    expect(refusal).toBeInstanceOf(ApiError)
    const { status, message, messages } = refusal as ApiError
    expect(status).toBe(403)
    expect(messages?.en).toBe(message)
    expect(message).toMatch(/cannot also approve/)
    expect(messages?.ar).toMatch(/[\u0600-\u06FF]/)
  })

  it('lets somebody else approve it', () => {
    expect(() => requireDifferentApprover(approver, 'user-2')).not.toThrow()
    expect(() => requireDifferentApprover(approver, null)).not.toThrow()
  })
})

describe('doing both halves of a segregated pair', () => {
  it.each([
    ['Pass quality check', 'job_card', 'Perform repair'],
    ['Issue stock', 'part', 'Adjust stock count'],
    ['Adjust stock count', 'part', 'Issue stock'],
  ])('refuses "%s" on a %s naming the other half, with no English left in the Arabic', (activity, entity, other) => {
    const { en, ar } = sodRefusal(activity, entity)
    expect(en).toContain(`you performed "${other}"`)
    expect(en).toContain(`may not also "${activity}"`)
    expect(ar).toMatch(/[\u0600-\u06FF]/)
    expect(ar).not.toMatch(/[A-Za-z]/)
  })
})
