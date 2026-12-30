/** Declined-job analytics: every aggregate query behind
 *  GET /reports/declined-jobs.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so every
 *  sum is over the caller's RLS scope) and returns the driver's rows: counts
 *  as numbers, bigint/numeric sums as strings, which `num()` in the service
 *  turns into figures. Only rows not deleted are counted.
 */
import { sql, type SQL } from 'drizzle-orm'
import { declinedJobs } from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** Every job still in an active decline state — not collected, not given up on. */
const ACTIVE_STATUSES = sql`('declined','follow_up_scheduled','contacted','reconsidering')`
const RESOLVED_STATUSES = sql`('approved_later','permanently_declined','expired')`

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** Value of every job in an active decline state. */
export async function lostTotal(tx: Tx): Promise<{ total: string | null } | undefined> {
  const [row] = await rows<{ total: string | null }>(
    tx,
    sql`select coalesce(sum(${declinedJobs.valueHalalas}), 0) as total from ${declinedJobs}
        where ${declinedJobs.deletedAt} is null and ${declinedJobs.status} in ${ACTIVE_STATUSES}`,
  )
  return row
}

/** Value of every job a customer declined and later approved. */
export async function recoveredTotal(tx: Tx): Promise<{ total: string | null } | undefined> {
  const [row] = await rows<{ total: string | null }>(
    tx,
    sql`select coalesce(sum(${declinedJobs.valueHalalas}), 0) as total from ${declinedJobs}
        where ${declinedJobs.deletedAt} is null and ${declinedJobs.status} = 'approved_later'`,
  )
  return row
}

export async function openCount(tx: Tx): Promise<{ count: number } | undefined> {
  const [row] = await rows<{ count: number }>(
    tx,
    sql`select count(*)::int as count from ${declinedJobs}
        where ${declinedJobs.deletedAt} is null and ${declinedJobs.status} in ${ACTIVE_STATUSES}`,
  )
  return row
}

export async function resolvedCount(tx: Tx): Promise<{ count: number } | undefined> {
  const [row] = await rows<{ count: number }>(
    tx,
    sql`select count(*)::int as count from ${declinedJobs}
        where ${declinedJobs.deletedAt} is null and ${declinedJobs.status} in ${RESOLVED_STATUSES}`,
  )
  return row
}

/** Count and value per decline reason, over every status. */
export function byReason(tx: Tx) {
  return rows<{ reason: string; count: number; total: string | null }>(
    tx,
    sql`select ${declinedJobs.reasonCategory} as reason, count(*)::int as count,
          coalesce(sum(${declinedJobs.valueHalalas}), 0) as total
        from ${declinedJobs}
        where ${declinedJobs.deletedAt} is null
        group by ${declinedJobs.reasonCategory} order by ${declinedJobs.reasonCategory}`,
  )
}

/** Declines and recoveries per advisor, most declines first. */
export function byAdvisor(tx: Tx) {
  return rows<{
    advisorId: string | null
    declinedCount: number
    recoveredCount: number
    recoveredTotal: string | null
  }>(
    tx,
    sql`select ${declinedJobs.advisorId} as "advisorId", count(*)::int as "declinedCount",
          count(*) filter (where ${declinedJobs.status} = 'approved_later')::int as "recoveredCount",
          coalesce(sum(${declinedJobs.valueHalalas}) filter (where ${declinedJobs.status} = 'approved_later'), 0) as "recoveredTotal"
        from ${declinedJobs}
        where ${declinedJobs.deletedAt} is null
        group by ${declinedJobs.advisorId} order by "declinedCount" desc`,
  )
}
