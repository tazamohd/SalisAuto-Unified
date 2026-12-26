/** Staff certificates as something that expires, for the one expiry sweep.
 *
 *  An active certificate with an expiry date, held by a live employee, unless a
 *  longer-lasting certificate of the same type has replaced it. Each carries
 *  its type's reminder lead time and its holder's branch.
 */
import { and, eq, isNull, ne, sql } from 'drizzle-orm'
import { certificateTypes, employeeCertificates, employees } from '../db/schema'
import type { Tx } from '../db/tenant'
import type { ExpiryProvider } from './engine'

export const staffCertificatesProvider: ExpiryProvider = {
  name: 'staff-certificates',
  async list(tx: Tx, orgId: string) {
    const rows = await tx
      .select({
        id: employeeCertificates.id,
        employeeName: employeeCertificates.employeeName,
        expiresOn: employeeCertificates.expiresOn,
        typeName: certificateTypes.name,
        reminderDays: certificateTypes.reminderDays,
        branchId: employees.branchId,
      })
      .from(employeeCertificates)
      .innerJoin(
        certificateTypes,
        and(
          eq(certificateTypes.orgId, employeeCertificates.orgId),
          eq(certificateTypes.id, employeeCertificates.certificateTypeId),
        ),
      )
      .innerJoin(
        employees,
        and(eq(employees.orgId, employeeCertificates.orgId), eq(employees.id, employeeCertificates.employeeId)),
      )
      .where(
        and(
          eq(employeeCertificates.orgId, orgId),
          eq(employeeCertificates.status, 'active'),
          isNull(employeeCertificates.deletedAt),
          isNull(employees.deletedAt),
          /* Nobody is reminded about somebody who has left. */
          ne(employees.status, 'terminated'),
          sql`${employeeCertificates.expiresOn} is not null`,
          sql`not exists (
            select 1 from employee_certificates newer
             where newer.org_id = ${employeeCertificates.orgId}
               and newer.employee_id = ${employeeCertificates.employeeId}
               and newer.certificate_type_id = ${employeeCertificates.certificateTypeId}
               and newer.status = 'active' and newer.deleted_at is null
               and (newer.expires_on is null or newer.expires_on > ${employeeCertificates.expiresOn})
          )`,
        ),
      )
    return rows.map((row) => ({
      subjectKind: 'certificate' as const,
      subjectId: row.id,
      subjectLabel: `${row.employeeName} — ${row.typeName}`.slice(0, 200),
      kind: 'certificate' as const,
      documentId: row.id,
      expiryDate: row.expiresOn as string,
      leadTimes: [row.reminderDays],
      /* One reminder per certificate and date, however the type's reminder
       * time changes afterwards. */
      once: true,
      branchId: row.branchId,
    }))
  },
}
