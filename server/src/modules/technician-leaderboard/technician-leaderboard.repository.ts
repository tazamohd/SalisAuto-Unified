/** Technician leaderboard (BLK-004, CC-02): every aggregate query behind
 *  GET /reports/technician-leaderboard.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so every
 *  sum is over the caller's RLS scope) and returns the driver's rows: counts
 *  as numbers, bigint sums as strings, which `num()` in the service turns into
 *  figures. Every figure is attributed through `job_cards.assigned_tech_id`;
 *  which rows each one sums over is stated beside its query, because the query
 *  is where that rule is enforced.
 */
import { sql, type SQL } from 'drizzle-orm'
import {
  customerFeedback,
  employees,
  invoices,
  jobCards,
  jobTimeEntries,
  staffSchedules,
  technicians,
  timeClockEntries,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** The roster the board ranks: every technician not deleted, by name. */
export function roster(tx: Tx) {
  return rows<{ id: string; name: string; specialty: string | null }>(
    tx,
    sql`select ${technicians.id} as id, ${technicians.name} as name, ${technicians.specialty} as specialty
        from ${technicians}
        where ${technicians.deletedAt} is null
        order by ${technicians.name}`,
  )
}

/** Job counts per technician. `filter` rather than a second query so the
 *  assigned and completed counts are over exactly the same rows. */
export function jobCounts(tx: Tx) {
  return rows<{
    technician_id: string
    assigned: number
    completed: number
    expected_minutes: number | string
    jobs_with_expected: number
  }>(
    tx,
    sql`
      select
        ${jobCards.assignedTechId}                                   as technician_id,
        count(*)::int                                                as assigned,
        count(*) filter (where ${jobCards.status} in ('completed', 'delivered'))::int as completed,
        /* CC-02: the expected duration, summed over the completed jobs
         * only — the same rows the net minutes below are summed over, so
         * the efficiency ratio has one population and not two. */
        coalesce(sum(${jobCards.expectedMinutes}) filter (
          where ${jobCards.status} in ('completed', 'delivered')
        ), 0)::bigint                                                as expected_minutes,
        count(*) filter (
          where ${jobCards.status} in ('completed', 'delivered')
            and ${jobCards.expectedMinutes} is not null
        )::int                                                       as jobs_with_expected
      from ${jobCards}
      where ${jobCards.deletedAt} is null and ${jobCards.assignedTechId} is not null
      group by ${jobCards.assignedTechId}
    `,
  )
}

/** CC-01 net minutes on those completed jobs: floored whole clocked
 *  minutes less the summed minutes of the `auto` and `approved` pauses,
 *  which is the column `job-timer.ts` writes at stop (a pending or
 *  rejected pause is working time and is not in that sum).
 *
 *  Only stopped timers with a recorded net count. `net_minutes` is NULL
 *  until the timer stops, and reading NULL as 0 would understate the
 *  denominator and so overstate efficiency — the one direction this
 *  figure must never be wrong in, since it flatters the technician.
 *  Summed per assigned technician through the job card, the board's one
 *  attribution. */
export function timerMinutes(tx: Tx) {
  return rows<{ technician_id: string; net_minutes: number | string }>(
    tx,
    sql`
      select
        ${jobCards.assignedTechId}                                   as technician_id,
        coalesce(sum(${jobTimeEntries.netMinutes}), 0)::bigint       as net_minutes
      from ${jobTimeEntries}
      join ${jobCards}
        on ${jobCards.id} = ${jobTimeEntries.jobCardId} and ${jobCards.orgId} = ${jobTimeEntries.orgId}
      where ${jobTimeEntries.deletedAt} is null
        and ${jobCards.deletedAt} is null
        and ${jobCards.assignedTechId} is not null
        and ${jobCards.status} in ('completed', 'delivered')
        and ${jobTimeEntries.status} = 'stopped'
        and ${jobTimeEntries.netMinutes} is not null
      group by ${jobCards.assignedTechId}
    `,
  )
}

/** Attendance clocked at the punch ledger (0039). `worked_minutes` is
 *  already net of breaks and is null while a shift is open, so an open
 *  shift contributes nothing rather than a partial figure that changes
 *  every time the report is run. */
export function attendedMinutes(tx: Tx) {
  return rows<{ technician_id: string; attended_minutes: number | string }>(
    tx,
    sql`
      select
        ${timeClockEntries.technicianId}                             as technician_id,
        coalesce(sum(${timeClockEntries.workedMinutes}), 0)::bigint  as attended_minutes
      from ${timeClockEntries}
      where ${timeClockEntries.deletedAt} is null
        and ${timeClockEntries.workedMinutes} is not null
      group by ${timeClockEntries.technicianId}
    `,
  )
}

/** The rostered minutes attendance is measured against: published shifts
 *  only — a draft shift is not a commitment anyone can be held to, and
 *  `staff_schedules`' own `r_published` policy hides drafts from the
 *  narrow scopes for the same reason.
 *
 *  `staff_schedules` rosters an *employee*, and this board ranks
 *  *technicians*: the two are joined through the user account they share
 *  (`employees.user_id` = `technicians.user_id`). A technician with no
 *  employee row, or an employee with no login, therefore has no rostered
 *  minutes and reads "—" for attendance — which is the truth about the
 *  records, not a zero. */
export function rosteredMinutes(tx: Tx) {
  return rows<{ technician_id: string; scheduled_minutes: number | string }>(
    tx,
    sql`
      select
        ${technicians.id}                                            as technician_id,
        coalesce(sum(${staffSchedules.endMinute} - ${staffSchedules.startMinute}), 0)::bigint as scheduled_minutes
      from ${staffSchedules}
      join ${employees}
        on ${employees.id} = ${staffSchedules.employeeId} and ${employees.orgId} = ${staffSchedules.orgId}
      join ${technicians}
        on ${technicians.userId} = ${employees.userId} and ${technicians.orgId} = ${employees.orgId}
      where ${staffSchedules.deletedAt} is null
        and ${employees.deletedAt} is null
        and ${technicians.deletedAt} is null
        and ${staffSchedules.published} = true
        and ${employees.userId} is not null
      group by ${technicians.id}
    `,
  )
}

/* Comebacks, in two steps rather than a self-join.
 *
 * First: how many comebacks point at each original job card. The partial
 * index `job_cards_redoes_idx` covers exactly this, and almost no job
 * card is a comeback, so the result is small.
 *
 * Then: which technician those originals belong to, looked up by id — so
 * the second query is bounded by the number of comebacks rather than by
 * the whole completed history. Only completed originals count, keeping
 * the rework numerator over the same rows as its denominator. */

/** Step one: comeback counts per original job card. */
export function comebacksByOriginal(tx: Tx) {
  return rows<{ original_id: string; comebacks: number }>(
    tx,
    sql`
      select
        ${jobCards.redoesJobCardId}                                  as original_id,
        count(*)::int                                                as comebacks
      from ${jobCards}
      where ${jobCards.deletedAt} is null and ${jobCards.redoesJobCardId} is not null
      group by ${jobCards.redoesJobCardId}
    `,
  )
}

/** Step two: the assigned technician of each completed original. The caller
 *  skips this query when `originalIds` is empty. */
export function completedOriginals(tx: Tx, originalIds: readonly string[]) {
  return rows<{ id: string; technician_id: string }>(
    tx,
    sql`
      select ${jobCards.id} as id, ${jobCards.assignedTechId} as technician_id
      from ${jobCards}
      where ${jobCards.deletedAt} is null
        and ${jobCards.assignedTechId} is not null
        and ${jobCards.status} in ('completed', 'delivered')
        and ${jobCards.id} in (${sql.join(
          originalIds.map((id) => sql`${id}`),
          sql`, `,
        )})
    `,
  )
}

/** Invoiced value of the completed jobs. Joined invoice → job card, so an
 *  invoice with no job behind it (a parts sale, a fee) belongs to nobody
 *  here and is not spread over the roster. The value is net of issued
 *  credit notes (`total − credited_halalas`, S3-T4): revenue a credit note
 *  reversed is not revenue the technician earned, and a fully credited
 *  invoice therefore contributes 0 while still counting as an invoice. */
export function invoicedValue(tx: Tx) {
  return rows<{ technician_id: string; invoices: number; total: number }>(
    tx,
    sql`
      select
        ${jobCards.assignedTechId}                                   as technician_id,
        count(*)::int                                                as invoices,
        coalesce(sum(${invoices.totalHalalas} - ${invoices.creditedHalalas}), 0)::bigint as total
      from ${invoices}
      join ${jobCards}
        on ${jobCards.id} = ${invoices.jobCardId} and ${jobCards.orgId} = ${invoices.orgId}
      where ${invoices.deletedAt} is null
        and ${jobCards.deletedAt} is null
        and ${jobCards.assignedTechId} is not null
        and ${jobCards.status} in ('completed', 'delivered')
        and ${invoices.status} not in ('draft', 'cancelled')
      group by ${jobCards.assignedTechId}
    `,
  )
}

/** Customer feedback on their jobs. Summed as integers and divided into
 *  tenths by the service — never averaged in floating point. */
export function feedbackRatings(tx: Tx) {
  return rows<{ technician_id: string; rated: number; rating_sum: number }>(
    tx,
    sql`
      select
        ${jobCards.assignedTechId}                                   as technician_id,
        count(*)::int                                                as rated,
        coalesce(sum(${customerFeedback.rating}), 0)::bigint         as rating_sum
      from ${customerFeedback}
      join ${jobCards}
        on ${jobCards.id} = ${customerFeedback.jobCardId} and ${jobCards.orgId} = ${customerFeedback.orgId}
      where ${customerFeedback.deletedAt} is null
        and ${jobCards.deletedAt} is null
        and ${jobCards.assignedTechId} is not null
      group by ${jobCards.assignedTechId}
    `,
  )
}

/** Tenant-wide job-card totals for the `counted` block, or `undefined` if the
 *  driver returned no row. */
export async function jobCardTotals(tx: Tx) {
  const [totals] = await rows<{ job_cards: number; assigned: number; completed: number }>(
    tx,
    sql`
      select
        count(*)::int                                                as job_cards,
        count(*) filter (where ${jobCards.assignedTechId} is not null)::int as assigned,
        count(*) filter (where ${jobCards.status} in ('completed', 'delivered'))::int as completed
      from ${jobCards}
      where ${jobCards.deletedAt} is null
    `,
  )
  return totals
}
