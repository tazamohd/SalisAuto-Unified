/** The ledger as a user touches it: the chart of accounts, manual journal
 *  entries, and the fiscal period that decides whether either may still move.
 *
 *  Everything here exists because the ledger was, until now, writable only by
 *  the server to itself. `server/src/accounting/posting.ts` has always been the
 *  single gateway that turns a business event into a balanced entry, and the
 *  chart of accounts was read-only through the generic router. That is correct
 *  for an invoice and useless to an accountant, who needs to open an account,
 *  record an accrual the product has no document for, and then stop the month
 *  from moving underneath a filed return.
 *
 *  ── Three decisions worth stating, because they shape every screen ───────
 *
 *  **A manual entry is posted when it is created.** There is no draft journal
 *  entry in this product. Odoo keeps one and so does every ledger it was
 *  modelled on, and the cost is a second write path into `journal_lines` — the
 *  one thing `postJournalEntry` exists to prevent, and the one thing
 *  `drizzle/0106` makes the database refuse once an entry is posted. A
 *  half-finished entry has nothing worth saving (it is one form, submitted in
 *  one go), and the correction for a posted one is the correction a bookkeeper
 *  would make anyway: a reversal. So `journalEntryCreate` carries the whole
 *  entry, it is balanced before it is written, and it is final from the moment
 *  it is visible.
 *
 *  **A correction is a reversal, never an edit.** `journalEntryReverse` posts
 *  the mirror of an entry as a new entry. The database enforces one reversal
 *  per entry (`journal_entries_source_uniq` over `source`/`source_id`), so a
 *  double-click cannot double-reverse.
 *
 *  **A period is open or locked, and nothing else.** One lock, not Odoo's two
 *  (all-users and advisors), because two lock dates answer a question — "may
 *  this particular role still post into March?" — that the permission matrix
 *  already answers. Locking is `accounting:a`; posting is `accounting:c`.
 */
import { z } from 'zod'
import { halalas, isoDate } from '../primitives'
import { ACCOUNT_CLASSES } from './account'

/* ------------------------------------------------------------------ accounts */

/** The five account classes, spelled exactly as the seeded chart spells them.
 *
 *  The literals matter more than they look. `DEBIT_POSITIVE` in
 *  `server/src/accounting/posting.ts` and the trial balance's CASE in
 *  `server/src/routes/finance-reports.ts` both match on these strings, so
 *  `'Asset'` for `'Assets'` would post without complaint and then sit on the
 *  wrong side of every report — an error that balances.
 *
 *  The list is `ACCOUNT_CLASSES` from `./account` rather than a second copy of
 *  the same five strings. This file used to declare its own, under the names
 *  `accountType` / `AccountType`, and when finance F1-01 landed on `main` the
 *  barrel was exporting both those names twice — this module's five classes
 *  and `account.ts`'s Odoo technical types (`asset_receivable`, `equity`, …).
 *  Server code importing `AccountType` from `@salis/contract` silently got the
 *  five classes, which is why `posting.ts` and `coa-writers.ts` stopped
 *  typechecking. `AccountClass` in `./account` is this exact concept and keeps
 *  the name; nothing here re-exports it, so there is one list and one spelling
 *  of each name. */
const accountClass = z.enum(ACCOUNT_CLASSES)

/** Account codes are what a bookkeeper works in: `1100`, `1100.01`, `4000-A`.
 *
 *  Digits, letters, dots and hyphens, up to the column's 24 characters. An
 *  earlier draft required digits only; this repository's own charts already
 *  hold codes like `IMM-0A1B2C3D`, and real charts use dotted or suffixed
 *  sub-ledger codes under a parent, so digits-only would have refused data the
 *  product already contains. What is refused is prose — a space or any other
 *  punctuation — because a chart whose keys are sentences cannot be sorted into
 *  a trial balance.
 *
 *  This governs accounts opened through the form. The database deliberately
 *  carries no format constraint (see `drizzle/0149`): tighten what is new,
 *  grandfather what is already there. */
export const accountCode = z
  .string()
  .trim()
  .regex(
    /^[0-9A-Za-z][0-9A-Za-z.-]{1,23}$/,
    'An account code is 2 to 24 characters: digits, letters, dots and hyphens, for example 1100 or 1100.01.',
  )

/** SUPERSEDED by `accountCreate` in `./account` (finance F1-01), which the
 *  barrel exports instead — see the note in `entities/index.ts`. Kept declared
 *  because it differs in one real rule, not a detail: this pair refuses a
 *  re-code or a re-class of ANY account at the boundary, while F1-01 refuses it
 *  only once the account has journal lines. Nothing imports these two. */
