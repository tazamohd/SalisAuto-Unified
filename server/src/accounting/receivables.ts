/** Money moving against an invoice: a payment received, a credit note raised,
 *  a refund paid out — each one a status change, a document and a ledger
 *  posting, in the same transaction.
 *
 *  Extracted from `routes/invoices.ts` so that a counter payment and a card
 *  payment captured from a gateway webhook are recorded by *the same function*:
 *  the same balance check, the same receipt, the same `Dr cash / Cr
 *  receivables` posting. Two copies of that would drift, and the drift would
 *  show up as a trial balance that is right for one payment method only.
 */
import { eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { checkPayment } from '@salis/contract/rules'
import { invoices, payments, receipts } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { notFound, ruleViolated } from '../http/errors'
import { ACCOUNT, postJournalEntry } from './posting'

export type InvoiceRow = typeof invoices.$inferSelect
export type PaymentRow = typeof payments.$inferSelect

/** What is still owed on an invoice. An issued invoice is immutable, so a
 *  credit note reduces what is owed rather than the invoice's total. */
export function balanceOf(invoice: Pick<InvoiceRow, 'totalHalalas' | 'paidHalalas' | 'creditedHalalas'>): number {
  return invoice.totalHalalas - invoice.creditedHalalas - invoice.paidHalalas
}

/** The status an issued invoice's figures imply. Draft and cancelled invoices
 *  are not money-bearing and keep their own status. */
export function settledStatus(
  invoice: Pick<InvoiceRow, 'status' | 'totalHalalas' | 'paidHalalas' | 'creditedHalalas'>,
): string {
  if (invoice.status === 'draft' || invoice.status === 'cancelled') return invoice.status
  const owed = balanceOf(invoice)
  if (invoice.paidHalalas <= 0) {
    if (invoice.creditedHalalas >= invoice.totalHalalas) return 'credited'
    /* Nothing paid and something still owed: back to its issued state. An
     * `overdue` invoice stays overdue — that is a date fact, not a money one. */
    return invoice.status === 'overdue' ? 'overdue' : 'issued'
  }
  return owed <= 0 ? 'paid' : 'partial'
}

export interface PaymentInput {
  amountHalalas: number
  method: string
  reference?: string | null
  paidOn?: string
  note?: string | null
}

/** Records a payment against a **locked** invoice row.
 *
 *  The caller must have read `invoice` with `FOR UPDATE` in this transaction:
 *  that lock is what makes two simultaneous payments safe — the second waits,
 *  then re-reads a balance that already includes the first.
 *
 *  Writes the `payments` row, moves `paid_halalas` and the status, issues the
 *  receipt and posts DF-001's `Dr cash / Cr receivables` — revenue is untouched,
 *  because it was recognised when the invoice was issued.
 *
 *  No `alreadyPosted` guard here: `paymentId` is minted below and so cannot
 *  already be posted. Replays are stopped upstream — by the `Idempotency-Key`
 *  on the counter route, and by the locked `gateway_payments` state transition
 *  on the gateway path.
 */
export async function recordInvoicePayment(
  tx: Tx,
  principal: Principal,
  invoice: InvoiceRow,
  input: PaymentInput,
): Promise<{ payment: PaymentRow; invoice: InvoiceRow | undefined }> {
  const failure = checkPayment({
    amountHalalas: input.amountHalalas,
    balanceHalalas: balanceOf(invoice),
    invoiceStatus: invoice.status,
  })
  if (failure) throw ruleViolated(failure.message, failure.field)

  const paymentId = ulid()
  const paidOn = input.paidOn ?? new Date().toISOString().slice(0, 10)
  const [payment] = await tx
    .insert(payments)
    .values({
      id: paymentId,
      orgId: principal.orgId,
      branchId: principal.branchId,
      invoiceId: invoice.id,
      paidOn,
      method: input.method,
      methodAr: null,
      reference: input.reference ?? null,
      amountHalalas: input.amountHalalas,
      note: input.note ?? null,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .returning()
  if (!payment) throw notFound('Payment')

  const paid = invoice.paidHalalas + input.amountHalalas
  const [updated] = await tx
    .update(invoices)
    .set({
      paidHalalas: paid,
      status: settledStatus({ ...invoice, paidHalalas: paid }),
      updatedBy: principal.userId,
    })
    .where(eq(invoices.id, invoice.id))
    .returning()

  await tx.insert(receipts).values({
    id: ulid(),
    orgId: principal.orgId,
    branchId: principal.branchId,
    code: await nextReceiptCode(tx),
    receiptDate: paidOn,
    customerName: invoice.customerName,
    invoiceCode: invoice.code,
    method: input.method,
    amountHalalas: input.amountHalalas,
    status: 'cleared',
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })

  await postJournalEntry(tx, principal, {
    entryDate: paidOn,
    ref: invoice.code,
    narration: `Payment received against ${invoice.code}`,
    source: 'payment',
    sourceId: paymentId,
    lines: [
      { accountCode: ACCOUNT.cash, debitHalalas: input.amountHalalas },
      { accountCode: ACCOUNT.accountsReceivable, creditHalalas: input.amountHalalas },
    ],
  })

  return { payment, invoice: updated }
}

/** The VAT share of a gross amount, in the invoice's own proportion.
 *  Rounded half-up to the halala; a full credit returns exactly the invoice's
 *  VAT so a fully credited invoice nets to zero on the VAT return. */
export function taxShareOf(invoice: Pick<InvoiceRow, 'totalHalalas' | 'taxHalalas'>, grossHalalas: number): number {
  if (invoice.totalHalalas <= 0) return 0
  if (grossHalalas === invoice.totalHalalas) return invoice.taxHalalas
  return Math.round((grossHalalas * invoice.taxHalalas) / invoice.totalHalalas)
}

/** Posts a credit note: revenue and output VAT reversed, the receivable
 *  reduced. `Dr revenue (net) · Dr VAT payable (tax) · Cr receivables (gross)`
 *  — the mirror of the issue posting in `routes/invoices.ts`. */
export async function postCreditNote(
  tx: Tx,
  principal: Principal,
  input: { creditNoteId: string; code: string; invoiceCode: string; grossHalalas: number; taxHalalas: number },
): Promise<string> {
  return postJournalEntry(tx, principal, {
    entryDate: new Date().toISOString().slice(0, 10),
    ref: input.code,
    narration: `Credit note ${input.code} against ${input.invoiceCode}`,
    source: 'credit_note',
    sourceId: input.creditNoteId,
    lines: [
      { accountCode: ACCOUNT.revenue, debitHalalas: input.grossHalalas - input.taxHalalas },
      { accountCode: ACCOUNT.vatPayable, debitHalalas: input.taxHalalas },
      { accountCode: ACCOUNT.accountsReceivable, creditHalalas: input.grossHalalas },
    ],
  })
}

/** Posts a refund paid out: `Dr receivables · Cr cash`, the reverse of a
 *  payment. Posted only once the gateway has confirmed the refund. */
export async function postRefund(
  tx: Tx,
  principal: Principal,
  input: { creditNoteId: string; code: string; invoiceCode: string; amountHalalas: number },
): Promise<string> {
  return postJournalEntry(tx, principal, {
    entryDate: new Date().toISOString().slice(0, 10),
    ref: input.code,
    narration: `Refund for ${input.code} against ${input.invoiceCode}`,
    source: 'refund',
    sourceId: input.creditNoteId,
    lines: [
      { accountCode: ACCOUNT.accountsReceivable, debitHalalas: input.amountHalalas },
      { accountCode: ACCOUNT.cash, creditHalalas: input.amountHalalas },
    ],
  })
}

/** Per-organization sequential receipt numbers, counted under RLS. */
export async function nextReceiptCode(tx: Tx): Promise<string> {
  const [row] = await tx.select({ value: sql<number>`count(*)::int` }).from(receipts)
  const year = new Date().getUTCFullYear()
  return `RCP-${year}-${String((row?.value ?? 0) + 1).padStart(4, '0')}`
}
