/** Fuel log: every query behind the import, a single fill and the
 *  reconciliation.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. Every read runs under the
 *  caller's RLS, which is what keeps a plate or a vehicle id from another
 *  tenant from resolving to someone else's car.
 */
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import { fuelLogs, vehicles } from '../../db/schema'
import type { Principal, Tx } from '../../db/tenant'
import { onAssignedVehicles } from '../collections/own-scope.repository'

export type FuelLogRow = typeof fuelLogs.$inferSelect

/* ──────────────────────────────────────────────────────────── vehicles */

/** Every live vehicle the caller can see, with what a plate lookup needs.
 *  The plate comparison is the service's, because the stored plate keeps its
 *  spacing and a file's may not. */
export function listLiveVehiclePlates(tx: Tx) {
  return tx
    .select({
      id: vehicles.id,
      plate: vehicles.plate,
      makeModel: vehicles.makeModel,
      tankCapacity: vehicles.tankCapacityLitres,
    })
    .from(vehicles)
    .where(isNull(vehicles.deletedAt))
}

/** One live vehicle by id. */
export async function findLiveVehicle(
  tx: Tx,
  id: string,
): Promise<{ id: string; makeModel: string } | undefined> {
  const [row] = await tx
    .select({
      id: vehicles.id,
      makeModel: vehicles.makeModel,
    })
    .from(vehicles)
    .where(and(eq(vehicles.id, id), isNull(vehicles.deletedAt)))
    .limit(1)
  return row
}

/** The recorded tank sizes of these vehicles. */
export function listTankCapacities(tx: Tx, vehicleIds: string[]) {
  return tx
    .select({ id: vehicles.id, tankCapacity: vehicles.tankCapacityLitres })
    .from(vehicles)
    .where(inArray(vehicles.id, vehicleIds))
}

/* ─────────────────────────────────────────────────────────── fuel logs */

/** The live fills of these vehicles, with the fields that make a fill the
 *  same fill. */
export function listLiveFillKeys(tx: Tx, vehicleIds: string[]) {
  return tx
    .select({
      vehicleId: fuelLogs.vehicleId,
      litres: fuelLogs.litres,
      priceHalalasPerLitre: fuelLogs.priceHalalasPerLitre,
      odometerKm: fuelLogs.odometerKm,
      filledAt: fuelLogs.filledAt,
    })
    .from(fuelLogs)
    .where(and(inArray(fuelLogs.vehicleId, vehicleIds), isNull(fuelLogs.deletedAt)))
}

export async function insertFuelLog(
  tx: Tx,
  values: typeof fuelLogs.$inferInsert,
): Promise<FuelLogRow | undefined> {
  const [row] = await tx.insert(fuelLogs).values(values).returning()
  return row
}

export interface ReconciliationFill {
  id: string
  vehicleId: string
  vehicleLabel: string
  litres: number
  odometerKm: number | null
  station: string
  driverName: string | null
  totalHalalas: number
  filledAt: Date
}

/** The live fills in the caller's scope, optionally one vehicle's, in time
 *  order (then id, so two fills at one instant keep a stable order). */
export async function listFillsForReconciliation(
  tx: Tx,
  principal: Principal,
  vehicleId: string | undefined,
): Promise<ReconciliationFill[]> {
  const conditions = [isNull(fuelLogs.deletedAt), onAssignedVehicles(tx, principal, fuelLogs.vehicleId)]
  if (vehicleId) conditions.push(eq(fuelLogs.vehicleId, vehicleId))

  return (await tx
    .select({
      id: fuelLogs.id,
      vehicleId: fuelLogs.vehicleId,
      vehicleLabel: fuelLogs.vehicleLabel,
      litres: fuelLogs.litres,
      odometerKm: fuelLogs.odometerKm,
      station: fuelLogs.station,
      driverName: fuelLogs.driverName,
      totalHalalas: fuelLogs.totalHalalas,
      filledAt: fuelLogs.filledAt,
    })
    .from(fuelLogs)
    .where(and(...conditions))
    .orderBy(sql`${fuelLogs.filledAt} asc`, sql`${fuelLogs.id} asc`)) as unknown as ReconciliationFill[]
}
