/** Payroll: every query behind a run — finding the run (optionally under its
 *  row lock), the roster a draft is built from, the live lines a run already
 *  carries, their sums, and the version-checked update that freezes the
 *  totals.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched.
 */
import { and, eq, gt, inArray, isNull, ne, or, sql } from 'drizzle-orm'
import { auditLog, employees, payrollLines, payrollRuns, users } from '../../db/schema'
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

/** One active employee, with the salary their drafted line starts from. */
export interface ActiveEmployee {
  id: string
  name: string
  /** The branch they work at; null for one tied to no branch. */
  branchId: string | null
  /** Money in integer halalas — the employee's monthly salary. */
  salaryHalalas: number
}

/** The organization's active employees — the roster a draft run's lines are
 *  built from.
 *
 *  Read inside the caller's transaction, so row-level security keeps the
 *  roster inside the tenant (and inside the caller's branch, where the
 *  policies say so). The organization is named as well, because a platform
 *  principal's policies admit every tenant's employees. An employee who is on leave or terminated is not on
 *  the roster, and neither is a soft-deleted one: a draft pays the people
 *  who are at work.
 */
export async function listActiveEmployees(tx: Tx, orgId: string): Promise<ActiveEmployee[]> {
  return tx
    .select({
      id: employees.id,
      name: employees.name,
      branchId: employees.branchId,
      salaryHalalas: employees.salaryHalalas,
    })
    .from(employees)
    .where(and(eq(employees.orgId, orgId), eq(employees.status, 'active'), isNull(employees.deletedAt)))
    .orderBy(employees.employeeNumber)
}

/** A line a draft writes for one employee. */
export interface DraftLine {
  id: string
  employeeId: string
  employeeName: string
  branchId: string | null
  grossHalalas: number
  allowancesHalalas: number
  deductionsHalalas: number
  netHalalas: number
}

/** The live lines a run already carries. Zero means it has not been drafted
 *  yet; anything else means it has, and a second draft would give an
 *  employee a second line. */
export async function countLiveLines(tx: Tx, runId: string): Promise<number> {
  const [row] = await tx
    .select({ value: sql<number>`count(*)::int` })
    .from(payrollLines)
    .where(and(eq(payrollLines.payrollRunId, runId), isNull(payrollLines.deletedAt)))
  return row?.value ?? 0
}

/** Writes a run's drafted lines.
 *
 *  The run's own row is already written, so the foreign key holds. A line
 *  carries its employee's branch, not the run's: one run pays every branch,
 *  and `r_branch` decides who may read a line's pay from the line's branch.
 */
export async function insertDraftLines(
  tx: Tx,
  run: { id: string; orgId: string },
  lines: readonly DraftLine[],
  actor: { userId: string },
): Promise<void> {
  if (lines.length === 0) return
  await tx.insert(payrollLines).values(
    lines.map((line) => ({
      id: line.id,
      orgId: run.orgId,
      branchId: line.branchId,
      payrollRunId: run.id,
      employeeId: line.employeeId,
      employeeName: line.employeeName,
      grossHalalas: line.grossHalalas,
      allowancesHalalas: line.allowancesHalalas,
      deductionsHalalas: line.deductionsHalalas,
      netHalalas: line.netHalalas,
      createdBy: actor.userId,
      updatedBy: actor.userId,
    })),
  )
}

/** Whether `userId` ever prepared this run: created, edited or drafted it, or
 *  added, changed or removed any of its lines. Read from the audit trail, which
 *  each of those writes joins in its own transaction, so an edit a later one
 *  overwrote and a line since removed still count. */
export async function hasPreparedRun(tx: Tx, runId: string, userId: string): Promise<boolean> {
  const linesOfRun = tx.select({ id: payrollLines.id }).from(payrollLines).where(eq(payrollLines.payrollRunId, runId))
  const [hit] = await tx
    .select({ id: auditLog.id })
    .from(auditLog)
    .where(
      and(
        eq(auditLog.actorId, userId),
        or(
          and(
            eq(auditLog.entity, 'payroll_run'),
            eq(auditLog.entityId, runId),
            inArray(auditLog.action, ['create', 'update', 'bulk_update', 'draft']),
          ),
          and(
            eq(auditLog.entity, 'payroll_line'),
            inArray(auditLog.entityId, linesOfRun),
            inArray(auditLog.action, ['create', 'update', 'bulk_update', 'delete', 'bulk_delete']),
          ),
        ),
      ),
    )
    .limit(1)
  return hit !== undefined
}

/** Whether the organization has an account other than `userId`, in one of
 *  `roles`, that can sign in today: active, not deleted and not expired. */
export async function hasOtherActiveAccount(
  tx: Tx,
  orgId: string,
  userId: string,
  roles: readonly string[],
): Promise<boolean> {
  const [hit] = await tx
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.orgId, orgId),
        ne(users.id, userId),
        inArray(users.role, [...roles]),
        eq(users.status, 'active'),
        isNull(users.deletedAt),
        or(isNull(users.expiresAt), gt(users.expiresAt, sql`now()`)),
      ),
    )
    .limit(1)
  return hit !== undefined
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

/** Column sums of the live lines of several runs, one row per run that has
 *  any. Feeds the run list's read: a draft run's listed totals are its lines'
 *  totals, while a posted run keeps the frozen columns its posting wrote. */
export async function sumLiveLinesByRun(tx: Tx, runIds: readonly string[]) {
  if (runIds.length === 0) return []
  return tx
    .select({
      payrollRunId: payrollLines.payrollRunId,
      gross: sql<string>`coalesce(sum(${payrollLines.grossHalalas}), 0)`,
      allowances: sql<string>`coalesce(sum(${payrollLines.allowancesHalalas}), 0)`,
      deductions: sql<string>`coalesce(sum(${payrollLines.deductionsHalalas}), 0)`,
      net: sql<string>`coalesce(sum(${payrollLines.netHalalas}), 0)`,
    })
    .from(payrollLines)
    .where(and(inArray(payrollLines.payrollRunId, [...runIds]), isNull(payrollLines.deletedAt)))
    .groupBy(payrollLines.payrollRunId)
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
