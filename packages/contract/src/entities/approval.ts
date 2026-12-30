/** Customer-approval links and the sign evidence they capture (Sprint 03).
 *
 *  The customer reaches the approval page through a one-time link whose
 *  plaintext token is shown exactly once, in the issuance response, and never
 *  stored. Only the SHA-256 hash lives in the database. The link is bound to
 *  the estimate's `version` at issue time so a re-issued revision cannot be
 *  approved on a stale token; it expires (24h default); and it dies the moment
 *  `/sign` consumes it.
 *
 *  Two surfaces are accepted for the signature: a drawn SVG path (the design's
 *  "Tap or click to sign") and a typed full name with a consent checkbox. The
 *  server stores whichever the customer used, and the audit trail records the
 *  originating IP and user-agent alongside the artifact.
 */
import { z } from 'zod'
import { halalas, isoDateTime, nonEmpty, ulid, version } from '../primitives'
import { declinedJobReasonCategory } from './declined-job'

/** `approve` · `reject` · `request_changes`. Distinct actions because they are
 *  distinct outcomes: approve flips the estimate, reject closes it, and
 *  request_changes leaves it editable for the advisor. */
export const approvalLinkAction = z.enum(['approve', 'reject', 'request_changes'])

/** How the customer captured their sign. The server records the artifact
 *  alongside the row so the trail is honest about which surface was used. */
export const signatureShape = z.enum(['drawn', 'typed'])

/** A drawn signature is an SVG `d` path. Bounded so a malicious client cannot
 *  push arbitrarily large blobs at the endpoint; the canvas pad keeps paths
 *  short by construction. */
export const signatureSvgPath = z.string().min(1).max(8_000)

/** A typed full name with a consent acknowledgment. */
export const signatureTyped = z.object({
  fullName: nonEmpty.max(200),
  consent: z.literal(true, {
    message: 'Confirm your typed name is your signature.',
  }),
})

/** The artefact the chosen surface must carry: a path when drawn, a full name
 *  and a ticked consent when typed. Every signing surface refuses without it. */
function carriesSignature(v: {
  signatureShape: z.infer<typeof signatureShape>
  signatureSvgPath?: string
  fullName?: string
  consent?: boolean
}): boolean {
  return v.signatureShape === 'drawn'
    ? typeof v.signatureSvgPath === 'string' && v.signatureSvgPath.length > 0
    : typeof v.fullName === 'string' && v.fullName.length > 0 && v.consent === true
}

/** The line-selection the customer is signing. Omitting it on `approve` means
 *  "approve all"; an explicit list means "approve selected". */
export const approvalLinkSign = z
  .object({
    action: approvalLinkAction,
    signatureShape: signatureShape,
    signatureSvgPath: signatureSvgPath.optional(),
    fullName: nonEmpty.max(200).optional(),
    consent: z.boolean().optional(),
    /** The lines the customer ticked. Omitted on `approve` = approve all. */
    acceptedLineIds: z.array(ulid).max(500).optional(),
    /** Required for `reject` and `request_changes`. */
    reason: z.string().max(2_000).optional(),
    /** Required for `reject`: the declined-job reason code the rejection is
     *  recorded under, so the public link feeds the same reporting categories
     *  as the staff reject route. */
    reasonCategory: declinedJobReasonCategory.optional(),
    /** The OTP challenge that proved the customer owned the phone. The server
     *  refuses a sign without a matching, unverified-but-just-verified
     *  challenge bound to the same estimate. */
    challengeId: z.string().min(1).max(64),
  })
  .strict()
  .refine(carriesSignature, { message: 'A signature is required.', path: ['signatureShape'] })
  .refine(
    (v) => (v.action === 'reject' || v.action === 'request_changes') ? typeof v.reason === 'string' && v.reason.length > 0 : true,
    { message: 'A reason is required when declining or requesting changes.', path: ['reason'] },
  )
  .refine(
    (v) => (v.action === 'reject' ? v.reasonCategory !== undefined : true),
    { message: 'A decline reason code is required when rejecting.', path: ['reasonCategory'] },
  )

export type ApprovalLinkAction = z.infer<typeof approvalLinkAction>
export type SignatureShape = z.infer<typeof signatureShape>
export type ApprovalLinkSign = z.infer<typeof approvalLinkSign>

