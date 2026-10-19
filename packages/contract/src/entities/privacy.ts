/** Privacy foundation (OC-03) — consent and data-subject requests, the code
 *  the retention work (V5-04) builds on.
 *
 *  Saudi Arabia's PDPL gives a data subject rights over the personal data a
 *  controller holds: to consent and to withdraw it, to see their data, to have
 *  it corrected, to have it ported, and to have it erased. A workshop running
 *  on this system is the controller (the DPA names it so); the person whose car
 *  is fixed is the subject, and is one of this tenant's `customers`.
 *
 *  Two registers, one discipline — the same one the compliance registers keep:
 *
 *  - **A lifecycle is a table.** `DATA_SUBJECT_REQUEST_TRANSITIONS` below is the
 *    rule; `server/src/privacy-writers.ts` refuses any move not in it, and a
 *    screen's buttons only read the same table.
 *  - **Timestamps of a transition are derived, never posted** — `verifiedAt`,
 *    `startedAt`, `completedAt`, `rejectedAt` are written from the move itself.
 *  - **The subject is a link, not a copy.** A consent record carries the
 *    `customerId` and nothing else that names the person, so there is no second
 *    place their name has to be erased.
 *
 *  **Legal periods are not in this file.** How long a tax invoice must be kept,
 *  or how many days a request must be answered within, are settings an
 *  organization sets with counsel (V5-04 carries them); hard-coding a number
 *  here would be stating law this code has no business stating. What *is* here
 *  is the shape of the exemption — which classes of record an erasure must not
 *  touch, and why — because that is a property of the data model, not a period.
 */
import { z } from 'zod'
import { isoDate, nonEmpty, ulid } from '../primitives'
import { appRow, type TransitionTable } from './common'

/* ================================================================ data classes */

/** The classes of personal data the system holds about a subject. A retention
 *  policy (V5-04) is set per class; an erasure reads the same list to know what
 *  it may anonymise and what it must leave. The names are the model's, not a
 *  regulator's. */
export const dataClass = z.enum([
  /** The `customers` row itself: name, phone, email, notes. */
  'customer_pii',
  /** `vehicles` — plate, VIN, the owner name carried on the car. */
  'vehicle',
  /** Job cards, inspections, the operational history of the work. */
  'job_history',
  /** Marketing contact: campaign membership, loyalty, feedback. */
  'marketing',
  /** The consent and data-subject-request registers themselves. */
  'privacy_record',
  /** Tax invoices and credit/debit notes. */
  'invoice',
  /** Payments and receipts. */
  'payment',
  /** ZATCA submissions and their signed chain. */
  'zatca',
  /** Ledger, journals, the accounting record. */
  'accounting',
  /** The append-only audit trail. */
  'audit_log',
])
export type DataClass = z.infer<typeof dataClass>

/** Why a class is kept whole when a subject is erased. Not a period — the
 *  period is a setting (V5-04) confirmed with counsel; this is the reason the
 *  record exists at all. */
export const retentionBasis = z.enum([
  /** A record the tax authority requires the controller to keep (ZATCA). */
  'tax_record',
  /** An accounting record required by law. */
  'accounting_record',
  /** The audit trail — anonymised in place where it names a subject, never
   *  deleted, because its integrity is the point of it. */
  'immutable_audit',
])
export type RetentionBasis = z.infer<typeof retentionBasis>

export interface ErasureExemption {
  readonly dataClass: DataClass
  readonly basis: RetentionBasis
  /** For the admin screen: why this stays, in one line. Carries no period —
   *  the period is the organization's setting, confirmed with counsel. */
  readonly note: string
}

/** The classes an erasure must never delete. A right-to-erasure request leaves
 *  every record here intact (the audit trail is anonymised in place, the rest
 *  untouched) and lists what it kept, so the subject and the regulator can both
 *  see the controller kept only what the law requires it to keep.
 *
 *  The periods these are kept *for* are deliberately absent — they are
 *  organization settings marked 'confirm with counsel', not constants. */
