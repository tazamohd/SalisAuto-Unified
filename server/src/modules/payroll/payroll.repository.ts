/** Payroll: every query behind posting a run — finding the run (optionally
 *  under its row lock), summing its live lines, and the version-checked
 *  update that freezes the totals.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { payrollLines, payrollRuns } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type PayrollRunRecord = typeof payrollRuns.$inferSelect

/** A run by its ULID or its period (`2026-07`). */
export async function findRun(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<PayrollRunRecord | undefined> {
  const base = tx
    .select()
    .from(payrollRuns)
    .where(
      and(
        isNull(payrollRuns.deletedAt),
        sql`(${payrollRuns.id} = ${ref} or ${payrollRuns.period} = ${ref})`,
      ),
    )
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  return rows[0]
}

/** Column sums of a run's live lines, as the driver returns them (strings). */
export async function sumLiveLines(tx: Tx, runId: string) {
  const [totals] = await tx
    .select({
      gross: sql<string>`coalesce(sum(${payrollLines.grossHalalas}), 0)`,
      allowances: sql<string>`coalesce(sum(${payrollLines.allowancesHalalas}), 0)`,
      deductions: sql<string>`coalesce(sum(${payrollLines.deductionsHalalas}), 0)`,
      net: sql<string>`coalesce(sum(${payrollLines.netHalalas}), 0)`,
    })
    .from(payrollLines)
    .where(and(eq(payrollLines.payrollRunId, runId), isNull(payrollLines.deletedAt)))
  return totals
}

/** Moves the run to `posted` with its frozen totals, only if it is still at
 *  `version`; `undefined` when someone changed it in between. */
export async function markRunPosted(
  tx: Tx,
  runId: string,
  version: number,
  values: {
    grossHalalas: number
    allowancesHalalas: number
    deductionsHalalas: number
    netHalalas: number
    userId: string
  },
): Promise<PayrollRunRecord | undefined> {
  const [after] = await tx
    .update(payrollRuns)
    .set({
      status: 'posted',
      grossHalalas: values.grossHalalas,
      allowancesHalalas: values.allowancesHalalas,
      deductionsHalalas: values.deductionsHalalas,
      netHalalas: values.netHalalas,
      postedAt: sql`now()`,
      postedBy: values.userId,
      updatedBy: values.userId,
    })
    .where(and(eq(payrollRuns.id, runId), eq(payrollRuns.version, version)))
    .returning()
  return after
}
