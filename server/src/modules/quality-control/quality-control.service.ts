/** Quality control: the read model behind the Quality Control screen — one
 *  month's QC decisions, right-first-time, turnaround and the recent list.
 *
 *  The use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns the summary. Queries live in
 *  `quality-control.repository.ts`; the `jobcards:v` grant and the staff-only
 *  check are made by the route. Why this reads the audit trail and adds no
 *  table is written at the top of `routes/quality-control.ts`.
 */
import { QC_SUMMARY_DEFAULT_LIMIT, qcPercent, type QcCheck, type QcSummary, type QcSummaryQuery } from '@salis/contract'
import { orgTimeZone } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import * as repo from './quality-control.repository'

const iso = (value: string | Date): string => new Date(value).toISOString()

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

export async function summary(tx: Tx, principal: Principal, query: QcSummaryQuery): Promise<QcSummary> {
  const limit = query.limit ?? QC_SUMMARY_DEFAULT_LIMIT
  const orgId = principal.orgId
  const timeZone = await orgTimeZone(tx, orgId)

  const window = await repo.findMonthWindow(tx, timeZone, query.month)
  if (!window) throw new Error('quality-control window query returned no row')
  const from = iso(window.from_ts)
  const to = iso(window.to_ts)

  const totals = await repo.countDecisions(tx, orgId, from, to)
  const firstTime = await repo.countFirstDecisions(tx, orgId, from, to)
  const waiting = await repo.countAwaiting(tx, orgId)
  const recent = await repo.listRecentDecisions(tx, orgId, from, to, limit)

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
      turnaroundMinutes: handedOverAt ? Math.round((Date.parse(decidedAt) - Date.parse(handedOverAt)) / 60_000) : null,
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
}
