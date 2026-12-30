/** What any customer signature on an estimate has to pass, whichever way it is
 *  given: the estimate can still be accepted, and it is the one the customer
 *  was shown. Pure rules; the routes that call them are covered by
 *  `estimate-otp`, `customer-pin-passkey` and `estimate-sign-on-behalf`. */
import { describe, expect, it } from 'vitest'
import { ApiError } from '../src/http/errors'
import { assertAsShown, assertStillOpen } from '../src/modules/estimate-otp/signable-estimate'

const open = { status: 'sent' as const, validUntil: null, version: 3, totalHalalas: 98_900 }

function refusalOf(run: () => void): ApiError {
  try {
    run()
  } catch (error) {
    if (error instanceof ApiError) return error
    throw error
  }
  throw new Error('nothing was refused')
}

describe('an estimate that can still be accepted', () => {
  it.each(['draft', 'sent', 'approved'] as const)('lets a %s estimate be signed', (status) => {
    expect(() => assertStillOpen({ ...open, status })).not.toThrow()
  })

  it.each(['rejected', 'expired'] as const)('refuses a %s estimate, in both languages', (status) => {
    const refusal = refusalOf(() => assertStillOpen({ ...open, status }))
    expect(refusal.status).toBe(422)
    expect(refusal.messages?.ar).toBeTruthy()
  })

  it('refuses one past its validity date whatever its status says', () => {
    const refusal = refusalOf(() => assertStillOpen({ ...open, validUntil: new Date('2020-01-01T00:00:00Z') }))
    expect(refusal.status).toBe(422)
  })
})

describe('the estimate the customer was shown', () => {
  it('accepts the same version and total', () => {
    expect(() => assertAsShown({ version: 3, totalHalalas: 98_900 }, open)).not.toThrow()
  })

  it.each([
    ['a later version with the same total', { version: 2, totalHalalas: 98_900 }],
    ['a different total', { version: 3, totalHalalas: 50_000 }],
  ])('refuses %s with its own code, so a screen can tell it from a spent code', (_name, shown) => {
    const refusal = refusalOf(() => assertAsShown(shown, open))
    expect(refusal.status).toBe(409)
    expect(refusal.code).toBe('version_conflict')
    expect(refusal.messages?.ar).toBeTruthy()
  })
})
