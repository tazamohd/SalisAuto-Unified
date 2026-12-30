/** Expenses: every query behind the status summary and the record, approve
 *  and pay actions.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The row lock and the
 *  version guard are written here exactly as the route took them; deciding
 *  what a missing row means is the service's job.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { expenses } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type ExpenseRow = typeof expenses.$inferSelect
export type ExpenseInsert = typeof expenses.$inferInsert

/** Records an expense. Every column is the service's to set — the code, the
 *  status and the tenant columns included — and the row comes back as the
 *  caller will read it. */
export async function insertExpense(tx: Tx, values: ExpenseInsert): Promise<ExpenseRow | undefined> {
  const [row] = await tx.insert(expenses).values(values).returning()
  return row
}

/** By id or by code (`EXP-0044`), live rows only, in the caller's tenant.
 *  `forUpdate` takes the row lock. */
export async function findExpense(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<ExpenseRow | undefined> {
  const base = tx
    .select()
    .from(expenses)
    .where(and(isNull(expenses.deletedAt), sql`(${expenses.id} = ${ref} or ${expenses.code} = ${ref})`))
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  return rows[0]
}

/** Moves the expense's status, guarded by the version it was read at. No row
 *  back means it changed since. */
export async function updateStatusAtVersion(
  tx: Tx,
  id: string,
  version: ExpenseRow['version'],
  values: { status: ExpenseRow['status']; updatedBy: string },
): Promise<ExpenseRow | undefined> {
  const [row] = await tx
    .update(expenses)
    .set(values)
    .where(and(eq(expenses.id, id), eq(expenses.version, version)))
    .returning()
  return row
}

export type StatusCategoryCount = {
  status: string
  category: string
  count: number
}

/** Expense counts by status and free-text category (the empty category as
 *  an empty string), over every live expense of the organization. */
export function countByStatusAndCategory(tx: Tx, orgId: string) {
  return tx.execute<StatusCategoryCount>(sql`
    select status, coalesce(category, '') as category, count(*)::int as count
    from expenses
    where org_id = ${orgId} and deleted_at is null
    group by status, coalesce(category, '')
  `)
}
