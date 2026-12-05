import { z } from 'zod'

/** The public OTP endpoints retain their original verification-only behaviour
 * unless the caller explicitly names the login purpose. Registration and
 * estimate-approval flows use different endpoints and cannot opt into this. */
export const authOtpRequest = z.object({
  /** How the code travels. `sms` and `whatsapp` both go to a phone number and
   *  both store a phone (`sms`) challenge, so either verifies the same way;
   *  `email` goes to an address. */
  channel: z.enum(['email', 'sms', 'whatsapp']),
  destination: z.string().trim().min(3).max(254),
  locale: z.enum(['ar', 'en']).optional(),
  purpose: z.literal('login').optional(),
})
export type AuthOtpRequest = z.infer<typeof authOtpRequest>
export type OtpDeliveryChannel = AuthOtpRequest['channel']

/** `GET /auth/providers` → `otpChannels`: which delivery channels this
 *  deployment can carry a code on right now. A channel is `false` until its
 *  provider credentials are set on the server; the app's picker offers only
 *  the `true` ones and says why the others are unavailable. */
export const otpChannelAvailability = z.object({
  sms: z.boolean(),
  whatsapp: z.boolean(),
  email: z.boolean(),
})
export type OtpChannelAvailability = z.infer<typeof otpChannelAvailability>

export const authOtpVerification = z.object({
  destination: z.string().trim().min(3).max(254),
  otp: z.string().trim().regex(/^\d{6}$/, 'A one-time code is six digits.'),
  purpose: z.literal('login').optional(),
})
export type AuthOtpVerification = z.infer<typeof authOtpVerification>

/** Canonical E.164 form for a login phone number. Saudi local mobile numbers
 * are accepted at the UI boundary and normalized before a challenge or user
 * lookup; other countries must include their international country code. */
export function normalizeLoginPhone(value: string): string | null {
  let candidate = value.trim().replace(/[\s()-]/g, '')
  if (candidate.startsWith('00')) candidate = `+${candidate.slice(2)}`
  if (/^05\d{8}$/.test(candidate)) candidate = `+966${candidate.slice(1)}`
  if (/^5\d{8}$/.test(candidate)) candidate = `+966${candidate}`
  return /^\+[1-9]\d{7,14}$/.test(candidate) ? candidate : null
}
