/** Workshop floor (CC-10): every query behind blocked work, the reception
 *  queue and the waiting-room displays.
 *
 *  Each function takes the caller's `tx` — opened by `withTenant()`, so row
 *  level security already limits it to what the caller may see — and returns
 *  rows, or `undefined` when nothing matched. A `Stamp` of `'now'` is written
 *  as the database's `now()`, so a stamp is the transaction's clock and not
 *  the API's.
 */
import { and, asc, eq, gte, inArray, isNull, ne, or, sql } from 'drizzle-orm'
import {
  appointments,
  branches,
  customers,
  estimates,
  jobCards,
  jobHolds,
  receptionQueueEntries,
  users,
  waitingRoomDisplays,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type HoldRow = typeof jobHolds.$inferSelect
export type QueueRow = typeof receptionQueueEntries.$inferSelect
export type AppointmentRow = typeof appointments.$inferSelect
export type DisplayRow = typeof waitingRoomDisplays.$inferSelect

/** A timestamp column's new value: the database's `now()`, or a value as is. */
export type Stamp = 'now' | Date | null

const stamp = (value: Stamp) => (value === 'now' ? sql`now()` : value)

/* ──────────────────────────────────────────────────────────── the floor */

/** Today in Riyadh, from the database's clock. */
export async function riyadhToday(tx: Tx): Promise<string | undefined> {
  const rows = (await tx.execute(sql`select ((now() at time zone 'Asia/Riyadh')::date)::text as d`)) as unknown as Array<{ d: string }>
  return rows[0]?.d
}

export async function findBranch(tx: Tx, id: string): Promise<{ id: string } | undefined> {
  const [branch] = await tx
    .select({ id: branches.id })
    .from(branches)
    .where(and(eq(branches.id, id), isNull(branches.deletedAt)))
    .limit(1)
  return branch
}

export function userNames(tx: Tx, ids: readonly string[]) {
  return tx.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, [...ids]))
}

export async function findLiveUser(tx: Tx, id: string): Promise<{ id: string } | undefined> {
  const [owner] = await tx
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, id), isNull(users.deletedAt)))
    .limit(1)
  return owner
}

/** The card a hold is raised on, locked so it cannot be cancelled meanwhile. */
export async function findLiveJob(tx: Tx, id: string) {
  const [job] = await tx
    .select({ id: jobCards.id, code: jobCards.code, stage: jobCards.stage, status: jobCards.status, branchId: jobCards.branchId })
    .from(jobCards)
    .where(and(eq(jobCards.id, id), isNull(jobCards.deletedAt)))
    .limit(1)
    .for('no key update')
  return job
}

/* ───────────────────────────────────────────────────────── blocked work */

/** Open holds on live jobs still in one of `stages`. */
export function listOpenHolds(tx: Tx, stages: readonly string[]) {
  return tx
    .select({
      holdId: jobHolds.id,
      jobCardId: jobCards.id,
      jobCode: jobCards.code,
      stage: jobCards.stage,
      reason: jobHolds.reason,
      note: jobHolds.note,
      since: jobHolds.raisedAt,
      ownerUserId: jobHolds.ownerUserId,
      customerName: jobCards.customerName,
      vehicleLabel: jobCards.vehicleLabel,
    })
    .from(jobHolds)
    .innerJoin(jobCards, eq(jobCards.id, jobHolds.jobCardId))
    .where(
      and(
        isNull(jobHolds.releasedAt),
        isNull(jobHolds.deletedAt),
        isNull(jobCards.deletedAt),
        inArray(jobCards.stage, [...stages]),
      ),
    )
}

