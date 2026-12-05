/** Alternatives to a texted code for the customer's signature on an estimate,
 *  and the customer PIN behind one of them (owner request 2026-12-05).
 *
 *  The SMS one-time code stays exactly as it was and always available
 *  (`POST /estimates/:id/request-approval-otp` / `verify-approval-otp`). These
 *  are additional ways to write the same three facts on the estimate —
 *  `customerSignedAt`, `customerSignatureChannel` and, where there is one, the
 *  challenge that was answered — and none of them sets the shop's approval,
 *  which stays on `POST /estimates/:id/approve`.
 *
 *  - `passkey` — a WebAuthn assertion from the signed-in customer, against a
 *    challenge bound to one estimate, its version and its total.
 *  - `pin` — the signed-in customer's 4–6 digit PIN, with the total they were
 *    shown, so a PIN typed against one total cannot sign another.
 *  - `staff_on_behalf` — owner, manager or service advisor recording that the
 *    customer accepted (in person, by phone, in writing), with a written note.
 */
import { z } from 'zod'
import { halalas, isoDateTime, ulid } from '../primitives'

/** What `estimates.customer_signature_channel` may hold. `sms` is what the OTP
 *  path writes (a WhatsApp-delivered code is still an `sms` row, see
 *  `auth/otp.ts`); `whatsapp` and `email` are reserved for a code delivered
 *  and recorded on those channels and are not written by any route today. */
export const customerSignatureChannel = z.enum(['sms', 'whatsapp', 'email', 'passkey', 'pin', 'staff_on_behalf'])
export type CustomerSignatureChannel = z.infer<typeof customerSignatureChannel>

/** How the customer told the shop they accept, when staff record it. */
export const onBehalfMethod = z.enum(['in_person', 'phone', 'written', 'other'])
export type OnBehalfMethod = z.infer<typeof onBehalfMethod>

/** A PIN is 4 to 6 digits, nothing else. */
export const customerPin = z.string().regex(/^\d{4,6}$/, 'A PIN is 4 to 6 digits.')

/** `POST /estimates/:id/sign-on-behalf`. The note is the reason, and it is
 *  required: a signature nobody explained is the silent skip this must not be. */
export const estimateSignOnBehalfBody = z
  .object({
    note: z
      .string()
      .trim()
      .min(10, 'Explain in at least 10 characters why you are signing for the customer.')
      .max(500),
    method: onBehalfMethod.optional(),
  })
  .strict()
export type EstimateSignOnBehalfBody = z.infer<typeof estimateSignOnBehalfBody>

/** `POST /estimates/:id/sign-with-pin`. `totalHalalas` is the total the
 *  customer was shown; a different total on the estimate is a 409. */
export const estimatePinSignBody = z.object({ pin: customerPin, totalHalalas: halalas }).strict()
export type EstimatePinSignBody = z.infer<typeof estimatePinSignBody>

/** `POST /estimates/:id/passkey-sign` — the challenge id from
 *  `/passkey-sign/options` and the browser's assertion, untouched. */
export const estimatePasskeySignBody = z
  .object({ challengeId: ulid, response: z.record(z.string(), z.unknown()) })
  .strict()
export type EstimatePasskeySignBody = z.infer<typeof estimatePasskeySignBody>

/** What every signature path answers with on success. */
export const estimateSignatureResult = z.object({
  signed: z.literal(true),
  channel: customerSignatureChannel,
  customerSignedAt: isoDateTime,
  /** The answered challenge (OTP or passkey); null for PIN and on-behalf. */
  challengeId: ulid.nullable(),
  /** The estimate's own status, unchanged — the signature is not the shop's approval. */
  estimateStatus: z.string(),
})
export type EstimateSignatureResult = z.infer<typeof estimateSignatureResult>

/* ------------------------------------------------------------ customer PIN */

/** `PUT /auth/customer/pin` — set or change the PIN. Always needs a fresh code
 *  from `POST /auth/customer/pin/request-otp`. */
export const customerPinSetBody = z
  .object({ pin: customerPin, challengeId: ulid, code: z.string().trim().min(4).max(12) })
  .strict()
export type CustomerPinSetBody = z.infer<typeof customerPinSetBody>

/** `POST /auth/customer/pin/devices` — trust this device for PIN sign-in. */
export const customerPinTrustBody = z
  .object({ challengeId: ulid, code: z.string().trim().min(4).max(12) })
  .strict()
export type CustomerPinTrustBody = z.infer<typeof customerPinTrustBody>

/** `POST /auth/customer/pin/sign-in` — the device token a code-verified device
 *  was given, and the PIN. */
export const customerPinSignInBody = z
  .object({ deviceToken: z.string().min(40).max(64), pin: customerPin })
  .strict()
export type CustomerPinSignInBody = z.infer<typeof customerPinSignInBody>

/** A device trusted for PIN sign-in. The token is shown once, here, and stored
 *  only as a digest. */
export const customerPinDevice = z.object({
  deviceToken: z.string(),
  deviceExpiresAt: isoDateTime,
})
export type CustomerPinDevice = z.infer<typeof customerPinDevice>

/** `GET /auth/customer/pin`. */
export const customerPinStatus = z.object({
  hasPin: z.boolean(),
  lockedUntil: isoDateTime.nullable(),
  trustedDevices: z.number().int().min(0),
})
export type CustomerPinStatus = z.infer<typeof customerPinStatus>
