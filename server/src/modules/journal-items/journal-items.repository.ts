/** Journal items: every query behind "which entries did this document post,
 *  and what did each one move?".
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. None of them names the
 *  organization: as the route always did, they rely on the tenant
 *  transaction's RLS policies to narrow every read to the caller's own rows.
 */
import { and, eq, inArray, isNull, or } from 'drizzle-orm'
import type { JournalDocumentKind } from '@salis/contract'
import {
  chartOfAccounts,
  creditNotes,
  debitNotes,
  invoices,
  journalEntries,
  journalLines,
  purchaseOrders,
  supplierBills,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** The document behind a request: its own id and its own code. */
export interface LedgerDocument {
  id: string
  code: string
}

export type JournalEntryRow = typeof journalEntries.$inferSelect

/** A live document of `kind` by its ULID or its own code. */
export async function findDocument(
  tx: Tx,
  kind: JournalDocumentKind,
  ref: string,
): Promise<LedgerDocument | undefined> {
  if (kind === 'invoice') {
    const [row] = await tx
      .select({ id: invoices.id, code: invoices.code })
      .from(invoices)
      .where(and(isNull(invoices.deletedAt), or(eq(invoices.id, ref), eq(invoices.code, ref))))
      .limit(1)
    return row
  }
  if (kind === 'supplier-bill') {
    const [row] = await tx
      .select({ id: supplierBills.id, code: supplierBills.code })
      .from(supplierBills)
      .where(and(isNull(supplierBills.deletedAt), or(eq(supplierBills.id, ref), eq(supplierBills.code, ref))))
      .limit(1)
    return row
  }
  if (kind === 'purchase-order') {
    const [row] = await tx
      .select({ id: purchaseOrders.id, code: purchaseOrders.code })
      .from(purchaseOrders)
      .where(
        and(isNull(purchaseOrders.deletedAt), or(eq(purchaseOrders.id, ref), eq(purchaseOrders.code, ref))),
      )
      .limit(1)
    return row
  }
  if (kind === 'credit-note') {
    const [row] = await tx
      .select({ id: creditNotes.id, code: creditNotes.code })
      .from(creditNotes)
      .where(and(isNull(creditNotes.deletedAt), or(eq(creditNotes.id, ref), eq(creditNotes.code, ref))))
      .limit(1)
    return row
  }
  const [row] = await tx
    .select({ id: debitNotes.id, code: debitNotes.code })
    .from(debitNotes)
    .where(and(isNull(debitNotes.deletedAt), or(eq(debitNotes.id, ref), eq(debitNotes.code, ref))))
    .limit(1)
  return row
}

/** The live credit notes raised against an invoice. */
export function creditNoteIdsForInvoice(tx: Tx, invoiceId: string): Promise<{ id: string }[]> {
  return tx
    .select({ id: creditNotes.id })
    .from(creditNotes)
    .where(and(eq(creditNotes.invoiceId, invoiceId), isNull(creditNotes.deletedAt)))
}

/** The live credit notes that reverse a debit note. */
export function creditNoteIdsForDebitNote(tx: Tx, debitNoteId: string): Promise<{ id: string }[]> {
  return tx
    .select({ id: creditNotes.id })
    .from(creditNotes)
    .where(and(eq(creditNotes.debitNoteId, debitNoteId), isNull(creditNotes.deletedAt)))
}

/** The live entries that belong to a document: posted under its own source and
 *  id, carrying its code as their reference, or posted by one of the credit
 *  notes in `noteIds`. In date order. */
export function listDocumentEntries(
  tx: Tx,
  match: { source: string; documentId: string; documentCode: string; noteIds: string[] },
): Promise<JournalEntryRow[]> {
  return tx
    .select()
    .from(journalEntries)
    .where(
      and(
        isNull(journalEntries.deletedAt),
        or(
          and(eq(journalEntries.source, match.source), eq(journalEntries.sourceId, match.documentId)),
          eq(journalEntries.ref, match.documentCode),
          match.noteIds.length
            ? and(eq(journalEntries.source, 'credit_note'), inArray(journalEntries.sourceId, match.noteIds))
            : undefined,
        ),
      ),
    )
    .orderBy(journalEntries.entryDate, journalEntries.createdAt, journalEntries.id)
}

/** The live lines of the given entries, each with its account's name (null when
 *  the account is gone), grouped by entry and in their stored order. The caller
 *  passes at least one id. */
export function listEntryLines(tx: Tx, entryIds: string[]) {
  return tx
    .select({
      id: journalLines.id,
      journalEntryId: journalLines.journalEntryId,
      accountId: journalLines.accountId,
      accountCode: journalLines.accountCode,
      accountName: chartOfAccounts.name,
      debitHalalas: journalLines.debitHalalas,
      creditHalalas: journalLines.creditHalalas,
      narration: journalLines.narration,
      sort: journalLines.sort,
      version: journalLines.version,
      createdAt: journalLines.createdAt,
      updatedAt: journalLines.updatedAt,
    })
    .from(journalLines)
    .leftJoin(
      chartOfAccounts,
      and(eq(chartOfAccounts.id, journalLines.accountId), eq(chartOfAccounts.orgId, journalLines.orgId)),
    )
    .where(and(inArray(journalLines.journalEntryId, entryIds), isNull(journalLines.deletedAt)))
    .orderBy(journalLines.journalEntryId, journalLines.sort)
}

export type EntryLineRow = Awaited<ReturnType<typeof listEntryLines>>[number]
