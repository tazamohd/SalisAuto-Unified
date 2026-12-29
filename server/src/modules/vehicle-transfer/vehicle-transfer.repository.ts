/** The queries behind moving a car to a new owner. Each takes the caller's `tx`
 *  (opened by `withTenant()`), so row-level security limits it to what the
 *  caller may see. */
import { and, eq, isNotNull, isNull } from 'drizzle-orm'
import { customers, vehicleDocuments, vehicleParties, vehicles } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export async function findVehicleForUpdate(tx: Tx, id: string) {
  const [row] = await tx
    .select({
      id: vehicles.id,
      orgId: vehicles.orgId,
      branchId: vehicles.branchId,
      plate: vehicles.plate,
      customerId: vehicles.customerId,
      ownerName: vehicles.ownerName,
    })
    .from(vehicles)
    .where(and(eq(vehicles.id, id), isNull(vehicles.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

export async function findCustomer(tx: Tx, orgId: string, id: string) {
  const [row] = await tx
    .select({ id: customers.id, name: customers.name })
    .from(customers)
    .where(and(eq(customers.id, id), eq(customers.orgId, orgId), isNull(customers.deletedAt)))
    .limit(1)
  return row
}

export type PartyRow = typeof vehicleParties.$inferSelect

export function livePartiesForUpdate(tx: Tx, vehicleId: string): Promise<PartyRow[]> {
  return tx
    .select()
    .from(vehicleParties)
    .where(
      and(eq(vehicleParties.vehicleId, vehicleId), eq(vehicleParties.active, true), isNull(vehicleParties.deletedAt)),
    )
    .for('update')
}

export async function endParty(tx: Tx, id: string, endDate: string, userId: string): Promise<void> {
  await tx.update(vehicleParties).set({ active: false, endDate, updatedBy: userId }).where(eq(vehicleParties.id, id))
}

export async function insertParty(tx: Tx, values: typeof vehicleParties.$inferInsert): Promise<void> {
  await tx.insert(vehicleParties).values(values)
}

export async function setOwner(
  tx: Tx,
  id: string,
  values: { customerId: string; ownerName: string; updatedBy: string },
): Promise<void> {
  await tx.update(vehicles).set(values).where(eq(vehicles.id, id))
}

/** Forgets when the car's papers were last texted about: the previous owner
 *  got those texts, and the new one has had none. */
export async function forgetPaperReminders(tx: Tx, vehicleId: string, userId: string): Promise<void> {
  await tx
    .update(vehicleDocuments)
    .set({ lastRemindedAt: null, updatedBy: userId })
    .where(and(eq(vehicleDocuments.vehicleId, vehicleId), isNotNull(vehicleDocuments.lastRemindedAt)))
}
