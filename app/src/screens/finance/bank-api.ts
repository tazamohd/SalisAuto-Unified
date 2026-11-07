/** Bank reconciliation as the screen consumes it — Phase 3 of
 *  docs/plans/FINANCE_ODOO_PARITY_PLAN.md.
 *
 *  The transport is `bankApi` in `data/repository.ts`. This module adds what a
 *  screen needs around it and a transport has no business holding, following
 *  `accounting/receivables-api.ts`:
 *
 *   - `require()`, which refuses honestly on the fixture build instead of
 *     resolving. Importing a statement writes rows and a match records a
 *     reconciliation; a success invented here would be the fake completion
 *     this project gates against, and the next read would contradict it.
 *   - the failure mapping, so the server's own sentence reaches the user — it
 *     is the only party that knows which control refused (the matrix, an
 *     unknown column, a line already held, a draft entry, an unconfigured
 *     feed). A 503 from the bank-feed port carries its wording in Arabic and
 *     English, and `feedRefusal` hands back the one the user reads.
 *   - the downloadable CSV template, built from the column list the server
 *     accepts rather than typed out again.
 *   - `rankSuggestions`, a transcription of the contract's ordering so a list
 *     the screen re-sorts cannot disagree with the server about which match is
 *     better.
 *
 *  **The rules are transcribed, not imported.** `@salis/contract` is not one
 *  of the app's dependencies and adding it means editing `app/package.json`,
 *  which is serialised through the orchestrator — the same constraint
 *  `receivables-api.ts` documents and handles the same way. So
 *  `compareSuggestions` and the vocabularies in `data/repository/apis-bank.ts`
 *  are transcriptions of `compareBankMatches` and the three constant lists in
 *  `packages/contract/src/rules/bank-reconciliation.ts` and
 *  `packages/contract/src/entities/bank-reconciliation.ts`, and
 *  `app/tests/bank-reconciliation-parity.test.ts` imports each original
 *  directly and drives the pairs over the same cases. **If that parity test is
 *  deleted, delete these with it** and leave the list in the order the server
 *  sent it: an unverified second copy of a rule about money is worse than no
 *  copy.
 *
 *  **There is deliberately no transcription of `scoreBankMatch`.** The screen
 *  never needs one: every score, confidence band, delta and day gap arrives
 *  from the server, which computed it from the one ranking function. A second
 *  scorer here would be a second opinion about which book entry a bank line
 *  is, and the two would drift the first time a weight changed.
 */
import {
  BANK_IMPORT_COLUMNS,
  RepositoryError,
  bankApi,
  isLive,
  type BankApi,
  type BankMatchQueue,
  type BankMatchSuggestion,
  type BankMatchTarget,
} from '@/data/repository'

function require(): BankApi {
  if (!bankApi || !isLive) {
    throw new RepositoryError(
      'unsupported',
      'Importing a statement and reconciling its lines need the live API. Set VITE_API_URL to run against it.',
    )
  }
  return bankApi
}

export const bank = {
  importStatement(input: { csv: string; bankAccount?: string }, options?: { dryRun?: boolean }) {
    return require().importStatement(input, options)
  },
  matchQueue(): Promise<BankMatchQueue> {
    return require().matchQueue()
  },
  match(lineId: string, target?: BankMatchTarget) {
    return require().match(lineId, target)
  },
  sync() {
    return require().sync()
  },
}

/** True when the API is there to write to. The import panel stays visible
 *  without it and says why it cannot submit, rather than disappearing. */
export const bankWritable = Boolean(bankApi) && isLive

/** The header line of the CSV the server accepts, plus one worked example
 *  row, so the file a user starts from cannot drift from the file the server
 *  will take. The example is a plainly-labelled sample of the *format* — the
 *  amount is in halalas, which is the one thing a spreadsheet gets wrong — and
 *  it is never imported: it is a download, and the user replaces it. */
export function importTemplateCsv(): string {
  return [
    BANK_IMPORT_COLUMNS.join(','),
    '2026-08-03,Transfer in,TRF-0041,SNB Current,184000,credit',
    '2026-08-04,Account fee,FEE-0801,SNB Current,5000,debit',
  ].join('\n')
}

/** The server's own sentence for a failed import or match, in the reader's
 *  language where the server sent both.
 *
 *  The 503 from the bank-feed port carries `messages.en` and `messages.ar`
 *  precisely so neither side keeps its own copy of the wording in step — the
 *  same arrangement every unconfigured integration in this product uses. */
export function bankFailureMessage(error: unknown, fallback: string, language?: 'en' | 'ar'): string {
  if (error instanceof RepositoryError) {
    const both = error.messages
    if (both) return language === 'ar' ? both.ar : both.en
    if (error.message) return error.message
  }
  if (error instanceof Error && error.message) return error.message
  return fallback
}

/** True when this failure is the bank feed saying no provider is configured,
 *  rather than something going wrong. The screen renders it as a standing
 *  state ("import the CSV instead"), not as an error to retry. */
export function isFeedNotConfigured(error: unknown): boolean {
  return error instanceof RepositoryError && error.code === 'external_dependency_unavailable'
}

/** Orders suggestions best first — a transcription of `compareBankMatches` in
 *  `packages/contract/src/rules/bank-reconciliation.ts`.
 *
 *  Score, then the closer amount, then the closer date, then the id. The last
 *  tie-break is what makes it deterministic: a list that reshuffled between
 *  two reads of one statement would make the accountant distrust all of it.
 *  The server already sends them in this order; this exists so a screen that
 *  filters or merges the list cannot put them in a different one. */
export function compareSuggestions(a: BankMatchSuggestion, b: BankMatchSuggestion): number {
  if (a.score !== b.score) return b.score - a.score
  if (a.amountDeltaHalalas !== b.amountDeltaHalalas) return a.amountDeltaHalalas - b.amountDeltaHalalas
  if (a.dayGap !== b.dayGap) return a.dayGap - b.dayGap
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

export function rankSuggestions(rows: readonly BankMatchSuggestion[]): BankMatchSuggestion[] {
  return [...rows].sort(compareSuggestions)
}

/** The match body for one suggestion: exactly one reference, chosen by kind.
 *  One place, so the screen cannot send two and be refused for it. */
export function targetFor(suggestion: BankMatchSuggestion): BankMatchTarget {
  if (suggestion.kind === 'receipt') return { receiptId: suggestion.id }
  if (suggestion.kind === 'payment') return { paymentId: suggestion.id }
  return { journalEntryId: suggestion.id }
}

/** The English label for a scoring reason. The Arabic is in the i18n
 *  catalogue, which is why these are plain strings a `t()` call wraps. */
export const MATCH_REASON_LABEL: Readonly<Record<string, string>> = {
  amount_exact: 'Amount matches exactly',
  amount_near: 'Amount is within one riyal',
  same_day: 'Same day',
  within_three_days: 'Within three days',
  within_seven_days: 'Within a week',
  reference_exact: 'Reference matches',
  reference_partial: 'Reference partly matches',
}

/** The English label for a book-side kind. */
export const MATCH_KIND_LABEL: Readonly<Record<string, string>> = {
  receipt: 'Receipt',
  payment: 'Payment on account',
  journal_entry: 'Journal entry',
  none: 'No book entry',
}
