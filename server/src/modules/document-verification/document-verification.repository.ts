/** Vehicle and driver documents: every query behind the list, the manual
 *  record and the verification hook (GV-02, N01/N03).
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so a
 *  document in another tenant is simply not found) and returns rows, or
 *  `undefined` when nothing matched. A document's subject is a vehicle or a
 *  driver (a `customers` row), so reads join both and keep the one that
 *  matches `subject`.
 */
import { and, eq, isNull, ne, or } from 'drizzle-orm'
import { customers, vehicleDriverDocuments, vehicles } from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'
import { onAssignedVehicles } from '../collections/own-scope.repository'

/** A document as it is read, with the subject's label joined in. */
export interface DocumentRow {
  id: string
  subject: string
  subjectId: string
  documentType: string
  referenceNumber: string | null
  issuedOn: string | null
  expiresOn: string | null
  verificationStatus: string
  verificationSource: string | null
  verifiedAt: Date | null
  verifiedBy: string | null
  verificationNote: string | null
  notes: string | null
  vehiclePlate: string | null
  driverName: string | null
  createdAt: Date
  updatedAt: Date
  version: number
}

export type DocumentInsert = typeof vehicleDriverDocuments.$inferInsert
export type StoredDocument = typeof vehicleDriverDocuments.$inferSelect

const documentColumns = {
  id: vehicleDriverDocuments.id,
  subject: vehicleDriverDocuments.subject,
  subjectId: vehicleDriverDocuments.subjectId,
  documentType: vehicleDriverDocuments.documentType,
  referenceNumber: vehicleDriverDocuments.referenceNumber,
  issuedOn: vehicleDriverDocuments.issuedOn,
  expiresOn: vehicleDriverDocuments.expiresOn,
  verificationStatus: vehicleDriverDocuments.verificationStatus,
  verificationSource: vehicleDriverDocuments.verificationSource,
  verifiedAt: vehicleDriverDocuments.verifiedAt,
  verifiedBy: vehicleDriverDocuments.verifiedBy,
  verificationNote: vehicleDriverDocuments.verificationNote,
  notes: vehicleDriverDocuments.notes,
  vehiclePlate: vehicles.plate,
  driverName: customers.name,
  createdAt: vehicleDriverDocuments.createdAt,
  updatedAt: vehicleDriverDocuments.updatedAt,
  version: vehicleDriverDocuments.version,
}

/** The documents with their subject's plate or name, both joins guarded by
 *  `subject` so a vehicle id never picks up a customer of the same id. */
function selectDocuments(tx: Tx) {
  return tx
    .select(documentColumns)
    .from(vehicleDriverDocuments)
    .leftJoin(
      vehicles,
      and(eq(vehicles.id, vehicleDriverDocuments.subjectId), eq(vehicleDriverDocuments.subject, 'vehicle')),
    )
    .leftJoin(
      customers,
      and(eq(customers.id, vehicleDriverDocuments.subjectId), eq(vehicleDriverDocuments.subject, 'driver')),
    )
}

/* ──────────────────────────────────────────────────────────── documents */

export async function findDocument(tx: Tx, id: string): Promise<DocumentRow | undefined> {
  const [row] = await selectDocuments(tx)
    .where(and(eq(vehicleDriverDocuments.id, id), isNull(vehicleDriverDocuments.deletedAt)))
    .limit(1)
  return row as DocumentRow | undefined
}

/** The live documents: all of them, one kind of subject's, or one subject's. */
export async function listDocuments(
  tx: Tx,
  principal: Principal,
  on: { subject: 'vehicle' | 'driver'; subjectId?: string } | null,
): Promise<DocumentRow[]> {
  const mine = onAssignedVehicles(tx, principal, vehicleDriverDocuments.subjectId)
  const conditions = [
    isNull(vehicleDriverDocuments.deletedAt),
    mine && or(ne(vehicleDriverDocuments.subject, 'vehicle'), mine),
  ]
  if (on) conditions.push(eq(vehicleDriverDocuments.subject, on.subject))
  if (on?.subjectId) conditions.push(eq(vehicleDriverDocuments.subjectId, on.subjectId))
  return (await selectDocuments(tx)
    .where(and(...conditions))
    .orderBy(vehicleDriverDocuments.subject, vehicleDriverDocuments.documentType)) as DocumentRow[]
}

/** A document of this type already on this subject, deleted or not. */
export async function findDocumentOfType(
  tx: Tx,
  subject: string,
  subjectId: string,
  documentType: string,
): Promise<{ id: string } | undefined> {
  const [existing] = await tx
    .select({ id: vehicleDriverDocuments.id })
    .from(vehicleDriverDocuments)
    .where(
      and(
        eq(vehicleDriverDocuments.subject, subject),
        eq(vehicleDriverDocuments.subjectId, subjectId),
        eq(vehicleDriverDocuments.documentType, documentType),
      ),
    )
    .limit(1)
  return existing
}

export async function insertDocument(tx: Tx, values: DocumentInsert): Promise<StoredDocument | undefined> {
  const [row] = await tx.insert(vehicleDriverDocuments).values(values).returning()
  return row
}

export async function updateDocument(
  tx: Tx,
  id: string,
  values: Partial<DocumentInsert>,
): Promise<StoredDocument | undefined> {
  const [row] = await tx.update(vehicleDriverDocuments).set(values).where(eq(vehicleDriverDocuments.id, id)).returning()
  return row
}

/* ───────────────────────────────────────────────────────────── subjects */

export async function findLiveVehicle(tx: Tx, id: string): Promise<{ id: string } | undefined> {
  const [hit] = await tx
    .select({ id: vehicles.id })
    .from(vehicles)
    .where(and(eq(vehicles.id, id), isNull(vehicles.deletedAt)))
    .limit(1)
  return hit
}

export async function findLiveCustomer(tx: Tx, id: string): Promise<{ id: string } | undefined> {
  const [hit] = await tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
    .limit(1)
  return hit
}
