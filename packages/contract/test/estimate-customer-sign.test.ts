import { describe, expect, it } from 'vitest'
import { estimateCustomerSign, estimateCustomerSignResult } from '../src'

/** A well-formed ULID for the challenge `verify-approval-otp` verified. */
const CHALLENGE = `01JE0TPC0DE${'0'.repeat(14)}X`

/** The signed-in customer signature — sign, then code, then approve. The body
 *  carries both halves of the act (the code that proved the phone, and the
 *  signature itself) or the server has nothing worth recording. */
describe('estimate customer sign contract', () => {
  const shown = { version: 3, totalHalalas: 98_900 }
  const drawn = {
    challengeId: CHALLENGE,
    ...shown,
    signatureShape: 'drawn',
    signatureSvgPath: 'M4 20 C 10 4, 18 30, 28 8',
  }
  const typed = { challengeId: CHALLENGE, ...shown, signatureShape: 'typed', fullName: 'Ahmed Al-Rashid', consent: true }

  it('accepts either signature surface beside the verified challenge', () => {
    expect(estimateCustomerSign.parse(drawn)).toEqual(drawn)
    expect(estimateCustomerSign.parse(typed)).toEqual(typed)
  })

  it('refuses a verified challenge that has no signature behind it', () => {
    /* The point of the route: a code on its own signs nothing. */
    expect(estimateCustomerSign.safeParse({ challengeId: CHALLENGE, ...shown }).success).toBe(false)
    /* Drawn, with no path — or an empty one. */
    expect(estimateCustomerSign.safeParse({ challengeId: CHALLENGE, ...shown, signatureShape: 'drawn' }).success).toBe(false)
    expect(estimateCustomerSign.safeParse({ ...drawn, signatureSvgPath: '' }).success).toBe(false)
    /* Typed: a name without the consent tick, a tick without a name. */
    expect(
      estimateCustomerSign.safeParse({ challengeId: CHALLENGE, ...shown, signatureShape: 'typed', fullName: 'Ahmed' })
        .success,
    ).toBe(false)
    expect(estimateCustomerSign.safeParse({ ...typed, consent: false }).success).toBe(false)
    expect(
      estimateCustomerSign.safeParse({ challengeId: CHALLENGE, ...shown, signatureShape: 'typed', consent: true }).success,
    ).toBe(false)
  })

  it('refuses a signature that does not say which version and total the customer saw', () => {
    expect(estimateCustomerSign.safeParse({ ...drawn, version: undefined }).success).toBe(false)
    expect(estimateCustomerSign.safeParse({ ...drawn, totalHalalas: undefined }).success).toBe(false)
  })

  it('names the signature as the missing field, so a screen can point at it', () => {
    const verdict = estimateCustomerSign.safeParse({ ...typed, consent: undefined })
    expect(verdict.success).toBe(false)
    if (verdict.success) return
    expect(verdict.error.issues[0]?.path).toEqual(['signatureShape'])
    expect(verdict.error.issues[0]?.message).toBe('A signature is required.')
  })

  it("refuses a challenge id that is not a ULID, and fields that are not this route's to take", () => {
    expect(estimateCustomerSign.safeParse({ ...drawn, challengeId: 'c1' }).success).toBe(false)
    /* Declining, or picking lines, is the link page's decision. */
    expect(estimateCustomerSign.safeParse({ ...drawn, action: 'reject' }).success).toBe(false)
    expect(estimateCustomerSign.safeParse({ ...drawn, acceptedLineIds: [] }).success).toBe(false)
  })

  it('bounds the drawn path and the typed name', () => {
    expect(estimateCustomerSign.safeParse({ ...drawn, signatureSvgPath: 'M'.repeat(8_001) }).success).toBe(false)
    expect(estimateCustomerSign.safeParse({ ...typed, fullName: 'A'.repeat(201) }).success).toBe(false)
    expect(estimateCustomerSign.safeParse({ ...typed, fullName: '   ' }).success).toBe(false)
  })

  it('describes the result: signed, when, under which challenge, and a status it did not move', () => {
    const result = {
      signed: true,
      challengeId: CHALLENGE,
      customerSignedAt: '2026-12-07T10:15:00.000Z',
      estimateStatus: 'sent',
      evidenceId: `01JE0TPEV1DENCE${'0'.repeat(10)}X`,
    }
    expect(estimateCustomerSignResult.parse(result)).toEqual(result)
    expect(estimateCustomerSignResult.safeParse({ ...result, signed: false }).success).toBe(false)
    /* "signed" is not an estimate status; the signature leaves `sent` alone. */
    expect(estimateCustomerSignResult.safeParse({ ...result, estimateStatus: 'signed' }).success).toBe(false)
  })
})
