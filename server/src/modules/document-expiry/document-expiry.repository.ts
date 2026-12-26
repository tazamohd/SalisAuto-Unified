/** Document expiry: every query behind a vehicle's own papers, the
 *  outstanding expiry alerts, and the tenant's lead times.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so row
 *  level security already limits it to what the caller may see) and returns
 *  rows, or `undefined` when nothing matched.
 */
import { and, asc, eq, isNull, ne, sql } from 'drizzle-orm'
import { documentExpirySettings, expiryAlerts, vehicleDocuments, vehicles } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type VehicleDocumentDbRow = typeof vehicleDocuments.$inferSelect

/* ─────────────────────────────────────────────────── vehicle documents */

/** The live documents filed against one vehicle, soonest expiry first. */
export function listVehicleDocuments(tx: Tx, vehicleId: string) {
  return tx
    .select({
      id: vehicleDocuments.id,
      version: vehicleDocuments.version,
      createdAt: vehicleDocuments.createdAt,
      updatedAt: vehicleDocuments.updatedAt,
      vehicleId: vehicleDocuments.vehicleId,
      kind: vehicleDocuments.kind,
      reference: vehicleDocuments.reference,
      issueDate: vehicleDocuments.issueDate,
      expiryDate: vehicleDocuments.expiryDate,
      notes: vehicleDocuments.notes,
    })
    .from(vehicleDocuments)
    .where(
      and(
        eq(vehicleDocuments.vehicleId, vehicleId),
        isNull(vehicleDocuments.deletedAt),
      ),
    )
    .orderBy(asc(vehicleDocuments.expiryDate))
}

export type VehicleDocumentListRow = Awaited<ReturnType<typeof listVehicleDocuments>>[number]

export async function findLiveVehicle(tx: Tx, vehicleId: string): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .select({ id: vehicles.id })
    .from(vehicles)
    .where(and(eq(vehicles.id, vehicleId), isNull(vehicles.deletedAt)))
    .limit(1)
  return row
}

/** Soft-deletes every live document of this kind on this vehicle. */
export async function retireVehicleDocuments(tx: Tx, vehicleId: string, kind: string): Promise<void> {
  await tx
    .update(vehicleDocuments)
    .set({ deletedAt: new Date() })
    .where(
      and(
        eq(vehicleDocuments.vehicleId, vehicleId),
        eq(vehicleDocuments.kind, kind),
        isNull(vehicleDocuments.deletedAt),
      ),
    )
}

export async function insertVehicleDocument(
  tx: Tx,
  values: typeof vehicleDocuments.$inferInsert,
): Promise<VehicleDocumentDbRow | undefined> {
  const [row] = await tx.insert(vehicleDocuments).values(values).returning()
  return row
}

export async function updateLiveVehicleDocument(
  tx: Tx,
  id: string,
  values: Partial<typeof vehicleDocuments.$inferInsert>,
): Promise<VehicleDocumentDbRow | undefined> {
  const [row] = await tx
    .update(vehicleDocuments)
    .set(values)
    .where(and(eq(vehicleDocuments.id, id), isNull(vehicleDocuments.deletedAt)))
    .returning()
  return row
}

export async function softDeleteVehicleDocument(
  tx: Tx,
  id: string,
  userId: string,
): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .update(vehicleDocuments)
    .set({ deletedAt: new Date(), updatedBy: userId })
    .where(and(eq(vehicleDocuments.id, id), isNull(vehicleDocuments.deletedAt)))
    .returning({ id: vehicleDocuments.id })
  return row
}

/* ──────────────────────────────────────────────────────────── alerts */

/** Certificate alerts name a colleague: only a caller who may read staff
 *  records gets them. */
const visibleKinds = (staffRecords: boolean) =>
  staffRecords ? undefined : ne(expiryAlerts.subjectKind, 'certificate')

/** A certificate's alert means something only while the certificate is
 *  active and its holder still works here. */
const stillHeld = sql`(${expiryAlerts.subjectKind} <> 'certificate' or exists (
  select 1 from employee_certificates c
    join employees e on e.org_id = c.org_id and e.id = c.employee_id
     and e.deleted_at is null and e.status <> 'terminated'
   where c.org_id = ${expiryAlerts.orgId} and c.id = ${expiryAlerts.subjectId}
     and c.status = 'active' and c.deleted_at is null
))`

/** The live, unacknowledged alerts, soonest expiry first, at most `limit`. */
export function listOpenAlerts(tx: Tx, limit: number, staffRecords: boolean) {
  return tx
    .select({
      id: expiryAlerts.id,
      version: expiryAlerts.version,
      createdAt: expiryAlerts.createdAt,
      updatedAt: expiryAlerts.updatedAt,
      subjectId: expiryAlerts.subjectId,
      subjectKind: expiryAlerts.subjectKind,
      kind: expiryAlerts.kind,
      subjectLabel: expiryAlerts.subjectLabel,
      documentId: expiryAlerts.documentId,
      expiryDate: expiryAlerts.expiryDate,
      thresholdDays: expiryAlerts.thresholdDays,
      daysLeftAtFire: expiryAlerts.daysLeftAtFire,
      severity: expiryAlerts.severity,
      notificationId: expiryAlerts.notificationId,
      acknowledgedAt: expiryAlerts.acknowledgedAt,
    })
    .from(expiryAlerts)
    .where(and(isNull(expiryAlerts.deletedAt), isNull(expiryAlerts.acknowledgedAt), visibleKinds(staffRecords), stillHeld))
    .orderBy(asc(expiryAlerts.expiryDate))
    .limit(limit)
}

export type AlertListRow = Awaited<ReturnType<typeof listOpenAlerts>>[number]

export async function acknowledgeAlert(
  tx: Tx,
  id: string,
  staffRecords: boolean,
): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .update(expiryAlerts)
    .set({ acknowledgedAt: new Date() })
    .where(and(eq(expiryAlerts.id, id), isNull(expiryAlerts.deletedAt), visibleKinds(staffRecords)))
    .returning({ id: expiryAlerts.id })
  return row
}

/* ─────────────────────────────────────────────────────────── settings */

export async function updateLeadTimes(tx: Tx, orgId: string, leadTimes: number[]): Promise<void> {
  await tx
    .update(documentExpirySettings)
    .set({ leadTimes })
    .where(
      and(
        eq(documentExpirySettings.orgId, orgId),
        isNull(documentExpirySettings.deletedAt),
      ),
    )
}
