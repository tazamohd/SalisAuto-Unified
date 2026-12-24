/** Job card notes: the queries behind reading and adding one (0196).
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`); RLS
 *  confines every one to the caller's organization and to the cards they may
 *  read. */
import { and, count, desc, eq, isNull } from 'drizzle-orm'
import { jobCardNotes, users } from '../../db/schema'
import type { Tx } from '../../db/tenant'

const live = (jobCardId: string) => and(eq(jobCardNotes.jobCardId, jobCardId), isNull(jobCardNotes.deletedAt))

/** The newest notes on a card, each with its author's name as it is today. */
export function listNotes(tx: Tx, jobCardId: string, limit: number) {
  return tx
    .select({
      id: jobCardNotes.id,
      body: jobCardNotes.body,
      authorName: users.name,
      createdAt: jobCardNotes.createdAt,
    })
    .from(jobCardNotes)
    .leftJoin(users, and(eq(users.orgId, jobCardNotes.orgId), eq(users.id, jobCardNotes.authorId)))
    .where(live(jobCardId))
    .orderBy(desc(jobCardNotes.createdAt), desc(jobCardNotes.id))
    .limit(limit)
}

export async function countNotes(tx: Tx, jobCardId: string): Promise<number> {
  const [row] = await tx.select({ total: count() }).from(jobCardNotes).where(live(jobCardId))
  return row?.total ?? 0
}

export async function insertNote(tx: Tx, values: typeof jobCardNotes.$inferInsert): Promise<void> {
  await tx.insert(jobCardNotes).values(values)
}
