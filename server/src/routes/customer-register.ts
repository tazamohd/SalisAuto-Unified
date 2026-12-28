/** The staff customer list (BOARD-011).
 *
 *    GET /customer-register          one page of customers, with what is said about each
 *    GET /customer-register/figures  the figures over every customer in scope
 *
 *  Both need `customers:v`. What a row says beyond the customer follows the
 *  grant that owns it: vehicles and reminders `vehicles:v`, visits
 *  `jobcards:v`, the balance `invoices:v`, the loyalty tier `crm:v`. Without
 *  the grant the value is null, and the two views built on one (`due`,
 *  `balance`) are refused.
 *
 *  The customer row itself goes through `presentRow`, the collection's own
 *  presenter and redaction, so contact details are hidden here from exactly
 *  the roles they are hidden from on `GET /customers`.
 */
import type { FastifyInstance } from 'fastify'
import {
  customerRegisterQuery,
  fieldHidden,
  type CustomerRegisterFigures,
  type CustomerRegisterPage,
  type CustomerRegisterRow,
} from '@salis/contract'
import { notePlatformRead } from '../audit/platform-reads'
import { withTenant, type Principal } from '../db/tenant'
import { principalOf } from '../http/context'
import { badRequest } from '../http/errors'
import * as customerRegister from '../modules/customer-register/customer-register.service'
import { collectionByKey } from '../registry'
import { hasPermission, requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'

function sightOf(principal: Principal): customerRegister.Sight {
  return {
    contact: !fieldHidden('Customer contact details', principal.role),
    vehicles: hasPermission(principal, 'vehicles', 'v'),
    visits:
      hasPermission(principal, 'jobcards', 'v') && principal.scope !== 'own' && principal.scope !== 'assigned',
    invoices: hasPermission(principal, 'invoices', 'v'),
    loyalty: hasPermission(principal, 'crm', 'v'),
  }
}

export function registerCustomerRegisterRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/customer-register', async (request): Promise<CustomerRegisterPage> => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'v')
    const parsed = customerRegisterQuery.safeParse(request.query ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid list query.', issue?.path.join('.'))
    }
    if (parsed.data.view === 'due') requirePermission(principal, 'vehicles', 'v')
    if (parsed.data.view === 'balance') requirePermission(principal, 'invoices', 'v')

    const def = collectionByKey('customers')!
    return withTenant(deps.db, principal, async (tx) => {
      const found = await customerRegister.listPage(tx, parsed.data, sightOf(principal))
      notePlatformRead(request, def.entity, found.rows.map((item) => item.row))
      return {
        page: found.page,
        rows: found.rows.map((item) => ({
          ...(presentRow(def, principal, item.row) as Omit<CustomerRegisterRow, 'facts'>),
          facts: item.facts,
        })),
      }
    })
  })

  app.get('/customer-register/figures', async (request): Promise<CustomerRegisterFigures> => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'v')
    return withTenant(deps.db, principal, (tx) => customerRegister.figures(tx, principal, sightOf(principal)))
  })
}
