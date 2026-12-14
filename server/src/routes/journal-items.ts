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
 *  when it may read the document itself.
 *
 *  The rule lives in `modules/journal-items/journal-items.service.ts` and the
 *  queries in `journal-items.repository.ts`; this file is HTTP and presentation
 *  only. */
import type { FastifyInstance } from 'fastify'
import { journalDocumentKind } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { principalOf } from '../http/context'
import { badRequest } from '../http/errors'
import { dateUS, meta, sarString } from '../present'
import { requirePermission } from '../security/permissions'
import * as journalItems from '../modules/journal-items/journal-items.service'
import type { RouteDeps } from './collections'

const MODULE = 'accounting'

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

    const { document, entries } = await withTenant(deps.db, principal, (tx) =>
      journalItems.journalItems(tx, kind.data, ref),
    )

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
        lines: entry.lines.map((line) => ({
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
}
