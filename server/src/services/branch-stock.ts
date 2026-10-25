/** Each branch's share of a part's stock (2030-XBS, `drizzle/0137`).
 *
 *  `parts.on_hand` is the organization's total. `part_branch_stock` splits it
 *  across the branches whose shelves hold it, and the difference is stock not
 *  yet allocated to any branch. Every function here runs inside a transaction
 *  that already holds the part's row lock (`SELECT … FOR UPDATE` on `parts`),
 *  so a part's split and its total change behind the same lock and commit
 *  together. The rows are written only through `part_branch_stock_apply()`:
 *  the application role holds SELECT on the table and nothing else.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { shelfDraw } from '@salis/contract/rules'
import { branches, partBranchStock, type parts } from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { ruleViolated } from '../http/errors'

type PartRow = typeof parts.$inferSelect

/** The scopes that are not narrowed to a branch: the same three `r_branch`
 *  exempts besides the customer and supplier ones, and that `confineScope`
 *  treats as organization-wide (plus `platform`). */
const ORG_WIDE_SCOPES: ReadonlySet<string> = new Set(['all', 'org', 'platform'])

/** A branch-scoped account works at one branch and may move stock only on
 *  that branch's shelf; an organization-wide one may name any branch. An
 *  allowlist, so a scope added later is bound until someone decides it is
 *  not. */
export function isBranchBound(principal: Principal): boolean {
  return !ORG_WIDE_SCOPES.has(principal.scope)
}

/** The shelf a movement touches when it names none: a branch-scoped
 *  account's own branch; for an organization-wide account, the part's home
 *  branch, then the session's branch. An owner signed in at Riyadh who issues
 *  a part homed at Jeddah is issuing Jeddah's stock — defaulting to Riyadh's
 *  empty shelf would refuse a movement that was legal before 0137. */
export function defaultShelf(principal: Principal, part: PartRow): string | null {
  /* A branch-bound account with no branch has no shelf of its own; it works
   * the unallocated remainder only, never another branch's shelf. */
  if (isBranchBound(principal)) return principal.branchId ?? null
  return part.branchId ?? principal.branchId ?? null
}

/** The branch whose shelf a movement touches.
 *
 *  `requested` undefined means "not named" (`defaultShelf`). `null`
 *  (transfers only) names the unallocated remainder. A branch-scoped account
 *  may name only its own branch; any named branch must be a live branch of
 *  this organization. */
export async function resolveShelf(
  tx: Tx,
  principal: Principal,
  part: PartRow,
  requested: string | null | undefined,
  field: 'branchId' | 'fromBranchId',
): Promise<string | null> {
  if (requested === undefined) return defaultShelf(principal, part)
  if (requested === null) {
    if (isBranchBound(principal)) {
      throw ruleViolated('Only an organization-wide account can allocate unallocated stock.', field)
    }
    return null
  }
  if (isBranchBound(principal) && requested !== principal.branchId) {
    throw ruleViolated('Your account moves stock only on its own branch’s shelf.', field)
  }
  await requireLiveBranch(tx, requested, field)
  return requested
}

/** A branch of the caller's organization, looked up under its RLS context —
 *  another tenant's branch is invisible and reads as not existing. */
export async function requireLiveBranch(tx: Tx, branchId: string, field: string): Promise<void> {
  const [found] = await tx
    .select({ id: branches.id })
    .from(branches)
    .where(and(eq(branches.id, branchId), isNull(branches.deletedAt)))
    .limit(1)
  if (!found) {
    throw ruleViolated(
      field === 'toBranchId' ? 'That destination branch does not exist.' : 'That branch does not exist.',
      field,
    )
  }
}

/** What one branch's shelf holds of a part, and what no shelf holds. */
export async function shelfState(
  tx: Tx,
  part: PartRow,
  branchId: string | null,
): Promise<{ held: number | null; unallocated: number }> {
  const rows = await tx
    .select({ branchId: partBranchStock.branchId, onHand: partBranchStock.onHand })
    .from(partBranchStock)
    .where(eq(partBranchStock.partId, part.id))
  const allocated = rows.reduce((sum, row) => sum + row.onHand, 0)
  const held = branchId === null ? null : (rows.find((row) => row.branchId === branchId)?.onHand ?? 0)
  return { held, unallocated: part.onHand - allocated }
}

/** Add `delta` to one branch's shelf. */
export async function applyShelf(tx: Tx, partId: string, branchId: string, delta: number): Promise<void> {
  if (delta === 0) return
  await tx.execute(sql`select part_branch_stock_apply(${partId}, ${branchId}, ${delta})`)
}

/** Take `qty` off the stock at `branchId` — its shelf first, then the
 *  unallocated remainder — or refuse. Returns how much came off the shelf.
 *
 *  `strict` is a transfer: it moves only what its named source holds (the
 *  shelf, or the unallocated remainder when the source is null), and never
 *  goes past zero even for a backorderable part — a transfer relocates stock
 *  and cannot relocate stock nobody has. */
export async function drawFromShelf(
  tx: Tx,
  part: PartRow,
  branchId: string | null,
  qty: number,
  options: { strict?: boolean } = {},
): Promise<number> {
  const state = await shelfState(tx, part, branchId)
  const strict = options.strict === true
  const draw = shelfDraw({
    qty,
    branchHeld: state.held,
    unallocated: strict && branchId !== null ? 0 : state.unallocated,
    backorderable: strict ? false : part.backorderable,
  })
  if ('code' in draw) throw ruleViolated(draw.message, draw.field)
  if (branchId !== null) await applyShelf(tx, part.id, branchId, -draw.fromBranch)
  return draw.fromBranch
}
