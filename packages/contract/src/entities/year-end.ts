/** Closing a fiscal year (finance F2-08).
 *
 *  At a year end revenue and expense stop being balances and become a result.
 *  The close entry debits every revenue account by its movement over the year,
 *  credits every expense account by its, and carries the net to retained
 *  earnings — so the year's trading ends at zero in the P&L accounts and sits
 *  in equity, which is where the following year's accountant looks for it.
 *
 *  Why this is its own module rather than three more exports in `./ledger`:
 *  the close is the one posting that is *exempt* from the month lock that
 *  module describes, and the exemption is the only reason these three values
 *  are shared at all. Keeping them together, under a header that says so,
 *  means nobody has to read the lock's rules to find the hole in them.
 *
 *  Nothing here is a number the client may choose. The request carries a year;
 *  every figure the close posts is the server's own arithmetic over the posted
 *  ledger (§A10).
 */
import { z } from 'zod'

/** The `source` the one year-end close entry of a fiscal year carries.
 *
 *  Named here rather than typed as a literal at each call site, because it is
 *  the value two different rules key off: the posting gateway's exemption from
 *  the period lock, and the three reports that must leave the close out of a
 *  period's trading figures. A second spelling of it would silently turn one
 *  of those rules off. */
export const YEAR_END_CLOSE_SOURCE = 'year_end_close'

/** The account the close carries the year's result to.
 *
 *  `3100 Retained Earnings` is in the seeded chart
 *  (`server/src/accounting/templates/sa-garage.ts`) with the Odoo account type
 *  `equity_unaffected` — the type that means exactly this: equity that is not
 *  the current year's result. Nothing provisions it on the fly, so an
 *  organization whose chart was imported without a `3100` is told that it has
 *  no retained-earnings account rather than having one created underneath it
 *  mid-close. */
export const RETAINED_EARNINGS_CODE = '3100'

/** Closing a fiscal year.
 *
 *  Only the year is asked for. The year is labelled by the calendar year the
 *  fiscal year *starts* in, which is what `?year=` already means on every
 *  finance report (D-001, `finance.fiscalYearStartMonth`).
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
