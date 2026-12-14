/** CRM reports: the customer-feedback totals behind
 *  GET /crm/reports/feedback-summary — review count, comment count, the mean
 *  rating in integer tenths and the per-star distribution, over every row.
 *
 *  The queries live in `crm-reports.repository.ts`; the `crm:v` grant is
 *  checked by the route, `routes/crm-reports.ts`. Read-only, so nothing here
 *  is audited.
 */
import type { Tx } from '../../db/tenant'
import * as repo from './crm-reports.repository'

/** The driver returns bigint/numeric sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

/** The rating scale the screen renders, fixed so a star with no rows still
 *  reports zero rather than being absent from the distribution. */
const STARS = [1, 2, 3, 4, 5] as const

/** GET /crm/reports/feedback-summary: every figure, in one transaction. */
export async function feedbackTotalsReport(tx: Tx) {
  const totals = await repo.feedbackTotals(tx)
  const byStar = await repo.feedbackByStar(tx)
  const counts = new Map(byStar.map((r) => [num(r.rating), num(r.count)]))

  const reviews = num(totals?.reviews)

  return {
    reviews,
    withComment: num(totals?.with_comment),
    /* Null, not zero: nobody has left a review to average. */
    avgRatingTenths: reviews === 0 ? null : Math.round((num(totals?.rating_sum) * 10) / reviews),
    distribution: STARS.map((rating) => ({ rating, count: counts.get(rating) ?? 0 })),
    /* No reply, responder or replied-at column exists on customer_feedback,
     * and nothing else records a response — so "Awaiting Reply" and
     * "Response Rate" are not computable rather than zero. */
    repliesTracked: false,
  }
}
