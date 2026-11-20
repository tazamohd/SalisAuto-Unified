/** Card payments through a gateway, and credit notes that refund them (H.5 V).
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
 *      `settleInvoice` in `routes/invoices.ts`, the same function a counter payment uses,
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
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { ulid } from 'ulid'
import { z } from 'zod'
import { writeAudit } from '../audit/audit'
import { gatewayPayments, gatewayRefunds, invoices, webhookEvents } from '../db/schema'
import { systemPrincipal, withTenant, type Principal, type Tx } from '../db/tenant'
import { ApiError, badRequest, conflict, notFound, ruleViolated, unauthenticated } from '../http/errors'
import { metaOf, principalOf, type RequestMeta } from '../http/context'
import { findReplay, hashBody, recordResult } from '../http/idempotency'
import type { PaymentGateway, GatewayPaymentView } from '../integrations/payments'
import { requirePermission } from '../security/permissions'
import { assertNotImpersonating } from '../security/impersonation'
import { idempotencyKeyOf, lockCreditNoteAndInvoice, once, recordCreditNoteRefund, settleInvoice } from './invoices'
import type { RouteDeps } from './collections'

export interface PaymentRouteDeps extends RouteDeps {
  gateway: PaymentGateway
  currency: string
}

type GatewayPaymentRow = typeof gatewayPayments.$inferSelect
type GatewayRefundRow = typeof gatewayRefunds.$inferSelect
type InvoiceRow = typeof invoices.$inferSelect

/** What is still owed: net of paid money and of issued credit that reduced the
 *  receivable (`drizzle/0032`), exactly as `settleInvoice` computes it. */
