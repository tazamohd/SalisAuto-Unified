/** Commission accrual and reversal — the server side of CC-07.
 *
 *  This module is called *inside* the transaction that moves the invoice (paid),
 *  issues the credit note (reversal) or delivers the job (delivered trigger), so
 *  a commission line and the event that earned it commit or roll back together.
 *  It never authorises: the caller has already passed its route's own
 *  permission check, and the rows it writes are tenant-scoped by the caller's
 *  `withTenant` context.
 *
 *  "Who earns" is resolved as follows, in order:
 *
 *   - `employeeId` on the rule wins;
 *   - `technician` resolves through `job_cards.assigned_tech_id →
 *     technicians.user_id → employees.user_id`;
 *   - `advisor` resolves through `estimates.submitted_by` (falling back to the
 *     invoice's creator) → `employees.user_id`.
 *
 *  If no employee resolves, the rule accrues nothing — a rule without a
 *  person behind it is a misconfigured rule, not a licence to guess one.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  commissionReversalHalalas,
  computeCommission,
  lineAmountHalalas,
  type CommissionBase,
  type CommissionTrigger,
} from '@salis/contract/rules'
import {
  commissionLines,
  commissionRules,
  creditNoteLines,
  creditNotes,
  employees,
  estimates,
  invoiceLines,
  invoices,
  jobCards,
  technicians,
} from './db/schema'
import type { Principal, Tx } from './db/tenant'
import { orgTimeZone } from './db/org-timezone'
import { periodInZone } from './payroll-period'

type RuleRow = typeof commissionRules.$inferSelect
type InvoiceRow = typeof invoices.$inferSelect
type JobRow = typeof jobCards.$inferSelect
type CreditNoteRow = typeof creditNotes.$inferSelect
type LineRow = typeof invoiceLines.$inferSelect


async function loadLines(tx: Tx, invoiceId: string): Promise<LineRow[]> {
  return tx
    .select()
    .from(invoiceLines)
    .where(and(eq(invoiceLines.invoiceId, invoiceId), isNull(invoiceLines.deletedAt)))
    .orderBy(invoiceLines.sort)
}

async function loadJob(tx: Tx, jobCardId: string): Promise<JobRow | null> {
  const [row] = await tx
    .select()
    .from(jobCards)
    .where(and(eq(jobCards.id, jobCardId), isNull(jobCards.deletedAt)))
    .limit(1)
  return row ?? null
}

async function employeeByUserId(
  tx: Tx,
  orgId: string,
  userId: string | null | undefined,
): Promise<{ id: string; name: string } | null> {
  if (!userId) return null
  const [row] = await tx
    .select({ id: employees.id, name: employees.name })
    .from(employees)
    .where(and(eq(employees.orgId, orgId), eq(employees.userId, userId), isNull(employees.deletedAt)))
    .limit(1)
  return row ?? null
}

async function resolveEarner(
  tx: Tx,
  rule: RuleRow,
  invoice: InvoiceRow,
  job: JobRow | null,
): Promise<{ id: string; name: string } | null> {
  if (rule.employeeId) {
    const [row] = await tx
      .select({ id: employees.id, name: employees.name })
      .from(employees)
      .where(and(eq(employees.orgId, invoice.orgId), eq(employees.id, rule.employeeId), isNull(employees.deletedAt)))
      .limit(1)
    return row ?? null
  }

  if (rule.earnerRole === 'technician') {
    if (!job?.assignedTechId) return null
    const [tech] = await tx
      .select({ userId: technicians.userId })
      .from(technicians)
      .where(and(eq(technicians.orgId, invoice.orgId), eq(technicians.id, job.assignedTechId), isNull(technicians.deletedAt)))
      .limit(1)
    return employeeByUserId(tx, invoice.orgId, tech?.userId)
  }

  let userId = invoice.createdBy
  if (invoice.estimateId) {
    const [estimate] = await tx
      .select({ submittedBy: estimates.submittedBy })
      .from(estimates)
      .where(and(eq(estimates.orgId, invoice.orgId), eq(estimates.id, invoice.estimateId), isNull(estimates.deletedAt)))
      .limit(1)
    if (estimate?.submittedBy) userId = estimate.submittedBy
  }
  return employeeByUserId(tx, invoice.orgId, userId)
}

/** Accrues every active, matching rule for one invoice at one trigger state. */
export async function accrueForInvoice(
  tx: Tx,
  principal: Principal,
  invoice: InvoiceRow,
  trigger: CommissionTrigger,
): Promise<void> {
  const rules = await tx
    .select()
    .from(commissionRules)
    .where(
      and(
        eq(commissionRules.orgId, invoice.orgId),
        eq(commissionRules.active, true),
        eq(commissionRules.trigger, trigger),
        isNull(commissionRules.deletedAt),
      ),
    )
  if (rules.length === 0) return

  const lines = await loadLines(tx, invoice.id)
  const job = invoice.jobCardId ? await loadJob(tx, invoice.jobCardId) : null
  /* The payroll month this accrual lands in, by the org's calendar — not UTC,
   * which files the first hours of a month (and of a year) under the one
   * before. See `payroll-period.ts`. */
  const period = periodInZone(new Date(), await orgTimeZone(tx, invoice.orgId))

  for (const rule of rules) {
    const ctx = {
      subtotalHalalas: invoice.subtotalHalalas,
      discountHalalas: invoice.discountHalalas,
      totalHalalas: invoice.totalHalalas,
      jobService: job?.service ?? null,
      lines: lines.map((line) => ({
        qty: line.qty,
        unitPriceHalalas: line.unitPriceHalalas,
        kind: line.kind as 'part' | 'labour' | 'fee',
        cannedJobId: line.cannedJobId ?? null,
      })),
    }
    const accrual = computeCommission(
      {
        earnerRole: rule.earnerRole as 'technician' | 'advisor',
        scope: rule.scope as 'role' | 'service' | 'canned_job',
        service: rule.service,
        cannedJobId: rule.cannedJobId,
        employeeId: rule.employeeId,
        type: rule.type as 'percentage' | 'fixed',
        rateBps: rule.rateBps,
        fixedHalalas: rule.fixedHalalas,
        base: rule.base as CommissionBase,
        trigger: rule.trigger as CommissionTrigger,
        active: rule.active,
      },
      ctx,
    )
    if (!accrual.matches || accrual.amountHalalas <= 0) continue

    const earner = await resolveEarner(tx, rule, invoice, job)
    if (!earner) continue

    const [already] = await tx
      .select({ id: commissionLines.id })
      .from(commissionLines)
      .where(
        and(
          eq(commissionLines.invoiceId, invoice.id),
          eq(commissionLines.commissionRuleId, rule.id),
          eq(commissionLines.trigger, trigger),
          eq(commissionLines.status, 'accrued'),
          isNull(commissionLines.deletedAt),
        ),
      )
      .limit(1)
    if (already) continue

    await tx.insert(commissionLines).values({
      id: ulid(),
      orgId: invoice.orgId,
      branchId: invoice.branchId,
      commissionRuleId: rule.id,
      invoiceId: invoice.id,
      employeeId: earner.id,
      employeeName: earner.name,
      period,
      baseKind: accrual.baseKind,
      baseAmountHalalas: accrual.baseAmountHalalas,
      type: rule.type,
      rateBps: rule.rateBps ?? null,
      fixedHalalas: rule.fixedHalalas ?? null,
      amountHalalas: accrual.amountHalalas,
      status: 'accrued',
      trigger,
      earnedAt: new Date(),
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
  }
}

/** Accrues `delivered`-trigger rules for every issued invoice of a delivered
 *  job. Called by `POST /jobs/:id/transition` when the job reaches `delivered`. */
export async function accrueDeliveredForJob(tx: Tx, principal: Principal, job: JobRow): Promise<void> {
  const rows = await tx
    .select()
    .from(invoices)
    .where(
      and(
        eq(invoices.orgId, job.orgId),
        eq(invoices.jobCardId, job.id),
        isNull(invoices.deletedAt),
      ),
    )
  for (const invoice of rows) {
    if (!invoice.issuedAt) continue
    await accrueForInvoice(tx, principal, invoice, 'delivered')
  }
}

/** Reverses the accrued commission on an invoice when a credit note against it
 *  takes effect. Proportional to the credited base, so partial credit notes
 *  telescope to zero. Called from `applyCreditNoteEffects`, which is the one
 *  place credit effects apply (at issue or, for a standard note, at clearance). */
export async function reverseForCreditNote(
  tx: Tx,
  principal: Principal,
  invoice: InvoiceRow,
  note: CreditNoteRow,
): Promise<void> {
  const accrued = await tx
    .select()
    .from(commissionLines)
    .where(
      and(
        eq(commissionLines.invoiceId, invoice.id),
        eq(commissionLines.status, 'accrued'),
        isNull(commissionLines.deletedAt),
      ),
    )
  if (accrued.length === 0) return

  const lines = await loadLines(tx, invoice.id)
  const cnLines = await tx
    .select()
    .from(creditNoteLines)
    .where(and(eq(creditNoteLines.creditNoteId, note.id), isNull(creditNoteLines.deletedAt)))
  const creditedByLine = new Map<string, number>()
  for (const cnLine of cnLines) {
    if (cnLine.invoiceLineId) creditedByLine.set(cnLine.invoiceLineId, cnLine.qty)
  }

  const issuedAt = note.issuedAt ? new Date(note.issuedAt) : new Date()
  const reversalPeriod = periodInZone(issuedAt, await orgTimeZone(tx, invoice.orgId))
  const noteNetHalalas = note.subtotalHalalas - note.discountHalalas
  // Whether the note cancels the whole invoice, which is what lets a
  // fixed-amount accrual on a zero base be reversed at all.
  const invoiceNetHalalas = invoice.subtotalHalalas - invoice.discountHalalas
  const invoiceFullyCredited = invoiceNetHalalas > 0 && noteNetHalalas >= invoiceNetHalalas

  for (const line of accrued) {
    let reversedBaseHalalas = 0
    if (line.baseKind === 'total') {
      reversedBaseHalalas = noteNetHalalas
    } else {
      const kind = line.baseKind as 'part' | 'labour'
      for (const invoiceLine of lines) {
        if (invoiceLine.kind !== kind) continue
        const qty = creditedByLine.get(invoiceLine.id) ?? 0
        reversedBaseHalalas += lineAmountHalalas({ qty, unitPriceHalalas: invoiceLine.unitPriceHalalas })
      }
    }

    const reversal = commissionReversalHalalas(
      { baseKind: line.baseKind as CommissionBase, baseAmountHalalas: line.baseAmountHalalas, amountHalalas: line.amountHalalas },
      reversedBaseHalalas,
      { invoiceFullyCredited },
    )
    if (reversal <= 0) continue

    await tx.insert(commissionLines).values({
      id: ulid(),
      orgId: invoice.orgId,
      branchId: invoice.branchId,
      commissionRuleId: line.commissionRuleId,
      invoiceId: invoice.id,
      creditNoteId: note.id,
      reversesLineId: line.id,
      employeeId: line.employeeId,
      employeeName: line.employeeName,
      period: reversalPeriod,
      baseKind: line.baseKind,
      baseAmountHalalas: line.baseAmountHalalas,
      type: line.type,
      rateBps: line.rateBps ?? null,
      fixedHalalas: line.fixedHalalas ?? null,
      amountHalalas: -reversal,
      status: 'reversed',
      trigger: line.trigger,
      earnedAt: issuedAt,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
  }
}
