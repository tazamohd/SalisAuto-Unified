/** Service reminders: every query behind the reminder list, raising a
 *  reminder against a vehicle, sending it and changing its status.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The evaluation rule's
 *  own queries (the km crossing and the list sweep) stay in
 *  `src/service-reminders.ts`, which the odometer capture also calls.
 */
import { and, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { customers, invoices, jobCards, serviceReminders, vehicles } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type ReminderRow = typeof serviceReminders.$inferSelect

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/* ──────────────────────────────────────────────────────────────── list */

export async function statusSummary(tx: Tx): Promise<Record<string, number | null> | undefined> {
  const [summary] = await rows<Record<string, number | null>>(
    tx,
    sql`
      select
        count(*)::int                                                        as total,
        count(*) filter (where status = 'pending')::int                      as pending,
        count(*) filter (where status = 'due')::int                          as due,
        count(*) filter (where status = 'sent')::int                         as sent,
        count(*) filter (where status = 'done')::int                         as done,
        count(*) filter (where status = 'dismissed')::int                    as dismissed
      from ${serviceReminders} r
      where r.deleted_at is null
    `,
  )
  return summary
}

export interface ReminderListRow {
  id: string
  vehicle_id: string
  plate: string
  service_type: string
  due_km: number | null
  due_date: string | null
  created_from: string
  source_id: string | null
  status: string
  notes: string | null
  sent_at: string | Date | null
  version: number
  created_at: string | Date
}

/** Due reminders first, newest first; narrowed to one vehicle when `vehicleId`
 *  is not empty. */
export function listReminders(tx: Tx, vehicleId: string, limit: number): Promise<ReminderListRow[]> {
  const vehicleFilter = vehicleId
    ? sql`and r.vehicle_id = ${vehicleId}`
    : sql``
  return rows<ReminderListRow>(
    tx,
    sql`
      select r.id, r.vehicle_id, v.plate, r.service_type, r.due_km, r.due_date::text as due_date,
             r.created_from, r.source_id, r.status, r.notes, r.sent_at, r.version, r.created_at
        from ${serviceReminders} r
        join ${vehicles} v on v.id = r.vehicle_id
       where r.deleted_at is null ${vehicleFilter}
       order by (r.status = 'due') desc, r.created_at desc
       limit ${limit}
    `,
  )
}

/* ──────────────────────────────────────────────────────────── reminders */

/** One live reminder, locked for the change that follows. */
export async function findReminderForUpdate(tx: Tx, id: string): Promise<ReminderRow | undefined> {
  const [row] = await tx
    .select()
    .from(serviceReminders)
    .where(and(eq(serviceReminders.id, id), isNull(serviceReminders.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

export async function insertReminder(
  tx: Tx,
  values: typeof serviceReminders.$inferInsert,
): Promise<ReminderRow | undefined> {
  const [row] = await tx.insert(serviceReminders).values(values).returning()
  return row
}

export async function updateReminder(
  tx: Tx,
  id: string,
  values: Partial<typeof serviceReminders.$inferInsert>,
): Promise<ReminderRow | undefined> {
  const [row] = await tx.update(serviceReminders).set(values).where(eq(serviceReminders.id, id)).returning()
  return row
}

/* ───────────────────────────────────────────── vehicle, source, customer */

export async function findVehicle(tx: Tx, orgId: string, vehicleId: string) {
  const [vehicle] = await tx
    .select({ id: vehicles.id, branchId: vehicles.branchId, mileageKm: vehicles.mileageKm })
    .from(vehicles)
    .where(
      and(
        eq(vehicles.id, vehicleId),
        eq(vehicles.orgId, orgId),
        isNull(vehicles.deletedAt),
      ),
    )
    .limit(1)
  return vehicle
}

export async function findJobCard(tx: Tx, orgId: string, id: string): Promise<{ id: string } | undefined> {
  const [job] = await tx
    .select({ id: jobCards.id })
    .from(jobCards)
    .where(and(eq(jobCards.id, id), eq(jobCards.orgId, orgId), isNull(jobCards.deletedAt)))
    .limit(1)
  return job
}

export async function findInvoice(tx: Tx, orgId: string, id: string): Promise<{ id: string } | undefined> {
  const [invoice] = await tx
    .select({ id: invoices.id })
    .from(invoices)
    .where(
      and(eq(invoices.id, id), eq(invoices.orgId, orgId), isNull(invoices.deletedAt)),
    )
    .limit(1)
  return invoice
}

/** The plate and owner of the vehicle a reminder is about. */
export async function findVehicleContact(tx: Tx, vehicleId: string) {
  const [vehicle] = await tx
    .select({ plate: vehicles.plate, customerId: vehicles.customerId })
    .from(vehicles)
    .where(and(eq(vehicles.id, vehicleId), isNull(vehicles.deletedAt)))
    .limit(1)
  return vehicle
}

export async function findCustomerPhone(tx: Tx, customerId: string) {
  const [customer] = await tx
    .select({ phone: customers.phone })
    .from(customers)
    .where(and(eq(customers.id, customerId), isNull(customers.deletedAt)))
    .limit(1)
  return customer
}
