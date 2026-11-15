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
import { halalas, isoDateTime, nonEmpty, ulid } from '../primitives'
import { declinedJobReasonCategory } from './declined-job'

/** `approve` · `reject` · `request_changes`. Distinct actions because they are
 *  distinct outcomes: approve flips the estimate, reject closes it, and
 *  request_changes leaves it editable for the advisor. */
export const approvalLinkAction = z.enum(['approve', 'reject', 'request_changes'])

/** How the customer captured their sign. The server records the artifact
 *  alongside the row so the trail is honest about which surface was used. */
export const signatureShape = z.enum(['drawn', 'typed'])

/** A drawn signature is an SVG `d` path containing real ink. An M-only path
 * is just a pointer click, not a signature; requiring a non-zero-length L
 * segment keeps client and server readiness identical. */
export function hasSignatureStroke(path: string): boolean {
  const tokens = path.trim().split(/(?=[ML])/).map((token) => token.trim()).filter(Boolean)
  if (tokens.length < 2 || !tokens[0]?.startsWith('M ')) return false
  const command = /^([ML])\s+(-?(?:\d+(?:\.\d+)?|\.\d+))\s+(-?(?:\d+(?:\.\d+)?|\.\d+))$/
  let cursor: { x: number; y: number } | null = null
  let drawn = false
  for (const token of tokens) {
    const match = command.exec(token)
    if (!match) return false
    const next = { x: Number(match[2]), y: Number(match[3]) }
    if (!Number.isFinite(next.x) || !Number.isFinite(next.y)) return false
    if (match[1] === 'M') {
      cursor = next
    } else {
      if (!cursor) return false
      if (next.x !== cursor.x || next.y !== cursor.y) drawn = true
      cursor = next
    }
  }
  return drawn
}

export const signatureSvgPath = z.string().min(1).max(8_000).refine(hasSignatureStroke, {
  message: 'Draw a signature, not only a point.',
})

/** A typed full name with a consent acknowledgment. */
export const signatureTyped = z.object({
  fullName: nonEmpty.max(200),
  consent: z.literal(true, {
    errorMap: () => ({ message: 'Confirm your typed name is your signature.' }),
  }),
})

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
  .refine(
    (v) =>
      v.signatureShape === 'drawn'
        ? typeof v.signatureSvgPath === 'string' && v.signatureSvgPath.length > 0
        : typeof v.fullName === 'string' && v.fullName.length > 0 && v.consent === true,
    { message: 'A signature is required.', path: ['signatureShape'] },
  )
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

/** The issuance response. The plaintext token is shown here **once** and never
 *  again — the database only stores its hash. */
export const approvalLinkIssued = z.object({
  id: z.string(),
  token: z.string().min(32),
  url: z.string().url(),
  expiresAt: isoDateTime,
  estimateVersion: z.number().int().min(0),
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
  customer: z.object({
    name: z.string(),
    phone: z.string().nullable(),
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
 *  after the sign — on a partial acceptance, the total of the accepted lines. */
export const publicSignResult = z.object({
  action: approvalLinkAction,
  estimateStatus: z.enum(['draft', 'sent', 'approved', 'rejected', 'expired']),
  totalHalalas: halalas,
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
  'unavailable',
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

export const approvalLinkQuoteResult = z.object({
  subtotalHalalas: halalas,
  taxHalalas: halalas,
  totalHalalas: halalas,
})
export type ApprovalLinkQuoteResult = z.infer<typeof approvalLinkQuoteResult>
