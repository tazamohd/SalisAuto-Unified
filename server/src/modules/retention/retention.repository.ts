/** Data retention: every query behind the tenant's retention policies and the
 *  history of retention runs (V5-04, P0-16).
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The tenant is narrowed
 *  by RLS on `tx`, as the route always relied on. Running retention itself is
 *  the engine's job (`src/retention/service.ts`), not this file's.
 */
import { and, desc, eq, inArray, isNull } from 'drizzle-orm'
import { retentionPolicies, retentionRunItems, retentionRuns, users } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type PolicyRow = typeof retentionPolicies.$inferSelect
export type RunRow = typeof retentionRuns.$inferSelect
export type RunItemRow = typeof retentionRunItems.$inferSelect

/** This tenant's policies, with the confirming user's name resolved.
 *
 *  A left join, because the user who confirmed may since have been removed and
 *  the confirmation is still a fact. */
export function listPoliciesWithConfirmer(tx: Tx) {
  return tx
    .select({
      id: retentionPolicies.id,
      dataClass: retentionPolicies.dataClass,
      retentionMonths: retentionPolicies.retentionMonths,
      action: retentionPolicies.action,
      enabled: retentionPolicies.enabled,
      counselConfirmedAt: retentionPolicies.counselConfirmedAt,
      counselConfirmedBy: retentionPolicies.counselConfirmedBy,
      counselNote: retentionPolicies.counselNote,
      createdAt: retentionPolicies.createdAt,
      updatedAt: retentionPolicies.updatedAt,
      version: retentionPolicies.version,
      confirmedByName: users.name,
    })
    .from(retentionPolicies)
    .leftJoin(users, eq(users.id, retentionPolicies.counselConfirmedBy))
    .where(isNull(retentionPolicies.deletedAt))
}

export async function findPolicyByClass(tx: Tx, dataClass: string): Promise<PolicyRow | undefined> {
  const [existing] = await tx
    .select()
    .from(retentionPolicies)
    .where(and(eq(retentionPolicies.dataClass, dataClass), isNull(retentionPolicies.deletedAt)))
    .limit(1)
  return existing
}

export async function updatePolicy(
  tx: Tx,
  id: string,
  values: Partial<typeof retentionPolicies.$inferInsert>,
): Promise<void> {
  await tx.update(retentionPolicies).set(values).where(eq(retentionPolicies.id, id))
}

export async function insertPolicy(tx: Tx, values: typeof retentionPolicies.$inferInsert): Promise<void> {
  await tx.insert(retentionPolicies).values(values)
}

/** The recent runs, newest first. */
export function listRecentRuns(tx: Tx, limit: number): Promise<RunRow[]> {
  return tx
    .select()
    .from(retentionRuns)
    .where(isNull(retentionRuns.deletedAt))
    .orderBy(desc(retentionRuns.startedAt))
    .limit(limit)
}

/** The items of the given runs, in one query. */
export function listRunItems(tx: Tx, runIds: string[]): Promise<RunItemRow[]> {
  return tx
    .select()
    .from(retentionRunItems)
    .where(and(inArray(retentionRunItems.runId, runIds), isNull(retentionRunItems.deletedAt)))
}
