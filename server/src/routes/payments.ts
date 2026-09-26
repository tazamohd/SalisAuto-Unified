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
 *      `accounting/receivables.ts`, the same function a counter payment uses,
 *      so it posts `Dr cash / Cr receivables` via `accounting/posting.ts`.
 *
 *  A credit note (`POST /invoices/:id/credit-notes`) reverses revenue and VAT
 *  and, when it names a gateway payment, refunds the card through the gateway.
 *  The refund is a three-step ledger: `processing` is written *before* the
 *  gateway is called, so a crash mid-refund leaves a row that says a refund may
 *  be in flight — never one that says it did or did not happen.
 */
import { and, eq, isNull, sql, inArray } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { ulid } from 'ulid'
import { z } from 'zod'
import {
  balanceOf,
  postCreditNote,
  postRefund,
  recordInvoicePayment,
  settledStatus,
  taxShareOf,
  type InvoiceRow,
} from '../accounting/receivables'
import { writeAudit } from '../audit/audit'
import { creditNotes, gatewayPayments, invoices, webhookEvents } from '../db/schema'
import { systemPrincipal, withTenant, type Principal, type Tx } from '../db/tenant'
import { ApiError, badRequest, conflict, notFound, ruleViolated, unauthenticated } from '../http/errors'
import { metaOf, principalOf, type RequestMeta } from '../http/context'
import type { PaymentGateway, GatewayPaymentView } from '../integrations/payments'
import { requirePermission } from '../security/permissions'
import { once } from './invoices'
import type { RouteDeps } from './collections'

export interface PaymentRouteDeps extends RouteDeps {
  gateway: PaymentGateway
  currency: string
}

type GatewayPaymentRow = typeof gatewayPayments.$inferSelect
type CreditNoteRow = typeof creditNotes.$inferSelect

const checkoutBody = z.object({
  mode: z.enum(['hosted', 'token']),
  /** The gateway token Moyasar.js returned in the browser. Required for
   *  `token`; never a card number. */
  token: z.string().trim().min(8).max(200).optional(),
  /** Defaults to the whole outstanding balance. */
  amountHalalas: z.number().int().positive().optional(),
})

const creditNoteBody = z.object({
  amountHalalas: z.number().int().positive(),
  reason: z.string().trim().min(3, 'Say why the invoice is being credited.').max(1000),
  /** Refund this much of a card payment through the gateway. */
  refundGatewayPaymentId: z.string().trim().min(1).max(40).optional(),
})

/** A refund stuck in `processing` this long is assumed to have died with its
 *  request and may be retried. Short enough to recover, long enough that a
 *  slow gateway call still in flight is not doubled. */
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

