/** Expenses summary (F-165) — the server's whole-scope counts, so a screen
 *  never derives a status total from the page of rows it happens to hold.
 *  Counts only, in integer quantities; money on an expense is the row's own
 *  `amountHalalas`, never summed here. Categories are the free-text category
 *  trimmed to a label, with the empty category reported as an empty string.
 *
 *  Recording an expense (FI11) is `expenseCreate`, below: what
 *  `POST /accounting/expenses` accepts. */
import { z } from 'zod'
import { calendarDay, halalas, nonEmpty } from '../primitives'

export const EXPENSE_STATUSES = ['pending', 'approved', 'paid', 'rejected'] as const
export const expenseStatus = z.enum(EXPENSE_STATUSES)
export type ExpenseStatus = (typeof EXPENSE_STATUSES)[number]

const count = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)

export const expenseSummary = z
  .object({
    total: count,
    pending: count,
    approved: count,
    paid: count,
    rejected: count,
    categoryCount: count,
    categories: z.array(
      z
        .object({
          category: z.string().max(120),
          count,
        })
        .strict(),
    ),
  })
  .strict()
export type ExpenseSummary = z.infer<typeof expenseSummary>

/* ------------------------------------------------------- record an expense */

/** What `POST /accounting/expenses` accepts (FI11).
 *
 *  An expense holds the day it was incurred, a free-text category, an
 *  optional vendor and one amount. It carries no VAT, no description and no
 *  reference — there is no column for them (`expenses`, `finance-ops.ts`) — so
 *  none is accepted: `.strict()` turns a body that sends one into a 400 that
 *  names the field, rather than a field silently dropped that reads as saved.
 *
 *  Money is the caller's integer halalas, and more than zero: a SAR 0 expense
 *  posts nothing and means nothing. The row is recorded `pending`; no status
 *  is accepted here, because every status move is a named action with a
 *  ledger posting (`routes/expenses.ts`), and nothing is recognised in the
 *  ledger before approval. */
export const expenseCreate = z
  .object({
    /** The day the cost was incurred — the day its approval posts on. */
    expenseDate: calendarDay,
    category: nonEmpty.max(120),
    vendor: nonEmpty.max(200).optional(),
    amountHalalas: halalas.refine((value) => value > 0, 'an expense must be for more than SAR 0'),
  })
  .strict()
export type ExpenseCreate = z.infer<typeof expenseCreate>
