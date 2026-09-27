/** Workshop service-operation read models (BLK-013 wave 2, pack AC).
 *
 *  Ten reads and one command behind the fourteen pack AC screens. Every figure
 *  is aggregated here, in SQL, inside the caller's RLS transaction — never
 *  handed to a browser to total from a page of rows (§A10) — and every one is
 *  derived from something a person recorded:
 *
 *  - bay board        — the service-bay register, today's bookings, and the
 *                        open job cards opened from a booking in each bay;
 *  - live tracking    — open job cards, when each entered its current stage
 *                        (the transition trail), and whether it is past its
 *                        booked end (only when the workshop time zone, D-051,
 *                        says which clock the booking was made on);
 *  - QC summary       — the `qc → …` decisions in the audit trail;
 *  - checklists       — inspection findings per job card;
 *  - walkarounds      — intake ("before") inspection media per job card;
 *  - video estimates  — estimates whose job card carries inspection video;
 *  - OBD hub          — the device register, uncleared DTC readings, and the
 *                        bridge's configured state (never a scan);
 *  - reminders        — upcoming appointments, the lead time (D-100), and the
 *                        reminders the messaging transport accepted;
 *  - OEM subscriptions — licence facts and the renewal window (D-101);
 *  - scan resolve     — a scanned code matched against parts, vehicles, job
 *                        cards and the equipment register, each only where the
 *                        caller may already read it.
 *
 *  What nothing records is *not* returned as a zero: each such figure is a
 *  `…Tracked: false` flag the screen turns into a sentence.
 *
 *  The one command, `POST /appointments/:id/reminders`, asks the messaging
 *  transport to send one reminder. It records a row only when the transport
 *  accepted the message; an unconfigured provider is a 503 with nothing
 *  written, so the register never claims a message went out that did not.
 *
 *  Portal principals (`self`, `external`) are refused outright: a customer or
 *  supplier may hold `jobcards:v` or `appointments:v` for their own portal
 *  rows, but a workshop board is not theirs whatever their row scope.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { ulid } from 'ulid'
import { z } from 'zod'
import { appointmentReminderSend, isoDate, type ModuleId } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { appointmentReminders, appointments, customers } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, forbidden, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { hasPermission, requirePermission } from '../security/permissions'
import type { IntegrationConfig } from '../integrations/config'
import { obdStatus, type ObdBridge } from '../integrations/obd'
import {
  MESSAGING_REQUIRES,
  MessagingUnavailable,
  messagingStatus,
  type MessagingTransport,
} from '../integrations/messaging'
import { readOrgDecision } from './org-decisions'

export interface WorkshopOpsDeps {
  db: Database
  bridge: ObdBridge
  messaging: MessagingTransport
  config: IntegrationConfig
}

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

function iso(value: unknown): string | null {
  if (value == null) return null
  return new Date(value as string | Date).toISOString()
}

function dateOf(value: unknown): string | null {
  if (value == null) return null
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return String(value).slice(0, 10)
}

/** These are workshop views. See the module comment. */
function requireStaff(principal: Principal): void {
  if (principal.scope === 'external' || principal.scope === 'self') {
    throw forbidden('This view is for workshop staff.')
  }
}

function requireAll(principal: Principal, grants: readonly [ModuleId, 'v' | 'c' | 'e'][]): void {
  for (const [module, action] of grants) requirePermission(principal, module, action)
  requireStaff(principal)
}

/** A period the screen asks about, as two instants — the client's own local
 *  day, say — so "today" is the user's day and not a guessed server zone.
 *  Defaults to the UTC day, and says so in the response. */
const periodQuery = z.object({
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
})

function periodOf(query: unknown): { from: Date; to: Date; basis: 'requested' | 'utc_day' } {
  const parsed = periodQuery.safeParse(query ?? {})
  if (!parsed.success) throw badRequest('from/to must be ISO timestamps with an offset.', 'from')
  if (parsed.data.from && parsed.data.to) {
    const from = new Date(parsed.data.from)
    const to = new Date(parsed.data.to)
    if (!(to > from)) throw badRequest('The period must end after it starts.', 'to')
    if (to.getTime() - from.getTime() > 400 * 24 * 3600 * 1000) throw badRequest('The period is too long.', 'to')
    return { from, to, basis: 'requested' }
  }
  const now = new Date()
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  return { from, to: new Date(from.getTime() + 24 * 3600 * 1000), basis: 'utc_day' }
}

function dateParam(query: unknown, key: string): string {
  const raw = (query as Record<string, unknown> | undefined)?.[key]
  if (raw === undefined) return new Date().toISOString().slice(0, 10)
  const parsed = isoDate.safeParse(raw)
  if (!parsed.success) throw badRequest(`${key} must be YYYY-MM-DD.`, key)
  return parsed.data
}

/** Stages in which a car is on the workshop floor. `delivery` is washed and
 *  waiting for its owner — out of the bay — and `invoiced` / `closed` are done. */
const ON_FLOOR_STAGES = sql`('checkin','inspection','estimate','repair','qc')`
const OPEN_STAGES = sql`('checkin','inspection','estimate','repair','qc','delivery')`

const MAX_ROWS = 200

