/** Journal items: the rule for which ledger entries belong to a document, and
 *  the lines each of those entries moved.
 *
 *  The rule itself — source and source id, then the document's code as a
 *  reference, then the credit notes that point back at it — is explained at the
 *  top of `routes/journal-items.ts`. Queries live in
 *  `journal-items.repository.ts`; the `accounting:v` grant is checked by the
 *  route, and the route presents what this returns.
 */
import type { JournalDocumentKind } from '@salis/contract'
import type { Tx } from '../../db/tenant'
import { notFound } from '../../http/errors'
import * as repo from './journal-items.repository'
import type { EntryLineRow, JournalEntryRow, LedgerDocument } from './journal-items.repository'

export type { EntryLineRow, JournalEntryRow, LedgerDocument } from './journal-items.repository'

/** The posting source a document posts under.
 *
 *  A bill also posts a `supplier_bill_void` and its payments post
 *  `supplier_bill_payment`; a purchase order's receipt posts
 *  `goods_receipt` against the receipt's own id. Those are found by the
 *  document's code rather than by this column, because their `source_id` is
 *  not the document's id. */
const SOURCE_OF: Record<string, string> = {
  invoice: 'invoice',
  'supplier-bill': 'supplier_bill',
  'purchase-order': 'goods_receipt',
  'credit-note': 'credit_note',
  'debit-note': 'debit_note',
}

/** What a missing document of each kind is called in the refusal. */
const DOCUMENT_NAMES: Record<string, string> = {
  invoice: 'Invoice',
  'supplier-bill': 'Supplier bill',
  'purchase-order': 'Purchase order',
  'credit-note': 'Credit note',
  'debit-note': 'Debit note',
}

export interface JournalItems {
  document: LedgerDocument
  entries: (JournalEntryRow & { lines: EntryLineRow[] })[]
}

/** The entries a document posted, each with the lines that make it up. */
export async function journalItems(tx: Tx, kind: JournalDocumentKind, ref: string): Promise<JournalItems> {
  const document = await repo.findDocument(tx, kind, ref)
  /* A document in another tenant is invisible here rather than forbidden:
   * RLS narrows the read, so a 404 is the only honest answer. */
  if (!document) throw notFound(DOCUMENT_NAMES[kind] ?? 'Document')

  /* The credit notes that point back at this invoice, and the reversal
   * credit note that points back at this debit note. Their postings carry
   * the *note's* code, so they are found through the note rather than
   * through the document's reference. */
  const notes =
    kind === 'invoice'
      ? await repo.creditNoteIdsForInvoice(tx, document.id)
      : kind === 'debit-note'
        ? await repo.creditNoteIdsForDebitNote(tx, document.id)
        : []
  const noteIds = notes.map((note) => note.id)

  const entries = await repo.listDocumentEntries(tx, {
    source: SOURCE_OF[kind] ?? '',
    documentId: document.id,
    documentCode: document.code,
    noteIds,
  })

  const entryIds = entries.map((entry) => entry.id)
  const lines = entryIds.length ? await repo.listEntryLines(tx, entryIds) : []

  const linesByEntry = new Map<string, EntryLineRow[]>()
  for (const line of lines) {
    const bucket = linesByEntry.get(line.journalEntryId)
    if (bucket) bucket.push(line)
    else linesByEntry.set(line.journalEntryId, [line])
  }

  return {
    document,
    entries: entries.map((entry) => ({ ...entry, lines: linesByEntry.get(entry.id) ?? [] })),
  }
}
