/** The Register Payment wizard and payment cancel (finance F1-07).
 *
 *   POST /accounting/payments              accounting:c, Idempotency-Key required
 *   POST /accounting/payments/:id/cancel   accounting:e, Idempotency-Key required
 *
 *  The list and the detail (`GET /accounting/payments[/:id]`) are the generic
 *  collection (`registry/domains/payments.ts`), read-only.
 *
 *  Register: pick a customer's invoices or a vendor's bills — the partner and
 *  the amount default from their open residuals — or name a partner alone for
 *  an on-account payment. The payment posts in Odoo's shape
 *  (`accounting/account-payments.ts`) and its receivable / payable line is
 *  matched against the documents oldest due first: less than their residuals
 *  pays part of them, more leaves the excess open on the partner (on
 *  account). What matching settles on a document is mirrored into the
 *  document's own paid figure and status (`mirrorSettlementOfEntry`), so the
 *  counter routes, the aging reports and the credit-note application see the
 *  same picture as the ledger.
 *
 *  Cancel: undoes the matches, reverses the payment's entry with a mirror
 *  entry (never an UPDATE of the posted one) and marks it `canceled`.
 *
 *  The rules live in `modules/finance/accounting-payments.service.ts` and the
 *  queries in its repository; this file keeps the HTTP, the grant, the
 *  idempotency and the payment's presentation.
 */
import type { FastifyInstance } from 'fastify'
import { registerPaymentBody } from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { badRequest, notFound } from '../http/errors'
import { collectionByKey } from '../registry'
import { assertNotImpersonating } from '../security/impersonation'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'
import { idempotencyKeyOf, once } from './invoices'
import * as payments from '../modules/finance/accounting-payments.service'
import type { PresentPayment } from '../modules/finance/accounting-payments.service'

/** The payment as the `accountPayments` collection presents it to this
 *  principal; 404 when there is no row. */
function paymentPresenter(principal: Principal): PresentPayment {
  return async (tx, row) => {
    const def = collectionByKey('accountPayments')
    if (!row || !def) throw notFound('Payment')
    const [augmented] = def.augment ? await def.augment(tx, [row as Record<string, unknown>]) : [row]
    return presentRow(def, principal, augmented as Record<string, unknown>)
  }
}

export function registerAccountingPaymentRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.post('/accounting/payments', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'c')
    assertNotImpersonating(principal, 'payments')
    const parsed = registerPaymentBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid payment.', issue?.path.join('.'))
    }
    const key = idempotencyKeyOf(request, 'Registering a payment')
    const result = await withTenant(deps.db, principal, async (tx) =>
      once(tx, request, { principal, endpoint: 'POST /accounting/payments', status: 201, key }, () =>
        payments.registerPayment(tx, principal, parsed.data, paymentPresenter(principal), metaOf(request)),
      ),
    )
    reply.code(result.status)
    return result.body
  })

  app.post('/accounting/payments/:id/cancel', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'e')
    assertNotImpersonating(principal, 'payments')
    const key = idempotencyKeyOf(request, 'Cancelling a payment')
    const { id } = request.params as { id: string }
    const result = await withTenant(deps.db, principal, async (tx) =>
      once(tx, request, { principal, endpoint: 'POST /accounting/payments/:id/cancel', status: 200, key }, () =>
        payments.cancelPayment(tx, principal, id, paymentPresenter(principal), metaOf(request)),
      ),
    )
    return result.body
  })
}
