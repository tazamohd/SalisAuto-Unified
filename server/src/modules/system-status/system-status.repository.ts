/** System status: the reads behind `GET /system/status` — the database probe,
 *  the newest `system_health` sample, and the tenant's newest retention run and
 *  restore drill.
 *
 *  The probe takes the bare `Database`: it is the one read made outside the
 *  tenant transaction. Every other function takes the caller's `tx` — opened
 *  by `withTenant()`, so row level security already limits it to what the
 *  caller may see — and returns a row, or `undefined` when there is none.
 */
import { desc, sql } from 'drizzle-orm'
import type { Database } from '../../db/client'
import { backupDrillResults, retentionRuns, systemHealth } from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** `select 1`; throws when the database cannot answer. */
export async function pingDatabase(db: Database): Promise<void> {
  await db.execute(sql`select 1`)
}

export async function latestHealthSample(tx: Tx): Promise<typeof systemHealth.$inferSelect | undefined> {
  return (await tx.select().from(systemHealth).orderBy(desc(systemHealth.ts)).limit(1))[0]
}

export async function latestRetentionRun(tx: Tx): Promise<typeof retentionRuns.$inferSelect | undefined> {
  const [run] = await tx.select().from(retentionRuns).orderBy(desc(retentionRuns.startedAt)).limit(1)
  return run
}

export async function latestRestoreDrill(tx: Tx): Promise<typeof backupDrillResults.$inferSelect | undefined> {
  const [drill] = await tx
    .select()
    .from(backupDrillResults)
    .orderBy(desc(backupDrillResults.drilledAt), desc(backupDrillResults.createdAt))
    .limit(1)
  return drill
}
