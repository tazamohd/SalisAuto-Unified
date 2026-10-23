/** PDPL: the consent register and data-subject access/correction requests
 *  (OC-03, checklist N50).
 *
 *  Three things that together are the lawful basis for holding personal data:
 *  a record of what each person agreed to, a record of what each person has
 *  asked us to do about their data — the consent half of OC-03, beside the
 *  erasure half V5-04 / #152 already shipped.
 *
 *  ───────────────────────────────────────────────── the register is a read model
 *
 *  **A consent purpose that already has a store is read from it, never copied
 *  into a second one.** Two purposes were already recorded before this file
 *  existed, and both keep their own writer:
 *
 *    - `ai_processing` — `ai_org_settings.pdpl_opt_in` / `consent_at` /
 *      `consent_by` (`drizzle/0041`). The org's admin opts the tenant in to
 *      model processing, and turning AI off withdraws it.
 *    - `marketing` — `marketing_consent_records` (`drizzle/0091`), one
 *      append-only row per grant and per withdrawal, per customer and channel.
 *
 *  Copying either into `consent_records` would create two answers to "did they
 *  consent", and the copy would be the one that went stale. So `consent_records`
 *  physically refuses both purposes (a CHECK, not a convention), the register
 *  endpoint unions the three sources, and every row says which source it came
 *  from. `consent_records` is the store for purposes that have no home — today
 *  `attendance_location`, the coordinate CC-05 captures on a punch
 *  (`drizzle/0093`), which showed a notice but recorded no decision.
 *
 *  ───────────────────────────────────────────── no deadline is written in code
 *
 *  **This file contains no legal deadline, and will not grow one.** PDPL
 *  response periods are a question for counsel in the tenant's own
 *  jurisdiction, not a constant a developer can read off a blog. So the
 *  response period is a per-tenant setting (`pdpl_request_settings.response_days`)
 *  which starts **unset**, and a request raised while it is unset carries **no
 *  due date at all** rather than a guessed one. Every view that can show a due
 *  date also carries `counselConfirmationRequired`, so the screen and the report
 *  both say the period must be confirmed with counsel, from the server, rather
 *  than each re-deciding whether to mention it.
 *
 *  ─────────────────────────────────────────────── erasure is not in this file
 *
 *  V5-04 / #152 owns erasure end to end — `erasure_requests`, the
 *  `IdentityVerifier` port in front of it, the `DataClassEraser` port and the
 *  `DATA_CLASSES` taxonomy behind it. This file adds nothing to that and holds
 *  no erasure state: `dataSubjectRequestType` is `access | correction`, and a
 *  person asking to be erased is sent to that flow rather than filing a second
 *  kind of record here.
 *
 *  The one erasure fact worth carrying across, because it is what makes the
 *  taxonomy's exemptions non-negotiable: `invoices.customer_name` is an input
 *  to the pre-Phase-2 document hash in `server/src/zatca/chain.ts` (`v1Hash`),
 *  and `verifyChain` **re-derives that hash from the row**. So a class that
 *  stopped treating `tax_invoice` as exempt would break the hash chain from
 *  that invoice onwards. The taxonomy states it; `server/tests/pdpl.test.ts`
 *  pins it by verifying the chain across an erasure, so it is enforced and not
 *  merely documented.
 */
import { z } from 'zod'
import { nonEmpty, ulid } from '../primitives'
import { appRow } from './common'

/* ────────────────────────────────────────────────────────── consent register */

/** Whose consent a record is about. `organization` is the tenant itself
 *  consenting as a controller (the AI opt-in is taken by an admin on the
 *  organization's behalf); `customer` and `employee` are natural persons. */
export const consentSubjectKind = z.enum(['organization', 'customer', 'employee'])
export type ConsentSubjectKind = z.infer<typeof consentSubjectKind>

/** What the consent is *for*. Order is deliberate: `ai_processing` is the first
 *  purpose because it is the one that already existed, and listing it first is
 *  what keeps it a reused record rather than a duplicated one. */
export const consentPurpose = z.enum(['ai_processing', 'marketing', 'attendance_location'])
export type ConsentPurpose = z.infer<typeof consentPurpose>

/** The purposes whose decisions live in another table and are read from it.
 *  `consent_records` refuses these at the database. */
export const REUSED_CONSENT_PURPOSES: readonly ConsentPurpose[] = ['ai_processing', 'marketing']

/** The purposes `consent_records` itself stores. */
export const STORED_CONSENT_PURPOSES: readonly ConsentPurpose[] = ['attendance_location']

/** How the consent was collected, or `platform` when it was given in the
 *  product rather than over a messaging channel. */
export const consentChannel = z.enum(['platform', 'email', 'sms', 'whatsapp'])
export type ConsentChannel = z.infer<typeof consentChannel>

/** Where in the product the decision was taken. A closed set, so a record
 *  cannot claim a collection point that does not exist. */
