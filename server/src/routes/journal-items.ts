/** The ledger behind a document — what Odoo calls the "Journal Items" tab.
 *
 *  **Why this is a bespoke read.** The `journalEntries` collection is the
 *  ledger's own register: a list of entries with a date, a reference and a
 *  total. It cannot answer the question a finance user actually asks of a
 *  document — *which entries did this post, and what did each one move?* —
 *  because the answer is a join across three tables and a rule about which
 *  entries belong to a document at all. That rule is the whole point of this
 *  file:
 *
 *  - every posting records the business event that caused it in
 *    `journal_entries.source` / `source_id` (`invoice` + the invoice's id,
 *    `supplier_bill` + the bill's id), which is exact and machine-readable;
 *  - every posting of a document also carries that document's own code in
 *    `journal_entries.ref`, which is what ties the *other* postings to it — a
 *    payment against an invoice carries the invoice's code as its reference,
 *    because its `source_id` is the payment's own id;
 *  - a credit note's posting carries the *credit note's* code, so it is found
 *    through the credit notes that point back at the invoice, and a debit
 *    note's reversal is found through the credit note that reverses it.
 *
 *  So a document's journal items are the entries that match any of those.
 *  All of it is read inside one tenant transaction, so the ledger a caller
 *  sees is the ledger their own organization posted — the RLS policies on
 *  `journal_entries`, `journal_lines` and `chart_of_accounts` narrow it
 *  further, and this route never sees another tenant's rows.
 *
 *  Authority: `accounting:v` — the same grant the ledger itself answers to.
 *  Reading the journal items of an invoice is reading the ledger, not reading
 *  an invoice, so a role without the accounting grant is refused here even
 *  when it may read the document itself. */
import { and, eq, inArray, isNull, or } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { journalDocumentKind } from '@salis/contract'
import {
  chartOfAccounts,
  creditNotes,
  debitNotes,
  invoices,
  journalEntries,
  journalLines,
  purchaseOrders,
  supplierBills,
} from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { principalOf } from '../http/context'
import { badRequest, notFound } from '../http/errors'
import { dateUS, meta, sarString } from '../present'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'

const MODULE = 'accounting'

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

/** The document behind a request: its own id and its own code. */
interface LedgerDocument {
  id: string
  code: string
}

async function loadDocument(tx: Tx, kind: string, ref: string): Promise<LedgerDocument | null> {
  if (kind === 'invoice') {
    const [row] = await tx
      .select({ id: invoices.id, code: invoices.code })
      .from(invoices)
      .where(and(isNull(invoices.deletedAt), or(eq(invoices.id, ref), eq(invoices.code, ref))))
      .limit(1)
    return row ?? null
  }
  if (kind === 'supplier-bill') {
    const [row] = await tx
      .select({ id: supplierBills.id, code: supplierBills.code })
      .from(supplierBills)
      .where(and(isNull(supplierBills.deletedAt), or(eq(supplierBills.id, ref), eq(supplierBills.code, ref))))
      .limit(1)
    return row ?? null
  }
  if (kind === 'purchase-order') {
    const [row] = await tx
      .select({ id: purchaseOrders.id, code: purchaseOrders.code })
      .from(purchaseOrders)
      .where(
        and(isNull(purchaseOrders.deletedAt), or(eq(purchaseOrders.id, ref), eq(purchaseOrders.code, ref))),
      )
      .limit(1)
    return row ?? null
  }
  if (kind === 'credit-note') {
    const [row] = await tx
      .select({ id: creditNotes.id, code: creditNotes.code })
      .from(creditNotes)
      .where(and(isNull(creditNotes.deletedAt), or(eq(creditNotes.id, ref), eq(creditNotes.code, ref))))
      .limit(1)
    return row ?? null
  }
  const [row] = await tx
    .select({ id: debitNotes.id, code: debitNotes.code })
    .from(debitNotes)
    .where(and(isNull(debitNotes.deletedAt), or(eq(debitNotes.id, ref), eq(debitNotes.code, ref))))
    .limit(1)
  return row ?? null
}

