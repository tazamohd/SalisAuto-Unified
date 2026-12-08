/** The compliance registers, counted over every record (§A10) — BLK-013 wave
 *  2, pack AF.
 *
 *  Five read-only endpoints, one per permission module, so a screen only ever
 *  asks for what its reader may see and the overview can compose the ones the
 *  signed-in role holds:
 *
 *    GET /compliance/summary           compliance:v  obligations + waste
 *    GET /quality/summary              quality:v     nonconformities + calibration counts
 *    GET /quality/calibration/status   quality:v     every tool's derived state
 *    GET /safety/summary               safety:v      the incident log
 *    GET /contracts/summary            accounting:v  the contract register
 *
 *  Why endpoints rather than client sums: every figure here is a cross-record
 *  aggregate and the list endpoints cap `pageSize` at 200, so a screen that
 *  counted the page it holds would report a page's worth of overdue items as
 *  all of them.
 *
 *  Every "overdue", "expiring" and "next due" is derived here from recorded
 *  dates and today (UTC) — `compliance-derive.ts` holds the rules, and the SQL
 *  below applies the same ones. RLS scopes every query: a branch manager's
 *  figures are their branch's, and another organization's rows are not there
 *  to count.
 *
 *  What is deliberately not reported, because nothing records it:
 *  - an ISO "compliance score" — no audit result is recorded to score;
 *  - an OSHA "recordable" count — recordability is a jurisdiction's rule, and
 *    this register records the injury flag, which is what it can know;
 *  - contract utilisation and SLA breaches — no contract records a cap or a
 *    service level, and fleet service contracts (which do carry a value) are
 *    reported on the fleet screens that own them.
 *  Each is `false` in a `*Tracked` flag rather than a zero that reads as a
 *  measurement.
 */
import { sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ORG_DECISIONS, RECYCLING_METHODS, type CalibrationState, type WasteMonthlyLimit } from '@salis/contract'
import { calibrationStateOf, todayIso } from '../compliance-derive'
import { withTenant, type Tx } from '../db/tenant'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import { readOrgDecision } from '../services/org-decisions'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