/** `POST /estimates/:id/customer-sign` body — the customer signing while signed
 *  in, at the counter or in the portal, where there is no approval link.
 *
 *  Signing is three steps and this request is the last of them: the customer
 *  captures a signature (either surface the link page takes), confirms the
 *  one-time code sent to their phone, and presses Approve. `challengeId` is
 *  the `approval` challenge that `verify-approval-otp` has just verified for
 *  this estimate; the server refuses a sign whose challenge was never
 *  verified, has passed its expiry, or has already signed this estimate. A
 *  verified code on its own signs nothing.
 *
 *  `version` and `totalHalalas` are the revision and total the customer was
 *  shown, as for the PIN and the passkey: either differing on the estimate is
 *  a 409, so a signature never lands on a price they did not see. */
export const estimateCustomerSign = z
  .object({
    challengeId: ulid,
    version,
    totalHalalas: halalas,
    signatureShape: signatureShape,
    signatureSvgPath: signatureSvgPath.optional(),
    fullName: nonEmpty.max(200).optional(),
    consent: z.boolean().optional(),
  })
  .strict()
  .refine(carriesSignature, { message: 'A signature is required.', path: ['signatureShape'] })

export type EstimateCustomerSign = z.infer<typeof estimateCustomerSign>

/** What the signed-in sign returns. `customerSignedAt` is the moment the
 *  signature was recorded and `evidenceId` the append-only row that holds the
 *  signature itself. `estimateStatus` is the estimate's status, unchanged by
 *  the sign: the customer's acceptance is not the shop's approval, which stays
 *  with `POST /estimates/:id/approve`. */
export const estimateCustomerSignResult = z.object({
  signed: z.literal(true),
  challengeId: z.string(),
  customerSignedAt: isoDateTime,
  estimateStatus: z.enum(['draft', 'sent', 'approved', 'rejected', 'expired']),
  evidenceId: z.string(),
})

export type EstimateCustomerSignResult = z.infer<typeof estimateCustomerSignResult>

/** The issuance response. The plaintext token is shown here **once** and never
 *  again — the database only stores its hash. */
export const approvalLinkIssued = z.object({
  id: z.string(),
  /** 22 letters and digits: the registered SMS text takes no longer a value. */
  token: z.string().min(22),
  url: z.string().url(),
  expiresAt: isoDateTime,
  estimateVersion: z.number().int().min(0),
  /** Whether the one-time code the link asks for can be texted. False means
   *  the customer can read the estimate but cannot sign it there, so staff
   *  must take the answer another way. */
  codeAvailable: z.boolean(),
})

export type ApprovalLinkIssued = z.infer<typeof approvalLinkIssued>

/** The shape the public route returns when a valid token is presented. Enough
 *  for the customer-approval page to render the estimate context, line items,
 *  the totals the server computed, and the version bound to this link. */
export const publicEstimate = z.object({
  estimate: z.object({
    id: z.string(),
    code: z.string(),
    /** The version bound at issue time. If the estimate has been revised
     *  beyond this, the sign endpoint will refuse and the customer must use
     *  a fresh link. */
    version: z.number().int().min(0),
    status: z.enum(['draft', 'sent', 'approved', 'rejected', 'expired']),
    subtotalHalalas: halalas,
    taxHalalas: halalas,
    discountHalalas: halalas,
    totalHalalas: halalas,
    notes: z.string().nullable(),
    validUntil: isoDateTime.nullable(),
  }),
  /** The name only. Whoever holds the link can read this response, so the
   *  phone stays out of it; `publicOtpRequested` carries it masked. */
  customer: z.object({
    name: z.string(),
  }),
  vehicle: z.object({
    label: z.string(),
    plate: z.string().nullable(),
  }),
  advisor: z.object({
    name: z.string(),
  }),
  /** Lines exactly as they appear on the estimate. `lineTotalHalalas` is
   *  `qty * unitPriceHalalas`, computed server-side; the browser never sums. */
  lines: z.array(
    z.object({
      id: z.string(),
      description: z.string(),
      descriptionAr: z.string().nullable().optional(),
      kind: z.enum(['part', 'labour']),
      qty: z.number().positive(),
      unitPriceHalalas: halalas,
      lineTotalHalalas: z.number().int().min(0),
      urgency: z.string().optional(),
      note: z.string().nullable().optional(),
      noteAr: z.string().nullable().optional(),
      sort: z.number().int(),
    }),
  ),
  /** `hoursLeft` is the estimate's `validUntil` minus now, in whole hours, so
   *  the page can render "41 hours left" without the customer computing
   *  anything. */
  hoursLeft: z.number().int(),
  expiresAt: isoDateTime,
})

