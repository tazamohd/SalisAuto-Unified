import { normalizeLoginPhone } from '@contract/auth'
import { API_URL } from '@/data/repository'
import { authFetch, errorCode, errorMessage } from './auth-fetch'

export type RequestPhoneCodeResult =
  | { ok: true; resendAfterSeconds: number }
  | { ok: false; message: string; code: string; lockedForSeconds?: number }

/** Request a code only from the real auth API. The server's response decides
 * whether delivery was accepted; this helper never manufactures a sent state. */
export async function requestPhoneSignInCode(
  phone: string,
  locale: 'ar' | 'en',
): Promise<RequestPhoneCodeResult> {
  const destination = normalizeLoginPhone(phone)
  if (!destination) {
    return { ok: false, message: 'Enter a valid mobile number, including the country code.', code: 'bad_request' }
  }
  if (API_URL === '') {
    return {
      ok: false,
      message: 'This build has no API configured, so there is no account to sign in to.',
      code: 'unsupported',
    }
  }
  const result = await authFetch('/request-otp', {
    method: 'POST',
    body: JSON.stringify({ channel: 'sms', destination, locale, purpose: 'login' }),
  })
  if (!result.ok) {
    return {
      ok: false,
      message:
        result.status === 0
          ? 'The server could not be reached.'
          : errorMessage(result.body, 'The sign-in code could not be sent.'),
      code: result.status === 0 ? 'network' : errorCode(result.body, 'bad_request'),
      ...(result.status === 429 && result.retryAfter ? { lockedForSeconds: result.retryAfter } : {}),
    }
  }
  const body = result.body as { resendAfterSeconds?: number }
  return { ok: true, resendAfterSeconds: body.resendAfterSeconds ?? 0 }
}