export const accountCreate = z
  .object({
    code: accountCode,
    name: z.string().trim().min(1).max(200),
    type: accountClass,
    /** The parent account's id, for a chart with sub-ledgers. Null is a
     *  top-level account. */
    parentId: z.string().trim().min(1).max(26).nullable().optional(),
  })
  .strict()
export type AccountCreate = z.infer<typeof accountCreate>

/** What may change on an existing account.
 *
 *  Not `code`, and not `type`: both are read by the postings already in the
 *  ledger. Re-coding an account moves every historical line to a code that
 *  means something else, and re-classing one moves its balance to the other
 *  side of the trial balance without moving a single posting — the report
 *  changes and the ledger does not, which is the worst kind of wrong. An
 *  account coded or classed by mistake is retired and replaced.
 *
 *  Not `balanceHalalas` either: a balance is the sum of what has been posted,
 *  so it is moved by postings and by nothing else.
 *
 *  And not `version`: the optimistic-concurrency claim travels in the
 *  `If-Match-Version` header or as `_version`, both of which are in
 *  `SERVER_OWNED_KEYS` and rejected outright as body fields. A schema that
 *  invited one would be inviting a 400. */
export const accountUpdate = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    parentId: z.string().trim().min(1).max(26).nullable().optional(),
  })
  .strict()
export type AccountUpdate = z.infer<typeof accountUpdate>

/* ------------------------------------------------------------------ journals */

/** Which book an entry belongs to.
 *
 *  Odoo makes the journal a user's choice on every form and a record in its
 *  own right. Here it is derived from what produced the entry and stored so a
 *  report can group by it; nothing asks a user to pick one, because the answer
 *  is never in doubt. `misc` is the manual entry's book — Odoo's name for the
 *  same thing. */
export const journalKind = z.enum(['sales', 'purchase', 'bank', 'cash', 'misc'])
export type JournalKind = z.infer<typeof journalKind>

/** The `source` a posting carries → the book it belongs in.
 *
 *  Sources not named here fall to `misc`, which is the honest answer for an
 *  entry whose origin this map has not been taught yet: it is still grouped,
 *  and it is grouped as "other" rather than silently as a sale. */
const JOURNAL_BY_SOURCE: Readonly<Record<string, JournalKind>> = {
  invoice: 'sales',
  credit_note: 'sales',
  debit_note: 'sales',
  receipt: 'bank',
  payment: 'bank',
  gateway_payment: 'bank',
  card_refund: 'bank',
  supplier_bill: 'purchase',
  supplier_bill_payment: 'bank',
  /* Phase 2: money received from a customer before it is applied to invoices
   * (`routes/receivables.ts`) is a bank/cash receipt; an internal transfer
   * moves between two of the organization's own liquid accounts. An
   * allocation posts under `payment`, because it goes through the same
   * `settleInvoice` a counter payment does. */
  customer_payment: 'bank',
  internal_transfer: 'bank',
  supplier_bill_void: 'purchase',
  goods_receipt: 'purchase',
  expense: 'purchase',
  expense_payment: 'cash',
  payroll_run: 'misc',
  insurance_claim: 'misc',
  insurance_settlement: 'misc',
  reversal: 'misc',
  /* Phase 4A: the year-end close. `misc` is the right book for it — it is
   * nobody's sale, purchase or bank movement — and it is the book Odoo files
   * its own closing entry in. */
  year_end_close: 'misc',
}

/** The book an entry with this `source` belongs in. A manual entry has no
 *  source and belongs to `misc`. */
export function journalForSource(source: string | null | undefined): JournalKind {
  if (!source) return 'misc'
  return JOURNAL_BY_SOURCE[source] ?? 'misc'
}

/* ----------------------------------------------------------- journal entries */

/** One line of a manual entry: an account, and an amount on exactly one side.
 *
 *  A line carrying both a debit and a credit is not a line, it is two; a line
 *  carrying neither is not a line at all. Both are refused here rather than
 *  netted, because netting would quietly change what the accountant typed. */
