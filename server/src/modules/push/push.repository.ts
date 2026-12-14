/** Push notifications: every query behind device registration and the
 *  per-user push preference (MB2).
 *
 *  Each function takes the caller's `tx` — opened by `withTenant()`, so row
 *  level security (`r_user`, `drizzle/0029`) already limits it to the caller's
 *  own rows — and returns rows, or `undefined` when nothing matched.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { deviceTokens, notificationPreferences } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type TokenRow = typeof deviceTokens.$inferSelect
export type PreferenceRow = typeof notificationPreferences.$inferSelect

/* ────────────────────────────────────────────────────────────── devices */

/** Sets the transaction-local `app.device_token` that `r_user` reads; an
 *  empty string clears it. */
export async function setDeviceTokenSetting(tx: Tx, token: string): Promise<void> {
  await tx.execute(sql`select set_config('app.device_token', ${token}, true)`)
}

export async function findDeviceTokenByToken(tx: Tx, token: string): Promise<TokenRow | undefined> {
  const [row] = await tx.select().from(deviceTokens).where(eq(deviceTokens.token, token)).limit(1)
  return row
}

export async function updateDeviceToken(
  tx: Tx,
  id: string,
  values: Partial<typeof deviceTokens.$inferInsert>,
): Promise<TokenRow | undefined> {
  const [row] = await tx.update(deviceTokens).set(values).where(eq(deviceTokens.id, id)).returning()
  return row
}

export async function insertDeviceToken(tx: Tx, values: Record<string, unknown>): Promise<TokenRow | undefined> {
  const [row] = await tx
    .insert(deviceTokens)
    .values(values as never)
    .returning()
  return row
}

export async function deleteDeviceTokensByToken(tx: Tx, token: string): Promise<TokenRow[]> {
  return tx.delete(deviceTokens).where(eq(deviceTokens.token, token)).returning()
}

export async function liveDeviceTokens(tx: Tx): Promise<TokenRow[]> {
  return tx.select().from(deviceTokens).where(isNull(deviceTokens.deletedAt))
}

/* ────────────────────────────────────────────────────────── preferences */

export function livePreferences(tx: Tx) {
  return tx
    .select({ category: notificationPreferences.category, push: notificationPreferences.push })
    .from(notificationPreferences)
    .where(isNull(notificationPreferences.deletedAt))
}

export async function findLivePreference(tx: Tx, category: string): Promise<PreferenceRow | undefined> {
  const [row] = await tx
    .select()
    .from(notificationPreferences)
    .where(and(eq(notificationPreferences.category, category), isNull(notificationPreferences.deletedAt)))
    .limit(1)
  return row
}

export async function updatePreference(
  tx: Tx,
  id: string,
  values: Partial<typeof notificationPreferences.$inferInsert>,
): Promise<PreferenceRow | undefined> {
  const [row] = await tx
    .update(notificationPreferences)
    .set(values)
    .where(eq(notificationPreferences.id, id))
    .returning()
  return row
}

export async function insertPreference(tx: Tx, values: Record<string, unknown>): Promise<PreferenceRow | undefined> {
  const [row] = await tx
    .insert(notificationPreferences)
    .values(values as never)
    .returning()
  return row
}
