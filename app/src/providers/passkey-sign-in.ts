/** The passkey sign-in exchange: the server's challenge, the device's
 *  assertion, the server's verification.
 *
 *  Three requests, and the middle one is the device's:
 *
 *    1. `POST /auth/biometric/challenge` — a challenge and the options the
 *       device answers. Username-less: no account is named, so the request
 *       says nothing about who exists.
 *    2. the device — `navigator.credentials.get`, which is the fingerprint
 *       or face check (`lib/passkeySignIn.ts`).
 *    3. `POST /auth/biometric/verify` — the assertion the device produced.
 *       The server verifies it against the stored credential and answers with
 *       the same token pair every other sign-in answers with.
 *
 *  A refusal and a failure are different things and are reported differently:
 *  a server refusal carries the server's code (`unauthenticated` for a
 *  passkey that does not verify, `external_dependency_unavailable` when
 *  WebAuthn is not configured on this deployment), while a device that will
 *  not take part is `cancelled` or `unsupported` and never reaches the
 *  server at all.
 *
 *  The transport is the provider's own `authFetch`, so the cookie
 *  transport and the CSRF header behave exactly as they do for the password
 *  sign-in beside it.
 */
import { API_URL } from '@/data/repository/active'
import { PasskeyDeviceError } from '@/lib/passkeyEnrolment'
import { requestPasskeyAssertion, type PasskeySignInChallenge } from '@/lib/passkeySignIn'
import { authFetch, errorCode, errorMessage } from './auth-fetch'
import type { TokenResponse } from './session-types'

/** What the passkey sign-in answers: a session, or a refusal. */
export type PasskeySignInOutcome =
  | { ok: true; tokens: TokenResponse }
  | { ok: false; message: string; code: string }

/** A server answer that is not a session, read the way the provider reads
 *  every other refusal: the envelope's code, or the code that fits a network
 *  that never answered. */
function refusal(
  result: { status: number; body: unknown },
  fallback: string,
): { ok: false; message: string; code: string } {
  if (result.status === 0) {
    return { ok: false, message: 'The server could not be reached.', code: 'network' }
  }
  return {
    ok: false,
    message: errorMessage(result.body, fallback),
    code: errorCode(result.body, 'unauthenticated'),
  }
}

export async function exchangePasskeyForSession(): Promise<PasskeySignInOutcome> {
  if (API_URL === '') {
    return {
      ok: false,
      message: 'This build has no API configured, so there is no account to sign in to.',
      code: 'unsupported',
    }
  }

  const challenged = await authFetch('/biometric/challenge', { method: 'POST', body: '{}' })
  if (!challenged.ok) {
    return refusal(challenged, 'That passkey could not be verified.')
  }
  const challenge = challenged.body as PasskeySignInChallenge

  let assertion
  try {
    assertion = await requestPasskeyAssertion(challenge)
  } catch (error) {
    if (error instanceof PasskeyDeviceError) {
      return {
        ok: false,
        message:
          error.reason === 'unsupported'
            ? 'This device or browser cannot use biometric sign-in.'
            : 'The passkey check did not complete.',
        code: error.reason,
      }
    }
    throw error
  }

  const verified = await authFetch('/biometric/verify', {
    method: 'POST',
    body: JSON.stringify({ challengeId: assertion.challengeId, response: assertion.response }),
  })
  if (!verified.ok) return refusal(verified, 'That passkey could not be verified.')

  return { ok: true, tokens: verified.body as TokenResponse }
}