function balanceOf(invoice: InvoiceRow): number {
  return invoice.totalHalalas - invoice.paidHalalas - invoice.creditAppliedHalalas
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

/** A gateway refund in `processing` this long is assumed to have died with its
 *  request. It is *not* retried automatically — the gateway may have paid it —
 *  but the refusal says so and names what to check. */
const STALE_PROCESSING_MS = 5 * 60_000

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

async function loadInvoice(tx: Tx, ref: string, forUpdate = false): Promise<InvoiceRow> {
  const base = tx
    .select()
    .from(invoices)
    .where(and(isNull(invoices.deletedAt), sql`(${invoices.id} = ${ref} or ${invoices.code} = ${ref})`))
    .limit(1)
  const [row] = forUpdate ? await base.for('update') : await base
  if (!row) throw notFound('Invoice')
  return row
}

async function loadGatewayPayment(tx: Tx, id: string, forUpdate = false): Promise<GatewayPaymentRow> {
  const base = tx
    .select()
    .from(gatewayPayments)
    .where(and(eq(gatewayPayments.id, id), isNull(gatewayPayments.deletedAt)))
    .limit(1)
  const [row] = forUpdate ? await base.for('update') : await base
  if (!row) throw notFound('Gateway payment')
  return row
}

/** Refuses up front, before any row is written, when there is no gateway. */
function assertGatewayUsable(gateway: PaymentGateway): void {
  gateway.publicConfig()
}

export type CaptureOutcome = 'captured' | 'already' | 'pending' | 'failed' | 'unapplied'

/** The one place a gateway's verdict changes our books.
 *
 *  Idempotent by construction: the row is locked and only an `initiated` row
 *  moves. A second webhook, a webhook racing the browser's confirm, a confirm
 *  retried after a timeout — all of them find the row already moved and
 *  return `already` without touching the ledger.
 *
 *  `unapplied` is the honest state for money the gateway took that the
 *  invoice could not accept (it was settled at the counter while the card
 *  checkout was open, or the amount does not match): nothing is posted, the
 *  reason is recorded, and the row is left for a person to refund. */
export async function applyGatewayView(
  tx: Tx,
  principal: Principal,
  gatewayPaymentId: string,
  view: GatewayPaymentView,
  meta: Partial<RequestMeta> & { source?: 'api' | 'job' } = {},
): Promise<{ outcome: CaptureOutcome; row: GatewayPaymentRow; invoice?: InvoiceRow }> {
  const row = await loadGatewayPayment(tx, gatewayPaymentId, true)
  if (row.status !== 'initiated') return { outcome: 'already', row }
  if (view.status === 'pending') return { outcome: 'pending', row }

  const move = async (patch: Partial<typeof gatewayPayments.$inferInsert>) => {
    const [updated] = await tx
      .update(gatewayPayments)
      .set({ ...patch, updatedBy: principal.userId })
      .where(eq(gatewayPayments.id, row.id))
      .returning()
    return updated ?? row
  }
  const audit = (after: Record<string, unknown>) =>
    writeAudit(tx, {
      actor: principal,
      action: 'transition',
      entity: 'gateway_payment',
      entityId: row.id,
      before: { status: row.status },
      after,
      source: meta.source ?? 'api',
      requestId: meta.requestId,
      ip: meta.ip,
      userAgent: meta.userAgent,
    })

  if (view.status === 'failed') {
    const updated = await move({ status: 'failed', failureReason: view.failureReason ?? 'declined' })
    await audit({ status: 'failed', reason: updated.failureReason })
    return { outcome: 'failed', row: updated }
  }

  if (view.amountHalalas !== row.amountHalalas || view.currency.toUpperCase() !== row.currency.toUpperCase()) {
    const reason =
      `Gateway reports ${view.amountHalalas} ${view.currency} against a checkout for ` +
      `${row.amountHalalas} ${row.currency}; not applied to the invoice.`
    const updated = await move({ status: 'unapplied', providerPaymentId: view.providerPaymentId, failureReason: reason })
    await audit({ status: 'unapplied', reason })
    return { outcome: 'unapplied', row: updated }
  }

  const invoice = await loadInvoice(tx, row.invoiceId, true)
  let recorded: Awaited<ReturnType<typeof settleInvoice>>
  try {
    /* The same function a counter payment and a receipt use: the balance
     * check under the invoice lock, the payments row, the receipt, and
     * `Dr cash / Cr receivables` through `accounting/posting.ts`. */
    recorded = await settleInvoice(tx, null, principal, invoice.id, {
      amountHalalas: row.amountHalalas,
      method: row.mock ? 'Card (mock gateway)' : `Card (${row.provider})`,
      reference: view.providerPaymentId ?? undefined,
      note: `Gateway payment ${row.id}`,
      via: 'payment',
    })
  } catch (error) {
    /* `settleInvoice` checks before it writes, so a refusal here leaves the
     * transaction clean and only the gateway row moves. */
    if (!(error instanceof ApiError) || error.code !== 'rule_violated') throw error
    const updated = await move({
      status: 'unapplied',
      providerPaymentId: view.providerPaymentId,
      failureReason: `Paid at the gateway but not applied: ${error.message} Refund it or apply it by hand.`,
    })
    await audit({ status: 'unapplied', reason: updated.failureReason })
    return { outcome: 'unapplied', row: updated, invoice }
  }

  const updated = await move({
    status: 'paid',
    providerPaymentId: view.providerPaymentId,
    paymentId: recorded.payment.id,
    capturedAt: new Date(),
    failureReason: null,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'pay',
    entity: 'invoice',
    entityId: invoice.id,
    before: { paidHalalas: invoice.paidHalalas, status: invoice.status },
    after: {
      paidHalalas: recorded.invoice?.paidHalalas,
      status: recorded.invoice?.status,
      paymentId: recorded.payment.id,
      gatewayPaymentId: row.id,
      provider: row.provider,
      mock: row.mock,
    },
    source: meta.source ?? 'api',
    requestId: meta.requestId,
    ip: meta.ip,
    userAgent: meta.userAgent,
  })
  return { outcome: 'captured', row: updated, invoice: recorded.invoice }
}

/** Halalas of a gateway payment already refunded or being refunded. */
async function committedRefunds(tx: Tx, gatewayPaymentId: string): Promise<number> {
  const [row] = await tx
    .select({ value: sql<number>`coalesce(sum(${gatewayRefunds.amountHalalas}), 0)::bigint` })
    .from(gatewayRefunds)
    .where(
      and(
        eq(gatewayRefunds.gatewayPaymentId, gatewayPaymentId),
        inArray(gatewayRefunds.status, ['processing', 'refunded']),
        isNull(gatewayRefunds.deletedAt),
      ),
    )
  return Number(row?.value ?? 0)
}

/** Halalas of a credit note being refunded to a card right now — reserved
 *  against the note's refundable amount until the gateway answers. */
async function pendingOnNote(tx: Tx, creditNoteId: string): Promise<number> {
  const [row] = await tx
    .select({ value: sql<number>`coalesce(sum(${gatewayRefunds.amountHalalas}), 0)::bigint` })
    .from(gatewayRefunds)
    .where(
      and(
        eq(gatewayRefunds.creditNoteId, creditNoteId),
        eq(gatewayRefunds.status, 'processing'),
        isNull(gatewayRefunds.deletedAt),
      ),
    )
  return Number(row?.value ?? 0)
}

/** Thrown inside a savepoint to undo a dry run. */
class DryRun extends Error {}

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
    const opened = await withTenant(deps.db, principal, async (tx) => {
      const invoice = await loadInvoice(tx, id, true)
      if (invoice.status === 'draft' || invoice.status === 'cancelled') {
        throw ruleViolated('Only an issued invoice can be paid by card.')
      }
      const owed = balanceOf(invoice)
      const amount = body.amountHalalas ?? owed
      if (amount <= 0) throw ruleViolated('Nothing is owed on this invoice.')
      if (amount > owed) throw ruleViolated('A payment cannot exceed the outstanding balance.', 'amountHalalas')
      const [row] = await tx
        .insert(gatewayPayments)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: principal.branchId,
          invoiceId: invoice.id,
          provider: gateway.name,
          mode: body.mode,
          amountHalalas: amount,
          currency: deps.currency,
          status: 'initiated',
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Gateway payment')
      return { row, invoice }
    })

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
      await withTenant(deps.db, principal, async (tx) => {
        await tx
          .update(gatewayPayments)
          .set({ status: 'failed', failureReason: error instanceof Error ? error.message : 'gateway error' })
          .where(eq(gatewayPayments.id, opened.row.id))
      })
      throw error
    }

    /* 3 — record what the gateway handed back. */
    const row = await withTenant(deps.db, principal, async (tx) => {
      const [updated] = await tx
        .update(gatewayPayments)
        .set({
          providerRef: checkout.providerRef,
          redirectUrl: checkout.redirectUrl,
          mock: checkout.mock,
          updatedBy: principal.userId,
        })
        .where(eq(gatewayPayments.id, opened.row.id))
        .returning()
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'gateway_payment',
        entityId: opened.row.id,
        after: {
          invoiceId: opened.invoice.id,
          amountHalalas: opened.row.amountHalalas,
          provider: gateway.name,
          mode: body.mode,
          mock: checkout.mock,
        },
        ...metaOf(request),
      })
      return updated ?? opened.row
    })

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
    const current = await withTenant(deps.db, principal, (tx) => loadGatewayPayment(tx, id))
    if (current.status !== 'initiated') {
      return { outcome: 'already', gatewayPayment: presentGatewayPayment(current), invoice: null }
    }
    if (!current.providerRef) throw conflict('This checkout never reached the gateway.')
    if (current.provider !== gateway.name) {
      throw conflict(`This checkout was opened with ${current.provider}, which is not the active gateway.`)
    }

    const view = await gateway.fetchCheckout(current.mode as 'hosted' | 'token', current.providerRef)
    const result = await withTenant(deps.db, principal, (tx) =>
      applyGatewayView(tx, principal, id, view, metaOf(request)),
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
    return withTenant(deps.db, principal, async (tx) => {
      const invoice = await loadInvoice(tx, id)
      const rows = await tx
        .select()
        .from(gatewayPayments)
        .where(and(eq(gatewayPayments.invoiceId, invoice.id), isNull(gatewayPayments.deletedAt)))
        .orderBy(gatewayPayments.createdAt)
      return { rows: rows.map(presentGatewayPayment) }
    })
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
   *   A. Under the credit-note and invoice locks, the counter refund's own
   *      checks run as a dry run inside a savepoint (so a card refund can never
   *      pass a rule the counter path would refuse), the card payment's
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

    /* A — reserve. */
    const reserved = await withTenant(deps.db, principal, async (tx) => {
      const { cn } = await lockCreditNoteAndInvoice(tx, id)
      const [existing] = await tx
        .select()
        .from(gatewayRefunds)
        .where(and(eq(gatewayRefunds.idempotencyKey, key), isNull(gatewayRefunds.deletedAt)))
        .limit(1)
        .for('update')
      if (existing) {
        if (existing.creditNoteId !== cn.id || existing.gatewayPaymentId !== body.gatewayPaymentId) {
          throw conflict('This Idempotency-Key was used for a different refund.')
        }
        if (existing.status === 'refunded') return existing
        if (existing.status === 'processing') {
          if (existing.providerRefundRef) {
            /* The gateway refunded it (we hold its reference) and recording
             * failed — see step B. Never sent to the gateway again. */
            throw conflict(
              `The gateway already refunded this (reference ${existing.providerRefundRef}) but it was not recorded. Reconcile it before refunding again.`,
            )
          }
          const stale = Date.now() - existing.updatedAt.getTime() >= STALE_PROCESSING_MS
          throw conflict(
            stale
              ? 'A refund with this key reached the gateway and never reported back. Check the gateway dashboard before refunding again.'
              : 'A refund with this key is already in progress.',
          )
        }
        /* `failed`: the gateway refused it, so nothing left the account. */
      }

      const gp = await loadGatewayPayment(tx, body.gatewayPaymentId, true)
      if (gp.invoiceId !== cn.invoiceId) {
        throw badRequest('That card payment is not against this credit note’s invoice.', 'gatewayPaymentId')
      }
      if ((gp.status !== 'paid' && gp.status !== 'partially_refunded') || !gp.providerPaymentId) {
        throw ruleViolated('Only a captured card payment can be refunded.', 'gatewayPaymentId')
      }
      const pending = await pendingOnNote(tx, cn.id)
      const amount = body.amountHalalas ?? cn.refundableHalalas - cn.refundedHalalas - pending
      if (amount <= 0) throw ruleViolated(`${cn.code} has nothing left to refund.`, 'amountHalalas')
      const available = gp.amountHalalas - (await committedRefunds(tx, gp.id))
      if (amount > available) {
        throw ruleViolated('The refund exceeds what is left of that card payment.', 'amountHalalas')
      }

      /* The counter refund's own rules — remaining refundable (net of card
       * refunds still in flight), collected, and the approval ceiling — run
       * for real and are rolled back, so what the gateway is asked to pay is
       * exactly what step C will be allowed to record. */
      try {
        await tx.transaction(async (sp) => {
          await recordCreditNoteRefund(sp, request, principal, cn.id, {
            amountHalalas: amount + pending,
            method: 'Card',
          })
          throw new DryRun()
        })
      } catch (error) {
        if (!(error instanceof DryRun)) throw error
      }

      const values = {
        amountHalalas: amount,
        status: 'processing',
        failureReason: null,
        mock: gp.mock,
        updatedBy: principal.userId,
      }
      const [row] = existing
        ? await tx.update(gatewayRefunds).set(values).where(eq(gatewayRefunds.id, existing.id)).returning()
        : await tx
            .insert(gatewayRefunds)
            .values({
              ...values,
              id: ulid(),
              orgId: principal.orgId,
              branchId: cn.branchId,
              gatewayPaymentId: gp.id,
              creditNoteId: cn.id,
              idempotencyKey: key,
              createdBy: principal.userId,
            })
            .returning()
      if (!row) throw notFound('Gateway refund')
      return row
    })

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
      const gp = await withTenant(deps.db, principal, (tx) => loadGatewayPayment(tx, refund.gatewayPaymentId))
      let result: Awaited<ReturnType<PaymentGateway['refund']>>
      try {
        result = await gateway.refund(gp.providerPaymentId as string, refund.amountHalalas)
      } catch (error) {
        const message = error instanceof Error ? error.message : 'gateway error'
        await withTenant(deps.db, principal, async (tx) => {
          await tx
            .update(gatewayRefunds)
            .set({ status: 'failed', failureReason: message.slice(0, 1000), updatedBy: principal.userId })
            .where(eq(gatewayRefunds.id, refund.id))
          await writeAudit(tx, {
            actor: principal,
            action: 'transition',
            entity: 'gateway_refund',
            entityId: refund.id,
            after: { status: 'failed', error: message },
            ...meta,
          })
        })
        throw error
      }
      try {
        refund = await withTenant(deps.db, principal, async (tx) => {
          const [row] = await tx
            .update(gatewayRefunds)
            .set({ status: 'refunded', providerRefundRef: result.refundRef, mock: result.mock, updatedBy: principal.userId })
            .where(eq(gatewayRefunds.id, refund.id))
            .returning()
          const locked = await loadGatewayPayment(tx, gp.id, true)
          const refunded = locked.refundedHalalas + refund.amountHalalas
          await tx
            .update(gatewayPayments)
            .set({
              refundedHalalas: refunded,
              status: refunded >= locked.amountHalalas ? 'refunded' : 'partially_refunded',
              updatedBy: principal.userId,
            })
            .where(eq(gatewayPayments.id, locked.id))
          return row ?? refund
        })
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
          await withTenant(deps.db, principal, async (tx) => {
            await tx
              .update(gatewayRefunds)
              .set({
                providerRefundRef: result.refundRef,
                mock: result.mock,
                failureReason: `Refunded at the gateway; recording failed: ${reason}`.slice(0, 1000),
                updatedBy: principal.userId,
              })
              .where(and(eq(gatewayRefunds.id, refund.id), eq(gatewayRefunds.status, 'processing')))
            await writeAudit(tx, {
              actor: principal,
              action: 'transition',
              entity: 'gateway_refund',
              entityId: refund.id,
              after: { status: 'processing', reconcile: true, providerRefundRef: result.refundRef, error: reason },
              ...meta,
            })
          })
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
        const [row] = await tx
          .update(gatewayRefunds)
          .set({ creditNoteRefundId: recorded.refund._id, updatedBy: principal.userId })
          .where(eq(gatewayRefunds.id, refund.id))
          .returning()
        return { ...recorded, gatewayRefund: presentGatewayRefund(row ?? refund) }
      }),
    )
    reply.code(result.status)
    return result.body
  })

  app.get('/gateway-payments/:id/refunds', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'payments', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const gp = await loadGatewayPayment(tx, id)
      const rows = await tx
        .select()
        .from(gatewayRefunds)
        .where(and(eq(gatewayRefunds.gatewayPaymentId, gp.id), isNull(gatewayRefunds.deletedAt)))
        .orderBy(gatewayRefunds.createdAt)
      return { rows: rows.map(presentGatewayRefund) }
    })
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

    const record = async (tx: Tx, outcome: 'processed' | 'ignored' | 'failed'): Promise<boolean> => {
      const inserted = await tx
        .insert(webhookEvents)
        .values({ id: ulid(), provider: 'moyasar', eventId: event.eventId, eventType: event.type, outcome })
        .onConflictDoNothing()
        .returning({ id: webhookEvents.id })
      return inserted.length > 0
    }

    const relevant = event.type === 'payment_paid' || event.type === 'payment_failed' || event.type === 'payment_captured'
    if (!relevant || !orgId || !gatewayPaymentId) {
      /* Not ours to act on (a refund notice, a payment opened elsewhere on the
       * same Moyasar account). Recorded so a redelivery is recognised. */
      const fresh = await deps.db.transaction((tx) => record(tx as unknown as Tx, 'ignored'))
      return reply.code(200).send({ received: true, duplicate: !fresh, outcome: 'ignored' })
    }

    const probe = systemPrincipal(orgId, 'webhook')
    const current = await withTenant(deps.db, probe, async (tx) => {
      const [row] = await tx.select().from(gatewayPayments).where(eq(gatewayPayments.id, gatewayPaymentId)).limit(1)
      return row
    })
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
      return applyGatewayView(tx, actor, current.id, view, { source: 'job', requestId: request.id, ip: request.ip })
    })
    if (!result) return reply.code(200).send({ received: true, duplicate: true })
    return reply.code(200).send({ received: true, duplicate: false, outcome: result.outcome })
  })
}