export function registerWorkshopOpsRoutes(app: FastifyInstance, deps: WorkshopOpsDeps): void {
  /* ═════════════════════════════════════════════════════════ bay board */
  app.get('/workshop/bays/board', async (request) => {
    const principal = principalOf(request)
    requireAll(principal, [
      ['appointments', 'v'],
      ['jobcards', 'v'],
    ])
    const date = dateParam(request.query, 'date')

    return withTenant(deps.db, principal, async (tx) => {
      const registered = await rows<{ id: string; code: string; name: string | null; status: string; notes: string | null }>(
        tx,
        sql`select id, code, name, status, notes from service_bays
            where deleted_at is null and status <> 'retired' order by code`,
      )
      const onFloor = await rows<{
        id: string; code: string; vehicle: string; customer: string; stage: string; bay: string; technician: string | null
      }>(
        tx,
        sql`select j.id, j.code, j.vehicle_label as vehicle, j.customer_name as customer, j.stage,
                   a.bay, coalesce(t.name, a.technician_name) as technician
            from job_cards j
            join appointments a on a.id = j.appointment_id and a.deleted_at is null
            left join technicians t on t.id = j.assigned_tech_id
            where j.deleted_at is null and j.status <> 'cancelled' and j.stage in ${ON_FLOOR_STAGES}
            order by j.created_at`,
      )
      const bookings = await rows<{ bay: string; bookings: number; next_label: string | null }>(
        tx,
        sql`select bay, count(*)::int as bookings,
                   (array_agg(time_label order by start_minute))[1] as next_label
            from appointments
            where deleted_at is null and scheduled_date = ${date} and status not in ('cancelled','no-show')
            group by bay`,
      )
      const [walkIns] = await rows<{ n: number }>(
        tx,
        sql`select count(*)::int as n from job_cards
            where deleted_at is null and status <> 'cancelled' and appointment_id is null
              and stage in ${ON_FLOOR_STAGES}`,
      )

      const key = (label: string) => label.trim().toLowerCase()
      type Bay = {
        code: string
        name: string | null
        registered: boolean
        bayId: string | null
        blocked: boolean
        notes: string | null
        jobs: { id: string; code: string; vehicle: string; customer: string; stage: string; technician: string | null }[]
        bookingsOnDate: number
        firstBookingLabel: string | null
      }
      const bays = new Map<string, Bay>()
      for (const r of registered) {
        bays.set(key(r.code), {
          code: r.code,
          name: r.name,
          registered: true,
          bayId: r.id,
          blocked: r.status === 'out_of_service',
          notes: r.notes,
          jobs: [],
          bookingsOnDate: 0,
          firstBookingLabel: null,
        })
      }
      const ensure = (label: string): Bay => {
        const existing = bays.get(key(label))
        if (existing) return existing
        const bay: Bay = {
          code: label.trim(),
          name: null,
          registered: false,
          bayId: null,
          blocked: false,
          notes: null,
          jobs: [],
          bookingsOnDate: 0,
          firstBookingLabel: null,
        }
        bays.set(key(label), bay)
        return bay
      }
      for (const j of onFloor) {
        ensure(j.bay).jobs.push({
          id: j.id,
          code: j.code,
          vehicle: j.vehicle,
          customer: j.customer,
          stage: j.stage,
          technician: j.technician,
        })
      }
      for (const b of bookings) {
        const bay = ensure(b.bay)
        bay.bookingsOnDate = num(b.bookings)
        bay.firstBookingLabel = b.next_label
      }

      const list = [...bays.values()]
        .map((b) => ({ ...b, state: b.blocked ? 'blocked' : b.jobs.length > 0 ? 'occupied' : 'free' }))
        .sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }))
      return {
        date,
        bays: list,
        totals: {
          bays: list.length,
          registered: list.filter((b) => b.registered).length,
          occupied: list.filter((b) => b.state === 'occupied').length,
          free: list.filter((b) => b.state === 'free').length,
          blocked: list.filter((b) => b.state === 'blocked').length,
        },
        /** Cars on the floor that were not booked, so no bay is recorded. */
        walkInsWithoutBay: num(walkIns?.n),
      }
    })
  })

  /* ═════════════════════════════════════════════════════ live tracking */
  app.get('/workshop/live-tracking', async (request) => {
    const principal = principalOf(request)
    requireAll(principal, [['jobcards', 'v']])

    return withTenant(deps.db, principal, async (tx) => {
      const tz = await readOrgDecision(tx, principal.orgId, 'hr.timeZone')
      const bookedEnd = tz
        ? sql`((a.scheduled_date + make_interval(mins => a.start_minute + a.duration_mins)) at time zone ${tz})`
        : sql`null::timestamptz`

      const [totals] = await rows<{ open: number; behind: number }>(
        tx,
        sql`select count(*)::int as open,
                   count(*) filter (where j.stage <> 'delivery' and ${bookedEnd} < now())::int as behind
            from job_cards j left join appointments a on a.id = j.appointment_id and a.deleted_at is null
            where j.deleted_at is null and j.status <> 'cancelled' and j.stage in ${OPEN_STAGES}`,
      )
      const byStage = await rows<{ stage: string; n: number }>(
        tx,
        sql`select stage, count(*)::int as n from job_cards
            where deleted_at is null and status <> 'cancelled' and stage in ${OPEN_STAGES}
            group by stage`,
      )
      const jobs = await rows<{
        id: string; code: string; vehicle: string; customer: string; stage: string; priority: string
        created_at: Date; stage_since: Date | null; scheduled_date: string | null; time_label: string | null
        duration_mins: number | null; bay: string | null; booked_end: Date | null
      }>(
        tx,
        sql`select j.id, j.code, j.vehicle_label as vehicle, j.customer_name as customer, j.stage, j.priority,
                   j.created_at,
                   (select max(l.ts) from audit_log l
                     where l.entity = 'job_card' and l.action = 'transition' and l.entity_id = j.id) as stage_since,
                   a.scheduled_date, a.time_label, a.duration_mins, a.bay,
                   ${bookedEnd} as booked_end
            from job_cards j left join appointments a on a.id = j.appointment_id and a.deleted_at is null
            where j.deleted_at is null and j.status <> 'cancelled' and j.stage in ${OPEN_STAGES}
            order by j.created_at asc
            limit ${MAX_ROWS}`,
      )
      const now = Date.now()
      return {
        timeZone: { configured: tz !== null, value: tz, decision: 'D-051' },
        totals: {
          open: num(totals?.open),
          /** Null, not zero, when the booking clock is unknown. */
          behindSchedule: tz ? num(totals?.behind) : null,
          byStage: Object.fromEntries(byStage.map((r) => [r.stage, num(r.n)])),
        },
        truncated: num(totals?.open) > jobs.length,
        jobs: jobs.map((j) => {
          const since = j.stage_since ?? j.created_at
          const end = j.booked_end ? new Date(j.booked_end) : null
          return {
            id: j.id,
            code: j.code,
            vehicle: j.vehicle,
            customer: j.customer,
            stage: j.stage,
            priority: j.priority,
            openedAt: iso(j.created_at),
            stageSince: iso(since),
            minutesInStage: Math.max(0, Math.floor((now - new Date(since).getTime()) / 60000)),
            minutesOpen: Math.max(0, Math.floor((now - new Date(j.created_at).getTime()) / 60000)),
            booking: j.scheduled_date
              ? {
                  date: dateOf(j.scheduled_date),
                  timeLabel: j.time_label,
                  durationMins: num(j.duration_mins),
                  bay: j.bay,
                  endsAt: end ? end.toISOString() : null,
                }
              : null,
            behindSchedule: end ? j.stage !== 'delivery' && end.getTime() < now : null,
          }
        }),
        /** What the design shows that nothing records. */
        viewersTracked: false,
        updatesSentTracked: false,
      }
    })
  })

  /* ═══════════════════════════════════════════════════════ QC summary */
  app.get('/workshop/qc/summary', async (request) => {
    const principal = principalOf(request)
    requireAll(principal, [['jobcards', 'v']])
    const period = periodOf(request.query)
    const from = period.from.toISOString()
    const to = period.to.toISOString()

    return withTenant(deps.db, principal, async (tx) => {
      /* Every QC decision on a job card the caller may see: the join to
       * `job_cards` is what narrows an org-wide trail to the caller's RLS. */
      const decisions = sql`
        select l.entity_id as job_id, l.ts, l.actor_id, l.after->>'stage' as to_stage
        from audit_log l
        join job_cards j on j.id = l.entity_id and j.deleted_at is null
        where l.entity = 'job_card' and l.action = 'transition' and l.before->>'stage' = 'qc'`

      const [period_] = await rows<{ checks: number; passes: number; reworks: number }>(
        tx,
        sql`with d as (${decisions})
            select count(*)::int as checks,
                   count(*) filter (where to_stage = 'delivery')::int as passes,
                   count(*) filter (where to_stage <> 'delivery')::int as reworks
            from d where ts >= ${from} and ts < ${to}`,
      )
      /* Right first time: of the jobs whose *first ever* QC decision fell in
       * the period, how many passed at that first decision. */
      const [first] = await rows<{ jobs: number; passed: number }>(
        tx,
        sql`with d as (${decisions}),
                 f as (select distinct on (job_id) job_id, ts, to_stage from d order by job_id, ts asc)
            select count(*)::int as jobs, count(*) filter (where to_stage = 'delivery')::int as passed
            from f where ts >= ${from} and ts < ${to}`,
      )
      /* Repair to sign-off: from the job's first move into repair to each pass
       * in the period. A pass with no recorded repair entry is left out. */
      const [turnaround] = await rows<{ n: number; avg_minutes: number | null }>(
        tx,
        sql`with d as (${decisions}),
                 p as (select job_id, ts from d where to_stage = 'delivery' and ts >= ${from} and ts < ${to}),
                 r as (select l.entity_id as job_id, min(l.ts) as ts from audit_log l
                       where l.entity = 'job_card' and l.action = 'transition' and l.after->>'stage' = 'repair'
                       group by l.entity_id)
            select count(*)::int as n,
                   round(avg(extract(epoch from (p.ts - r.ts)) / 60))::bigint as avg_minutes
            from p join r on r.job_id = p.job_id and r.ts <= p.ts`,
      )
      const [awaiting] = await rows<{ n: number }>(
        tx,
        sql`select count(*)::int as n from job_cards where deleted_at is null and stage = 'qc' and status <> 'cancelled'`,
      )
      const recent = await rows<{
        job_id: string; code: string; vehicle: string; technician: string | null; inspector: string | null
        actor_role: string | null; to_stage: string; ts: Date
      }>(
        tx,
        sql`select j.id as job_id, j.code, j.vehicle_label as vehicle, t.name as technician,
                   u.name as inspector, l.actor_role, l.after->>'stage' as to_stage, l.ts
            from audit_log l
            join job_cards j on j.id = l.entity_id and j.deleted_at is null
            left join technicians t on t.id = j.assigned_tech_id
            left join users u on u.id = l.actor_id
            where l.entity = 'job_card' and l.action = 'transition' and l.before->>'stage' = 'qc'
              and l.ts >= ${from} and l.ts < ${to}
            order by l.ts desc
            limit 50`,
      )
      const checks = num(period_?.checks)
      const firstJobs = num(first?.jobs)
      return {
        period: { from, to, basis: period.basis },
        checks,
        passes: num(period_?.passes),
        reworks: num(period_?.reworks),
        firstTimePassPct: firstJobs === 0 ? null : Math.round((num(first?.passed) / firstJobs) * 100),
        firstTimeJobs: firstJobs,
        averageRepairToSignOffMinutes: num(turnaround?.n) === 0 ? null : num(turnaround?.avg_minutes),
        awaitingQc: num(awaiting?.n),
        recent: recent.map((r) => ({
          jobId: r.job_id,
          jobCode: r.code,
          vehicle: r.vehicle,
          technician: r.technician,
          inspector: r.inspector,
          inspectorRole: r.actor_role,
          result: r.to_stage === 'delivery' ? 'pass' : 'rework',
          at: iso(r.ts),
        })),
      }
    })
  })

  /* ═══════════════════════════════════════════════════════ checklists */
  app.get('/workshop/checklists', async (request) => {
    const principal = principalOf(request)
    requireAll(principal, [['jobcards', 'v']])
    const period = periodOf(request.query)
    const from = period.from.toISOString()
    const to = period.to.toISOString()

    return withTenant(deps.db, principal, async (tx) => {
      const perJob = sql`
        select j.id as job_id, j.code, j.vehicle_label as vehicle, j.stage,
               count(f.id)::int as items,
               count(f.id) filter (where f.severity = 'ok')::int as ok,
               count(f.id) filter (where f.severity = 'monitor')::int as monitor,
               count(f.id) filter (where f.severity in ('attention','urgent','unsafe'))::int as failed,
               min(f.created_at) as first_at, max(f.created_at) as last_at,
               string_agg(distinct u.name, ', ') as checked_by,
               (j.stage in ('checkin','inspection')) as in_progress
        from inspection_findings f
        join job_cards j on j.id = f.job_card_id and j.deleted_at is null
        left join users u on u.id = f.recorded_by
        where f.deleted_at is null
        group by j.id`
      const [totals] = await rows<{
        total: number; in_progress: number; completed_in_period: number; passed_in_period: number; failed_in_period: number
      }>(
        tx,
        sql`with c as (${perJob})
            select count(*)::int as total,
                   count(*) filter (where in_progress)::int as in_progress,
                   count(*) filter (where not in_progress and last_at >= ${from} and last_at < ${to})::int as completed_in_period,
                   count(*) filter (where not in_progress and failed = 0 and last_at >= ${from} and last_at < ${to})::int as passed_in_period,
                   count(*) filter (where failed > 0 and last_at >= ${from} and last_at < ${to})::int as failed_in_period
            from c`,
      )
      const list = await rows<{
        job_id: string; code: string; vehicle: string; stage: string; items: number; ok: number; monitor: number
        failed: number; first_at: Date; last_at: Date; checked_by: string | null; in_progress: boolean
      }>(tx, sql`with c as (${perJob}) select * from c order by last_at desc limit ${MAX_ROWS}`)
      return {
        period: { from, to, basis: period.basis },
        totals: {
          checklists: num(totals?.total),
          inProgress: num(totals?.in_progress),
          completedInPeriod: num(totals?.completed_in_period),
          passedInPeriod: num(totals?.passed_in_period),
          withFailedItemsInPeriod: num(totals?.failed_in_period),
        },
        truncated: num(totals?.total) > list.length,
        rows: list.map((r) => ({
          jobId: r.job_id,
          jobCode: r.code,
          vehicle: r.vehicle,
          stage: r.stage,
          items: num(r.items),
          ok: num(r.ok),
          monitor: num(r.monitor),
          failed: num(r.failed),
          checkedBy: r.checked_by,
          firstAt: iso(r.first_at),
          lastAt: iso(r.last_at),
          state: r.in_progress ? 'in_progress' : 'complete',
          result: num(r.failed) > 0 ? 'needs_work' : 'passed',
        })),
      }
    })
  })

  /* ═══════════════════════════════════════════════════════ walkarounds */
  app.get('/workshop/walkarounds', async (request) => {
    const principal = principalOf(request)
    requireAll(principal, [['jobcards', 'v']])
    const period = periodOf(request.query)
    const from = period.from.toISOString()
    const to = period.to.toISOString()

    return withTenant(deps.db, principal, async (tx) => {
      /* A walkaround is the intake ("before") evidence a job card carries. The
       * damage count is its findings above "ok". */
      const perJob = sql`
        select j.id as job_id, j.code, j.vehicle_label as vehicle, j.customer_name as customer,
               count(m.id) filter (where m.kind = 'photo')::int as photos,
               count(m.id) filter (where m.kind = 'video')::int as videos,
               min(m.created_at) as first_at,
               string_agg(distinct u.name, ', ') as recorded_by,
               (select count(*)::int from inspection_findings f
                 where f.job_card_id = j.id and f.deleted_at is null and f.severity <> 'ok') as damage
        from inspection_media m
        join job_cards j on j.id = m.job_card_id and j.deleted_at is null
        left join users u on u.id = m.uploaded_by
        where m.deleted_at is null and m.stage = 'before'
        group by j.id`
      const [totals] = await rows<{ total: number; in_period: number; with_damage: number }>(
        tx,
        sql`with w as (${perJob})
            select count(*)::int as total,
                   count(*) filter (where first_at >= ${from} and first_at < ${to})::int as in_period,
                   count(*) filter (where damage > 0)::int as with_damage
            from w`,
      )
      const list = await rows<{
        job_id: string; code: string; vehicle: string; customer: string; photos: number; videos: number
        first_at: Date; recorded_by: string | null; damage: number
      }>(tx, sql`with w as (${perJob}) select * from w order by first_at desc limit ${MAX_ROWS}`)
      return {
        period: { from, to, basis: period.basis },
        totals: {
          walkarounds: num(totals?.total),
          inPeriod: num(totals?.in_period),
          withDamage: num(totals?.with_damage),
        },
        truncated: num(totals?.total) > list.length,
        rows: list.map((r) => ({
          jobId: r.job_id,
          jobCode: r.code,
          vehicle: r.vehicle,
          customer: r.customer,
          photos: num(r.photos),
          videos: num(r.videos),
          damageFindings: num(r.damage),
          recordedBy: r.recorded_by,
          recordedAt: iso(r.first_at),
        })),
        /** Sharing with the customer and a review sign-off are not recorded. */
        sharedTracked: false,
        reviewTracked: false,
      }
    })
  })

  /* ═══════════════════════════════════════════════════ video estimates */
  app.get('/workshop/video-estimates', async (request) => {
    const principal = principalOf(request)
    requireAll(principal, [
      ['estimates', 'v'],
      ['jobcards', 'v'],
    ])

    return withTenant(deps.db, principal, async (tx) => {
      const withVideo = sql`
        select e.id, e.code, e.customer_name as customer, e.vehicle_label as vehicle, e.status,
               e.total_halalas, e.created_at, j.code as job_code,
               (select count(*)::int from inspection_media m
                 where m.job_card_id = e.job_card_id and m.kind = 'video' and m.deleted_at is null) as videos
        from estimates e
        join job_cards j on j.id = e.job_card_id and j.deleted_at is null
        where e.deleted_at is null
          and exists (select 1 from inspection_media m
                      where m.job_card_id = e.job_card_id and m.kind = 'video' and m.deleted_at is null)`
      const [totals] = await rows<{
        total: number; draft: number; sent: number; approved: number; rejected: number; expired: number
      }>(
        tx,
        sql`with v as (${withVideo})
            select count(*)::int as total,
                   count(*) filter (where status = 'draft')::int as draft,
                   count(*) filter (where status = 'sent')::int as sent,
                   count(*) filter (where status = 'approved')::int as approved,
                   count(*) filter (where status = 'rejected')::int as rejected,
                   count(*) filter (where status = 'expired')::int as expired
            from v`,
      )
      const list = await rows<{
        id: string; code: string; customer: string; vehicle: string; status: string; total_halalas: number
        created_at: Date; job_code: string; videos: number
      }>(tx, sql`with v as (${withVideo}) select * from v order by created_at desc limit ${MAX_ROWS}`)
      return {
        totals: {
          estimates: num(totals?.total),
          draft: num(totals?.draft),
          awaitingResponse: num(totals?.sent),
          approved: num(totals?.approved),
          rejected: num(totals?.rejected),
          expired: num(totals?.expired),
        },
        truncated: num(totals?.total) > list.length,
        rows: list.map((r) => ({
          estimateId: r.id,
          estimateCode: r.code,
          jobCode: r.job_code,
          customer: r.customer,
          vehicle: r.vehicle,
          status: r.status,
          totalHalalas: num(r.total_halalas),
          videos: num(r.videos),
          createdAt: iso(r.created_at),
        })),
        /** Whether the customer opened the video is not recorded. */
        viewedTracked: false,
      }
    })
  })

  /* ════════════════════════════════════════════════════════════ OBD hub */
  app.get('/diagnostics/hub', async (request) => {
    const principal = principalOf(request)
    requireAll(principal, [['jobcards', 'v']])
    const period = periodOf(request.query)
    const from = period.from.toISOString()
    const to = period.to.toISOString()

    return withTenant(deps.db, principal, async (tx) => {
      const devices = await rows<{
        id: string; code: string; bay: string | null; vehicle: string | null; plate: string | null
        status: string; open_codes: number; last_read_at: Date | null; updated_at: Date
      }>(
        tx,
        sql`select d.id, d.code, d.bay, d.vehicle_label as vehicle, d.plate, d.status, d.updated_at,
                   (select count(*)::int from obd_dtc_readings r
                     where r.device_id = d.id and r.deleted_at is null and not r.cleared) as open_codes,
                   (select max(r.read_at) from obd_dtc_readings r
                     where r.device_id = d.id and r.deleted_at is null) as last_read_at
            from obd_devices d where d.deleted_at is null order by d.code`,
      )
      const [readings] = await rows<{ open: number; in_period: number; mock_in_period: number }>(
        tx,
        sql`select count(*) filter (where not cleared)::int as open,
                   count(*) filter (where read_at >= ${from} and read_at < ${to})::int as in_period,
                   count(*) filter (where mock and read_at >= ${from} and read_at < ${to})::int as mock_in_period
            from obd_dtc_readings where deleted_at is null`,
      )
      const byStatus: Record<string, number> = {}
      for (const d of devices) byStatus[d.status] = (byStatus[d.status] ?? 0) + 1
      return {
        period: { from, to, basis: period.basis },
        bridge: obdStatus(deps.config, deps.bridge),
        totals: {
          devices: devices.length,
          byStatus,
          devicesWithOpenCodes: devices.filter((d) => num(d.open_codes) > 0).length,
          openCodes: num(readings?.open),
          readingsInPeriod: num(readings?.in_period),
          mockReadingsInPeriod: num(readings?.mock_in_period),
        },
        devices: devices.map((d) => ({
          id: d.id,
          code: d.code,
          bay: d.bay,
          vehicle: d.vehicle,
          plate: d.plate,
          /** The status last recorded on the device row — not a live heartbeat. */
          status: d.status,
          openCodes: num(d.open_codes),
          lastReadAt: iso(d.last_read_at),
          updatedAt: iso(d.updated_at),
        })),
        /** A live session count needs the bridge; nothing records one. */
        sessionsTracked: false,
      }
    })
  })

  /* ═════════════════════════════════════════════════════════ reminders */
  app.get('/appointments/reminders', async (request) => {
    const principal = principalOf(request)
    requireAll(principal, [['appointments', 'v']])
    const today = dateParam(request.query, 'today')
    const period = periodOf(request.query)
    const from = period.from.toISOString()
    const to = period.to.toISOString()

    return withTenant(deps.db, principal, async (tx) => {
      const lead = await readOrgDecision(tx, principal.orgId, 'appointments.reminderLeadDays')
      const upcoming = sql`
        select a.id, a.scheduled_date, a.time_label, a.start_minute, a.customer_name, a.vehicle_label, a.plate,
               a.bay, a.status, a.service_label,
               (c.phone is not null and c.phone <> '') as has_phone,
               lr.channel as last_channel, lr.dispatched_at as last_at, lr.mock as last_mock,
               (select count(*)::int from appointment_reminders r2
                 where r2.appointment_id = a.id and r2.deleted_at is null) as reminders
        from appointments a
        left join customers c on c.id = a.customer_id and c.deleted_at is null
        left join lateral (
          select r.channel, r.dispatched_at, r.mock from appointment_reminders r
          where r.appointment_id = a.id and r.deleted_at is null
          order by r.dispatched_at desc limit 1
        ) lr on true
        where a.deleted_at is null and a.scheduled_date >= ${today}
          and a.status not in ('cancelled','completed','no-show')`
      const dueCondition =
        lead === null ? sql`false` : sql`(scheduled_date - ${lead}::int) <= ${today}::date`
      const [totals] = await rows<{ upcoming: number; due_unsent: number; reminded: number }>(
        tx,
        sql`with u as (${upcoming})
            select count(*)::int as upcoming,
                   count(*) filter (where ${dueCondition} and reminders = 0)::int as due_unsent,
                   count(*) filter (where reminders > 0)::int as reminded
            from u`,
      )
      const [sent] = await rows<{ n: number; mock: number }>(
        tx,
        sql`select count(*)::int as n, count(*) filter (where mock)::int as mock
            from appointment_reminders
            where deleted_at is null and dispatched_at >= ${from} and dispatched_at < ${to}`,
      )
      const list = await rows<{
        id: string; scheduled_date: string; time_label: string; customer_name: string; vehicle_label: string
        plate: string; bay: string; status: string; service_label: string; has_phone: boolean
        last_channel: string | null; last_at: Date | null; last_mock: boolean | null; reminders: number
      }>(tx, sql`with u as (${upcoming}) select * from u order by scheduled_date, start_minute limit ${MAX_ROWS}`)
      const minus = (date: string, days: number) => {
        const d = new Date(`${date}T00:00:00Z`)
        d.setUTCDate(d.getUTCDate() - days)
        return d.toISOString().slice(0, 10)
      }
      return {
        today,
        period: { from, to, basis: period.basis },
        leadDays: { configured: lead !== null, value: lead, decision: 'D-100' },
        messaging: messagingStatus(deps.config, deps.messaging),
        totals: {
          upcoming: num(totals?.upcoming),
          /** Null while the lead time is unset: nothing is "due" without it. */
          dueUnsent: lead === null ? null : num(totals?.due_unsent),
          reminded: num(totals?.reminded),
          sentInPeriod: num(sent?.n),
          mockInPeriod: num(sent?.mock),
        },
        truncated: num(totals?.upcoming) > list.length,
        rows: list.map((r) => {
          const date = dateOf(r.scheduled_date) ?? ''
          const dueOn = lead === null ? null : minus(date, lead)
          return {
            appointmentId: r.id,
            date,
            timeLabel: r.time_label,
            customer: r.customer_name,
            vehicle: r.vehicle_label,
            plate: r.plate,
            bay: r.bay,
            service: r.service_label,
            status: r.status,
            hasPhone: Boolean(r.has_phone),
            dueOn,
            due: dueOn !== null && dueOn <= today,
            reminders: num(r.reminders),
            lastReminder: r.last_at
              ? { channel: r.last_channel, dispatchedAt: iso(r.last_at), mock: Boolean(r.last_mock) }
              : null,
          }
        }),
        /** A refused send records nothing, so there is no failure log; and
         *  whether a reminded customer then showed is not linked. */
        failuresTracked: false,
        noShowAfterReminderTracked: false,
      }
    })
  })

  app.post('/appointments/:id/reminders', async (request, reply) => {
    const principal = principalOf(request)
    requireAll(principal, [['appointments', 'c']])
    const parsed = appointmentReminderSend.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid reminder.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    try {
      const result = await withTenant(deps.db, principal, async (tx) => {
        const [appt] = await tx
          .select()
          .from(appointments)
          .where(and(eq(appointments.id, id), isNull(appointments.deletedAt)))
          .limit(1)
        /* Invisible under RLS — another organization's, or another branch's
         * for a branch-scoped caller — is 404, never 403. */
        if (!appt) throw notFound('Appointment')
        if (['cancelled', 'completed', 'no-show'].includes(appt.status)) {
          throw ruleViolated(`A ${appt.status} appointment is not reminded.`, 'status')
        }
        const [customer] = appt.customerId
          ? await tx
              .select({ phone: customers.phone })
              .from(customers)
              .where(and(eq(customers.id, appt.customerId), isNull(customers.deletedAt)))
              .limit(1)
          : []
        const phone = customer?.phone?.trim()
        if (!phone) throw ruleViolated('No phone number is on record for this appointment’s customer.', 'customerId')

        if (!deps.messaging.remind) throw new MessagingUnavailable(MESSAGING_REQUIRES)
        const sent = await deps.messaging.remind({
          appointmentId: appt.id,
          channel: parsed.data.channel,
          to: phone,
          scheduledDate: dateOf(appt.scheduledDate) ?? '',
          timeLabel: appt.timeLabel,
        })

        const [row] = await tx
          .insert(appointmentReminders)
          .values({
            id: ulid(),
            orgId: principal.orgId,
            branchId: appt.branchId ?? principal.branchId,
            appointmentId: appt.id,
            channel: parsed.data.channel,
            recipientMasked: maskPhone(phone),
            dispatchedAt: new Date(sent.dispatchedAt),
            dispatchedBy: principal.userId,
            mock: sent.mock,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })
          .returning()
        if (!row) throw notFound('Appointment')
        await writeAudit(tx, {
          actor: principal,
          action: 'command',
          entity: 'appointment',
          entityId: appt.id,
          after: { command: 'remind', channel: parsed.data.channel, mock: sent.mock, reminderId: row.id },
          ...metaOf(request),
        })
        return {
          id: row.id,
          appointmentId: row.appointmentId,
          channel: row.channel,
          recipientMasked: row.recipientMasked,
          dispatchedAt: iso(row.dispatchedAt),
          mock: row.mock,
        }
      })
      return reply.code(201).send(result)
    } catch (error) {
      if (error instanceof MessagingUnavailable) return unavailable(reply, request, error)
      throw error
    }
  })

  /* ═══════════════════════════════════════════════ OEM subscriptions */
  app.get('/integrations/oem-tools/summary', async (request) => {
    const principal = principalOf(request)
    requireAll(principal, [['settings', 'v']])
    const today = dateParam(request.query, 'today')

    return withTenant(deps.db, principal, async (tx) => {
      const notice = await readOrgDecision(tx, principal.orgId, 'oem.renewalNoticeDays')
      const list = await rows<{
        id: string; brand: string; tool: string; status: string; licence: string | null; expires_on: string | null
        seats: number | null; seats_in_use: number | null; annual_cost_halalas: number | string | null
      }>(
        tx,
        sql`select id, brand, tool, status, licence, expires_on, seats, seats_in_use, annual_cost_halalas
            from oem_tools where deleted_at is null order by brand, tool`,
      )
      const [money] = await rows<{ cost: number | string; with_cost: number; seats: number; in_use: number; with_seats: number }>(
        tx,
        sql`select coalesce(sum(annual_cost_halalas), 0)::bigint as cost,
                   count(annual_cost_halalas)::int as with_cost,
                   coalesce(sum(seats), 0)::int as seats,
                   coalesce(sum(seats_in_use), 0)::int as in_use,
                   count(seats)::int as with_seats
            from oem_tools where deleted_at is null`,
      )
      const addDays = (date: string, days: number) => {
        const d = new Date(`${date}T00:00:00Z`)
        d.setUTCDate(d.getUTCDate() + days)
        return d.toISOString().slice(0, 10)
      }
      const horizon = notice === null ? null : addDays(today, notice)
      const rowsOut = list.map((r) => {
        const expiresOn = dateOf(r.expires_on)
        const state =
          expiresOn === null
            ? 'no_expiry_recorded'
            : expiresOn < today
              ? 'expired'
              : horizon !== null && expiresOn <= horizon
                ? 'expiring_soon'
                : 'active'
        return {
          id: r.id,
          brand: r.brand,
          tool: r.tool,
          status: r.status,
          licence: r.licence,
          expiresOn,
          seats: r.seats,
          seatsInUse: r.seats_in_use,
          annualCostHalalas: r.annual_cost_halalas == null ? null : num(r.annual_cost_halalas),
          state,
        }
      })
      const count = (state: string) => rowsOut.filter((r) => r.state === state).length
      return {
        today,
        noticeDays: { configured: notice !== null, value: notice, decision: 'D-101' },
        totals: {
          subscriptions: rowsOut.length,
          active: count('active') + count('expiring_soon'),
          expiringSoon: notice === null ? null : count('expiring_soon'),
          expired: count('expired'),
          noExpiryRecorded: count('no_expiry_recorded'),
          seats: num(money?.seats),
          seatsInUse: num(money?.in_use),
          subscriptionsWithSeats: num(money?.with_seats),
          annualCostHalalas: num(money?.cost),
          subscriptionsWithCost: num(money?.with_cost),
        },
        rows: rowsOut,
      }
    })
  })

  /* ═══════════════════════════════════════════════════════ scan resolve */
  app.get('/scan/resolve', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    const raw = (request.query as Record<string, unknown> | undefined)?.code
    const code = typeof raw === 'string' ? raw.trim() : ''
    if (!code || code.length > 64) throw badRequest('Give the scanned code (1–64 characters).', 'code')

    const may = (module: ModuleId) => hasPermission(principal, module, 'v')
    const searched = {
      parts: may('inventory'),
      vehicles: may('vehicles'),
      jobCards: may('jobcards'),
      equipment: may('quality'),
    }
    if (!Object.values(searched).some(Boolean)) {
      throw forbidden('Your role cannot look up parts, vehicles, job cards or equipment.')
    }
    const compact = code.replace(/\s+/g, '').toLowerCase()

    return withTenant(deps.db, principal, async (tx) => {
      type Match = { kind: 'part' | 'vehicle' | 'job_card' | 'equipment'; id: string; code: string; label: string; detail: string | null; onHand?: number }
      const matches: Match[] = []
      if (searched.parts) {
        const found = await rows<{ id: string; sku: string; name: string; on_hand: number }>(
          tx,
          sql`select id, sku, name, on_hand from parts
              where deleted_at is null and lower(replace(sku, ' ', '')) = ${compact} limit 5`,
        )
        for (const p of found) matches.push({ kind: 'part', id: p.id, code: p.sku, label: p.name, detail: null, onHand: num(p.on_hand) })
      }
      if (searched.vehicles) {
        const found = await rows<{ id: string; plate: string; vin: string | null; make_model: string }>(
          tx,
          sql`select id, plate, vin, make_model from vehicles
              where deleted_at is null
                and (lower(replace(plate, ' ', '')) = ${compact} or lower(replace(coalesce(vin, ''), ' ', '')) = ${compact})
              limit 5`,
        )
        for (const v of found) matches.push({ kind: 'vehicle', id: v.id, code: v.plate, label: v.make_model, detail: v.vin })
      }
      if (searched.jobCards) {
        const found = await rows<{ id: string; code: string; vehicle_label: string; stage: string }>(
          tx,
          sql`select id, code, vehicle_label, stage from job_cards
              where deleted_at is null and lower(code) = ${compact} limit 5`,
        )
        for (const j of found) matches.push({ kind: 'job_card', id: j.id, code: j.code, label: j.vehicle_label, detail: j.stage })
      }
      if (searched.equipment) {
        const found = await rows<{ id: string; code: string; name: string; status: string }>(
          tx,
          sql`select id, code, name, status from calibration_equipment
              where deleted_at is null and lower(replace(code, ' ', '')) = ${compact} limit 5`,
        )
        for (const e of found) matches.push({ kind: 'equipment', id: e.id, code: e.code, label: e.name, detail: e.status })
      }
      return { code, searched, matches }
    })
  })
}

/** `+966 55 210 4471` → `•••• 4471`. Enough for a person to recognise the
 *  number; not enough for the register to be a phone book. */
function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  return `•••• ${digits.slice(-4)}`
}

/** 503 with the dependency named — the envelope the OTP, OBD and campaign
 *  routes use for an unconfigured integration. */
function unavailable(reply: FastifyReply, request: FastifyRequest, error: MessagingUnavailable) {
  request.log.warn({ path: request.url }, error.message)
  return reply.code(503).send({
    error: {
      code: 'external_dependency_unavailable',
      message: `${error.message} ${error.detail}`,
      requestId: request.id,
    },
  })
}