export const journalEntryLine = z
  .object({
    accountCode,
    debitHalalas: halalas.optional(),
    creditHalalas: halalas.optional(),
    narration: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine(
    (line) => (line.debitHalalas ?? 0) > 0 !== ((line.creditHalalas ?? 0) > 0),
    { message: 'Each line carries an amount on one side: a debit or a credit, not both and not neither.' },
  )
export type JournalEntryLine = z.infer<typeof journalEntryLine>

/** A complete manual journal entry.
 *
 *  Twenty lines is not an accounting limit, it is a screen limit: past twenty
 *  the form stops being readable on a phone, and an entry that genuinely needs
 *  more is two entries or an import. The balance rule is not repeated here —
 *  `checkJournalBalanced` in `../rules/money` is the one copy of it, and both
 *  the server's posting gateway and the form's running total call it. */
export const journalEntryCreate = z
  .object({
    entryDate: isoDate,
    /** The document this entry refers to, in the accountant's own words —
     *  a bank advice number, a contract reference. Free text because it points
     *  outside this system; a reference to a document *inside* it arrives as a
     *  posting, not as a manual entry. */
    ref: z.string().trim().max(64).optional(),
    narration: z.string().trim().min(1, 'Say what this entry is for.').max(500),
    lines: z.array(journalEntryLine).min(2, 'A journal entry needs at least two lines.').max(20),
  })
  .strict()
export type JournalEntryCreate = z.infer<typeof journalEntryCreate>

/** Reversing an entry. The reason is required: a reversal is a visible
 *  admission that something was posted wrongly, and the next person to read
 *  the ledger needs to know what. The date is optional and defaults to today —
 *  a reversal is dated when it is made, not when the mistake was. */
export const journalEntryReverse = z
  .object({
    reason: z.string().trim().min(1, 'Say why this entry is being reversed.').max(500),
    entryDate: isoDate.optional(),
  })
  .strict()
export type JournalEntryReverse = z.infer<typeof journalEntryReverse>

/* ----------------------------------------------------------- fiscal periods */

/** A month, `YYYY-MM`. The period is the unit the close screen works in and
 *  the unit a VAT return is filed for. */
export const fiscalPeriodKey = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'A period is a month, written YYYY-MM.')

export const fiscalPeriodStatus = z.enum(['open', 'locked'])
export type FiscalPeriodStatus = z.infer<typeof fiscalPeriodStatus>

/** Locking a period. The note is optional and is the one place to record why
 *  this month was closed when it was ("VAT return filed 2026-02-28"). */
export const fiscalPeriodLock = z
  .object({ note: z.string().trim().max(500).optional() })
  .strict()
export type FiscalPeriodLock = z.infer<typeof fiscalPeriodLock>

/** Unlocking one. The reason is required, and for the opposite of the reversal
 *  rule above: reopening a closed month is the single most consequential thing
 *  on these screens, because a filed figure can change under it. */
export const fiscalPeriodUnlock = z
  .object({ reason: z.string().trim().min(1, 'Say why this period is being reopened.').max(500) })
  .strict()
export type FiscalPeriodUnlock = z.infer<typeof fiscalPeriodUnlock>

/** The period a date falls in. */
export function periodOf(isoDay: string): string {
  return isoDay.slice(0, 7)
}

/* --------------------------------------------------------- the year-end close */

/** The `source` the one year-end close entry of a fiscal year carries.
 *
 *  Named here rather than typed as a literal at each of its five call sites,
 *  because it is the value three different rules key off: the posting
 *  gateway's exemption from the period lock, the three reports that must leave
 *  the close out of a period's trading figures, and the journal map above. A
 *  second spelling of it would silently turn one of those three off. */
export const YEAR_END_CLOSE_SOURCE = 'year_end_close'

/** The account the close carries the year's result to.
 *
 *  Not in the seeded chart — like `1400` and `2200`, it is provisioned on
 *  first use by `PROVISIONED_ACCOUNTS` in `server/src/accounting/posting.ts`,
 *  so an organization that has never closed a year does not carry an empty
 *  equity account for it. */
export const RETAINED_EARNINGS_CODE = '3100'

/** Closing a fiscal year.
 *
 *  Only the year is asked for. Every figure the close posts — each revenue and
 *  expense account's movement over the year, and the net carried to retained
 *  earnings — is the server's own arithmetic over the posted ledger (§A10); a
 *  client that could send an amount could close a year at a number the ledger
 *  does not hold. The year is labelled by the calendar year the fiscal year
 *  *starts* in, which is what `?year=` already means on every finance report
 *  (D-001, `finance.fiscalYearStartMonth`).
 *
 *  The bounds are not an accounting rule, they are a typo guard: 2000 is
 *  before any organization in this system existed and 2200 is beyond any it
 *  will close. */
export const yearEndCloseCreate = z
  .object({
    year: z.number().int().min(2000).max(2200),
    /** Why this year was closed when it was, kept on the close row — the same
     *  role `note` plays on a period lock. */
    note: z.string().trim().max(500).optional(),
  })
  .strict()
export type YearEndCloseCreate = z.infer<typeof yearEndCloseCreate>
