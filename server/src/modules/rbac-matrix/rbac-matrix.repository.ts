/** RBAC matrix: every query behind the editable PERMS matrix — reading this
 *  organization's active cells and creating, changing, soft-deleting and
 *  bulk-replacing them.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. A cell is addressed by
 *  organization, module and role, and only a live (not soft-deleted) cell
 *  ever matches.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { rbacMatrix } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type RbacCellRow = typeof rbacMatrix.$inferSelect

const liveCell = (orgId: string, module: string, role: string) =>
  and(eq(rbacMatrix.module, module), eq(rbacMatrix.role, role), eq(rbacMatrix.orgId, orgId), isNull(rbacMatrix.deletedAt))

/** Every active cell of the organization. */
export function listActiveCells(tx: Tx, orgId: string): Promise<RbacCellRow[]> {
  return tx
    .select()
    .from(rbacMatrix)
    .where(and(eq(rbacMatrix.orgId, orgId), isNull(rbacMatrix.deletedAt)))
}

export async function findCell(tx: Tx, orgId: string, module: string, role: string): Promise<RbacCellRow | undefined> {
  const [row] = await tx.select().from(rbacMatrix).where(liveCell(orgId, module, role)).limit(1)
  return row
}

export async function insertCell(tx: Tx, values: typeof rbacMatrix.$inferInsert): Promise<RbacCellRow | undefined> {
  const [row] = await tx.insert(rbacMatrix).values(values).returning()
  return row
}

export async function updateCellActions(
  tx: Tx,
  orgId: string,
  module: string,
  role: string,
  values: { actions: string; updatedBy: string },
): Promise<RbacCellRow | undefined> {
  const [row] = await tx.update(rbacMatrix).set(values).where(liveCell(orgId, module, role)).returning()
  return row
}

export async function softDeleteCell(
  tx: Tx,
  orgId: string,
  module: string,
  role: string,
  values: { deletedAt: Date; updatedBy: string },
): Promise<void> {
  await tx.update(rbacMatrix).set(values).where(liveCell(orgId, module, role))
}

/** Soft-deletes every active cell of the organization. */
export async function softDeleteAllCells(
  tx: Tx,
  orgId: string,
  values: { deletedAt: Date; updatedBy: string },
): Promise<void> {
  await tx
    .update(rbacMatrix)
    .set(values)
    .where(and(eq(rbacMatrix.orgId, orgId), isNull(rbacMatrix.deletedAt)))
}

export async function insertCells(tx: Tx, values: (typeof rbacMatrix.$inferInsert)[]): Promise<void> {
  await tx.insert(rbacMatrix).values(values)
}