export const consentSource = z.enum([
  /** The org AI switch (`ai_org_settings`). */
  'ai_settings',
  /** The customer's own portal toggle (`marketing_consent_records`). */
  'portal_toggle',
  /** The punch screen's notice, acknowledged by the employee. */
  'attendance_notice',
  /** Recorded by a member of staff from a decision taken off-system. The
   *  `note` is then the only evidence of where it came from, so it is
   *  required for this source. */
  'staff_recorded',
])
export type ConsentSource = z.infer<typeof consentSource>

/** Which source table a register row was read from, so the screen and an
 *  export can both say where the evidence actually lives. */
export const consentOrigin = z.enum(['ai_org_settings', 'marketing_consent_records', 'consent_records'])
export type ConsentOrigin = z.infer<typeof consentOrigin>

/** The wording of the notice this product shows for the purposes it stores
 *  itself. Bumped when the wording changes, so a record says consent *to which
 *  text* and not merely consent on some date. The two reused purposes carry
 *  their own versions, from their own tables. */
export const CONSENT_TEXT_VERSION = '2026-10'

/** Record a decision for a purpose `consent_records` stores.
 *
 *  `granted` is the decision; the server stamps `granted_at` or `withdrawn_at`
 *  from it, so a caller cannot date a consent in the past. */
export const consentRecordCreate = z
  .object({
    subjectKind: consentSubjectKind,
    subjectId: ulid,
    purpose: consentPurpose.refine(
      (p) => STORED_CONSENT_PURPOSES.includes(p),
      'this purpose is recorded in its own table and is read from there, not written here',
    ),
    channel: consentChannel.default('platform'),
    granted: z.boolean(),
    source: consentSource,
    /** Free text naming where an off-system decision came from. Required when
     *  `source` is `staff_recorded`, because then there is no other evidence. */
    note: z.string().trim().max(500).nullable().optional(),
  })
  .strict()
  .superRefine((input, ctx) => {
    if (input.source === 'staff_recorded' && !input.note) {
      ctx.addIssue({
        code: 'custom',
        message: 'say where this decision was taken; a recorded consent with no provenance is not evidence',
        path: ['note'],
      })
    }
  })
export type ConsentRecordCreate = z.infer<typeof consentRecordCreate>

/** One line of the register, whichever table it came from. */
export const consentRegisterRow = z.object({
  subjectKind: consentSubjectKind,
  /** The organization id for `organization`, the customer or user id otherwise. */
  subjectId: ulid.nullable(),
  /** The subject as a screen names them, resolved by the server. Null when the
   *  subject's name has itself been erased. */
  subjectLabel: z.string().nullable(),
  purpose: consentPurpose,
  channel: consentChannel,
  /** The notice wording the decision was taken against. Null when the source
   *  table does not record one — which the register states rather than hides. */
  textVersion: z.string().nullable(),
  grantedAt: z.string().nullable(),
  withdrawnAt: z.string().nullable(),
  source: consentSource,
  origin: consentOrigin,
  /** The live answer: consent stands when it was granted and not withdrawn. */
  active: z.boolean(),
})
export type ConsentRegisterRow = z.infer<typeof consentRegisterRow>

export interface ConsentRegisterView {
  rows: ConsentRegisterRow[]
  /** The version this product's own notices currently carry. */
  textVersion: string
  /** The purposes read from another table, named so the screen can say so. */
  reusedPurposes: ConsentPurpose[]
  counselConfirmationRequired: true
}

/* ───────────────────────────────────────────────────── data-subject requests */

/** What the person is asking for.
 *
 *  **Access and correction only, and erasure's absence is the design.** V5-04 /
 *  #152 owns erasure: `erasure_requests` records the ask, the `IdentityVerifier`
 *  port gates it, and the `DataClassEraser` port over `DATA_CLASSES` carries it
 *  out with a per-class outcome. Offering an `erasure` type here would be a
 *  second place an erasure ask could live, which is the duplicate-store problem
 *  this file refuses one section up for consent. The portal screen says where
 *  an erasure request goes instead of quietly filing one of these. */
export const dataSubjectRequestType = z.enum(['access', 'correction'])
export type DataSubjectRequestType = z.infer<typeof dataSubjectRequestType>

export const dataSubjectRequestStatus = z.enum([
  /** Submitted and not yet looked at. */
  'received',
  /** Being checked that the person asking is the person the data is about.
   *  Identity verification against an authority is a boundary we stop at
   *  (`docs/gov-access/REGISTER.md`, G-01); today this state means a human is
   *  satisfying themselves by other means. */
  'verifying',
  /** Identity accepted, the work is being done. */
  'in_progress',
  /** Done, and `outcomeNote` says what was done. */
  'completed',
  /** Declined, and `outcomeNote` says on what ground. */
  'refused',
  /** The person withdrew the request. */
  'withdrawn',
])
export type DataSubjectRequestStatus = z.infer<typeof dataSubjectRequestStatus>

