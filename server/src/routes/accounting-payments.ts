/** The Register Payment wizard and payment cancel (finance F1-07).
 *
 *   POST /accounting/payments              accounting:c, Idempotency-Key required
 *   POST /accounting/payments/:id/cancel   accounting:e, Idempotency-Key required
 *
 *  The list and the detail (`GET /accounting/payments[/:id]`) are the generic
 *  collection (`registry-payments.ts`), read-only.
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
 */
import { and, eq, inArray, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  INVOICE_PAYABLE_STATUSES,
  registerPaymentBody,
  type AccountRole,
  type InvoiceStatus,
  type RegisterPaymentBody,
} from '@salis/contract'
import { cancelAccountPayment, entryResidualsOf, mirrorSettlementOfEntry, recordAccountPayment } from '../accounting/account-payments'
import {
  documentPayable,
  documentReceivable,
  partnerFor,
  payableTarget,
  receivableTarget,
  type ResolvedPartner,
} from '../accounting/accounts'
import { moveFactsOf } from '../accounting/document-postings'
import { postedEntryIdOf } from '../accounting/posting'
import { matchLineAgainstEntries } from '../accounting/reconcile'
import { writeAudit } from '../audit/audit'
import { accountPayments, invoices, supplierBills } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { ApiError, badRequest, notFound } from '../http/errors'
import { collectionByKey } from '../registry'
import { assertNotImpersonating } from '../security/impersonation'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'
import { idempotencyKeyOf, once } from './invoices'
import { matchBillPayment } from '../modules/payables/payables.service'

function refuse(en: string, ar: string, field?: string): ApiError {
  return new ApiError('rule_violated', en, { messages: { en, ar }, ...(field ? { field } : {}) })
}

const PAYABLE_BILL = ['posted', 'partially_paid']

interface OpenDocument {
  entryId: string | null
  residual: number
}

async function presentPayment(tx: Tx, principal: Principal, id: string) {
  const def = collectionByKey('accountPayments')
  const [row] = await tx.select().from(accountPayments).where(eq(accountPayments.id, id)).limit(1)
  if (!row || !def) throw notFound('Payment')
  const [augmented] = def.augment ? await def.augment(tx, [row as Record<string, unknown>]) : [row]
  return presentRow(def, principal, augmented as Record<string, unknown>)
}

/** The partner a wizard payment is for: the one named, else the documents'.
 *  Every document must be the same partner's. */
function samePartner(named: ResolvedPartner | null, found: (ResolvedPartner | null)[], namedId: string | undefined) {
  const ids = new Set(found.map((p) => p?.id ?? ''))
  if (ids.size > 1) {
    throw refuse(SAME_PARTNER_EN, SAME_PARTNER_AR)
  }
  const fromDocs = found[0] ?? null
  if (namedId && fromDocs && fromDocs.id !== namedId) {
    throw refuse('These documents are not this partner’s.', 'هذه المستندات ليست لهذا الشريك.', 'partnerId')
  }
  return named ?? fromDocs
}

/** What a wizard payment pays: the documents' open residuals, the partner,
 *  the line its counterpart posts to and how to match it. */
interface PaymentSelection {
  partnerType: 'customer' | 'supplier'
  partner: ResolvedPartner | null
  /** The `customers` / `suppliers` id the documents carry, for a line whose
   *  partner row does not exist yet. */
  legacyPartnerId: string | null
  documents: OpenDocument[]
  counterpart: { accountId: string } | { role: AccountRole }
  matchAgainst: ((lineId: string) => Promise<void>) | null
  ref: string | null
}

const SAME_PARTNER_EN = 'All the documents of one payment must be the same partner’s.'
const SAME_PARTNER_AR = 'يجب أن تكون مستندات الدفعة الواحدة لشريك واحد.'

