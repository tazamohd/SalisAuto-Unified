/** Partial reconciles (finance F1-07): Odoo's `account.partial.reconcile`.
 *
 *  A partial says that `amountHalalas` of a debit line and the same amount of
 *  a credit line cancel out. Lines connected by partials form a group; when
 *  every line of a group has nothing left open, the group is fully reconciled
 *  and Odoo stamps a matching number on it (`account.full.reconcile`), here
 *  `fullReconcileNumber` on the partials and `matching_number` on the lines'
 *  reconcile state.
 */
import { z } from 'zod'

const id = z.string().min(1).max(26)

export const partialReconcile = z.object({
  id,
  debitLineId: id,
  creditLineId: id,
  amountHalalas: z.number().int().positive(),
  fullReconcileNumber: z.string().max(16).nullable(),
})
export type PartialReconcile = z.infer<typeof partialReconcile>

/** Body of a manual reconcile: the posted lines to match against each other. */
export const reconcileLinesBody = z.object({
  lineIds: z.array(id).min(2).max(200),
})
export type ReconcileLinesBody = z.infer<typeof reconcileLinesBody>

/** The printed matching number of the `n`-th fully reconciled group of an
 *  organization: `A00001`, `A00002`, … (Odoo's style; widens past 99 999). */
export function matchingNumberOf(n: number): string {
  if (!Number.isSafeInteger(n) || n < 1) throw new RangeError('matching number must be a positive integer')
  return `A${String(n).padStart(5, '0')}`
}
