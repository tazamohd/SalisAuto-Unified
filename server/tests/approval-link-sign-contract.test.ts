/** CC-09 (W10): what the customer's public reject link must carry.
 *
 *  `POST /public/estimates/:token/sign` parses its body with
 *  `approvalLinkSign` before it touches the estimate, so these cases are the
 *  reject rule itself: a decline needs a reason in the customer's own words
 *  *and* one of the declined-job reason codes, because the route files a
 *  `declined_jobs` row per line under that code and
 *  `GET /reports/declined-jobs` groups the shop's lost revenue by it. A
 *  reject that arrived without one used to be reportable only as "other",
 *  which is the one answer that tells the shop nothing.
 *
 *  Pure schema cases, so they run without a database; the end-to-end decline
 *  against PostgreSQL is `customer-approval-flow.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import { approvalLinkSign, declinedJobReasonCategory } from '@salis/contract'

const SIGNED = {
  signatureShape: 'typed' as const,
  fullName: 'Fahad Al Otaibi',
  consent: true as const,
  challengeId: '01JB0000000000000000000000',
}

function parse(body: Record<string, unknown>) {
  return approvalLinkSign.safeParse(body)
}

/** The first issue's path, so a case can say *which* field refused. */
function fields(result: ReturnType<typeof parse>): string[] {
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'))
}

describe('a customer reject', () => {
  it('refuses a reject with no reason at all', () => {
    const result = parse({ ...SIGNED, action: 'reject' })
    expect(result.success).toBe(false)
    expect(fields(result)).toContain('reason')
  })

  it('refuses an empty reason', () => {
    const result = parse({ ...SIGNED, action: 'reject', reason: '', reasonCategory: 'cost' })
    expect(result.success).toBe(false)
    expect(fields(result)).toContain('reason')
  })

  it('refuses a reason with no reason code', () => {
    const result = parse({ ...SIGNED, action: 'reject', reason: 'Too expensive for now.' })
    expect(result.success).toBe(false)
    expect(fields(result)).toContain('reasonCategory')
  })

  it('refuses a code that is not one of the declined-job reasons', () => {
    const result = parse({
      ...SIGNED,
      action: 'reject',
      reason: 'Too expensive for now.',
      reasonCategory: 'too_expensive',
    })
    expect(result.success).toBe(false)
    expect(fields(result)).toContain('reasonCategory')
  })

  it('accepts every declined-job reason code', () => {
    for (const reasonCategory of declinedJobReasonCategory.options) {
      const result = parse({
        ...SIGNED,
        action: 'reject',
        reason: 'Will come back after payday.',
        reasonCategory,
      })
      expect(result.success, reasonCategory).toBe(true)
    }
  })

  /* The codes the public link offers are the staff decline codes, one list, so
   * a decline from an SMS and a decline at the counter land in the same row of
   * the declined-jobs report. */
  it('offers exactly the codes the staff decline route uses', () => {
    expect([...declinedJobReasonCategory.options]).toEqual([
      'cost',
      'timing',
      'second_opinion',
      'not_urgent',
      'trust',
      'other',
    ])
  })
})

describe('the other two answers', () => {
  it('requires a reason on request_changes, but no reason code', () => {
    expect(parse({ ...SIGNED, action: 'request_changes' }).success).toBe(false)
    expect(
      parse({ ...SIGNED, action: 'request_changes', reason: 'Please quote the tyres too.' }).success,
    ).toBe(true)
  })

  it('leaves approve alone — neither reason nor code', () => {
    expect(parse({ ...SIGNED, action: 'approve' }).success).toBe(true)
  })
})

describe('the signature is still required alongside the reason', () => {
  it('refuses a reject with a reason and no signature', () => {
    const result = parse({
      signatureShape: 'typed',
      challengeId: SIGNED.challengeId,
      action: 'reject',
      reason: 'Going to the dealer.',
      reasonCategory: 'second_opinion',
    })
    expect(result.success).toBe(false)
    expect(fields(result)).toContain('signatureShape')
  })

  it('accepts a drawn signature with a reason and a code', () => {
    const result = parse({
      signatureShape: 'drawn',
      signatureSvgPath: 'M0 0 L10 10',
      challengeId: SIGNED.challengeId,
      action: 'reject',
      reason: 'Not urgent this month.',
      reasonCategory: 'not_urgent',
    })
    expect(result.success).toBe(true)
  })
})
