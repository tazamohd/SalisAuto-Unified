/** Card payments through a gateway, and card refunds of credit notes: the
 *  rules and state transitions (H.5 V). HTTP lives in `routes/payments.ts`;
 *  every query lives in `payments.repository.ts`.
 *
 *  The flow, and where each guarantee lives:
 *
 *   1. Checkout opens a `gateway_payments` row *first* (`openCheckout`), then
 *      the route asks the gateway, outside any transaction, and records what
 *      came back (`recordCheckoutOpened` or `markCheckoutFailed`). Nothing is
 *      recorded as paid here.
 *   2. The gateway's webhook and the browser's confirm both converge on
 *      `applyGatewayView`: an idempotent transition on the **locked** row —
 *      `initiated → paid` happens once, however many callbacks race for it.
 *   3. A card refund of a credit note is three steps — `reserveCardRefund`,
 *      the gateway, then `markCardRefundRefunded` — so a crash mid-refund
 *      leaves a `processing` row that says a refund may be in flight, never one
 *      that says it did or did not happen.
 *
 *  Money is recorded by the invoice ledger (`settleInvoice`,
 *  `recordCreditNoteRefund` in `routes/invoices.ts`), the same functions the
 *  counter uses. They reach this service through the `PaymentsLedger` port the
 *  route passes in, so this layer never imports a route file. */
import { ulid } from 'ulid'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import { ApiError, badRequest, conflict, notFound, ruleViolated } from '../../http/errors'
import type { RequestMeta } from '../../http/context'
import type { GatewayPaymentView, PaymentGateway } from '../../integrations/payments'
import {
  findGatewayPayment,
  findGatewayPaymentForWebhook,
  findInvoice,
  findRefundByKeyForUpdate,
  insertGatewayPayment,
  insertGatewayRefund,
  listGatewayPaymentsForInvoice,
  listRefundsForGatewayPayment,
  sumCommittedRefunds,
  sumProcessingRefundsOnNote,
  updateGatewayPayment,
  updateGatewayRefund,
  type GatewayPaymentInsert,
  type GatewayPaymentRow,
  type GatewayRefundRow,
  type InvoiceRow,
} from './payments.repository'

export type { GatewayPaymentRow, GatewayRefundRow, InvoiceRow } from './payments.repository'
export { claimWebhookEvent } from './payments.repository'

type AuditMeta = Partial<RequestMeta> & { source?: 'api' | 'job' }

/** The invoice ledger, as this service needs it. The route builds it from
 *  `routes/invoices.ts`; a test can hand in a fake. */
export interface PaymentsLedger {
  settleInvoice(
    tx: Tx,
    principal: Principal,
    invoiceId: string,
    input: { amountHalalas: number; method: string; reference?: string; note?: string },
  ): Promise<{ payment: { id: string }; invoice: InvoiceRow | undefined }>
  recordCreditNoteRefund(
    tx: Tx,
    principal: Principal,
    creditNoteRef: string,
    input: { amountHalalas: number; method: string; reference?: string; note?: string },
  ): Promise<unknown>
  lockCreditNoteAndInvoice(
    tx: Tx,
    ref: string,
  ): Promise<{
    cn: {
      id: string
      code: string
      invoiceId: string | null
      branchId: string | null
      refundableHalalas: number
      refundedHalalas: number
    }
  }>
}

/** A gateway refund in `processing` this long is assumed to have died with its
 *  request. It is *not* retried automatically — the gateway may have paid it —
 *  but the refusal says so and names what to check. */
export const STALE_PROCESSING_MS = 5 * 60_000

/** What is still owed: net of paid money and of issued credit that reduced the
 *  receivable (`drizzle/0032`), exactly as `settleInvoice` computes it. */
export function balanceOf(invoice: InvoiceRow): number {
  return invoice.totalHalalas - invoice.paidHalalas - invoice.creditAppliedHalalas
}

/** Refuses up front, before any row is written, when there is no gateway. */
export function assertGatewayUsable(gateway: PaymentGateway): void {
  gateway.publicConfig()
}

/* --------------------------------------------------------------- reads */

export const getInvoice = (tx: Tx, ref: string) => findInvoice(tx, ref)
export const getGatewayPayment = (tx: Tx, id: string) => findGatewayPayment(tx, id)
export const getGatewayPaymentForWebhook = findGatewayPaymentForWebhook

export async function gatewayPaymentsForInvoice(tx: Tx, invoiceRef: string): Promise<GatewayPaymentRow[]> {
  const invoice = await findInvoice(tx, invoiceRef)
  return listGatewayPaymentsForInvoice(tx, invoice.id)
}

export async function refundsForGatewayPayment(tx: Tx, gatewayPaymentId: string): Promise<GatewayRefundRow[]> {
  const gp = await findGatewayPayment(tx, gatewayPaymentId)
  return listRefundsForGatewayPayment(tx, gp.id)
}

