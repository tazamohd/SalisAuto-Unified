/** Bank statement import and the reconciliation match queue — Phase 3 of
 *  docs/plans/FINANCE_ODOO_PARITY_PLAN.md, served by
 *  `server/src/routes/bank.ts`.
 *
 *  Three things live here that the generic collection transport cannot carry:
 *
 *   - the **CSV import**, whose body is a file and whose answer is a list of
 *     per-line errors rather than a row;
 *   - the **match queue**, which is the unmatched lines *each with its ranked
 *     suggestions* — a join and a ranking, not a page of columns;
 *   - the **match** itself, which now names a receipt, a payment or a journal
 *     entry, and the **feed refusal**, which is a 503 carrying the server's
 *     own wording in both languages.
 *
 *  **Live only, and with no mock**, exactly as `apis-receivables.ts` and
 *  `apis-ledger.ts`. A fixture that resolved the import would be a pretended
 *  write, and a fixture that produced suggestions would be invented evidence
 *  about money — the fake completion this seam exists to refuse. `bankApi` is
 *  null without an API, and `screens/finance/bank-api.ts` turns that into an
 *  honest refusal.
 *
 *  **No bank is called from here.** A live feed is a third-party dependency
 *  with no provider contracted: `sync()` exists so the screen can show the
 *  server's own refusal, and the server raises it from the port
 *  (`server/src/gov/ports/bank-feed.ts`, register row G-19). Nothing in this
 *  file knows a bank's host, endpoint or field names, because nobody does.
 */
import { request } from './http'
import { API_URL } from './active'

/** What a statement line can be reconciled to. Transcribed from
 *  `BANK_MATCH_KINDS` in `packages/contract/src/entities/bank-reconciliation.ts`
 *  — the contract package is not one of the app's dependencies — and held to it
 *  by `app/tests/bank-reconciliation-parity.test.ts`. */
export const BANK_MATCH_KIND_KEYS = ['receipt', 'payment', 'journal_entry', 'none'] as const
export type BankMatchKindKey = (typeof BANK_MATCH_KIND_KEYS)[number]

/** The accepted import columns, in template order. Transcribed from
 *  `BANK_STATEMENT_IMPORT_SPEC`, held to it by the same parity test. The
 *  template the screen offers for download is built from this, so the file a
 *  user starts from is the file the server accepts. */
export const BANK_IMPORT_COLUMNS = [
  'statementDate',
  'description',
  'reference',
  'bankAccount',
  'amountHalalas',
  'direction',
] as const

/** Why a candidate scored what it did. Transcribed from `BANK_MATCH_REASONS`
 *  in `packages/contract/src/rules/bank-reconciliation.ts`. */
export const BANK_MATCH_REASON_KEYS = [
  'amount_exact',
  'amount_near',
  'same_day',
  'within_three_days',
  'within_seven_days',
  'reference_exact',
  'reference_partial',
] as const
export type BankMatchReasonKey = (typeof BANK_MATCH_REASON_KEYS)[number]

/** One problem with one line of the file. `column` is null when the problem is
 *  the line as a whole — a duplicate of another line, or of one already held. */
export interface BankImportError {
  line: number
  column: string | null
  message: string
}

export interface BankImportResult {
  dryRun: boolean
  /** Lines read, valid or not. */
  rows: number
  valid: number
  imported: number
  errors: BankImportError[]
}

/** One ranked candidate for one statement line. Every figure is the server's:
 *  the score, the delta and the gap are computed there from the one ranking
 *  function, so two screens cannot disagree about which match is better. */
export interface BankMatchSuggestion {
  id: string
  kind: 'receipt' | 'payment' | 'journal_entry'
  code: string | null
  label: string
  onDate: string
  amountHalalas: number
  /** `"SAR 1,840"`, formatted by the server. */
  amount: string
  reference: string | null
  score: number
  confidence: 'high' | 'medium' | 'low'
  reasons: BankMatchReasonKey[]
  amountDeltaHalalas: number
  /** Whole days between the line and the candidate; `-1` when the candidate's
   *  date could not be read. */
  dayGap: number
}

export interface BankQueueLine {
  _id: string
  statementDate: string
  description: string
  reference: string | null
  bankAccount: string | null
  amountHalalas: number
  amount: string
  direction: 'credit' | 'debit'
  suggestions: BankMatchSuggestion[]
}

export interface BankMatchQueue {
  /** The ranking's own floor, from the server, so the screen explains what it
   *  is showing without keeping a copy of the number. */
  minScore: number
  suggestionLimit: number
  /** Server aggregates over **every** line in the caller's scope — §A10: the
   *  client never sums a page of rows. */
  totals: {
    openCount: number
    matchedCount: number
    openCreditHalalas: number
    openCredit: string
    openDebitHalalas: number
    openDebit: string
  }
  /** Of the lines returned, and named as such. */
  linesWithSuggestions: number
  truncated: boolean
  rows: BankQueueLine[]
}

/** At most one of the three. The server refuses two, and so does the database. */
export interface BankMatchTarget {
  receiptId?: string
  paymentId?: string
  journalEntryId?: string
}

export interface BankStatementLineRow {
  _id?: string
  matched: boolean
  matchKind: BankMatchKindKey
  matchedReceiptId: string | null
  matchedPaymentId: string | null
  matchedJournalEntryId: string | null
}

export interface BankApi {
  /** `dryRun` validates and reports, writing nothing — which needs only sight
   *  of the books, where the import itself needs the create grant. */
  importStatement(
    input: { csv: string; bankAccount?: string },
    options?: { dryRun?: boolean },
  ): Promise<BankImportResult>
  matchQueue(): Promise<BankMatchQueue>
  match(lineId: string, target?: BankMatchTarget): Promise<BankStatementLineRow>
  /** Always refuses while no provider is configured: the server answers 503
   *  and `request` throws a `RepositoryError` carrying the server's wording in
   *  both languages. It is here so the screen can show that refusal rather
   *  than an empty statement nobody asked a bank about. */
  sync(): Promise<never>
}

export function createBankApi(baseUrl: string): BankApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async importStatement(input, options = {}) {
      /* A 422 carries the per-line errors as the *answer* to the request, not
       * as a failure: the file was read, judged and refused as a whole, and
       * the screen shows the lines to fix. Any other non-2xx is a failure and
       * throws as usual. */
      return request<BankImportResult>(
        `${root}/bank-statements/import${options.dryRun ? '?dryRun=true' : ''}`,
        {
          method: 'POST',
          body: JSON.stringify(input),
          acceptBody: (status, body) =>
            status === 422 && typeof body === 'object' && body !== null && 'errors' in body,
        },
      )
    },
    async matchQueue() {
      return request<BankMatchQueue>(`${root}/bank-statements/match-queue`)
    },
    async match(lineId, target = {}) {
      return request<BankStatementLineRow>(
        `${root}/bank-statements/${encodeURIComponent(lineId)}/match`,
        { method: 'POST', body: JSON.stringify(target) },
      )
    },
    async sync() {
      return request<never>(`${root}/bank-statements/sync`, { method: 'POST', body: JSON.stringify({}) })
    },
  }
}

/** Null on the fixtures, and deliberately with no mock (see the header). */
export const bankApi: BankApi | null = API_URL ? createBankApi(API_URL) : null
