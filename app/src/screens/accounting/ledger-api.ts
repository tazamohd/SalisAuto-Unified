/** The ledger actions as the accounting screens consume them (finance F2-07,
 *  and the year-end close of F2-08).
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
  reverseEntry(id: string, input: { reason: string; entryDate?: string; acknowledgeNegativeBalance?: boolean }) {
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
 *  `packages/contract/src/entities/account.ts` — one rule for an account code,
 *  the one the Add/Edit Account modal already validates against, so a journal
 *  line can always name an account the chart can hold.
 *
 *  It is deliberately NOT digits-only: this repository's own charts hold codes
 *  like `IMM-0A1B2C3D`, and real charts use dotted sub-ledger codes under a
 *  parent (`1100.01`). An earlier draft of this form refused codes the server
 *  accepted. `ledger-balance.test.ts` pins this against the contract, which is
 *  the only reason a second copy of the rule is safe to keep. */
export const ACCOUNT_CODE_RE = /^[0-9A-Za-z.\-_]{1,24}$/

/** The contract's own wording, verbatim, so the form's refusal and the
 *  server's read alike. `ledger-balance.test.ts` pins it. */
export const ACCOUNT_CODE_MESSAGE =
  'An account code is letters, digits, dots, dashes or underscores.'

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
  let unnamed = false
  let badCode = false
  for (const line of lines) {
    const debit = halalasOf(line.debit)
    const credit = halalasOf(line.credit)
    if (debit === null || credit === null) {
      malformed = true
      continue
    }
    const code = line.accountCode.trim()
    if (!code && debit === 0 && credit === 0) continue
    /* An amount with no account is the one row the submission would silently
     * drop — only lines naming an account are sent — so it is named here
     * rather than left to arrive as an unbalanced entry. */
    if (!code) unnamed = true
    else if (!ACCOUNT_CODE_RE.test(code)) badCode = true
    parsed.push({ debitHalalas: debit, creditHalalas: credit })
  }
  const debitHalalas = parsed.reduce((sum, line) => sum + line.debitHalalas, 0)
  const creditHalalas = parsed.reduce((sum, line) => sum + line.creditHalalas, 0)
  const failure = malformed
    ? 'An amount must be a number, with at most two decimal places.'
    : unnamed
      ? 'Each line with an amount names an account.'
      : badCode
        ? ACCOUNT_CODE_MESSAGE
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
 *  session, an unreachable server) get a client one.
 *
 *  `t` is taken rather than assumed, because the two sentences this function
 *  owns are the only user-facing strings in the accounting screens that are
 *  not written inside a component, and an Arabic session must not be shown
 *  English for them. The caller already has `t` from `usePreferences` — it is
 *  translating `fallback` with it — so passing it costs nothing and is the
 *  only way a plain function reaches the catalog. */
export function ledgerFailureMessage(
  error: unknown,
  fallback: string,
  t: (source: string) => string,
): string {
  if (error instanceof RepositoryError) {
    if (error.code === 'unauthenticated') return t('Your session has ended. Sign in and try again.')
    if (error.code === 'network') return t('The server could not be reached. Nothing was posted.')
    /* The server's own message, which is already localized by the API. */
    return error.message || fallback
  }
  return error instanceof Error ? error.message : fallback
}

/** True when the server refused an entry only because it would leave a bank or
 *  cash account below zero: the one refusal the poster may answer with "yes, it
 *  is meant to" (`acknowledgeNegativeBalance` in the contract). */
export function asksAboutNegativeBalance(error: unknown): boolean {
  return error instanceof RepositoryError && error.field === 'acknowledgeNegativeBalance'
}
