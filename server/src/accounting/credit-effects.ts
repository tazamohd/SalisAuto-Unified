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
 *  (lock order: invoice → credit_note → chart_of_accounts → the INV journal
 *  sequence; `db/document-sequences.ts`). Posted in the INV journal, the
 *  invoice's own (Odoo posts a credit note in its invoice's sales journal). */
import { applyCreditToInvoice } from '@salis/contract/rules'
import { eq } from 'drizzle-orm'
import { writeAudit, type AuditInput } from '../audit/audit'
import { reverseForCreditNote } from '../modules/commissions/commissions.service'
import { creditNotes, debitNotes, invoices } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { assertTransition } from '../writers/writers'
import { alreadyPosted, postJournalEntry, postedEntryIdOf } from './posting'
import { documentReceivable, partnerIdFor } from './accounts'
import { creditNoteLinesForPosting, documentIncomeLines, syncPaymentState } from './document-postings'
import { matchEntryAgainstEntries } from './reconcile'

type InvoiceRow = typeof invoices.$inferSelect
type CreditNoteRow = typeof creditNotes.$inferSelect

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
  const issuedOn = note.issuedAt ? new Date(note.issuedAt) : new Date()
  /* F1-05: the partner's id, and the receivable the invoice's issue debited. */
  const partnerId = await partnerIdFor(tx, { orgId: invoice.orgId, customerId: note.customerId ?? invoice.customerId })
  const receivable = await documentReceivable(tx, invoice.orgId, 'invoice', invoice.id)
  const invoiceEntryId = await postedEntryIdOf(tx, 'invoice', invoice.id)
  const noteEntryId = await postJournalEntry(tx, principal, {
    journal: 'INV',
    entryDate: issuedOn.toISOString().slice(0, 10),
    ref: note.code,
    narration: `Credit note ${note.code} against ${invoice.code}`,
    source: 'credit_note',
    sourceId: note.id,
    /* F1-04: a customer credit note (Odoo `out_refund`) naming the invoice's
     * own entry as the one it reverses, when that entry exists (an invoice
     * posted before F1-04 has one too; a legacy invoice with no entry has
     * none). The receivable credit falls due at the tax point. */
    moveType: 'out_refund',
    partnerId,
    invoiceDate: issuedOn.toISOString().slice(0, 10),
    invoiceDateDue: issuedOn.toISOString().slice(0, 10),
    reversedEntryId: invoiceEntryId,
    lines: [
      /* F1-06: the mirror of the invoice's per-line posting. */
      ...(await documentIncomeLines(tx, principal, {
        side: 'refund',
        lines: await creditNoteLinesForPosting(tx, note.orgId, note.id),
        subtotalHalalas: note.subtotalHalalas,
        discountHalalas: note.discountHalalas,
        taxHalalas: note.taxHalalas,
        offset: 0,
        fallbackName: `Credit note ${note.code}`,
      })),
      {
        ...receivable,
        creditHalalas: settle.appliedHalalas,
        partnerId,
        name: `Credit note ${note.code}`,
        dateMaturity: issuedOn.toISOString().slice(0, 10),
      },
      {
        role: 'customerRefunds',
        creditHalalas: settle.refundableHalalas,
        partnerId,
        name: `Credit note ${note.code}`,
        dateMaturity: issuedOn.toISOString().slice(0, 10),
      },
    ],
  })

  /* F1-07: the note's receivable line is matched against the invoice's, so
   * both moves' residuals and payment states follow from their lines. */
  if (invoiceEntryId) await matchEntryAgainstEntries(tx, principal, noteEntryId, [invoiceEntryId])
  await syncPaymentState(tx, 'invoice', invoice.id, {
    totalHalalas: invoiceAfter.totalHalalas,
    paidHalalas: invoiceAfter.paidHalalas,
    creditAppliedHalalas: invoiceAfter.creditAppliedHalalas,
  })

  /* The note's own twin, now that its entry exists: what was applied to the
   * receivable is settled, the rest stays open until it is refunded. */
  await syncPaymentState(tx, 'credit_note', note.id, {
    totalHalalas: noteAfter.totalHalalas,
    paidHalalas: noteAfter.refundedHalalas,
    creditAppliedHalalas: noteAfter.appliedToReceivableHalalas,
  })

  /* CC-07: the credit note reverses accrued commission in proportion, in the
   *  same transaction as the ledger reversal — at issue for an immediate note,
   *  at clearance for a standard one. */
  await reverseForCreditNote(tx, principal, invoice, note)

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

type DebitNoteRow = typeof debitNotes.$inferSelect

export interface DebitReversalEffects {
  debitNote: DebitNoteRow
  note: CreditNoteRow
  applied: boolean
}

/** Applies an issued credit note that reverses a DEBIT note — the twin of
 *  `applyCreditNoteEffects`, on the debit note's own receivable (the invoice
 *  is never touched: a debit note is a separate receivable, `drizzle/0049`).
 *
 *  The part of the credit still owed on the debit note reduces its balance
 *  (`credit_applied`); the part already paid becomes refundable on the credit
 *  note. The reversal posts Dr revenue / Dr VAT against Cr receivables and Cr
 *  Customer Refunds Payable, exactly as an invoice credit does. A debit note's
 *  status does not move — `issued` is final and its settlement lives in its
 *  money columns. Idempotent on the journal entry; the caller holds the debit
 *  note FOR UPDATE (lock order: debit_note → credit_note). */
