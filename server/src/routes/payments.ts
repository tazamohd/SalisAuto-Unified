/** Card payments through a gateway, and credit notes that refund them (H.5 V).
 *
 *  This file is the HTTP layer: it parses, checks permission and shapes the
 *  reply. The rules are in `modules/payments/payments.service.ts` and every
 *  query in `modules/payments/payments.repository.ts`.
 *
 *  The flow, and where each guarantee lives:
 *
 *   1. `POST /invoices/:id/checkout` opens a `gateway_payments` row *first*,
 *      then asks the gateway for a hosted page or charges a browser-tokenised
 *      card. Nothing is recorded as paid here.
 *   2. The customer pays. The gateway calls `POST /webhooks/payments/moyasar`
 *      (signature-verified, deduplicated by event id) and/or the browser comes
 *      back and the app calls `POST /gateway-payments/:id/confirm`.
 *   3. Both converge on `applyGatewayView`: re-read from the gateway with the
 *      secret key, then an idempotent transition on the **locked** row —
 *      `initiated → paid` happens once, however many webhooks and callbacks
 *      race for it. The capture records the payment through
 *      `settleInvoice` in `modules/invoices/invoices.service.ts`, the same function a counter payment uses,
 *      so it posts `Dr cash / Cr receivables` via `accounting/posting.ts`.
 *
 *  Refunds ride on the credit notes in `routes/invoices.ts`: an issued note's
 *  refundable part can be paid back at the counter (`POST /credit-notes/:id/
 *  refund`) or to the card it came from (`POST /credit-notes/:id/card-refund`,
 *  here). The card path is a three-step ledger in `gateway_refunds`:
 *  `processing` is written *before* the gateway is called, so a crash
 *  mid-refund leaves a row that says a refund may be in flight — never one
 *  that says it did or did not happen — and the credit-note refund is recorded
 *  by the same function the counter path uses once the gateway confirms it.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { ulid } from 'ulid'
import { z } from 'zod'
import { systemPrincipal, withTenant, type Principal, type Tx } from '../db/tenant'
import { ApiError, badRequest, conflict, unauthenticated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { findReplay, hashBody, recordResult } from '../http/idempotency'
import type { PaymentGateway } from '../integrations/payments'
import { requirePermission } from '../security/permissions'
import { assertNotImpersonating } from '../security/impersonation'
import {
  annotateUnrecordedCardRefund,
  applyGatewayView,
  assertGatewayUsable,
  balanceOf,
  claimWebhookEvent,
  gatewayPaymentsForInvoice,
  getGatewayPayment,
  getGatewayPaymentForWebhook,
  linkCreditNoteRefund,
  markCardRefundFailed,
  markCardRefundRefunded,
  markCheckoutFailed,
  openCheckout,
  recordCheckoutOpened,
  refundsForGatewayPayment,
  reserveCardRefund,
  type GatewayPaymentRow,
  type GatewayRefundRow,
  type InvoiceRow,
  type PaymentsLedger,
} from '../modules/payments/payments.service'
import { idempotencyKeyOf, lockCreditNoteAndInvoice, once, recordCreditNoteRefund, settleInvoice } from './invoices'
import type { RouteDeps } from './collections'

export type { CaptureOutcome } from '../modules/payments/payments.service'

export interface PaymentRouteDeps extends RouteDeps {
  gateway: PaymentGateway
  currency: string
}

/** The invoice ledger the payments service records money through — the same
 *  functions the counter routes use. A gateway capture has no request of its
 *  own (it may arrive by webhook); a card refund records against the one that
 *  asked for it. */
function ledgerFor(request: FastifyRequest | null): PaymentsLedger {
  return {
    settleInvoice: (tx, principal, invoiceId, input) =>
      settleInvoice(tx, null, principal, invoiceId, { ...input, via: 'payment' }),
    recordCreditNoteRefund: (tx, principal, creditNoteRef, input) => {
      if (!request) throw new Error('a credit-note refund is always recorded for a request')
      return recordCreditNoteRefund(tx, request, principal, creditNoteRef, input)
    },
    lockCreditNoteAndInvoice,
  }
}

const checkoutBody = z.object({
  mode: z.enum(['hosted', 'token']),
  /** The gateway token Moyasar.js returned in the browser. Required for
   *  `token`; never a card number. */
  token: z.string().trim().min(8).max(200).optional(),
  /** Defaults to the whole outstanding balance. */
  amountHalalas: z.number().int().positive().optional(),
})