export const ERASURE_EXEMPT_DATA_CLASSES: readonly ErasureExemption[] = [
  { dataClass: 'invoice', basis: 'tax_record', note: 'Tax invoices and notes — statutory retention (confirm period with counsel).' },
  { dataClass: 'payment', basis: 'accounting_record', note: 'Payments and receipts — accounting record (confirm period with counsel).' },
  { dataClass: 'zatca', basis: 'tax_record', note: 'ZATCA submissions and signed chain — statutory retention (confirm period with counsel).' },
  { dataClass: 'accounting', basis: 'accounting_record', note: 'Ledger and journals — accounting record (confirm period with counsel).' },
  { dataClass: 'audit_log', basis: 'immutable_audit', note: 'Audit trail — anonymised in place, never deleted.' },
]

/** Fast membership test for the exemption list. */
export const ERASURE_EXEMPT_CLASSES: ReadonlySet<DataClass> = new Set(
  ERASURE_EXEMPT_DATA_CLASSES.map((e) => e.dataClass),
)

/** Is a class safe for an erasure to anonymise or remove? */
export function isErasable(cls: DataClass): boolean {
  return !ERASURE_EXEMPT_CLASSES.has(cls)
}

/* ============================================================ consent records */

/** What the subject is consenting to. Purposes an auto workshop asks about;
 *  the list is the organization's to extend, not law. */
export const consentPurpose = z.enum([
  /** Updates about their vehicle and the work on it. */
  'service_communications',
  /** Promotions, offers, the newsletter. */
  'marketing',
  /** Processing their personal data to provide the service at all. */
  'data_processing',
  /** Sharing their data with an insurer on a claim. */
  'data_sharing_insurer',
  /** Sharing their data with suppliers or the parts network. */
  'data_sharing_parts',
  /** Analytics and AI features that profile their history. */
  'profiling',
])
export type ConsentPurpose = z.infer<typeof consentPurpose>

/** How the consent was captured — the evidence trail, not the decision. */
export const consentChannel = z.enum(['web_form', 'paper', 'phone', 'in_person', 'import'])
export type ConsentChannel = z.infer<typeof consentChannel>

/** The lawful basis the processing rests on. A proposal the organization
 *  confirms with counsel (D-privacy); the default most purposes rest on is
 *  `consent`, but service delivery may rest on `contract` and a tax record on
 *  `legal_obligation`. */
export const lawfulBasis = z.enum([
  'consent',
  'contract',
  'legal_obligation',
  'legitimate_interest',
  'vital_interest',
])
export type LawfulBasis = z.infer<typeof lawfulBasis>

export const consentRecordCreate = z.object({
  /** The data subject: one of this tenant's customers. The name is read from
   *  the customer, never copied here. */
  customerId: ulid,
  purpose: consentPurpose,
  /** The subject's decision. A record starts as whatever is first captured —
   *  granted at a web form, or refused on the phone. */
  granted: z.boolean(),
  channel: consentChannel.optional(),
  basis: lawfulBasis.optional(),
  /** Where the signed consent / the recording is kept. */
  evidenceNote: z.string().max(2000).optional(),
})
export type ConsentRecordCreate = z.infer<typeof consentRecordCreate>

/** A consent record is one standing per (subject, purpose) — withdrawing is
 *  flipping `granted`, and the audit log is the history of the flips. The
 *  subject and purpose a record is about are fixed: a different purpose is a
 *  different record. */
export const consentRecordUpdate = z.object({
  granted: z.boolean().optional(),
  channel: consentChannel.optional(),
  basis: lawfulBasis.optional(),
  evidenceNote: z.string().max(2000).optional(),
})
export type ConsentRecordUpdate = z.infer<typeof consentRecordUpdate>

export const consentRecordRow = appRow({
  id: z.string(),
  customerId: z.string(),
  purpose: consentPurpose,
  granted: z.boolean(),
  channel: consentChannel.nullable(),
  basis: lawfulBasis.nullable(),
  /** Derived from the move into `granted: true`. */
  grantedAt: z.string().nullable(),
  /** Derived from the move into `granted: false`. */
  withdrawnAt: z.string().nullable(),
  evidenceNote: z.string().nullable(),
})
export type ConsentRecordRow = z.infer<typeof consentRecordRow>

