/** Commissions: every query behind the commission rules and the monthly
 *  statement.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so row
 *  level security already limits it to the caller's organization) and returns
 *  rows, or `undefined` when nothing matched.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import {
  commissionLines,
  commissionRules,
  creditNoteLines,
  employees,
  estimates,
  invoiceLines,
  invoices,
  jobCards,
  technicians,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type RuleRow = typeof commissionRules.$inferSelect
export type InvoiceRow = typeof invoices.$inferSelect
export type JobRow = typeof jobCards.$inferSelect
export type InvoiceLineRow = typeof invoiceLines.$inferSelect
export type CommissionLineRow = typeof commissionLines.$inferSelect
export type Earner = { id: string; name: string }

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

/* ───────────────────────────────────────────────────────────── accrual */

/** Active rules for one trigger state. */
export function activeRulesFor(tx: Tx, orgId: string, trigger: string): Promise<RuleRow[]> {
  return tx
    .select()
    .from(commissionRules)
    .where(
      and(
        eq(commissionRules.orgId, orgId),
        eq(commissionRules.active, true),
        eq(commissionRules.trigger, trigger),
        isNull(commissionRules.deletedAt),
      ),
    )
}

export function invoiceLinesOf(tx: Tx, invoiceId: string): Promise<InvoiceLineRow[]> {
  return tx
    .select()
    .from(invoiceLines)
    .where(and(eq(invoiceLines.invoiceId, invoiceId), isNull(invoiceLines.deletedAt)))
    .orderBy(invoiceLines.sort)
}

export async function findJob(tx: Tx, jobCardId: string): Promise<JobRow | undefined> {
  const [row] = await tx
    .select()
    .from(jobCards)
    .where(and(eq(jobCards.id, jobCardId), isNull(jobCards.deletedAt)))
    .limit(1)
  return row
}

export function invoicesOfJob(tx: Tx, orgId: string, jobCardId: string): Promise<InvoiceRow[]> {
  return tx
    .select()
    .from(invoices)
    .where(and(eq(invoices.orgId, orgId), eq(invoices.jobCardId, jobCardId), isNull(invoices.deletedAt)))
}

export async function employeeById(tx: Tx, orgId: string, employeeId: string): Promise<Earner | undefined> {
  const [row] = await tx
    .select({ id: employees.id, name: employees.name })
    .from(employees)
    .where(and(eq(employees.orgId, orgId), eq(employees.id, employeeId), isNull(employees.deletedAt)))
    .limit(1)
  return row
}

export async function employeeByUserId(tx: Tx, orgId: string, userId: string): Promise<Earner | undefined> {
  const [row] = await tx
    .select({ id: employees.id, name: employees.name })
    .from(employees)
    .where(and(eq(employees.orgId, orgId), eq(employees.userId, userId), isNull(employees.deletedAt)))
    .limit(1)
  return row
}

/** The user behind a technician, if any. */
export async function technicianUserId(tx: Tx, orgId: string, technicianId: string): Promise<string | null> {
  const [row] = await tx
    .select({ userId: technicians.userId })
    .from(technicians)
    .where(and(eq(technicians.orgId, orgId), eq(technicians.id, technicianId), isNull(technicians.deletedAt)))
    .limit(1)
  return row?.userId ?? null
}

/** Who submitted an estimate, if anyone. */
export async function estimateSubmitter(tx: Tx, orgId: string, estimateId: string): Promise<string | null> {
  const [row] = await tx
    .select({ submittedBy: estimates.submittedBy })
    .from(estimates)
    .where(and(eq(estimates.orgId, orgId), eq(estimates.id, estimateId), isNull(estimates.deletedAt)))
    .limit(1)
  return row?.submittedBy ?? null
}

/** Whether this rule has already accrued on this invoice at this trigger. */
export async function hasAccrued(tx: Tx, invoiceId: string, ruleId: string, trigger: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: commissionLines.id })
    .from(commissionLines)
    .where(
      and(
        eq(commissionLines.invoiceId, invoiceId),
        eq(commissionLines.commissionRuleId, ruleId),
        eq(commissionLines.trigger, trigger),
        eq(commissionLines.status, 'accrued'),
        isNull(commissionLines.deletedAt),
      ),
    )
    .limit(1)
  return Boolean(row)
}

export function accruedLinesOf(tx: Tx, invoiceId: string): Promise<CommissionLineRow[]> {
  return tx
    .select()
    .from(commissionLines)
    .where(
      and(
        eq(commissionLines.invoiceId, invoiceId),
        eq(commissionLines.status, 'accrued'),
        isNull(commissionLines.deletedAt),
      ),
    )
}

export function creditNoteLinesOf(tx: Tx, creditNoteId: string) {
  return tx
    .select()
    .from(creditNoteLines)
    .where(and(eq(creditNoteLines.creditNoteId, creditNoteId), isNull(creditNoteLines.deletedAt)))
}

export async function insertCommissionLine(tx: Tx, values: typeof commissionLines.$inferInsert): Promise<void> {
  await tx.insert(commissionLines).values(values)
}