/** `YYYY-MM-01` of today's month, and of the next. */
function monthBounds(today: string): { month: string; from: string; to: string } {
  const [y, m] = today.split('-').map(Number) as [number, number]
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`
  return { month: today.slice(0, 7), from: `${today.slice(0, 7)}-01`, to: next }
}

export interface CalibrationStatusRow {
  equipmentId: string
  code: string
  name: string
  category: string
  location: string | null
  status: string
  intervalDays: number | null
  lastCalibratedOn: string | null
  lastResult: string | null
  lastCertificateRef: string | null
  nextDueOn: string | null
  state: CalibrationState
}

export type CalibrationCounts = Record<CalibrationState, number> & { total: number; inUse: number }

/** Every tool with its latest calibration and its derived state. Shared by
 *  the status endpoint and the quality summary, so the two cannot disagree. */
export async function calibrationStatus(
  tx: Tx,
  orgId: string,
  today: string,
): Promise<{
  dueSoon: { configured: boolean; days: number | null; decision: string }
  rows: CalibrationStatusRow[]
  counts: CalibrationCounts
}> {
  const dueSoonDays = await readOrgDecision(tx, orgId, 'quality.calibrationDueSoonDays')
  const found = await rows<{
    id: string
    code: string
    name: string
    category: string
    location: string | null
    status: string
    interval_days: number | null
    last_on: string | null
    last_result: string | null
    last_cert: string | null
  }>(
    tx,
    sql`
      select e.id, e.code, e.name, e.category, e.location, e.status, e.interval_days,
             r.calibrated_on::text as last_on, r.result as last_result, r.certificate_ref as last_cert
        from calibration_equipment e
        left join lateral (
          select calibrated_on, result, certificate_ref
            from calibration_records r
           where r.equipment_id = e.id and r.org_id = e.org_id and r.deleted_at is null
           order by r.calibrated_on desc, r.created_at desc
           limit 1
        ) r on true
       where e.deleted_at is null
       order by e.code asc
    `,
  )
  const counts: CalibrationCounts = {
    total: 0,
    inUse: 0,
    valid: 0,
    due_soon: 0,
    overdue: 0,
    failed: 0,
    never_calibrated: 0,
    no_interval: 0,
    out_of_service: 0,
    retired: 0,
  }
  const out = found.map((row): CalibrationStatusRow => {
    const derived = calibrationStateOf(
      {
        status: row.status,
        intervalDays: row.interval_days,
        lastCalibratedOn: row.last_on,
        lastResult: row.last_result,
      },
      dueSoonDays,
      today,
    )
    counts.total += 1
    if (row.status === 'active') counts.inUse += 1
    counts[derived.state] += 1
    return {
      equipmentId: row.id,
      code: row.code,
      name: row.name,
      category: row.category,
      location: row.location,
      status: row.status,
      intervalDays: row.interval_days,
      lastCalibratedOn: row.last_on,
      lastResult: row.last_result,
      lastCertificateRef: row.last_cert,
      nextDueOn: derived.nextDueOn,
      state: derived.state,
    }
  })
  return {
    dueSoon: {
      configured: dueSoonDays !== null,
      days: dueSoonDays,
      decision: ORG_DECISIONS['quality.calibrationDueSoonDays'].decision,
    },
    rows: out,
    counts,
  }
}

export function registerComplianceReportRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/compliance/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'compliance', 'v')
    const today = todayIso()
    const { month, from, to } = monthBounds(today)

    return withTenant(deps.db, principal, async (tx) => {
      const [obligations] = await rows<Record<string, number | string>>(
        tx,
        sql`
          select count(*)::int as total,
                 count(*) filter (where status = 'open')::int as open,
                 count(*) filter (where status = 'in_progress')::int as in_progress,
                 count(*) filter (where status = 'met')::int as met,
                 count(*) filter (where status = 'waived')::int as waived,
                 count(*) filter (where status in ('open','in_progress')
                                    and due_date is not null and due_date < ${today}::date)::int as overdue
            from compliance_obligations
           where deleted_at is null
        `,
      )

      const [waste] = await rows<Record<string, number | string>>(
        tx,
        sql`
          select count(*) filter (where status = 'pending_collection')::int as pending_collection,
                 count(*) filter (where status = 'collected')::int as awaiting_manifest,
                 count(*) filter (where status = 'confirmed')::int as confirmed,
                 count(*) filter (where status in ('collected','confirmed')
                                    and collected_on >= ${from}::date and collected_on < ${to}::date)::int as collected_this_month,
                 coalesce(sum(cost_halalas) filter (where status in ('collected','confirmed')
                                    and collected_on >= ${from}::date and collected_on < ${to}::date), 0)::bigint as cost_this_month
            from waste_disposals
           where deleted_at is null
        `,
      )

      /* Quantities are only ever added within one (type, unit) pair: a litre
       * and a kilogram do not sum. */
      const recycling = sql.join(
        RECYCLING_METHODS.map((method) => sql`${method}`),
        sql`, `,
      )
      const byType = await rows<{
        waste_type: string
        unit: string
        quantity: number | string
        recycled: number | string
      }>(
        tx,
        sql`
          select waste_type, unit,
                 sum(quantity)::bigint as quantity,
                 coalesce(sum(quantity) filter (where method in (${recycling})), 0)::bigint as recycled
            from waste_disposals
           where deleted_at is null
             and status in ('collected','confirmed')
             and collected_on >= ${from}::date and collected_on < ${to}::date
           group by waste_type, unit
           order by waste_type, unit
        `,
      )

      const limits = await readOrgDecision(tx, principal.orgId, 'environment.monthlyWasteLimits')
      const limitOf = (type: string, unit: string): WasteMonthlyLimit | undefined =>
        limits?.find((l) => l.wasteType === type && l.unit === unit)

      const thisMonth = byType.map((row) => {
        const limit = limitOf(row.waste_type, row.unit)
        const quantity = num(row.quantity)
        return {
          wasteType: row.waste_type,
          unit: row.unit,
          quantity,
          recycledQuantity: num(row.recycled),
          limit: limit ? limit.maxQuantity : null,
          overLimit: limit ? quantity > limit.maxQuantity : null,
        }
      })

      return {
        today,
        obligations: {
          total: num(obligations?.total),
          open: num(obligations?.open),
          inProgress: num(obligations?.in_progress),
          met: num(obligations?.met),
          waived: num(obligations?.waived),
          overdue: num(obligations?.overdue),
        },
        waste: {
          month,
          pendingCollection: num(waste?.pending_collection),
          awaitingManifest: num(waste?.awaiting_manifest),
          confirmed: num(waste?.confirmed),
          collectedThisMonth: num(waste?.collected_this_month),
          costThisMonthHalalas: num(waste?.cost_this_month),
          thisMonth,
          limits: {
            configured: limits !== null,
            decision: ORG_DECISIONS['environment.monthlyWasteLimits'].decision,
          },
        },
      }
    })
  })

  app.get('/quality/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'quality', 'v')
    const today = todayIso()
    const { from, to } = monthBounds(today)

    return withTenant(deps.db, principal, async (tx) => {
      const [nc] = await rows<Record<string, number | string>>(
        tx,
        sql`
          select count(*)::int as total,
                 count(*) filter (where status in ('raised','investigating','action'))::int as open,
                 count(*) filter (where status = 'verified')::int as awaiting_closure,
                 count(*) filter (where status in ('raised','investigating','action')
                                    and action_due_date is not null and action_due_date < ${today}::date)::int as overdue,
                 count(*) filter (where status = 'closed'
                                    and closed_at >= ${from}::date and closed_at < ${to}::date)::int as closed_this_month,
                 count(*) filter (where status in ('raised','investigating','action') and severity = 'critical')::int as open_critical
            from quality_nonconformities
           where deleted_at is null
        `,
      )
      const calibration = await calibrationStatus(tx, principal.orgId, today)
      return {
        today,
        nonconformities: {
          total: num(nc?.total),
          open: num(nc?.open),
          awaitingClosure: num(nc?.awaiting_closure),
          overdue: num(nc?.overdue),
          closedThisMonth: num(nc?.closed_this_month),
          openCritical: num(nc?.open_critical),
        },
        calibration: { dueSoon: calibration.dueSoon, counts: calibration.counts },
        complianceScoreTracked: false,
      }
    })
  })

  app.get('/quality/calibration/status', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'quality', 'v')
    const today = todayIso()
    return withTenant(deps.db, principal, async (tx) => ({
      today,
      ...(await calibrationStatus(tx, principal.orgId, today)),
    }))
  })

  app.get('/safety/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'safety', 'v')
    const today = todayIso()
    const year = today.slice(0, 4)
    const yearStart = `${year}-01-01`
    const nextYear = `${Number(year) + 1}-01-01`

    return withTenant(deps.db, principal, async (tx) => {
      const [totals] = await rows<Record<string, number | string | null>>(
        tx,
        sql`
          select count(*)::int as total,
                 count(*) filter (where occurred_at >= ${yearStart}::timestamptz
                                    and occurred_at < ${nextYear}::timestamptz)::int as this_year,
                 count(*) filter (where injury and occurred_at >= ${yearStart}::timestamptz
                                    and occurred_at < ${nextYear}::timestamptz)::int as injuries_this_year,
                 count(*) filter (where status <> 'closed')::int as open,
                 count(*) filter (where status in ('investigating','actions'))::int as under_investigation,
                 max(occurred_at) as last_occurred_at
            from safety_incidents
           where deleted_at is null
        `,
      )
      const lastRaw = totals?.last_occurred_at
      const last = lastRaw ? new Date(lastRaw as string) : null
      /* Whole days since the last recorded incident, by calendar date. Null
       * when none is recorded: "no incidents on record" is not a number of
       * days, and the screen says so instead of counting from nowhere. */
      const daysSinceLast =
        last === null
          ? null
          : Math.max(
              0,
              Math.round(
                (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${last.toISOString().slice(0, 10)}T00:00:00Z`)) /
                  86_400_000,
              ),
            )
      return {
        today,
        year: Number(year),
        total: num(totals?.total),
        thisYear: num(totals?.this_year),
        injuriesThisYear: num(totals?.injuries_this_year),
        open: num(totals?.open),
        underInvestigation: num(totals?.under_investigation),
        lastOccurredAt: last ? last.toISOString() : null,
        daysSinceLast,
        recordableTracked: false,
      }
    })
  })

  app.get('/contracts/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'v')
    const today = todayIso()

    return withTenant(deps.db, principal, async (tx) => {
      const [totals] = await rows<Record<string, number | string>>(
        tx,
        sql`
          select count(*)::int as total,
                 count(*) filter (where status = 'draft')::int as draft,
                 count(*) filter (where status = 'active')::int as active,
                 count(*) filter (where status in ('expired','terminated'))::int as ended,
                 count(*) filter (where status = 'active' and end_date is not null
                                    and end_date < ${today}::date)::int as lapsed,
                 count(*) filter (where status = 'active' and end_date is not null
                                    and end_date >= ${today}::date and notice_days is not null
                                    and end_date - notice_days <= ${today}::date)::int as expiring,
                 count(*) filter (where status = 'active' and end_date is not null
                                    and end_date >= ${today}::date and notice_days is null)::int as no_notice_recorded,
                 coalesce(sum(value_halalas) filter (where status = 'active'), 0)::bigint as active_value
            from contracts
           where deleted_at is null
        `,
      )
      return {
        today,
        total: num(totals?.total),
        draft: num(totals?.draft),
        active: num(totals?.active),
        ended: num(totals?.ended),
        expiring: num(totals?.expiring),
        lapsed: num(totals?.lapsed),
        noNoticeRecorded: num(totals?.no_notice_recorded),
        activeValueHalalas: num(totals?.active_value),
        utilisationTracked: false,
        slaTracked: false,
      }
    })
  })
}
