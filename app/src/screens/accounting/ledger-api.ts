/** The ledger reads behind a document's tabs — the "Journal Items" tab of a
 *  customer invoice or a supplier bill, and the bill's "Invoice Lines" tab.
 *
 *  **These are not collection reads.** The journal items of a document are a
 *  join across the ledger, the chart of accounts and the document's own
 *  postings, and the rule that decides which entries belong to a document
 *  lives on the server (where the postings are written). So the two calls
 *  here are hand-made, the way `screens/finance/api.ts` makes the invoice
 *  issue call: the token is read from the repository's own provider and
 *  attached, the answer is parsed, and a refusal keeps the server's own
 *  sentence.
 *
 *  The fixture build has no ledger to read — the mock repository holds
 *  documents, not postings — so `requireLive` refuses rather than resolving
 *  with an empty answer that would look like "this document posted nothing".
 *  A screen shows its own honest empty state instead. */
import { API_URL, getAccessToken, isLive, RepositoryError } from '@/data/repository'

/** Which document the journal items are wanted for. The server names the
 *  table each one resolves to; the client only passes the kind along. */
export type JournalDocumentKind =
  | 'invoice'
  | 'supplier-bill'
  | 'purchase-order'
  | 'credit-note'
  | 'debit-note'

/** One line of a journal entry — one account, one side, one amount. */
export interface JournalLine {
  _id: string
  /** The entry this line belongs to. */
  journalEntryId: string
  accountId: string
  /** `6000` — the code the posting rules are written against. */
  accountCode: string
  /** `Operating Expenses` — the account's name in the tenant's chart. */
  accountName: string
  debitHalalas: number
  creditHalalas: number
  /** `"SAR 1,840"` — the debit column, as a bookkeeper reads it. */
  debit: string
  /** `"SAR 0"` — the credit column. */
  credit: string
  /** The line's own note, when the posting gave it one. */
  narration: string | null
  sort: number
}

/** One journal entry, with the lines that make it up. */
export interface JournalEntry {
  _id: string
  /** `JE-2026-0089` — the ledger's own code. */
  id: string
  code: string
  /** `"Jul 21, 2026"`. */
  date: string
  /** `YYYY-MM-DD`. */
  entryDate: string
  /** The document this entry was posted for. */
  ref: string
  narration: string
  debit: string
  credit: string
  debitHalalas: number
  creditHalalas: number
  status: string
  /** The business event that caused the posting — `invoice`,
   *  `supplier_bill`, `payment`, … */
  source: string | null
  sourceId: string | null
  lines: JournalLine[]
}

/** Every entry a document posted, and the lines of each. */
export interface JournalItems {
  kind: JournalDocumentKind
  /** The document's ULID. */
  id: string
  /** The document's own code. */
  code: string
  entries: JournalEntry[]
}

/** One line of a supplier bill, as the bill presents it. */
export interface BillLine {
  /** `"PO-0001: Brake pads"` — the order's code and the line's description,
   *  the way Odoo labels a bill line raised from a purchase order. */
  label: string
  /** The part's SKU, when the line names one. */
  product: string | null
  description: string
  descriptionAr: string | null
  qty: number
  /** How much of the line has arrived. */
  receivedQty: number
  unitPriceHalalas: number
  lineTotalHalalas: number
  /** The order's code. */
  purchaseOrderCode: string
}

/** The purchase order behind a bill. */
export interface PurchaseOrderHeader {
  id: string
  code: string
  status: string
  supplierName: string
  expectedAt: string | null
  subtotalHalalas: number
  taxHalalas: number
  totalHalalas: number
}

/** A bill's lines, and the order they came from.
 *
 *  `origin` is `none` when the bill records no order — this system holds no
 *  supplier line detail of its own — and the screen says so rather than
 *  showing an empty table as if the supplier had sent nothing. */
export interface BillLines {
  purchaseOrder: PurchaseOrderHeader | null
  lines: BillLine[]
  origin: 'purchase_order' | 'none'
}

interface ErrorBody {
  error?: { code?: string; message?: string; field?: string; requestId?: string }
}

function requireLive(action: string): void {
  if (!isLive) {
    throw new RepositoryError(
      'unsupported',
      `The ledger is on the server. Set VITE_API_URL to ${action}.`,
    )
  }
}

async function get<T>(path: string): Promise<T> {
  requireLive('read the ledger')
  const url = `${API_URL.replace(/\/$/, '')}${path}`
  const headers = new Headers({ accept: 'application/json' })
  const token = getAccessToken()
  if (token) headers.set('authorization', `Bearer ${token}`)

  let response: Response
  try {
    response = await fetch(url, { method: 'GET', headers, credentials: 'include' })
  } catch {
    throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
  }

  const text = await response.text()
  const body: unknown = text ? JSON.parse(text) : null
  if (!response.ok) {
    const envelope = (body ?? {}) as ErrorBody
    throw new RepositoryError(
      (envelope.error?.code as RepositoryError['code']) ?? 'internal',
      envelope.error?.message ?? `Request failed with status ${response.status}.`,
      { field: envelope.error?.field, status: response.status, requestId: envelope.error?.requestId },
    )
  }
  return body as T
}

/** The journal items of a document — every entry it posted, with the lines. */
export function journalItems(kind: JournalDocumentKind, documentId: string): Promise<JournalItems> {
  return get<JournalItems>(
    `/accounting/journal-items/${encodeURIComponent(kind)}/${encodeURIComponent(documentId)}`,
  )
}

/** A supplier bill's lines, and the purchase order behind them. */
export function billLines(billId: string): Promise<BillLines> {
  return get<BillLines>(`/accounting/supplier-bills/${encodeURIComponent(billId)}/lines`)
}

export { RepositoryError }
