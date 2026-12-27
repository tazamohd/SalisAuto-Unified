/** Per-job timer (CC-01): every query behind the technician's job timer, its
 *  pauses, the pause-reason catalog, the per-garage settings and the
 *  supervisor's pause-approval queue.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so row
 *  level security already limits it to what the caller may see) and returns
 *  rows, or `undefined` when nothing matched. Every time written here is the
 *  database's `now()`, never the request's: inside one transaction `now()` is
 *  fixed, so every stamp one action writes is the same instant.
 */
import { and, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm'
import {
  jobCards,
  jobPauseReasons,
  jobPauses,
  jobTimerSettings,
  jobTimeEntries,
  technicians,
  timeClockEntries,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type EntryRow = typeof jobTimeEntries.$inferSelect
export type PauseRow = typeof jobPauses.$inferSelect
export type ReasonRecord = typeof jobPauseReasons.$inferSelect
export type SettingsRecord = typeof jobTimerSettings.$inferSelect

/** The statuses of a timer still live. */
const LIVE = ['running', 'paused'] as const

/* ───────────────────────────────────────────────────────────── the clock */

/** The database's `now()` in epoch milliseconds, fixed within one transaction. */
export async function dbNowMs(tx: Tx): Promise<number> {
  const rows = (await tx.execute(
    sql`select (extract(epoch from now()) * 1000)::float8 as now_ms`,
  )) as unknown as Array<{ now_ms: number | string }>
  return Number(rows[0]?.now_ms)
}

/* ──────────────────────────────────────────────────── technician, shift */

/** The technician row linked to this user, if any. */
export async function findTechnicianByUser(tx: Tx, userId: string): Promise<{ id: string; name: string } | undefined> {
  const [row] = await tx
    .select({ id: technicians.id, name: technicians.name })
    .from(technicians)
    .where(and(eq(technicians.userId, userId), isNull(technicians.deletedAt)))
    .limit(1)
  return row
}

/** The technician's open (or on-break) time-clock shift, if any. */
export async function findOpenShift(tx: Tx, technicianId: string): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .select({ id: timeClockEntries.id })
    .from(timeClockEntries)
    .where(
      and(
        eq(timeClockEntries.technicianId, technicianId),
        inArray(timeClockEntries.status, ['open', 'on_break']),
        isNull(timeClockEntries.deletedAt),
      ),
    )
    .limit(1)
  return row
}

export async function findJobCard(tx: Tx, id: string) {
  const [row] = await tx
    .select({ id: jobCards.id, code: jobCards.code, assignedTechId: jobCards.assignedTechId })
    .from(jobCards)
    .where(and(eq(jobCards.id, id), isNull(jobCards.deletedAt)))
    .limit(1)
  return row
}

/* ──────────────────────────────────────────────────────────── settings */

export async function findSettings(tx: Tx, orgId: string): Promise<SettingsRecord | undefined> {
  const [row] = await tx
    .select()
    .from(jobTimerSettings)
    .where(and(eq(jobTimerSettings.orgId, orgId), isNull(jobTimerSettings.deletedAt)))
    .limit(1)
  return row
}

export async function updateSettingsAtVersion(
  tx: Tx,
  id: string,
  orgId: string,
  version: number,
  values: Record<string, unknown>,
): Promise<SettingsRecord | undefined> {
  const [row] = await tx
    .update(jobTimerSettings)
    .set(values as never)
    .where(
      and(
        eq(jobTimerSettings.id, id),
        eq(jobTimerSettings.orgId, orgId),
        eq(jobTimerSettings.version, version),
      ),
    )
    .returning()
  return row
}

export async function insertSettings(tx: Tx, values: Record<string, unknown>): Promise<void> {
  await tx.insert(jobTimerSettings).values(values as never)
}

/* ─────────────────────────────────────────────────────── pause reasons */

/** The org's active, configured pause reasons (unsorted). */
export async function listActiveReasons(tx: Tx, orgId: string): Promise<ReasonRecord[]> {
  return tx
    .select()
    .from(jobPauseReasons)
    .where(
      and(
        eq(jobPauseReasons.orgId, orgId),
        eq(jobPauseReasons.active, true),
        isNull(jobPauseReasons.deletedAt),
      ),
    )
}

/* ─────────────────────────────────────────────────────────── timer rows */

/** The technician's live (running or paused) timer, locked for the action. */
export async function lockLiveTimer(tx: Tx, technicianId: string): Promise<EntryRow | undefined> {
  const [row] = await tx
    .select()
    .from(jobTimeEntries)
    .where(
      and(
        eq(jobTimeEntries.technicianId, technicianId),
        inArray(jobTimeEntries.status, [...LIVE]),
        isNull(jobTimeEntries.deletedAt),
      ),
    )
    .limit(1)
    .for('update')
  return row
}

/** A timer by id, locked (no soft-delete filter, as the approval path reads it). */
export async function lockEntry(tx: Tx, id: string): Promise<EntryRow | undefined> {
  const [row] = await tx
    .select()
    .from(jobTimeEntries)
    .where(eq(jobTimeEntries.id, id))
    .limit(1)
    .for('update')
  return row
}

/** A new running timer, started at the database's `now()`. A second live timer
 *  for the same technician is refused by `job_time_entries_one_live_idx`; the
 *  driver error is left to the caller to translate. */
export async function insertRunningEntry(tx: Tx, values: Record<string, unknown>): Promise<EntryRow | undefined> {
  const [row] = await tx
    .insert(jobTimeEntries)
    .values({ ...values, startedAt: sql`now()` } as never)
    .returning()
  return row
}

export async function updateEntryAtVersion(
  tx: Tx,
  id: string,
  version: number,
  values: Record<string, unknown>,
): Promise<EntryRow | undefined> {
  const [row] = await tx
    .update(jobTimeEntries)
    .set(values as never)
    .where(and(eq(jobTimeEntries.id, id), eq(jobTimeEntries.version, version)))
    .returning()
  return row
}

/** Stop a timer at the database's `now()`, at the version it was loaded at. */
export async function stopEntryAtVersion(
  tx: Tx,
  id: string,
  version: number,
  updatedBy: string,
): Promise<EntryRow | undefined> {
  return updateEntryAtVersion(tx, id, version, { status: 'stopped', endedAt: sql`now()`, updatedBy })
}

/** The minutes of a timer's pauses that count as pause time (automatic or
 *  approved); a pending or rejected pause counts as work. */
export async function sumCountedPauseMinutes(tx: Tx, entryId: string): Promise<number> {
  const rows = (await tx.execute(sql`
    select coalesce(sum(minutes), 0)::int as m
      from job_pauses
     where job_time_entry_id = ${entryId}
       and status in ('auto','approved')
       and deleted_at is null
  `)) as unknown as Array<{ m: number | string }>
  return Number(rows[0]?.m ?? 0)
}

/** SQL for the net minutes so far of a `job_time_entries` row aliased `j`,
 *  live or stopped, by `jobNetMinutes`'s rule: whole clocked minutes less the pauses that count (`auto`, `approved`), the open
 *  one included. A timer still running past `until` is cut off there. */
export const netMinutesSoFar = (until: SQL) => sql`greatest(0,
  floor(extract(epoch from (least(coalesce(j.ended_at, now()), ${until}) - j.started_at)) / 60)::int
  - (select coalesce(sum(coalesce(p.minutes, floor(extract(epoch from (now() - p.started_at)) / 60)::int)), 0)::int
       from ${jobPauses} p
      where p.org_id = j.org_id and p.job_time_entry_id = j.id
        and p.status in ('auto','approved') and p.deleted_at is null))`

/* ─────────────────────────────────────────────────────────────── pauses */

/** The open pause (if any) on a timer, locked for the action. */
export async function lockOpenPause(tx: Tx, entryId: string): Promise<PauseRow | undefined> {
  const [row] = await tx
    .select()
    .from(jobPauses)
    .where(
      and(
        eq(jobPauses.jobTimeEntryId, entryId),
        isNull(jobPauses.endedAt),
        isNull(jobPauses.deletedAt),
      ),
    )
    .limit(1)
    .for('update')
  return row
}

/** A pause by id, locked for an approval decision. */
export async function lockPause(tx: Tx, id: string): Promise<PauseRow | undefined> {
  const [row] = await tx
    .select()
    .from(jobPauses)
    .where(and(eq(jobPauses.id, id), isNull(jobPauses.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

/** A new pause started at the database's `now()`; one that needs approval is
 *  also stamped as requested at that instant. */
export async function insertPause(
  tx: Tx,
  values: Record<string, unknown>,
  needsApproval: boolean,
): Promise<PauseRow | undefined> {
  const [row] = await tx
    .insert(jobPauses)
    .values({
      ...values,
      startedAt: sql`now()`,
      approvalRequestedAt: needsApproval ? sql`now()` : null,
    } as never)
    .returning()
  return row
}

/** End an open pause at the database's `now()` and record its whole minutes. */
export async function endPauseAtVersion(
  tx: Tx,
  id: string,
  version: number,
  updatedBy: string,
): Promise<PauseRow | undefined> {
  const [row] = await tx
    .update(jobPauses)
    .set({
      endedAt: sql`now()`,
      minutes: sql`floor(extract(epoch from (now() - ${jobPauses.startedAt})) / 60)::int`,
      updatedBy,
    } as never)
    .where(and(eq(jobPauses.id, id), eq(jobPauses.version, version)))
    .returning()
  return row
}

/** Approve a pending pause at the database's `now()`. */
export async function approvePauseAtVersion(
  tx: Tx,
  id: string,
  version: number,
  userId: string,
): Promise<PauseRow | undefined> {
  const [row] = await tx
    .update(jobPauses)
    .set({ status: 'approved', approvedBy: userId, approvedAt: sql`now()`, updatedBy: userId } as never)
    .where(and(eq(jobPauses.id, id), eq(jobPauses.version, version)))
    .returning()
  return row
}

/** Reject a pending pause at the database's `now()`, with the supervisor's note. */
export async function rejectPauseAtVersion(
  tx: Tx,
  id: string,
  version: number,
  userId: string,
  note: string,
): Promise<PauseRow | undefined> {
  const [row] = await tx
    .update(jobPauses)
    .set({
      status: 'rejected',
      rejectedBy: userId,
      rejectedAt: sql`now()`,
      rejectionNote: note,
      updatedBy: userId,
    } as never)
    .where(and(eq(jobPauses.id, id), eq(jobPauses.version, version)))
    .returning()
  return row
}

/** The supervisor's queue: every pending pause, oldest first, with the timer's
 *  technician and job. */
export async function listPendingPauses(tx: Tx) {
  /* Through drizzle, not raw SQL: `presentPause` reads the mapped camelCase
   * row, and a raw execute's snake_case columns fed it `undefined` dates,
   * which `toISOString()` turned into a 500. */
  return tx
    .select({
      pause: jobPauses,
      technicianName: jobTimeEntries.technicianName,
      jobCode: jobTimeEntries.jobCode,
    })
    .from(jobPauses)
    .innerJoin(jobTimeEntries, eq(jobTimeEntries.id, jobPauses.jobTimeEntryId))
    .where(and(eq(jobPauses.status, 'pending'), isNull(jobPauses.deletedAt)))
    .orderBy(jobPauses.startedAt)
}
