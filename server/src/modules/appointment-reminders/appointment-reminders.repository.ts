/** Appointment reminders: every query behind the reminder log, scheduling a
 *  reminder against an appointment, and recording each send attempt.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. RLS narrows every read:
 *  `r_appointment` shows a reminder only where its appointment is visible.
 */
import { and, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { appointmentReminders, appointments, customers } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type ReminderRow = typeof appointmentReminders.$inferSelect
export type AppointmentRow = typeof appointments.$inferSelect

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/* ──────────────────────────────────────────────────────────────── list */

export async function statusSummary(tx: Tx): Promise<Record<string, number | null> | undefined> {
  const [summary] = await rows<Record<string, number | null>>(
    tx,
    sql`
      select
        count(*)::int                                                              as total,
        count(*) filter (where status = 'queued')::int                             as queued,
        count(*) filter (where status = 'queued' and send_at <= now())::int        as due,
        count(*) filter (where status = 'sent_mock')::int                          as sent_mock,
        count(*) filter (where status = 'accepted')::int                           as accepted,
        count(*) filter (where status = 'refused_unconfigured')::int               as refused_unconfigured,
        count(*) filter (where status = 'failed')::int                             as failed
      from ${appointmentReminders}
      where deleted_at is null
    `,
  )
  return summary
}

export interface ReminderListRow {
  id: string
  appointment_id: string
  customer_id: string
  customer_name: string | null
  channel: string
  offset_minutes: number
  send_at: string | Date
  status: string
  attempts: number
  last_attempt_at: string | Date | null
  mock: boolean | null
  detail: string | null
  created_at: string | Date
  scheduled_date: string
  time_label: string
  service_label: string
  plate: string
  start_minute: number
}

/** The log in send order, with the appointment and customer beside each
 *  reminder; narrowed to one status when `status` is not empty. */
export function listReminders(tx: Tx, status: string, limit: number): Promise<ReminderListRow[]> {
  const statusFilter = status ? sql`and r.status = ${status}` : sql``
  return rows<ReminderListRow>(
    tx,
    sql`
      select r.id, r.appointment_id, r.customer_id, c.name as customer_name, r.channel, r.offset_minutes,
             r.send_at, r.status, r.attempts, r.last_attempt_at, r.mock, r.detail, r.created_at,
             a.scheduled_date::text as scheduled_date, a.time_label, a.service_label, a.plate, a.start_minute
        from ${appointmentReminders} r
        join ${appointments} a on a.id = r.appointment_id
        left join ${customers} c on c.id = r.customer_id
       where r.deleted_at is null ${statusFilter}
       order by r.send_at asc, r.id asc
       limit ${limit}
    `,
  )
}

/* ──────────────────────────────────────────────────────────── reminders */

export async function findAppointment(tx: Tx, id: string): Promise<AppointmentRow | undefined> {
  const [row] = await tx
    .select()
    .from(appointments)
    .where(and(eq(appointments.id, id), isNull(appointments.deletedAt)))
    .limit(1)
  return row
}

/** One live reminder, locked for the send that follows. */
export async function findReminderForUpdate(tx: Tx, id: string): Promise<ReminderRow | undefined> {
  const [row] = await tx
    .select()
    .from(appointmentReminders)
    .where(and(eq(appointmentReminders.id, id), isNull(appointmentReminders.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

/** A live reminder already scheduled on this appointment, channel and offset. */
export async function findDuplicate(
  tx: Tx,
  appointmentId: string,
  channel: string,
  offsetMinutes: number,
): Promise<{ id: string } | undefined> {
  const [duplicate] = await tx
    .select({ id: appointmentReminders.id })
    .from(appointmentReminders)
    .where(
      and(
        eq(appointmentReminders.appointmentId, appointmentId),
        eq(appointmentReminders.channel, channel),
        eq(appointmentReminders.offsetMinutes, offsetMinutes),
        isNull(appointmentReminders.deletedAt),
      ),
    )
    .limit(1)
  return duplicate
}

export async function insertReminder(
  tx: Tx,
  values: typeof appointmentReminders.$inferInsert,
): Promise<ReminderRow | undefined> {
  const [row] = await tx.insert(appointmentReminders).values(values).returning()
  return row
}

export async function updateReminder(
  tx: Tx,
  id: string,
  values: Partial<typeof appointmentReminders.$inferInsert>,
): Promise<ReminderRow | undefined> {
  const [updated] = await tx
    .update(appointmentReminders)
    .set(values)
    .where(eq(appointmentReminders.id, id))
    .returning()
  return updated
}

export async function findCustomerPhone(tx: Tx, customerId: string) {
  const [customer] = await tx
    .select({ phone: customers.phone })
    .from(customers)
    .where(and(eq(customers.id, customerId), isNull(customers.deletedAt)))
    .limit(1)
  return customer
}
