/** CRM reports: the customer-feedback totals behind
 *  GET /crm/reports/feedback-summary — review count, comment count, the mean
 *  rating in integer tenths, the per-star distribution, the share of customers
 *  who rated their visit and the subject lower ratings keep naming, over the
 *  last `REVIEW_SUMMARY_DAYS` days.
 *
 *  The queries live in `crm-reports.repository.ts`; the `crm:v` grant is
 *  checked by the route, `routes/crm-reports.ts`. Read-only, so nothing here
 *  is audited.
 */
import type { ReviewSummary } from '@salis/contract'
import { REVIEW_SUMMARY_DAYS, REVIEW_TOPIC_SAMPLE, topReviewTopic } from '@salis/contract/rules'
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
export async function feedbackTotalsReport(tx: Tx, orgId: string): Promise<ReviewSummary> {
  const days = REVIEW_SUMMARY_DAYS
  const totals = await repo.feedbackTotals(tx, orgId, days)
  const byStar = await repo.feedbackByStar(tx, orgId, days)
  const visits = await repo.ratedCustomers(tx, orgId, days)
  const comments = await repo.lowerRatedComments(tx, orgId, days, REVIEW_TOPIC_SAMPLE)
  const served = num(visits?.served)
  const counts = new Map(byStar.map((r) => [num(r.rating), num(r.count)]))

  const reviews = num(totals?.reviews)

  return {
    reviews,
    withComment: num(totals?.with_comment),
    /* Null, not zero: nobody has left a review to average. */
    avgRatingTenths: reviews === 0 ? null : Math.round((num(totals?.rating_sum) * 10) / reviews),
    distribution: STARS.map((rating) => ({ rating, count: counts.get(rating) ?? 0 })),
    ratedCustomersPct: served === 0 ? null : Math.round((num(visits?.rated) * 100) / served),
    topic: topReviewTopic(comments),
  }
}