const cardRefundBody = z.object({
  /** The captured card payment to refund; it must be against the note's invoice. */
  gatewayPaymentId: z.string().trim().min(1).max(40),
  /** Omitted means the note's whole remaining refundable amount. */
  amountHalalas: z.number().int().positive().optional(),
  note: z.string().max(500).optional(),
})

function parse<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request body.', issue?.path.join('.'))
  }
  return parsed.data
}

/** Money-bearing fields as plain integers — gateway rows are not a registry
 *  collection, so they are presented here. */
function presentGatewayPayment(row: GatewayPaymentRow) {
  return {
    _id: row.id,
    invoiceId: row.invoiceId,
    provider: row.provider,
    mode: row.mode,
    status: row.status,
    amountHalalas: row.amountHalalas,
    refundedHalalas: row.refundedHalalas,
    currency: row.currency,
    redirectUrl: row.status === 'initiated' ? row.redirectUrl : null,
    paymentId: row.paymentId,
    capturedAt: row.capturedAt?.toISOString() ?? null,
    failureReason: row.failureReason,
    mock: row.mock,
    createdAt: row.createdAt.toISOString(),
  }
}

function presentGatewayRefund(row: GatewayRefundRow) {
  return {
    _id: row.id,
    gatewayPaymentId: row.gatewayPaymentId,
    creditNoteId: row.creditNoteId,
    creditNoteRefundId: row.creditNoteRefundId,
    amountHalalas: row.amountHalalas,
    status: row.status,
    providerRefundRef: row.providerRefundRef,
    failureReason: row.failureReason,
    mock: row.mock,
    createdAt: row.createdAt.toISOString(),
  }
}

function presentInvoiceMoney(row: InvoiceRow | undefined) {
  if (!row) return null
  return {
    _id: row.id,
    code: row.code,
    status: row.status,
    totalHalalas: row.totalHalalas,
    paidHalalas: row.paidHalalas,
    creditedHalalas: row.creditedHalalas,
    creditAppliedHalalas: row.creditAppliedHalalas,
    balanceHalalas: balanceOf(row),
  }
}

