/** Estimate videos: every query behind recording an uploaded clip and the
 *  Video Estimates summary — the totals, the per-status counts and the list
 *  of estimates that carry a clip.
 *
 *  Each function takes the caller's `tx` — opened by `withTenant()`, so row
 *  level security already limits it to what the caller may see — and returns
 *  rows, or `undefined` when nothing matched.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { estimateVideos, estimates } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type EstimateVideoRow = typeof estimateVideos.$inferSelect

/** A raw SQL read, as the driver returns it. */
async function rows<T>(tx: Tx, query: ReturnType<typeof sql>): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

export async function insertEstimateVideo(
  tx: Tx,
  values: typeof estimateVideos.$inferInsert,
): Promise<EstimateVideoRow | undefined> {
  const [row] = await tx.insert(estimateVideos).values(values).returning()
  return row
}

/** How many live clips there are, and on how many estimates. */
export async function videoTotals(tx: Tx): Promise<{ videos: number; estimates: number } | undefined> {
  const [totals] = await rows<{ videos: number; estimates: number }>(
    tx,
    sql`
          select count(*)::int as videos, count(distinct ${estimateVideos.estimateId})::int as estimates
            from ${estimateVideos}
           where ${estimateVideos.deletedAt} is null
        `,
  )
  return totals
}

/** Estimates carrying a live clip, counted by estimate status. */
export function estimatesWithVideoByStatus(tx: Tx): Promise<{ status: string; estimates: number }[]> {
  return rows<{ status: string; estimates: number }>(
    tx,
    sql`
          select e.status as status, count(distinct e.id)::int as estimates
            from ${estimates} e
            join ${estimateVideos} v on v.estimate_id = e.id and v.deleted_at is null
           where e.deleted_at is null
           group by 1 order by 1
        `,
  )
}

/** Live estimates with at least one live clip, most recent upload first, at
 *  most `limit` of them. */
export function estimatesWithVideo(tx: Tx, limit: number) {
  return tx
    .select({
      id: estimates.id,
      code: estimates.code,
      customerName: estimates.customerName,
      vehicleLabel: estimates.vehicleLabel,
      status: estimates.status,
      totalHalalas: estimates.totalHalalas,
      videos: sql<number>`count(${estimateVideos.id})::int`,
      lastUploadAt: sql<string>`max(${estimateVideos.createdAt})`,
    })
    .from(estimates)
    .innerJoin(estimateVideos, and(eq(estimateVideos.estimateId, estimates.id), isNull(estimateVideos.deletedAt)))
    .where(isNull(estimates.deletedAt))
    .groupBy(estimates.id)
    .orderBy(sql`max(${estimateVideos.createdAt}) desc`, estimates.id)
    .limit(limit)
}
