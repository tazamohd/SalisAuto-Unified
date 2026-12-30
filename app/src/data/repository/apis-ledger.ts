/** The ledger's own actions (finance F2-07), served by
 *  `server/src/routes/ledger.ts`.
 *
 *  Three things live here that the generic collection transport cannot carry:
 *
 *   - posting a manual journal entry, which is a balanced set of lines rather
 *     than a row of columns, and which the server posts as it writes (there is
 *     no draft journal entry in this product);
 *   - reversing one, which creates a second entry rather than editing the
 *     first;
 *   - the fiscal period lock, which is not a collection at all;
 *   - the year-end close (finance F2-08), which posts one entry computed from
 *     the whole year's ledger and records the closed year.
 *
 *  **Live only, and with no mock.** Each of these moves the general ledger or
 *  decides whether it may move. A fixture that resolved them would be a
 *  pretended posting — the fake completion this seam exists to refuse — and
 *  the balances on every report would then disagree with the entries the
 *  screen claimed to have written. `ledgerApi` is null without an API, and
 *  `screens/accounting/ledger-api.ts` turns that into an honest refusal.
 */
import { request } from './http'
import { API_URL } from './active'

/** One side of one line. Exactly one of the two amounts is greater than zero;
 *  the server refuses a line carrying both or neither, and the form's running
 *  total refuses to submit before it gets there. */
export interface JournalEntryLineInput {
  accountCode: string
  debitHalalas?: number
  creditHalalas?: number
  narration?: string
}

export interface JournalEntryInput {
  entryDate: string
  ref?: string
  narration: string
  lines: JournalEntryLineInput[]
  /** Sent only after the server refused the entry for leaving a bank or cash
   *  account below zero and the person confirmed it is meant to. */
  acknowledgeNegativeBalance?: boolean
}

export interface JournalEntryLineRow {
  _id: string
  accountCode: string
  accountId: string
  accountName: string | null
  debitHalalas: number
  creditHalalas: number
  debit: string
  credit: string
  narration: string | null
  sort: number
}

/** A posted entry, as the server reads it back out of the ledger. Never
 *  assembled from the request: what the ledger holds is the answer. */
export interface JournalEntryRow {
  _id: string
  code: string
  entryDate: string
  period: string
  ref: string | null
  narration: string | null
  status: string
  /** The journal's code (`MISC`, `INV`), or null for an entry posted before
   *  journals existed — which every other reader shows as a legacy entry. */
  journal: string | null
  source: string | null
  sourceId: string | null
  debitHalalas: number
  creditHalalas: number
  debit: string
  credit: string
  lines: JournalEntryLineRow[]
}

export interface JournalEntryLines {
  code: string
  entryDate: string
  period: string
  journal: string | null
  rows: JournalEntryLineRow[]
}

export interface FiscalPeriodRow {
  /** `YYYY-MM`. */
  period: string
  status: 'open' | 'locked'
  note: string | null
  lockedAt: string | null
  lockedBy: string | null
  reopenedAt: string | null
  reopenReason: string | null
}

/** One closed fiscal year, as the server recorded it (finance F2-08).
 *
 *  Every money figure arrives as the server's integer halalas with its
 *  formatted twin beside it. Nothing here is re-derived on the client: the
 *  close is the one entry whose figures the ledger alone can compute. */
export interface YearEndCloseRow {
  _id: string
  /** The calendar year the fiscal year starts in. */
  fiscalYear: number
  /** `fiscal` when the organization had set a fiscal-year start month (D-001)
   *  at the time of the close, `calendar` when it had not. Recorded per close,
   *  because changing the setting afterwards must not silently restate which
   *  twelve months a past close covered. */
  basis: 'fiscal' | 'calendar'
  periodFrom: string
  periodTo: string
  revenueHalalas: number
  expenseHalalas: number
  netIncomeHalalas: number
  netIncome: string
  retainedEarningsCode: string
  /** Where retained earnings stood immediately after this close. */
  retainedEarningsAfterHalalas: number
  retainedEarningsAfter: string
  journalEntryId: string
  journalEntryCode: string | null
  closedAt: string
  closedBy: string | null
  note: string | null
}