export type PublicEstimate = z.infer<typeof publicEstimate>

/** The OTP challenge the customer opens. Masked destination: the page shows
 *  the last three digits, never the whole number, so a screenshot is not a
 *  leak. */
export const publicOtpRequested = z.object({
  challengeId: z.string(),
  expiresAt: isoDateTime,
  destination: z.string(),
})

export const publicOtpVerified = z.object({
  verified: z.literal(true),
  challengeId: z.string(),
})

/** The result of a successful sign. `action` is what happened, `estimateStatus`
 *  is the resulting estimate state (the page can swap into a confirmation
 *  view), and `evidenceId` is the immutable row id the audit trail points at.
 *
 *  A customer `approve` is the customer's acceptance, not the shop's approval:
 *  `estimateStatus` stays what it was (normally `sent`) until staff approve
 *  through `POST /estimates/:id/approve`. `totalHalalas` is the estimate total
 *  after the sign — on a partial acceptance, the total of the accepted lines.
 *
 *  The same answer sent again within a couple of minutes gets only `action` and
 *  `evidenceId` back: the other two describe the estimate at signing, and the
 *  shop may have changed it since. */
export const publicSignResult = z.object({
  action: approvalLinkAction,
  estimateStatus: z.enum(['draft', 'sent', 'approved', 'rejected', 'expired']).optional(),
  totalHalalas: halalas.optional(),
  evidenceId: z.string(),
})

export type PublicOtpRequested = z.infer<typeof publicOtpRequested>
export type PublicOtpVerified = z.infer<typeof publicOtpVerified>
export type PublicSignResult = z.infer<typeof publicSignResult>

/* ── Workshop flow, phase 3: sending the link, and the partial total ── */

/** `POST /estimates/:id/issue-approval-link` body. Empty issues the link and
 *  returns it, as before. `deliver` also sends it to the customer's phone on
 *  the chosen channel, through the messaging boundary, if the customer's
 *  `estimate` notification preference allows it. */
export const approvalLinkIssue = z
  .object({
    deliver: z.object({ channel: z.enum(['sms', 'whatsapp']) }).strict().optional(),
  })
  .strict()
export type ApprovalLinkIssue = z.infer<typeof approvalLinkIssue>

/** What happened to a delivery attempt. Only ever an acceptance by the
 *  provider (`accepted`, or `sent_mock` on the test transport), never a
 *  delivery: nothing in this deployment observes one. */
export const approvalLinkDeliveryOutcome = z.enum([
  'accepted',
  'sent_mock',
  /** No provider is connected, so no channel works. */
  'unavailable',
  /** A provider is connected but does not carry this channel (WhatsApp on an
   *  SMS-only provider); the other channel can still be used. */
  'channel_unavailable',
  /** A test environment held the message back: the number is not on its list
   *  of approved test numbers. */
  'test_blocked',
  'opted_out',
  'no_phone',
  'failed',
])
export type ApprovalLinkDeliveryOutcome = z.infer<typeof approvalLinkDeliveryOutcome>

/** `POST /public/estimates/:token/quote` — the totals of the lines the
 *  customer has ticked, computed by the server with the same function the
 *  signature uses, so the page never sums money itself. */
export const approvalLinkQuote = z.object({ acceptedLineIds: z.array(ulid).min(1).max(500) }).strict()
export type ApprovalLinkQuote = z.infer<typeof approvalLinkQuote>

/** `POST /public/estimates/:token/request-otp`. The lines the customer is about
 *  to sign for, so the text names that total; omitted means the whole estimate. */
export const approvalLinkOtpRequest = z.object({ acceptedLineIds: z.array(ulid).min(1).max(500).optional() }).strict()
export type ApprovalLinkOtpRequest = z.infer<typeof approvalLinkOtpRequest>

export const approvalLinkQuoteResult = z.object({
  subtotalHalalas: halalas,
  taxHalalas: halalas,
  totalHalalas: halalas,
})
export type ApprovalLinkQuoteResult = z.infer<typeof approvalLinkQuoteResult>
