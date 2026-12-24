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
import { halalas, isoDateTime, ulid, version } from '../primitives'

/** What `estimates.customer_signature_channel` may hold. `sms` is what the OTP
 *  path writes (a WhatsApp-delivered code is still an `sms` row, see
 *  `auth/otp.ts`); `whatsapp` and `email` are reserved for a code delivered
 *  and recorded on those channels and are not written by any route today. */
export const customerSignatureChannel = z.enum(['sms', 'whatsapp', 'email', 'passkey', 'pin', 'staff_on_behalf'])
export type CustomerSignatureChannel = z.infer<typeof customerSignatureChannel>

/** How the customer told the shop they accept, when staff record it. */
export const onBehalfMethod = z.enum(['in_person', 'phone', 'written', 'other'])
export type OnBehalfMethod = z.infer<typeof onBehalfMethod>

/** A PIN is 4 to 6 digits, nothing else. Used where a PIN is *tried*. */
export const customerPin = z.string().regex(/^\d{4,6}$/, 'A PIN is 4 to 6 digits.')

/** True for the PINs anyone tries first: one digit repeated (0000, 777777)
 *  or a plain ascending or descending run (1234, 98765, 0123). */
export function isTrivialPin(pin: string): boolean {
  if (!/^\d+$/.test(pin)) return false
  const steps = new Set<number>()
  for (let i = 1; i < pin.length; i += 1) steps.add(pin.charCodeAt(i) - pin.charCodeAt(i - 1))
  return steps.size === 1 && [0, 1, -1].includes([...steps][0] ?? 99)
}

/** A PIN being *set*: the same shape, minus the trivial ones. */
export const newCustomerPin = customerPin.refine(
  (pin) => !isTrivialPin(pin),
  'Choose a PIN that is not one digit repeated or a run like 1234.',
)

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

/** `POST /estimates/:id/sign-with-pin`. `totalHalalas` and `version` are the
 *  total and revision the customer was shown; either differing on the
 *  estimate is a 409, so a PIN typed against one revision cannot sign another
 *  that happens to have the same total. */
export const estimatePinSignBody = z.object({ pin: customerPin, totalHalalas: halalas, version }).strict()
export type EstimatePinSignBody = z.infer<typeof estimatePinSignBody>

/** `POST /estimates/:id/passkey-sign/options`. The version and total the
 *  customer was shown, as for the PIN: the challenge is bound to these, and
 *  either differing on the estimate is a 409 before any challenge is issued,
 *  so a passkey never signs a revision the customer did not see. */
export const estimatePasskeyOptionsBody = z.object({ totalHalalas: halalas, version }).strict()
export type EstimatePasskeyOptionsBody = z.infer<typeof estimatePasskeyOptionsBody>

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
  .object({ pin: newCustomerPin, challengeId: ulid, code: z.string().trim().min(4).max(12) })
  .strict()
export type CustomerPinSetBody = z.infer<typeof customerPinSetBody>

/** `POST /auth/customer/pin/devices` — trust this device for PIN sign-in.
 *  Refused (409) while the PIN awaits a reset after repeated locks. */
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

/** One trusted device in `GET /auth/customer/pin/devices`. Never the token
 *  or its digest: the list identifies a device, it cannot be used as one. */
export const customerPinTrustedDevice = z.object({
  id: ulid,
  /** Browser and platform, versions dropped ("Safari on iOS"). */
  label: z.string(),
  createdAt: isoDateTime,
  lastUsedAt: isoDateTime.nullable(),
  expiresAt: isoDateTime,
})
export type CustomerPinTrustedDevice = z.infer<typeof customerPinTrustedDevice>

/** `GET /auth/customer/pin/devices` — the caller's own active devices, newest first. */
export const customerPinDeviceList = z.object({ devices: z.array(customerPinTrustedDevice) })
export type CustomerPinDeviceList = z.infer<typeof customerPinDeviceList>

/** `GET /auth/customer/pin`. */
export const customerPinStatus = z.object({
  hasPin: z.boolean(),
  lockedUntil: isoDateTime.nullable(),
  /** After three locks the PIN does nothing until it is set again with a code. */
  resetRequired: z.boolean(),
  trustedDevices: z.number().int().min(0),
})
export type CustomerPinStatus = z.infer<typeof customerPinStatus>
