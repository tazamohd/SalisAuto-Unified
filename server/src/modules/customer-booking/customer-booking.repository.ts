/** Every query behind a customer booking their own visit. Each takes the
 *  caller's `tx`, opened by `withTenant()`: under the `self` scope the
 *  database leaves only the customer's own cars and visits, at every branch,
 *  their own record and the branch they are registered at, so another
 *  customer's id finds nothing. */
import { and, asc, count, eq, gt, inArray, isNull, or, sql } from 'drizzle-orm'
import { appointments, branches, customers, services, vehicles } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export async function findOwnVehicle(tx: Tx, customerId: string, id: string) {
  const [row] = await tx
    .select({
      id: vehicles.id,
      plate: vehicles.plate,
      makeModel: vehicles.makeModel,
      vehicleBrand: vehicles.vehicleBrand,
      vehicleSeries: vehicles.vehicleSeries,
      vehicleModel: vehicles.vehicleModel,
      vehicleYear: vehicles.vehicleYear,
      vin: vehicles.vin,
    })
    .from(vehicles)
    .where(and(eq(vehicles.id, id), eq(vehicles.customerId, customerId), isNull(vehicles.deletedAt)))
    .limit(1)
  return row
}

export async function findCustomerName(tx: Tx, customerId: string): Promise<string | undefined> {
  const [row] = await tx
    .select({ name: customers.name })
    .from(customers)
    .where(and(eq(customers.id, customerId), isNull(customers.deletedAt)))
    .limit(1)
  return row?.name
}

export async function findBranch(tx: Tx, id: string) {
  const [row] = await tx
    .select({ name: branches.name, nameAr: branches.nameAr })
    .from(branches)
    .where(and(eq(branches.id, id), isNull(branches.deletedAt)))
    .limit(1)
  return row
}

export function listServices(tx: Tx, orgId: string) {
  return tx
    .select({
      id: services.id,
      icon: services.icon,
      label: services.label,
      labelAr: services.labelAr,
      durationMins: services.durationMins,
      priceHalalas: services.priceHalalas,
    })
    .from(services)
    .where(and(eq(services.orgId, orgId), isNull(services.deletedAt)))
    .orderBy(asc(services.createdAt), asc(services.id))
}

/** The visit this customer already has for this car at this moment, still to
 *  come: waiting for the desk, or confirmed by it. */
export async function findHeldVisit(
  tx: Tx,
  held: { customerId: string; vehicleId: string; scheduledDate: string; startMinute: number },
) {
  const [row] = await tx
    .select()
    .from(appointments)
    .where(
      and(
        eq(appointments.customerId, held.customerId),
        eq(appointments.vehicleId, held.vehicleId),
        eq(appointments.scheduledDate, held.scheduledDate),
        eq(appointments.startMinute, held.startMinute),
        inArray(appointments.status, ['awaiting', 'confirmed']),
        isNull(appointments.deletedAt),
      ),
    )
    .orderBy(asc(appointments.createdAt), asc(appointments.id))
    .limit(1)
  return row
}

/** How many visits this customer still has to come, waiting or confirmed, at
 *  every branch. */
export async function countOpenVisits(
  tx: Tx,
  customerId: string,
  now: { today: string; minute: number },
): Promise<number> {
  const [row] = await tx
    .select({ held: count() })
    .from(appointments)
    .where(
      and(
        eq(appointments.customerId, customerId),
        inArray(appointments.status, ['awaiting', 'confirmed']),
        or(
          gt(appointments.scheduledDate, now.today),
          and(eq(appointments.scheduledDate, now.today), gt(appointments.startMinute, now.minute)),
        ),
        isNull(appointments.deletedAt),
      ),
    )
  return row?.held ?? 0
}

/** Holds this customer's other bookings back until the transaction ends, so
 *  two sent at once for different days are counted one after the other. */
export async function lockCustomerBookings(tx: Tx, orgId: string, customerId: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`customer-bookings:${orgId}:${customerId}`}, 0))`)
}

/** When a bay is held on a date, through `appointment_bay_slots` (0171): the
 *  times only, and nothing about whose bookings they are. */
export async function takenTimes(tx: Tx, bay: string, date: string) {
  return (await tx.execute(sql`
    select start_minute as "startMinute", duration_mins as "durationMins"
      from appointment_bay_slots(${date}::date, ${bay}, null)
  `)) as unknown as { startMinute: number; durationMins: number }[]
}
