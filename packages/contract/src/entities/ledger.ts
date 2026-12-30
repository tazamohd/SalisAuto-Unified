/** The ledger as an accountant touches it: manual journal entries, and the
 *  fiscal period that decides whether the ledger may still move.
 *
 *  `server/src/accounting/posting.ts` has always been the single gateway that
 *  turns a business event into a balanced entry. That is correct for an invoice
 *  and not enough for an accountant, who needs to record an accrual the product
 *  has no document for, and then stop a month from moving underneath a filed
 *  return.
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
 *
 *  The chart of accounts is not here: `./account` (finance F1-01) owns the
 *  account shapes, including the code format a line below refers to.
 */
import { z } from 'zod'
import { halalas, isoDate } from '../primitives'
import { accountCode } from './account'

/* ----------------------------------------------------------- journal entries */

/** One line of a manual entry: an account, and an amount on exactly one side.
 *
 *  A line carrying both a debit and a credit is not a line, it is two; a line
 *  carrying neither is not a line at all. Both are refused here rather than
 *  netted, because netting would quietly change what the accountant typed.
 *
 *  The account is named by `accountCode` from `./account` — the same rule the
 *  account form accepts — so a line can always name an account the chart can
 *  hold. A second, stricter copy of that rule here would refuse codes this
 *  product already creates. */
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

/** The poster has seen that this entry leaves a bank or cash account below zero
 *  and means it.
 *
 *  A bank account can be overdrawn and a correction can pass through a negative
 *  figure, so a negative balance is not refused for good. But it is far more
 *  often a mistyped side, so without this flag the server refuses the entry
 *  (422, `field: 'acknowledgeNegativeBalance'`), names the account and the
 *  balance it would reach, and writes nothing. With it the entry is posted and
 *  the audit row records which accounts went below zero. */
const acknowledgeNegativeBalance = z.boolean().optional()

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
    acknowledgeNegativeBalance,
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
    acknowledgeNegativeBalance,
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

/** A month is locked, and may be reopened with a reason — unless its fiscal
 *  year has been closed, which the period route refuses separately. A month
 *  with no row at all is open. */
export const FISCAL_PERIOD_STATUS_TRANSITIONS: Readonly<Record<FiscalPeriodStatus, readonly FiscalPeriodStatus[]>> = {
  open: ['locked'],
  locked: ['open'],
}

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
