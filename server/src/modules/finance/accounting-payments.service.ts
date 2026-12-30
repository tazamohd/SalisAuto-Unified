/** Accounting payments rules (F1-07): the Register Payment wizard — which
 *  documents a payment pays, its partner, its amount, posting it and matching
 *  it oldest due first — and cancelling a payment.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route, inside the idempotency `once`). Queries made here directly live in
 *  `accounting-payments.repository.ts`; posting, matching and mirroring are
 *  the accounting layer's. The `accounting` grant and the impersonation check
 *  are the route's. The payment is presented through the `accountPayments`
 *  collection, which the route owns and hands in as `PresentPayment`, because
 *  the audit row records the payment as presented.
 */
import { ulid } from 'ulid'
import {
  INVOICE_PAYABLE_STATUSES,
  type AccountRole,
  type InvoiceStatus,
  type RegisterPaymentBody,
} from '@salis/contract'
import { cancelAccountPayment, entryResidualsOf, mirrorSettlementOfEntry, recordAccountPayment } from '../../accounting/account-payments'
import {
  documentPayable,
  documentReceivable,
  partnerFor,
  payableTarget,
  receivableTarget,
  type ResolvedPartner,
} from '../../accounting/accounts'
import { moveFactsOf } from '../../accounting/document-postings'
import { postedEntryIdOf } from '../../accounting/posting'
import { matchLineAgainstEntries } from '../../accounting/reconcile'
import { writeAudit } from '../../audit/audit'
import { orgDay } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { ApiError, notFound } from '../../http/errors'
import { matchBillPayment } from '../payables/payables.service'
import * as repo from './accounting-payments.repository'
import type { PaymentRow } from './accounting-payments.repository'

export type { PaymentRow } from './accounting-payments.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** Presents a payment row as the `accountPayments` collection does; throws
 *  404 when there is no row. Handed in by the route, which owns `presentRow`. */
export type PresentPayment = (tx: Tx, row: PaymentRow | undefined) => Promise<unknown>

function refuse(en: string, ar: string, field?: string): ApiError {
  return new ApiError('rule_violated', en, { messages: { en, ar }, ...(field ? { field } : {}) })
}

const PAYABLE_BILL = ['posted', 'partially_paid']

interface OpenDocument {
  entryId: string | null
  residual: number
}

async function presentPayment(tx: Tx, id: string, present: PresentPayment) {
  return present(tx, await repo.findPayment(tx, id))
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
  const rows = await repo.lockInvoices(tx, invoiceIds)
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
  const rows = await repo.lockBills(tx, billIds)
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
  const paymentDate = input.paymentDate ?? (await orgDay(tx, principal.orgId))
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

/** Registers a wizard payment, audits it as presented, and returns it. */
export async function registerPayment(
  tx: Tx,
  principal: Principal,
  input: RegisterPaymentBody,
  present: PresentPayment,
  meta: AuditMeta = {},
): Promise<unknown> {
  const done = await register(tx, principal, input)
  const presented = await presentPayment(tx, done.paymentId, present)
  await writeAudit(tx, {
    actor: principal,
    action: 'pay',
    entity: 'account_payment',
    entityId: done.paymentId,
    after: presented,
    ...meta,
  })
  return presented
}

/** Cancels a payment: undoes its matches, reverses its entry with a mirror
 *  entry and marks it `canceled`; audits it before and after, as presented. */
export async function cancelPayment(
  tx: Tx,
  principal: Principal,
  id: string,
  present: PresentPayment,
  meta: AuditMeta = {},
): Promise<unknown> {
  const payment = await repo.lockLivePayment(tx, id)
  if (!payment) throw notFound('Payment')
  const before = await presentPayment(tx, payment.id, present)
  await cancelAccountPayment(tx, principal, payment)
  const after = await presentPayment(tx, payment.id, present)
  await writeAudit(tx, {
    actor: principal,
    action: 'cancel',
    entity: 'account_payment',
    entityId: payment.id,
    before,
    after,
    ...meta,
  })
  return after
}