/** `sent` estimates on live jobs still in one of `stages`. */
export function listSentEstimates(tx: Tx, stages: readonly string[]) {
  return tx
    .select({
      jobCardId: jobCards.id,
      jobCode: jobCards.code,
      stage: jobCards.stage,
      since: estimates.updatedAt,
      submittedBy: estimates.submittedBy,
      createdBy: estimates.createdBy,
      estimateId: estimates.id,
      estimateCode: estimates.code,
      customerName: jobCards.customerName,
      vehicleLabel: jobCards.vehicleLabel,
    })
    .from(estimates)
    .innerJoin(jobCards, eq(jobCards.id, estimates.jobCardId))
    .where(
      and(
        eq(estimates.status, 'sent'),
        isNull(estimates.deletedAt),
        isNull(jobCards.deletedAt),
        inArray(jobCards.stage, [...stages]),
      ),
    )
}

export async function findOpenHold(tx: Tx, jobCardId: string, reason: string): Promise<{ id: string } | undefined> {
  const [open] = await tx
    .select({ id: jobHolds.id })
    .from(jobHolds)
    .where(
      and(
        eq(jobHolds.jobCardId, jobCardId),
        eq(jobHolds.reason, reason),
        isNull(jobHolds.releasedAt),
        isNull(jobHolds.deletedAt),
      ),
    )
    .limit(1)
  return open
}

export async function insertHold(tx: Tx, values: typeof jobHolds.$inferInsert): Promise<HoldRow | undefined> {
  const [row] = await tx.insert(jobHolds).values(values).returning()
  return row
}

/** Releases the hold if it is still open; `undefined` when it is not. */
export async function releaseOpenHold(
  tx: Tx,
  id: string,
  values: { releasedBy: string; releaseNote: string | null; updatedBy: string },
): Promise<HoldRow | undefined> {
  const [released] = await tx
    .update(jobHolds)
    .set({ releasedAt: sql`now()`, ...values })
    .where(and(eq(jobHolds.id, id), isNull(jobHolds.releasedAt), isNull(jobHolds.deletedAt)))
    .returning()
  return released
}

export async function findHold(tx: Tx, id: string): Promise<{ id: string } | undefined> {
  const [existing] = await tx
    .select({ id: jobHolds.id })
    .from(jobHolds)
    .where(and(eq(jobHolds.id, id), isNull(jobHolds.deletedAt)))
    .limit(1)
  return existing
}

/* ─────────────────────────────────────────────────────── reception queue */

/** Takes the transaction-scoped advisory lock for one (org, branch, day)
 *  ticket counter. */
