/** Searching the general ledger.
 *
 *  A journal entry is a header — a date, a reference, a narration, a debit and
 *  a credit total — and the lines that make it double-entry. A bookkeeper
 *  remembers any of them: the entry's own code, the document it posted, the
 *  account it hit. A search that reads only the header finds an entry by the
 *  words on the header and nothing else, so the ledger's search reaches the
 *  lines and the chart of accounts too — the same reach Odoo's Journal Items
 *  has, where a posting is found by the account it moved.
 *
 *  **These are the names of the places a journal-entry search looks.** The
 *  server reads the columns behind them (`server/src/registry.ts` names the
 *  columns; `server/src/query.ts` reads them), and a client may show them
 *  under its search box so the reader knows what the box is for. The two must
 *  agree: `server/tests/journal-entry-search.test.ts` proves that every facet
 *  here is reachable through `GET /accounting/journal-entries?q=`, so a facet
 *  added to this list without a column behind it fails the suite rather than
 *  becoming a promise the search does not keep.
 *
 *  The entry's *own* words — the code, the reference and the narration — are
 *  the header's own columns. The other three live one step away, in the lines
 *  the entry posted to and in the accounts those lines hit, which is why the
 *  ledger's search reads a second table rather than only its own.
 */
import { z } from 'zod'

/** Where a journal-entry search looks.
 *
 *  A closed set, because each name names a column the server reads. Adding
 *  one is a promise to search that column; the parity test is what keeps the
 *  promise honest. */
export const journalSearchFacet = z.enum([
  /** `JE-2026-0089` — the entry's own code. */
  'code',
  /** `INV-2026-0142`, `BILL-2026-0001`, `PO-0012` — the document the entry
   *  posted for. Every posting of a document carries its code here, so this
   *  finds the whole family: the posting, its payment, its reversal. */
  'reference',
  /** The entry's narration — what the posting said it was for. */
  'narration',
  /** `2000` — the code of an account the entry posted to. */
  'accountCode',
  /** `Accounts Payable` — the name of an account the entry posted to. */
  'accountName',
  /** The note on one of the entry's lines. */
  'lineNarration',
])

export type JournalSearchFacet = z.infer<typeof journalSearchFacet>
