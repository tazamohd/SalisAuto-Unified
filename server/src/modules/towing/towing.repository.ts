/** Towing: every query behind the towing summary and the route plan.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  counts or reads over the whole tenant scope under RLS — never one page
 *  of the generic list.
 */
import { and, asc, inArray, isNull, sql } from 'drizzle-orm'
import { towRequests } from '../../db/schema'
import type { Tx } from '../../db/tenant'

async function rows<T>(tx: Tx, query: ReturnType<typeof sql>): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** Every summary count in one pass over the live requests. Months and days
 *  are Riyadh's. */
export async function towTotals(tx: Tx) {
  const [totals] = await rows<{
    total: number
    active: number
    dispatched: number
    delayed: number
    completed_month: number
    completed_today: number
    cancelled: number
    with_coordinates: number
    arrived_count: number
    avg_response_seconds: number | string | null
    fees_month: number | string | null
  }>(
    tx,
    sql`
      select
        count(*)::int as total,
        count(*) filter (where ${towRequests.status} in ('requested','dispatched','en_route','arrived','towing'))::int as active,
        count(*) filter (where ${towRequests.status} in ('dispatched','en_route'))::int as dispatched,
        count(*) filter (where ${towRequests.status} in ('requested','dispatched','en_route')
                           and ${towRequests.etaAt} is not null and ${towRequests.etaAt} < now())::int as delayed,
        count(*) filter (where ${towRequests.status} = 'delivered'
                           and date_trunc('month', ${towRequests.completedAt} at time zone 'Asia/Riyadh')
                             = date_trunc('month', now() at time zone 'Asia/Riyadh'))::int as completed_month,
        count(*) filter (where ${towRequests.status} = 'delivered'
                           and (${towRequests.completedAt} at time zone 'Asia/Riyadh')::date
                             = (now() at time zone 'Asia/Riyadh')::date)::int as completed_today,
        count(*) filter (where ${towRequests.status} = 'cancelled')::int as cancelled,
        count(*) filter (where ${towRequests.pickupLatMicro} is not null)::int as with_coordinates,
        count(${towRequests.arrivedAt})::int as arrived_count,
        avg(extract(epoch from (${towRequests.arrivedAt} - ${towRequests.requestedAt})))
          filter (where ${towRequests.arrivedAt} is not null) as avg_response_seconds,
        coalesce(sum(${towRequests.feeHalalas}) filter (where ${towRequests.status} = 'delivered'
                           and date_trunc('month', ${towRequests.completedAt} at time zone 'Asia/Riyadh')
                             = date_trunc('month', now() at time zone 'Asia/Riyadh')), 0)::bigint as fees_month
      from ${towRequests}
      where ${towRequests.deletedAt} is null
    `,
  )
  return totals
}

export function towCountsByStatus(tx: Tx) {
  return rows<{ status: string; requests: number }>(
    tx,
    sql`
      select ${towRequests.status} as status, count(*)::int as requests
      from ${towRequests}
      where ${towRequests.deletedAt} is null
      group by 1 order by 1
    `,
  )
}

/** Live requests in `statuses`, oldest first (ULIDs sort by creation). */
export function listTowRequestsIn(tx: Tx, statuses: readonly string[]) {
  return tx
    .select({
      id: towRequests.id,
      code: towRequests.code,
      status: towRequests.status,
      vehicleLabel: towRequests.vehicleLabel,
      pickupLocation: towRequests.pickupLocation,
      pickupLatMicro: towRequests.pickupLatMicro,
      pickupLngMicro: towRequests.pickupLngMicro,
    })
    .from(towRequests)
    .where(and(isNull(towRequests.deletedAt), inArray(towRequests.status, [...statuses])))
    .orderBy(asc(towRequests.id))
}
