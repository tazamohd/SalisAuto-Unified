/** Customer registry aggregates (live-audit B7).
 *
 *  The `/customers` screen used to learn its figures by firing one
 *  `pageSize=1` list read per customer type — all, individual, fleet — on top
 *  of the page read itself: three extra round trips and three count queries
 *  for three numbers out of the same table. This endpoint answers all of them
 *  in one query with filtered counts.
 *
 *  The counts are exact (`count(*)`, not the list router's capped total): one
 *  aggregate over the tenant's rows is the cheap query here, and a figure
 *  labelled "Customers" should be the number of customers.
 *
 *  Gated on `customers:v`, the module the rows themselves are listed under,
 *  so no cell in the RBAC matrix moves. Tenancy is RLS through `withTenant`;
 *  the explicit `org_id` predicate is for the planner, never in place of the
 *  policy.
 *
 *  An own-scope caller (the technician, P0-2) sees the same rows here as in
 *  `GET /customers`: only the customers their assigned job cards point at.
 *  The subquery reads `job_cards` under the caller's RLS, where `r_own` has
 *  already narrowed to their jobs — the same predicate `ownScopeNarrow`
 *  applies to the list and counts, so the summary can never reveal a figure
 *  the list would not.
 */
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { customers, jobCards } from '../db/schema'
import { withTenant } from '../db/tenant'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'

export function registerCustomerReportRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/customers/reports/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'v')

    const ownNarrow =
      principal.scope === 'own'
        ? sql` and ${customers.id} in (select ${jobCards.customerId} from ${jobCards})`
        : sql``

    return withTenant(deps.db, principal, async (tx) => {
      const [row] = (await tx.execute(sql`
        select
          count(*)::int                                              as total,
          count(*) filter (where ${customers.type} = 'individual')::int as individual,
          count(*) filter (where ${customers.type} = 'fleet')::int      as fleet
        from ${customers}
        where ${customers.orgId} = ${principal.orgId}
          and ${customers.deletedAt} is null${ownNarrow}
      `)) as unknown as { total: number; individual: number; fleet: number }[]

      return {
        total: row?.total ?? 0,
        individual: row?.individual ?? 0,
        fleet: row?.fleet ?? 0,
      }
    })
  })
}
