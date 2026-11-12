/** The general ledger: journal entries, their lines, and the documents that
 *  post to them.
 *
 *  A journal entry is a header — a date, a reference, a narration, a debit and a
 *  credit total — and the lines that make it double-entry. Until `journal_lines`
 *  existed, an entry could not name the accounts it moved, so a finance user
 *  reading an invoice or a supplier bill could see that *something* had been
 *  posted and never what. These are the schemas for the read that answers it:
 *  the Odoo "Journal Items" tab, in effect.
 *
 *  **The link back to the document is two facts, not one.** Every posting
 *  records the business event that caused it in `journal_entries.source` and
 *  `journal_entries.source_id` — `invoice` + the invoice's id, `supplier_bill`
 *  + the bill's id — and every posting of a document also carries that
 *  document's own code in `journal_entries.ref`. The first is exact and
 *  machine-readable; the second is what a bookkeeper reads and what ties the
 *  *other* postings of a document to it (a payment against an invoice carries
 *  the invoice's code as its reference, because its `source_id` is the payment's
 *  own id). A document's journal items are therefore the entries that match
 *  either — and both are recorded by the server, never by a client.
 *
 *  Money is integer halalas everywhere, as in every other entity: the `debit`
 *  and `credit` strings are the formatted figures a screen renders, and the
 *  halalas beside them are what a calculation reads. */
