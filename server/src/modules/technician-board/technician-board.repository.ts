/** Technicians and bays board (BOARD-049): the queries behind who is at work,
 *  what they are on, and which jobs wait for a technician.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so RLS
 *  decides whose rows are in play) and returns rows. The clock is always the
 *  database's `now()`.
 */
import { sql, type SQL } from 'drizzle-orm'
import { BAY_OCCUPYING_STAGES } from '@salis/contract'
import {
  employees,
  invoices,
  jobCards,
  jobTimeEntries,
  leaveRequests,
  serviceBays,
  technicians,
  timeClockEntries,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { NOT_OPEN_STATUSES } from '../technician-jobs/technician-jobs.repository'
import { netMinutesSoFar } from '../job-timer/job-timer.repository'

type Int = number | string

const FLOOR = sql.raw(BAY_OCCUPYING_STAGES.map((stage) => `'${stage}'`).join(','))

const CLOSED = sql.raw(NOT_OPEN_STATUSES.map((status) => `'${status}'`).join(','))

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

export interface BoardTechnicianRow {
  id: string
  name: string
  specialty: string | null
  user_id: string | null
  active_jobs: Int
  bay_code: string | null
  bay_job_code: string | null
  bay_vehicle: string | null
}

/** Every live technician, with a bay holding a job assigned to them and their
 *  open job cards, counted by the directory's own rule (LIVE-D07). */
export function boardTechnicians(tx: Tx, orgId: string): Promise<BoardTechnicianRow[]> {
  return rows(
    tx,
    sql`
      select t.id, t.name, t.specialty, t.user_id,
             (select count(*)::int from ${jobCards} o
               where o.org_id = t.org_id and o.assigned_tech_id = t.id
                 and o.deleted_at is null and o.status not in (${CLOSED})) as active_jobs,
             b.code as bay_code, b.job_code as bay_job_code, b.vehicle_label as bay_vehicle
        from ${technicians} t
        left join lateral (
          select sb.code, c.code as job_code, c.vehicle_label
            from ${jobCards} c
            join ${serviceBays} sb on sb.id = c.bay_id and sb.org_id = c.org_id and sb.deleted_at is null
           where c.org_id = t.org_id and c.assigned_tech_id = t.id
             and c.deleted_at is null and c.status <> 'cancelled' and c.stage in (${FLOOR})
           order by sb.code
           limit 1
        ) b on true
       where t.org_id = ${orgId} and t.deleted_at is null
       order by t.name, t.id
    `,
  )
}

export interface LiveShiftRow {
  technician_id: string
  status: 'open' | 'on_break'
  stale: boolean
}

/** The shifts still running; `stale` ones outlived the longest allowed shift. */
export function liveShifts(tx: Tx, orgId: string, maxShiftMinutes: number): Promise<LiveShiftRow[]> {
  return rows(
    tx,
    sql`
      select technician_id, status,
             (now() - clock_in_at > make_interval(mins => ${maxShiftMinutes}::int)) as stale
        from ${timeClockEntries}
       where org_id = ${orgId} and deleted_at is null and status in ('open','on_break')
    `,
  )
}

export interface LiveTimerRow {
  technician_id: string
  status: 'running' | 'paused'
  job_id: string
  job_code: string
  vehicle: string | null
  net_minutes: Int
}

/** The live job timers started within the longest allowed shift. An older one
 *  was forgotten: nobody has been on the same job that long without a break. */
export function liveTimers(tx: Tx, orgId: string, maxShiftMinutes: number): Promise<LiveTimerRow[]> {
  return rows(
    tx,
    sql`
      select j.technician_id, j.status, j.job_card_id as job_id, j.job_code,
             c.vehicle_label as vehicle, ${netMinutesSoFar(sql`now()`)} as net_minutes
        from ${jobTimeEntries} j
        left join ${jobCards} c on c.id = j.job_card_id and c.org_id = j.org_id and c.deleted_at is null
       where j.org_id = ${orgId} and j.deleted_at is null and j.status in ('running','paused')
         and now() - j.started_at <= make_interval(mins => ${maxShiftMinutes}::int)
    `,
  )
}

/** Technicians whose approved leave covers `today`, through the login their
 *  employee record and technician record share. */
export async function onLeave(tx: Tx, orgId: string, today: string): Promise<string[]> {
  const found = await rows<{ id: string }>(
    tx,
    sql`
      select distinct t.id
        from ${leaveRequests} l
        join ${employees} e on e.id = l.employee_id and e.org_id = l.org_id and e.deleted_at is null
        join ${technicians} t on t.user_id = e.user_id and t.org_id = e.org_id and t.deleted_at is null
       where l.org_id = ${orgId} and l.deleted_at is null and l.status = 'approved'
         and ${today}::date between l.start_date and l.end_date
    `,
  )
  return found.map((row) => row.id)
}

/** Clocked minutes, and job-timer minutes inside them, of the shifts that
 *  started between two local dates.
 *
 *  A shift counts whole on the day it started, as the attendance summary
 *  counts it. Job time is taken only from timers started inside a counted
 *  shift and is cut off at its clock-out, so it cannot exceed the attendance
 *  it is divided by through a timer left running. Voided and stale shifts
 *  count for neither. */
export async function shiftMinutes(
  tx: Tx,
  args: { orgId: string; tz: string; from: string; to: string; maxShiftMinutes: number; paidBreaks: boolean },
): Promise<{ clocked: number; onJobs: number }> {
  const [found] = await rows<{ clocked: Int; on_jobs: Int }>(
    tx,
    sql`
      with shifts as (
        select s.org_id, s.technician_id, s.clock_in_at, coalesce(s.clock_out_at, now()) as until,
               case when s.status = 'closed' then coalesce(s.worked_minutes, 0)
                    else greatest(0,
                      floor(extract(epoch from (now() - s.clock_in_at)) / 60)::int
                      - case when ${args.paidBreaks}::boolean then 0 else
                          s.break_minutes + coalesce(floor(extract(epoch from (now() - s.break_started_at)) / 60)::int, 0)
                        end)
               end as clocked
          from ${timeClockEntries} s
         where s.org_id = ${args.orgId} and s.deleted_at is null and s.status <> 'voided'
           and s.clock_in_at >= (${args.from}::date)::timestamp at time zone ${args.tz}
           and s.clock_in_at < (${args.to}::date + 1)::timestamp at time zone ${args.tz}
           and (s.status = 'closed' or now() - s.clock_in_at <= make_interval(mins => ${args.maxShiftMinutes}::int))
      )
      select coalesce(sum(sh.clocked), 0)::int as clocked,
             coalesce(sum(w.minutes), 0)::int as on_jobs
        from shifts sh
        left join lateral (
          select sum(${netMinutesSoFar(sql`sh.until`)}) as minutes
            from ${jobTimeEntries} j
           where j.org_id = sh.org_id and j.technician_id = sh.technician_id and j.deleted_at is null
             and j.started_at >= sh.clock_in_at and j.started_at < sh.until
        ) w on true
    `,
  )
  return { clocked: Number(found?.clocked ?? 0), onJobs: Number(found?.on_jobs ?? 0) }
}

/** Expected minutes of the jobs whose first issued invoice falls on or after
 *  local date `from`. A job billed in two invoices counts once, in the week of
 *  the first; a draft, cancelled or fully credited invoice bills nothing. */
export async function billedMinutes(tx: Tx, orgId: string, tz: string, from: string) {
  const [found] = await rows<{ minutes: Int; jobs: Int; without: Int }>(
    tx,
    sql`
      with billed as (
        select i.job_card_id
          from ${invoices} i
         where i.org_id = ${orgId} and i.deleted_at is null and i.job_card_id is not null
           and i.issued_at is not null and i.status not in ('draft','cancelled','credited')
         group by i.job_card_id
        having min(i.issued_at) >= (${from}::date)::timestamp at time zone ${tz}
      )
      select coalesce(sum(c.expected_minutes), 0)::int as minutes,
             count(*)::int as jobs,
             (count(*) filter (where c.expected_minutes is null))::int as without
        from billed
        join ${jobCards} c on c.id = billed.job_card_id and c.org_id = ${orgId} and c.deleted_at is null
    `,
  )
  return {
    minutes: Number(found?.minutes ?? 0),
    jobs: Number(found?.jobs ?? 0),
    withoutDuration: Number(found?.without ?? 0),
  }
}

/** Expected and net minutes per assigned technician, over completed jobs that
 *  carry an expected duration and whose last timer stopped on or after local
 *  date `from`. All of such a job's time counts, not only this week's part. */
export function efficiencyInputs(tx: Tx, orgId: string, tz: string, from: string) {
  return rows<{ technician_id: string; expected: Int; net: Int }>(
    tx,
    sql`
      with recent as (
        select distinct job_card_id
          from ${jobTimeEntries}
         where org_id = ${orgId} and deleted_at is null and status = 'stopped'
           and ended_at >= (${from}::date)::timestamp at time zone ${tz}
      ), worked as (
        select j.job_card_id, sum(j.net_minutes) as net
          from ${jobTimeEntries} j
          join recent r on r.job_card_id = j.job_card_id
         where j.org_id = ${orgId} and j.deleted_at is null and j.status = 'stopped' and j.net_minutes is not null
         group by j.job_card_id
      )
      select c.assigned_tech_id as technician_id,
             sum(c.expected_minutes)::int as expected, sum(w.net)::int as net
        from worked w
        join ${jobCards} c on c.id = w.job_card_id and c.org_id = ${orgId}
       where c.deleted_at is null and c.assigned_tech_id is not null
         and c.expected_minutes is not null and c.status in ('completed','delivered')
       group by c.assigned_tech_id
    `,
  )
}

export interface UnassignedJobRow {
  id: string
  code: string
  customer_name: string | null
  vehicle_label: string | null
  service: string | null
  stage: string
  expected_minutes: Int | null
  booked_start_at: string | Date | null
  promised_at: string | Date | null
  created_at: string | Date
  total: Int
  late: Int
}

/** Jobs on the floor with nobody on them, the most overdue first, then those
 *  waiting longest. `total` and `late` count every such job, listed or not. */
export function unassignedJobs(tx: Tx, orgId: string, limit: number): Promise<UnassignedJobRow[]> {
  return rows(
    tx,
    sql`
      select id, code, customer_name, vehicle_label, service, stage, expected_minutes,
             booked_start_at, promised_at, created_at,
             count(*) over ()::int as total,
             (count(*) filter (where least(booked_start_at, promised_at) <= now() - interval '1 minute') over ())::int as late
        from ${jobCards}
       where org_id = ${orgId} and deleted_at is null and assigned_tech_id is null
         and stage in (${FLOOR}) and status not in ('completed','delivered','cancelled')
       order by least(booked_start_at, promised_at) asc nulls last, created_at, id
       limit ${limit}
    `,
  )
}
