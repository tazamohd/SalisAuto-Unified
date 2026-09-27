/** Budgets — a planned amount for one chart-of-accounts account over one
 *  period (BLK-013 wave 2, pack AA, `drizzle/0048_budgets.sql`).
 *
 *  A budget is the one thing on the finance screens the ledger cannot answer:
 *  what the organization *intended* to spend or earn. Everything beside it —
 *  the actual figure it is compared against — is derived from posted journal
 *  lines over the same account and period, never stored here.
 *
 *  The lifecycle is explicit and enforced by the server
 *  (`server/src/routes/budgets.ts`), not by the client's buttons:
 *
 *    draft ──submit──▶ submitted ──approve──▶ approved ──close──▶ closed
 *                         │
 *                         └──return──▶ draft
 *
 *  Approval goes through the existing approval authority: the `accounting:a`
 *  grant, the role's SAR ceiling against the budgeted amount, and segregation
 *  of duties (whoever submitted it may not approve it). `submittedAt`,
 *  `approvedAt` and `closedAt` are derived from the transition and are never
 *  accepted as input. */
import { z } from 'zod'
import { halalas, isoDate } from '../primitives'

export const budgetStatus = z.enum(['draft', 'submitted', 'approved', 'closed'])
export type BudgetStatus = z.infer<typeof budgetStatus>

/** The budget state machine. A transition not listed here is refused with 422. */
export const BUDGET_TRANSITIONS: Readonly<Record<BudgetStatus, readonly BudgetStatus[]>> = {
  draft: ['submitted'],
  submitted: ['approved', 'draft'],
  approved: ['closed'],
  closed: [],
}

export function canBudgetTransition(from: BudgetStatus, to: BudgetStatus): boolean {
  return BUDGET_TRANSITIONS[from].includes(to)
}

const period = {
  periodStart: isoDate,
  periodEnd: isoDate,
}

export const budgetCreate = z
  .object({
    accountCode: z.string().trim().min(1).max(24),
    ...period,
    amountHalalas: halalas.refine((v) => v > 0, 'a budget must be greater than zero'),
    notes: z.string().trim().max(1000).optional(),
  })
  .strict()
  .refine((b) => b.periodStart <= b.periodEnd, {
    message: 'The period must end on or after the day it starts.',
    path: ['periodEnd'],
  })
export type BudgetCreate = z.infer<typeof budgetCreate>

/** Editable while the budget is a draft, and only then. Status is not here:
 *  it moves through `budgetTransition`, never a patch. */
export const budgetUpdate = z
  .object({
    amountHalalas: halalas.refine((v) => v > 0, 'a budget must be greater than zero').optional(),
    periodStart: isoDate.optional(),
    periodEnd: isoDate.optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    version: z.number().int().min(0),
  })
  .strict()
export type BudgetUpdate = z.infer<typeof budgetUpdate>

export const budgetTransition = z
  .object({
    to: budgetStatus,
    /** Required when a submitted budget is returned to draft. */
    reason: z.string().trim().min(1).max(500).optional(),
  })
  .strict()
export type BudgetTransition = z.infer<typeof budgetTransition>
