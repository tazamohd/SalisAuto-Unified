/** Bank statement import and the reconciliation match queue (finance F2-10).
 *
 *  Three things live here, and one decision behind each.
 *
 *  **The import is a CSV, and the CSV is ours.** Every bank in the Kingdom
 *  exports a different shape, and there is no standard to code against. The
 *  honest move is to publish one column set, refuse anything else by name, and
 *  let the accountant map their download onto it in the spreadsheet they
 *  already have open — rather than guess at a bank's header row and silently
 *  read a debit as a credit. `BANK_STATEMENT_IMPORT_SPEC` is that column set,
 *  and it is read by the same `parseCsv` / `checkImportHeaders` /
 *  `validateImportRow` helpers the fuel-log importer uses (`entities/csv.ts`,
 *  `entities/data-import.ts`), so an import can never accept a row a single
 *  create would refuse.
 *
 *  **A live bank feed is not here, and is not anywhere.** It is a third-party
 *  dependency with no provider contracted: it gets a port
 *  (`server/src/gov/ports/bank-feed.ts`), an explicit `GovAccessNotConfigured`
 *  refusal, and a file of open questions (`docs/gov-access/bank-feed.md`),
 *  which is register row **G-21**. No endpoint, field name or signing scheme
 *  is guessed anywhere in this package. `BANK_FEED_NOT_CONFIGURED_MESSAGE` is
 *  the wording both sides render for that refusal.
 *
 *  **A match is a suggestion until a person accepts it.** `scoreBankMatch` in
 *  `rules/bank-reconciliation.ts` ranks candidates; nothing auto-accepts, at
 *  any score. The reason is in the ranking itself: amount and date agreement
 *  are cheap to fake by coincidence — a workshop that takes four SAR 350
 *  payments on a Tuesday has four perfect candidates for one statement line,
 *  and only the person reading the statement knows which. The score orders the
 *  list; it does not decide.
 *
 *  Money is integer halalas throughout. Nothing here divides, so nothing
 *  rounds.
 */
import { z } from 'zod'
import { calendarDay, halalas, nonEmpty, signedHalalas } from '../primitives'
import type { ImportSpec } from './data-import'
import type { LocalizedMessage } from './document-verification'

/* ------------------------------------------------------------------ import */

/** Which way the money went on the bank's own books. `credit` is a deposit
 *  into the account, `debit` a withdrawal — the same two words the
 *  `bank_statements.direction` column has carried since `drizzle/0005`. */
export const BANK_STATEMENT_DIRECTIONS = ['credit', 'debit'] as const
export const bankStatementDirection = z.enum(BANK_STATEMENT_DIRECTIONS)
export type BankStatementDirection = (typeof BANK_STATEMENT_DIRECTIONS)[number]

/** One line of an imported statement, as the CSV carries it.
 *
 *  `amountHalalas` is a **positive** magnitude and `direction` says which way:
 *  a signed column would make `-50` and `50 debit` two spellings of one line,
 *  and the first file that mixed them would reconcile half a statement with
 *  the sign flipped. The amount is in halalas like every other money column in
 *  this product — SAR 18.40 is `1840` — which is stated in the column name so
 *  a spreadsheet cannot mean something else by it. */
export const bankStatementImportRow = z
  .object({
    statementDate: calendarDay,
    description: nonEmpty.max(300),
    reference: z.string().trim().max(64).optional(),
    bankAccount: z.string().trim().max(120).optional(),
    amountHalalas: halalas.refine((v) => v > 0, 'a statement line of zero is not a movement'),
    direction: bankStatementDirection,
  })
  .strict()
export type BankStatementImportRow = z.infer<typeof bankStatementImportRow>

/** The accepted columns, in the order the template writes them. `bankAccount`
 *  is optional per row because a statement is usually one account and the
 *  importer takes it once for the whole file; a row that names its own wins,
 *  so one file may carry two accounts. */
export const BANK_STATEMENT_IMPORT_SPEC: ImportSpec = {
  entity: 'bankStatements',
  module: 'accounting',
  columns: [
    { name: 'statementDate', kind: 'text' },
    { name: 'description', kind: 'text' },
    { name: 'reference', kind: 'text' },
    { name: 'bankAccount', kind: 'text' },
    { name: 'amountHalalas', kind: 'int' },
    { name: 'direction', kind: 'text' },
  ],
  schema: bankStatementImportRow,
}

