/** Invoicing: invoices, their lines and payments, receipts.
 *
 *  Part of `COLLECTIONS` (`registry/collections.ts`), which spreads these in
 *  place, so the order below is the order of the final list. */
import { invoiceHoldsJobCard, isCorporateCustomerKind } from '@salis/contract'
import { isInvoiceOverdue } from '@salis/contract/rules'
import { inArray } from 'drizzle-orm'
import * as s from '../../db/schema'
import { dayInZone, orgTimeZoneForCaller, scopeOf } from '../../db/org-timezone'
import { zatcaShareable as zatcaQrVisible } from '../../zatca/share'
import { NO_MOVE, moveFactsOf, type MoveFacts } from '../../accounting/document-postings'
import { count, dateGB, dateUS, meta, sarNumber, sarString } from '../../present'
import { matchedPaymentsOf, type MatchedPayment } from './payments'
import type { Tx } from '../../db/tenant'
import { define, type CollectionDef, type DbRow } from '../types'

/** A corporate, insurer or fleet customer an invoice is open on (finance F1-07, D1). */
interface AccountCustomer {
  name: string
  nameAr: string | null
}

/** The reasons stored with a rejection (`zatca_messages`), and only those: a
 *  cleared invoice's warnings are not a refusal. */
function rejectionReasons(row: DbRow): string[] {
  if (row.zatcaStatus !== 'rejected') return []
  const errors = (row.zatcaMessages as { errors?: unknown } | null)?.errors
  return Array.isArray(errors) ? errors.filter((e): e is string => typeof e === 'string') : []
}

/** What a page of invoices needs beyond its own rows: today on the
 *  organization's calendar, for the one overdue rule, and the code of the
 *  invoice each flagged duplicate repeats (`drizzle/0184`). A platform operator's
 *  page holds several organizations, so each row is judged by its own.
 *
 *  A duplicate is reported only while both it and the kept invoice still bill
 *  the job, and only to staff: to the customer it is one more bill, and why the
 *  workshop raised it twice is the workshop's business. ZATCA's reasons for a
 *  rejection stay with staff for the same reason. */
async function lateAndDuplicateFacts(
  tx: Tx,
  rows: readonly DbRow[],
): Promise<(row: DbRow) => { overdue: boolean; duplicateOfCode: string | null; zatcaErrors: string[] }> {
  if (rows.length === 0) return () => ({ overdue: false, duplicateOfCode: null, zatcaErrors: [] })
  const scope = await scopeOf(tx)
  const now = new Date()
  const todayOf = new Map<string, string>()
  for (const orgId of new Set(rows.map((row) => String(row.orgId)))) {
    todayOf.set(orgId, dayInZone(await orgTimeZoneForCaller(tx, { orgId, scope }), now))
  }

  const live = scope === 'self' ? [] : rows.filter((row) => row.jobCardDuplicateOf && invoiceHoldsJobCard(String(row.status)))
  const keptIds = [...new Set(live.map((row) => String(row.jobCardDuplicateOf)))]
  const kept = keptIds.length
    ? await tx
        .select({ id: s.invoices.id, code: s.invoices.code, status: s.invoices.status })
        .from(s.invoices)
        .where(inArray(s.invoices.id, keptIds))
    : []
  const keptCode = new Map(kept.filter((row) => invoiceHoldsJobCard(row.status)).map((row) => [row.id, row.code]))
  const flagged = new Set(live.map((row) => row.id))

  return (row) => ({
    overdue: isInvoiceOverdue({
      dueDate: typeof row.dueDate === 'string' ? row.dueDate : null,
      status: String(row.status),
      today: todayOf.get(String(row.orgId))!,
    }),
    duplicateOfCode: flagged.has(row.id) ? (keptCode.get(String(row.jobCardDuplicateOf)) ?? null) : null,
    zatcaErrors: scope === 'self' ? [] : rejectionReasons(row),
  })
}

