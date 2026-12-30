/** Chat: every query behind conversation threads with a customer and their
 *  messages (BLK-013 wave 2, pack AG).
 *
 *  Each function takes the caller's `tx` — opened by `withTenant()`, so row
 *  level security already limits it to what the caller may see (a customer
 *  under `self` sees only `customer_id = app_customer()`) — and returns rows,
 *  or `undefined` when nothing matched.
 */
import { and, asc, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { chatMessages, chatThreads, customers } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type ThreadRow = typeof chatThreads.$inferSelect
export type MessageRow = typeof chatMessages.$inferSelect

/** A thread in the list, as the driver returns it. */
export interface ThreadListRow {
  id: string
  customer_id: string
  customer_name: string | null
  subject: string
  status: string
  last_message_at: string | Date | null
  created_at: string | Date
  messages: number
}

/** A raw SQL read, as the driver returns it. */
async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/* ────────────────────────────────────────────────────────────── threads */

export async function threadCounts(tx: Tx): Promise<{ open: number; closed: number } | undefined> {
  const [counts] = await rows<{ open: number; closed: number }>(
    tx,
    sql`
      select count(*) filter (where status = 'open')::int as open,
             count(*) filter (where status = 'closed')::int as closed
        from ${chatThreads}
       where deleted_at is null
    `,
  )
  return counts
}

/** Newest conversation first; `status` empty means every status. */
export function listThreads(tx: Tx, status: string, limit: number): Promise<ThreadListRow[]> {
  const statusFilter = status ? sql`and t.status = ${status}` : sql``
  return rows<ThreadListRow>(
    tx,
    sql`
      select t.id, t.customer_id, c.name as customer_name, t.subject, t.status, t.last_message_at, t.created_at,
             (select count(*)::int from ${chatMessages} m where m.thread_id = t.id) as messages
        from ${chatThreads} t
        left join ${customers} c on c.id = t.customer_id
       where t.deleted_at is null ${statusFilter}
       order by coalesce(t.last_message_at, t.created_at) desc, t.id desc
       limit ${limit}
    `,
  )
}

export async function findThread(
  tx: Tx,
  id: string,
  options: { forUpdate?: boolean } = {},
): Promise<ThreadRow | undefined> {
  const base = tx
    .select()
    .from(chatThreads)
    .where(and(eq(chatThreads.id, id), isNull(chatThreads.deletedAt)))
    .limit(1)
  const found = options.forUpdate ? await base.for('update') : await base
  return found[0]
}

export async function insertThread(tx: Tx, values: typeof chatThreads.$inferInsert): Promise<ThreadRow | undefined> {
  const [row] = await tx.insert(chatThreads).values(values).returning()
  return row
}

export async function touchThread(tx: Tx, id: string, lastMessageAt: Date, userId: string): Promise<void> {
  await tx.update(chatThreads).set({ lastMessageAt, updatedBy: userId }).where(eq(chatThreads.id, id))
}

export async function setThreadStatus(tx: Tx, id: string, status: string, userId: string): Promise<void> {
  await tx.update(chatThreads).set({ status, updatedBy: userId }).where(eq(chatThreads.id, id))
}

export async function customerName(tx: Tx, customerId: string): Promise<{ name: string } | undefined> {
  const [row] = await tx
    .select({ name: customers.name })
    .from(customers)
    .where(eq(customers.id, customerId))
    .limit(1)
  return row
}

/* ───────────────────────────────────────────────────────────── messages */

export function threadMessages(tx: Tx, threadId: string, limit: number): Promise<MessageRow[]> {
  return tx
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.threadId, threadId))
    .orderBy(asc(chatMessages.createdAt), asc(chatMessages.id))
    .limit(limit)
}

export async function insertMessage(tx: Tx, values: typeof chatMessages.$inferInsert): Promise<MessageRow | undefined> {
  const [row] = await tx.insert(chatMessages).values(values).returning()
  return row
}
