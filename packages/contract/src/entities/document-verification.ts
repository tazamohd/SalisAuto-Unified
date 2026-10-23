/** Vehicle and driver documents, and the verification hook (GV-02, N01/N03).
 *
 *  A workshop holds two kinds of paper about a car and the person who drives
 *  it: the vehicle's own **registration**, **insurance** and **periodic
 *  inspection**, and the driver's **driving licence** and **iqama**. Both are
 *  recorded by hand today. What this file fixes is the *shape of the answer* a
 *  document can give about its own authenticity, so an official check can be
 *  added later without changing a screen or a column name.
 *
 *  Three states and no fourth: `unverified`, `verified`, `failed`. A document
 *  nobody has checked is **unverified** — never "valid", never a blank that
 *  reads like a pass. `verificationSource` says who said so (`manual` today,
 *  `gov_api` when an authority does), and it is null while a document is
 *  unverified because there is no source to name yet.
 *
 *  **Nothing here asserts an authority was reached.** `gov_api` is a value a
 *  future adapter may write; no code path in this repository writes it today,
 *  because no government access is configured (see
 *  `docs/gov-access/vehicle-driver-documents.md`).
 */
import { z } from 'zod'
import { isoDate, isoDateTime, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'

/** The five documents this system would verify, and the five it records today.
 *
 *  `registration` · `insurance` · `inspection` belong to a vehicle;
 *  `driving_licence` · `iqama` belong to a person. The route enforces which
 *  half a type belongs to — a registration certificate is not a person's
 *  paper — because a document filed against the wrong subject would verify the
 *  wrong thing. */
export const VEHICLE_DRIVER_DOCUMENT_TYPES = [
  'registration',
  'insurance',
  'inspection',
  'driving_licence',
  'iqama',
] as const

export const vehicleDriverDocumentType = z.enum(VEHICLE_DRIVER_DOCUMENT_TYPES)
export type VehicleDriverDocumentType = z.infer<typeof vehicleDriverDocumentType>

/** The types that hang off a vehicle row, and those that hang off a person. */
export const VEHICLE_DOCUMENT_TYPES = ['registration', 'insurance', 'inspection'] as const
export const DRIVER_DOCUMENT_TYPES = ['driving_licence', 'iqama'] as const

/** Which record the document is filed against: a vehicle or a driver. */
export const documentSubject = z.enum(['vehicle', 'driver'])
export type DocumentSubject = z.infer<typeof documentSubject>

/** Who vouched for the document, and whether the check passed.
 *
 *  A `failed` check is a recorded fact with a reason, not an error to hide:
 *  an expired iqama is the answer the workshop most needs to see. */
export const documentVerificationStatus = z.enum(['unverified', 'verified', 'failed'])
export type DocumentVerificationStatus = z.infer<typeof documentVerificationStatus>

/** `manual` — a staff member checked the paper and wrote why. `gov_api` — an
 *  official source answered. Reserved: no adapter writes it yet. */
export const documentVerificationSource = z.enum(['manual', 'gov_api'])
export type DocumentVerificationSource = z.infer<typeof documentVerificationSource>

/** The subject a document type may be filed against, and the refusal for one
 *  that may not. A licence is a person's paper and a registration is a car's;
 *  accepting the wrong pairing would let a check on one stand in for the other. */
export function subjectForDocumentType(type: VehicleDriverDocumentType): DocumentSubject | null {
  if ((VEHICLE_DOCUMENT_TYPES as readonly string[]).includes(type)) return 'vehicle'
  if ((DRIVER_DOCUMENT_TYPES as readonly string[]).includes(type)) return 'driver'
  return null
}

/* -------------------------------------------------------------- the boundary */

/** Recording a document a staff member has in front of them. */
export const vehicleDriverDocumentCreate = z.object({
  subject: documentSubject,
  /** A `vehicles.id` for a vehicle subject, the driver's record id for a driver
   *  subject. The route resolves it inside the caller's own RLS context, so a
   *  cross-tenant id is a 404 rather than a foreign row. */
  subjectId: ulid,
  documentType: vehicleDriverDocumentType,
  /** The number printed on the document — the registration card's number, the
   *  policy number, the inspection certificate number, the licence or iqama
   *  number. Free text of a fixed width: the formats differ by authority and
   *  this system does not guess one. */
  referenceNumber: z.string().trim().max(80).nullable().optional(),
  issuedOn: isoDate.nullable().optional(),
  expiresOn: isoDate.nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
})

export type VehicleDriverDocumentCreate = z.infer<typeof vehicleDriverDocumentCreate>

/** A staff member's own check. `note` is required: an unexplained "verified"
 *  is the one row nobody can audit. */
export const manualDocumentVerification = z.object({
  /** `verified` — the paper is genuine and current. `failed` — it is not, or
   *  it no longer matches the record. Never `unverified`: that is the state a
   *  document is left in by doing nothing. */
  outcome: z.enum(['verified', 'failed']),
  note: nonEmpty.max(500),
  /** Corrects or completes the printed number when the staff member can read
   *  it more clearly than the first entry did. */
  referenceNumber: z.string().trim().max(80).nullable().optional(),
})

export type ManualDocumentVerification = z.infer<typeof manualDocumentVerification>

/** The body of a request that names the source itself. Only `manual` resolves
 *  today; `gov_api` is answered with an explicit refusal, never a guess. */
export const documentVerificationRequest = z.object({
  /** Which check to run. Absent means the manual one. */
  source: documentVerificationSource.optional(),
  outcome: z.enum(['verified', 'failed']).optional(),
  note: z.string().trim().max(500).optional(),
  referenceNumber: z.string().trim().max(80).nullable().optional(),
})

export type DocumentVerificationRequest = z.infer<typeof documentVerificationRequest>

/** A document as a screen receives it. */
export const vehicleDriverDocumentRow = appRow({
  subject: documentSubject,
  subjectId: ulid,
  /** A plate for a vehicle subject, the holder's name for a driver subject —
   *  denormalised for the list, never accepted as input. */
  subjectLabel: z.string(),
  documentType: vehicleDriverDocumentType,
  referenceNumber: z.string().nullable(),
  issuedOn: isoDate.nullable(),
  expiresOn: isoDate.nullable(),
  verificationStatus: documentVerificationStatus,
  /** Null until a check happens: there is no source behind "unverified". */
  verificationSource: documentVerificationSource.nullable(),
  verifiedAt: isoDateTime.nullable(),
  verifiedBy: ulid.nullable(),
  /** What the person who checked it wrote. The audit trail records the act;
   *  this is the reason a reader of the record can see. */
  verificationNote: z.string().nullable(),
  notes: z.string().nullable(),
})

export type VehicleDriverDocumentRow = z.infer<typeof vehicleDriverDocumentRow>

/** A localized message, carried as both languages so a client renders the one
 *  it needs without keeping its own copy of the wording in step. */
export const localizedMessage = z.object({
  en: nonEmpty,
  ar: nonEmpty,
})

export type LocalizedMessage = z.infer<typeof localizedMessage>

/** Why the official check cannot be run, and what would change that.
 *
 *  This is the seam itself. The answer is produced by the server, which knows
 *  which integrations are configured; the screen shows it and keeps its button
 *  disabled. Both halves are stated rather than implied, because a disabled
 *  control with no reason reads as a bug. */
export const officialVerificationAvailability = z.object({
  /** False until an adapter for an official source is registered **and**
   *  configured. Nothing in this repository sets it to true — the day one
   *  does, an authority has actually answered, and that is the only thing
   *  that may flip it. */
  available: z.boolean(),
  /** The port a future adapter implements — named so the screen, the API
   *  catalogue and `docs/gov-access/REGISTER.md` all point at one thing. */
  port: z.literal('DocumentVerifier'),
  /** The integration the register tracks for this row. */
  integration: z.string(),
  /** The error code the refusal carries, so a client can key on it rather than
   *  on a message string. */
  code: z.literal('external_dependency_unavailable'),
  message: localizedMessage,
  /** The open questions, in one line each — the doc file holds the full text. */
  doc: z.string(),
})

export type OfficialVerificationAvailability = z.infer<typeof officialVerificationAvailability>

/** `GET /vehicle-driver-documents` — the documents on one subject, with the
 *  official check's availability carried beside them. */
export const vehicleDriverDocumentList = z.object({
  subject: documentSubject.nullable(),
  subjectId: ulid.nullable(),
  documents: z.array(vehicleDriverDocumentRow),
  byStatus: z.object({
    unverified: z.number().int().min(0),
    verified: z.number().int().min(0),
    failed: z.number().int().min(0),
  }),
  officialVerification: officialVerificationAvailability,
})

export type VehicleDriverDocumentList = z.infer<typeof vehicleDriverDocumentList>

/** The wording both sides render for an integration that is not configured.
 *  One definition, so the API message and the disabled button cannot disagree. */
export const GOV_ACCESS_NOT_CONFIGURED_MESSAGE: LocalizedMessage = {
  en: 'Official verification needs government access, which this workshop does not have yet. A staff member can mark the document verified or failed with a note instead.',
  ar: 'التوثيق الرسمي يحتاج إلى وصول حكومي لم يُمنح بعد. يمكن لموظف تحديد المستند كموثّق أو غير موثّق مع ملاحظة بدلًا من ذلك.',
}