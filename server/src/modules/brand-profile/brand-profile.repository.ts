/** Brand identity: every query behind the organization's brand profile and
 *  each branch's printable details.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. Every read also names
 *  the organization and skips soft-deleted rows, as the route always did.
 */
import { and, asc, eq, isNull } from 'drizzle-orm'
import { branches, brandBranchDetails, brandProfiles } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type BrandProfileRecord = typeof brandProfiles.$inferSelect
export type BranchDetailsRecord = typeof brandBranchDetails.$inferSelect

/* ─────────────────────────────────────────────────────────────── branches */

/** Every live branch, oldest first, with its printable details when it has
 *  any (a left join: a branch nobody has filled in still appears). */
export function listBranchesWithDetails(tx: Tx, orgId: string) {
  return tx
    .select({ branch: branches, details: brandBranchDetails })
    .from(branches)
    .leftJoin(
      brandBranchDetails,
      and(eq(brandBranchDetails.branchId, branches.id), eq(brandBranchDetails.orgId, orgId), isNull(brandBranchDetails.deletedAt)),
    )
    .where(and(eq(branches.orgId, orgId), isNull(branches.deletedAt)))
    .orderBy(asc(branches.createdAt))
}

export async function findBranch(tx: Tx, orgId: string, branchId: string) {
  const [branch] = await tx
    .select({ id: branches.id, name: branches.name })
    .from(branches)
    .where(and(eq(branches.id, branchId), eq(branches.orgId, orgId), isNull(branches.deletedAt)))
    .limit(1)
  return branch
}

/* ───────────────────────────────────────────────────────────────── profile */

export async function findProfile(tx: Tx, orgId: string): Promise<BrandProfileRecord | undefined> {
  const [row] = await tx
    .select()
    .from(brandProfiles)
    .where(and(eq(brandProfiles.orgId, orgId), isNull(brandProfiles.deletedAt)))
    .limit(1)
  return row
}

export async function insertProfile(
  tx: Tx,
  values: typeof brandProfiles.$inferInsert,
): Promise<BrandProfileRecord | undefined> {
  const [row] = await tx.insert(brandProfiles).values(values).returning()
  return row
}

/** Writes only while the row is still at `version`; `undefined` when another
 *  save got there first. */
export async function updateProfileAtVersion(
  tx: Tx,
  id: string,
  version: number,
  values: Partial<typeof brandProfiles.$inferInsert>,
): Promise<BrandProfileRecord | undefined> {
  const [row] = await tx
    .update(brandProfiles)
    .set(values)
    .where(and(eq(brandProfiles.id, id), eq(brandProfiles.version, version)))
    .returning()
  return row
}

/* ────────────────────────────────────────────────────────── branch details */

export async function findBranchDetails(tx: Tx, orgId: string, branchId: string): Promise<BranchDetailsRecord | undefined> {
  const [row] = await tx
    .select()
    .from(brandBranchDetails)
    .where(and(eq(brandBranchDetails.orgId, orgId), eq(brandBranchDetails.branchId, branchId), isNull(brandBranchDetails.deletedAt)))
    .limit(1)
  return row
}

export async function insertBranchDetails(
  tx: Tx,
  values: typeof brandBranchDetails.$inferInsert,
): Promise<BranchDetailsRecord | undefined> {
  const [row] = await tx.insert(brandBranchDetails).values(values).returning()
  return row
}

export async function updateBranchDetails(
  tx: Tx,
  id: string,
  values: Partial<typeof brandBranchDetails.$inferInsert>,
): Promise<BranchDetailsRecord | undefined> {
  const [row] = await tx.update(brandBranchDetails).set(values).where(eq(brandBranchDetails.id, id)).returning()
  return row
}
