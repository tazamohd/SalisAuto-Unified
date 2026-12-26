/** Staff certificates (0208) and training sessions (0209). The CHECKs, composite
 *  foreign keys and row-level security are in those migrations. */
import { sql } from 'drizzle-orm'
import { boolean, date, index, integer, pgTable, text, timestamp, uniqueIndex, varchar } from 'drizzle-orm/pg-core'
import { ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'

/** Organization-wide: `branch_id` is always NULL. */
export const certificateTypes = pgTable(
  'certificate_types',
  {
    ...tenant,
    code: varchar('code', { length: 24 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    nameAr: varchar('name_ar', { length: 200 }),
    issuingBody: varchar('issuing_body', { length: 160 }),
    category: varchar('category', { length: 16 }).notNull().default('other'),
    validityMonths: integer('validity_months'),
    reminderDays: integer('reminder_days').notNull().default(30),
    requiresDocument: boolean('requires_document').notNull().default(false),
    issuedByCourseCode: varchar('issued_by_course_code', { length: 16 }),
    active: boolean('active').notNull().default(true),
  },
  (t) => ({
    codePerOrg: uniqueIndex('certificate_types_org_code_idx')
      .on(t.orgId, t.code)
      .where(sql`${t.deletedAt} is null`),
    coursePerOrg: uniqueIndex('certificate_types_org_course_idx')
      .on(t.orgId, t.issuedByCourseCode)
      .where(sql`${t.issuedByCourseCode} is not null and ${t.deletedAt} is null`),
  }),
)

/** One certificate an employee holds, as HR recorded it. `status` is `active`
 *  or `revoked`; whether it has expired is derived from `expiresOn`. */
export const employeeCertificates = pgTable(
  'employee_certificates',
  {
    ...tenant,
    employeeId: varchar('employee_id', { length: ULID_LENGTH }).notNull(),
    employeeName: varchar('employee_name', { length: 200 }).notNull(),
    certificateTypeId: varchar('certificate_type_id', { length: ULID_LENGTH }).notNull(),
    certificateNumber: varchar('certificate_number', { length: 60 }),
    issuedOn: date('issued_on').notNull(),
    expiresOn: date('expires_on'),
    status: varchar('status', { length: 16 }).notNull().default('active'),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    revokedBy: varchar('revoked_by', { length: ULID_LENGTH }),
    revokeReason: text('revoke_reason'),
    source: varchar('source', { length: 12 }).notNull().default('manual'),
    trainingEnrolmentId: varchar('training_enrolment_id', { length: ULID_LENGTH }),
    documentId: varchar('document_id', { length: ULID_LENGTH }),
    recordedBy: varchar('recorded_by', { length: ULID_LENGTH }),
    notes: text('notes'),
  },
  (t) => ({
    byEmployee: index('employee_certificates_employee_idx').on(t.orgId, t.employeeId),
    byExpiry: index('employee_certificates_expiry_idx')
      .on(t.orgId, t.expiresOn)
      .where(sql`${t.status} = 'active' and ${t.deletedAt} is null`),
    onePerEnrolment: uniqueIndex('employee_certificates_org_enrolment_idx')
      .on(t.orgId, t.trainingEnrolmentId)
      .where(sql`${t.trainingEnrolmentId} is not null`),
    oncePerNumber: uniqueIndex('employee_certificates_number_idx')
      .on(t.orgId, t.certificateTypeId, t.certificateNumber)
      .where(sql`${t.certificateNumber} is not null and ${t.status} = 'active' and ${t.deletedAt} is null`),
  }),
)

/** A dated sitting of a course. `branch_id` is the course's branch, NULL for
 *  an organization-wide course. */
export const trainingSessions = pgTable(
  'training_sessions',
  {
    ...tenant,
    courseCode: varchar('course_code', { length: 16 }).notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    location: varchar('location', { length: 200 }).notNull(),
    trainerName: varchar('trainer_name', { length: 200 }).notNull(),
    capacity: integer('capacity'),
    status: varchar('status', { length: 12 }).notNull().default('scheduled'),
    notes: text('notes'),
  },
  (t) => ({
    byStart: index('training_sessions_org_idx').on(t.orgId, t.startsAt).where(sql`${t.deletedAt} is null`),
  }),
)
