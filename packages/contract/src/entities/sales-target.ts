/** Sales targets — a revenue goal the organization sets for one period
 *  (`drizzle/0090_sales_targets.sql`).
 *
 *  A target is the one thing on the sales screen the ledger cannot answer:
 *  what the organization *intended* to sell. Everything beside it — the
 *  `achievementHalalas` it is measured against — is derived from the invoices
 *  the organization actually raised over the same period, never stored here,
 *  so target and achievement can never drift (the same discipline as
 *  `budget.ts`, whose actual comes from posted journal lines over the account
 *  and period, and `routes/technician-leaderboard.ts`, whose revenue is summed
 *  in SQL over the whole tenant scope).
 *
 *  Scope is the organization, matching `budgets`. What is **not** modelled, on
 *  purpose:
 *   - A **per-advisor** target. The feature catalogue imagined a "Sales
 *     Performance" table crediting each advisor with their own revenue and
 *     achievement, but `invoices` carries no salesperson — only `created_by`,
 *     the user who typed the record, which is not a sales credit
 *     (`technician-leaderboard` attributes money only through a real
 *     assignment, `job_cards.assigned_tech_id`). Crediting revenue to an
 *     advisor would therefore be invented. A per-advisor target waits on a
 *     salesperson field on the sale itself.
 *   - A **per-branch** target. Honest in principle — invoices carry
 *     `branch_id` — but a branch-scoped caller already sees only its branch's
 *     invoices under RLS, so an organization target reads as that branch's
 *     progress for that branch (the `achievementScope` the list reports). A
 *     distinct per-branch goal is deferred rather than guessed at here.
 *
 *  Money is bigint halalas; a client never sends a formatted `"45,000 SAR"`.
 */
import { z } from 'zod'
import { halalas, isoDate } from '../primitives'

/** The period a target covers, as plain ISO dates (inclusive on both ends). */
const period = {
  periodStart: isoDate,
  periodEnd: isoDate,
}

export const salesTargetCreate = z
  .object({
    ...period,
    /** A target of zero or less is not a goal; the server also CHECKs `> 0`. */
    targetHalalas: halalas.refine((v) => v > 0, 'a sales target must be greater than zero'),
    notes: z.string().trim().max(1000).optional(),
  })
  .strict()
  .refine((b) => b.periodStart <= b.periodEnd, {
    message: 'The period must end on or after the day it starts.',
    path: ['periodEnd'],
  })
export type SalesTargetCreate = z.infer<typeof salesTargetCreate>

/** Editable in place: the goal, its period, and the note. `version` guards
 *  against a concurrent edit (optimistic lock). */
export const salesTargetUpdate = z
  .object({
    targetHalalas: halalas
      .refine((v) => v > 0, 'a sales target must be greater than zero')
      .optional(),
    periodStart: isoDate.optional(),
    periodEnd: isoDate.optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    version: z.number().int().min(0),
  })
  .strict()
export type SalesTargetUpdate = z.infer<typeof salesTargetUpdate>
