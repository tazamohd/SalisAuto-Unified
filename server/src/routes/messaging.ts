/** Messaging endpoints that are not campaign CRUD (H.5 W, X):
 *
 *  - `POST /webhooks/messaging/unifonic` — delivery reports. Public; the
 *    HMAC-SHA256 signature over the raw body (`x-unifonic-signature`, keyed by
 *    `MESSAGING_WEBHOOK_SECRET`) is the authentication, checked before the body
 *    is looked at. A report only ever moves a `message_deliveries` row the API
 *    itself created, matched by the provider's message id.
 *  - `GET /crm/campaigns/:id/deliveries` — what the provider reported for a
 *    campaign's messages: counts by state, never the numbers.
 *  - `POST /receipts/:id/email` — a payment receipt emailed to the customer,
 *    Arabic or English.
 *
 *  The rules live in `modules/messaging/messaging.service.ts` and the queries
 *  in its repository; this file checks signatures and grants, talks to the
 *  ledger and the email sender, and answers.
 */
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { withTenant } from '../db/tenant'
import { ApiError, badRequest, unauthenticated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import type { IntegrationConfig } from '../integrations/config'
import type { EmailSender } from '../integrations/email'
import { verifyHmacSignature } from '../integrations/http'
import { parseDeliveryReport, type MessageLedger } from '../integrations/messaging'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import * as messaging from '../modules/messaging/messaging.service'

export interface MessagingRouteDeps extends RouteDeps {
  config: IntegrationConfig
  ledger: MessageLedger
  email: EmailSender
}

const receiptEmailBody = z.object({
  /** Defaults to the invoice customer's email on record. */
  to: z.string().trim().email('Please enter a valid email address.').max(254).optional(),
  locale: z.enum(['ar', 'en']).optional(),
})

/** Registered inside the raw-body scope (`routes/payments.ts` `captureRawBody`). */
export function registerMessagingWebhooks(app: FastifyInstance, deps: MessagingRouteDeps): void {
  app.post('/webhooks/messaging/unifonic', async (request, reply) => {
    if (!deps.config.messagingConfigured) {
      throw new ApiError(
        'external_dependency_unavailable',
        'The messaging provider is not configured in this deployment, so there are no deliveries to report on.',
      )
    }
    const header = request.headers['x-unifonic-signature']
    if (!verifyHmacSignature(deps.config.MESSAGING_WEBHOOK_SECRET, request.rawBody ?? '', Array.isArray(header) ? header[0] : header)) {
      request.log.warn({ path: request.url }, 'messaging webhook signature rejected')
      throw unauthenticated('The webhook signature is not valid.')
    }
    const report = parseDeliveryReport((request.body ?? {}) as Record<string, unknown>)
    if (!report) return reply.code(200).send({ received: true, outcome: 'ignored' })

    /* Transitions are idempotent (a late `sent` never overwrites
     * `delivered`), so the report is applied first and the event recorded
     * after: a failure in between is healed by the provider's redelivery
     * instead of being swallowed as a duplicate. */
    const applied = await deps.ledger.applyReport('unifonic', report.providerMessageId, report.status, report.error)
    const { duplicate } = await messaging.recordDeliveryReport(deps.db, report, applied)
    return reply
      .code(200)
      .send({ received: true, duplicate, outcome: applied ? report.status : 'unmatched' })
  })
}

export function registerMessagingRoutes(app: FastifyInstance, deps: MessagingRouteDeps): void {
  app.get('/crm/campaigns/:id/deliveries', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    const { id } = request.params as { id: string }
    const campaign = await withTenant(deps.db, principal, (tx) => messaging.loadCampaignRef(tx, id))
    return messaging.countCampaignDeliveries(deps.db, campaign.id)
  })

  app.post('/receipts/:id/email', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'payments', 'c')
    const parsed = receiptEmailBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }
    const locale = parsed.data.locale ?? deps.config.MESSAGING_DEFAULT_LOCALE

    const facts = await withTenant(deps.db, principal, (tx) => messaging.receiptEmailFacts(tx, principal, id))

    const to = parsed.data.to ?? facts.customerEmail
    if (!to) throw badRequest('The customer has no email on record. Give an address to send to.', 'to')

    const sent = await deps.email.send({
      to,
      locale,
      template: {
        kind: 'receipt',
        orgName: (locale === 'ar' ? facts.org?.nameAr : null) ?? facts.org?.name ?? '',
        receiptCode: facts.receipt.code,
        invoiceCode: facts.receipt.invoiceCode ?? '',
        customerName: facts.receipt.customerName,
        amountHalalas: facts.receipt.amountHalalas,
        method: facts.receipt.method,
        date: String(facts.receipt.receiptDate),
      },
    })

    await withTenant(deps.db, principal, (tx) =>
      messaging.auditReceiptEmailed(tx, principal, facts.receipt.id, { locale, mock: sent.mock, to }, metaOf(request)),
    )
    reply.code(202)
    return { sent: true, mock: sent.mock, locale }
  })
}
