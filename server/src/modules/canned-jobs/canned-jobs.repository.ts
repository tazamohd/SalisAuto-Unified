/** Canned jobs: every query behind creating and editing a priced service
 *  package and reading its lines.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so row
 *  level security already limits it to the caller's organization) and returns
 *  rows, or `undefined` when nothing matched.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { cannedJobLines, cannedJobs } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type CannedJobRow = typeof cannedJobs.$inferSelect
export type CannedJobLineRow = typeof cannedJobLines.$inferSelect

/* ──────────────────────────────────────────────────────────────── jobs */

export async function findCannedJob(tx: Tx, id: string): Promise<CannedJobRow | undefined> {
  const [row] = await tx
    .select()
    .from(cannedJobs)
    .where(and(eq(cannedJobs.id, id), isNull(cannedJobs.deletedAt)))
    .limit(1)
  return row
}

export async function insertCannedJob(tx: Tx, values: Record<string, unknown>): Promise<CannedJobRow | undefined> {
  const [row] = await tx
    .insert(cannedJobs)
    .values(values as never)
    .returning()
  return row
}

/** Writes only if the row is still at `version`; `undefined` means somebody
 *  else changed it first. */
export async function updateCannedJobAtVersion(
  tx: Tx,
  id: string,
  version: number,
  patch: Record<string, unknown>,
): Promise<CannedJobRow | undefined> {
  const [row] = await tx
    .update(cannedJobs)
    .set(patch)
    .where(and(eq(cannedJobs.id, id), eq(cannedJobs.version, version)))
    .returning()
  return row
}

/* ─────────────────────────────────────────────────────────────── lines */

export async function insertLines(tx: Tx, values: Record<string, unknown>[]): Promise<void> {
  await tx.insert(cannedJobLines).values(values as never)
}

export async function deleteLines(tx: Tx, cannedJobId: string): Promise<void> {
  await tx.delete(cannedJobLines).where(eq(cannedJobLines.cannedJobId, cannedJobId))
}

export function listLines(tx: Tx, cannedJobId: string): Promise<CannedJobLineRow[]> {
  return tx
    .select()
    .from(cannedJobLines)
    .where(and(eq(cannedJobLines.cannedJobId, cannedJobId), isNull(cannedJobLines.deletedAt)))
    .orderBy(cannedJobLines.sort)
}
