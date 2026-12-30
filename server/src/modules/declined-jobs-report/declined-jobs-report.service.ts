/** Declined-job analytics: folds the aggregates behind
 *  GET /reports/declined-jobs into the report's figures.
 *
 *  "Lost" and "recovered" are kept apart, never summed together; a shop wants
 *  to know both, not their difference. The queries live in
 *  `declined-jobs-report.repository.ts`; the `estimates:v` grant is checked by
 *  the route. Read-only, so nothing here is audited.
 */
import type { Tx } from '../../db/tenant'
import * as repo from './declined-jobs-report.repository'

/** The driver returns bigint/numeric sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

/** GET /reports/declined-jobs: the whole report, in one transaction. With
 *  `hidePrices`, the counts stand and every sum of money is null. */
export async function declinedJobsAnalytics(tx: Tx, { hidePrices }: { hidePrices: boolean }) {
  const money = (value: number | string | null | undefined) => (hidePrices ? null : num(value))
  const lost = await repo.lostTotal(tx)
  const recovered = await repo.recoveredTotal(tx)
  const openCount = await repo.openCount(tx)
  const resolvedCount = await repo.resolvedCount(tx)
  const byReason = await repo.byReason(tx)
  const byAdvisor = await repo.byAdvisor(tx)

  return {
    lostRevenueHalalas: money(lost?.total),
    recoveredRevenueHalalas: money(recovered?.total),
    openCount: num(openCount?.count),
    resolvedCount: num(resolvedCount?.count),
    byReason: byReason.map((r) => ({ reason: r.reason, count: num(r.count), valueHalalas: money(r.total) })),
    byAdvisor: byAdvisor.map((a) => ({
      advisorId: a.advisorId,
      declinedCount: num(a.declinedCount),
      recoveredCount: num(a.recoveredCount),
      recoveredHalalas: money(a.recoveredTotal),
    })),
  }
}
