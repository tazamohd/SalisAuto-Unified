/** Feature flags: every query behind the organization's feature toggles —
 *  the signed-in read, the admin list, set and remove, and the gate's lookup.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. Every read names the
 *  organization and skips soft-deleted rows, as the route always did.
 */
import { and, asc, eq, isNull } from 'drizzle-orm'
import { featureFlags } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type FlagRow = typeof featureFlags.$inferSelect

const live = (orgId: string) => and(eq(featureFlags.orgId, orgId), isNull(featureFlags.deletedAt))

/** The one column the gate needs for one feature. */
export async function findEnabled(tx: Tx, orgId: string, featureKey: string): Promise<{ enabled: boolean } | undefined> {
  const [row] = await tx
    .select({ enabled: featureFlags.enabled })
    .from(featureFlags)
    .where(and(eq(featureFlags.orgId, orgId), eq(featureFlags.featureKey, featureKey), isNull(featureFlags.deletedAt)))
    .limit(1)
  return row
}

/** Key and state of every configured flag, for the client's view. */
export function listStates(tx: Tx, orgId: string) {
  return tx
    .select({ featureKey: featureFlags.featureKey, enabled: featureFlags.enabled })
    .from(featureFlags)
    .where(live(orgId))
}

/** Every configured flag with its source and config, for the admin surface. */
export function listForAdmin(tx: Tx, orgId: string) {
  return tx
    .select({
      featureKey: featureFlags.featureKey,
      enabled: featureFlags.enabled,
      source: featureFlags.source,
      config: featureFlags.config,
      updatedAt: featureFlags.updatedAt,
    })
    .from(featureFlags)
    .where(live(orgId))
    .orderBy(asc(featureFlags.featureKey))
}

export async function findByKey(tx: Tx, orgId: string, featureKey: string): Promise<FlagRow | undefined> {
  const [row] = await tx
    .select()
    .from(featureFlags)
    .where(and(eq(featureFlags.orgId, orgId), eq(featureFlags.featureKey, featureKey), isNull(featureFlags.deletedAt)))
    .limit(1)
  return row
}

export async function updateFlag(tx: Tx, id: string, values: Partial<typeof featureFlags.$inferInsert>): Promise<void> {
  await tx.update(featureFlags).set(values).where(eq(featureFlags.id, id))
}

export async function insertFlag(tx: Tx, values: typeof featureFlags.$inferInsert): Promise<void> {
  await tx.insert(featureFlags).values(values)
}
