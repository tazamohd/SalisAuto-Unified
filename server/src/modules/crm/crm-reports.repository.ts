/** CRM reports: the aggregate queries behind
 *  GET /crm/reports/feedback-summary.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so every
 *  count is over the caller's RLS scope) and returns the driver's rows: counts
 *  as numbers, bigint sums as strings, which `num()` in the service turns into
 *  figures. Only reviews not deleted are counted.
 */
import { sql, type SQL } from 'drizzle-orm'
import { customerFeedback } from '../../db/schema'
import type { Tx } from '../../db/tenant'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** Review count, rating sum and reviews carrying a non-empty comment. */
export async function feedbackTotals(
  tx: Tx,
): Promise<{ reviews: number; rating_sum: number; with_comment: number } | undefined> {
  const [row] = await rows<{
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
  return row
}

/** Review count per rating that has at least one review. */
export function feedbackByStar(tx: Tx) {
  return rows<{ rating: number; count: number }>(
    tx,
    sql`
      select ${customerFeedback.rating} as rating, count(*)::int as count
      from ${customerFeedback}
      where ${customerFeedback.deletedAt} is null
      group by ${customerFeedback.rating}
    `,
  )
}
