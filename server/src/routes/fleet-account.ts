/** The staff page of one fleet (BOARD-057, drizzle 0229).
 *
 *    GET    /fleets/:id/account                 customers:v  terms, customers, vehicles, budget, balance
 *    PUT    /fleets/:id/terms                   customers:e  what was agreed with the fleet
 *    POST   /fleets/:id/customers               customers:e  put a customer on the fleet
 *    DELETE /fleets/:id/customers/:customerId   customers:e  take one off
 *    POST   /fleets/:id/statement               customers:e, invoices:v  tell its managers what is owed
 *
 *  Staff only: a fleet's manager has `/portal/fleet/overview`. Each part of the
 *  account follows the grant that owns it and is null without it: vehicles
 *  `vehicles:v`, where they stand `jobcards:v`, the budget `estimates:v`, the
 *  balance `invoices:v`. A fleet or customer the caller cannot read, another
 *  organization's included, reads as not found.
 *
 *  The rules live in `modules/fleet-account/fleet-account.service.ts`. */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import type { z } from 'zod'
import { fieldHidden, fleetMemberAdd, fleetTerms, type FleetAccount, type FleetStatementSent } from '@salis/contract'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { badRequest } from '../http/errors'
import * as fleetAccount from '../modules/fleet-account/fleet-account.service'
import { announceFiled } from '../notifications/customer-inbox'
import { hasPermission, requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import { requireStaff } from './crm-loyalty-common'

function sightOf(principal: Principal): fleetAccount.Sight {
  const everything = principal.scope !== 'own' && principal.scope !== 'assigned'
  return {
    contacts: !fieldHidden('Customer contact details', principal.role),
    vehicles: hasPermission(principal, 'vehicles', 'v'),
    jobs: everything && hasPermission(principal, 'jobcards', 'v') && hasPermission(principal, 'estimates', 'v'),
    budget: everything && hasPermission(principal, 'estimates', 'v') && !fieldHidden('Estimate prices', principal.role),
    money: everything && hasPermission(principal, 'invoices', 'v'),
  }
}

function bodyOf<T extends z.ZodTypeAny>(schema: T, request: FastifyRequest, what: string): z.infer<T> {
  const parsed = schema.safeParse(request.body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? `Invalid ${what}.`, issue?.path.join('.'))
  }
  return parsed.data as z.infer<T>
}

export function registerFleetAccountRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/fleets/:id/account', async (request): Promise<FleetAccount> => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'v')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => fleetAccount.account(tx, principal, id, sightOf(principal)))
  })

  /** One change by staff, then the account as it now stands. */
  const change = (request: FastifyRequest, run: (tx: Tx, principal: Principal, fleetId: string) => Promise<void>) => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'e')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      await run(tx, principal, id)
      return fleetAccount.account(tx, principal, id, sightOf(principal))
    })
  }

  app.put('/fleets/:id/terms', (request): Promise<FleetAccount> =>
    change(request, (tx, principal, id) =>
      fleetAccount.setTerms(tx, principal, id, bodyOf(fleetTerms, request, 'terms'), metaOf(request)),
    ),
  )

  app.post('/fleets/:id/customers', (request): Promise<FleetAccount> =>
    change(request, (tx, principal, id) =>
      fleetAccount.addMember(tx, principal, id, bodyOf(fleetMemberAdd, request, 'customer').customerId, metaOf(request)),
    ),
  )

  app.delete('/fleets/:id/customers/:customerId', (request): Promise<FleetAccount> =>
    change(request, (tx, principal, id) =>
      fleetAccount.removeMember(tx, principal, id, (request.params as { customerId: string }).customerId, metaOf(request)),
    ),
  )

  app.post('/fleets/:id/statement', async (request): Promise<FleetStatementSent> => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'e')
    requirePermission(principal, 'invoices', 'v')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    const { sent, notices } = await withTenant(deps.db, principal, (tx) =>
      fleetAccount.sendStatement(tx, principal, id, metaOf(request)),
    )
    for (const notice of notices) await announceFiled(notice)
    return sent
  })
}
