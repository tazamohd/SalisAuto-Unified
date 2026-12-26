/** Every query behind the services a booking carries (`appointment_services`,
 *  0204) and the number it is given. Each takes the caller's `tx`, opened by
 *  `withTenant()`, and names the organization. */
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { appointmentServices, services } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type AppointmentServiceRecord = typeof appointmentServices.$inferSelect

const listed = {
  id: services.id,
  label: services.label,
  labelAr: services.labelAr,
  durationMins: services.durationMins,
  priceHalalas: services.priceHalalas,
}

/** The organization's live services with these ids, in no order. */
export function findServices(tx: Tx, orgId: string, ids: readonly string[]) {
  return tx
    .select(listed)
    .from(services)
    .where(and(eq(services.orgId, orgId), inArray(services.id, [...ids]), isNull(services.deletedAt)))
}

/** The live service of this name, trimmed and case-insensitive; the oldest
 *  when a list from before duplicates were refused holds two. */
export async function findServiceByLabel(tx: Tx, orgId: string, label: string) {
  const [row] = await tx
    .select(listed)
    .from(services)
    .where(
      and(eq(services.orgId, orgId), isNull(services.deletedAt), sql`lower(btrim(${services.label})) = lower(btrim(${label}))`),
    )
    .orderBy(asc(services.createdAt), asc(services.id))
    .limit(1)
  return row
}

/** The services of these bookings, each booking's in the order picked. */
export function linesOf(tx: Tx, appointmentIds: readonly string[]): Promise<AppointmentServiceRecord[]> {
  return tx
    .select()
    .from(appointmentServices)
    .where(and(inArray(appointmentServices.appointmentId, [...appointmentIds]), isNull(appointmentServices.deletedAt)))
    .orderBy(asc(appointmentServices.appointmentId), asc(appointmentServices.position))
}

export async function deleteLines(tx: Tx, appointmentId: string): Promise<void> {
  await tx.delete(appointmentServices).where(eq(appointmentServices.appointmentId, appointmentId))
}

export async function insertLines(tx: Tx, values: (typeof appointmentServices.$inferInsert)[]): Promise<void> {
  await tx.insert(appointmentServices).values(values)
}

/** Moves the organization's booking counter on by one (0204). The counter row
 *  stays locked until the transaction ends. */
export async function nextNumber(tx: Tx): Promise<string> {
  const rows = (await tx.execute(sql`select next_appointment_number() as number`)) as unknown as { number: string }[]
  return rows[0]!.number
}