export async function applyDebitReversalEffects(
  tx: Tx,
  principal: Principal,
  args: {
    debitNote: DebitNoteRow
    note: CreditNoteRow
    meta?: Pick<AuditInput, 'requestId' | 'ip' | 'userAgent'>
    source?: AuditInput['source']
  },
): Promise<DebitReversalEffects> {
  const { debitNote, note } = args
  if (await alreadyPosted(tx, 'credit_note', note.id)) return { debitNote, note, applied: false }

  const outstanding = Math.max(0, debitNote.totalHalalas - debitNote.paidHalalas - debitNote.creditAppliedHalalas)
  const applied = Math.min(note.totalHalalas, outstanding)
  const refundable = note.totalHalalas - applied

  const [noteAfter] = await tx
    .update(creditNotes)
    .set({ appliedToReceivableHalalas: applied, refundableHalalas: refundable, updatedBy: principal.userId })
    .where(eq(creditNotes.id, note.id))
    .returning()
  const [debitAfter] = await tx
    .update(debitNotes)
    .set({
      creditedHalalas: debitNote.creditedHalalas + note.totalHalalas,
      creditAppliedHalalas: debitNote.creditAppliedHalalas + applied,
      updatedBy: principal.userId,
    })
    .where(eq(debitNotes.id, debitNote.id))
    .returning()
  if (!noteAfter || !debitAfter) throw new Error('reversal effects: the note or its debit note vanished under lock')

  const issuedOn = note.issuedAt ? new Date(note.issuedAt) : new Date()
  /* F1-05: the partner's id, and the receivable the debit note debited. */
  const partnerId = await partnerIdFor(tx, {
    orgId: debitNote.orgId,
    customerId: note.customerId ?? debitNote.customerId,
  })
  const receivable = await documentReceivable(tx, debitNote.orgId, 'debit_note', debitNote.id)
  const debitEntryId = await postedEntryIdOf(tx, 'debit_note', debitNote.id)
  const reversalEntryId = await postJournalEntry(tx, principal, {
    journal: 'INV',
    entryDate: issuedOn.toISOString().slice(0, 10),
    ref: note.code,
    narration: `Credit note ${note.code} reversing debit note ${debitNote.code}`,
    source: 'credit_note',
    sourceId: note.id,
    /* F1-04: reverses the debit note's own entry (`out_invoice`). */
    moveType: 'out_refund',
    partnerId,
    invoiceDate: issuedOn.toISOString().slice(0, 10),
    invoiceDateDue: issuedOn.toISOString().slice(0, 10),
    reversedEntryId: debitEntryId,
    lines: [
      /* F1-06: the mirror of the invoice's per-line posting. */
      ...(await documentIncomeLines(tx, principal, {
        side: 'refund',
        lines: await creditNoteLinesForPosting(tx, note.orgId, note.id),
        subtotalHalalas: note.subtotalHalalas,
        discountHalalas: note.discountHalalas,
        taxHalalas: note.taxHalalas,
        offset: 0,
        fallbackName: `Credit note ${note.code}`,
      })),
      {
        ...receivable,
        creditHalalas: applied,
        partnerId,
        name: `Credit note ${note.code}`,
        dateMaturity: issuedOn.toISOString().slice(0, 10),
      },
      {
        role: 'customerRefunds',
        creditHalalas: refundable,
        partnerId,
        name: `Credit note ${note.code}`,
        dateMaturity: issuedOn.toISOString().slice(0, 10),
      },
    ],
  })

  /* F1-07: the note's receivable line is matched against the debit note's. */
  if (debitEntryId) await matchEntryAgainstEntries(tx, principal, reversalEntryId, [debitEntryId])
  await syncPaymentState(tx, 'debit_note', debitNote.id, {
    totalHalalas: debitAfter.totalHalalas,
    paidHalalas: debitAfter.paidHalalas,
    creditAppliedHalalas: debitAfter.creditAppliedHalalas,
  })
  await syncPaymentState(tx, 'credit_note', note.id, {
    totalHalalas: noteAfter.totalHalalas,
    paidHalalas: noteAfter.refundedHalalas,
    creditAppliedHalalas: noteAfter.appliedToReceivableHalalas,
  })

  await writeAudit(tx, {
    actor: { ...principal, orgId: debitNote.orgId, branchId: debitNote.branchId },
    action: 'transition',
    entity: 'debit_note',
    entityId: debitNote.id,
    before: { creditedHalalas: debitNote.creditedHalalas, creditAppliedHalalas: debitNote.creditAppliedHalalas },
    after: { creditedHalalas: debitAfter.creditedHalalas, creditAppliedHalalas: debitAfter.creditAppliedHalalas },
    reason: `credit note ${note.code}`,
    ...(args.source ? { source: args.source } : {}),
    ...(args.meta ?? {}),
  })
  return { debitNote: debitAfter, note: noteAfter, applied: true }
}
