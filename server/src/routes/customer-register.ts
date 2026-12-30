/** The staff customer list (BOARD-011).
 *
 *    GET /customer-register          one page of customers, with what is said about each
 *    GET /customer-register/figures  the figures over every customer in scope
 *    GET /customer-register/:id      what one customer's profile adds (BOARD-012)
 *
 *  All need `customers:v`. What a row says beyond the customer follows the
 *  grant that owns it: vehicles and reminders `vehicles:v`, visits
 *  `jobcards:v`, the balance `invoices:v`, the loyalty tier `crm:v`. Without
 *  the grant the value is null, and the two views built on one (`due`,
 *  `balance`) are refused. The profile adds declined work under `estimates:v`,
 *  its value under the estimate-price rule, and ratings under `crm:v`. It also
 *  says how the customer asked to be contacted and what they decided about
 *  marketing: any member of staff who may open the profile reads both, and
 *  nothing here changes either. It is for staff, so a portal login is refused.
 *
 *  A technician reads only the customers of the jobs assigned to them, as on
 *  `GET /customers`: anyone else's profile is not found.
 *
 *  The customer row itself goes through `presentRow`, the collection's own
 *  presenter and redaction, so contact details are hidden here from exactly
 *  the roles they are hidden from on `GET /customers`.
 */
import type { FastifyInstance } from 'fastify'
import {
  customerRegisterQuery,
  fieldHidden,
  type CustomerProfile,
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
import type { IntegrationConfig } from '../integrations/config'
import type { MessagingTransport } from '../integrations/messaging'
import * as reminders from '../modules/service-reminders/service-reminders.service'
import type { Notifier } from '../notifications/events'
import { hasPermission, requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'
import { messagingState, requireStaff } from './crm-loyalty-common'

export interface CustomerRegisterDeps extends RouteDeps {
  messaging: MessagingTransport
  config: IntegrationConfig
  notifier?: Notifier
}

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

export function registerCustomerRegisterRoutes(app: FastifyInstance, deps: CustomerRegisterDeps): void {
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
      const found = await customerRegister.listPage(tx, principal, parsed.data, sightOf(principal))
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

  app.get('/customer-register/:id', async (request): Promise<CustomerProfile> => {
    const principal = principalOf(request)
    requirePermission(principal, 'customers', 'v')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    const sight = {
      ...sightOf(principal),
      declined: hasPermission(principal, 'estimates', 'v'),
      prices: !fieldHidden('Estimate prices', principal.role),
      /* RLS narrows a technician to their own row in `portal_contact_prefs`, so
       * for them the answer is unknown rather than "none chosen". */
      contactChoices: principal.scope !== 'own' && principal.scope !== 'assigned',
    }

    /* As every reader of reminders does: a passed date is observed when
     * somebody looks, and only a reminder marked due can be sent. */
    if (sight.vehicles) {
      const crossed = await withTenant(deps.db, principal, (tx) => reminders.sweepDue(tx, principal))
      await reminders.fileDueNotifications(deps.notifier, crossed)
    }
    const found = await withTenant(deps.db, principal, (tx) => customerRegister.profile(tx, principal, id, sight))
    notePlatformRead(request, 'customer', [found.customer])
    const { configured, mock } = messagingState(deps.config, deps.messaging)
    return { ...found.profile, messaging: { configured, mock } }
  })
}
