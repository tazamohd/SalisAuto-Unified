/** CRM reports: the aggregate queries behind
 *  GET /crm/reports/feedback-summary.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so every
 *  count is over the caller's RLS scope) and returns the driver's rows: counts
 *  as numbers, bigint sums as strings, which `num()` in the service turns into
 *  figures. Only reviews not deleted are counted, and only the organization's
 *  own: a platform login's policies read every one.
 */
import { sql, type SQL } from 'drizzle-orm'
import { REVIEWABLE_JOB_STATUSES } from '@salis/contract'
import { customerFeedback, jobCards } from '../../db/schema'
import type { Tx } from '../../db/tenant'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

const inPeriod = (orgId: string, days: number): SQL => sql`
  ${customerFeedback.orgId} = ${orgId} and ${customerFeedback.deletedAt} is null
  and ${customerFeedback.createdAt} >= now() - make_interval(days => ${days}::int)`

/** Review count, rating sum and reviews carrying a non-empty comment. */
export async function feedbackTotals(
  tx: Tx,
  orgId: string,
  days: number,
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
      where ${inPeriod(orgId, days)}
    `,
  )
  return row
}

/** Review count per rating that has at least one review. */
export function feedbackByStar(tx: Tx, orgId: string, days: number) {
  return rows<{ rating: number; count: number }>(
    tx,
    sql`
      select ${customerFeedback.rating} as rating, count(*)::int as count
      from ${customerFeedback}
      where ${inPeriod(orgId, days)}
      group by ${customerFeedback.rating}
    `,
  )
}

/** Customers with work finished in the period, and how many of them rated any
 *  of it. A finished card's stage clock started when it finished or later
 *  moved on, so it is the date the visit ended. */
export async function ratedCustomers(
  tx: Tx,
  orgId: string,
  days: number,
): Promise<{ served: number; rated: number } | undefined> {
  const [row] = await rows<{ served: number; rated: number }>(
    tx,
    sql`
      select count(distinct j.customer_id)::int as served,
             count(distinct j.customer_id) filter (
               where exists (select 1 from ${customerFeedback} f
                              where f.org_id = j.org_id and f.job_card_id = j.id and f.deleted_at is null)
             )::int as rated
        from ${jobCards} j
       where j.org_id = ${orgId} and j.deleted_at is null and j.customer_id is not null
         and j.status in (${sql.join(REVIEWABLE_JOB_STATUSES.map((s) => sql`${s}`), sql`, `)})
         and j.stage_entered_at >= now() - make_interval(days => ${days}::int)
    `,
  )
  return row
}

/** What the newest reviews below five stars in the period said. */
export async function lowerRatedComments(tx: Tx, orgId: string, days: number, limit: number): Promise<string[]> {
  const found = await rows<{ comment: string }>(
    tx,
    sql`
      select ${customerFeedback.comment} as comment
      from ${customerFeedback}
      where ${inPeriod(orgId, days)} and ${customerFeedback.rating} < 5
        and ${customerFeedback.comment} is not null and ${customerFeedback.comment} <> ''
      order by ${customerFeedback.createdAt} desc
      limit ${limit}
    `,
  )
  return found.map((row) => row.comment)
}