export function registerJournalItemsRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /** `GET /accounting/journal-items/:kind/:id` — the entries a document
   *  posted, each with the lines that make it up.
   *
   *  `kind` names the document (`invoice`, `supplier-bill`, `purchase-order`,
   *  `credit-note`, `debit-note`); `id` is the document's ULID or its own code,
   *  so a link from a list row works whichever the screen holds. */
  app.get('/accounting/journal-items/:kind/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')

    const params = request.params as { kind?: string; id?: string }
    const kind = journalDocumentKind.safeParse(params.kind)
    if (!kind.success) {
      throw badRequest(
        'The kind must be one of "invoice", "supplier-bill", "purchase-order", "credit-note" or "debit-note" — it names the document whose journal items are wanted.',
        'kind',
      )
    }
    const ref = String(params.id ?? '').trim()
    if (!ref) throw badRequest('Name the document whose journal items are wanted.', 'id')

    return withTenant(deps.db, principal, async (tx) => {
      const document = await loadDocument(tx, kind.data, ref)
      /* A document in another tenant is invisible here rather than forbidden:
       * RLS narrows the read, so a 404 is the only honest answer. */
      if (!document) throw notFound(DOCUMENT_NAMES[kind.data] ?? 'Document')

      /* The credit notes that point back at this invoice, and the reversal
       * credit note that points back at this debit note. Their postings carry
       * the *note's* code, so they are found through the note rather than
       * through the document's reference. */
      const notes =
        kind.data === 'invoice'
          ? await tx
              .select({ id: creditNotes.id })
              .from(creditNotes)
              .where(and(eq(creditNotes.invoiceId, document.id), isNull(creditNotes.deletedAt)))
          : kind.data === 'debit-note'
            ? await tx
                .select({ id: creditNotes.id })
                .from(creditNotes)
                .where(and(eq(creditNotes.debitNoteId, document.id), isNull(creditNotes.deletedAt)))
            : []
      const noteIds = notes.map((note) => note.id)

      const entries = await tx
        .select()
        .from(journalEntries)
        .where(
          and(
            isNull(journalEntries.deletedAt),
            or(
              and(
                eq(journalEntries.source, SOURCE_OF[kind.data] ?? ''),
                eq(journalEntries.sourceId, document.id),
              ),
              eq(journalEntries.ref, document.code),
              noteIds.length
                ? and(
                    eq(journalEntries.source, 'credit_note'),
                    inArray(journalEntries.sourceId, noteIds),
                  )
                : undefined,
            ),
          ),
        )
        .orderBy(journalEntries.entryDate, journalEntries.createdAt, journalEntries.id)

      const entryIds = entries.map((entry) => entry.id)
      const lines = entryIds.length
        ? await tx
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
              and(
                eq(chartOfAccounts.id, journalLines.accountId),
                eq(chartOfAccounts.orgId, journalLines.orgId),
              ),
            )
            .where(
              and(
                inArray(journalLines.journalEntryId, entryIds),
                isNull(journalLines.deletedAt),
              ),
            )
            .orderBy(journalLines.journalEntryId, journalLines.sort)
        : []

      const linesByEntry = new Map<string, typeof lines>()
      for (const line of lines) {
        const bucket = linesByEntry.get(line.journalEntryId)
        if (bucket) bucket.push(line)
        else linesByEntry.set(line.journalEntryId, [line])
      }

      return {
        kind: kind.data,
        id: document.id,
        code: document.code,
        entries: entries.map((entry) => ({
          ...meta(entry),
          id: entry.code,
          code: entry.code,
          date: dateUS(entry.entryDate),
          entryDate: entry.entryDate,
          ref: entry.ref ?? '',
          narration: entry.narration ?? '',
          debit: sarString(entry.debitHalalas),
          credit: sarString(entry.creditHalalas),
          debitHalalas: entry.debitHalalas,
          creditHalalas: entry.creditHalalas,
          status: entry.status,
          source: entry.source ?? null,
          sourceId: entry.sourceId ?? null,
          lines: (linesByEntry.get(entry.id) ?? []).map((line) => ({
            ...meta(line),
            journalEntryId: line.journalEntryId,
            accountId: line.accountId,
            accountCode: line.accountCode,
            accountName: line.accountName ?? line.accountCode,
            debitHalalas: line.debitHalalas,
            creditHalalas: line.creditHalalas,
            debit: sarString(line.debitHalalas),
            credit: sarString(line.creditHalalas),
            narration: line.narration ?? null,
            sort: line.sort,
          })),
        })),
      }
    })
  })
}

/** What a missing document of each kind is called in the refusal. */
const DOCUMENT_NAMES: Record<string, string> = {
  invoice: 'Invoice',
  'supplier-bill': 'Supplier bill',
  'purchase-order': 'Purchase order',
  'credit-note': 'Credit note',
  'debit-note': 'Debit note',
}
