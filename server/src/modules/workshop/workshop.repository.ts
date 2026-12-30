/** Workshop: every query behind the job-card lifecycle — loading a card,
 *  assigning it, the check-in walkaround, and opening a card from an
 *  appointment.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. Every read runs under
 *  the caller's own RLS context, so nothing here can reach another
 *  organization's rows by id.
 */
import { and, asc, eq, isNull, ne, sql } from 'drizzle-orm'
import { ARRIVAL_WALKAROUND, type ArrivalCondition, type ExpectedSource } from '@salis/contract'
import {
  appointments,
  arrivalSignoffs,
  inspectionFindings,
  inspectionMedia,
  jobCards,
  technicians,
  vehicleWalkarounds,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type JobRow = typeof jobCards.$inferSelect
export type TechnicianRow = typeof technicians.$inferSelect
export type AppointmentRow = typeof appointments.$inferSelect

/* ──────────────────────────────────────────────────────────── job cards */

/** One live job card by id or code, optionally locked for update. */
export async function findJob(tx: Tx, ref: string, forUpdate: boolean): Promise<JobRow | undefined> {
  const base = tx
    .select()
    .from(jobCards)
    .where(and(isNull(jobCards.deletedAt), sql`(${jobCards.id} = ${ref} or ${jobCards.code} = ${ref})`))
    .limit(1)
  const rows = forUpdate ? await base.for('update') : await base
  return rows[0]
}

/** The expected duration an assignment records, and who set it. */
export interface ExpectedStamp {
  minutes: number
  source: ExpectedSource
  setBy: string
}

/** Writes the assignment, version-checked. `expected`, when given, fills the
 *  three `expected_*` columns and stamps `expected_set_at`. */
export async function updateAssignment(
  tx: Tx,
  job: { id: string; version: number },
  values: { assignedTechId: string; updatedBy: string },
  expected: ExpectedStamp | null,
): Promise<JobRow | undefined> {
  /* `now()`, not the application's clock: `expected_set_at` is the provenance
   * of a figure someone is accountable for, and 0039 and 0094 both put every
   * such stamp on the database's clock so two app servers cannot disagree. */
  const expectedPatch = expected
    ? {
        expectedMinutes: expected.minutes,
        expectedSource: expected.source,
        expectedSetBy: expected.setBy,
        expectedSetAt: sql`now()`,
      }
    : {}
  const [after] = await tx
    .update(jobCards)
    .set({ ...values, ...expectedPatch })
    .where(and(eq(jobCards.id, job.id), eq(jobCards.version, job.version)))
    .returning()
  return after
}

/** The code of the live job card an appointment already opened, if any. */
export async function findJobCodeForAppointment(
  tx: Tx,
  appointmentId: string,
): Promise<{ code: string } | undefined> {
  const [existing] = await tx
    .select({ code: jobCards.code })
    .from(jobCards)
    .where(and(eq(jobCards.appointmentId, appointmentId), isNull(jobCards.deletedAt)))
    .limit(1)
  return existing
}

/** Inserts a job card whose `booked_start_at` is the appointment's slot. */
export async function insertJobCardFromSlot(
  tx: Tx,
  values: Omit<typeof jobCards.$inferInsert, 'bookedStartAt'>,
  slot: { scheduledDate: AppointmentRow['scheduledDate']; startMinute: AppointmentRow['startMinute']; timeZone: string },
): Promise<JobRow | undefined> {
  const [job] = await tx
    .insert(jobCards)
    .values({
      ...values,
      /* The booked instant, in this organization's own zone, so the
       * late-arrival rule reads it off the card rather than back out of
       * `appointments` through whatever row scope the caller happens to
       * hold (0120). */
      bookedStartAt: sql`(${slot.scheduledDate}::timestamp + make_interval(mins => ${slot.startMinute})) at time zone ${slot.timeZone}`,
    })
    .returning()
  return job
}

/* ────────────────────────────────────────────────────────── technicians */

export async function findTechnician(tx: Tx, id: string): Promise<TechnicianRow | undefined> {
  const [tech] = await tx
    .select()
    .from(technicians)
    .where(and(eq(technicians.id, id), isNull(technicians.deletedAt)))
    .limit(1)
  return tech
}

export async function findTechnicianUserId(tx: Tx, id: string): Promise<{ userId: string | null } | undefined> {
  const [tech] = await tx
    .select({ userId: technicians.userId })
    .from(technicians)
    .where(and(eq(technicians.id, id), isNull(technicians.deletedAt)))
    .limit(1)
  return tech
}

/* ─────────────────────────────────────────────────────────── walkaround */

/** Walkaround findings on a job and the live photos hanging off them, counted
 *  across every walkaround finding rather than whichever came back first. One
 *  marked not applicable logged no condition, so it is not counted. */
export async function countWalkaround(
  tx: Tx,
  jobCardId: string,
): Promise<{ findings: string; photos: string; marks: string } | undefined> {
  const [row] = await tx
    .select({
      findings: sql<string>`count(distinct ${inspectionFindings.id})`,
      photos: sql<string>`count(${inspectionMedia.id})`,
      marks: sql<string>`coalesce(sum(jsonb_array_length(${inspectionMedia.annotations})), 0)`,
    })
    .from(inspectionFindings)
    .leftJoin(
      inspectionMedia,
      and(
        eq(inspectionMedia.findingId, inspectionFindings.id),
        eq(inspectionMedia.jobCardId, inspectionFindings.jobCardId),
        isNull(inspectionMedia.deletedAt),
      ),
    )
    .where(
      and(
        eq(inspectionFindings.jobCardId, jobCardId),
        eq(inspectionFindings.category, ARRIVAL_WALKAROUND.category),
        ne(inspectionFindings.severity, 'na'),
        isNull(inspectionFindings.deletedAt),
      ),
    )
  return row
}

/** Every damage mark on the card's check-in walkarounds, oldest first. */
export async function checkInDamage(tx: Tx, jobCardId: string): Promise<ArrivalCondition['damage']> {
  const found = await tx
    .select({ damage: vehicleWalkarounds.damage })
    .from(vehicleWalkarounds)
    .where(
      and(
        eq(vehicleWalkarounds.jobCardId, jobCardId),
        eq(vehicleWalkarounds.kind, 'checkin'),
        isNull(vehicleWalkarounds.deletedAt),
      ),
    )
    .orderBy(asc(vehicleWalkarounds.createdAt))
  return found.flatMap((row) => row.damage as ArrivalCondition['damage'])
}

/* ────────────────────────────────────────────────────── arrival sign-off */

export async function insertArrivalSignoff(
  tx: Tx,
  values: typeof arrivalSignoffs.$inferInsert,
): Promise<{ id: string; agreedAt: Date }> {
  const [row] = await tx
    .insert(arrivalSignoffs)
    .values(values)
    .returning({ id: arrivalSignoffs.id, agreedAt: arrivalSignoffs.agreedAt })
  return row!
}

/* ────────────────────────────────────────────────────────── appointments */

/** One live appointment, locked for update. */
export async function lockAppointment(tx: Tx, id: string): Promise<AppointmentRow | undefined> {
  const [appointment] = await tx
    .select()
    .from(appointments)
    .where(and(eq(appointments.id, id), isNull(appointments.deletedAt)))
    .limit(1)
    .for('update')
  return appointment
}

/** Marks the appointment completed, version-checked. */
export async function completeAppointment(
  tx: Tx,
  appointment: { id: string; version: number },
  userId: string,
): Promise<{ status: string } | undefined> {
  const [closed] = await tx
    .update(appointments)
    .set({ status: 'completed', updatedBy: userId })
    .where(and(eq(appointments.id, appointment.id), eq(appointments.version, appointment.version)))
    .returning({ status: appointments.status })
  return closed
}
