/** Staff certificates: the types HR manages and the certificates held by
 *  employees.
 *
 *  Every certificate is "recorded by HR". No outside body is asked about it,
 *  so there is no field, state or wording that says one was checked.
 *
 *  Recorded: who holds it, which type, the number printed on it, the issue and
 *  expiry dates, an attached document, and a revocation with its reason.
 *  Derived, never stored: whether it is expiring or expired, worked out from
 *  `expiresOn` against today in the organization's own time zone.
 */
import { z } from 'zod'
import { calendarDay, isoDate, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'

export const certificateCategory = z.enum(['safety', 'technical', 'oem', 'regulatory', 'other'])
export type CertificateCategory = z.infer<typeof certificateCategory>

/** The reminder lead time a type has when HR states none. */
export const DEFAULT_CERTIFICATE_REMINDER_DAYS = 30

export const certificateTypeCreate = z.object({
  /** `CRT_0001`. Server-assigned within the tenant when omitted. */
  code: z.string().regex(/^[A-Z][A-Z0-9_]{0,23}$/).optional(),
  name: nonEmpty.max(200),
  nameAr: z.string().trim().max(200).nullable().optional(),
  issuingBody: z.string().trim().max(160).nullable().optional(),
  category: certificateCategory.optional(),
  /** Months a certificate of this type lasts; null means it does not expire. */
  validityMonths: z.number().int().min(1).max(120).nullable().optional(),
  reminderDays: z.number().int().min(0).max(365).optional(),
  requiresDocument: z.boolean().optional(),
  /** Completing this course issues a certificate of this type. */
  issuedByCourseCode: z.string().trim().min(1).max(16).nullable().optional(),
  active: z.boolean().optional(),
})
export type CertificateTypeCreate = z.infer<typeof certificateTypeCreate>

export const certificateTypeUpdate = certificateTypeCreate.omit({ code: true }).partial()
export type CertificateTypeUpdate = z.infer<typeof certificateTypeUpdate>

export const certificateTypeRow = appRow({
  code: z.string(),
  name: z.string(),
  nameAr: z.string().nullable(),
  issuingBody: z.string().nullable(),
  category: certificateCategory,
  validityMonths: z.number().int().nullable(),
  reminderDays: z.number().int(),
  requiresDocument: z.boolean(),
  issuedByCourseCode: z.string().nullable(),
  active: z.boolean(),
})
export type CertificateTypeRow = z.infer<typeof certificateTypeRow>

/** A real day from 1900 on: years 0 to 99 are read as 19xx downstream, and
 *  year 0 is no day at all to Postgres. */
const certificateDay = calendarDay.refine((value) => value >= '1900-01-01', 'expected a date from 1900 on')

/** A certificate HR records by hand. */
export const employeeCertificateCreate = z.object({
  employeeId: ulid,
  certificateTypeId: ulid,
  certificateNumber: z.string().trim().max(60).nullable().optional(),
  issuedOn: certificateDay,
  /** Omitted: worked out from the type's validity. Null: does not expire. */
  expiresOn: certificateDay.nullable().optional(),
  documentId: ulid.nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
})
export type EmployeeCertificateCreate = z.infer<typeof employeeCertificateCreate>

/** What may change afterwards. Holder, type and issue date do not: a wrong
 *  record is revoked and entered again. */
export const employeeCertificateUpdate = z
  .object({
    certificateNumber: z.string().trim().max(60).nullable(),
    documentId: ulid.nullable(),
    notes: z.string().trim().max(1000).nullable(),
  })
  .partial()
  .strict()
export type EmployeeCertificateUpdate = z.infer<typeof employeeCertificateUpdate>

export const employeeCertificateRevoke = z.object({ reason: nonEmpty.max(500) })
export type EmployeeCertificateRevoke = z.infer<typeof employeeCertificateRevoke>

/** What a certificate is today. Derived on every read. */
export const certificateState = z.enum(['valid', 'expiring', 'expired', 'revoked'])
export type CertificateState = z.infer<typeof certificateState>

export const certificateSource = z.enum(['manual', 'training'])

export const employeeCertificateRow = appRow({
  employeeId: ulid,
  employeeName: z.string(),
  certificateTypeId: ulid,
  typeName: z.string(),
  typeNameAr: z.string().nullable(),
  certificateNumber: z.string().nullable(),
  issuedOn: isoDate,
  expiresOn: isoDate.nullable(),
  state: certificateState,
  /** Days to the expiry date; negative once passed, null when it never expires. */
  daysLeft: z.number().int().nullable(),
  source: certificateSource,
  documentId: ulid.nullable(),
  /** The type asks for a document and none is filed yet. */
  documentMissing: z.boolean(),
  notes: z.string().nullable(),
  revokedAt: z.string().nullable(),
  revokeReason: z.string().nullable(),
})
export type EmployeeCertificateRow = z.infer<typeof employeeCertificateRow>
