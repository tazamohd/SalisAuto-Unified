/** The customer app's own endpoints (BLK-013, NS7 portal): the wallet's saved
 *  payment methods, the customer inbox, the marketplace catalogue, and the
 *  customer's own insurance cover, claims and incidents.
 *
 *  Orders has no route here on purpose: a customer's job cards, estimates and
 *  invoices are already served by the `jobs` / `estimates` / `invoices`
 *  collections, narrowed to the customer by `drizzle/0014`'s `r_self`. A second
 *  read of the same rows would be a second place for the scoping to go wrong.
 *
 *  **Who may call what.**
 *
 *   - Wallet, inbox, insurance and loans are the customer's own and nobody
 *     else's. All four require `portalcustomer:v` *and* the `self` scope — a member of
 *     staff holding `portalcustomer:v` (owner, manager, advisor, front desk,
 *     call centre, super admin) is refused with 403, not served an empty list:
 *     their scope is not narrowed by a customer, so RLS alone would hand them
 *     *every* customer's inbox. The payment-token table additionally refuses
 *     every non-self scope at the database (`r_holder_only`), so a later route
 *     that forgot this check still could not read a token reference. Insurance
 *     narrows under `r_self` (`insurance_policies.customer_id`, and claims and
 *     incidents through 0062), so this route restates the customer filter in
 *     SQL the same way the marketplace restates its visibility predicates.
 *   - Filing a notification into a customer's inbox is a staff act, gated on
 *     `crm:c` — messaging a customer is customer-relationship work, and the
 *     roles holding it (owner, manager, advisor, call centre) are the ones who
 *     talk to customers.
 *   - The marketplace is readable on `portalcustomer:v`, so staff can see what
 *     their customers see. Switching an item's customer visibility is gated on
 *     the module that already owns the item: `inventory:e` for a part,
 *     `estimates:e` for a canned-job package (its own module since item 5).
 *
 *  **The balance is store credit** (`drizzle/0190`): refunds the customer kept
 *  at this workshop, read from their own wallet. A customer who has never had
 *  any gets `balanceTracked: false` rather than a zero. They see it here and
 *  staff apply it; nothing on this surface spends it or pays money in.
 *
 *  **What is deliberately absent.** Checkout and payment: the marketplace browses real catalogue
 *  rows, and booking a service goes through the existing, real appointment flow
 *  — there is no cart, order or charge, so none is faked here. Filing an
 *  insurance claim from the portal: the customer role holds no `insurance:c`
 *  (F-034), so the overview reports `canFileClaim: false` and the screen shows
 *  no control rather than one that would 403. Recording an incident is a
 *  different act from filing a claim: the customer reports what happened
 *  (`POST /customer-app/insurance/incidents`), the server stamps their own
 *  customer id, allocates the org's `INS-INC` number, and writes a
 *  `source: 'customer'` case event. Adjudication, repair authorisation and the
 *  claim itself stay on the staff workspace.
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { ZodType } from 'zod'
import {
  cardDataKeysIn,
  catalogueVisibilityUpdate,
  customerInsuranceIncidentCreate,
  customerNotificationCreate,
  paymentTokenAttach,
} from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import type { IntegrationConfig } from '../integrations/config'
import {
  PaymentTokeniserUnavailable,
  paymentTokeniserStatus,
  type PaymentTokeniser,
} from '../integrations/payments'
import { announceFiled } from '../notifications/customer-inbox'
import { requirePermission } from '../security/permissions'
import * as customerApp from '../modules/customer-app/customer-app.service'
import { readOwnCredit } from '../modules/customer-wallet/customer-wallet.service'
import { presentNotification, presentToken } from '../modules/customer-app/customer-app.service'

export interface CustomerAppDeps {
  db: Database
  tokeniser: PaymentTokeniser
  config: IntegrationConfig
}

/** The customer's own surface: the portal grant *and* the self scope. */
function requireCustomer(principal: Principal, what: string): void {
  requirePermission(principal, 'portalcustomer', 'v')
  if (principal.scope !== 'self') {
    throw forbidden(`${what} belong to the customer's own account and are not readable by staff.`)
  }
}

