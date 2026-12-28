/** A customer paying their own invoice by card.
 *
 *    GET  /customer-app/card-payments               is it offered, and my recent ones
 *    POST /customer-app/invoices/:id/card-payment   open (or resume) a checkout
 *    POST /customer-app/card-payments/:id/confirm   ask the gateway what happened
 *    POST /customer-app/card-payments/:id/cancel    give up on an open one
 *
 *  **Who may call.** `portalcustomer:v` and the `self` scope, as the rest of
 *  `/customer-app`; the customer holds no `payments` grant. Ownership is the
 *  authority: the invoice or payment is first read under the customer's own
 *  principal (RLS plus the `customer_id` predicate — somebody else's is 404),
 *  and only then is the money written, under the tenant's system principal
 *  carrying this customer as the actor. RLS gives a customer no write here.
 *
 *  **The browser is never believed.** It sends no amount and no outcome: the
 *  amount is the server's outstanding balance, and the outcome is whatever the
 *  gateway says when re-read. With no gateway, "not available yet" and no row.
 *
 *  The flow itself is `modules/payments/payments.service.ts`, the same one the
 *  staff checkout and the webhook use.
 */
import type { FastifyInstance } from 'fastify'
import {
  customerWorkParams,
  ONLINE_PAYMENT_NOT_CONFIGURED_MESSAGE,
  type CustomerCardCheckoutResponse,
  type CustomerCardPayment,
  type CustomerCardPaymentResponse,
  type CustomerCardPaymentsResponse,
} from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, conflict, externalDependencyUnavailable, forbidden, notFound } from '../http/errors'
import { NOT_LINKED_TO_CUSTOMER } from '../http/refusals'
import { metaOf, principalOf } from '../http/context'
import { PaymentsUnavailable, type WorkshopGateways } from '../integrations/payments'
import * as customerWork from '../modules/customer-work/customer-work.service'
import * as payments from '../modules/payments/payments.service'
import { assertNotImpersonating } from '../security/impersonation'
import { requirePermission } from '../security/permissions'
import { ledgerFor } from './payments'

export interface CustomerPaymentDeps {
  db: Database
  gateways: WorkshopGateways
  currency: string
}

function requireCustomer(principal: Principal): string {
  requirePermission(principal, 'portalcustomer', 'v')
  if (principal.scope !== 'self') throw forbidden({
    en: 'Only the customer who owns an invoice pays it here.',
    ar: 'لا يدفع الفاتورة من هنا إلا العميل صاحبها.',
  })
  if (!principal.customerId) throw forbidden(NOT_LINKED_TO_CUSTOMER)
  return principal.customerId
}

function idOf(params: unknown): string {
  const parsed = customerWorkParams.safeParse(params)
  if (!parsed.success) throw badRequest('Invalid id.', 'id')
  return parsed.data.id
}

/** Whether this workshop offers card payment now, or that it offers nothing. */
async function offered(gateways: WorkshopGateways, orgId: string): Promise<{ available: boolean; mock: boolean }> {
  try {
    return { available: true, mock: (await gateways.forCheckout(orgId)).publicConfig().mock }
  } catch (error) {
    if (error instanceof PaymentsUnavailable) return { available: false, mock: false }
    throw error
  }
}

/** The customer's view of one card payment. The internal failure reason and
 *  the provider's ids stay with staff. */
function present(row: payments.GatewayPaymentRow, invoiceCode: string): CustomerCardPayment {
  return {
    id: row.id,
    invoiceId: row.invoiceId,
    invoiceCode,
    status: row.status as CustomerCardPayment['status'],
    amountHalalas: row.capturedHalalas ?? row.amountHalalas,
    currency: row.currency,
    redirectUrl: row.status === 'initiated' ? row.redirectUrl : null,
    receiptCode: row.receiptCode,
    capturedAt: row.capturedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    mock: row.mock,
  }
}