/** The header line of the template the screen offers for download, so the file
 *  a user starts from and the file the server accepts cannot drift. */
export const BANK_STATEMENT_IMPORT_HEADER = BANK_STATEMENT_IMPORT_SPEC.columns
  .map((column) => column.name)
  .join(',')

/** The import body. `bankAccount` applies to every row that does not name its
 *  own — one statement, one account, typed once. */
export const bankStatementImportRequest = z
  .object({
    csv: z.string().min(1, 'the CSV is empty'),
    bankAccount: z.string().trim().max(120).optional(),
  })
  .strict()
export type BankStatementImportRequest = z.infer<typeof bankStatementImportRequest>

/* ------------------------------------------------------------- the summary */

const statementCount = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)

/** Why an account with an opening balance is reported without a balance.
 *  `branch_scope`: the reader does not see every branch's lines. */
export const BANK_BALANCE_WITHHELD_REASONS = ['branch_scope'] as const

/** One bank account's statement totals: the lines grouped by the account
 *  label the import gave them (`account` is null for lines imported without
 *  one). Movement is signed: credits add and debits subtract.
 *
 *  The balance side is all of `openingBalanceHalalas`, `openingAsOf` and
 *  `balanceHalalas`, or none of them. An account takes an opening balance
 *  (FI6, `bankAccountOpeningBalance`), and the balance is then the opening
 *  balance plus the movement of the lines dated **after** `openingAsOf`
 *  — `movementSinceOpeningHalalas`, shown beside it so the figure can be
 *  checked rather than trusted. Until an opening balance is recorded all
 *  three are null, because an imported statement says how an account moved
 *  and never what it held: the screen reads that as "no opening balance".
 *  A negative balance is an overdrawn account.
 *
 *  The opening balance is the organization's and a statement line can belong
 *  to a branch, so a reader confined to a branch cannot be given a balance:
 *  the opening figure plus the lines they see is a wrong number. For them an
 *  opened account carries `openingBalanceHalalas` and `openingAsOf`, the other
 *  two null, and `balanceWithheld: 'branch_scope'` saying why. It depends on
 *  the reader alone, never on whether a line was hidden from them, and it is
 *  absent for an account with no opening balance: nothing is withheld there.
 *
 *  An account with an opening balance and no lines yet is listed, with every
 *  count 0 and both statement days null. */
export const bankAccountSummaryRow = z
  .object({
    account: z.string().max(120).nullable(),
    lineCount: statementCount,
    matchedCount: statementCount,
    unmatchedCount: statementCount,
    creditHalalas: halalas,
    debitHalalas: halalas,
    netMovementHalalas: signedHalalas,
    matchedNetMovementHalalas: signedHalalas,
    unmatchedNetMovementHalalas: signedHalalas,
    /** The earliest and the latest statement day among the lines; null when there are none. */
    firstStatementDate: calendarDay.nullable(),
    lastStatementDate: calendarDay.nullable(),
    openingBalanceHalalas: signedHalalas.nullable(),
    openingAsOf: calendarDay.nullable(),
    movementSinceOpeningHalalas: signedHalalas.nullable(),
    balanceHalalas: signedHalalas.nullable(),
    /** Why an opened account comes without its balance; absent otherwise. */
    balanceWithheld: z.enum(BANK_BALANCE_WITHHELD_REASONS).optional(),
  })
  .strict()
  .superRefine((row, ctx) => {
    /* A withheld balance is exactly this: the opening figure and its day,
     * and neither the movement since nor the balance. */
    if (row.balanceWithheld !== undefined) {
      if (
        row.openingBalanceHalalas === null ||
        row.openingAsOf === null ||
        row.movementSinceOpeningHalalas !== null ||
        row.balanceHalalas !== null
      ) {
        ctx.addIssue({ code: 'custom', path: ['balanceWithheld'], message: 'a withheld balance carries the opening balance and its day, and nothing derived from them' })
      }
      return
    }
    /* Otherwise the balance side is all four fields or none: an opening figure
     * with no balance beside it, and no reason given, is a half-truth a screen
     * would draw as a number. */
    const side = [row.openingBalanceHalalas, row.openingAsOf, row.movementSinceOpeningHalalas, row.balanceHalalas]
    const present = side.filter((value) => value !== null).length
    if (present !== 0 && present !== side.length) {
      ctx.addIssue({ code: 'custom', message: 'a bank account’s balance is reported whole or not at all' })
      return
    }
    /* And it adds up: the balance is the opening balance plus the movement
     * since its day, to the halala. A summary that says otherwise is refused
     * at the boundary rather than shown. */
    if (
      row.openingBalanceHalalas !== null &&
      row.movementSinceOpeningHalalas !== null &&
      row.balanceHalalas !== null &&
      row.openingBalanceHalalas + row.movementSinceOpeningHalalas !== row.balanceHalalas
    ) {
      ctx.addIssue({ code: 'custom', path: ['balanceHalalas'], message: 'the balance is the opening balance plus the movement since its day' })
    }
  })
