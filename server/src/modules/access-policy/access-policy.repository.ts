/** Access policy: every query behind the tenant's access-policy row and the
 *  per-user module grants.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. Every read names the
 *  organization, as the route always did.
 */
import { and, desc, eq, isNull } from 'drizzle-orm'
import { orgAccessPolicy, userAccessGrants, users } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type PolicyRow = typeof orgAccessPolicy.$inferSelect
export type GrantRow = typeof userAccessGrants.$inferSelect

/* ──────────────────────────────────────────────────────────── policy */

/** The organization's live policy row, if it has one. */
export async function findPolicy(tx: Tx, orgId: string): Promise<PolicyRow | undefined> {
  const [row] = await tx
    .select()
    .from(orgAccessPolicy)
    .where(and(eq(orgAccessPolicy.orgId, orgId), isNull(orgAccessPolicy.deletedAt)))
    .limit(1)
  return row
}

export async function updatePolicy(
  tx: Tx,
  id: string,
  values: Partial<typeof orgAccessPolicy.$inferInsert>,
): Promise<void> {
  await tx.update(orgAccessPolicy).set(values).where(eq(orgAccessPolicy.id, id))
}

export async function insertPolicy(tx: Tx, values: typeof orgAccessPolicy.$inferInsert): Promise<void> {
  await tx.insert(orgAccessPolicy).values(values)
}

/* ──────────────────────────────────────────────────────────── grants */

/** Every live grant in the organization, or one user's, newest first, with
 *  the user's name and role beside each. */
export function listGrants(tx: Tx, orgId: string, userId: string | null) {
  return tx
    .select({
      id: userAccessGrants.id,
      userId: userAccessGrants.userId,
      module: userAccessGrants.module,
      actions: userAccessGrants.actions,
      reason: userAccessGrants.reason,
      updatedAt: userAccessGrants.updatedAt,
      userName: users.name,
      userRole: users.role,
    })
    .from(userAccessGrants)
    .leftJoin(users, eq(users.id, userAccessGrants.userId))
    .where(
      userId
        ? and(
            eq(userAccessGrants.orgId, orgId),
            eq(userAccessGrants.userId, userId),
            isNull(userAccessGrants.deletedAt),
          )
        : and(eq(userAccessGrants.orgId, orgId), isNull(userAccessGrants.deletedAt)),
    )
    .orderBy(desc(userAccessGrants.updatedAt))
}

/** A live user of this organization. */
export async function findLiveUser(
  tx: Tx,
  orgId: string,
  userId: string,
): Promise<{ id: string; role: string } | undefined> {
  const [row] = await tx
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.orgId, orgId), isNull(users.deletedAt)))
    .limit(1)
  return row
}

/** One user's live grant for one module — the (user, module) cell. */
export async function findGrantCell(
  tx: Tx,
  orgId: string,
  userId: string,
  module: string,
): Promise<GrantRow | undefined> {
  const [row] = await tx
    .select()
    .from(userAccessGrants)
    .where(
      and(
        eq(userAccessGrants.orgId, orgId),
        eq(userAccessGrants.userId, userId),
        eq(userAccessGrants.module, module),
        isNull(userAccessGrants.deletedAt),
      ),
    )
    .limit(1)
  return row
}

export async function findGrantById(tx: Tx, orgId: string, id: string): Promise<GrantRow | undefined> {
  const [row] = await tx
    .select()
    .from(userAccessGrants)
    .where(and(eq(userAccessGrants.id, id), eq(userAccessGrants.orgId, orgId), isNull(userAccessGrants.deletedAt)))
    .limit(1)
  return row
}

export async function updateGrant(
  tx: Tx,
  id: string,
  values: Partial<typeof userAccessGrants.$inferInsert>,
): Promise<void> {
  await tx.update(userAccessGrants).set(values).where(eq(userAccessGrants.id, id))
}

export async function insertGrant(tx: Tx, values: typeof userAccessGrants.$inferInsert): Promise<void> {
  await tx.insert(userAccessGrants).values(values)
}

export async function softDeleteGrant(tx: Tx, id: string, userId: string): Promise<void> {
  await tx
    .update(userAccessGrants)
    .set({ deletedAt: new Date(), updatedAt: new Date(), updatedBy: userId })
    .where(eq(userAccessGrants.id, id))
}
