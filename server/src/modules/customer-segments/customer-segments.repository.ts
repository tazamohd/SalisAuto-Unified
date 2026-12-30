/** Customer segments: every query on the saved `segments` rows (V5-SEG).
 *
 *  Who matches a segment is not read here: that is `crm/segments.ts`, which
 *  turns criteria into parameterised SQL. This file only reads and writes the
 *  saved segment itself.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. Every read also names
 *  the organization, as the route always did.
 */
import { and, asc, eq, isNull } from 'drizzle-orm'
import { segments } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type SegmentRow = typeof segments.$inferSelect

export function listSegments(tx: Tx, orgId: string) {
  return tx
    .select()
    .from(segments)
    .where(and(eq(segments.orgId, orgId), isNull(segments.deletedAt)))
    .orderBy(asc(segments.createdAt), asc(segments.id))
}

export async function findSegment(tx: Tx, orgId: string, id: string): Promise<SegmentRow | undefined> {
  const [row] = await tx
    .select()
    .from(segments)
    .where(and(eq(segments.id, id), eq(segments.orgId, orgId), isNull(segments.deletedAt)))
    .limit(1)
  return row
}

/** Every live segment's id and name, for the name-is-free check. */
export function listSegmentNames(tx: Tx, orgId: string) {
  return tx
    .select({ id: segments.id, name: segments.name })
    .from(segments)
    .where(and(eq(segments.orgId, orgId), isNull(segments.deletedAt)))
}

export async function insertSegment(
  tx: Tx,
  values: typeof segments.$inferInsert,
): Promise<SegmentRow | undefined> {
  const [created] = await tx.insert(segments).values(values).returning()
  return created
}

/** Writes the change only if the row is still at `version`. */
export async function updateSegmentAtVersion(
  tx: Tx,
  id: string,
  version: number,
  values: Partial<typeof segments.$inferInsert>,
): Promise<SegmentRow | undefined> {
  const [updated] = await tx
    .update(segments)
    .set(values)
    .where(and(eq(segments.id, id), eq(segments.version, version)))
    .returning()
  return updated
}

export async function updateSegment(
  tx: Tx,
  id: string,
  values: Partial<typeof segments.$inferInsert>,
): Promise<SegmentRow | undefined> {
  const [updated] = await tx.update(segments).set(values).where(eq(segments.id, id)).returning()
  return updated
}

export async function softDeleteSegment(tx: Tx, id: string, userId: string): Promise<void> {
  await tx.update(segments).set({ deletedAt: new Date(), updatedBy: userId }).where(eq(segments.id, id))
}
