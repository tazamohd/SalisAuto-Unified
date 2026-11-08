/** The ledger actions as the accounting screens consume them — Phase 1 of
 *  docs/plans/FINANCE_ODOO_PARITY_PLAN.md.
 *
 *  The transport is `ledgerApi` in `data/repository.ts`. This module adds what
 *  a screen needs around it and a transport has no business holding, following
 *  `payables-api.ts`:
 *
 *   - `require()`, which refuses honestly on the fixture build instead of
 *     resolving. Posting an entry, reversing one and locking a month all move
 *     the general ledger or decide whether it may move; a success invented
 *     here would be the fake completion this project gates against, and the
 *     next report the user opened would contradict it.
 *   - the failure mapping, so the server's own sentence reaches the user — it
 *     is the only party that knows which control refused (the matrix, the
 *     balance rule, a locked period, a second reversal).
 *   - `totalsOf`, the running total the form shows while it is being typed,
 *     and whether the entry would post.
 *
 *  **The balance rule is transcribed, not imported.** `@salis/contract` is not
 *  one of the app's dependencies and adding it means editing
 *  `app/package.json`, which is serialised through the orchestrator — the same
 *  constraint `screens/finance/money.ts` documents and handles the same way. So
 *  `checkBalanced` below is a transcription of `checkJournalBalanced` in
 *  `packages/contract/src/rules/money.ts`, and `app/tests/ledger-balance.test.ts`
 *  imports that rule directly and drives both over the same cases. **If that
 *  parity test is deleted, delete `checkBalanced` with it** and leave the form
 *  to the server's refusal: an unverified second copy of the rule that decides
 *  whether a posting is accepted is worse than no copy.
 */
import {
  RepositoryError,
  isLive,
  ledgerApi,
  type JournalEntryInput,
  type LedgerApi,
} from '@/data/repository'

function require(): LedgerApi {
  if (!ledgerApi || !isLive) {
    throw new RepositoryError(
      'unsupported',
      'Posting to the ledger needs the live API. Set VITE_API_URL to run against it.',
    )
  }
  return ledgerApi
}

export const ledger = {
  createEntry(input: JournalEntryInput) {
    return require().createEntry(input)
  },
  entryLines(id: string) {
    return require().entryLines(id)
  },
  reverseEntry(id: string, input: { reason: string; entryDate?: string }) {
    return require().reverseEntry(id, input)
  },
  periods(months?: number) {
    return require().periods(months)
  },
  yearEndCloses() {
    return require().yearEndCloses()
  },
  closeYear(input: { year: number; note?: string }) {
    return require().closeYear(input)
  },
  lockPeriod(period: string, note?: string) {
    return require().lockPeriod(period, note)
  },
  unlockPeriod(period: string, reason: string) {
    return require().unlockPeriod(period, reason)
  },
}

/** True when the API is there to post to. The forms stay visible without it
 *  and say why they cannot submit, rather than disappearing. */
export const ledgerWritable = Boolean(ledgerApi) && isLive

/** Transcribed from `accountCode` in
 *  `packages/contract/src/entities/ledger.ts`: 2 to 24 characters of digits,
 *  letters, dots and hyphens, starting alphanumeric.
 *
 *  It is deliberately NOT digits-only. The form carried `^\\d{3,8}$` until the
 *  contract was widened for subledger codes (`1100.01`) and the letter-bearing
 *  codes real tenants already hold, and the two then disagreed for three
 *  commits: the server and `drizzle/0149` accepted a code this form refused.
 *  `ledger-balance.test.ts` now pins them together, which is the only reason a
 *  second copy of the rule is safe to keep.
 *
 *  Since F1-01 the Add/Edit Account modal no longer validates codes with this
 *  constant — it validates the whole body against `accountCreate` from
 *  `entities/account.ts`, whose own code rule is WIDER (1 to 24 characters and
 *  underscores allowed, no leading-character rule). So two account-code rules
 *  now coexist in the contract and this constant governs only what it still
 *  pins: the `accountCode` of a journal line in `entities/ledger.ts`. Which of
 *  the two the chart should enforce is a product decision, recorded in
 *  docs/plans/FINANCE_ODOO_PARITY_PLAN.md; nothing is broken either way,
 *  because neither rule is applied twice to the same field. */
