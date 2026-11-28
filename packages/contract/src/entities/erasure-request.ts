/** Data-subject erasure requests — OC-03 (consent and erasure).
 *
 *  The request-based half of the erasure V5-04 does on a clock. Both run
 *  through the same `DataClassEraser` port over the same `DATA_CLASSES`
 *  taxonomy in `./retention.ts`; the taxonomy is defined there and not
 *  restated here, because a second list is the one that would drift.
 *
 *  What a request adds over a schedule is the two things a person brings and a
 *  date does not.
 *
 *  **An identity to establish.** Erasing on an unverified request is how a
 *  system is talked into deleting someone else's data. A request cannot be
 *  completed until the identity is verified, through the `IdentityVerifier`
 *  port; only the `manual` adapter exists, and asking for the official one
 *  answers 503 with a localized message rather than inventing a result.
 *
 *  **A response to give.** The nightly job may skip an exempt class in
 *  silence; a person is owed an answer naming the obligation. So every class
 *  gets an outcome on the request — including the ones nothing happened to —
 *  and `retained_by_law` carries the reason straight out of the taxonomy.
 *
 *  **What this file does not decide.** Whether retaining a record under a
 *  statutory obligation is a sufficient answer to a data subject, and what
 *  must be said when it is, is a legal question. The product reports its own
 *  register — "this is kept, and here is the obligation we hold it under" —
 *  and goes no further. `docs/gov-access/identity-verification.md` records it
 *  as open, with the rest of the OC-03 questions.
 */
