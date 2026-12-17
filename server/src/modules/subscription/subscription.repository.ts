/** Subscription (BLK-013): the queries behind the tenant-facing
 *  `/subscription` screen — the organization's plan, the catalogue's names
 *  for it, and the organization's own `subscription_requests`.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. RLS confines
 *  `organizations` and `subscription_requests` to the caller's organization;
 *  `saas_plans` is readable from every tenant scope (its `p_read` policy).
 */
import { and, desc, eq, isNull } from 'drizzle-orm'
import { organizations, saasPlans, subscriptionRequests } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type SubscriptionRequestRow = typeof subscriptionRequests.$inferSelect

/** The live catalogue row for a plan code (`saas_plans`, 0088). */
export async function findPlanNames(tx: Tx, code: string) {
  const [row] = await tx
    .select({ name: saasPlans.name, nameAr: saasPlans.nameAr })
    .from(saasPlans)
    .where(and(eq(saasPlans.code, code), isNull(saasPlans.deletedAt)))
    .limit(1)
  return row
}

export async function findOrgPlan(tx: Tx, orgId: string) {
  const [org] = await tx
    .select({ plan: organizations.plan })
    .from(organizations)
    .where(and(eq(organizations.id, orgId), isNull(organizations.deletedAt)))
    .limit(1)
  return org
}

/** The organization's requests, newest first. */
export function listOrgSubscriptionRequests(tx: Tx, orgId: string): Promise<SubscriptionRequestRow[]> {
  return tx
    .select()
    .from(subscriptionRequests)
    .where(eq(subscriptionRequests.orgId, orgId))
    .orderBy(desc(subscriptionRequests.createdAt))
}

export async function insertSubscriptionRequest(
  tx: Tx,
  values: typeof subscriptionRequests.$inferInsert,
): Promise<SubscriptionRequestRow | undefined> {
  const [row] = await tx.insert(subscriptionRequests).values(values).returning()
  return row
}