export function registerPaymentRoutes(app: FastifyInstance, deps: PaymentRouteDeps): void {
  const { gateway } = deps

  /** What the browser needs to render a card form: provider, publishable key,
   *  currency. 503 when there is no gateway, so the payment screen can say so
   *  instead of drawing a form that cannot submit. */
  app.get('/payments/gateway', async (request) => {
    requirePermission(principalOf(request), 'payments', 'v')
    return gateway.publicConfig()
  })

  app.post('/invoices/:id/checkout', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'payments', 'c')
    /* OC-07: no taking money while acting as somebody else. The customer's
     * card is charged for real, and the record would name the subject as the
     * person who did it. */
    assertNotImpersonating(principal, 'payments')
    const body = parse(checkoutBody, request.body)
    if (body.mode === 'token' && !body.token) throw badRequest('A tokenised card is required.', 'token')
    assertGatewayUsable(gateway)
    const { id } = request.params as { id: string }

    /* D-4: a checkout opens a charge, so a retry must not open a second one.
     * The key is REQUIRED here (same rule as payments and receipts): a network
     * retry of this POST without one would reach the gateway twice. The replay
     * is checked before the row is opened and recorded only after the gateway
     * succeeded — a failed checkout stores nothing, so the retry that follows
     * a gateway error runs for real. `once()` is not used because the gateway
     * call deliberately happens outside any transaction (a slow provider must
     * not hold the invoice row locked), so the check and the record live in
     * the two transactions on either side of it. */
    const key = idempotencyKeyOf(request, 'A card checkout') as string
    const endpoint = 'POST /invoices/:id/checkout'
    const requestHash = hashBody({ params: request.params ?? null, body: request.body ?? null })
    const replayed = await withTenant(deps.db, principal, (tx) =>
      findReplay(tx, { orgId: principal.orgId, key, endpoint, requestHash }),
    )
    if (replayed) {
      reply.code(replayed.status)
      return replayed.body
    }

    /* 1 — the row first, so whatever the gateway does next has something to
     * be reconciled against. */
    const opened = await withTenant(deps.db, principal, (tx) =>
      openCheckout(tx, principal, {
        invoiceRef: id,
        mode: body.mode,
        amountHalalas: body.amountHalalas,
        provider: gateway.name,
        currency: deps.currency,
      }),
    )

    /* 2 — the gateway, outside any transaction: a slow provider must not hold
     * the invoice row locked. */
    let checkout: Awaited<ReturnType<PaymentGateway['createCheckout']>>
    try {
      checkout = await gateway.createCheckout({
        gatewayPaymentId: opened.row.id,
        orgId: principal.orgId,
        mode: body.mode,
        amountHalalas: opened.row.amountHalalas,
        currency: opened.row.currency,
        description: `${opened.invoice.code} — ${opened.invoice.customerName}`,
        token: body.token,
      })
    } catch (error) {
      await withTenant(deps.db, principal, (tx) =>
        markCheckoutFailed(tx, opened.row.id, error instanceof Error ? error.message : 'gateway error'),
      )
      throw error
    }

    /* 3 — record what the gateway handed back. */
    const row = await withTenant(deps.db, principal, (tx) =>
      recordCheckoutOpened(tx, principal, opened, checkout, { provider: gateway.name, mode: body.mode }, metaOf(request)),
    )

    const response = {
      gatewayPayment: presentGatewayPayment(row),
      redirectUrl: checkout.redirectUrl,
      mock: checkout.mock,
    }
    /* The replay record, now that the charge exists. Its own transaction, so
     * a lost connection here never unwinds the recorded gateway state. */
    await withTenant(deps.db, principal, (tx) =>
      recordResult(tx, {
        orgId: principal.orgId,
        key,
        endpoint,
        requestHash,
        status: 201,
        body: response,
      }),
    )

    reply.code(201)
    return response
  })

  /** The browser is back from the gateway. Re-read, then capture if paid. */
  app.post('/gateway-payments/:id/confirm', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'payments', 'c')
    assertNotImpersonating(principal, 'payments')
    const { id } = request.params as { id: string }
    const current = await withTenant(deps.db, principal, (tx) => getGatewayPayment(tx, id))
    if (current.status !== 'initiated') {
      return { outcome: 'already', gatewayPayment: presentGatewayPayment(current), invoice: null }
    }
    if (!current.providerRef) throw conflict('This checkout never reached the gateway.')
    if (current.provider !== gateway.name) {
      throw conflict(`This checkout was opened with ${current.provider}, which is not the active gateway.`)
    }

    const view = await gateway.fetchCheckout(current.mode as 'hosted' | 'token', current.providerRef)
    const result = await withTenant(deps.db, principal, (tx) =>
      applyGatewayView(tx, principal, ledgerFor(null), id, view, metaOf(request)),
    )
    return {
      outcome: result.outcome,
      gatewayPayment: presentGatewayPayment(result.row),
      invoice: presentInvoiceMoney(result.invoice),
    }
  })

  app.get('/invoices/:id/gateway-payments', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'payments', 'v')
    const { id } = request.params as { id: string }
    const rows = await withTenant(deps.db, principal, (tx) => gatewayPaymentsForInvoice(tx, id))
    return { rows: rows.map(presentGatewayPayment) }
  })

  /* ------------------------------------------------------------ card refunds */

  /** `POST /credit-notes/:id/card-refund` — pay an issued credit note's
   *  refundable amount back to the card it was paid with.
   *
   *  Same authority as the counter refund (`payments:c` + `invoices:e` and the
   *  approval ceiling) and the same `Idempotency-Key` requirement. Three
   *  steps, because money leaves at the gateway before the books can hear
   *  about it:
   *
   *   A. `reserveCardRefund`: under the credit-note and invoice locks, the
   *      counter refund's own checks run as a dry run, the card payment's
   *      unrefunded amount is checked, and a `processing` row is written.
   *   B. The gateway refunds the card, outside any transaction.
   *   C. `recordCreditNoteRefund` writes the credit-note refund and posts
   *      Dr Customer Refunds Payable / Cr cash, exactly as the counter path.
   *
   *  A retry with the same key after C returns the stored response; after B
   *  (refunded at the gateway, not yet recorded) it goes straight to C; after
   *  a gateway refusal it tries the gateway again. A `processing` row is never
   *  retried blind: the gateway may already have paid it — and after a gateway
   *  success whose recording failed, it certainly has, so that row stays
   *  `processing` (never `failed`) and carries the gateway's reference. */
  app.post('/credit-notes/:id/card-refund', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'payments', 'c')
    requirePermission(principal, 'invoices', 'e')
    /* OC-07: a refund moves money outward, which is the direction that cannot
     * be walked back by asking the customer nicely. */
    assertNotImpersonating(principal, 'payments')
    const body = parse(cardRefundBody, request.body)
    const key = idempotencyKeyOf(request, 'A card refund') as string
    assertGatewayUsable(gateway)
    const { id } = request.params as { id: string }
    const endpoint = 'POST /credit-notes/:id/card-refund'
    const meta = metaOf(request)
    const ledger = ledgerFor(request)

    /* A — reserve. */
    const reserved = await withTenant(deps.db, principal, (tx) =>
      reserveCardRefund(tx, principal, ledger, {
        creditNoteRef: id,
        key,
        gatewayPaymentId: body.gatewayPaymentId,
        amountHalalas: body.amountHalalas,
      }),
    )

    /* B — the gateway, unless an earlier attempt with this key got that far.
     *
     * Two failures, kept apart on purpose:
     *  - the gateway call itself rejects → nothing left the account, so the
     *    row becomes `failed` and the key may be retried;
     *  - the gateway refunded, but recording it failed → money *did* leave.
     *    The row stays `processing` — which step A never retries — with the
     *    gateway's refund reference saved if the database will take it, so a
     *    retry is refused with a pointer to reconcile instead of paying the
     *    customer a second time. Marking this `failed` was the bug: a retry
     *    would have refunded the card again. */
    let refund = reserved
    if (refund.status !== 'refunded') {
      const gp = await withTenant(deps.db, principal, (tx) => getGatewayPayment(tx, refund.gatewayPaymentId))
      let result: Awaited<ReturnType<PaymentGateway['refund']>>
      try {
        result = await gateway.refund(gp.providerPaymentId as string, refund.amountHalalas)
      } catch (error) {
        const message = error instanceof Error ? error.message : 'gateway error'
        await withTenant(deps.db, principal, (tx) => markCardRefundFailed(tx, principal, refund.id, message, meta))
        throw error
      }
      try {
        const pending = refund
        refund = await withTenant(deps.db, principal, (tx) =>
          markCardRefundRefunded(tx, principal, pending, gp.id, result),
        )
      } catch (error) {
        const reason = error instanceof Error ? error.message : 'database error'
        /* For reconciliation: the log always gets it; the row gets the
         * gateway's reference too unless the database is what failed. The
         * status is left at `processing` either way. */
        request.log.error(
          { err: error, gatewayRefundId: refund.id, providerRefundRef: result.refundRef, amountHalalas: refund.amountHalalas },
          'gateway refund succeeded but could not be recorded; left processing for reconciliation',
        )
        try {
          await withTenant(deps.db, principal, (tx) =>
            annotateUnrecordedCardRefund(tx, principal, refund.id, result, reason, meta),
          )
        } catch (secondary) {
          request.log.error({ err: secondary, gatewayRefundId: refund.id }, 'could not annotate the unrecorded gateway refund')
        }
        throw error
      }
    }

    /* C — the books, once per key. */
    const result = await withTenant(deps.db, principal, async (tx) =>
      once(tx, request, { principal, endpoint, status: 201, key }, async () => {
        const recorded = await recordCreditNoteRefund(tx, request, principal, refund.creditNoteId, {
          amountHalalas: refund.amountHalalas,
          method: refund.mock ? 'Card (mock gateway)' : `Card (${gateway.name})`,
          reference: refund.providerRefundRef?.slice(0, 64),
          note: body.note,
        })
        const row = await linkCreditNoteRefund(tx, principal, refund, recorded.refund._id)
        return { ...recorded, gatewayRefund: presentGatewayRefund(row) }
      }),
    )
    reply.code(result.status)
    return result.body
  })

  app.get('/gateway-payments/:id/refunds', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'payments', 'v')
    const { id } = request.params as { id: string }
    const rows = await withTenant(deps.db, principal, (tx) => refundsForGatewayPayment(tx, id))
    return { rows: rows.map(presentGatewayRefund) }
  })
}

