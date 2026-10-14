/** `GET /workshop/qc/summary` — the Quality Control screen's read model
 *  (F-045, MVP-12).
 *
 *  The screen shows checks in a month, right-first-time, returns to repair,
 *  turnaround from repair to sign-off, and the recent decisions with the job,
 *  vehicle, technician and inspector. Every one of those is already recorded:
 *  a QC decision is the move out of the `qc` stage in the append-only audit
 *  trail, written by `POST /jobs/:id/transition` in the same transaction that
 *  moves the job. This route reads that record; it adds no table, for the
 *  reason `@salis/contract`'s `quality-control.ts` gives — a second store would
 *  be a second answer to the question `/workshop/qc/results` and
 *  `/reports/workshop` already answer from the trail.
 *
 *  Scoping. The audit log is org-scoped by RLS, and every read here also names
 *  the caller's org explicitly, so a `platform` principal (whose RLS admits
 *  every tenant) still gets one organization's numbers rather than all of
 *  them summed. The join to `job_cards` is what narrows further: it runs under
 *  the caller's RLS, so a branch-scoped inspector counts only their branch's
 *  decisions and a technician only the jobs assigned to them. A customer or a
 *  supplier login is refused outright — this is a workshop staff view, and it
 *  names the staff who made each decision.
 *
 *  It sits beside the other top-level route files, not under `workshop-ops/`,
 *  because `tools/docs` catalogues endpoints from `server/src/routes/*.ts`
 *  only, and an endpoint the API catalogue cannot see is one nobody can find.
 *
 *  Indexes. The month window filters `audit_log` on `audit_ts_idx`
 *  (org_id, ts); the per-decision hand-over and first-decision lookups probe
 *  `audit_entity_idx` (org_id, entity, entity_id). No new index is needed.
 */
import { sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { QC_SUMMARY_DEFAULT_LIMIT, qcPercent, qcSummaryQuery, type QcCheck, type QcSummary } from '@salis/contract'
import { auditLog, jobCards, technicians, users } from '../db/schema'
import { orgTimeZone } from '../db/org-timezone'
import { withTenant, type Principal } from '../db/tenant'
import { forbidden } from '../http/errors'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import { num, parseBody, rows } from './workshop-ops/shared'

function requireStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden('Quality control is a workshop staff view.')
  }
}

const iso = (value: string | Date): string => new Date(value).toISOString()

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

export function registerQualityControlRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/workshop/qc/summary', async (request): Promise<QcSummary> => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    requireStaff(principal)
    const query = parseBody(qcSummaryQuery, request.query, 'Invalid quality-control query.')
    const limit = query.limit ?? QC_SUMMARY_DEFAULT_LIMIT
    const orgId = principal.orgId

    return withTenant(deps.db, principal, async (tx) => {
      const timeZone = await orgTimeZone(tx, orgId)

      /* The window: one calendar month on the org's own calendar, as two
       * instants. `::timestamp` keeps the truncation off the session zone;
       * `at time zone` then reads the local midnight as an instant. */
      const day = query.month ? sql`${`${query.month}-01`}::date` : sql`(now() at time zone ${timeZone})::date`
      const [window] = await rows<{ month: string; from_ts: string | Date; to_ts: string | Date }>(
        tx,
        sql`
          select to_char(m.start, 'YYYY-MM') as month,
                 m.start at time zone ${timeZone} as from_ts,
                 (m.start + interval '1 month') at time zone ${timeZone} as to_ts
            from (select date_trunc('month', (${day})::timestamp) as start) m
        `,
      )
      if (!window) throw new Error('quality-control window query returned no row')
      const from = iso(window.from_ts)
      const to = iso(window.to_ts)
      const inWindow = (column: SQL) => sql`${column} >= ${from}::timestamptz and ${column} < ${to}::timestamptz`

      const [totals] = await rows<{
        checks: number
        passed: number
        returned: number
        avg_turnaround_minutes: number | string | null
        turnaround_sampled: number
      }>(
        tx,
        sql`
          select count(*)::int as checks,
                 count(*) filter (where d.passed)::int as passed,
                 count(*) filter (where not d.passed)::int as returned,
                 round(avg(extract(epoch from (d.ts - d.handed_over_at)) / 60)
                   filter (where d.handed_over_at is not null))::int as avg_turnaround_minutes,
                 count(*) filter (where d.handed_over_at is not null)::int as turnaround_sampled
            from (${decisions(orgId)}) d
           where ${inWindow(sql`d.ts`)}
        `,
      )

      /* Right first time: each job's first QC decision ever, counted in the
       * month it fell in. A job returned in September and passed in October
       * is not right first time in October. */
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
           where ${inWindow(sql`f.ts`)}
        `,
      )

      const [waiting] = await rows<{ awaiting: number }>(
        tx,
        sql`
          select count(*)::int as awaiting
            from ${jobCards}
           where ${jobCards.orgId} = ${orgId} and ${jobCards.deletedAt} is null and ${jobCards.stage} = 'qc'
        `,
      )

      const recent = await rows<{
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
      }>(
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
           where ${inWindow(sql`d.ts`)}
           order by d.ts desc, d.id desc
           limit ${limit}
        `,
      )

      const checks: QcCheck[] = recent.map((row) => {
        const decidedAt = iso(row.ts)
        const handedOverAt = row.handed_over_at ? iso(row.handed_over_at) : null
        return {
          id: row.id,
          jobId: row.job_id,
          jobCode: row.job_code,
          vehicle: row.vehicle_label,
          result: row.passed ? 'passed' : 'returned',
          firstDecision: row.first_decision,
          reason: row.reason,
          inspector: row.actor_id ? { id: row.actor_id, name: row.actor_name, role: row.actor_role } : null,
          technician: row.tech_id ? { id: row.tech_id, name: row.tech_name } : null,
          handedOverBy: row.handed_over_by ? { id: row.handed_over_by, name: row.handed_over_by_name } : null,
          handedOverAt,
          decidedAt,
          turnaroundMinutes: handedOverAt
            ? Math.round((Date.parse(decidedAt) - Date.parse(handedOverAt)) / 60_000)
            : null,
        }
      })

      const firstDecisions = num(firstTime?.first_decisions)
      const passedFirstTime = num(firstTime?.passed_first_time)
      return {
        period: { month: window.month, from, to, timeZone },
        checks: num(totals?.checks),
        passed: num(totals?.passed),
        returned: num(totals?.returned),
        firstDecisions,
        passedFirstTime,
        firstTimePassPercent: qcPercent(passedFirstTime, firstDecisions),
        avgTurnaroundMinutes: totals?.avg_turnaround_minutes == null ? null : num(totals.avg_turnaround_minutes),
        turnaroundSampled: num(totals?.turnaround_sampled),
        awaitingQc: num(waiting?.awaiting),
        recent: checks,
      }
    })
  })
}