export const INVOICING_COLLECTIONS: readonly CollectionDef[] = [
  /* ------------------------------------------------------------- invoicing */
  define({
    key: 'invoices',
    path: 'invoices',
    table: s.invoices,
    module: 'invoices',
    entity: 'invoice',
    search: ['code', 'customerName'],
    sortable: ['code', 'customerName', 'dueDate', 'totalHalalas', 'status', 'createdAt'],
    filterable: ['status', 'customerId', 'jobCardId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'code',
    /* Finance F1-06: the invoice's move (`out_invoice`), its payment state and
     * its residual, from the entry's mutable twin. One query per page; an
     * invoice with no posted entry has none. */
    augment: async (tx, rows) => {
      const facts = await moveFactsOf(
        tx,
        'invoice',
        rows.map((row) => String(row.id)),
      )
      /* Finance F1-07: the payments matched against each move, and whether a
       * still-open invoice is the account of a corporate, insurer or fleet
       * customer (released on account at the gate, D1). */
      const matched = await matchedPaymentsOf(
        tx,
        [...facts.values()].flatMap((f) => (f.moveId ? [f.moveId] : [])),
      )
      const customerIds = [...new Set(rows.flatMap((row) => (typeof row.customerId === 'string' ? [row.customerId] : [])))]
      const accountCustomers = new Map(
        customerIds.length
          ? (
              await tx
                .select({ customerId: s.partners.customerId, kind: s.partners.customerKind, name: s.partners.name, nameAr: s.partners.nameAr })
                .from(s.partners)
                .where(inArray(s.partners.customerId, customerIds))
            )
              .filter((p) => isCorporateCustomerKind(p.kind))
              .map((p) => [String(p.customerId), { name: p.name, nameAr: p.nameAr ?? null }] as const)
          : [],
      )
      const lateAndDuplicate = await lateAndDuplicateFacts(tx, rows)
      return rows.map((row) => {
        const move = facts.get(String(row.id)) ?? NO_MOVE
        return {
          ...row,
          ...lateAndDuplicate(row),
          move,
          matchedPayments: move.moveId ? (matched.get(move.moveId) ?? []) : [],
          onAccountCustomer: typeof row.customerId === 'string' ? (accountCustomers.get(row.customerId) ?? null) : null,
        }
      })
    },
    present: (row) => ({
      ...meta(row),
      id: row.code,
      moveId: (row as { move?: MoveFacts }).move?.moveId ?? null,
      matchedPayments: (row as { matchedPayments?: MatchedPayment[] }).matchedPayments ?? [],
      onAccount:
        Boolean((row as { onAccountCustomer?: AccountCustomer | null }).onAccountCustomer) &&
        !['paid', 'draft', 'cancelled', 'credited'].includes(String(row.status)) &&
        !['paid', 'in_payment', 'reversed'].includes(String((row as { move?: MoveFacts }).move?.paymentState ?? '')),
      /* The account the vehicle is released on (D1): the partner's name in both
       * languages, for the delivery desk. */
      onAccountPartnerName: (row as { onAccountCustomer?: AccountCustomer | null }).onAccountCustomer?.name ?? null,
      onAccountPartnerNameAr: (row as { onAccountCustomer?: AccountCustomer | null }).onAccountCustomer?.nameAr ?? null,
      paymentState: (row as { move?: MoveFacts }).move?.paymentState ?? null,
      residualHalalas: (row as { move?: MoveFacts }).move?.residualHalalas ?? null,
      cust: row.customerName,
      /* Finance F1-07: the billed customer, so the Register Payment wizard can
       * offer a partner's open invoices. */
      customerId: row.customerId ?? null,
      amount: sarString(row.totalHalalas),
      due: dateUS(row.dueDate),
      /* The due date itself, as the calendar day it is.
       *
       *  `due` above is that day already drawn for an English reader, and
       *  a screen cannot ask a question about a display string. This is the
       *  one overdue rule's input: whether an invoice is late is a fact
       *  about a date, and the date has to be on the wire as a date. */
      dueDate: row.dueDate,
      status: row.status,
      overdue: (row as { overdue?: boolean }).overdue ?? row.status === 'overdue',
      duplicateOf: (row as { duplicateOfCode?: string | null }).duplicateOfCode ?? null,
      subtotalHalalas: count(row.subtotalHalalas),
      taxHalalas: count(row.taxHalalas),
      discountHalalas: count(row.discountHalalas),
      totalHalalas: count(row.totalHalalas),
      paidHalalas: count(row.paidHalalas),
      /* Issued credit notes (`drizzle/0032`): the total credited, and the part
       * of it that reduced the receivable. The balance is net of the latter —
       * the rest of a credit was already paid and is refundable instead. A
       * cancelled invoice is owed by nobody, whatever its total was. */
      creditedHalalas: count(row.creditedHalalas),
      creditAppliedHalalas: count(row.creditAppliedHalalas),
      balanceHalalas:
        row.status === 'cancelled'
          ? 0
          : count(row.totalHalalas) - count(row.paidHalalas) - count(row.creditAppliedHalalas),
      issuedAt: row.issuedAt ? new Date(row.issuedAt).toISOString() : null,
      /* ZATCA Phase 2: a standard invoice is not shareable until cleared, so
       * its QR is withheld while it is pending clearance or was rejected. */
      qrCode: zatcaQrVisible(row) ? row.qrCode : null,
      zatcaStatus: row.zatcaStatus ?? null,
      zatcaErrors: (row as { zatcaErrors?: string[] }).zatcaErrors ?? [],
      zatcaProfile: row.zatcaProfile ?? null,
      zatcaUuid: row.zatcaUuid ?? null,
      icv: row.icv ?? null,
      jobCardId: row.jobCardId ?? null,
      /* The estimate this was raised from (DF-007), so a screen can walk the
       * chain back without a second lookup. */
      estimateId: row.estimateId ?? null,
      /* The buyer's VAT number was already on the wire; the seller's was not,
       * so no screen could show the real registration a document was actually
       * issued under — only a literal a screen hardcoded. Null until issued:
       * `POST /invoices/:id/issue` is what captures it, from the organization,
       * onto the row. */
      buyerVatNumber: row.buyerVatNumber ?? null,
      buyerAddress: row.buyerAddress ?? null,
      sellerVatNumber: row.sellerVatNumber ?? null,
    }),
  }),

  define({
    key: 'invoiceLines',
    path: 'invoice-lines',
    table: s.invoiceLines,
    module: 'invoices',
    entity: 'invoice_line',
    search: ['description', 'partSku'],
    sortable: ['sort', 'createdAt'],
    filterable: ['invoiceId', 'kind'],
    defaultSort: { column: 'sort', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      desc: row.description,
      ar: row.descriptionAr ?? '',
      kind: row.kind,
      qty: row.qty,
      unit: sarNumber(row.unitPriceHalalas),
      part: row.partSku ?? '',
      unitPriceHalalas: count(row.unitPriceHalalas),
      invoiceId: row.invoiceId,
      /* Finance F1-06: the line's tax and income-account override (null = the
       * defaults). */
      taxId: row.taxId ?? null,
      incomeAccountId: row.incomeAccountId ?? null,
    }),
  }),

  define({
    key: 'invoicePayments',
    path: 'payments',
    table: s.payments,
    module: 'payments',
    entity: 'payment',
    search: ['reference', 'method'],
    sortable: ['paidOn', 'amountHalalas', 'createdAt'],
    filterable: ['invoiceId', 'method'],
    defaultSort: { column: 'paidOn', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      date: dateGB(row.paidOn),
      method: row.method,
      ar_method: row.methodAr ?? '',
      ref: row.reference ?? '',
      amount: sarNumber(row.amountHalalas),
      amountHalalas: count(row.amountHalalas),
      invoiceId: row.invoiceId,
    }),
  }),

  define({
    key: 'receipts',
    path: 'receipts',
    table: s.receipts,
    module: 'payments',
    entity: 'receipt',
    search: ['code', 'customerName', 'invoiceCode'],
    sortable: ['code', 'receiptDate', 'amountHalalas', 'createdAt'],
    filterable: ['status', 'method'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'code',
    present: (row) => ({
      ...meta(row),
      id: row.code,
      date: dateUS(row.receiptDate),
      customer: row.customerName,
      invoice: row.invoiceCode ?? '',
      method: row.method,
      amount: sarString(row.amountHalalas),
      status: row.status,
      amountHalalas: count(row.amountHalalas),
    }),
  }),
]