function presentCreditNote(row: CreditNoteRow) {
  return {
    _id: row.id,
    code: row.code,
    invoiceId: row.invoiceId,
    amountHalalas: row.amountHalalas,
    taxHalalas: row.taxHalalas,
    reason: row.reason,
    gatewayPaymentId: row.gatewayPaymentId,
    refundStatus: row.refundStatus,
    refundedAt: row.refundedAt?.toISOString() ?? null,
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
  let recorded: Awaited<ReturnType<typeof recordInvoicePayment>>
  try {
    recorded = await recordInvoicePayment(tx, principal, invoice, {
      amountHalalas: row.amountHalalas,
      method: row.mock ? 'Card (mock gateway)' : `Card (${row.provider})`,
      reference: view.providerPaymentId,
      note: `Gateway payment ${row.id}`,
    })
  } catch (error) {
    /* `recordInvoicePayment` checks before it writes, so a refusal here leaves
     * the transaction clean and only the gateway row moves. */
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

async function nextCreditNoteCode(tx: Tx): Promise<string> {
  const [row] = await tx.select({ value: sql<number>`count(*)::int` }).from(creditNotes)
  const year = new Date().getUTCFullYear()
  return `CN-${year}-${String((row?.value ?? 0) + 1).padStart(4, '0')}`
}

/** Halalas of a gateway payment already refunded or being refunded. */
async function committedRefunds(tx: Tx, gatewayPaymentId: string): Promise<number> {
  const [row] = await tx
    .select({ value: sql<number>`coalesce(sum(${creditNotes.amountHalalas}), 0)::bigint` })
    .from(creditNotes)
    .where(
      and(
        eq(creditNotes.gatewayPaymentId, gatewayPaymentId),
        inArray(creditNotes.refundStatus, ['processing', 'refunded']),
        isNull(creditNotes.deletedAt),
      ),
    )
  return Number(row?.value ?? 0)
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
    const body = parse(checkoutBody, request.body)
    if (body.mode === 'token' && !body.token) throw badRequest('A tokenised card is required.', 'token')
    assertGatewayUsable(gateway)
    const { id } = request.params as { id: string }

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

    reply.code(201)
    return { gatewayPayment: presentGatewayPayment(row), redirectUrl: checkout.redirectUrl, mock: checkout.mock }
  })

  /** The browser is back from the gateway. Re-read, then capture if paid. */
  app.post('/gateway-payments/:id/confirm', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'payments', 'c')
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

  /* ------------------------------------------------------------ credit notes */

  /** Runs the refund leg of a credit note already marked `processing`:
   *  gateway first, then the books. */
  async function completeRefund(
    principal: Principal,
    creditNoteId: string,
    meta: RequestMeta,
  ): Promise<{ creditNote: CreditNoteRow; invoice?: InvoiceRow; refundError?: string }> {
    const { note, gp } = await withTenant(deps.db, principal, async (tx) => {
      const [note] = await tx.select().from(creditNotes).where(eq(creditNotes.id, creditNoteId)).limit(1)
      if (!note?.gatewayPaymentId) throw notFound('Credit note')
      return { note, gp: await loadGatewayPayment(tx, note.gatewayPaymentId) }
    })
    if (!gp.providerPaymentId) throw conflict('That gateway payment has no settled payment to refund.')

    let refundRef: string
    try {
      refundRef = (await gateway.refund(gp.providerPaymentId, note.amountHalalas)).refundRef
    } catch (error) {
      const message = error instanceof Error ? error.message : 'gateway error'
      const failed = await withTenant(deps.db, principal, async (tx) => {
        const [updated] = await tx
          .update(creditNotes)
          .set({ refundStatus: 'failed', updatedBy: principal.userId })
          .where(eq(creditNotes.id, note.id))
          .returning()
        await writeAudit(tx, {
          actor: principal,
          action: 'transition',
          entity: 'credit_note',
          entityId: note.id,
          after: { refundStatus: 'failed', error: message },
          ...meta,
        })
        return updated ?? note
      })
      return { creditNote: failed, refundError: message }
    }

    return withTenant(deps.db, principal, async (tx) => {
      const invoice = await loadInvoice(tx, note.invoiceId, true)
      const lockedGp = await loadGatewayPayment(tx, gp.id, true)
      const refunded = lockedGp.refundedHalalas + note.amountHalalas
      await tx
        .update(gatewayPayments)
        .set({
          refundedHalalas: refunded,
          status: refunded >= lockedGp.amountHalalas ? 'refunded' : 'partially_refunded',
          updatedBy: principal.userId,
        })
        .where(eq(gatewayPayments.id, lockedGp.id))
      const paid = invoice.paidHalalas - note.amountHalalas
      const [updatedInvoice] = await tx
        .update(invoices)
        .set({
          paidHalalas: paid,
          status: settledStatus({ ...invoice, paidHalalas: paid }),
          updatedBy: principal.userId,
        })
        .where(eq(invoices.id, invoice.id))
        .returning()
      const [updatedNote] = await tx
        .update(creditNotes)
        .set({ refundStatus: 'refunded', refundRef, refundedAt: new Date(), updatedBy: principal.userId })
        .where(eq(creditNotes.id, note.id))
        .returning()
      await postRefund(tx, principal, {
        creditNoteId: note.id,
        code: note.code,
        invoiceCode: invoice.code,
        amountHalalas: note.amountHalalas,
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'credit_note',
        entityId: note.id,
        before: { refundStatus: note.refundStatus, paidHalalas: invoice.paidHalalas },
        after: { refundStatus: 'refunded', paidHalalas: paid, provider: lockedGp.provider, mock: lockedGp.mock },
        ...meta,
      })
      return { creditNote: updatedNote ?? note, invoice: updatedInvoice }
    })
  }

  app.post('/invoices/:id/credit-notes', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    const body = parse(creditNoteBody, request.body)
    if (body.refundGatewayPaymentId) {
      requirePermission(principal, 'payments', 'c')
      assertGatewayUsable(gateway)
    }
    const { id } = request.params as { id: string }
    /* Set only when this request wrote the note — a replayed Idempotency-Key
     * returns the stored body without running the closure, and must never
     * reach the gateway a second time. */
    let createdHere = false

    const created = await withTenant(deps.db, principal, async (tx) =>
      once(tx, request, { principal, endpoint: 'POST /invoices/:id/credit-notes', status: 201 }, async () => {
        createdHere = true
        const invoice = await loadInvoice(tx, id, true)
        if (invoice.status === 'draft' || invoice.status === 'cancelled') {
          throw ruleViolated('Only an issued invoice can be credited. Edit or cancel a draft instead.')
        }
        if (body.amountHalalas > invoice.totalHalalas - invoice.creditedHalalas) {
          throw ruleViolated('A credit note cannot exceed what is left of the invoice.', 'amountHalalas')
        }

        let gp: GatewayPaymentRow | null = null
        if (body.refundGatewayPaymentId) {
          gp = await loadGatewayPayment(tx, body.refundGatewayPaymentId, true)
          if (gp.invoiceId !== invoice.id) throw badRequest('That payment is not against this invoice.', 'refundGatewayPaymentId')
          if (gp.status !== 'paid' && gp.status !== 'partially_refunded') {
            throw ruleViolated('Only a captured card payment can be refunded.', 'refundGatewayPaymentId')
          }
          const available = gp.amountHalalas - (await committedRefunds(tx, gp.id))
          if (body.amountHalalas > available) {
            throw ruleViolated('The refund exceeds what is left of that card payment.', 'amountHalalas')
          }
        } else if (body.amountHalalas > balanceOf(invoice)) {
          /* Without a refund a credit can only cancel what is still owed —
           * crediting paid money without paying it back would leave the
           * customer in credit with nowhere in the books to show it. */
          throw ruleViolated(
            'Without a refund, a credit note can only reduce the outstanding balance.',
            'amountHalalas',
          )
        }

        const creditNoteId = ulid()
        const code = await nextCreditNoteCode(tx)
        const taxHalalas = taxShareOf(invoice, body.amountHalalas)
        const [note] = await tx
          .insert(creditNotes)
          .values({
            id: creditNoteId,
            orgId: principal.orgId,
            branchId: principal.branchId,
            code,
            invoiceId: invoice.id,
            amountHalalas: body.amountHalalas,
            taxHalalas,
            reason: body.reason,
            gatewayPaymentId: gp?.id ?? null,
            refundStatus: gp ? 'processing' : 'none',
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })
          .returning()
        if (!note) throw notFound('Credit note')

        const credited = invoice.creditedHalalas + body.amountHalalas
        const [updatedInvoice] = await tx
          .update(invoices)
          .set({
            creditedHalalas: credited,
            status: settledStatus({ ...invoice, creditedHalalas: credited }),
            updatedBy: principal.userId,
          })
          .where(eq(invoices.id, invoice.id))
          .returning()

        await postCreditNote(tx, principal, {
          creditNoteId,
          code,
          invoiceCode: invoice.code,
          grossHalalas: body.amountHalalas,
          taxHalalas,
        })
        await writeAudit(tx, {
          actor: principal,
          action: 'issue',
          entity: 'credit_note',
          entityId: creditNoteId,
          after: { invoiceId: invoice.id, amountHalalas: body.amountHalalas, taxHalalas, refund: Boolean(gp) },
          reason: body.reason,
          ...metaOf(request),
        })
        return { creditNote: presentCreditNote(note), invoice: presentInvoiceMoney(updatedInvoice) }
      }),
    )

    const stored = created.body as { creditNote: { _id: string; refundStatus: string } }
    /* The refund leg runs once, on the request that created the note. A
     * replayed Idempotency-Key returns the stored response and never calls the
     * gateway again; `POST /credit-notes/:id/refund` is the explicit retry. */
    if (createdHere && body.refundGatewayPaymentId && stored.creditNote.refundStatus === 'processing') {
      const fresh = await withTenant(deps.db, principal, async (tx) => {
        const [row] = await tx.select().from(creditNotes).where(eq(creditNotes.id, stored.creditNote._id)).limit(1)
        return row
      })
      if (fresh?.refundStatus === 'processing' && Date.now() - fresh.updatedAt.getTime() < STALE_PROCESSING_MS) {
        const done = await completeRefund(principal, fresh.id, metaOf(request))
        reply.code(201)
        return {
          creditNote: presentCreditNote(done.creditNote),
          invoice: presentInvoiceMoney(done.invoice) ?? (created.body as { invoice: unknown }).invoice,
          ...(done.refundError ? { refundError: done.refundError } : {}),
        }
      }
    }
    reply.code(created.status)
    return created.body
  })

  /** Retries the refund of a credit note whose gateway call failed, or whose
   *  request died mid-refund. A `processing` note is only retried once it is
   *  stale, so a refund still in flight is not issued twice. */
  app.post('/credit-notes/:id/refund', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'e')
    requirePermission(principal, 'payments', 'c')
    assertGatewayUsable(gateway)
    const { id } = request.params as { id: string }

    await withTenant(deps.db, principal, async (tx) => {
      const [note] = await tx
        .select()
        .from(creditNotes)
        .where(and(eq(creditNotes.id, id), isNull(creditNotes.deletedAt)))
        .limit(1)
        .for('update')
      if (!note) throw notFound('Credit note')
      if (!note.gatewayPaymentId) throw ruleViolated('This credit note does not refund a card payment.')
      const stale = Date.now() - note.updatedAt.getTime() >= STALE_PROCESSING_MS
      if (note.refundStatus !== 'failed' && !(note.refundStatus === 'processing' && stale)) {
        throw conflict(
          note.refundStatus === 'refunded'
            ? 'This credit note has already been refunded.'
            : 'A refund for this credit note is already in progress.',
        )
      }
      /* Claim it: the `updated_at` bump (the version trigger) is what makes a
       * second concurrent retry see a fresh `processing` row and back off. */
      await tx
        .update(creditNotes)
        .set({ refundStatus: 'processing', updatedAt: new Date(), updatedBy: principal.userId })
        .where(eq(creditNotes.id, note.id))
    })

    const done = await completeRefund(principal, id, metaOf(request))
    return {
      creditNote: presentCreditNote(done.creditNote),
      invoice: presentInvoiceMoney(done.invoice),
      ...(done.refundError ? { refundError: done.refundError } : {}),
    }
  })

  app.get('/invoices/:id/credit-notes', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const invoice = await loadInvoice(tx, id)
      const rows = await tx
        .select()
        .from(creditNotes)
        .where(and(eq(creditNotes.invoiceId, invoice.id), isNull(creditNotes.deletedAt)))
        .orderBy(creditNotes.createdAt)
      return { rows: rows.map(presentCreditNote) }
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