/** A self-scoped account with no customer link owns nothing, so it may not
 *  create anything that would need an owner. Reads still answer (empty), which
 *  is `r_self`'s fail-closed behaviour. */
function requireLinkedCustomer(principal: Principal): string {
  if (!principal.customerId) {
    throw forbidden('This account is not linked to a customer record.')
  }
  return principal.customerId
}

function parse<T>(schema: ZodType<T>, body: unknown, what: string): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? `Invalid ${what}.`, issue?.path.join('.'))
  }
  return parsed.data
}

function unavailable(reply: FastifyReply, request: FastifyRequest, error: PaymentTokeniserUnavailable) {
  request.log.warn({ path: request.url }, error.message)
  return reply.code(503).send({
    error: {
      code: 'external_dependency_unavailable',
      message: `${error.message} ${error.detail}`,
      requestId: request.id,
    },
  })
}

export function registerCustomerAppRoutes(app: FastifyInstance, deps: CustomerAppDeps): void {
  /* ───────────────────────────────────────────────────────────── wallet */

  app.get('/customer-app/wallet', async (request) => {
    const principal = principalOf(request)
    requireCustomer(principal, 'Saved payment methods')
    const { methods, credit } = await withTenant(deps.db, principal, async (tx) => ({
      methods: await customerApp.activePaymentMethods(tx),
      credit: principal.customerId ? await readOwnCredit(tx, principal.orgId, principal.customerId) : null,
    }))
    const status = paymentTokeniserStatus(deps.config, deps.tokeniser)
    return {
      methods,
      tokeniser: { ...status, transport: deps.tokeniser.name },
      /* A customer who never had store credit here has no balance to report —
       * named, not zeroed. */
      balanceTracked: credit !== null,
      credit,
    }
  })

  app.post('/customer-app/wallet/tokens', async (request, reply) => {
    const principal = principalOf(request)
    requireCustomer(principal, 'Saved payment methods')
    const customerId = requireLinkedCustomer(principal)

    /* Card fields are refused by name before anything else reads the body, so
     * the refusal says what was wrong and never echoes the value back. */
    const cardKeys = cardDataKeysIn(request.body)
    if (cardKeys.length > 0) {
      throw badRequest(
        `Card data is never accepted by this API (${cardKeys.join(', ')}). ` +
          "Enter the card in the payment provider's own field and send its session token.",
        cardKeys[0],
      )
    }
    const input = parse(paymentTokenAttach, request.body, 'payment method')

    /* The provider call happens outside any database transaction. */
    let result
    try {
      result = await deps.tokeniser.tokenise({ sessionToken: input.sessionToken, customerId })
    } catch (error) {
      if (error instanceof PaymentTokeniserUnavailable) return unavailable(reply, request, error)
      throw error
    }
    customerApp.checkTokeniserResult(result)

    const saved = await withTenant(deps.db, principal, (tx) =>
      customerApp.savePaymentMethod(tx, principal, customerId, result, input.label ?? null, metaOf(request)),
    )
    reply.code(saved.created ? 201 : 200)
    return presentToken(saved.row)
  })

  app.delete('/customer-app/wallet/tokens/:id', async (request) => {
    const principal = principalOf(request)
    requireCustomer(principal, 'Saved payment methods')
    const { id } = request.params as { id: string }

    const found = await withTenant(deps.db, principal, (tx) => customerApp.activePaymentMethod(tx, id))

    /* Ask the provider to forget the card. When no provider is configured the
     * removal still happens here — the app will never offer the method again —
     * and the response says plainly that the provider was not told. */
    let providerDetached = false
    try {
      providerDetached = (await deps.tokeniser.detach(found.tokenRef)).detached
    } catch (error) {
      if (!(error instanceof PaymentTokeniserUnavailable)) throw error
    }

    return withTenant(deps.db, principal, (tx) =>
      customerApp.removePaymentMethod(tx, principal, found, providerDetached, metaOf(request)),
    )
  })

  /* ────────────────────────────────────────────────────────────── inbox */

  app.get('/customer-app/notifications', async (request) => {
    const principal = principalOf(request)
    requireCustomer(principal, 'Notifications')
    return withTenant(deps.db, principal, (tx) => customerApp.inbox(tx))
  })

  app.post('/customer-app/notifications/:id/read', async (request) => {
    const principal = principalOf(request)
    requireCustomer(principal, 'Notifications')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => customerApp.markRead(tx, principal, id, metaOf(request)))
  })

  app.post('/customer-app/notifications/read-all', async (request) => {
    const principal = principalOf(request)
    requireCustomer(principal, 'Notifications')
    return withTenant(deps.db, principal, (tx) => customerApp.markAllRead(tx, principal, metaOf(request)))
  })

  app.post('/customer-app/notifications', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'c')
    const input = parse(customerNotificationCreate, request.body, 'notification')
    const row = await withTenant(deps.db, principal, (tx) =>
      customerApp.fileNotification(tx, principal, input, metaOf(request)),
    )
    /* After commit: the seam a push transport subscribes to (none does). */
    await announceFiled(row)
    reply.code(201)
    return presentNotification(row)
  })

  /* ──────────────────────────────────────────────────────── marketplace */

  app.get('/customer-app/marketplace', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'portalcustomer', 'v')
    return withTenant(deps.db, principal, (tx) => customerApp.marketplace(tx))
  })

  /* Switching an item's customer visibility is gated on the module that
   * already owns the item. */
  const visibility = (segment: customerApp.CatalogueTable, module: 'inventory' | 'estimates') => {
    app.patch(`/customer-app/catalogue/${segment}/:id`, async (request) => {
      const principal = principalOf(request)
      requirePermission(principal, module, 'e')
      const input = parse(catalogueVisibilityUpdate, request.body, 'visibility')
      const { id } = request.params as { id: string }
      return withTenant(deps.db, principal, (tx) =>
        customerApp.setCatalogueVisibility(tx, principal, segment, id, input.customerVisible, metaOf(request)),
      )
    })
  }
  visibility('parts', 'inventory')
  visibility('canned-jobs', 'estimates')

  /* ──────────────────────────────────────────────── insurance (NS7 portal) */

  app.get('/customer-app/insurance', async (request) => {
    const principal = principalOf(request)
    requireCustomer(principal, 'Insurance cover, claims and incidents')
    const customerId = requireLinkedCustomer(principal)
    return withTenant(deps.db, principal, (tx) => customerApp.customerInsurance(tx, customerId))
  })

  /* ────────────────────────────────────────────────────── loans (NS7 portal) */

  /* The borrower's own auto-loan contracts. The `loanContracts` collection is
   * gated on `insurance`, which the customer role does not hold (F-034), so
   * the customer app's Loans screen had no read it was allowed to make. */
  app.get('/customer-app/loans', async (request) => {
    const principal = principalOf(request)
    requireCustomer(principal, 'Loan contracts')
    const customerId = requireLinkedCustomer(principal)
    return withTenant(deps.db, principal, (tx) => customerApp.customerLoans(tx, customerId))
  })

  /* Record an incident against this customer's own account. The customerId is
   * stamped from the session, never taken from the body — the schema is
   * `.strict()` and has no such field. */
  app.post('/customer-app/insurance/incidents', async (request, reply) => {
    const principal = principalOf(request)
    requireCustomer(principal, 'Insurance incidents')
    const customerId = requireLinkedCustomer(principal)
    const input = parse(customerInsuranceIncidentCreate, request.body, 'incident')
    const created = await withTenant(deps.db, principal, (tx) =>
      customerApp.recordCustomerIncident(tx, principal, customerId, input, metaOf(request)),
    )
    reply.code(201)
    return created
  })
}