/** The request lifecycle (enforced by `checkTransition('dataSubjectRequest', …)`).
 *
 *  Forward only, and the three endings are terminal. A closed request is not
 *  reopened: the answer was given, or refused on a stated ground, or the person
 *  withdrew it, and reopening would blur which of those happened. A person who
 *  asks again raises a new request, which is the honest record of a second ask.
 *
 *  `withdrawn` is reachable from every live state, because the person may
 *  change their mind at any point before the work is finished. */
export const DATA_SUBJECT_REQUEST_STATUS_TRANSITIONS: Readonly<
  Record<DataSubjectRequestStatus, readonly DataSubjectRequestStatus[]>
> = {
  received: ['verifying', 'refused', 'withdrawn'],
  verifying: ['in_progress', 'refused', 'withdrawn'],
  in_progress: ['completed', 'refused', 'withdrawn'],
  completed: [],
  refused: [],
  withdrawn: [],
}

/** The statuses at which a request is still someone's work. */
export const DATA_SUBJECT_REQUEST_OPEN_STATUSES: readonly DataSubjectRequestStatus[] = [
  'received',
  'verifying',
  'in_progress',
]

/** A person raising their own request, from the customer portal.
 *
 *  The subject is **not** in the body: it is the authenticated customer. A
 *  request that could name its own subject would let one customer ask for
 *  another customer's data, which is the one thing a data-subject endpoint
 *  must not allow. */
export const dataSubjectRequestCreate = z
  .object({
    type: dataSubjectRequestType,
    /** What the person is asking for, in their words. Required: a correction
     *  request with no detail says nothing to correct, and an access request
     *  with no detail is still worth the person's own framing. */
    detail: nonEmpty.max(2000),
  })
  .strict()
export type DataSubjectRequestCreate = z.infer<typeof dataSubjectRequestCreate>

/** Staff moving a request along. `outcomeNote` is required for every terminal
 *  status: a request that ends with no stated outcome is not a record of a
 *  decision, it is a row that stopped. */
export const dataSubjectRequestAdvance = z
  .object({
    status: dataSubjectRequestStatus,
    outcomeNote: z.string().trim().max(2000).nullable().optional(),
    /** The version the caller read, to claim the row it was looking at.
     *
     *  Optional, and the route is safe without it: it takes a row lock, so two
     *  staff members acting at once are serialised and the loser is refused by
     *  the transition table. What sending this adds is a 409 for a screen whose
     *  data is stale, instead of a refusal that reads as a bug in the machine. */
    _version: z.number().int().positive().optional(),
  })
  .strict()
  .superRefine((input, ctx) => {
    const terminal = DATA_SUBJECT_REQUEST_STATUS_TRANSITIONS[input.status].length === 0
    if (terminal && !input.outcomeNote) {
      ctx.addIssue({
        code: 'custom',
        message: 'say what was done and on what ground; a closed request needs a stated outcome',
        path: ['outcomeNote'],
      })
    }
  })
export type DataSubjectRequestAdvance = z.infer<typeof dataSubjectRequestAdvance>

export const dataSubjectRequestRow = appRow({
  subjectKind: consentSubjectKind,
  subjectId: ulid.nullable(),
  /** The subject as a screen names them. Null once their name is erased —
   *  which is the correct answer once V5-04's `customer_contact` class has
   *  anonymised them, not a gap. */
  subjectLabel: z.string().nullable(),
  type: dataSubjectRequestType,
  status: dataSubjectRequestStatus,
  detail: z.string(),
  receivedAt: z.string(),
  /** `YYYY-MM-DD`, or null when this tenant has not configured a response
   *  period. Null means "no deadline is asserted", never "no deadline". */
  dueOn: z.string().nullable(),
  handledBy: ulid.nullable(),
  handledByName: z.string().nullable(),
  outcomeNote: z.string().nullable(),
})
export type DataSubjectRequestRow = z.infer<typeof dataSubjectRequestRow>

export interface DataSubjectRequestsView {
  rows: DataSubjectRequestRow[]
  /** This tenant's configured response period, or null when unset. */
  responseDays: number | null
  counselConfirmationRequired: true
}

/* ───────────────────────────────────────────────────────── tenant settings */

/** The per-tenant response period.
 *
 *  `null` is a real and expected value: it means nobody has told this product
 *  what the period is, so no request gets a due date. Clearing it back to null
 *  is allowed for the same reason — a tenant that learns its previous figure
 *  was wrong should be able to withdraw it rather than replace it with another
 *  guess. The bound is a sanity range on a number of days, not a legal claim. */
export const pdplSettingsPatch = z
  .object({
    responseDays: z.number().int().min(1).max(365).nullable(),
  })
  .strict()
export type PdplSettingsPatch = z.infer<typeof pdplSettingsPatch>

export interface PdplSettingsView {
  responseDays: number | null
  updatedAt: string | null
  counselConfirmationRequired: true
}
