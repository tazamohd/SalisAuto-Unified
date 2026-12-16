/** Restore-drill results: every query behind `GET` / `POST /backup/drills`.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. `backup_drill_results`
 *  is append-only, so there is no update or delete here.
 */
import { desc } from 'drizzle-orm'
import { backupDrillResults } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type DrillResultRow = typeof backupDrillResults.$inferSelect

/** The most recent drills first. */
export function listDrillResults(tx: Tx, limit: number): Promise<DrillResultRow[]> {
  return tx
    .select()
    .from(backupDrillResults)
    .orderBy(desc(backupDrillResults.drilledAt), desc(backupDrillResults.createdAt), desc(backupDrillResults.id))
    .limit(limit)
}

export async function insertDrillResult(
  tx: Tx,
  values: typeof backupDrillResults.$inferInsert,
): Promise<DrillResultRow | undefined> {
  const [row] = await tx.insert(backupDrillResults).values(values).returning()
  return row
}
