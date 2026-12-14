/** Compliance reports: the compliance, quality, safety and contract
 *  summaries and the calibration status list, counted over every record.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and `today` (UTC, read by the route), and returns the report the
 *  route sends. Queries live in `compliance-reports.repository.ts`. The route
 *  has already checked the module grant before any of this runs. Why these
 *  are endpoints rather than client sums, and what is deliberately not
 *  reported, is written at the top of `routes/compliance-reports.ts`.
 *
 *  Nothing here writes, so nothing here audits.
 */
import { ORG_DECISIONS, type CalibrationState, type WasteMonthlyLimit } from '@salis/contract'
import { calibrationStateOf } from './compliance-reports.derive'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { readOrgDecision } from '../../services/org-decisions'
import * as repo from './compliance-reports.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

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
  const found = await repo.calibrationEquipment(tx)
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

/** GET /compliance/summary: obligations, and this month's waste against the
 *  organization's limits. */
export async function complianceSummary(tx: Tx, principal: Principal, today: string) {
  const { month, from, to } = monthBounds(today)
  const obligations = await repo.obligationTotals(tx, today)
  const waste = await repo.wasteTotals(tx, from, to)
  const byType = await repo.wasteByType(tx, from, to)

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
}

/** GET /quality/summary: nonconformities and the calibration counts. */
export async function qualitySummary(tx: Tx, principal: Principal, today: string) {
  const { from, to } = monthBounds(today)
  const nc = await repo.nonconformityTotals(tx, today, from, to)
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
}

/** GET /quality/calibration/status: every tool's derived state. */
export async function calibrationStatusReport(tx: Tx, principal: Principal, today: string) {
  return {
    today,
    ...(await calibrationStatus(tx, principal.orgId, today)),
  }
}

/** GET /safety/summary: the incident log, this calendar year (UTC). */
export async function safetySummary(tx: Tx, today: string) {
  const year = today.slice(0, 4)
  const yearStart = `${year}-01-01`
  const nextYear = `${Number(year) + 1}-01-01`

  const totals = await repo.incidentTotals(tx, yearStart, nextYear)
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
}

/** GET /contracts/summary: the contract register. */
export async function contractsSummary(tx: Tx, today: string) {
  const totals = await repo.contractTotals(tx, today)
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
}
