/** Opening balances — the one entry that opens a tenant's books.
 *
 *  A pilot workshop is onboarded with a chart of accounts and, on the same day,
 *  with the balances it brings from whatever it used before: cash in the bank,
 *  money customers owe it, stock on the shelves, money it owes suppliers, and
 *  the owner's equity that makes the two sides equal. Until those are in the
 *  ledger every trial balance the workshop reads is a report about nothing.
 *
 *  **Why this is not `POST /accounting/journal-entries`.** The generic router
 *  does not write that collection at all: a journal entry has to balance, and a
 *  one-column-at-a-time create would let an unbalanced header exist even for a
 *  moment. Opening balances are the one manual entry a pilot needs, so they get
 *  a bespoke route — one request, every line, posted through the same
 *  `postJournalEntry` every invoice and payment uses.
 *
 *  **Signs are the bookkeeper's, not the screen's.** `debitHalalas` and
 *  `creditHalalas` are separate integers, exactly as a trial balance column is;
 *  the route does not accept a negative amount on one side and guess what it
 *  meant. An asset is debited, a liability credited — the server places the
 *  balance on the account's natural side itself.
 *
 *  **Money is integer halalas**, as everywhere else: `SAR 842,500` is
 *  `84250000`.
 */
import { z } from 'zod'
import { halalas } from '../primitives'
import { checkJournalBalanced } from '../rules/money'

/** An account code is what the posting rules are written against (`1000`,
 *  `1100`, …), so it is the identifier this input takes — not a ULID, which a
 *  bookkeeper would have to look up. Four to six digits matches the chart the
 *  seed and the bootstrap create. */
export const openingBalanceAccountCode = z
  .string()
  .trim()
  .regex(/^[0-9]{4,6}$/, 'an account code is 4 to 6 digits')

export const openingBalanceLine = z
  .object({
    accountCode: openingBalanceAccountCode,
    debitHalalas: halalas.default(0),
    creditHalalas: halalas.default(0),
    /** Free text for the line, e.g. "Stock counted 2026-10-20". Optional. */
    narration: z.string().trim().max(200).optional(),
  })
  .strict()
  .superRefine((line, ctx) => {
    const debit = line.debitHalalas > 0
    const credit = line.creditHalalas > 0
    if (debit === credit) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'a line carries either a debit or a credit, and a non-zero one',
        path: ['debitHalalas'],
      })
    }
  })

export type OpeningBalanceLine = z.infer<typeof openingBalanceLine>

/** A date, not an instant: an opening balance is as at the close of a calendar
 *  day in the workshop's own zone. */
export const openingBalanceDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'a date is written YYYY-MM-DD')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00Z`)
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
  }, 'that calendar date does not exist')

/** The whole opening entry. One request, all lines, and it must balance — the
 *  same rule (`checkJournalBalanced`) the ledger itself enforces, applied before
 *  anything is written so the refusal names the problem instead of a database
 *  error. */
export const openingBalanceRequest = z
  .object({
    entryDate: openingBalanceDate,
    /** What the figures were taken from, e.g. `TB-2026-10-24`. */
    ref: z.string().trim().max(64).optional(),
    narration: z.string().trim().min(3, 'say what this opening entry is').max(200),
    lines: z.array(openingBalanceLine).min(2, 'an opening entry needs at least two lines').max(60),
  })
  .strict()
  .superRefine((body, ctx) => {
    const failure = checkJournalBalanced(body.lines)
    if (failure) ctx.addIssue({ code: z.ZodIssueCode.custom, message: failure.message, path: ['lines'] })

    /* One line per account. Two lines against one account would net off in the
     * ledger, so the entry would balance and still not say what the operator
     * meant; a bookkeeper reading it back could not tell a typo from a
     * deliberate second posting. */
    const seen = new Set<string>()
    body.lines.forEach((line, index) => {
      if (seen.has(line.accountCode)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `account ${line.accountCode} appears more than once`,
          path: ['lines', index, 'accountCode'],
        })
      }
      seen.add(line.accountCode)
    })

    /* A zero total opens nothing and would post an entry with no money in it. */
    const total = body.lines.reduce((sum, line) => sum + line.debitHalalas, 0)
    if (total === 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'an opening entry needs a non-zero total', path: ['lines'] })
    }
  })

export type OpeningBalanceRequest = z.infer<typeof openingBalanceRequest>

/** One posted line as the reconciliation read returns it. */
export interface OpeningBalanceLineView {
  accountCode: string
  accountName: string
  /** The account's class — `Assets`, `Liabilities`, `Equity`, `Revenue`,
   *  `Expense` — so a reader can see which side the balance belongs on. */
  accountType: string
  debitHalalas: number
  creditHalalas: number
  narration: string | null
}

export interface OpeningBalanceEntryView {
  id: string
  /** The ledger's own code (`JE-2026-0001`). */
  code: string
  entryDate: string
  ref: string | null
  narration: string | null
  totalDebitHalalas: number
  totalCreditHalalas: number
  lines: OpeningBalanceLineView[]
}

/** What the opening-balance screen reads: whether the books are open, what the
 *  entry said, and the trial balance that follows from it.
 *
 *  `trialBalance.differenceHalalas` is the one number the operator checks
 *  against their own worksheet: zero means the chart's balances are on both
 *  sides equally. It is computed from `chart_of_accounts.balance_halalas`, the
 *  same column the trial-balance report reads, not recomputed from the request
 *  body — so a disagreement between what was asked for and what was written
 *  shows up here rather than being echoed back. */
export interface OpeningBalanceState {
  /** True once the base chart exists. Before the first opening entry a
   *  registered organization has no accounts at all, and nothing can post. */
  chartProvisioned: boolean
  chartAccounts: number
  posted: boolean
  entry: OpeningBalanceEntryView | null
  balances: {
    accountCode: string
    accountName: string
    accountType: string
    balanceHalalas: number
  }[]
  trialBalance: {
    debitHalalas: number
    creditHalalas: number
    differenceHalalas: number
  }
}
