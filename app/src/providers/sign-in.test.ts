import { describe, expect, it } from 'vitest'
import { mfaTicketOf, withSecondFactor } from './sign-in'

/** A first factor — the password or the texted code — that the server answers
 *  with a ticket is a step towards a session, never a session and never a
 *  refusal a screen should show. */
describe('withSecondFactor', () => {
  it('turns the exchange’s second_factor answer into the ticket', () => {
    expect(
      withSecondFactor({ ok: false, message: 'A second factor is required.', code: 'second_factor', mfaToken: 't.k.n' }),
    ).toEqual({ ok: true, mfaRequired: true, mfaToken: 't.k.n' })
  })

  it('passes a session and an ordinary refusal through untouched', () => {
    const session = { ok: true as const, role: 'owner' as const, mustChangePassword: false }
    const refusal = { ok: false as const, message: 'That phone number or code is not correct.', code: 'unauthenticated' }
    expect(withSecondFactor(session)).toBe(session)
    expect(withSecondFactor(refusal)).toBe(refusal)
  })
})

describe('mfaTicketOf', () => {
  it('reads the ticket only from a body that says a second factor is owed', () => {
    expect(mfaTicketOf({ mfaRequired: true, mfaToken: 'abc', methods: ['totp'] })).toBe('abc')
    expect(mfaTicketOf({ accessToken: 'x', mfaToken: 'abc' })).toBeNull()
    expect(mfaTicketOf({ mfaRequired: true, mfaToken: '' })).toBeNull()
    expect(mfaTicketOf(null)).toBeNull()
  })
})
