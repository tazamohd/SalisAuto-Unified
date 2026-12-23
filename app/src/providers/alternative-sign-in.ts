/** Sign-in without a texted code: a passkey (any account that enrolled one,
 *  staff or customer) and a customer's PIN on a device trusted for it.
 *
 *  These answer the same token pair as `/auth/login`; the caller hands it to
 *  `useSession().adoptSession`, which stores it exactly as a password or code
 *  sign-in does. Nothing here opens a session by itself, and a refusal never
 *  says which part was wrong — the server answers one sentence for every cause
 *  and so does this module. */
import { API_URL } from '@/data/repository'
import { assertPasskey } from '@/lib/customerSigning'
import { PasskeyDeviceError } from '@/lib/passkeyEnrolment'
import { authFetch, errorCode, errorMessage } from './auth-fetch'
import type { SessionUser } from './SessionProvider'

export interface SignedInTokens {
  accessToken: string
  refreshToken?: string
  expiresIn: number
  user: SessionUser
}

export type AlternativeSignInResult =
  | { ok: true; tokens: SignedInTokens }
  | {
      ok: false
      /** `network`, `unsupported` (no API, or no WebAuthn in this browser),
       *  `cancelled` (the device step), `external_dependency_unavailable`
       *  (the deployment has no passkeys) or the server's envelope code. */
      code: string
      message: string
      lockedForSeconds?: number
    }

const NO_API: AlternativeSignInResult = {
  ok: false,
  code: 'unsupported',
  message: 'This build has no API configured, so there is no account to sign in to.',
}

function refusal(
  result: { status: number; body: unknown; retryAfter?: number },
  fallback: string,
): AlternativeSignInResult {
  return {
    ok: false,
    code: result.status === 0 ? 'network' : errorCode(result.body, 'unauthenticated'),
    message: result.status === 0 ? 'The server could not be reached.' : errorMessage(result.body, fallback),
    ...(result.status === 429 && result.retryAfter ? { lockedForSeconds: result.retryAfter } : {}),
  }
}

/** `POST /auth/biometric/challenge`, the device's assertion, then
 *  `POST /auth/biometric/verify`. */
export async function signInWithPasskey(): Promise<AlternativeSignInResult> {
  if (!API_URL) return NO_API
  const challenge = await authFetch('/biometric/challenge', { method: 'POST', body: '{}' })
  if (!challenge.ok) return refusal(challenge, 'Passkey sign-in is not available.')
  let assertion
  try {
    assertion = await assertPasskey(challenge.body as Parameters<typeof assertPasskey>[0])
  } catch (cause) {
    if (cause instanceof PasskeyDeviceError) {
      return { ok: false, code: cause.reason, message: 'The passkey step did not finish.' }
    }
    throw cause
  }
  const verified = await authFetch('/biometric/verify', { method: 'POST', body: JSON.stringify(assertion) })
  if (!verified.ok) return refusal(verified, 'That passkey was not accepted.')
  return { ok: true, tokens: verified.body as SignedInTokens }
}

/** `POST /auth/customer/pin/sign-in` — the device token this browser kept and
 *  the PIN just typed. */
export async function signInWithPin(deviceToken: string, pin: string): Promise<AlternativeSignInResult> {
  if (!API_URL) return NO_API
  const result = await authFetch('/customer/pin/sign-in', {
    method: 'POST',
    body: JSON.stringify({ deviceToken, pin }),
  })
  if (!result.ok) return refusal(result, 'That PIN is not correct.')
  return { ok: true, tokens: result.body as SignedInTokens }
}