/* ====================================================== data-subject requests */

/** The right being exercised. `restriction` records a request to pause
 *  processing; it carries no automated side effect here — fulfilling it is a
 *  decision staff record — whereas `erasure`, on completion, anonymises the
 *  subject's data that no exemption keeps. */
export const dataSubjectRequestType = z.enum([
  'access',
  'portability',
  'rectification',
  'erasure',
  'restriction',
])
export type DataSubjectRequestType = z.infer<typeof dataSubjectRequestType>

export const dataSubjectRequestStatus = z.enum([
  'received',
  'verifying',
  'in_progress',
  'completed',
  'rejected',
])
export type DataSubjectRequestStatus = z.infer<typeof dataSubjectRequestStatus>

/** Received, the requester's identity verified (a right exercised by an
 *  impostor is a breach), worked, and finished — fulfilled or refused with a
 *  reason. A request can be rejected at any open stage (identity not proven,
 *  not a real subject, manifestly unfounded). Both ends are terminal: a renewed
 *  request is a new record, so the register keeps each one. */
export const DATA_SUBJECT_REQUEST_TRANSITIONS: TransitionTable<DataSubjectRequestStatus> = {
  received: ['verifying', 'rejected'],
  verifying: ['in_progress', 'rejected'],
  in_progress: ['completed', 'rejected'],
  completed: [],
  rejected: [],
}

export const dataSubjectRequestCreate = z.object({
  requestType: dataSubjectRequestType,
  /** The name the requester gave — how staff recognise who is asking before
   *  the request is matched to a customer. */
  subjectName: nonEmpty.max(200),
  /** The email or phone the requester gave, to reach them and to match. */
  subjectContact: z.string().max(254).optional(),
  /** The matched customer, once staff have linked the request to one of this
   *  tenant's records. An erasure cannot complete without it. */
  customerId: ulid.optional(),
  /** What exactly they asked for, in their words or staff's summary. */
  details: z.string().max(4000).optional(),
  /** The day the response is due. A date staff set from the organization's
   *  statutory window (a setting confirmed with counsel) — never computed here
   *  from a hard-coded period. */
  dueDate: isoDate.optional(),
})
export type DataSubjectRequestCreate = z.infer<typeof dataSubjectRequestCreate>

export const dataSubjectRequestUpdate = dataSubjectRequestCreate
  .partial()
  .omit({ requestType: true })
  .extend({
    status: dataSubjectRequestStatus.optional(),
    dueDate: isoDate.nullable().optional(),
    /** Required to move to `rejected`: a refusal with no reason is not a
     *  decision a regulator can review. */
    rejectionReason: z.string().max(2000).optional(),
  })
export type DataSubjectRequestUpdate = z.infer<typeof dataSubjectRequestUpdate>

export const dataSubjectRequestRow = appRow({
  /** `DSR-XXXXXX`. */
  id: z.string(),
  code: z.string(),
  requestType: dataSubjectRequestType,
  status: dataSubjectRequestStatus,
  subjectName: z.string(),
  subjectContact: z.string().nullable(),
  customerId: z.string().nullable(),
  details: z.string().nullable(),
  dueDate: z.string().nullable(),
  /** Derived on read: a due date in the past on a request not yet finished. */
  overdue: z.boolean(),
  verifiedAt: z.string().nullable(),
  startedAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  rejectedAt: z.string().nullable(),
  rejectionReason: z.string().nullable(),
  /** The signed-in user who last handled it, read from the principal. */
  handledBy: z.string().nullable(),
  /** On a completed erasure: the exempt classes left intact, for the screen to
   *  show what was kept and why. */
  exemptionsApplied: z.array(z.object({ dataClass, basis: retentionBasis, note: z.string() })).nullable(),
  /** On a completed erasure: how many records were anonymised. */
  recordsAffected: z.number().int().nullable(),
})
export type DataSubjectRequestRow = z.infer<typeof dataSubjectRequestRow>
