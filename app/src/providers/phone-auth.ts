import { normalizeLoginPhone, type OtpChannelAvailability } from '@contract/auth'
import { API_URL } from '@/data/repository'
import { authFetch } from './auth-fetch'

export type RequestPhoneCodeResult =
  | { ok: true; resendAfterSeconds: number }
  | { ok: false; message: string; code: string; lockedForSeconds?: number }

function errorCode(body: unknown, fallback: string): string {
  const envelope = body as { error?: { code?: string } } | null
  return envelope?.error?.code ?? fallback
}

function errorMessage(body: unknown, fallback: string): string {
  const envelope = body as { error?: { message?: string } } | null
  return envelope?.error?.message ?? fallback
}

/** Request a code only from the real auth API. The server's response decides
 * whether delivery was accepted; this helper never manufactures a sent state. */
export async function requestPhoneSignInCode(
  phone: string,
  locale: 'ar' | 'en',
  via: 'sms' | 'whatsapp' = 'sms',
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
    body: JSON.stringify({ channel: via, destination, locale, purpose: 'login' }),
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

/** Which delivery channels the server can carry a code on right now
 *  (`GET /auth/providers` → `otpChannels`). Null when there is no API, the
 *  server could not be reached, or it predates the field — the picker then
 *  offers every channel and the server's own refusal says which one failed. */
export async function fetchOtpChannels(): Promise<OtpChannelAvailability | null> {
  if (API_URL === '') return null
  const result = await authFetch('/providers', { method: 'GET' })
  if (!result.ok) return null
  const channels = (result.body as { otpChannels?: Partial<OtpChannelAvailability> } | null)?.otpChannels
  if (!channels) return null
  return { sms: channels.sms === true, whatsapp: channels.whatsapp === true, email: channels.email === true }
}
