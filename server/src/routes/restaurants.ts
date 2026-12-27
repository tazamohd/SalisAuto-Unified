/** Restaurant branches: the capability panel and the order flow.
 *
 *    POST /restaurant/branches                     create a branch from a template or from scratch
 *    GET  /restaurant/branches/:id/profile         the branch and everything the server derives from it
 *    POST /restaurant/branches/:id/capabilities     turn one capability on or off
 *    GET  /restaurant/branches/:id/order-flow       the seven steps and the routing plan
 *
 *  **A branch is a capability set.** The staffing, the stations, the ticket
 *  routing, the sessions, the payment methods and the promotions are all
 *  *derived* from that set on the server, and the panel renders what comes
 *  back. The browser never derives a station and never adds or subtracts a
 *  cent.
 *
 *  **The counterpart rules are the server's.** Turning a capability on adds
 *  what it cannot work without - a dine-in branch has tables, a branch with
 *  waiters has tables, a second kitchen implies the first - so a branch is
 *  never left half-wired. The panel's optimistic chip is replaced by the
 *  profile the server returns.
 *
 *  **Who may call.** Staff holding the `restaurants` module: `v` to read a
 *  branch, `e` to change one. The module is not in the permission matrix
 *  yet, so every call is refused until it is added - the gate fails closed,
 *  which is the right way round.
 *
 *  **The tables are not part of this change.** The queries are reached
 *  through the seam in `modules/restaurants/restaurant-branch.repository.ts`;
 *  when the tables land they are read and written through `withTenant()` and
 *  carry the tenant's own RLS policy.
 */
import type { FastifyInstance } from 'fastify'
import {
  restaurantBranchCreate,
  restaurantBranchParams,
  restaurantCapabilityToggle,
  type RestaurantBranchProfile,
  type RestaurantOrderFlowResponse,
} from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { principalOf } from '../http/context'
import { badRequest, notFound } from '../http/errors'
import { requirePermission } from '../security/permissions'
import * as branch from '../modules/restaurants/restaurant-branch.service'
import * as flow from '../modules/restaurants/restaurant-order-flow.service'
import type {
  RestaurantBranchQueries,
  RestaurantBranchRow,
} from '../modules/restaurants/restaurant-branch.repository'

/** What the restaurant routes need. */
export interface RestaurantDeps {
  db: Database
  queries: RestaurantBranchQueries
}

/** The profile the panel reads: the branch and what the server derived from it. */
function profileOf(row: RestaurantBranchRow): RestaurantBranchProfile {
  const derived = branch.deriveBranchState({
    capabilities: row.capabilities,
    tables: row.tables,
    sections: row.sections,
    tipValue: row.tipValue,
  })
  return {
    branchId: row.id,
    name: row.name,
    province: row.province,
    currency: 'CAD',
    templateId: row.templateId,
    source: row.source,
    capabilities: row.capabilities,
    derived,
  }
}

export function registerRestaurantRoutes(app: FastifyInstance, deps: RestaurantDeps): void {
  app.post('/restaurant/branches', async (request, reply): Promise<{ branchId: string }> => {
    const principal = principalOf(request)
    requirePermission(principal, 'restaurants', 'e')
    const body = restaurantBranchCreate.safeParse(request.body)
    if (!body.success) throw badRequest('Invalid branch.', 'branch')

    const template = body.data.templateId ? branch.branchTemplateProfile(body.data.templateId) : null
    if (body.data.templateId && !template) throw badRequest('Unknown restaurant template.', 'templateId')

    const created = await withTenant(deps.db, principal, (tx) =>
      deps.queries.createBranch(tx, {
        restaurantId: body.data.restaurantId,
        name: body.data.name,
        province: body.data.province,
        templateId: body.data.templateId ?? null,
        source: template ? 'template' : 'scratch',
        capabilities: template ? template.capabilities : body.data.capabilities,
        sections: [],
        tables: template ? template.tables : 0,
        tipValue: template ? template.tipValue : null,
      }),
    )

    reply.code(201)
    return { branchId: created.id }
  })

  app.get('/restaurant/branches/:id/profile', async (request): Promise<RestaurantBranchProfile> => {
    const principal = principalOf(request)
    requirePermission(principal, 'restaurants', 'v')
    const params = restaurantBranchParams.safeParse(request.params)
    if (!params.success) throw badRequest('Invalid branch id.', 'id')

    const row = await withTenant(deps.db, principal, (tx) =>
      deps.queries.findBranch(tx, params.data.id),
    )
    if (!row) throw notFound('Restaurant branch')
    return profileOf(row)
  })

  app.post(
    '/restaurant/branches/:id/capabilities',
    async (request): Promise<RestaurantBranchProfile> => {
      const principal = principalOf(request)
      requirePermission(principal, 'restaurants', 'e')
      const params = restaurantBranchParams.safeParse(request.params)
      if (!params.success) throw badRequest('Invalid branch id.', 'id')
      const body = restaurantCapabilityToggle.safeParse(request.body)
      if (!body.success) throw badRequest('Invalid capability.', 'capability')

      const row = await withTenant(deps.db, principal, (tx) =>
        deps.queries.findBranch(tx, params.data.id),
      )
      if (!row) throw notFound('Restaurant branch')

      const change = branch.applyCapabilityChange(
        row.capabilities,
        body.data.capability,
        body.data.enabled,
        row.tables,
      )

      await withTenant(deps.db, principal, (tx) =>
        deps.queries.saveBranch(tx, row.id, {
          capabilities: change.capabilities,
          tables: change.tables,
        }),
      )

      return profileOf({ ...row, capabilities: change.capabilities, tables: change.tables })
    },
  )

  app.get(
    '/restaurant/branches/:id/order-flow',
    async (request): Promise<RestaurantOrderFlowResponse> => {
      const principal = principalOf(request)
      requirePermission(principal, 'restaurants', 'v')
      const params = restaurantBranchParams.safeParse(request.params)
      if (!params.success) throw badRequest('Invalid branch id.', 'id')

      const row = await withTenant(deps.db, principal, (tx) =>
        deps.queries.findBranch(tx, params.data.id),
      )
      if (!row) throw notFound('Restaurant branch')

      const derived = branch.deriveBranchState({
        capabilities: row.capabilities,
        tables: row.tables,
        sections: row.sections,
        tipValue: row.tipValue,
      })
      const channel = derived.channels[0] ?? 'pickup'
      return {
        steps: flow.restaurantFlowSteps(row.capabilities, channel),
        tickets: derived.stations.map((station) => ({
          station: station.station,
          printer: station.printer,
          items: station.items,
        })),
      }
    },
  )
}
