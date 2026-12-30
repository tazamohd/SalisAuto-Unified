/** Quality control: every query behind the QC summary — the month window,
 *  the totals, right-first-time, the jobs waiting in `qc`, and the recent
 *  decisions.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. Every read names the
 *  caller's org explicitly as well as running under RLS; why is written at
 *  the top of `routes/quality-control.ts`, as is which indexes these use.
 */
import { sql, type SQL } from 'drizzle-orm'
import { auditLog, jobCards, technicians, users } from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** A raw SQL read, as the driver returns it. */
async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** Every QC decision on a live job card the caller can see, with the
 *  hand-over that preceded it. One definition, so the totals, the window and
 *  the recent list cannot disagree about what a decision is: a `transition`
 *  on a `job_card` whose `before.stage` is `qc` — the same predicate
 *  `/workshop/qc/results` and `/reports/workshop` use. */
function decisions(orgId: string): SQL {
  return sql`
    select a.id, a.entity_id as job_id, a.ts, a.reason, a.actor_id, a.actor_role,
           (a.after->>'stage') = 'delivery' as passed,
           handover.actor_id as handed_over_by, handover.ts as handed_over_at
      from ${auditLog} a
      join ${jobCards} j on j.id = a.entity_id and j.org_id = a.org_id and j.deleted_at is null
      left join lateral (
        select h.actor_id, h.ts
          from ${auditLog} h
         where h.org_id = a.org_id
           and h.entity = 'job_card'
           and h.entity_id = a.entity_id
           and h.action = 'transition'
           and h.after->>'stage' = 'qc'
           and h.ts <= a.ts
         order by h.ts desc, h.id desc
         limit 1
      ) handover on true
     where a.org_id = ${orgId}
       and a.entity = 'job_card'
       and a.action = 'transition'
       and a.before->>'stage' = 'qc'
  `
}

const inWindow = (column: SQL, from: string, to: string) =>
  sql`${column} >= ${from}::timestamptz and ${column} < ${to}::timestamptz`

export interface MonthWindowRow {
  month: string
  from_ts: string | Date
  to_ts: string | Date
}

/** The window: one calendar month on the org's own calendar, as two
 *  instants. `::timestamp` keeps the truncation off the session zone;
 *  `at time zone` then reads the local midnight as an instant. Without a
 *  `month` it is the current month in `timeZone`. */
export async function findMonthWindow(
  tx: Tx,
  timeZone: string,
  month: string | undefined,
): Promise<MonthWindowRow | undefined> {
  const day = month ? sql`${`${month}-01`}::date` : sql`(now() at time zone ${timeZone})::date`
  const [window] = await rows<MonthWindowRow>(
    tx,
    sql`
      select to_char(m.start, 'YYYY-MM') as month,
             m.start at time zone ${timeZone} as from_ts,
             (m.start + interval '1 month') at time zone ${timeZone} as to_ts
        from (select date_trunc('month', (${day})::timestamp) as start) m
    `,
  )
  return window
}

export interface TotalsRow {
  checks: number
  passed: number
  returned: number
  avg_turnaround_minutes: number | string | null
  turnaround_sampled: number
}

export async function countDecisions(tx: Tx, orgId: string, from: string, to: string): Promise<TotalsRow | undefined> {
  const [totals] = await rows<TotalsRow>(
    tx,
    sql`
      select count(*)::int as checks,
             count(*) filter (where d.passed)::int as passed,
             count(*) filter (where not d.passed)::int as returned,
             round(avg(extract(epoch from (d.ts - d.handed_over_at)) / 60)
               filter (where d.handed_over_at is not null))::int as avg_turnaround_minutes,
             count(*) filter (where d.handed_over_at is not null)::int as turnaround_sampled
        from (${decisions(orgId)}) d
       where ${inWindow(sql`d.ts`, from, to)}
    `,
  )
  return totals
}

/** Right first time: each job's first QC decision ever, counted in the
 *  month it fell in. A job returned in September and passed in October
 *  is not right first time in October. */
export async function countFirstDecisions(
  tx: Tx,
  orgId: string,
  from: string,
  to: string,
): Promise<{ first_decisions: number; passed_first_time: number } | undefined> {
  const [firstTime] = await rows<{ first_decisions: number; passed_first_time: number }>(
    tx,
    sql`
      select count(*)::int as first_decisions,
             count(*) filter (where f.passed)::int as passed_first_time
        from (
          select distinct on (a.entity_id) a.entity_id, a.ts, (a.after->>'stage') = 'delivery' as passed
            from ${auditLog} a
            join ${jobCards} j on j.id = a.entity_id and j.org_id = a.org_id and j.deleted_at is null
           where a.org_id = ${orgId}
             and a.entity = 'job_card'
             and a.action = 'transition'
             and a.before->>'stage' = 'qc'
           order by a.entity_id, a.ts asc, a.id asc
        ) f
       where ${inWindow(sql`f.ts`, from, to)}
    `,
  )
  return firstTime
}

export async function countAwaiting(tx: Tx, orgId: string): Promise<{ awaiting: number } | undefined> {
  const [waiting] = await rows<{ awaiting: number }>(
    tx,
    sql`
      select count(*)::int as awaiting
        from ${jobCards}
       where ${jobCards.orgId} = ${orgId} and ${jobCards.deletedAt} is null and ${jobCards.stage} = 'qc'
    `,
  )
  return waiting
}

export interface RecentDecisionRow {
  id: string
  job_id: string
  job_code: string
  vehicle_label: string
  passed: boolean
  first_decision: boolean
  reason: string | null
  actor_id: string | null
  actor_name: string | null
  actor_role: string | null
  tech_id: string | null
  tech_name: string | null
  handed_over_by: string | null
  handed_over_by_name: string | null
  handed_over_at: string | Date | null
  ts: string | Date
}

/** The month's decisions, newest first, with the job, vehicle, technician,
 *  inspector and who handed the job over. */
export function listRecentDecisions(
  tx: Tx,
  orgId: string,
  from: string,
  to: string,
  limit: number,
): Promise<RecentDecisionRow[]> {
  return rows<RecentDecisionRow>(
    tx,
    sql`
      select d.id, j.id as job_id, j.code as job_code, j.vehicle_label, d.passed,
             not exists (
               select 1 from ${auditLog} p
                where p.org_id = ${orgId}
                  and p.entity = 'job_card'
                  and p.entity_id = d.job_id
                  and p.action = 'transition'
                  and p.before->>'stage' = 'qc'
                  and (p.ts, p.id) < (d.ts, d.id)
             ) as first_decision,
             d.reason, d.actor_id, inspector.name as actor_name, d.actor_role,
             j.assigned_tech_id as tech_id, tech.name as tech_name,
             d.handed_over_by, handover_user.name as handed_over_by_name, d.handed_over_at,
             d.ts
        from (${decisions(orgId)}) d
        join ${jobCards} j on j.id = d.job_id
        left join ${users} inspector on inspector.id = d.actor_id
        left join ${users} handover_user on handover_user.id = d.handed_over_by
        left join ${technicians} tech on tech.id = j.assigned_tech_id and tech.deleted_at is null
       where ${inWindow(sql`d.ts`, from, to)}
       order by d.ts desc, d.id desc
       limit ${limit}
    `,
  )
}