/* ----------------------------------------------------------------- webhooks */

declare module 'fastify' {
  interface FastifyRequest {
    /** The exact bytes of a webhook body, for signature verification. Set only
     *  inside the webhook plugin's own content-type parser. */
    rawBody?: string
  }
}

/** Keeps the raw body for signature checks. Registered inside an
 *  encapsulated plugin, so it replaces the JSON parser for webhooks only. */
export function captureRawBody(app: FastifyInstance): void {
  const parser = (request: FastifyRequest, body: string, done: (err: Error | null, value?: unknown) => void) => {
    request.rawBody = body
    if (!body) return done(null, {})
    const type = String(request.headers['content-type'] ?? '')
    if (type.includes('application/x-www-form-urlencoded')) {
      return done(null, Object.fromEntries(new URLSearchParams(body)))
    }
    try {
      done(null, JSON.parse(body))
    } catch {
      const error = new Error('The webhook body is not valid JSON.') as Error & { statusCode: number }
      error.statusCode = 400
      done(error)
    }
  }
  app.removeAllContentTypeParsers()
  app.addContentTypeParser('application/json', { parseAs: 'string', bodyLimit: 256 * 1024 }, parser)
  app.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string', bodyLimit: 256 * 1024 }, parser)
}

/** `POST /webhooks/payments/moyasar`. Public (`app.ts` `PUBLIC_PATHS`): the
 *  signature is the authentication. The order is the security argument —
 *  verify the signature over the raw bytes, *then* parse, *then* resolve the
 *  tenant from our own metadata, *then* re-read the payment from the gateway
 *  with the secret key. Only that re-read decides whether money moved. */
