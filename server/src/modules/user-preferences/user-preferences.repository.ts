/** The signed-in user's own preferences: every query behind
 *  `GET` / `PATCH /user-preferences`.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The `user_prefs` reads
 *  carry no `user_id` predicate on purpose: under `r_self` (0168) the only
 *  rows visible are the caller's own, and which row is "mine" is the
 *  policy's answer.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { userPrefs, users } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type UserPrefsRow = typeof userPrefs.$inferSelect

/** The account row with this id, unless deleted. */
export async function findAccount(
  tx: Tx,
  userId: string,
): Promise<{ id: string; name: string; email: string } | undefined> {
  const [row] = await tx
    .select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .limit(1)
  return row
}

/** The live preference rows the policy lets the caller see, at most `limit`. */
export function listVisiblePrefs(tx: Tx, limit: number): Promise<UserPrefsRow[]> {
  return tx.select().from(userPrefs).where(isNull(userPrefs.deletedAt)).limit(limit)
}

/** Version-checked update; `undefined` when the row moved since it was read. */
export async function updatePrefs(
  tx: Tx,
  id: string,
  version: number,
  values: Partial<typeof userPrefs.$inferInsert>,
): Promise<UserPrefsRow | undefined> {
  const [row] = await tx
    .update(userPrefs)
    .set(values)
    .where(and(eq(userPrefs.id, id), eq(userPrefs.version, version)))
    .returning()
  return row
}

export async function insertPrefs(tx: Tx, values: typeof userPrefs.$inferInsert): Promise<UserPrefsRow | undefined> {
  const [row] = await tx.insert(userPrefs).values(values).returning()
  return row
}
