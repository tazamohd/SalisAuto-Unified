/** Equipment warranties: the whole-scope status counts behind
 *  GET /equipment-warranties/summary, and the calendar day they are counted
 *  against.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows. "Today" is the server's own calendar day in Asia/Riyadh, the
 *  product's home zone, so the same dataset yields the same numbers on any
 *  screen and in any time zone.
 */
import { sql } from 'drizzle-orm'
import type { Tx } from '../../db/tenant'

export interface WarrantyStatusCounts {
  total: number
  active: number
  expiring: number
  claimed: number
  expired: number
}

/** Status totals over every live warranty of the organization. `expired`
 *  includes every row whose cover has ended, stored status or not; `expiring`
 *  is active cover ending within `windowDays` of today. */
export async function statusCounts(
  tx: Tx,
  orgId: string,
  windowDays: number,
): Promise<WarrantyStatusCounts | undefined> {
  const rows = await tx.execute<{
    total: number
    active: number
    expiring: number
    claimed: number
    expired: number
  }>(sql`
    with today as (select (now() at time zone 'Asia/Riyadh')::date as d)
    select
      count(*)::int as total,
      count(*) filter (where status = 'active' and end_date >= (select d from today))::int as active,
      count(*) filter (
        where status = 'active'
          and end_date >= (select d from today)
          and end_date <= (select d from today) + ${windowDays}::int
      )::int as expiring,
      count(*) filter (where status = 'claimed')::int as claimed,
      count(*) filter (where status = 'expired' or end_date < (select d from today))::int as expired
    from equipment_warranties
    where org_id = ${orgId} and deleted_at is null
  `)
  return rows[0] as WarrantyStatusCounts | undefined
}

/** Today in Asia/Riyadh, as YYYY-MM-DD. */
export async function riyadhToday(tx: Tx): Promise<string> {
  const [{ asOf }] = await tx.execute<{ asOf: string }>(sql`
    select (now() at time zone 'Asia/Riyadh')::date::text as "asOf"
  `)
  return asOf
}