export const ACCOUNT_CODE_RE = /^[0-9A-Za-z][0-9A-Za-z.-]{1,23}$/

export const ACCOUNT_CODE_MESSAGE =
  'An account code is 2 to 24 characters: digits, letters, dots and hyphens, for example 1100 or 1100.01.'

/** Transcribed from `checkJournalBalanced` in
 *  `packages/contract/src/rules/money.ts` — see the header. Same two rules, in
 *  the same order, returning the same two sentences, so the message the form
 *  shows is the message the server would have sent. */
export function checkBalanced(
  lines: readonly { debitHalalas: number; creditHalalas: number }[],
): string | null {
  if (lines.length < 2) return 'A journal entry needs at least two lines.'
  const debits = lines.reduce((sum, line) => sum + line.debitHalalas, 0)
  const credits = lines.reduce((sum, line) => sum + line.creditHalalas, 0)
  if (debits !== credits) return 'Journal entry debits must equal credits.'
  return null
}

export interface DraftLine {
  accountCode: string
  /** As typed, in SAR. Parsed to halalas only when the entry is submitted, so
   *  a half-typed "1.2" is not rounded under the user's cursor. */
  debit: string
  credit: string
  narration: string
}

export function emptyLine(): DraftLine {
  return { accountCode: '', debit: '', credit: '', narration: '' }
}

/** SAR as typed → integer halalas, or null when it is not a number.
 *
 *  Blank is zero, which is how an untouched side of a line reads. Everything
 *  else must parse: "1,500.50" is accepted because that is how the amount is
 *  displayed back, and anything that is not a number at all is rejected rather
 *  than silently becoming zero — a line that posts nothing is the one mistake
 *  the user would not see. */
export function halalasOf(typed: string): number | null {
  const cleaned = typed.replace(/[\s,]/g, '')
  if (cleaned === '') return 0
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  return Math.round(Number(cleaned) * 100)
}

export interface DraftTotals {
  debitHalalas: number
  creditHalalas: number
  differenceHalalas: number
  /** The contract's refusal, or null when the lines would post. */
  failure: string | null
}

/** The running total under the form, and whether it would post.
 *
 *  `checkBalanced` is the transcription of the rule `postJournalEntry` itself
 *  calls, held in step by the parity test named in the header, so "Post" is
 *  enabled exactly when the server would accept. Lines that are still blank
 *  are left out of the count rather
 *  than counted as zero, so an empty third row does not read as an error while
 *  the first two already balance.
 */
export function totalsOf(lines: readonly DraftLine[]): DraftTotals {
  const parsed: { debitHalalas: number; creditHalalas: number }[] = []
  let malformed = false
  for (const line of lines) {
    const debit = halalasOf(line.debit)
    const credit = halalasOf(line.credit)
    if (debit === null || credit === null) {
      malformed = true
      continue
    }
    if (!line.accountCode.trim() && debit === 0 && credit === 0) continue
    parsed.push({ debitHalalas: debit, creditHalalas: credit })
  }
  const debitHalalas = parsed.reduce((sum, line) => sum + line.debitHalalas, 0)
  const creditHalalas = parsed.reduce((sum, line) => sum + line.creditHalalas, 0)
  const failure = malformed
    ? 'An amount must be a number, with at most two decimal places.'
    : checkBalanced(parsed)
  return {
    debitHalalas,
    creditHalalas,
    differenceHalalas: debitHalalas - creditHalalas,
    failure,
  }
}

/** What to put in front of the user when an action fails. The server's wording
 *  wins wherever it has any; only the failures it has no sentence for (a dead
 *  session, an unreachable server) get a client one. */
export function ledgerFailureMessage(error: unknown, fallback: string): string {
  if (error instanceof RepositoryError) {
    if (error.code === 'unauthenticated') return 'Your session has ended. Sign in and try again.'
    if (error.code === 'network') return 'The server could not be reached. Nothing was posted.'
    return error.message || fallback
  }
  return error instanceof Error ? error.message : fallback
}