/* ------------------------------------------------------------ checkout */

/** Step 1 of a checkout: under the invoice lock, check what may be charged and
 *  write the `initiated` row, so whatever the gateway does next has something
 *  to be reconciled against. */
export async function openCheckout(
  tx: Tx,
  principal: Principal,
  input: { invoiceRef: string; mode: 'hosted' | 'token'; amountHalalas?: number; provider: string; currency: string },
): Promise<{ row: GatewayPaymentRow; invoice: InvoiceRow }> {
  const invoice = await findInvoice(tx, input.invoiceRef, true)
  if (invoice.status === 'draft' || invoice.status === 'cancelled') {
    throw ruleViolated('Only an issued invoice can be paid by card.')
  }
  const owed = balanceOf(invoice)
  const amount = input.amountHalalas ?? owed
  if (amount <= 0) throw ruleViolated('Nothing is owed on this invoice.')
  if (amount > owed) throw ruleViolated('A payment cannot exceed the outstanding balance.', 'amountHalalas')
  const row = await insertGatewayPayment(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: principal.branchId,
    invoiceId: invoice.id,
    provider: input.provider,
    mode: input.mode,
    amountHalalas: amount,
    currency: input.currency,
    status: 'initiated',
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  return { row, invoice }
}

/** The gateway refused to open the checkout. */
export async function markCheckoutFailed(tx: Tx, gatewayPaymentId: string, reason: string): Promise<void> {
  await updateGatewayPayment(tx, gatewayPaymentId, { status: 'failed', failureReason: reason })
}

/** Step 3 of a checkout: record what the gateway handed back, and audit it. */
export async function recordCheckoutOpened(
  tx: Tx,
  principal: Principal,
  opened: { row: GatewayPaymentRow; invoice: InvoiceRow },
  checkout: { providerRef: string | null; redirectUrl: string | null; mock: boolean },
  details: { provider: string; mode: string },
  meta: RequestMeta,
): Promise<GatewayPaymentRow> {
  const updated = await updateGatewayPayment(tx, opened.row.id, {
    providerRef: checkout.providerRef,
    redirectUrl: checkout.redirectUrl,
    mock: checkout.mock,
    updatedBy: principal.userId,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'gateway_payment',
    entityId: opened.row.id,
    after: {
      invoiceId: opened.invoice.id,
      amountHalalas: opened.row.amountHalalas,
      provider: details.provider,
      mode: details.mode,
      mock: checkout.mock,
    },
    ...meta,
  })
  return updated ?? opened.row
}

/* ------------------------------------------------------------- capture */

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
  ledger: PaymentsLedger,
  gatewayPaymentId: string,
  view: GatewayPaymentView,
  meta: AuditMeta = {},
): Promise<{ outcome: CaptureOutcome; row: GatewayPaymentRow; invoice?: InvoiceRow }> {
  const row = await findGatewayPayment(tx, gatewayPaymentId, true)
  if (row.status !== 'initiated') return { outcome: 'already', row }
  if (view.status === 'pending') return { outcome: 'pending', row }

  const move = async (patch: Partial<GatewayPaymentInsert>) =>
    (await updateGatewayPayment(tx, row.id, { ...patch, updatedBy: principal.userId })) ?? row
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

  const invoice = await findInvoice(tx, row.invoiceId, true)
  let recorded: Awaited<ReturnType<PaymentsLedger['settleInvoice']>>
  try {
    /* The same function a counter payment and a receipt use: the balance
     * check under the invoice lock, the payments row, the receipt, and
     * `Dr cash / Cr receivables` through `accounting/posting.ts`. */
    recorded = await ledger.settleInvoice(tx, principal, invoice.id, {
      amountHalalas: row.amountHalalas,
      method: row.mock ? 'Card (mock gateway)' : `Card (${row.provider})`,
      reference: view.providerPaymentId ?? undefined,
      note: `Gateway payment ${row.id}`,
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

/* --------------------------------------------------------- card refunds */

/** Thrown inside a savepoint to undo a dry run. */
class DryRun extends Error {}

/** Step A of a card refund: under the credit-note and invoice locks, check
 *  everything and write (or reuse) a `processing` row.
 *
 *  The counter refund's own rules — remaining refundable (net of card refunds
 *  still in flight), collected, and the approval ceiling — run for real inside
 *  a savepoint and are rolled back, so what the gateway is asked to pay is
 *  exactly what step C will be allowed to record. Returns the existing row
 *  unchanged when this key already completed. */
export async function reserveCardRefund(
  tx: Tx,
  principal: Principal,
  ledger: PaymentsLedger,
  input: { creditNoteRef: string; key: string; gatewayPaymentId: string; amountHalalas?: number },
): Promise<GatewayRefundRow> {
  const { cn } = await ledger.lockCreditNoteAndInvoice(tx, input.creditNoteRef)
  const existing = await findRefundByKeyForUpdate(tx, input.key)
  if (existing) {
    if (existing.creditNoteId !== cn.id || existing.gatewayPaymentId !== input.gatewayPaymentId) {
      throw conflict('This Idempotency-Key was used for a different refund.')
    }
    if (existing.status === 'refunded') return existing
    if (existing.status === 'processing') {
      if (existing.providerRefundRef) {
        /* The gateway refunded it (we hold its reference) and recording
         * failed. Never sent to the gateway again. */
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

  const gp = await findGatewayPayment(tx, input.gatewayPaymentId, true)
  if (gp.invoiceId !== cn.invoiceId) {
    throw badRequest('That card payment is not against this credit note’s invoice.', 'gatewayPaymentId')
  }
  if ((gp.status !== 'paid' && gp.status !== 'partially_refunded') || !gp.providerPaymentId) {
    throw ruleViolated('Only a captured card payment can be refunded.', 'gatewayPaymentId')
  }
  const pending = await sumProcessingRefundsOnNote(tx, cn.id)
  const amount = input.amountHalalas ?? cn.refundableHalalas - cn.refundedHalalas - pending
  if (amount <= 0) throw ruleViolated(`${cn.code} has nothing left to refund.`, 'amountHalalas')
  const available = gp.amountHalalas - (await sumCommittedRefunds(tx, gp.id))
  if (amount > available) {
    throw ruleViolated('The refund exceeds what is left of that card payment.', 'amountHalalas')
  }

  try {
    await tx.transaction(async (sp) => {
      await ledger.recordCreditNoteRefund(sp as unknown as Tx, principal, cn.id, {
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
  const row = existing
    ? await updateGatewayRefund(tx, existing.id, values)
    : await insertGatewayRefund(tx, {
        ...values,
        id: ulid(),
        orgId: principal.orgId,
        branchId: cn.branchId,
        gatewayPaymentId: gp.id,
        creditNoteId: cn.id,
        idempotencyKey: input.key,
        createdBy: principal.userId,
      })
  if (!row) throw notFound('Gateway refund')
  return row
}

/** The gateway refused the refund: nothing left the account, so the key may
 *  be retried. */
export async function markCardRefundFailed(
  tx: Tx,
  principal: Principal,
  refundId: string,
  message: string,
  meta: RequestMeta,
): Promise<void> {
  await updateGatewayRefund(tx, refundId, {
    status: 'failed',
    failureReason: message.slice(0, 1000),
    updatedBy: principal.userId,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'gateway_refund',
    entityId: refundId,
    after: { status: 'failed', error: message },
    ...meta,
  })
}

/** Step B succeeded: mark the refund `refunded` and add it to the card
 *  payment's refunded total, under that payment's lock. */
export async function markCardRefundRefunded(
  tx: Tx,
  principal: Principal,
  refund: GatewayRefundRow,
  gatewayPaymentId: string,
  result: { refundRef: string; mock: boolean },
): Promise<GatewayRefundRow> {
  const row = await updateGatewayRefund(tx, refund.id, {
    status: 'refunded',
    providerRefundRef: result.refundRef,
    mock: result.mock,
    updatedBy: principal.userId,
  })
  const locked = await findGatewayPayment(tx, gatewayPaymentId, true)
  const refunded = locked.refundedHalalas + refund.amountHalalas
  await updateGatewayPayment(tx, locked.id, {
    refundedHalalas: refunded,
    status: refunded >= locked.amountHalalas ? 'refunded' : 'partially_refunded',
    updatedBy: principal.userId,
  })
  return row ?? refund
}

/** The gateway refunded, but recording it failed. The row stays `processing`
 *  (step A never retries one) and carries the gateway's reference, so a retry
 *  is refused with a pointer to reconcile instead of paying twice. */
export async function annotateUnrecordedCardRefund(
  tx: Tx,
  principal: Principal,
  refundId: string,
  result: { refundRef: string; mock: boolean },
  reason: string,
  meta: RequestMeta,
): Promise<void> {
  await updateGatewayRefund(
    tx,
    refundId,
    {
      providerRefundRef: result.refundRef,
      mock: result.mock,
      failureReason: `Refunded at the gateway; recording failed: ${reason}`.slice(0, 1000),
      updatedBy: principal.userId,
    },
    'processing',
  )
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'gateway_refund',
    entityId: refundId,
    after: { status: 'processing', reconcile: true, providerRefundRef: result.refundRef, error: reason },
    ...meta,
  })
}

/** Step C: link the recorded credit-note refund to the gateway refund. */
export async function linkCreditNoteRefund(
  tx: Tx,
  principal: Principal,
  refund: GatewayRefundRow,
  creditNoteRefundId: string,
): Promise<GatewayRefundRow> {
  const row = await updateGatewayRefund(tx, refund.id, {
    creditNoteRefundId,
    updatedBy: principal.userId,
  })
  return row ?? refund
}
