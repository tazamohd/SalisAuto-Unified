/** Recurring appointments: every query behind a series — the plan row, the
 *  bookings it made, the dates it did not book, and the bay's existing
 *  bookings across the series' range.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched.
 */
import { and, eq, gt, gte, isNull, lte } from 'drizzle-orm'
import { appointmentSeries, appointmentSeriesExceptions, appointments } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type SeriesRow = typeof appointmentSeries.$inferSelect
export type ExceptionRow = typeof appointmentSeriesExceptions.$inferSelect

/* ──────────────────────────────────────────────────────────────── series */

export async function findSeries(tx: Tx, id: string): Promise<SeriesRow | undefined> {
  const [row] = await tx
    .select()
    .from(appointmentSeries)
    .where(and(eq(appointmentSeries.id, id), isNull(appointmentSeries.deletedAt)))
    .limit(1)
  return row
}

export async function insertSeries(
  tx: Tx,
  values: typeof appointmentSeries.$inferInsert,
): Promise<SeriesRow | undefined> {
  const [row] = await tx.insert(appointmentSeries).values(values).returning()
  return row
}

export async function setFirstAppointment(
  tx: Tx,
  id: string,
  firstAppointmentId: string | null,
  userId: string,
): Promise<SeriesRow | undefined> {
  const [row] = await tx
    .update(appointmentSeries)
    .set({ firstAppointmentId, updatedBy: userId })
    .where(eq(appointmentSeries.id, id))
    .returning()
  return row
}

export async function markSeriesEnded(
  tx: Tx,
  id: string,
  endDate: string,
  userId: string,
): Promise<SeriesRow | undefined> {
  const [row] = await tx
    .update(appointmentSeries)
    .set({
      endDate,
      status: 'ended',
      updatedBy: userId,
      updatedAt: new Date(),
    })
    .where(eq(appointmentSeries.id, id))
    .returning()
  return row
}

/* ────────────────────────────────────────────────────────────── bookings */

/** The bookings of one bay between two dates, inclusive, any status. */
export function bayBookingsBetween(tx: Tx, bay: string, from: string, to: string) {
  return tx
    .select({
      bay: appointments.bay,
      scheduledDate: appointments.scheduledDate,
      startMinute: appointments.startMinute,
      durationMins: appointments.durationMins,
      status: appointments.status,
    })
    .from(appointments)
    .where(
      and(
        eq(appointments.bay, bay),
        gte(appointments.scheduledDate, from),
        lte(appointments.scheduledDate, to),
        isNull(appointments.deletedAt),
      ),
    )
}

export async function insertAppointment(
  tx: Tx,
  values: typeof appointments.$inferInsert,
): Promise<{ id: string } | undefined> {
  const [row] = await tx.insert(appointments).values(values).returning({ id: appointments.id })
  return row
}

/** The bookings a series made, oldest first. */
export function occurrencesOf(tx: Tx, seriesId: string) {
  return tx
    .select({
      id: appointments.id,
      scheduledDate: appointments.scheduledDate,
      status: appointments.status,
      timeLabel: appointments.timeLabel,
      startMinute: appointments.startMinute,
      durationMins: appointments.durationMins,
      bay: appointments.bay,
      technicianName: appointments.technicianName,
      customerName: appointments.customerName,
    })
    .from(appointments)
    .where(and(eq(appointments.seriesId, seriesId), isNull(appointments.deletedAt)))
    .orderBy(appointments.scheduledDate)
}

/** A booking's own row, or `undefined` for a date the series never booked.
 *  The row is locked, so two counters calling off the same date at once are
 *  serialised and the second sees the first one's cancellation. */
export async function lockBookingOn(
  tx: Tx,
  seriesId: string,
  date: string,
): Promise<{ id: string; status: string; scheduledDate: string } | undefined> {
  const [row] = await tx
    .select({
      id: appointments.id,
      status: appointments.status,
      scheduledDate: appointments.scheduledDate,
    })
    .from(appointments)
    .where(
      and(
        eq(appointments.seriesId, seriesId),
        eq(appointments.scheduledDate, date),
        isNull(appointments.deletedAt),
      ),
    )
    .limit(1)
    .for('update')
  return row
}

/** The series' bookings dated after a day, any status. */
export function bookingsAfter(tx: Tx, seriesId: string, date: string) {
  return tx
    .select({ id: appointments.id, scheduledDate: appointments.scheduledDate, status: appointments.status })
    .from(appointments)
    .where(
      and(
        eq(appointments.seriesId, seriesId),
        gt(appointments.scheduledDate, date),
        isNull(appointments.deletedAt),
      ),
    )
}

/** Calls a booking off and answers with its id, or `undefined` if no row was
 *  updated. */
export async function cancelAppointment(tx: Tx, id: string, userId: string): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .update(appointments)
    .set({ status: 'cancelled', updatedBy: userId, updatedAt: new Date() })
    .where(eq(appointments.id, id))
    .returning({ id: appointments.id })
  return row
}

/** Calls a booking off without reading anything back. */
export async function markAppointmentCancelled(tx: Tx, id: string, userId: string): Promise<void> {
  await tx
    .update(appointments)
    .set({ status: 'cancelled', updatedBy: userId, updatedAt: new Date() })
    .where(eq(appointments.id, id))
}

/* ──────────────────────────────────────────────────────────── exceptions */

/** The dates a series did not book, and why. */
export function exceptionsOf(tx: Tx, seriesId: string): Promise<ExceptionRow[]> {
  return tx
    .select()
    .from(appointmentSeriesExceptions)
    .where(
      and(
        eq(appointmentSeriesExceptions.seriesId, seriesId),
        isNull(appointmentSeriesExceptions.deletedAt),
      ),
    )
}

export async function findException(
  tx: Tx,
  orgId: string,
  seriesId: string,
  date: string,
): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .select({ id: appointmentSeriesExceptions.id })
    .from(appointmentSeriesExceptions)
    .where(
      and(
        eq(appointmentSeriesExceptions.orgId, orgId),
        eq(appointmentSeriesExceptions.seriesId, seriesId),
        eq(appointmentSeriesExceptions.occurrenceDate, date),
      ),
    )
    .limit(1)
  return row
}

export async function updateException(
  tx: Tx,
  id: string,
  values: Partial<typeof appointmentSeriesExceptions.$inferInsert>,
): Promise<void> {
  await tx.update(appointmentSeriesExceptions).set(values).where(eq(appointmentSeriesExceptions.id, id))
}

export async function insertException(
  tx: Tx,
  values: typeof appointmentSeriesExceptions.$inferInsert,
): Promise<void> {
  await tx.insert(appointmentSeriesExceptions).values(values)
}
