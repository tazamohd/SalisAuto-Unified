/** Stock held per branch, and the cross-branch view of it (0137).
 *
 *  `parts.on_hand` is the organization's total for a part. `part_branch_stock`
 *  splits that total across the branches whose shelves hold it; whatever the
 *  rows do not account for is stock not yet allocated to any branch (a part
 *  created by an organization-wide account, or stock that predates 0137 on a
 *  part with no home branch). Every movement says which branch it touched, and
 *  a transfer takes from one branch's row and adds to another's in the same
 *  transaction, so the split and the total are written together.
 *
 *  **Quantities only.** A branch-scoped account sees every branch's quantity
 *  for every part, because "branch B has three" is the whole point of the
 *  view. It never sees cost or sell price through this surface: the response
 *  below has no field that could carry either.
 */
import { z } from 'zod'

export const BRANCH_STOCK_PAGE_MAX = 200

export const branchStockQuery = z.object({
  /** Matched literally against the SKU and the name (`%` and `_` escaped). */
  q: z.string().trim().max(80).optional(),
  /** Only parts at or below their reorder level somewhere — at a branch that
   *  holds some, or in the organization total. */
  low: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value === 'true'),
  limit: z.coerce.number().int().min(1).max(BRANCH_STOCK_PAGE_MAX).default(50),
  offset: z.coerce.number().int().min(0).default(0),
})
export type BranchStockQuery = z.infer<typeof branchStockQuery>

export const branchStockBranch = z.object({
  id: z.string(),
  name: z.string(),
  nameAr: z.string().nullable(),
  isMain: z.boolean(),
})
export type BranchStockBranch = z.infer<typeof branchStockBranch>

export const branchStockRow = z.object({
  partId: z.string(),
  sku: z.string(),
  name: z.string(),
  reorderLevel: z.number().int().min(0),
  /** The organization's total, `parts.on_hand`. */
  totalOnHand: z.number().int(),
  /** Held organization-wide: `parts.reserved`. Reservations are not split by
   *  branch, so this is reported beside the split rather than inside it. */
  reserved: z.number().int().min(0),
  /** The part's home branch, or null for an organization catalog part. */
  homeBranchId: z.string().nullable(),
  /** Branch id → quantity on that branch's shelf. A branch with no row holds
   *  none and is absent. */
  byBranch: z.record(z.string(), z.number().int().min(0)),
  /** `totalOnHand` minus the sum of `byBranch`: stock on no branch's shelf. */
  unallocated: z.number().int(),
})
export type BranchStockRow = z.infer<typeof branchStockRow>

export const branchStockResponse = z.object({
  branches: z.array(branchStockBranch),
  rows: z.array(branchStockRow),
  total: z.number().int().min(0),
  limit: z.number().int(),
  offset: z.number().int(),
  /** The caller's own branch, so the screen can say "here" and offer a
   *  transfer only from the shelf this account works at. Null for an
   *  organization-wide account. */
  viewerBranchId: z.string().nullable(),
})
export type BranchStockResponse = z.infer<typeof branchStockResponse>