export function registerPaymentWebhooks(app: FastifyInstance, deps: PaymentRouteDeps): void {
  app.post('/webhooks/payments/moyasar', async (request, reply) => {
    const { gateway } = deps
    if (gateway.name !== 'moyasar') {
      /* Unconfigured answers with its own 503 naming the missing keys; the
       * mock accepts no webhooks, so it gets a 503 of its own. */
      assertGatewayUsable(gateway)
      throw new ApiError('external_dependency_unavailable', 'Moyasar is not the active payment gateway.')
    }
    if (!gateway.verifyWebhook(request.rawBody ?? '', request.headers)) {
      request.log.warn({ path: request.url }, 'payment webhook signature rejected')
      throw unauthenticated('The webhook signature is not valid.')
    }
    const event = gateway.parseWebhook(request.body)
    const { orgId, gatewayPaymentId } = event.metadata

    const record = (tx: Tx, outcome: 'processed' | 'ignored' | 'failed'): Promise<boolean> =>
      claimWebhookEvent(tx, { id: ulid(), provider: 'moyasar', eventId: event.eventId, eventType: event.type }, outcome)

    const relevant = event.type === 'payment_paid' || event.type === 'payment_failed' || event.type === 'payment_captured'
    if (!relevant || !orgId || !gatewayPaymentId) {
      /* Not ours to act on (a refund notice, a payment opened elsewhere on the
       * same Moyasar account). Recorded so a redelivery is recognised. */
      const fresh = await deps.db.transaction((tx) => record(tx as unknown as Tx, 'ignored'))
      return reply.code(200).send({ received: true, duplicate: !fresh, outcome: 'ignored' })
    }

    const probe = systemPrincipal(orgId, 'webhook')
    const current = await withTenant(deps.db, probe, (tx) => getGatewayPaymentForWebhook(tx, gatewayPaymentId))
    const matches =
      current?.providerRef &&
      current.provider === 'moyasar' &&
      (current.providerRef === event.providerRef || current.providerRef === event.providerInvoiceRef)
    if (!current || !matches) {
      request.log.warn({ eventId: event.eventId }, 'payment webhook names a checkout this API did not open')
      const fresh = await deps.db.transaction((tx) => record(tx as unknown as Tx, 'ignored'))
      return reply.code(200).send({ received: true, duplicate: !fresh, outcome: 'ignored' })
    }

    const view = await gateway.fetchCheckout(current.mode as 'hosted' | 'token', current.providerRef as string)
    /* The capture runs as the person who opened the checkout, in their branch:
     * the payment, receipt and journal entry carry a real actor rather than a
     * synthetic one, and the audit row says it arrived by webhook. */
    const actor: Principal = {
      ...probe,
      userId: current.createdBy ?? 'webhook',
      branchId: current.branchId,
      name: 'payment webhook',
    }
    const result = await withTenant(deps.db, probe, async (tx) => {
      if (!(await record(tx, 'processed'))) return null
      return applyGatewayView(tx, actor, ledgerFor(null), current.id, view, { source: 'job', requestId: request.id, ip: request.ip })
    })
    if (!result) return reply.code(200).send({ received: true, duplicate: true })
    return reply.code(200).send({ received: true, duplicate: false, outcome: result.outcome })
  })
}
