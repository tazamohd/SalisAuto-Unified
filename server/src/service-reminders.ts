/** Service reminders (kilometre-based) — the evaluation rule, split across the
 *  two moments that can make a reminder due.
 *
 *  **The km half runs inside the odometer capture.** `crossDueServiceReminders`
 *  is called by `recordOdometerReading` in the capture's own transaction, so a
 *  reading that reaches a reminder's threshold makes the reminder due
 *  atomically with the reading itself — the reading is the fact, the
 *  reminder's due-ness is its consequence, and neither can land without the
 *  other. It files no notification: the capture must not wait on an inbox.
 *
 *  **The date half (and the km safety net) run in the list sweep.**
 *  `sweepDueServiceReminders` flips what the capture could not have seen — a
 *  `due_date` that has passed, and any km bound the vehicle's recorded
 *  mileage already covers — in one transaction of its own, and returns what
 *  it flipped. The caller files the staff notifications **after that commit**
 *  (the rule `notifications/events.ts` states): the flip is the record, the
 *  notification is a consequence, and a push fault must never fail the read
 *  that surfaced the reminder.
 */
import { and, eq, inArray, isNull, lte, or, sql } from 'drizzle-orm'
import { serviceReminders, vehicles } from './db/schema'
import type { Tx } from './db/tenant'
import type { Notifier } from './notifications/events'
import { events } from './notifications/events'

export type ReminderRow = typeof serviceReminders.$inferSelect

/** The km half: everything pending on this vehicle whose `due_km` the new
 *  reading has reached, flipped to `due` in the capture's transaction. */
export async function crossDueServiceReminders(
  tx: Tx,
  orgId: string,
  vehicleId: string,
  km: number,
): Promise<ReminderRow[]> {
  const crossed = await tx
    .update(serviceReminders)
    .set({ status: 'due' })
    .where(
      and(
        eq(serviceReminders.orgId, orgId),
        eq(serviceReminders.vehicleId, vehicleId),
        eq(serviceReminders.status, 'pending'),
        isNull(serviceReminders.deletedAt),
        lte(serviceReminders.dueKm, km),
      ),
    )
    .returning()
  return crossed
}

/** The date half and the km safety net, in one ordered pass over what is
 *  still pending: a `due_date` that has passed (a calendar day on the UTC
 *  day the `date` column stores), or a km bound the vehicle's recorded
 *  mileage has already reached — a bound crossed before the reminder was
 *  raised, or while the vehicle's readings were being taken elsewhere. The
 *  km arm reads the mileage through a correlated lookup so the sweep is one
 *  statement; the lookup runs under the caller's RLS, so only this tenant's
 *  vehicles answer it. */
export async function sweepDueServiceReminders(
  tx: Tx,
  orgId: string,
  now: Date,
): Promise<ReminderRow[]> {
  const crossed = await tx
    .update(serviceReminders)
    .set({ status: 'due' })
    .where(
      and(
        eq(serviceReminders.orgId, orgId),
        eq(serviceReminders.status, 'pending'),
        isNull(serviceReminders.deletedAt),
        or(
          sql`${serviceReminders.dueDate} <= ${now.toISOString().slice(0, 10)}::date`,
          and(
            sql`${serviceReminders.dueKm} is not null`,
            sql`${serviceReminders.dueKm} <= (select v.mileage_km from ${vehicles} v where v.id = ${serviceReminders.vehicleId})`,
          ),
        ),
      ),
    )
    .returning()
  return crossed
}

/** The plates for a batch of freshly-due reminders, read in the same
 *  transaction that flipped them — a notification names the vehicle, so the
 *  plate must come from under the same tenant scope, before the commit. A
 *  reminder whose vehicle is gone files nothing: there is nothing left to
 *  remind anybody about. */
export async function platesForReminders(
  tx: Tx,
  orgId: string,
  rows: ReminderRow[],
): Promise<Map<string, string>> {
  const vehicleIds = [...new Set(rows.map((row) => row.vehicleId))]
  if (vehicleIds.length === 0) return new Map()
  const found = await tx
    .select({ id: vehicles.id, plate: vehicles.plate })
    .from(vehicles)
    .where(and(eq(vehicles.orgId, orgId), inArray(vehicles.id, vehicleIds)))
  return new Map(found.map((vehicle) => [vehicle.id, vehicle.plate]))
}

/** One reminder's staff notification, filed through the standard machinery —
 *  `emit` already swallows and logs every fault; the extra catch keeps a
 *  filing failure from reaching the route that is only reporting what the
 *  sweep found. The category is `system`, so the push carries the generic
 *  template and never the plate — the inbox row names the vehicle, the push
 *  says only that a reminder is due. */
export async function fileReminderDueNotification(
  notifier: Notifier | undefined,
  row: ReminderRow,
  plate: string,
): Promise<string | undefined> {
  if (!notifier) return undefined
  try {
    return await notifier.emit(
      { orgId: row.orgId, branchId: row.branchId },
      events.serviceReminderDue({
        plate,
        serviceType: row.serviceType,
        dueKm: row.dueKm,
        dueDate: row.dueDate,
      }),
    )
  } catch {
    return undefined
  }
}