export async function lockTicketCounter(tx: Tx, orgId: string, branchId: string, serviceDate: string): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`reception-ticket:${orgId}:${branchId}:${serviceDate}`}, 0))`,
  )
}

/** The highest ticket number taken for (org, branch, day), 0 when none. */
export async function maxTicketNumber(tx: Tx, orgId: string, branchId: string, serviceDate: string): Promise<number> {
  const [row] = await tx
    .select({ max: sql<number>`coalesce(max(${receptionQueueEntries.ticketNumber}), 0)::int` })
    .from(receptionQueueEntries)
    .where(
      and(
        eq(receptionQueueEntries.orgId, orgId),
        eq(receptionQueueEntries.branchId, branchId),
        eq(receptionQueueEntries.serviceDate, serviceDate),
      ),
    )
  return Number(row?.max ?? 0)
}

/** The day's live entries, with the booking's time label and the customer
 *  record's phone, in arrival order. */
export function listQueueEntries(tx: Tx, serviceDate: string, branchId: string | null) {
  const entryFilters = [eq(receptionQueueEntries.serviceDate, serviceDate), isNull(receptionQueueEntries.deletedAt)]
  if (branchId) entryFilters.push(eq(receptionQueueEntries.branchId, branchId))
  return tx
    .select({ entry: receptionQueueEntries, timeLabel: appointments.timeLabel, customerPhone: customers.phone })
    .from(receptionQueueEntries)
    .leftJoin(appointments, eq(appointments.id, receptionQueueEntries.appointmentId))
    .leftJoin(customers, and(eq(customers.id, receptionQueueEntries.customerId), isNull(customers.deletedAt)))
    .where(and(...entryFilters))
    .orderBy(asc(receptionQueueEntries.arrivedAt), asc(receptionQueueEntries.ticketNumber))
}

/** A booking belongs to the branch it names, or to every branch when it names
 *  none — the `r_branch` policy's own rule. */
const atBranch = (branchId: string) => or(eq(appointments.branchId, branchId), isNull(appointments.branchId))

/** The day's bookings that were not cancelled, in time order, each with the
 *  ticket it arrived on (`reception_queue_entries_appointment_idx`: one). */
export function listDayBookings(tx: Tx, serviceDate: string, branchId: string | null) {
  const filters = [
    eq(appointments.scheduledDate, serviceDate),
    isNull(appointments.deletedAt),
    ne(appointments.status, 'cancelled'),
  ]
  if (branchId) filters.push(atBranch(branchId)!)
  return tx
    .select({
      appointmentId: appointments.id,
      timeLabel: appointments.timeLabel,
      startMinute: appointments.startMinute,
      customerId: appointments.customerId,
      customerName: appointments.customerName,
      phone: customers.phone,
      vehicleLabel: appointments.vehicleLabel,
      plate: appointments.plate,
      serviceLabel: appointments.serviceLabel,
      status: appointments.status,
      ticketId: receptionQueueEntries.id,
      ticketJobCardId: receptionQueueEntries.jobCardId,
    })
    .from(appointments)
    .leftJoin(customers, and(eq(customers.id, appointments.customerId), isNull(customers.deletedAt)))
    .leftJoin(
      receptionQueueEntries,
      and(eq(receptionQueueEntries.appointmentId, appointments.id), isNull(receptionQueueEntries.deletedAt)),
    )
    .where(and(...filters))
    .orderBy(asc(appointments.startMinute), asc(appointments.id))
}

/** The job cards opened from these bookings, oldest first. */
export function jobCardsOfBookings(tx: Tx, orgId: string, appointmentIds: readonly string[]) {
  return tx
    .select({ id: jobCards.id, appointmentId: jobCards.appointmentId })
    .from(jobCards)
    .where(
      and(eq(jobCards.orgId, orgId), inArray(jobCards.appointmentId, [...appointmentIds]), isNull(jobCards.deletedAt)),
    )
    .orderBy(asc(jobCards.createdAt), asc(jobCards.id))
}

/** Unconfirmed bookings from `fromDate` on that a customer account made and
 *  nobody has arrived for, soonest first. `total` counts past the limit. */
export function listBookingRequests(tx: Tx, fromDate: string, branchId: string | null, limit: number) {
  const filters = [
    gte(appointments.scheduledDate, fromDate),
    isNull(appointments.deletedAt),
    eq(appointments.status, 'awaiting'),
    eq(users.role, 'customer'),
    isNull(receptionQueueEntries.id),
  ]
  if (branchId) filters.push(atBranch(branchId)!)
  return tx
    .select({
      appointmentId: appointments.id,
      number: appointments.number,
      customerName: appointments.customerName,
      phone: customers.phone,
      vehicleLabel: appointments.vehicleLabel,
      plate: appointments.plate,
      serviceLabel: appointments.serviceLabel,
      scheduledDate: appointments.scheduledDate,
      timeLabel: appointments.timeLabel,
      note: appointments.notes,
      requestedAt: appointments.createdAt,
      total: sql<number>`(count(*) over ())::int`,
    })
    .from(appointments)
    .innerJoin(users, eq(users.id, appointments.createdBy))
    .leftJoin(customers, and(eq(customers.id, appointments.customerId), isNull(customers.deletedAt)))
    .leftJoin(
      receptionQueueEntries,
      and(eq(receptionQueueEntries.appointmentId, appointments.id), isNull(receptionQueueEntries.deletedAt)),
    )
    .where(and(...filters))
    .orderBy(asc(appointments.scheduledDate), asc(appointments.startMinute), asc(appointments.id))
    .limit(limit)
}

export async function insertQueueEntry(
  tx: Tx,
  values: typeof receptionQueueEntries.$inferInsert,
): Promise<QueueRow | undefined> {
  const [inserted] = await tx.insert(receptionQueueEntries).values(values).returning()
  return inserted
}

export async function findLiveAppointment(tx: Tx, id: string): Promise<AppointmentRow | undefined> {
  const [appointment] = await tx
    .select()
    .from(appointments)
    .where(and(eq(appointments.id, id), isNull(appointments.deletedAt)))
    .limit(1)
  return appointment
}

export async function findEntryForAppointment(
  tx: Tx,
  appointmentId: string,
): Promise<{ ticketNumber: number } | undefined> {
  const [already] = await tx
    .select({ ticketNumber: receptionQueueEntries.ticketNumber })
    .from(receptionQueueEntries)
    .where(and(eq(receptionQueueEntries.appointmentId, appointmentId), isNull(receptionQueueEntries.deletedAt)))
    .limit(1)
  return already
}

/** SELECT … FOR UPDATE: the status a move checks is the status it replaces. */
export async function lockQueueEntry(tx: Tx, id: string): Promise<QueueRow | undefined> {
  const [before] = await tx
    .select()
    .from(receptionQueueEntries)
    .where(and(eq(receptionQueueEntries.id, id), isNull(receptionQueueEntries.deletedAt)))
    .limit(1)
    .for('update')
  return before
}

/** Moves the entry only while it is still in `from`; `undefined` otherwise. */
export async function moveQueueEntry(
  tx: Tx,
  id: string,
  from: string,
  values: {
    status: string
    calledAt: Stamp
    servedAt: Stamp
    leftAt: Stamp
    jobCardId: string | null
    updatedBy: string
  },
): Promise<QueueRow | undefined> {
  const [after] = await tx
    .update(receptionQueueEntries)
    .set({
      status: values.status,
      calledAt: stamp(values.calledAt),
      servedAt: stamp(values.servedAt),
      leftAt: stamp(values.leftAt),
      jobCardId: values.jobCardId,
      updatedBy: values.updatedBy,
    })
    .where(and(eq(receptionQueueEntries.id, id), eq(receptionQueueEntries.status, from)))
    .returning()
  return after
}

/* ───────────────────────────────────────────────── waiting-room displays */

export function listDisplays(tx: Tx) {
  return tx
    .select()
    .from(waitingRoomDisplays)
    .where(isNull(waitingRoomDisplays.deletedAt))
    .orderBy(asc(waitingRoomDisplays.createdAt))
}

export async function insertDisplay(
  tx: Tx,
  values: typeof waitingRoomDisplays.$inferInsert,
): Promise<DisplayRow | undefined> {
  const [row] = await tx.insert(waitingRoomDisplays).values(values).returning()
  return row
}

/** Revokes the display if it is still live; `undefined` when it is not. */
export async function revokeLiveDisplay(
  tx: Tx,
  id: string,
  values: { revokedBy: string; revokeReason: string; updatedBy: string },
): Promise<DisplayRow | undefined> {
  const [revoked] = await tx
    .update(waitingRoomDisplays)
    .set({ revokedAt: sql`now()`, ...values })
    .where(
      and(
        eq(waitingRoomDisplays.id, id),
        isNull(waitingRoomDisplays.revokedAt),
        isNull(waitingRoomDisplays.deletedAt),
      ),
    )
    .returning()
  return revoked
}

export async function findDisplay(tx: Tx, id: string): Promise<{ id: string } | undefined> {
  const [existing] = await tx
    .select({ id: waitingRoomDisplays.id })
    .from(waitingRoomDisplays)
    .where(and(eq(waitingRoomDisplays.id, id), isNull(waitingRoomDisplays.deletedAt)))
    .limit(1)
  return existing
}
