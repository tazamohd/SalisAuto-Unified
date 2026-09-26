/** What an issued credit note does to the books: it reduces its invoice's
 *  receivable (or, for the part already paid, becomes a refund the workshop
 *  owes), moves the invoice's credited figures and status, and reverses the
 *  invoice's posting in proportion.
 *
 *  One function, two callers, so the effect is identical whenever it happens:
 *
 *   - `POST /credit-notes/:id/issue` applies it at issue for a note that is
 *     a tax document the moment it is issued — every note of an org not
 *     onboarded to ZATCA Phase 2, and every simplified (B2C) note;
 *   - the ZATCA queue (`zatca/service.ts`) applies it when ZATCA clears (or,
 *     with clearance switched off, reports) a **standard** (B2B) note. Until
 *     then a standard note is signed and chained but is not a tax document,
 *     so it moves no money — exactly as a standard invoice posts nothing
 *     until it is cleared. A rejected standard note never applies.
 *
 *  The applied/refundable split is decided HERE, at the moment the credit
 *  takes effect, from the invoice's payments at that moment — a payment that
 *  arrived while the note awaited clearance is correctly treated as paid.
 *
 *  Idempotent: the journal entry is keyed on the note (`alreadyPosted`), and a
 *  second call is a no-op. The caller must hold the invoice row FOR UPDATE
 *  (lock order: invoice → credit_note → chart_of_accounts → JE sequence;
 *  `db/document-sequences.ts`). */
import { applyCreditToInvoice } from '@salis/contract/rules'
import { eq } from 'drizzle-orm'
import { ulid } from 'ulid'
import { writeAudit, type AuditInput } from '../audit/audit'
import { chartOfAccounts, creditNotes, invoices } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { assertTransition } from '../writers'
import { ACCOUNT, alreadyPosted, postJournalEntry } from './posting'

type InvoiceRow = typeof invoices.$inferSelect
type CreditNoteRow = typeof creditNotes.$inferSelect

/** Customer Refunds Payable. 2300, not 2200: 2200 is Salaries Payable. */
export const CUSTOMER_REFUNDS_ACCOUNT = {
  code: '2300',
  name: 'Customer Refunds Payable',
  type: 'Liabilities',
} as const

/** Makes sure the organization has account 2300. The chart of accounts exists
 *  only because the seed writes it — after migrations run — so it is created
 *  on first need, org-level, in the caller's transaction. A concurrent first
 *  use or a pre-existing row is a no-op; a soft-deleted 2300 conflicts too,
 *  and `postJournalEntry` then refuses — fail closed, which is right for an
 *  account someone deliberately retired. */
export async function ensureCustomerRefundsAccount(tx: Tx, principal: Principal): Promise<void> {
  await tx
    .insert(chartOfAccounts)
    .values({
      id: ulid(),
      orgId: principal.orgId,
      branchId: null,
      code: CUSTOMER_REFUNDS_ACCOUNT.code,
      name: CUSTOMER_REFUNDS_ACCOUNT.name,
      type: CUSTOMER_REFUNDS_ACCOUNT.type,
      balanceHalalas: 0,
      childrenCount: 0,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .onConflictDoNothing({ target: [chartOfAccounts.orgId, chartOfAccounts.code] })
}

export interface CreditEffects {
  invoice: InvoiceRow
  note: CreditNoteRow
  applied: boolean
}

/** Applies an issued credit note to its (locked) invoice and the ledger. */
export async function applyCreditNoteEffects(
  tx: Tx,
  principal: Principal,
  args: {
    invoice: InvoiceRow
    note: CreditNoteRow
    /** Request metadata for the audit row; omitted when the queue applies. */
    meta?: Pick<AuditInput, 'requestId' | 'ip' | 'userAgent'>
    source?: AuditInput['source']
  },
): Promise<CreditEffects> {
  const { invoice, note } = args
  if (await alreadyPosted(tx, 'credit_note', note.id)) return { invoice, note, applied: false }

  const settle = applyCreditToInvoice({
    status: invoice.status,
    totalHalalas: invoice.totalHalalas,
    paidHalalas: invoice.paidHalalas,
    creditedHalalas: invoice.creditedHalalas,
    creditAppliedHalalas: invoice.creditAppliedHalalas,
    creditTotalHalalas: note.totalHalalas,
  })
  if (settle.nextStatus !== invoice.status) {
    assertTransition('invoice', invoice.status, settle.nextStatus)
  }

  const [noteAfter] = await tx
    .update(creditNotes)
    .set({
      appliedToReceivableHalalas: settle.appliedHalalas,
      refundableHalalas: settle.refundableHalalas,
      updatedBy: principal.userId,
    })
    .where(eq(creditNotes.id, note.id))
    .returning()
  const [invoiceAfter] = await tx
    .update(invoices)
    .set({
      creditedHalalas: settle.creditedHalalas,
      creditAppliedHalalas: settle.creditAppliedHalalas,
      status: settle.nextStatus,
      updatedBy: principal.userId,
    })
    .where(eq(invoices.id, invoice.id))
    .returning()
  if (!noteAfter || !invoiceAfter) throw new Error('credit effects: the note or its invoice vanished under lock')

  /* The reversal of the invoice's own posting, in proportion: Dr revenue for
   * the net credited and Dr VAT payable for the VAT reversed, against Cr
   * receivables for the part that reduced what the customer owed and Cr
   * Customer Refunds Payable for the part already paid, now owed back. A zero
   * line is dropped by postJournalEntry. Dated at the note's tax point. */
  if (settle.refundableHalalas > 0) await ensureCustomerRefundsAccount(tx, principal)
  const issuedOn = note.issuedAt ? new Date(note.issuedAt) : new Date()
  await postJournalEntry(tx, principal, {
    entryDate: issuedOn.toISOString().slice(0, 10),
    ref: note.code,
    narration: `Credit note ${note.code} against ${invoice.code}`,
    source: 'credit_note',
    sourceId: note.id,
    lines: [
      { accountCode: ACCOUNT.revenue, debitHalalas: note.totalHalalas - note.taxHalalas },
      { accountCode: ACCOUNT.vatPayable, debitHalalas: note.taxHalalas },
      { accountCode: ACCOUNT.accountsReceivable, creditHalalas: settle.appliedHalalas },
      { accountCode: CUSTOMER_REFUNDS_ACCOUNT.code, creditHalalas: settle.refundableHalalas },
    ],
  })

  await writeAudit(tx, {
    actor: { ...principal, orgId: invoice.orgId, branchId: invoice.branchId },
    action: 'transition',
    entity: 'invoice',
    entityId: invoice.id,
    before: {
      status: invoice.status,
      creditedHalalas: invoice.creditedHalalas,
      creditAppliedHalalas: invoice.creditAppliedHalalas,
    },
    after: {
      status: invoiceAfter.status,
      creditedHalalas: invoiceAfter.creditedHalalas,
      creditAppliedHalalas: invoiceAfter.creditAppliedHalalas,
    },
    reason: `credit note ${note.code}`,
    ...(args.source ? { source: args.source } : {}),
    ...(args.meta ?? {}),
  })
  return { invoice: invoiceAfter, note: noteAfter, applied: true }
}
