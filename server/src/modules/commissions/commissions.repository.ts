/** Commissions: every query behind the commission rules and the monthly
 *  statement.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so row
 *  level security already limits it to the caller's organization) and returns
 *  rows, or `undefined` when nothing matched.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { commissionLines, commissionRules } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type RuleRow = typeof commissionRules.$inferSelect

/* ──────────────────────────────────────────────────────────────── rules */

export function listRules(tx: Tx): Promise<RuleRow[]> {
  return tx.select().from(commissionRules).where(isNull(commissionRules.deletedAt)).orderBy(commissionRules.createdAt)
}

/** One live rule by id; with `forUpdate` it is locked for the edit. */
export async function findRule(tx: Tx, ref: string, { forUpdate }: { forUpdate: boolean }): Promise<RuleRow | undefined> {
  const base = tx
    .select()
    .from(commissionRules)
    .where(and(isNull(commissionRules.deletedAt), sql`(${commissionRules.id} = ${ref})`))
    .limit(1)
  const rows = forUpdate ? await base.for('update') : await base
  return rows[0]
}

export async function insertRule(tx: Tx, values: typeof commissionRules.$inferInsert): Promise<RuleRow | undefined> {
  const [row] = await tx.insert(commissionRules).values(values).returning()
  return row
}

/** Writes only if the row is still at `version`; `undefined` means somebody
 *  else changed it first. */
export async function updateRuleAtVersion(
  tx: Tx,
  id: string,
  version: number,
  patch: Record<string, unknown>,
): Promise<RuleRow | undefined> {
  const [row] = await tx
    .update(commissionRules)
    .set(patch)
    .where(and(eq(commissionRules.id, id), eq(commissionRules.version, version)))
    .returning()
  return row
}

/* ──────────────────────────────────────────────────────────── statement */

/** Net commission per employee for one period (accruals minus reversals). */
export function statementRows(
  tx: Tx,
  period: string,
): Promise<{ employeeId: string; employeeName: string; net: string }[]> {
  return tx
    .select({
      employeeId: commissionLines.employeeId,
      employeeName: commissionLines.employeeName,
      net: sql<string>`coalesce(sum(${commissionLines.amountHalalas}), 0)`,
    })
    .from(commissionLines)
    .where(and(eq(commissionLines.period, period), isNull(commissionLines.deletedAt)))
    .groupBy(commissionLines.employeeId, commissionLines.employeeName)
    .orderBy(commissionLines.employeeName)
}
