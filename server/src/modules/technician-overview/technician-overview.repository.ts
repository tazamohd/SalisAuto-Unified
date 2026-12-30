/** The technician board (BOARD-050): the queries behind what one technician is
 *  doing now, today's time log, their comebacks and their speed by service.
 *  Every one names the organization as well as running under the caller's RLS.
 *  No pay column and no punch location is read. */
import { and, asc, eq, gte, inArray, isNull, ne, or, sql } from 'drizzle-orm'
import {
  employees,
  jobCards,
  jobPauses,
  jobTimeEntries,
  serviceBays,
  staffSchedules,
  timeClockEntries,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

const COMPLETED = ['completed', 'delivered']

/** The transaction's clock, and the instant `day` began in `timeZone`. */
export async function clock(tx: Tx, day: string, timeZone: string): Promise<{ nowMs: number; dayStartMs: number }> {
  const [row] = (await tx.execute(sql`
    select (extract(epoch from now()) * 1000)::float8 as now_ms,
           (extract(epoch from (${day}::date::timestamp at time zone ${timeZone})) * 1000)::float8 as day_start_ms`,
  )) as unknown as { now_ms: number | string; day_start_ms: number | string }[]
  return { nowMs: Number(row?.now_ms), dayStartMs: Number(row?.day_start_ms) }
}

/** Shifts that reach into the window: begun or ended since, or still open. */
export function shiftsSince(tx: Tx, orgId: string, technicianId: string, since: Date) {
  return tx
    .select({
      clockInAt: timeClockEntries.clockInAt,
      clockOutAt: timeClockEntries.clockOutAt,
      breakStartedAt: timeClockEntries.breakStartedAt,
      breakMinutes: timeClockEntries.breakMinutes,
      workedMinutes: timeClockEntries.workedMinutes,
      status: timeClockEntries.status,
    })
    .from(timeClockEntries)
    .where(
      and(
        eq(timeClockEntries.orgId, orgId),
        eq(timeClockEntries.technicianId, technicianId),
        isNull(timeClockEntries.deletedAt),
        ne(timeClockEntries.status, 'voided'),
        or(
          inArray(timeClockEntries.status, ['open', 'on_break']),
          gte(timeClockEntries.clockInAt, since),
          gte(timeClockEntries.clockOutAt, since),
        ),
      ),
    )
    .orderBy(asc(timeClockEntries.clockInAt))
}

/** Job timers that reach into the window, with the car and its bay. */
export function timersSince(tx: Tx, orgId: string, technicianId: string, since: Date) {
  return tx
    .select({
      id: jobTimeEntries.id,
      jobCode: jobTimeEntries.jobCode,
      vehicle: jobCards.vehicleLabel,
      bayName: serviceBays.name,
      bayNameAr: serviceBays.nameAr,
      startedAt: jobTimeEntries.startedAt,
      endedAt: jobTimeEntries.endedAt,
      netMinutes: jobTimeEntries.netMinutes,
      status: jobTimeEntries.status,
    })
    .from(jobTimeEntries)
    .leftJoin(jobCards, and(eq(jobCards.id, jobTimeEntries.jobCardId), eq(jobCards.orgId, jobTimeEntries.orgId)))
    .leftJoin(
      serviceBays,
      and(eq(serviceBays.id, jobCards.bayId), eq(serviceBays.orgId, jobCards.orgId), isNull(serviceBays.deletedAt)),
    )
    .where(
      and(
        eq(jobTimeEntries.orgId, orgId),
        eq(jobTimeEntries.technicianId, technicianId),
        isNull(jobTimeEntries.deletedAt),
        or(
          inArray(jobTimeEntries.status, ['running', 'paused']),
          gte(jobTimeEntries.startedAt, since),
          gte(jobTimeEntries.endedAt, since),
        ),
      ),
    )
    .orderBy(asc(jobTimeEntries.startedAt))
}

/** Every pause of these timers. The caller skips the read when there are none. */
export function pausesOf(tx: Tx, orgId: string, entryIds: readonly string[]) {
  return tx
    .select({
      entryId: jobPauses.jobTimeEntryId,
      reasonEn: jobPauses.reasonLabelEn,
      reasonAr: jobPauses.reasonLabelAr,
      status: jobPauses.status,
      startedAt: jobPauses.startedAt,
      endedAt: jobPauses.endedAt,
      minutes: jobPauses.minutes,
    })
    .from(jobPauses)
    .where(
      and(eq(jobPauses.orgId, orgId), inArray(jobPauses.jobTimeEntryId, [...entryIds]), isNull(jobPauses.deletedAt)),
    )
    .orderBy(asc(jobPauses.startedAt))
}

/** The employee record behind the login. Salary is never selected. */
export async function findEmployee(tx: Tx, orgId: string, userId: string) {
  const [row] = await tx
    .select({ id: employees.id, nameAr: employees.nameAr, title: employees.title })
    .from(employees)
    .where(and(eq(employees.orgId, orgId), eq(employees.userId, userId), isNull(employees.deletedAt)))
    .limit(1)
  return row
}

export function publishedShiftsOn(tx: Tx, orgId: string, employeeId: string, day: string) {
  return tx
    .select({ startMinute: staffSchedules.startMinute, endMinute: staffSchedules.endMinute, bay: staffSchedules.bay })
    .from(staffSchedules)
    .where(
      and(
        eq(staffSchedules.orgId, orgId),
        eq(staffSchedules.employeeId, employeeId),
        eq(staffSchedules.workDate, day),
        eq(staffSchedules.published, true),
        isNull(staffSchedules.deletedAt),
      ),
    )
    .orderBy(asc(staffSchedules.startMinute))
}

/** Completed jobs assigned to them, and the comebacks raised against those —
 *  the leaderboard's rework figure for one technician. */
export async function comebackCounts(tx: Tx, orgId: string, technicianId: string) {
  const [row] = (await tx.execute(sql`
    with done as (
      select ${jobCards.id} as id
      from ${jobCards}
      where ${jobCards.orgId} = ${orgId}
        and ${jobCards.assignedTechId} = ${technicianId}
        and ${jobCards.deletedAt} is null
        and ${inArray(jobCards.status, COMPLETED)}
    )
    select (select count(*) from done)::int as completed,
           (select count(*) from ${jobCards}
             where ${jobCards.orgId} = ${orgId}
               and ${jobCards.deletedAt} is null
               and ${jobCards.redoesJobCardId} in (select id from done))::int as comebacks`,
  )) as unknown as { completed: number; comebacks: number }[]
  return { completedJobs: Number(row?.completed ?? 0), comebackJobs: Number(row?.comebacks ?? 0) }
}

/** Expected against net minutes by service, over jobs completed in the last
 *  twelve months that carry an expected time and that nobody else timed, so
 *  the figure is theirs alone. */
export async function serviceTimings(tx: Tx, orgId: string, technicianId: string) {
  const rows = (await tx.execute(sql`
    select t.service, count(*)::int as jobs,
           sum(t.expected)::bigint as expected_minutes, sum(t.net)::bigint as net_minutes
    from (
      select ${jobCards.service} as service, ${jobCards.expectedMinutes} as expected,
             sum(${jobTimeEntries.netMinutes}) as net
      from ${jobCards}
      join ${jobTimeEntries}
        on ${jobTimeEntries.jobCardId} = ${jobCards.id} and ${jobTimeEntries.orgId} = ${jobCards.orgId}
       and ${jobTimeEntries.deletedAt} is null
      where ${jobCards.orgId} = ${orgId}
        and ${jobCards.assignedTechId} = ${technicianId}
        and ${jobCards.deletedAt} is null
        and ${inArray(jobCards.status, COMPLETED)}
        and ${jobCards.expectedMinutes} is not null
        and ${jobCards.stageEnteredAt} >= now() - interval '12 months'
      group by ${jobCards.id}
      having bool_and(${jobTimeEntries.technicianId} = ${technicianId})
         and bool_and(${jobTimeEntries.netMinutes} is not null)
         and sum(${jobTimeEntries.netMinutes}) > 0
    ) t
    group by t.service
    order by t.service`,
  )) as unknown as { service: string; jobs: number; expected_minutes: string; net_minutes: string }[]
  return rows.map((row) => ({
    service: row.service,
    jobs: Number(row.jobs),
    expectedMinutes: Number(row.expected_minutes),
    netMinutes: Number(row.net_minutes),
  }))
}