/** The open invoices a customer payment pays, locked, oldest id first. */
async function openInvoices(
  tx: Tx,
  principal: Principal,
  named: ResolvedPartner | null,
  input: RegisterPaymentBody,
  invoiceIds: readonly string[],
): Promise<PaymentSelection> {
  const rows = await tx
    .select()
    .from(invoices)
    .where(and(inArray(invoices.id, [...invoiceIds]), isNull(invoices.deletedAt)))
    .orderBy(invoices.id)
    .for('update')
  if (rows.length !== invoiceIds.length) throw notFound('Invoice')
  if (rows.some((r) => !INVOICE_PAYABLE_STATUSES.includes(r.status as InvoiceStatus))) {
    throw refuse('Only an issued invoice with something left to pay can be paid.', 'لا يُدفع إلا فاتورة صادرة عليها مبلغ مستحق.', 'invoiceIds')
  }
  const partners = await Promise.all(rows.map((r) => partnerFor(tx, { orgId: principal.orgId, customerId: r.customerId })))
  if (new Set(rows.map((r) => r.customerId ?? '')).size > 1) throw refuse(SAME_PARTNER_EN, SAME_PARTNER_AR)
  const partner = samePartner(named, partners, input.partnerId)
  const facts = await moveFactsOf(tx, 'invoice', rows.map((r) => r.id))
  const documents: OpenDocument[] = rows.map((r) => {
    const twin = facts.get(r.id)
    const own = r.totalHalalas - r.paidHalalas - r.creditAppliedHalalas
    return {
      entryId: twin?.moveId ?? null,
      residual: twin?.residualHalalas === null || twin?.residualHalalas === undefined ? own : Math.min(own, twin.residualHalalas),
    }
  })
  const entries = documents.flatMap((d) => (d.entryId ? [d.entryId] : []))
  return {
    partnerType: 'customer',
    partner,
    legacyPartnerId: rows[0]?.customerId ?? null,
    documents,
    counterpart: await documentReceivable(tx, principal.orgId, 'invoice', rows[0]!.id),
    matchAgainst: async (lineId) => {
      await matchLineAgainstEntries(tx, principal, lineId, entries)
    },
    ref: rows.map((r) => r.code).join(', ').slice(0, 200),
  }
}

/** The open bills a vendor payment pays, locked, oldest id first. */
async function openBills(
  tx: Tx,
  principal: Principal,
  named: ResolvedPartner | null,
  input: RegisterPaymentBody,
  billIds: readonly string[],
): Promise<PaymentSelection> {
  const rows = await tx
    .select()
    .from(supplierBills)
    .where(and(inArray(supplierBills.id, [...billIds]), isNull(supplierBills.deletedAt)))
    .orderBy(supplierBills.id)
    .for('update')
  if (rows.length !== billIds.length) throw notFound('Bill')
  if (rows.some((r) => !PAYABLE_BILL.includes(r.status))) {
    throw refuse('Only a posted bill with something left to pay can be paid.', 'لا تُدفع إلا فاتورة مورد مرحّلة عليها مبلغ مستحق.', 'billIds')
  }
  if (new Set(rows.map((r) => r.supplierId ?? '')).size > 1) throw refuse(SAME_PARTNER_EN, SAME_PARTNER_AR)
  const partners = await Promise.all(rows.map((r) => partnerFor(tx, { orgId: principal.orgId, supplierId: r.supplierId })))
  const partner = samePartner(named, partners, input.partnerId)
  const documents: OpenDocument[] = []
  for (const r of rows) {
    const entryId = await postedEntryIdOf(tx, 'supplier_bill', r.id)
    const twin = entryId ? (await entryResidualsOf(tx, principal.orgId, [entryId])).get(entryId) : undefined
    const own = r.grossHalalas - r.paidHalalas
    documents.push({ entryId, residual: twin === undefined ? own : Math.min(own, twin) })
  }
  return {
    partnerType: 'supplier',
    partner,
    legacyPartnerId: rows[0]?.supplierId ?? null,
    documents,
    counterpart: await documentPayable(tx, principal.orgId, rows[0]!.supplierId, 'supplier_bill', rows[0]!.id),
    matchAgainst: async (lineId) => {
      for (const r of rows) await matchBillPayment(tx, principal, r, lineId)
    },
    ref: rows.map((r) => r.code).join(', ').slice(0, 200),
  }
}

