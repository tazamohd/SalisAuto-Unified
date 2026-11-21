/** Equipment warranty summaries (F-169, BLK-004).
 *
 *  The whole-scope board for Warranty Management, computed in SQL over every
 *  row the caller's tenant holds — never a page of rows. The one lifecycle
 *  move (active -> claimed, claimed -> active on withdraw) stays an ordinary
 *  field write on `equipmentWarranties` through the generic collection router,
 *  whose writer derives `claimedAt` server-side and refuses a transition the
 *  contract's `WARRANTY_STATUS_TRANSITIONS` does not allow; this file only
 *  answers the counts.
 */
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { warrantySummary, WARRANTY_EXPIRING_WINDOW_DAYS } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'

const MODULE = 'accounting'

export function registerEquipmentWarrantyRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /** `GET /equipment-warranties/summary`
   *
   *  Status totals against the server's own calendar day (Asia/Riyadh, the
   *  product's home zone) and the coverage end date, so the same dataset
   *  yields the same numbers on any screen and in any time zone. `expired`
   *  includes every row whose cover has ended, stored status or not. */
  app.get('/equipment-warranties/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, async (tx) => {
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
              and end_date <= (select d from today) + ${WARRANTY_EXPIRING_WINDOW_DAYS}::int
          )::int as expiring,
          count(*) filter (where status = 'claimed')::int as claimed,
          count(*) filter (where status = 'expired' or end_date < (select d from today))::int as expired
        from equipment_warranties
        where org_id = ${principal.orgId} and deleted_at is null
      `)
      const [{ asOf }] = await tx.execute<{ asOf: string }>(sql`
        select (now() at time zone 'Asia/Riyadh')::date::text as "asOf"
      `)
      const row = rows[0] as { total: number; active: number; expiring: number; claimed: number; expired: number }
      return warrantySummary.parse({
        total: row.total,
        active: row.active,
        expiring: row.expiring,
        claimed: row.claimed,
        expired: row.expired,
        windowDays: WARRANTY_EXPIRING_WINDOW_DAYS,
        asOf,
      })
    })
  })
}
