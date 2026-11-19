/** Expenses summary (F-165) — the server's whole-scope counts, so a screen
 *  never derives a status total from the page of rows it happens to hold.
 *  Counts only, in integer quantities; money on an expense is the row's own
 *  `amountHalalas`, never summed here. Categories are the free-text category
 *  trimmed to a label, with the empty category reported as an empty string. */
import { z } from 'zod'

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
