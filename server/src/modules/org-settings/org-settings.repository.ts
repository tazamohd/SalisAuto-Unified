/** Organization and branch settings: every query behind `org_settings`
 *  (drizzle/0035) and the branch check the overrides hang on.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. Every query also pins
 *  `org_id` to the caller's own org: a superadmin's `platform` scope is
 *  admitted across every org by `p_tenant`, so the WHERE clause carries the
 *  intent, while RLS remains the boundary for everyone else.
 */
import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm'
import type { DataScope } from '@salis/contract'
import { branches, orgSettings } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type Row = typeof orgSettings.$inferSelect

/** The live org row (`branchId === null`) or one branch's live override. */
export async function liveRow(tx: Tx, orgId: string, branchId: string | null, lock = false): Promise<Row | undefined> {
  const query = tx
    .select()
    .from(orgSettings)
    .where(
      and(
        eq(orgSettings.orgId, orgId),
        branchId === null ? isNull(orgSettings.branchId) : eq(orgSettings.branchId, branchId),
        isNull(orgSettings.deletedAt),
      ),
    )
    .limit(1)
  const [row] = lock ? await query.for('update') : await query
  return row
}

/** Sets `app.scope` for the rest of the transaction; see `bookingClockForCaller`. */
export async function setScope(tx: Tx, scope: DataScope): Promise<void> {
  await tx.execute(sql`select set_config('app.scope', ${scope}, true)`)
}

/** Every live branch override the caller may see, oldest first. */
export function listBranchOverrides(tx: Tx, orgId: string): Promise<Row[]> {
  return tx
    .select()
    .from(orgSettings)
    .where(and(eq(orgSettings.orgId, orgId), isNotNull(orgSettings.branchId), isNull(orgSettings.deletedAt)))
    .orderBy(orgSettings.createdAt)
}

/** The branch, if it exists in the org and is visible to the caller. */
export async function findBranch(tx: Tx, orgId: string, branchId: string): Promise<{ id: string } | undefined> {
  const [found] = await tx
    .select({ id: branches.id })
    .from(branches)
    .where(and(eq(branches.id, branchId), eq(branches.orgId, orgId), isNull(branches.deletedAt)))
    .limit(1)
  return found
}

export async function insertRow(tx: Tx, values: typeof orgSettings.$inferInsert): Promise<Row | undefined> {
  const [created] = await tx.insert(orgSettings).values(values).returning()
  return created
}

/** Update under the version predicate; `undefined` when the version moved. */
export async function updateRowAtVersion(
  tx: Tx,
  id: string,
  version: number,
  values: Partial<typeof orgSettings.$inferInsert>,
): Promise<Row | undefined> {
  const [after] = await tx
    .update(orgSettings)
    .set(values)
    .where(and(eq(orgSettings.id, id), eq(orgSettings.version, version)))
    .returning()
  return after
}

/** Soft delete under the version predicate; `undefined` when the version moved. */
export async function softDeleteRowAtVersion(
  tx: Tx,
  id: string,
  version: number,
  userId: string,
): Promise<Row | undefined> {
  const [after] = await tx
    .update(orgSettings)
    .set({ deletedAt: sql`now()`, updatedBy: userId })
    .where(and(eq(orgSettings.id, id), eq(orgSettings.version, version)))
    .returning()
  return after
}