import { z } from 'zod'
import { halalas, isoDate, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'

/** The business events that post to the ledger.
 *
 *  A closed set, because each one names the posting rule that produced it:
 *  `invoice` and `payment` are the customer side (routes/invoices.ts),
 *  `supplier_bill`, `supplier_bill_payment` and `supplier_bill_void` are the
 *  supplier side (routes/payables.ts), `goods_receipt` is a receipt against a
 *  purchase order (routes/procurement.ts), `credit_note` is a credit note and
 *  its reversal (accounting/credit-effects.ts) and `opening_balance` is the one
 *  manual entry a tenant opens its books with (routes/opening-balances.ts).
 *
 *  A posting whose source is not named here is still readable — the column is
 *  free text in the database — but it is not one this contract claims to know
 *  how to read, so `journalSource` is used where a source is *asserted* and a
 *  plain string where one is merely carried. */
export const journalSource = z.enum([
  'invoice',
  'payment',
  'goods_receipt',
  'supplier_bill',
  'supplier_bill_payment',
  'supplier_bill_void',
  'credit_note',
  'opening_balance',
])
export type JournalSource = z.infer<typeof journalSource>

/** The kinds of document the journal-items read serves.
 *
 *  Each one resolves to a table, a code column and the posting source that
 *  document uses — so the read is one rule ("the entry this document posted, or
 *  the entry that carries its code") rather than one per screen. */
export const journalDocumentKind = z.enum(['invoice', 'supplier-bill'])
export type JournalDocumentKind = z.infer<typeof journalDocumentKind>

/** One journal entry, as the ledger read presents it.
 *
 *  `id` is the ledger's own code (`JE-2026-0089`) — the identifier a
 *  bookkeeper reads on a trial balance — and the ULID sits beside it in `_id`,
 *  as it does on every row in this contract. */
export const journalEntryRow = appRow({
  /** `JE-2026-0089` — the ledger's own code. */
  id: z.string(),
  /** The same code, named for the field the trial balance prints it under. */
  code: z.string(),
  /** `"Jul 21, 2026"` — formatted at the boundary. */
  date: z.string(),
  /** `YYYY-MM-DD` — the same day, machine-readable. */
  entryDate: isoDate,
  /** The document this entry was posted for — the invoice's or the bill's own
   *  code. Empty for an entry with no document behind it (an opening balance). */
  ref: z.string(),
  narration: z.string(),
  /** `"SAR 1,840"`. */
  debit: z.string(),
  /** `"SAR 1,840"`. */
  credit: z.string(),
  debitHalalas: halalas,
  creditHalalas: halalas,
  status: z.string(),
  /** The business event that caused this posting. Null for a manual entry. */
  source: z.string().nullable(),
  /** The id of that document. Null for a manual entry. */
  sourceId: z.string().nullable(),
})
export type JournalEntryRow = z.infer<typeof journalEntryRow>

/** One line of a journal entry — one account, one side, one amount.
 *
 *  A line carries either a debit or a credit, never both and never neither:
 *  the database enforces that the entry balances (`journal_lines_balanced`),
 *  and this schema says the same thing about the shape a screen reads. */
export const journalLineRow = appRow({
  /** The entry this line belongs to. */
  journalEntryId: ulid,
  /** The account's ULID. */
  accountId: ulid,
  /** `6000` — the code the posting rules are written against. */
  accountCode: z.string(),
  /** `Operating Expenses` — the account's name in the tenant's chart. */
  accountName: z.string(),
  debitHalalas: halalas,
  creditHalalas: halalas,
  /** `"SAR 1,840"` — the debit column as a bookkeeper reads it. */
  debit: z.string(),
  /** `"SAR 0"` — the credit column, zero when the line is a debit. */
  credit: z.string(),
  /** The line's own note, when the posting gave it one. */
  narration: z.string().nullable(),
  /** The line's order within its entry. */
  sort: z.number().int().min(0),
})
export type JournalLineRow = z.infer<typeof journalLineRow>

/** One supplier-bill line, as the bill's "Invoice Lines" tab presents it.
 *
 *  A bill records the supplier's tax invoice as three figures — net, VAT and
 *  gross — because the supplier's document is the authority on what was
 *  bought; this system prices its own sales, not a supplier's invoice. What
 *  the *order* behind the bill does carry is its lines, and Odoo shows exactly
 *  that on a bill raised from a purchase order: the order's lines, each
 *  labelled with the order's code.
 *
 *  So this row is the order's line as the bill presents it, and `label` says
 *  so — `"PO-0001: Brake pads"` — rather than pretending the supplier wrote
 *  it. `origin` says where the line came from, so a screen can say so too. */
export const supplierBillLineRow = z.object({
  /** The order's code and the line's description, as Odoo labels a bill line
   *  raised from an order. */
  label: z.string(),
  /** The part's SKU, when the line names one. */
  product: z.string().nullable(),
  description: z.string(),
  descriptionAr: z.string().nullable(),
  qty: z.number().min(0),
  /** How much of the line has arrived. */
  receivedQty: z.number().int().min(0),
  unitPriceHalalas: halalas,
  lineTotalHalalas: halalas,
  /** The order's code — empty for a line with no order behind it. */
  purchaseOrderCode: z.string(),
})
export type SupplierBillLineRow = z.infer<typeof supplierBillLineRow>

/** The bill's lines, and the order they came from.
 *
 *  `lines.origin` is `purchase_order` when the bill is linked to an order and
 *  the order's lines are shown, and `none` when the bill records no order —
 *  in which case `lines` is empty and the screen says the bill carries no line
 *  detail rather than showing an empty table as if the supplier had sent
 *  nothing. */
export const supplierBillLinesView = z.object({
  /** The order behind the bill, when there is one. */
  purchaseOrder: z
    .object({
      id: ulid,
      code: z.string(),
      status: z.string(),
      supplierName: z.string(),
      expectedAt: z.string().nullable(),
      subtotalHalalas: halalas,
      taxHalalas: halalas,
      totalHalalas: halalas,
    })
    .nullable(),
  lines: z.array(supplierBillLineRow),
  /** `purchase_order` — where the lines came from; `none` — the bill records
   *  no order, so it has no line detail. */
  origin: z.enum(['purchase_order', 'none']),
})
export type SupplierBillLinesView = z.infer<typeof supplierBillLinesView>

/** The read a document's "Journal Items" tab makes.
 *
 *  Every entry the document posted, plus the entries that carry its code (its
 *  payments, its reversal), each with the lines that make it up. The document
 *  itself is named in the answer so a screen can label the tab with the code
 *  it is looking at. */
export const journalItemsView = z.object({
  /** Which document was asked for. */
  kind: journalDocumentKind,
  /** The document's own code. */
  code: z.string(),
  /** The document's ULID. */
  id: ulid,
  entries: z.array(
    journalEntryRow.extend({
      lines: z.array(journalLineRow),
    }),
  ),
})
export type JournalItemsView = z.infer<typeof journalItemsView>

/** The identity of a document for the journal-items read.
 *
 *  The kind names the table; the id may be the ULID or the document's own
 *  code, so a link from a list row works whichever the screen holds. */
export const journalItemsRequest = z.object({
  kind: journalDocumentKind,
  id: nonEmpty.max(64),
})
export type JournalItemsRequest = z.infer<typeof journalItemsRequest>