export function registerCustomerPaymentRoutes(app: FastifyInstance, deps: CustomerPaymentDeps): void {
  const { db, gateways } = deps
  const depsFor = (gateway: payments.CheckoutDeps['gateway']) => ({ db, gateway, ledger: ledgerFor(null) })
  /** For a checkout already open: the stored account, offered or not. */
  const existingFor = async (orgId: string) => depsFor(await gateways.forWorkshop(orgId))

  const own = (principal: Principal, customerId: string, id: string) =>
    withTenant(db, principal, (tx) => payments.customerCardPayment(tx, principal.orgId, customerId, id))

  app.get('/customer-app/card-payments', async (request): Promise<CustomerCardPaymentsResponse> => {
    const principal = principalOf(request)
    const customerId = requireCustomer(principal)
    const rows = await withTenant(db, principal, (tx) =>
      payments.customerCardPayments(tx, principal.orgId, customerId),
    )
    return { online: await offered(gateways, principal.orgId), rows: rows.map((r) => present(r.payment, r.invoiceCode)) }
  })

  app.post('/customer-app/invoices/:id/card-payment', async (request, reply): Promise<CustomerCardCheckoutResponse> => {
    const principal = principalOf(request)
    const customerId = requireCustomer(principal)
    assertNotImpersonating(principal, 'payments')
    const id = idOf(request.params)

    const invoice = await withTenant(db, principal, (tx) => customerWork.payableInvoice(tx, customerId, id))
    if (!invoice) throw notFound('Invoice')
    if (customerWork.balanceOf(invoice) === 0) throw conflict('This invoice has no balance to pay.')
    if (!(await offered(gateways, principal.orgId)).available) {
      const { en, ar } = ONLINE_PAYMENT_NOT_CONFIGURED_MESSAGE
      throw externalDependencyUnavailable(en, { en, ar })
    }
    const gateway = await gateways.forCheckout(principal.orgId)

    const actor = payments.checkoutActor(
      principal.orgId,
      { createdBy: principal.userId, branchId: invoice.branchId },
      principal.name,
    )
    /* No amount: the whole outstanding balance, decided under the lock. */
    const started = await payments.startCheckout(
      depsFor(gateway),
      actor,
      { invoiceRef: invoice.id, mode: 'hosted', currency: deps.currency },
      metaOf(request),
    )
    reply.code(started.kind === 'opened' ? 201 : 200)
    return { payment: present(started.row, invoice.code), redirectUrl: started.redirectUrl }
  })

  app.post('/customer-app/card-payments/:id/confirm', async (request): Promise<CustomerCardPaymentResponse> => {
    const principal = principalOf(request)
    const customerId = requireCustomer(principal)
    assertNotImpersonating(principal, 'payments')
    const { payment, invoiceCode } = await own(principal, customerId, idOf(request.params))
    const actor = payments.checkoutActor(principal.orgId, payment, principal.name)
    const seen = await payments.refreshCheckout(await existingFor(principal.orgId), actor, payment, metaOf(request))
    return { payment: present(seen.row, invoiceCode) }
  })

  app.post('/customer-app/card-payments/:id/cancel', async (request): Promise<CustomerCardPaymentResponse> => {
    const principal = principalOf(request)
    const customerId = requireCustomer(principal)
    assertNotImpersonating(principal, 'payments')
    const { payment, invoiceCode } = await own(principal, customerId, idOf(request.params))
    const actor = payments.checkoutActor(principal.orgId, payment, principal.name)
    if (payment.mode === 'token') {
      throw conflict('This payment was started by the workshop. Ask them to cancel it.')
    }
    const meta = metaOf(request)
    /* Ask first: a page that was in fact paid is recorded, not cancelled. */
    let { row } = await payments.refreshCheckout(await existingFor(principal.orgId), actor, payment, meta)
    if (row.status === 'initiated') {
      row = await withTenant(db, actor, (tx) =>
        payments.closeCheckout(tx, actor, row.id, 'cancelled', 'cancelled by the customer', meta),
      )
    }
    return { payment: present(row, invoiceCode) }
  })
}