/** The retained-earnings account, or its absence said out loud.
 *
 *  `3100` is in the seeded chart, so `exists: false` is a chart imported
 *  without it rather than an organization that has not closed a year yet —
 *  and either way it is a different fact from a zero balance. A screen must
 *  not render one as the other. */
export interface RetainedEarningsAccount {
  accountCode: string
  exists: boolean
  name: string | null
  balanceHalalas: number | null
  balance: string | null
}

export interface YearEndCloseRegister {
  rows: YearEndCloseRow[]
  retainedEarnings: RetainedEarningsAccount
  /** D-001, so a screen can name the year without computing a boundary. */
  fiscalYearStartMonth: number | null
  fiscalYearDecision: 'D-001'
  /** The years the server will accept a close for, newest first: trading
   *  posted, every month locked, not yet closed. Server-computed because all
   *  three conditions are the server's; a screen that guessed them would
   *  offer a button that is refused. */
  closable: number[]
}

export interface LedgerApi {
  /** Posts the entry. It is posted on creation — there is no second step. */
  createEntry(input: JournalEntryInput): Promise<JournalEntryRow>
  entryLines(id: string): Promise<JournalEntryLines>
  /** Posts the mirror of `id` as a new entry. One reversal per entry; a second
   *  attempt is a 409 from the database's own unique index. */
  reverseEntry(
    id: string,
    input: { reason: string; entryDate?: string; acknowledgeNegativeBalance?: boolean },
  ): Promise<{ original: string; reversal: JournalEntryRow }>
  periods(months?: number): Promise<{ rows: FiscalPeriodRow[] }>
  /** The close register, the retained-earnings balance and what is closable. */
  yearEndCloses(): Promise<YearEndCloseRegister>
  /** Closes one fiscal year. The year is the only input: every figure posted
   *  is the server's arithmetic over the posted ledger. One close per year —
   *  a second attempt is a 409 from the database's own unique index. */
  closeYear(input: { year: number; note?: string }): Promise<{
    close: YearEndCloseRow
    retainedEarnings: RetainedEarningsAccount
  }>
  lockPeriod(period: string, note?: string): Promise<FiscalPeriodRow>
  unlockPeriod(period: string, reason: string): Promise<FiscalPeriodRow>
}

export function createLedgerApi(baseUrl: string): LedgerApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async createEntry(input) {
      return request<JournalEntryRow>(`${root}/accounting/journal-entries`, {
        method: 'POST',
        body: JSON.stringify(input),
      })
    },
    async entryLines(id) {
      return request<JournalEntryLines>(
        `${root}/accounting/journal-entries/${encodeURIComponent(id)}/lines`,
      )
    },
    async reverseEntry(id, input) {
      return request<{ original: string; reversal: JournalEntryRow }>(
        `${root}/accounting/journal-entries/${encodeURIComponent(id)}/reverse`,
        { method: 'POST', body: JSON.stringify(input) },
      )
    },
    async periods(months) {
      /* The query is appended outside the template so the endpoint registry
       * reads this method's path as `accounting/periods`. */
      return request<{ rows: FiscalPeriodRow[] }>(
        `${root}/accounting/periods?` + (months ? `months=${months}` : ''),
      )
    },
    async yearEndCloses() {
      return request<YearEndCloseRegister>(`${root}/accounting/year-end-closes`)
    },
    async closeYear(input) {
      return request<{ close: YearEndCloseRow; retainedEarnings: RetainedEarningsAccount }>(
        `${root}/accounting/year-end-close`,
        { method: 'POST', body: JSON.stringify(input) },
      )
    },
    async lockPeriod(period, note) {
      return request<FiscalPeriodRow>(
        `${root}/accounting/periods/${encodeURIComponent(period)}/lock`,
        { method: 'POST', body: JSON.stringify(note ? { note } : {}) },
      )
    },
    async unlockPeriod(period, reason) {
      return request<FiscalPeriodRow>(
        `${root}/accounting/periods/${encodeURIComponent(period)}/unlock`,
        { method: 'POST', body: JSON.stringify({ reason }) },
      )
    },
  }
}

/** Null on the fixtures, and deliberately with no mock (see the header). */
export const ledgerApi: LedgerApi | null = API_URL ? /* @__PURE__ */ createLedgerApi(API_URL) : null
