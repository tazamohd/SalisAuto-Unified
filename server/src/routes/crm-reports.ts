/** Customer-feedback aggregates (§A10).
 *
 *  `Customer-Reviews-Ratings` showed an honest GAP state under BLK-013 while
 *  nothing served it. `customerFeedback` is real and writable
 *  (`feedback`/`customer-feedback` in the collection registry), so the rows
 *  themselves need no new endpoint — the screen reads them through the generic
 *  collection router.
 *
 *  The counts and the average do need one. A review count and a mean rating are
 *  cross-record aggregates over every row in the tenant, and the list endpoint
 *  caps `pageSize` at 200 (`MAX_PAGE_SIZE`, a ceiling and not a promise): a
 *  client averaging the rows it happens to hold would report one page's mean as
 *  the workshop's, which is the §A10 failure the report endpoints exist to
 *  prevent. So the server computes them here, over all rows.
 *
 *  The rating mean is returned as integer tenths, never a float, matching
 *  `technician-leaderboard`'s `avgRatingTenths` — and `null` rather than `0`
 *  when nothing has been rated, because "no ratings" is not "rated zero".
 *
 *  `repliesTracked: false` is stated rather than left to inference: the spec's
 *  "Awaiting Reply" and "Response Rate" figures have nothing behind them —
 *  `customer_feedback` holds no reply, responder or replied-at column, and no
 *  other table records a response to a review. The screen says so instead of
 *  showing a rate it cannot compute.
 *
 *  Gated on `crm:v`, the module `feedback` already belongs to, so no cell in
 *  the RBAC matrix moves: every role that can list the reviews can read their
 *  totals.
 */
import { sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { customerFeedback } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** The driver returns bigint/numeric sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

/** The rating scale the screen renders, fixed so a star with no rows still
 *  reports zero rather than being absent from the distribution. */
const STARS = [1, 2, 3, 4, 5] as const

export function registerCrmReportRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/crm/reports/feedback-summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const [totals] = await rows<{
        reviews: number
        rating_sum: number
        with_comment: number
      }>(
        tx,
        sql`
          select
            count(*)::int                                        as reviews,
            coalesce(sum(${customerFeedback.rating}), 0)::bigint  as rating_sum,
            count(*) filter (
              where ${customerFeedback.comment} is not null
                and ${customerFeedback.comment} <> ''
            )::int                                               as with_comment
          from ${customerFeedback}
          where ${customerFeedback.deletedAt} is null
        `,
      )

      const byStar = await rows<{ rating: number; count: number }>(
        tx,
        sql`
          select ${customerFeedback.rating} as rating, count(*)::int as count
          from ${customerFeedback}
          where ${customerFeedback.deletedAt} is null
          group by ${customerFeedback.rating}
        `,
      )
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
    })
  })
}
