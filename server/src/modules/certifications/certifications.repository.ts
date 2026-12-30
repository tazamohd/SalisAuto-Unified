/** Every query behind staff certificates. Each names the organization itself
 *  as well as running under the caller's row-level security. */
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import {
  certificateTypes,
  documents,
  employeeCertificates,
  employees,
  expiryAlerts,
  technicians,
  trainingCourses,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type TypeRow = typeof certificateTypes.$inferSelect
export type CertificateRow = typeof employeeCertificates.$inferSelect

const liveType = (orgId: string) => and(eq(certificateTypes.orgId, orgId), isNull(certificateTypes.deletedAt))
const liveCertificate = (orgId: string) =>
  and(eq(employeeCertificates.orgId, orgId), isNull(employeeCertificates.deletedAt))

/* ─────────────────────────────────────────────────────────────── types */

export function listTypes(tx: Tx, orgId: string): Promise<TypeRow[]> {
  return tx.select().from(certificateTypes).where(liveType(orgId)).orderBy(asc(certificateTypes.name))
}

export async function findType(tx: Tx, orgId: string, id: string): Promise<TypeRow | undefined> {
  const [row] = await tx
    .select()
    .from(certificateTypes)
    .where(and(liveType(orgId), eq(certificateTypes.id, id)))
    .limit(1)
  return row
}

export async function findTypeByCourse(tx: Tx, orgId: string, courseCode: string): Promise<TypeRow | undefined> {
  const [row] = await tx
    .select()
    .from(certificateTypes)
    .where(and(liveType(orgId), eq(certificateTypes.issuedByCourseCode, courseCode)))
    .limit(1)
  return row
}

/** Serialises code assignment for one organization until the transaction
 *  ends, so two types saved at once cannot be handed the same `CRT_` number. */
export async function lockTypeCodes(tx: Tx, orgId: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'certificate-types:' + orgId}))`)
}

/** Every code ever used, deleted rows included, so a code is not handed out twice. */
export async function usedCodes(tx: Tx, orgId: string): Promise<Set<string>> {
  const rows = await tx
    .select({ code: certificateTypes.code })
    .from(certificateTypes)
    .where(eq(certificateTypes.orgId, orgId))
  return new Set(rows.map((row) => row.code))
}

export async function codeTaken(tx: Tx, orgId: string, code: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: certificateTypes.id })
    .from(certificateTypes)
    .where(and(liveType(orgId), eq(certificateTypes.code, code)))
    .limit(1)
  return Boolean(row)
}

export async function courseExists(tx: Tx, orgId: string, code: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: trainingCourses.id })
    .from(trainingCourses)
    .where(and(eq(trainingCourses.orgId, orgId), eq(trainingCourses.code, code), isNull(trainingCourses.deletedAt)))
    .limit(1)
  return Boolean(row)
}

export async function insertType(tx: Tx, values: typeof certificateTypes.$inferInsert): Promise<TypeRow> {
  const [row] = await tx.insert(certificateTypes).values(values).returning()
  return row
}

export async function updateType(
  tx: Tx,
  orgId: string,
  id: string,
  values: Partial<typeof certificateTypes.$inferInsert>,
): Promise<TypeRow | undefined> {
  const [row] = await tx
    .update(certificateTypes)
    .set(values)
    .where(and(liveType(orgId), eq(certificateTypes.id, id)))
    .returning()
  return row
}

/* ────────────────────────────────────────────────────────────── people */

export interface EmployeeRef {
  id: string
  name: string
  branchId: string | null
}

export async function findEmployee(tx: Tx, orgId: string, id: string): Promise<EmployeeRef | undefined> {
  const [row] = await tx
    .select({ id: employees.id, name: employees.name, branchId: employees.branchId })
    .from(employees)
    .where(and(eq(employees.orgId, orgId), eq(employees.id, id), isNull(employees.deletedAt)))
    .limit(1)
  return row
}

export async function findEmployeeByUser(tx: Tx, orgId: string, userId: string): Promise<EmployeeRef | undefined> {
  const [row] = await tx
    .select({ id: employees.id, name: employees.name, branchId: employees.branchId })
    .from(employees)
    .where(and(eq(employees.orgId, orgId), eq(employees.userId, userId), isNull(employees.deletedAt)))
    .limit(1)
  return row
}

/** The login a technician record is linked to; `undefined` when the record is
 *  not one the caller can see. */
export async function findTechnician(
  tx: Tx,
  orgId: string,
  id: string,
): Promise<{ userId: string | null } | undefined> {
  const [row] = await tx
    .select({ userId: technicians.userId })
    .from(technicians)
    .where(and(eq(technicians.orgId, orgId), eq(technicians.id, id), isNull(technicians.deletedAt)))
    .limit(1)
  return row
}

/** A live document of this organization filed against this employee. A
 *  certificate attaches nothing else, so reading a certificate's file never
 *  opens a contract or an invoice to somebody who manages staff records. */
export async function findEmployeeDocument(tx: Tx, orgId: string, employeeId: string, id: string) {
  const [row] = await tx
    .select()
    .from(documents)
    .where(
      and(
        eq(documents.orgId, orgId),
        eq(documents.id, id),
        eq(documents.entityType, 'employee'),
        eq(documents.entityId, employeeId),
        isNull(documents.deletedAt),
      ),
    )
    .limit(1)
  return row
}

export async function insertDocument(tx: Tx, values: typeof documents.$inferInsert) {
  const [row] = await tx.insert(documents).values(values).returning()
  return row
}

/* ──────────────────────────────────────────────────────── certificates */

/** Certificates with their type, newest issue first. */
export function listCertificates(tx: Tx, orgId: string, employeeId?: string) {
  return tx
    .select({ certificate: employeeCertificates, type: certificateTypes })
    .from(employeeCertificates)
    .innerJoin(
      certificateTypes,
      and(
        eq(certificateTypes.orgId, employeeCertificates.orgId),
        eq(certificateTypes.id, employeeCertificates.certificateTypeId),
      ),
    )
    .where(
      and(liveCertificate(orgId), employeeId ? eq(employeeCertificates.employeeId, employeeId) : undefined),
    )
    .orderBy(desc(employeeCertificates.issuedOn), desc(employeeCertificates.id))
}

export type CertificateWithType = Awaited<ReturnType<typeof listCertificates>>[number]

export async function lockCertificate(tx: Tx, orgId: string, id: string): Promise<CertificateRow | undefined> {
  const [row] = await tx
    .select()
    .from(employeeCertificates)
    .where(and(liveCertificate(orgId), eq(employeeCertificates.id, id)))
    .limit(1)
    .for('update')
  return row
}

export async function activeForEnrolment(tx: Tx, orgId: string, enrolmentId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: employeeCertificates.id })
    .from(employeeCertificates)
    .where(
      and(
        liveCertificate(orgId),
        eq(employeeCertificates.trainingEnrolmentId, enrolmentId),
        eq(employeeCertificates.status, 'active'),
      ),
    )
    .limit(1)
  return Boolean(row)
}

export async function insertCertificate(
  tx: Tx,
  values: typeof employeeCertificates.$inferInsert,
): Promise<CertificateRow> {
  const [row] = await tx.insert(employeeCertificates).values(values).returning()
  return row
}

/** Writes nothing when the enrolment already has its certificate; `undefined`
 *  then. The partial unique index is the arbiter, so two completions racing
 *  still leave one. */
export async function insertOncePerEnrolment(
  tx: Tx,
  values: typeof employeeCertificates.$inferInsert,
): Promise<CertificateRow | undefined> {
  const [row] = await tx
    .insert(employeeCertificates)
    .values(values)
    .onConflictDoNothing({
      target: [employeeCertificates.orgId, employeeCertificates.trainingEnrolmentId],
      where: sql`${employeeCertificates.trainingEnrolmentId} is not null`,
    })
    .returning()
  return row
}

export async function updateCertificate(
  tx: Tx,
  orgId: string,
  id: string,
  values: Partial<typeof employeeCertificates.$inferInsert>,
): Promise<CertificateRow | undefined> {
  const [row] = await tx
    .update(employeeCertificates)
    .set(values)
    .where(and(liveCertificate(orgId), eq(employeeCertificates.id, id)))
    .returning()
  return row
}

/** The holder's other certificates of one type that this newer one replaces. */
export async function olderOfSameType(
  tx: Tx,
  orgId: string,
  certificate: CertificateRow,
): Promise<string[]> {
  const rows = await tx
    .select({ id: employeeCertificates.id, expiresOn: employeeCertificates.expiresOn })
    .from(employeeCertificates)
    .where(
      and(
        liveCertificate(orgId),
        eq(employeeCertificates.employeeId, certificate.employeeId),
        eq(employeeCertificates.certificateTypeId, certificate.certificateTypeId),
      ),
    )
  return rows
    .filter(
      (row) =>
        row.id !== certificate.id &&
        row.expiresOn !== null &&
        (certificate.expiresOn === null || row.expiresOn < certificate.expiresOn),
    )
    .map((row) => row.id)
}

/** The holder's active certificates of one type that no other active one
 *  outlasts: the ones reminders are still about. */
export async function currentOfSameType(tx: Tx, orgId: string, certificate: CertificateRow): Promise<string[]> {
  const rows = await tx
    .select({ id: employeeCertificates.id, expiresOn: employeeCertificates.expiresOn })
    .from(employeeCertificates)
    .where(
      and(
        liveCertificate(orgId),
        eq(employeeCertificates.status, 'active'),
        eq(employeeCertificates.employeeId, certificate.employeeId),
        eq(employeeCertificates.certificateTypeId, certificate.certificateTypeId),
      ),
    )
  if (rows.some((row) => row.expiresOn === null)) return []
  const latest = rows.map((row) => row.expiresOn as string).sort().at(-1)
  return rows.filter((row) => row.expiresOn === latest).map((row) => row.id)
}

/** Puts retired alerts back on the list. */
export async function restoreAlerts(tx: Tx, orgId: string, certificateIds: string[]): Promise<void> {
  if (certificateIds.length === 0) return
  await tx
    .update(expiryAlerts)
    .set({ deletedAt: null })
    .where(
      and(
        eq(expiryAlerts.orgId, orgId),
        eq(expiryAlerts.subjectKind, 'certificate'),
        inArray(expiryAlerts.subjectId, certificateIds),
      ),
    )
}

/** Takes the outstanding expiry alerts of revoked or replaced certificates off
 *  the list. The rows stay, so the same threshold cannot be raised again. */
export async function retireAlerts(tx: Tx, orgId: string, certificateIds: string[]): Promise<void> {
  if (certificateIds.length === 0) return
  await tx
    .update(expiryAlerts)
    .set({ deletedAt: new Date() })
    .where(
      and(
        eq(expiryAlerts.orgId, orgId),
        eq(expiryAlerts.subjectKind, 'certificate'),
        inArray(expiryAlerts.subjectId, certificateIds),
        isNull(expiryAlerts.deletedAt),
      ),
    )
}