export type BankAccountSummaryRow = z.infer<typeof bankAccountSummaryRow>

/** `GET /accounting/bank-accounts/summary`: every account of the caller's
 *  organization, with totals over all of them. The totals cover lines only —
 *  a sum of balances would leave out every account without an opening
 *  balance and read low by exactly those. */
export const bankAccountSummary = z.object({
  accounts: z.array(bankAccountSummaryRow),
  totals: z.object({
    accountCount: statementCount,
    lineCount: statementCount,
    matchedCount: statementCount,
    unmatchedCount: statementCount,
    creditHalalas: halalas,
    debitHalalas: halalas,
    netMovementHalalas: signedHalalas,
    matchedNetMovementHalalas: signedHalalas,
    unmatchedNetMovementHalalas: signedHalalas,
  }).strict(),
}).strict()
export type BankAccountSummary = z.infer<typeof bankAccountSummary>

/* ---------------------------------------------------- the opening balance */

/** What `PUT /accounting/bank-accounts/opening-balance` records (FI6): the
 *  balance one bank account held at the close of a day, before any statement
 *  line dated after it.
 *
 *  `account` is the label exactly as the statement lines carry it
 *  (`bankAccount` on the import), so the balance joins the right lines. An
 *  account of that name need not have lines yet: a new account is given its
 *  opening balance before its first statement is imported. There is one
 *  balance per account — recording it again replaces it, and the audit trail
 *  keeps the figure it replaced.
 *
 *  The balance is signed and in whole halalas: an account can be overdrawn
 *  on the day it opens in the books. It is the bank's own figure, entered by
 *  the accountant from the bank statement. Nothing is posted to the ledger
 *  by it: this is the bank side of the reconciliation, and the ledger's own
 *  opening balances are `POST /accounting/opening-balances`. */
export const bankAccountOpeningBalance = z
  .object({
    account: nonEmpty.max(120),
    openingBalanceHalalas: signedHalalas,
    asOf: calendarDay,
  })
  .strict()
export type BankAccountOpeningBalance = z.infer<typeof bankAccountOpeningBalance>

/* -------------------------------------------------------------- the feed */

/** The wording both sides render when someone asks for a live bank feed.
 *  Register row **G-21**; the open questions are in
 *  `docs/gov-access/bank-feed.md`. */
export const BANK_FEED_NOT_CONFIGURED_MESSAGE: LocalizedMessage = {
  en: 'No bank feed is connected, so statement lines cannot be fetched automatically. Import the statement your bank exports as a CSV instead.',
  ar: 'لا يوجد اتصال مباشر بالبنك، لذا لا يمكن جلب حركات كشف الحساب تلقائيًا. يمكنك استيراد كشف الحساب الذي يصدره البنك بصيغة CSV بدلًا من ذلك.',
}

/* --------------------------------------------------------------- the match */

/** What a statement line can be reconciled to.
 *
 *  Three book-side kinds, and `none` — which is not an absence of a decision
 *  but a decision: "this line is real, it is in our books nowhere, and I have
 *  ticked it off" (a bank fee somebody has not posted yet). The line records
 *  it as matched with no reference, exactly as it could before Phase 3. */
export const BANK_MATCH_KINDS = ['receipt', 'account_payment', 'journal_entry', 'none'] as const
export const bankMatchKind = z.enum(BANK_MATCH_KINDS)
export type BankMatchKind = (typeof BANK_MATCH_KINDS)[number]

/** How confident the ranking is, as a word rather than a number, so a screen
 *  renders a band and not a score it would have to interpret. */
export const BANK_MATCH_CONFIDENCES = ['high', 'medium', 'low'] as const
export type BankMatchConfidence = (typeof BANK_MATCH_CONFIDENCES)[number]