import { z } from 'zod'
import { isoDateTime, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'
import { dataClassId } from './retention'
import { localizedMessage, type LocalizedMessage } from './document-verification'

/** How the request reached the workshop.
 *
 *  `portal` is a channel, not a route: a customer may say "I asked through the
 *  app", and a member of staff records that. There is no portal endpoint that
 *  files one, because who may read a request mid-flight is an access question
 *  nobody has answered — see the RLS note in `0105_erasure_requests.sql`. */
export const erasureRequestChannel = z.enum(['portal', 'email', 'phone', 'in_person', 'letter'])
export type ErasureRequestChannel = z.infer<typeof erasureRequestChannel>

export const erasureRequestStatus = z.enum([
  /** Logged. Nobody has looked at it yet. */
  'received',
  /** Being identified — the subject record is matched, or the person has been
   *  asked for proof. */
  'identity_pending',
  /** The identity is established and recorded. Only from here can it run. */
  'identity_verified',
  /** The erasure ran. The per-class outcomes are the response. */
  'completed',
  /** Refused, with a reason. */
  'refused',
])
export type ErasureRequestStatus = z.infer<typeof erasureRequestStatus>

/** The lifecycle.
 *
 *  Two properties are deliberate:
 *
 *  - **`completed` is terminal and reachable only from `identity_verified`.**
 *    Not from `received`, however obvious the request looks. The erasure is
 *    irreversible, so the one path to it runs through a recorded identity
 *    check.
 *  - **`refused` is reachable from anywhere before completion**, because a
 *    request can be refused for reasons that have nothing to do with identity
 *    (it names no record we hold; it asks for something the law requires us to
 *    keep). It is terminal too: re-opening a refused request would leave the
 *    refusal's reason attached to a decision it no longer describes, so the
 *    person files a new request instead. */
export const ERASURE_REQUEST_STATUS_TRANSITIONS: Readonly<
  Record<ErasureRequestStatus, readonly ErasureRequestStatus[]>
> = {
  received: ['identity_pending', 'identity_verified', 'refused'],
  identity_pending: ['identity_verified', 'refused'],
  identity_verified: ['completed', 'refused'],
  completed: [],
  refused: [],
}

/** What the request did about one data class.
 *
 *  Six outcomes, and the distinctions between them are the point — a response
 *  that collapsed them would mislead the person it is addressed to:
 *
 *  - `erased` — this request anonymised or archived rows. `rowsAffected` says
 *    how many.
 *  - `nothing_held` — the workshop holds no row of this kind for them. A real
 *    and reassuring answer, and not the same as the next one.
 *  - `already_erased` — the rows were already in the erasure ledger, from the
 *    retention job or an earlier request. This request did not do it, and
 *    saying `erased` would claim credit for work it did not do.
 *  - `retained_by_law` — the class is exempt. `reason` carries the obligation.
 *  - `not_linkable` — the class holds no link to a data subject, so its rows
 *    cannot be attributed to this person either way. `leads` is the case.
 *  - `failed` — the eraser raised. `reason` carries the message, and the
 *    request does not pretend to have handled the class. */
export const erasureOutcome = z.enum([
  'erased',
  'nothing_held',
  'already_erased',
  'retained_by_law',
  'not_linkable',
  'failed',
])
export type ErasureOutcomeKind = z.infer<typeof erasureOutcome>

/** The outcomes that owe an explanation. The server requires a reason for
 *  each, and the CHECK in `0105_erasure_requests.sql` refuses the row without
 *  one. */
export const OUTCOMES_NEEDING_REASON: readonly ErasureOutcomeKind[] = [
  'retained_by_law',
  'not_linkable',
  'failed',
]

export function erasureOutcomeNeedsReason(outcome: string): boolean {
  return OUTCOMES_NEEDING_REASON.includes(outcome as ErasureOutcomeKind)
}

/* ── logging a request ─────────────────────────────────────────────────────── */

export const erasureRequestCreate = z.object({
  /** The name the requester gave, as they gave it. Not matched against
   *  anything: "the person who wrote in" and "the record we think they are"
   *  are different facts, and conflating them is how the wrong record is
   *  erased. */
  requesterName: nonEmpty.max(200),
  /** An email address or a phone number, as given. Free text of a bounded
   *  width rather than a strict email: a request may arrive by phone and the
   *  only contact is a number. */
  requesterContact: nonEmpty.max(254),
  channel: erasureRequestChannel,
  /** The `customers` row this is about, when whoever logs it already knows.
   *  Optional, so a request can be logged the moment it arrives rather than
   *  held until somebody finds the record. */
  customerId: ulid.nullable().optional(),
  /** What they asked for, in their words. */
  requestNote: z.string().trim().max(2000).nullable().optional(),
})

export type ErasureRequestCreate = z.infer<typeof erasureRequestCreate>

/** Matching the request to a customer record. A separate action from logging
 *  it, because it is a separate judgement and wants its own audit row. */
export const erasureRequestIdentify = z.object({
  customerId: ulid,
})

export type ErasureRequestIdentify = z.infer<typeof erasureRequestIdentify>

/** `POST /customer-app/erasure-requests` — a signed-in customer filing their
 *  own erasure request from the app.
 *
 *  The subject is **not** in the body and the requester name/contact are not
 *  either: the route stamps `customerId`, `requesterName` and
 *  `requesterContact` from the authenticated customer's own record, the same
 *  way `dataSubjectRequestCreate` never carries its subject. A body that could
 *  name somebody else is the one thing this endpoint must not accept.
 *
 *  Filing is all it does. The request lands `identity_pending` — the same
 *  state a staff-logged request with a known customer starts at — and the
 *  workshop's own queue takes it from there; the app shows "request submitted"
 *  and promises nothing else. Whether the subject may read the request
 *  mid-flight (and so follow it to an answer) is the access question 0105
 *  recorded and nobody has answered, so there is deliberately no GET beside
 *  this route.
 */
export const customerErasureRequestCreate = z
  .object({
    /** What they asked for, in their words, if they said more than pressing
     *  the button. Optional: the act of asking is the request. */
    note: z.string().trim().max(2000).optional(),
  })
  .strict()
export type CustomerErasureRequestCreate = z.infer<typeof customerErasureRequestCreate>

/** What the app gets back: enough to say "submitted", and nothing that would
 *  pretend the subject can follow the request's progress. */
export const customerErasureRequestView = z.object({
  id: ulid,
  status: erasureRequestStatus,
  receivedAt: isoDateTime,
})
export type CustomerErasureRequestView = z.infer<typeof customerErasureRequestView>

/** The identity check a staff member performed themselves.
 *
 *  `note` is required and the server will not accept a blank one. An
 *  unexplained "verified" on a request that then erases somebody's data is the
 *  one audit trail that must never be empty. */
export const erasureRequestVerifyIdentity = z.object({
  /** What the staff member saw, and how it matched. */
  note: nonEmpty.max(1000),
})

export type ErasureRequestVerifyIdentity = z.infer<typeof erasureRequestVerifyIdentity>

export const erasureRequestRefuse = z.object({
  /** Why. Required: a refusal that gives no reason is not an answer. */
  reason: nonEmpty.max(1000),
})

export type ErasureRequestRefuse = z.infer<typeof erasureRequestRefuse>

/* ── reading one back ──────────────────────────────────────────────────────── */

export const erasureRequestItemRow = z.object({
  dataClass: dataClassId,
  outcome: erasureOutcome,
  rowsAffected: z.number().int().min(0),
  reason: z.string().nullable(),
})

export type ErasureRequestItemRow = z.infer<typeof erasureRequestItemRow>

export const erasureRequestRow = appRow({
  customerId: ulid.nullable(),
  /** The matched customer's name, resolved by the server. Null while the
   *  request is unmatched — and null *after* a completed erasure too, because
   *  the name it would show has been anonymised, which is the feature working
   *  rather than a gap. */
  customerName: z.string().nullable(),
  requesterName: z.string(),
  requesterContact: z.string(),
  channel: erasureRequestChannel,
  receivedAt: isoDateTime,
  status: erasureRequestStatus,
  requestNote: z.string().nullable(),
  identityVerifiedAt: isoDateTime.nullable(),
  identityVerifiedBy: ulid.nullable(),
  identityVerifiedByName: z.string().nullable(),
  /** `manual` · `gov_api`. Null until verified. */
  identityVerificationSource: z.string().nullable(),
  identityVerificationNote: z.string().nullable(),
  completedAt: isoDateTime.nullable(),
  refusedAt: isoDateTime.nullable(),
  refusalReason: z.string().nullable(),
  /** One per data class once the request has run; empty before. */
  items: z.array(erasureRequestItemRow),
})

export type ErasureRequestRow = z.infer<typeof erasureRequestRow>

/** What the erasure *would* do, computed before anything is written.
 *
 *  Shown to whoever is about to press the button, because the act is
 *  irreversible and "here is what is about to happen to which tables" is the
 *  last chance to notice that the wrong customer was matched. The exempt
 *  classes appear here with their obligation, so the refusals in the response
 *  are visible before the response exists. */
export const erasurePreviewItem = z.object({
  dataClass: dataClassId,
  label: localizedMessage,
  exempt: z.boolean(),
  /** Null when the class cannot be acted on at all. */
  tables: z.array(z.string()),
  /** How many rows this class holds for this subject, as far as it can tell.
   *  Zero for an exempt class (nothing will be touched) and for one that
   *  cannot be linked to a subject. */
  rowsFound: z.number().int().min(0),
  /** The outcome this class is heading for, if the erasure runs now. */
  projectedOutcome: erasureOutcome,
  /** The obligation, for `retained_by_law`; the schema fact, for
   *  `not_linkable`. Null otherwise. */
  reason: localizedMessage.nullable(),
})

export type ErasurePreviewItem = z.infer<typeof erasurePreviewItem>

/** The consent state of the subject, shown beside the request.
 *
 *  Read from MM-08's `marketing_consent_records` and the customer's
 *  notification preferences — **not** a second consent store. OC-03 is
 *  "consent and erasure", and the consent half of it is answering "what has
 *  this person agreed to" from the records that already evidence it. A new
 *  table here would be a second answer to a question that already has one. */
export const consentSnapshotEntry = z.object({
  /** `email` · `sms` · `whatsapp`. */
  channel: z.string(),
  /** The latest decision on record: `granted` · `withdrawn`, or null when the
   *  person has never made one for this channel. Null is not "withdrawn": no
   *  decision and a decision to refuse are different facts, and marketing
   *  treats only a grant as permission. */
  decision: z.string().nullable(),
  decidedAt: isoDateTime.nullable(),
  /** Which policy text they agreed to, so "consent" names something. */
  policyVersion: z.string().nullable(),
})

export type ConsentSnapshotEntry = z.infer<typeof consentSnapshotEntry>

export const consentSnapshot = z.object({
  customerId: ulid,
  /** One per marketing channel the product has. */
  marketing: z.array(consentSnapshotEntry),
  /** How many notification preferences the customer has set, and how many of
   *  those are switched off. A count rather than the rows: the request screen
   *  needs to know whether they have expressed preferences, not to edit them. */
  notificationPreferencesSet: z.number().int().min(0),
  notificationPreferencesOff: z.number().int().min(0),
})

export type ConsentSnapshot = z.infer<typeof consentSnapshot>

/** Everything the request detail screen needs in one read. */
export const erasureRequestDetail = z.object({
  request: erasureRequestRow,
  /** Null until a customer is matched: there is nothing to preview without a
   *  subject. */
  preview: z.array(erasurePreviewItem).nullable(),
  /** Null until a customer is matched. */
  consent: consentSnapshot.nullable(),
  /** Whether the official identity check can be run. Computed by the server
   *  from the adapter registry, not guessed by the screen. */
  officialIdentityCheck: z.object({
    available: z.boolean(),
    port: z.literal('IdentityVerifier'),
    integration: z.string(),
    message: localizedMessage,
    doc: z.string(),
  }),
})

export type ErasureRequestDetail = z.infer<typeof erasureRequestDetail>

/** The wording both sides render when the official identity check is asked
 *  for and no government access is configured. One definition, so the API
 *  message and the disabled button cannot disagree. */
export const IDENTITY_NOT_CONFIGURED_MESSAGE: LocalizedMessage = {
  en: 'Verifying an identity against a government source needs access this workshop does not have yet. A staff member can check the person’s document themselves and record what they saw instead.',
  ar: 'التحقق من الهوية من مصدر حكومي يحتاج إلى وصول لم تحصل عليه هذه الورشة بعد. يمكن لموظف فحص وثيقة الشخص بنفسه وتسجيل ما رآه بدلاً من ذلك.',
}

/** The wording for a class that holds no link to a data subject. */
export const NOT_LINKABLE_MESSAGE: LocalizedMessage = {
  en: 'This kind of record carries no link to a person, so rows belonging to one individual cannot be told apart from anyone else’s. It is kept until its retention period expires.',
  ar: 'هذا النوع من السجلات لا يحمل أي ارتباط بشخص، فلا يمكن تمييز السجلات الخاصة بفرد واحد عن سجلات غيره. ويُحفظ حتى انتهاء مدة الاحتفاظ به.',
}

/** True when the transition is one the lifecycle allows. The route and the
 *  screen both call it, so "can this move there?" has one answer. */
export function canTransitionErasureRequest(
  from: ErasureRequestStatus,
  to: ErasureRequestStatus,
): boolean {
  return ERASURE_REQUEST_STATUS_TRANSITIONS[from].includes(to)
}