async function register(tx: Tx, principal: Principal, input: RegisterPaymentBody) {
  const named = input.partnerId ? await partnerFor(tx, { orgId: principal.orgId, partnerId: input.partnerId }) : null
  if (input.partnerId && !named) throw notFound('Partner')
  const paymentDate = input.paymentDate ?? new Date().toISOString().slice(0, 10)
  const invoiceIds = [...new Set(input.invoiceIds ?? [])]
  const billIds = [...new Set(input.billIds ?? [])]

  const onAccountType: 'customer' | 'supplier' = input.paymentType === 'inbound' ? 'customer' : 'supplier'
  const selection: PaymentSelection = invoiceIds.length
    ? await openInvoices(tx, principal, named, input, invoiceIds)
    : billIds.length
      ? await openBills(tx, principal, named, input, billIds)
      : {
          partnerType: onAccountType,
          partner: named,
          legacyPartnerId: null,
          documents: [],
          counterpart: onAccountType === 'customer' ? receivableTarget(named) : payableTarget(named),
          matchAgainst: null,
          ref: null,
        }
  const { partnerType, partner, legacyPartnerId, documents, counterpart, matchAgainst, ref } = selection

  const open = documents.reduce((sum, d) => sum + Math.max(0, d.residual), 0)
  if (documents.length && open <= 0) {
    throw refuse('These documents have nothing left to pay.', 'لا يوجد مبلغ مستحق على هذه المستندات.', 'amountHalalas')
  }
  const amount = input.amountHalalas ?? open
  if (!amount || amount <= 0) {
    throw refuse('Enter the amount of an on-account payment.', 'أدخل مبلغ الدفعة على الحساب.', 'amountHalalas')
  }

  const paymentId = ulid()
  const linePartnerId = partner?.id ?? legacyPartnerId
  const label = ref ? `Payment ${ref}` : 'Payment on account'
  const recorded = await recordAccountPayment(tx, principal, {
    id: paymentId,
    paymentType: input.paymentType,
    partnerType,
    partnerRowId: partner?.id ?? null,
    linePartnerId,
    method: input.method ?? 'Cash',
    journalId: input.journalId ?? null,
    paymentMethodLineId: input.paymentMethodLineId ?? null,
    amountHalalas: amount,
    paymentDate,
    memo: input.memo ?? null,
    reference: input.reference ?? null,
    counterpart,
    posting: {
      source: 'account_payment',
      sourceId: paymentId,
      ref,
      narration: input.memo ? `${label}: ${input.memo}`.slice(0, 500) : label,
      name: label.slice(0, 200),
    },
    source: 'register_payment',
    sourceId: null,
  })
  const entries = documents.flatMap((d) => (d.entryId ? [d.entryId] : []))
  const residualsBefore = await entryResidualsOf(tx, principal.orgId, entries)
  if (matchAgainst) await matchAgainst(recorded.counterpartLineId)
  /* What matching settled on each document is its residual's fall. */
  const residualsAfter = await entryResidualsOf(tx, principal.orgId, entries)
  for (const entryId of entries) {
    const before = residualsBefore.get(entryId)
    const after = residualsAfter.get(entryId)
    const settled = before === undefined || after === undefined ? 0 : Math.abs(before) - Math.abs(after)
    await mirrorSettlementOfEntry(tx, principal, entryId, Math.max(0, settled))
  }
  return { paymentId, amount, open }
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
      once(tx, request, { principal, endpoint: 'POST /accounting/payments', status: 201, key }, async () => {
        const done = await register(tx, principal, parsed.data)
        const presented = await presentPayment(tx, principal, done.paymentId)
        await writeAudit(tx, {
          actor: principal,
          action: 'pay',
          entity: 'account_payment',
          entityId: done.paymentId,
          after: presented,
          ...metaOf(request),
        })
        return presented
      }),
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
      once(tx, request, { principal, endpoint: 'POST /accounting/payments/:id/cancel', status: 200, key }, async () => {
        const [payment] = await tx
          .select()
          .from(accountPayments)
          .where(and(eq(accountPayments.id, id), isNull(accountPayments.deletedAt)))
          .for('update')
          .limit(1)
        if (!payment) throw notFound('Payment')
        const before = await presentPayment(tx, principal, payment.id)
        await cancelAccountPayment(tx, principal, payment)
        const after = await presentPayment(tx, principal, payment.id)
        await writeAudit(tx, {
          actor: principal,
          action: 'cancel',
          entity: 'account_payment',
          entityId: payment.id,
          before,
          after,
          ...metaOf(request),
        })
        return after
      }),
    )
    return result.body
  })
}
