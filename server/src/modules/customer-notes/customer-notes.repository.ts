/** Notes about a customer: the queries behind reading and adding one (0220).
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`); RLS
 *  confines every one to the caller's organization and to the customers they
 *  may read. */
import { and, count, desc, eq, isNull } from 'drizzle-orm'
import { customerNotes, users } from '../../db/schema'
import type { Tx } from '../../db/tenant'

const live = (customerId: string) => and(eq(customerNotes.customerId, customerId), isNull(customerNotes.deletedAt))

/** The newest notes, each with its author's name as it is today. */
export function listNotes(tx: Tx, customerId: string, limit: number) {
  return tx
    .select({
      id: customerNotes.id,
      body: customerNotes.body,
      authorName: users.name,
      createdAt: customerNotes.createdAt,
    })
    .from(customerNotes)
    .leftJoin(users, and(eq(users.orgId, customerNotes.orgId), eq(users.id, customerNotes.authorId)))
    .where(live(customerId))
    .orderBy(desc(customerNotes.createdAt), desc(customerNotes.id))
    .limit(limit)
}

export async function countNotes(tx: Tx, customerId: string): Promise<number> {
  const [row] = await tx.select({ total: count() }).from(customerNotes).where(live(customerId))
  return row?.total ?? 0
}

export async function insertNote(tx: Tx, values: typeof customerNotes.$inferInsert): Promise<void> {
  await tx.insert(customerNotes).values(values)
}
