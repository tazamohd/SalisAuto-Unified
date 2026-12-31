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
import { checkPayment } from '@salis/contract/rules'
import type { Database } from '../../db/client'
import { systemPrincipal, withTenant, type Principal, type Tx } from '../../db/tenant'
import { requireApproval } from '../../security/permissions'
import { ApiError, badRequest, conflict, notFound, ruleViolated } from '../../http/errors'
import type { RequestMeta } from '../../http/context'
import {
  CHECKOUT_PAGE_TTL_MS,
  givenIdFor,
  isDefiniteRefusal,
  type CheckoutMode,
  type GatewayPaymentView,
  type PaymentGateway,
  type WorkshopGateways,
} from '../../integrations/payments'
import { invoiceCardBranch } from './card-account.service'
import {
  findGatewayPayment,
  findGatewayPaymentByRef,
  findGatewayPaymentForWebhook,
  findGatewayRefund,
  hasUnappliedGatewayPayment,
  listUnappliedGatewayPayments,
  listUnsettledGatewayRefunds,
  findInvoice,
  findOpenGatewayPayment,
  findRefundByKeyForUpdate,
  insertGatewayPayment,
  insertGatewayRefund,
  listCustomerGatewayPayments,
  listGatewayPaymentsForInvoice,
  listGatewayPaymentsToReconcile,
  listRefundsForGatewayPayment,
  orgsWithGatewayPaymentsToReconcile,
  sumCommittedRefunds,
  sumUnbookedRefundsOnNote,
  listGatewayRefundsToReconcile,
  listUnconfirmedTokenCharges,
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

/** `confirmedBy`: the person whose request confirmed the payment, kept apart
 *  from the branch the money belongs to. Absent for a notification or a job. */
type CaptureMeta = AuditMeta & { confirmedBy?: string }

/** The invoice ledger, as this service needs it. The route builds it from
 *  `routes/invoices.ts`; a test can hand in a fake. */
export interface PaymentsLedger {
  settleInvoice(
    tx: Tx,
    principal: Principal,
    invoiceId: string,
    input: { amountHalalas: number; method: string; reference?: string; note?: string },
  ): Promise<{ payment: { id: string }; invoice: InvoiceRow | undefined; receipt: { code: string } }>
  /** What `settleInvoice` would accept right now. */
  outstanding(tx: Tx, invoice: InvoiceRow): Promise<number>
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

/** Whether a gateway is the very account a payment was taken on. Nothing is
 *  asked about a payment of any other: its "not found" would mean nothing. */
export function sameAccount(
  row: { provider: string; accountRef: string | null },
  gateway: Pick<PaymentGateway, 'name' | 'accountRef'>,
): boolean {
  return row.provider === gateway.name && row.accountRef === (gateway.accountRef ?? null)
}

const FULL_BALANCE_ONLY = {
  en: 'A card payment is for the full outstanding balance. Part payment by card is not offered.',
  ar: 'الدفع بالبطاقة يكون لكامل المبلغ المستحق. لا يتوفر الدفع الجزئي بالبطاقة.',
}

/** Refuses up front, before any row is written, when there is no gateway. */
export function assertGatewayUsable(gateway: PaymentGateway): void {
  gateway.publicConfig()
}

/* --------------------------------------------------------------- reads */

export const getInvoice = (tx: Tx, ref: string) => findInvoice(tx, ref)
export const getGatewayPayment = (tx: Tx, id: string) => findGatewayPayment(tx, id)
export const getGatewayPaymentForWebhook = findGatewayPaymentForWebhook
export const getGatewayPaymentByRef = findGatewayPaymentByRef

export async function gatewayPaymentsForInvoice(tx: Tx, invoiceRef: string): Promise<GatewayPaymentRow[]> {
  const invoice = await findInvoice(tx, invoiceRef)
  return listGatewayPaymentsForInvoice(tx, invoice.id)
}

export async function refundsForGatewayPayment(tx: Tx, gatewayPaymentId: string): Promise<GatewayRefundRow[]> {
  const gp = await findGatewayPayment(tx, gatewayPaymentId)
  return listRefundsForGatewayPayment(tx, gp.id)
}

/* ------------------------------------------------------------ checkout */

const HELD_MESSAGE = {
  en: 'A card payment for this invoice was received and not yet applied. The workshop must apply or refund it first.',
  ar: 'استُلمت دفعة بالبطاقة لهذه الفاتورة ولم تُطبَّق بعد. يجب على الورشة تطبيقها أو ردّها أولاً.',
}

const BRANCH_CHANGED = {
  en: 'This invoice moved to another branch meanwhile. Try again.',
  ar: 'انتقلت هذه الفاتورة إلى فرع آخر في الأثناء. أعد المحاولة.',
}

/** Step 1 of a checkout: under the invoice lock, check what may be charged and
 *  write the `initiated` row, so whatever the gateway does next has something
 *  to be reconciled against.
 *
 *  An invoice has one open checkout at a time (the lock here, and the unique
 *  index of `drizzle/0207` behind it). When there is one already it is handed
 *  back untouched with `existing: true` — nothing else is written, so no
 *  gateway row is ever locked while the invoice is. */
export async function openCheckout(
  tx: Tx,
  principal: Principal,
  ledger: Pick<PaymentsLedger, 'outstanding'>,
  input: {
    invoiceRef: string
    mode: CheckoutMode
    amountHalalas?: number
    provider: string
    currency: string
    accountRef?: string | null
    /** The branch the account was found by. */
    branchId: string
    assertStillOffered?: (tx: Tx) => Promise<void>
  },
): Promise<{ row: GatewayPaymentRow; invoice: InvoiceRow; amountHalalas: number; existing: boolean }> {
  await input.assertStillOffered?.(tx)
  const invoice = await findInvoice(tx, input.invoiceRef, true)
  if (invoice.branchId !== input.branchId) throw conflict(BRANCH_CHANGED.en, BRANCH_CHANGED)
  const owed = await ledger.outstanding(tx, invoice)
  const amount = owed
  /* The rule `settleInvoice` applies, so nothing is charged that the books
   * would then refuse. */
  const failure = checkPayment({ amountHalalas: amount, balanceHalalas: owed, invoiceStatus: invoice.status })
  if (failure) throw ruleViolated(failure.message, failure.field)
  if (input.amountHalalas !== undefined && input.amountHalalas !== owed) {
    throw ruleViolated(FULL_BALANCE_ONLY.en, 'amountHalalas', FULL_BALANCE_ONLY)
  }
  if (await hasUnappliedGatewayPayment(tx, principal.orgId, invoice.id)) {
    throw conflict(HELD_MESSAGE.en, HELD_MESSAGE)
  }
  const open = await findOpenGatewayPayment(tx, principal.orgId, invoice.id)
  if (open) return { row: open, invoice, amountHalalas: amount, existing: true }
  let row: GatewayPaymentRow
  try {
    row = await insertGatewayPayment(tx, {
      id: ulid(),
      orgId: principal.orgId,
      branchId: invoice.branchId,
      invoiceId: invoice.id,
      provider: input.provider,
      accountRef: input.accountRef ?? null,
      mode: input.mode,
      amountHalalas: amount,
      currency: input.currency,
      status: 'initiated',
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
  } catch (error) {
    /* An open checkout this caller's branch scope cannot see. */
    if (isOneOpenViolation(error)) throw conflict('A card payment for this invoice is already open.')
    throw error
  }
  return { row, invoice, amountHalalas: amount, existing: false }
}

function isOneOpenViolation(error: unknown): boolean {
  const cause = error as { constraint_name?: string; cause?: { constraint_name?: string } }
  return (cause.constraint_name ?? cause.cause?.constraint_name) === 'gateway_payments_one_open_idx'
}

/** The gateway refused to open the checkout. */
export async function markCheckoutFailed(tx: Tx, gatewayPaymentId: string, reason: string): Promise<void> {
  await updateGatewayPayment(tx, gatewayPaymentId, { status: 'failed', failureReason: reason })
}

/** The gateway's answer was lost: the row keeps its state. */
export async function noteUnknownCheckout(tx: Tx, gatewayPaymentId: string, reason: string): Promise<void> {
  await updateGatewayPayment(tx, gatewayPaymentId, { failureReason: `outcome unknown: ${reason}`.slice(0, 1000) })
}

/** The webhook naming a charge we never heard back about: the gateway's
 *  reference is adopted only when its own record carries our ids. */
export async function adoptCheckoutRef(
  tx: Tx,
  row: GatewayPaymentRow,
  providerRef: string,
  view: GatewayPaymentView,
): Promise<GatewayPaymentRow | undefined> {
  if (view.metadata.gatewayPaymentId !== row.id || view.metadata.orgId !== row.orgId) return undefined
  const locked = await findGatewayPayment(tx, row.id, true)
  if (locked.providerRef) return locked.providerRef === providerRef ? locked : undefined
  return updateGatewayPayment(tx, row.id, { providerRef, failureReason: null })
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

/** Card money belongs to the invoice's branch, whoever confirms or refunds it:
 *  the payment, the receipt and the journal entries are filed there. (Money taken at
 *  a counter stays with the branch whose till took it.) */
export const inBranchOf = (owner: { branchId: string | null }, principal: Principal): Principal => ({
  ...principal,
  branchId: owner.branchId,
})

const cardMethod = (row: GatewayPaymentRow) => (row.mock ? 'Card (mock gateway)' : `Card (${row.provider})`)

/** Closed here without the gateway having said the money moved, so a later
 *  "paid" from it must still be heard: a cancelled or expired hosted page can
 *  stay payable at the provider. */
const CLOSED_UNPAID = ['cancelled', 'expired', 'failed']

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
  { confirmedBy, ...meta }: CaptureMeta = {},
): Promise<{ outcome: CaptureOutcome; row: GatewayPaymentRow; invoice?: InvoiceRow }> {
  const row = await findGatewayPayment(tx, gatewayPaymentId, true)
  const lateMoney = CLOSED_UNPAID.includes(row.status) && view.status === 'paid'
  if (row.status !== 'initiated' && !lateMoney) return { outcome: 'already', row }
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

  if (view.status === 'reversed') {
    /* Taken and all given back at the gateway before it was recorded here:
     * nothing is owed either way, and it was not a failed payment. */
    const reason = 'Taken and then reversed at the gateway; nothing was recorded.'
    const updated = await move({ status: 'cancelled', failureReason: reason })
    await audit({ status: 'cancelled', reason })
    return { outcome: 'failed', row: updated }
  }

  if (view.status === 'failed') {
    const updated = await move({ status: 'failed', failureReason: view.failureReason ?? 'declined' })
    await audit({ status: 'failed', reason: updated.failureReason })
    return { outcome: 'failed', row: updated }
  }

  if (view.amountHalalas !== row.amountHalalas || view.currency.toUpperCase() !== row.currency.toUpperCase()) {
    const reason =
      `Gateway reports ${view.amountHalalas} ${view.currency} against a checkout for ` +
      `${row.amountHalalas} ${row.currency}; not applied to the invoice.`
    const updated = await move({
      status: 'unapplied',
      providerPaymentId: view.providerPaymentId,
      capturedHalalas: view.amountHalalas,
      /* What was actually taken: a refund returns it, and applying it is
       * refused when it is not the books' currency. */
      currency: view.currency.toUpperCase().slice(0, 3),
      failureReason: reason,
    })
    await audit({ status: 'unapplied', reason })
    return { outcome: 'unapplied', row: updated }
  }

  const invoice = await findInvoice(tx, row.invoiceId, true)
  let recorded: Awaited<ReturnType<PaymentsLedger['settleInvoice']>>
  try {
    /* The same function a counter payment and a receipt use: the balance
     * check under the invoice lock, the payments row, the receipt, and
     * `Dr cash / Cr receivables` through `accounting/posting.ts`. */
    /* In a savepoint: `settleInvoice` writes the payment, the invoice and the
     * receipt before it posts, so a posting refusal (a locked month, a closed
     * year, a missing account) has to take those with it. */
    recorded = await tx.transaction((sp) =>
      ledger.settleInvoice(sp as unknown as Tx, inBranchOf(invoice, principal), invoice.id, {
        amountHalalas: row.amountHalalas,
        method: cardMethod(row),
        reference: view.providerPaymentId ?? undefined,
        note: `Gateway payment ${row.id}`,
      }),
    )
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    const updated = await move({
      status: 'unapplied',
      providerPaymentId: view.providerPaymentId,
      capturedHalalas: view.amountHalalas,
      failureReason: `Paid at the gateway but not applied: ${error.message} Refund it or apply it by hand.`,
    })
    await audit({ status: 'unapplied', reason: updated.failureReason })
    return { outcome: 'unapplied', row: updated, invoice }
  }

  const updated = await move({
    status: 'paid',
    providerPaymentId: view.providerPaymentId,
    paymentId: recorded.payment.id,
    receiptCode: recorded.receipt.code,
    capturedHalalas: view.amountHalalas,
    capturedAt: new Date(),
    confirmedBy: confirmedBy ?? null,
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
      confirmedBy: confirmedBy ?? null,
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

const OTHER_ACCOUNT = {
  en: 'The Moyasar account this payment was taken on is not stored here. Refund it in that account’s dashboard.',
  ar: 'حساب «ميسر» الذي أُخذت عليه هذه الدفعة غير محفوظ هنا. استردها من لوحة تحكم ذلك الحساب.',
}

type RefundingGateway = Pick<PaymentGateway, 'name' | 'accountRef' | 'assertAccountUnchanged'>

/** A payment can only be refunded by the account that took it. */
function assertSameGateway(gp: GatewayPaymentRow, gateway: Pick<PaymentGateway, 'name' | 'accountRef'>): void {
  if (gp.provider !== gateway.name) {
    throw conflict(`This payment was taken with ${gp.provider}, which is not the running gateway. Refund it there.`)
  }
  if (!sameAccount(gp, gateway)) throw conflict(OTHER_ACCOUNT.en, OTHER_ACCOUNT)
}

/** A refund already written under this key may go to the gateway again only
 *  when the gateway refused it. */
function assertRetryable(existing: GatewayRefundRow): void {
  if (existing.status !== 'processing') return
  if (existing.providerRefundRef) {
    /* The gateway refunded it (we hold its reference) and recording failed.
     * Never sent to the gateway again. */
    throw conflict(
      `The gateway already refunded this (reference ${existing.providerRefundRef}) but it was not recorded. Reconcile it before refunding again.`,
    )
  }
  const stale = Date.now() - (existing.sentAt ?? existing.createdAt).getTime() >= STALE_PROCESSING_MS
  throw conflict(
    stale
      ? 'A refund with this key reached the gateway and never reported back. Check the gateway dashboard before refunding again.'
      : 'A refund with this key is already in progress.',
  )
}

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
  input: {
    creditNoteRef: string
    key: string
    gatewayPaymentId: string
    amountHalalas?: number
    gateway: RefundingGateway
  },
): Promise<GatewayRefundRow> {
  /* Lock order everywhere: card account, gateway payment, invoice, credit note, refund. */
  await input.gateway.assertAccountUnchanged?.(tx)
  const gp = await findGatewayPayment(tx, input.gatewayPaymentId, true)
  const { cn } = await ledger.lockCreditNoteAndInvoice(tx, input.creditNoteRef)
  const existing = await findRefundByKeyForUpdate(tx, input.key)
  if (existing) {
    if (existing.creditNoteId !== cn.id || existing.gatewayPaymentId !== input.gatewayPaymentId) {
      throw conflict('This Idempotency-Key was used for a different refund.')
    }
    if (existing.status === 'refunded') return existing
    assertRetryable(existing)
  }

  if (gp.invoiceId !== cn.invoiceId) {
    throw badRequest('That card payment is not against this credit note’s invoice.', 'gatewayPaymentId')
  }
  if ((gp.status !== 'paid' && gp.status !== 'partially_refunded') || !gp.providerPaymentId) {
    throw ruleViolated('Only a captured card payment can be refunded.', 'gatewayPaymentId')
  }
  assertSameGateway(gp, input.gateway)
  const pending = await sumUnbookedRefundsOnNote(tx, cn.id)
  const amount = input.amountHalalas ?? cn.refundableHalalas - cn.refundedHalalas - pending
  if (amount <= 0) throw ruleViolated(`${cn.code} has nothing left to refund.`, 'amountHalalas')
  const available = gp.amountHalalas - (await sumCommittedRefunds(tx, gp.id))
  if (amount > available) {
    throw ruleViolated('The refund exceeds what is left of that card payment.', 'amountHalalas')
  }

  try {
    await tx.transaction(async (sp) => {
      await ledger.recordCreditNoteRefund(sp as unknown as Tx, inBranchOf(cn, principal), cn.id, {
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
    sentAt: new Date(),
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
  /* Payment first, then refund: the order the resolver takes them in. Whoever
   * gets here second finds it `refunded` and adds nothing. */
  const locked = await findGatewayPayment(tx, gatewayPaymentId, true)
  const current = await findGatewayRefund(tx, refund.id, true)
  if (current.status === 'refunded') return current
  const row = await updateGatewayRefund(tx, refund.id, {
    status: 'refunded',
    providerRefundRef: result.refundRef,
    mock: result.mock,
    updatedBy: principal.userId,
  })
  const refunded = locked.refundedHalalas + refund.amountHalalas
  await updateGatewayPayment(tx, locked.id, {
    refundedHalalas: refunded,
    status: refunded >= (locked.capturedHalalas ?? locked.amountHalalas) ? 'refunded' : 'partially_refunded',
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

/* ------------------------------------------------------- unapplied money */

/** Step A of returning money the gateway took that no invoice accepted.
 *
 *  Nothing was ever posted for it — no `payments` row, no receipt, no journal
 *  entry — so the refund posts nothing either: the books saw neither leg. The
 *  `gateway_refunds` row and the audit trail are its record. The whole of what
 *  was taken goes back, under the same approval ceiling as any card refund. */
export async function reserveUnappliedRefund(
  tx: Tx,
  principal: Principal,
  input: { gatewayPaymentId: string; key: string; gateway: RefundingGateway },
): Promise<GatewayRefundRow> {
  await input.gateway.assertAccountUnchanged?.(tx)
  const gp = await findGatewayPayment(tx, input.gatewayPaymentId, true)
  const existing = await findRefundByKeyForUpdate(tx, input.key)
  if (existing) {
    if (existing.creditNoteId !== null || existing.gatewayPaymentId !== gp.id) {
      throw conflict('This Idempotency-Key was used for a different refund.')
    }
    if (existing.status === 'refunded') return existing
    assertRetryable(existing)
  }
  if (gp.status !== 'unapplied' || !gp.providerPaymentId) {
    throw ruleViolated('Only card money that was taken and not applied to an invoice can be refunded here.', 'gatewayPaymentId')
  }
  assertSameGateway(gp, input.gateway)
  const amount = takenBy(gp) - (await sumCommittedRefunds(tx, gp.id))
  if (amount <= 0) throw ruleViolated('A refund of this card payment is already on file.', 'gatewayPaymentId')
  requireApproval(principal, amount)

  const values = {
    amountHalalas: amount,
    status: 'processing',
    failureReason: null,
    mock: gp.mock,
    sentAt: new Date(),
    updatedBy: principal.userId,
  }
  const row = existing
    ? await updateGatewayRefund(tx, existing.id, values)
    : await insertGatewayRefund(tx, {
        ...values,
        id: ulid(),
        orgId: principal.orgId,
        branchId: gp.branchId,
        gatewayPaymentId: gp.id,
        creditNoteId: null,
        idempotencyKey: input.key,
        createdBy: principal.userId,
      })
  if (!row) throw notFound('Gateway refund')
  return row
}

/** The record of an unapplied refund the gateway accepted. */
export async function auditUnappliedRefund(
  tx: Tx,
  principal: Principal,
  refund: GatewayRefundRow,
  meta: RequestMeta,
): Promise<void> {
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'gateway_refund',
    entityId: refund.id,
    after: {
      status: refund.status,
      gatewayPaymentId: refund.gatewayPaymentId,
      amountHalalas: refund.amountHalalas,
      unapplied: true,
      providerRefundRef: refund.providerRefundRef,
    },
    ...meta,
  })
}

/* --------------------------------------------- one checkout, its whole life */

/** Unpaid this long after it was opened, a checkout is closed as `expired`.
 *  A late "paid" from the gateway is still applied (`CLOSED_UNPAID`). */
export const CHECKOUT_EXPIRY_MS = CHECKOUT_PAGE_TTL_MS
/** How long a row may sit without the gateway's reference before the request
 *  that was opening it is taken to have died. No page was ever shown for it. */
export const CHECKOUT_OPENING_GRACE_MS = 60_000

export interface CheckoutDeps {
  db: Database
  gateways: WorkshopGateways
  ledger: PaymentsLedger
}

/** Who a capture or a close is recorded as when nobody with staff authority is
 *  asking (webhook, reconciliation, the customer): the tenant's system
 *  principal, carrying the person who opened the checkout and their branch. */
export function checkoutActor(
  orgId: string,
  row: { createdBy: string | null; branchId: string | null },
  name = 'card payment',
): Principal {
  return { ...systemPrincipal(orgId, row.createdBy ?? 'webhook'), branchId: row.branchId, name }
}

/** Closes an open checkout without money having moved. */
export async function closeCheckout(
  tx: Tx,
  principal: Principal,
  gatewayPaymentId: string,
  status: 'cancelled' | 'expired' | 'failed',
  reason: string,
  meta: AuditMeta = {},
): Promise<GatewayPaymentRow> {
  const row = await findGatewayPayment(tx, gatewayPaymentId, true)
  if (row.status !== 'initiated') return row
  /* A tokenised charge we never heard back about may have taken the money:
   * closing it does not answer that, so what is known stays on the row. */
  const unknown = row.mode === 'token' && !row.providerRef && row.failureReason?.startsWith('outcome unknown')
  const failureReason = unknown ? `${row.failureReason}; ${reason}`.slice(0, 1000) : reason
  const updated = await updateGatewayPayment(tx, row.id, { status, failureReason, updatedBy: principal.userId })
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'gateway_payment',
    entityId: row.id,
    before: { status: row.status },
    after: { status, reason },
    source: meta.source ?? 'api',
    requestId: meta.requestId,
    ip: meta.ip,
    userAgent: meta.userAgent,
  })
  return updated ?? row
}

/** The gateway a payment was opened with, whatever its branch is linked to
 *  now. */
const gatewayOf = (gateways: WorkshopGateways, row: GatewayPaymentRow) => gateways.forAccount(row.orgId, row.accountRef)

/** Asks the gateway what became of a checkout and records the answer. A row
 *  already settled, or with nothing at this gateway to ask about, is returned
 *  as it is. */
export async function refreshCheckout(
  deps: CheckoutDeps,
  actor: Principal,
  row: GatewayPaymentRow,
  meta: CaptureMeta = {},
): Promise<{ outcome: CaptureOutcome; row: GatewayPaymentRow }> {
  const askable = row.status === 'initiated' || CLOSED_UNPAID.includes(row.status)
  const gateway = askable && row.providerRef ? await gatewayOf(deps.gateways, row) : null
  if (!gateway || !row.providerRef || !sameAccount(row, gateway)) {
    return { outcome: row.status === 'initiated' ? 'pending' : 'already', row }
  }
  const view = await gateway.fetchCheckout(row.mode as CheckoutMode, row.providerRef)
  return withTenant(deps.db, actor, (tx) => applyGatewayView(tx, actor, deps.ledger, row.id, view, meta))
}

export type StartedCheckout =
  | { kind: 'opened' | 'resumed'; row: GatewayPaymentRow; redirectUrl: string | null; mock: boolean }
  /** The open checkout had in fact been paid; no second one was made. */
  | { kind: 'settled'; row: GatewayPaymentRow; redirectUrl: null; mock: boolean }

/** Opens a checkout on the account of the invoice's own branch, or deals with the one already open: hands the same page
 *  back, records the money if it turns out paid, or closes it and opens a new
 *  one. The gateway is never called inside a transaction: a slow provider must
 *  not hold the invoice row locked. */
export async function startCheckout(
  deps: CheckoutDeps,
  principal: Principal,
  input: {
    invoiceRef: string
    mode: CheckoutMode
    token?: string
    amountHalalas?: number
    currency: string
  },
  meta: RequestMeta,
): Promise<StartedCheckout> {
  const { db, gateways, ledger } = deps
  /* Under the caller first: an invoice they may not see is a 404. */
  const { id: invoiceId } = await withTenant(db, principal, (tx) => findInvoice(tx, input.invoiceRef))
  const branchId = await invoiceCardBranch(db, principal.orgId, invoiceId)
  const gateway = await gateways.forBranch(principal.orgId, branchId)
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const opened = await withTenant(db, principal, (tx) =>
      openCheckout(tx, principal, ledger, {
        ...input,
        provider: gateway.name,
        accountRef: gateway.accountRef,
        branchId,
        assertStillOffered: gateway.assertStillOffered?.bind(gateway),
      }),
    )

    const done = opened.existing
      ? await takeOverOpenCheckout(deps, principal, opened, input.mode, meta)
      : await openAtGateway(db, gateway, principal, opened, input, meta)
    if (done) return done
  }
  throw conflict('A card payment for this invoice is already open. Try again.')
}

type OpenedCheckout = Awaited<ReturnType<typeof openCheckout>>

/** Asks the gateway for the page or charge of a row just written. */
async function openAtGateway(
  db: Database,
  gateway: PaymentGateway,
  principal: Principal,
  opened: OpenedCheckout,
  input: { mode: CheckoutMode; token?: string },
  meta: RequestMeta,
): Promise<StartedCheckout> {
  let checkout: Awaited<ReturnType<PaymentGateway['createCheckout']>>
  try {
    checkout = await gateway.createCheckout({
      gatewayPaymentId: opened.row.id,
      givenId: givenIdFor(opened.row.id),
      orgId: principal.orgId,
      mode: input.mode,
      amountHalalas: opened.row.amountHalalas,
      currency: opened.row.currency,
      description: `${opened.invoice.code} — ${opened.invoice.customerName}`,
      token: input.token,
    })
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'gateway error'
    /* A tokenised card may have been charged even though the reply was lost:
     * the row stays open, blocking a second charge, until the webhook names
     * it. A hosted page nobody was shown cannot be paid. */
    await withTenant(db, principal, (tx) =>
      input.mode === 'token' && !isDefiniteRefusal(error)
        ? noteUnknownCheckout(tx, opened.row.id, reason)
        : markCheckoutFailed(tx, opened.row.id, reason),
    )
    throw error
  }
  const row = await withTenant(db, principal, (tx) =>
    recordCheckoutOpened(tx, principal, opened, checkout, { provider: gateway.name, mode: input.mode }, meta),
  )
  return { kind: 'opened', row, redirectUrl: checkout.redirectUrl, mock: checkout.mock }
}

/** Deals with the checkout already open on the invoice. `null`: it is closed
 *  now, and a new one may be opened. A page opened on another account, before
 *  the branch moved, is handed back too: it can still be paid there, and a
 *  second page beside it could be paid as well. */
async function takeOverOpenCheckout(
  deps: CheckoutDeps,
  principal: Principal,
  opened: OpenedCheckout,
  mode: CheckoutMode,
  meta: RequestMeta,
): Promise<StartedCheckout | null> {
  const { db } = deps
  const open = opened.row
  const actor = checkoutActor(principal.orgId, open, principal.name)
  const age = Date.now() - open.createdAt.getTime()
  const close = async (status: 'cancelled' | 'expired' | 'failed', reason: string) => {
    await withTenant(db, actor, (tx) => closeCheckout(tx, actor, open.id, status, reason, meta))
    return null
  }
  if (!open.providerRef && open.mode === 'token') {
    if (age < CHECKOUT_EXPIRY_MS) throw conflict('A card payment for this invoice is still in progress.')
    return close('expired', 'never confirmed')
  }
  if (!open.providerRef) {
    if (age < CHECKOUT_OPENING_GRACE_MS) {
      throw conflict('A card payment for this invoice is being opened. Try again in a minute.')
    }
    return close('failed', 'never reached the gateway')
  }
  const seen = await refreshCheckout(deps, actor, open, { ...meta, confirmedBy: principal.userId })
  if (seen.outcome === 'captured' || seen.outcome === 'unapplied' || seen.outcome === 'already') {
    /* `already`: a webhook moved it first. Failed or closed leaves the invoice
     * free; anything else is money taken. */
    if (CLOSED_UNPAID.includes(seen.row.status)) return null
    return { kind: 'settled', row: seen.row, redirectUrl: null, mock: seen.row.mock }
  }
  if (seen.outcome === 'failed') return null
  /* Still payable at the gateway. */
  if (open.mode === 'token') {
    /* A tokenised charge may be mid-verification: a second one could take the
     * money twice. An abandoned hosted page is simply superseded. */
    if (age < CHECKOUT_EXPIRY_MS) throw conflict('A card payment for this invoice is still in progress.')
  } else if (
    mode === 'hosted' &&
    open.amountHalalas === opened.amountHalalas &&
    open.redirectUrl &&
    age < CHECKOUT_EXPIRY_MS
  ) {
    return { kind: 'resumed', row: open, redirectUrl: open.redirectUrl, mock: open.mock }
  }
  return close(age < CHECKOUT_EXPIRY_MS ? 'cancelled' : 'expired', 'superseded by a new checkout')
}

/* ------------------------------------------------- the customer's own reads */

export function customerCardPayments(tx: Tx, orgId: string, customerId: string) {
  return listCustomerGatewayPayments(tx, orgId, customerId)
}

/** 404 for a payment that is not on this customer's invoice. */
export async function customerCardPayment(tx: Tx, orgId: string, customerId: string, id: string) {
  const [found] = await listCustomerGatewayPayments(tx, orgId, customerId, id)
  if (!found) throw notFound('Card payment')
  return found
}

/* ---------------------------------------------------------- reconciliation */

/** A checkout is left to the customer's own return and the webhook this long
 *  before reconciliation asks the gateway about it. */
export const RECONCILE_AFTER_MS = 10 * 60_000
/** How long a closed checkout is still re-read, in case its page was paid and
 *  the webhook lost. */
export const RECONCILE_CLOSED_FOR_MS = 7 * 24 * 60 * 60_000
/** Most rows of one organization asked about in one tick. */
export const RECONCILE_BATCH = 50

const reconcileWindow = (now: Date, provider: string) => ({
  now,
  provider,
  openBefore: new Date(now.getTime() - RECONCILE_AFTER_MS),
  closedSince: new Date(now.getTime() - RECONCILE_CLOSED_FOR_MS),
  refundsBefore: new Date(now.getTime() - STALE_PROCESSING_MS),
  limit: RECONCILE_BATCH,
})

export function orgsToReconcile(tx: Tx, now: Date, provider: string): Promise<string[]> {
  return orgsWithGatewayPaymentsToReconcile(tx, reconcileWindow(now, provider))
}

/** A token charge whose reply was lost, looked up at the gateway by the id it
 *  was sent under. The row with the gateway's reference adopted; `none` when
 *  the gateway answers that it holds no such payment; null when it cannot be
 *  asked, or holds one that does not carry this attempt's ids. Asked only by
 *  reconciliation, so at least `RECONCILE_AFTER_MS` after the charge was
 *  sent: the request that may have made it is long over. */
async function findLostCharge(
  deps: CheckoutDeps,
  actor: Principal,
  row: GatewayPaymentRow,
): Promise<GatewayPaymentRow | 'none' | null> {
  const gateway = await gatewayOf(deps.gateways, row)
  if (!gateway?.findTokenCharge || !sameAccount(row, gateway)) return null
  const charge = await gateway.findTokenCharge(givenIdFor(row.id))
  if (!charge) return 'none'
  const adopted = await withTenant(deps.db, actor, (tx) => adoptCheckoutRef(tx, row, charge.providerRef, charge.view))
  return adopted ?? null
}

/** Re-reads one stale checkout and says whether it took money or closed. */
async function reconcileCheckout(
  deps: CheckoutDeps,
  actor: Principal,
  row: GatewayPaymentRow,
  now: Date,
): Promise<'captured' | 'closed' | null> {
  const meta: AuditMeta = { source: 'job' }
  const age = now.getTime() - row.createdAt.getTime()
  const close = async (status: 'expired' | 'failed', reason: string) => {
    await withTenant(deps.db, actor, (tx) => closeCheckout(tx, actor, row.id, status, reason, meta))
    return 'closed' as const
  }
  /* Before the ask, so a row that keeps failing backs off too. */
  await withTenant(deps.db, actor, (tx) => updateGatewayPayment(tx, row.id, { checkedAt: now }))
  if (!row.providerRef && row.mode === 'token' && row.status === 'initiated') {
    /* A gateway that cannot be asked must not keep the attempt open past the
     * time it would have expired anyway. */
    const lost = await findLostCharge(deps, actor, row).catch((error: unknown) => {
      if (age >= CHECKOUT_EXPIRY_MS) return null
      throw error
    })
    if (lost === 'none') return close('failed', 'the gateway holds no payment for this attempt')
    if (lost) row = lost
  }
  if (!row.providerRef) {
    if (row.mode !== 'token') return close('failed', 'never reached the gateway')
    return age >= CHECKOUT_EXPIRY_MS ? close('expired', 'never confirmed') : null
  }
  const seen = await refreshCheckout(deps, actor, row, meta)
  if (seen.outcome === 'captured' || seen.outcome === 'unapplied') return 'captured'
  if (seen.outcome === 'failed') return 'closed'
  if (seen.outcome === 'pending' && row.status === 'initiated' && age >= CHECKOUT_EXPIRY_MS) {
    return close('expired', 'not paid in time')
  }
  return null
}

/** One account's stale checkouts and unanswered refunds, each re-read
 *  from the gateway. No transaction is held while the gateway is asked. One
 *  failure does not stop the rest. */
export async function reconcileCheckouts(
  deps: CheckoutDeps,
  orgId: string,
  gateway: Pick<PaymentGateway, 'name' | 'accountRef'>,
  now: Date,
  onError: (error: unknown, id: string) => void,
): Promise<{ checked: number; captured: number; closed: number; failures: number }> {
  const system = systemPrincipal(orgId, 'job-card-reconcile')
  const window = { ...reconcileWindow(now, gateway.name), accountRef: gateway.accountRef ?? null }
  const { rows, refunds } = await withTenant(deps.db, system, async (tx) => ({
    rows: await listGatewayPaymentsToReconcile(tx, orgId, window),
    refunds: await listGatewayRefundsToReconcile(tx, orgId, window),
  }))
  const result = { checked: rows.length, captured: 0, closed: 0, failures: 0 }
  for (const row of rows) {
    try {
      const did = await reconcileCheckout(deps, checkoutActor(orgId, row, 'card payment reconciliation'), row, now)
      if (did) result[did] += 1
    } catch (error) {
      result.failures += 1
      onError(error, row.id)
    }
  }
  for (const refund of refunds) {
    const actor = checkoutActor(orgId, refund, 'card payment reconciliation')
    try {
      await withTenant(deps.db, actor, (tx) => updateGatewayRefund(tx, refund.id, { checkedAt: now }))
      await resolveRefund(deps, actor, refund.id, now, { source: 'job' })
    } catch (error) {
      result.failures += 1
      onError(error, refund.id)
    }
  }
  return result
}

/* ------------------------------------------- settling what was left behind */

export type RefundResolution = 'refunded' | 'not_refunded' | 'unknown'

/** Settles a `processing` refund from the gateway's own record of the payment:
 *  its refunded total either covers this refund (it happened) or, once the
 *  request is certainly over, shows nothing beyond what we already hold as
 *  refunded (it did not, and may be sent again). Anything in between, or a
 *  record that does not say, leaves it `processing`. */
export async function resolveRefund(
  deps: Pick<CheckoutDeps, 'db' | 'gateways'>,
  actor: Principal,
  refundId: string,
  now: Date,
  meta: AuditMeta = {},
): Promise<{ outcome: RefundResolution; refund: GatewayRefundRow }> {
  const { db, gateways } = deps
  const { refund, gp } = await withTenant(db, actor, async (tx) => {
    const found = await findGatewayRefund(tx, refundId)
    return { refund: found, gp: await findGatewayPayment(tx, found.gatewayPaymentId) }
  })
  if (refund.status !== 'processing') {
    return { outcome: refund.status === 'refunded' ? 'refunded' : 'not_refunded', refund }
  }
  const made = (ref: string) =>
    withTenant(db, actor, async (tx) => {
      const row = await markCardRefundRefunded(tx, actor, refund, gp.id, { refundRef: ref, mock: gp.mock })
      await auditRefundResolved(tx, actor, row, 'refunded', meta)
      return { outcome: 'refunded' as const, refund: row }
    })
  /* The gateway's reference is on file: it said yes, only our record failed. */
  if (refund.providerRefundRef) return made(refund.providerRefundRef)

  const gateway = await gatewayOf(gateways, gp)
  assertGatewayUsable(gateway)
  assertSameGateway(gp, gateway)
  if (!gp.providerPaymentId) return { outcome: 'unknown', refund }
  const total = await gateway.fetchRefundedHalalas(gp.providerPaymentId)
  if (total === null) return { outcome: 'unknown', refund }
  const held = await withTenant(db, actor, (tx) => listRefundsForGatewayPayment(tx, gp.id))
  const sum = (status: string) => held.filter((r) => r.status === status).reduce((n, r) => n + r.amountHalalas, 0)
  if (total >= sum('refunded') + sum('processing')) return made(gp.providerPaymentId)
  if (total > sum('refunded') || now.getTime() - (refund.sentAt ?? refund.createdAt).getTime() < STALE_PROCESSING_MS) {
    return { outcome: 'unknown', refund }
  }
  return withTenant(db, actor, async (tx) => {
    const row =
      (await updateGatewayRefund(
        tx,
        refund.id,
        { status: 'failed', failureReason: 'the gateway shows no such refund', updatedBy: actor.userId },
        'processing',
      )) ?? (await findGatewayRefund(tx, refund.id))
    await auditRefundResolved(tx, actor, row, row.status, meta)
    return { outcome: row.status === 'failed' ? ('not_refunded' as const) : ('refunded' as const), refund: row }
  })
}

async function auditRefundResolved(tx: Tx, actor: Principal, row: GatewayRefundRow, status: string, meta: AuditMeta) {
  await writeAudit(tx, {
    actor,
    action: 'transition',
    entity: 'gateway_refund',
    entityId: row.id,
    after: { status, resolvedFrom: 'gateway record', amountHalalas: row.amountHalalas },
    source: meta.source ?? 'api',
    requestId: meta.requestId,
    ip: meta.ip,
    userAgent: meta.userAgent,
  })
}

/** The unanswered gateway refund keeps its state; why is written beside it. */
export async function noteUnknownRefund(tx: Tx, principal: Principal, refundId: string, reason: string): Promise<void> {
  await updateGatewayRefund(
    tx,
    refundId,
    { failureReason: `outcome unknown: ${reason}`.slice(0, 1000), updatedBy: principal.userId },
    'processing',
  )
}

/** Halalas of a credit note that card refunds hold and the books do not show:
 *  not available to the counter, or to another card refund. */
export const cardRefundsHeldOnNote = sumUnbookedRefundsOnNote

export const gatewayRefundForUpdate = (tx: Tx, id: string) => findGatewayRefund(tx, id, true)

/** What staff have to act on: money held unapplied, refunds not settled, and
 *  charges whose outcome was never learned. */
export async function cardPaymentsNeedingAttention(tx: Tx, orgId: string) {
  const unsettled = await listUnsettledGatewayRefunds(tx, orgId)
  const payments = await listUnappliedGatewayPayments(tx, orgId)
  const unconfirmed = await listUnconfirmedTokenCharges(tx, orgId)
  return { payments, refunds: unsettled, unconfirmed }
}

/** What the gateway took for a held payment. Never guessed from the checkout's
 *  amount: money is only moved on a figure the gateway gave. */
function takenBy(gp: GatewayPaymentRow): number {
  if (gp.capturedHalalas === null) {
    throw ruleViolated('The amount the gateway took is not on file and could not be confirmed with the gateway.')
  }
  return gp.capturedHalalas
}

/** A held payment from before the amount taken was recorded: asks the gateway
 *  for it. Changes nothing unless the gateway says the money was taken. */
export async function recordCapturedAmount(
  deps: Pick<CheckoutDeps, 'db' | 'gateways'>,
  actor: Principal,
  gatewayPaymentId: string,
): Promise<void> {
  const { db, gateways } = deps
  const gp = await withTenant(db, actor, (tx) => findGatewayPayment(tx, gatewayPaymentId))
  if (gp.status !== 'unapplied' || gp.capturedHalalas !== null || !gp.providerRef) return
  const gateway = await gatewayOf(gateways, gp)
  if (!sameAccount(gp, gateway)) return
  const view = await gateway.fetchCheckout(gp.mode as CheckoutMode, gp.providerRef)
  if (view.status !== 'paid') return
  await withTenant(db, actor, (tx) =>
    updateGatewayPayment(tx, gp.id, {
      capturedHalalas: view.amountHalalas,
      currency: view.currency.toUpperCase().slice(0, 3),
      updatedBy: actor.userId,
    }),
  )
}

/** Puts held card money on its invoice: the captured amount, through the same
 *  ledger call a payment takes, on the locked row — so it and a refund of the
 *  same money exclude each other. A refusal from the ledger (more than is
 *  owed, a cancelled invoice, a locked month) rolls the whole thing back. */
export async function applyUnappliedPayment(
  tx: Tx,
  principal: Principal,
  ledger: PaymentsLedger,
  input: { gatewayPaymentId: string; currency: string },
  meta: RequestMeta,
): Promise<{ row: GatewayPaymentRow; invoice: InvoiceRow | undefined }> {
  const gp = await findGatewayPayment(tx, input.gatewayPaymentId, true)
  if (gp.status !== 'unapplied') throw ruleViolated('This card payment is not waiting to be applied.')
  if ((await sumCommittedRefunds(tx, gp.id)) > 0) throw ruleViolated('A refund of this card payment is already on file.')
  if (gp.currency.toUpperCase() !== input.currency.toUpperCase()) {
    throw ruleViolated(`This money was taken in ${gp.currency}; it can only be refunded.`)
  }
  const amount = takenBy(gp)
  const invoice = await findInvoice(tx, gp.invoiceId)
  const recorded = await ledger.settleInvoice(tx, inBranchOf(invoice, principal), invoice.id, {
    amountHalalas: amount,
    method: cardMethod(gp),
    reference: gp.providerPaymentId ?? undefined,
    note: `Gateway payment ${gp.id}, applied by hand`,
  })
  const row = await updateGatewayPayment(tx, gp.id, {
    status: 'paid',
    /* The card refund of a credit note is bounded by the row's amount. */
    amountHalalas: amount,
    capturedHalalas: amount,
    paymentId: recorded.payment.id,
    receiptCode: recorded.receipt.code,
    capturedAt: new Date(),
    confirmedBy: principal.userId,
    failureReason: null,
    updatedBy: principal.userId,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'pay',
    entity: 'gateway_payment',
    entityId: gp.id,
    before: { status: gp.status },
    after: { status: 'paid', amountHalalas: amount, paymentId: recorded.payment.id },
    ...meta,
  })
  return { row: row ?? gp, invoice: recorded.invoice }
}
