/** Commissions (CC-07): the rules, the monthly statement, and the accrual and
 *  reversal of commission lines.
 *
 *  Rules and the statement are served to the commissions routes, which check
 *  the `hr` grant. Accrual and reversal are called *inside* the transaction
 *  that moves the invoice (paid), issues the credit note (reversal) or
 *  delivers the job (delivered trigger), so a commission line and the event
 *  that earned it commit or roll back together. Those calls never authorise:
 *  the caller has already passed its own permission check, and the rows they
 *  write are tenant-scoped by the caller's `withTenant` context.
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
 *
 *  Queries live in `commissions.repository.ts`.
 */
import { ulid } from 'ulid'
import type { CommissionRuleCreate, CommissionRuleUpdate } from '@salis/contract'
import {
  commissionReversalHalalas,
  computeCommission,
  lineAmountHalalas,
  type CommissionBase,
  type CommissionTrigger,
} from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import { orgTimeZone } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, forbidden, notFound } from '../../http/errors'
import { periodInZone } from '../../payroll-period'
import * as repo from './commissions.repository'
import type { Earner, InvoiceRow, JobRow, RuleRow } from './commissions.repository'

export type { RuleRow } from './commissions.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

function validateRule(input: {
  scope: string
  service?: string | null
  cannedJobId?: string | null
  type: string
  rateBps?: number | null
  fixedHalalas?: number | null
}): void {
  if (input.scope === 'service' && !input.service) throw badRequest('A service rule must name a service.', 'service')
  if (input.scope === 'canned_job' && !input.cannedJobId) throw badRequest('A canned-job rule must name a canned job.', 'cannedJobId')
  if (input.scope === 'role' && (input.service || input.cannedJobId)) {
    throw badRequest('A role rule carries no service or canned job.', 'scope')
  }
  if (input.type === 'percentage' && input.rateBps == null) throw badRequest('A percentage rule needs rateBps.', 'rateBps')
  if (input.type === 'fixed' && input.fixedHalalas == null) throw badRequest('A fixed rule needs fixedHalalas.', 'fixedHalalas')
}

async function loadRule(tx: Tx, ref: string, forUpdate = false): Promise<RuleRow> {
  const row = await repo.findRule(tx, ref, { forUpdate })
  if (!row) throw notFound('Commission rule')
  return row
}

/* ──────────────────────────────────────────────────────────────── rules */

export function listRules(tx: Tx): Promise<RuleRow[]> {
  return repo.listRules(tx)
}

/** The rule's shape is checked before anything is read or written. */
export async function createRule(
  tx: Tx,
  principal: Principal,
  input: CommissionRuleCreate,
  meta: AuditMeta = {},
): Promise<RuleRow> {
  validateRule(input)
  const row = await repo.insertRule(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: null,
    name: input.name,
    earnerRole: input.earnerRole,
    scope: input.scope,
    service: input.service ?? null,
    cannedJobId: input.cannedJobId ?? null,
    employeeId: input.employeeId ?? null,
    type: input.type,
    rateBps: input.rateBps ?? null,
    fixedHalalas: input.fixedHalalas ?? null,
    base: input.base,
    trigger: input.trigger,
    active: input.active,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Commission rule')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'commission_rule',
    entityId: row.id,
    after: row as Record<string, unknown>,
    ...meta,
  })
  return row
}

/** The patch is validated against the rule as it will be after the edit, so a
 *  change of scope or type cannot leave a rule missing the field it needs. */
export async function updateRule(
  tx: Tx,
  principal: Principal,
  id: string,
  input: CommissionRuleUpdate,
  meta: AuditMeta = {},
  /* A caller who is not given pay may not change one employee's rule in any
   * way: switching it off changes what that person is paid. */
  { payHidden = false }: { payHidden?: boolean } = {},
): Promise<RuleRow> {
  const before = await loadRule(tx, id, true)
  if (payHidden && before.employeeId) {
    const message = 'Your role cannot see salaries, so it cannot change one employee’s commission.'
    throw forbidden(message, { en: message, ar: 'دورك لا يطّلع على الرواتب، لذا لا يمكنه تغيير عمولة موظف بعينه.' })
  }
  const merged = {
    scope: input.scope ?? before.scope,
    service: input.service !== undefined ? input.service : before.service,
    cannedJobId: input.cannedJobId !== undefined ? input.cannedJobId : before.cannedJobId,
    type: input.type ?? before.type,
    rateBps: input.rateBps !== undefined ? input.rateBps : before.rateBps,
    fixedHalalas: input.fixedHalalas !== undefined ? input.fixedHalalas : before.fixedHalalas,
  }
  validateRule(merged)

  const patch: Record<string, unknown> = { updatedBy: principal.userId }
  if (input.name !== undefined) patch.name = input.name
  if (input.earnerRole !== undefined) patch.earnerRole = input.earnerRole
  if (input.scope !== undefined) patch.scope = input.scope
  if (input.service !== undefined) patch.service = input.service ?? null
  if (input.cannedJobId !== undefined) patch.cannedJobId = input.cannedJobId ?? null
  if (input.employeeId !== undefined) patch.employeeId = input.employeeId ?? null
  if (input.type !== undefined) patch.type = input.type
  if (input.rateBps !== undefined) patch.rateBps = input.rateBps ?? null
  if (input.fixedHalalas !== undefined) patch.fixedHalalas = input.fixedHalalas ?? null
  if (input.base !== undefined) patch.base = input.base
  if (input.trigger !== undefined) patch.trigger = input.trigger
  if (input.active !== undefined) patch.active = input.active

  const after = await repo.updateRuleAtVersion(tx, before.id, before.version, patch)
  if (!after) throw conflict('This commission rule changed since you loaded it.')

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'commission_rule',
    entityId: after.id,
    before,
    after,
    ...meta,
  })
  return after
}

/* ──────────────────────────────────────────────────────────── statement */

/** One row per employee: the period's net commission as a number of halalas
 *  (the driver hands a bigint sum back as a string). */
export async function statement(tx: Tx, period: string) {
  const rows = await repo.statementRows(tx, period)
  return rows.map((row) => ({
    employeeId: row.employeeId,
    employeeName: row.employeeName,
    net: Number(row.net),
  }))
}

/* ───────────────────────────────────────────────────────────── accrual */

/** The credit-note fields a reversal reads. */
export type CreditNoteForReversal = {
  id: string
  issuedAt: Date | string | null
  subtotalHalalas: number
  discountHalalas: number
}

async function employeeForUser(tx: Tx, orgId: string, userId: string | null | undefined): Promise<Earner | null> {
  if (!userId) return null
  return (await repo.employeeByUserId(tx, orgId, userId)) ?? null
}

async function resolveEarner(tx: Tx, rule: RuleRow, invoice: InvoiceRow, job: JobRow | null): Promise<Earner | null> {
  if (rule.employeeId) return (await repo.employeeById(tx, invoice.orgId, rule.employeeId)) ?? null

  if (rule.earnerRole === 'technician') {
    if (!job?.assignedTechId) return null
    return employeeForUser(tx, invoice.orgId, await repo.technicianUserId(tx, invoice.orgId, job.assignedTechId))
  }

  let userId = invoice.createdBy
  if (invoice.estimateId) {
    const submittedBy = await repo.estimateSubmitter(tx, invoice.orgId, invoice.estimateId)
    if (submittedBy) userId = submittedBy
  }
  return employeeForUser(tx, invoice.orgId, userId)
}

/** Accrues every active, matching rule for one invoice at one trigger state. */
export async function accrueForInvoice(
  tx: Tx,
  principal: Principal,
  invoice: InvoiceRow,
  trigger: CommissionTrigger,
): Promise<void> {
  const rules = await repo.activeRulesFor(tx, invoice.orgId, trigger)
  if (rules.length === 0) return

  const lines = await repo.invoiceLinesOf(tx, invoice.id)
  const job = invoice.jobCardId ? ((await repo.findJob(tx, invoice.jobCardId)) ?? null) : null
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

    if (await repo.hasAccrued(tx, invoice.id, rule.id, trigger)) continue

    await repo.insertCommissionLine(tx, {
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
  for (const invoice of await repo.invoicesOfJob(tx, job.orgId, job.id)) {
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
  note: CreditNoteForReversal,
): Promise<void> {
  const accrued = await repo.accruedLinesOf(tx, invoice.id)
  if (accrued.length === 0) return

  const lines = await repo.invoiceLinesOf(tx, invoice.id)
  const creditedByLine = new Map<string, number>()
  for (const cnLine of await repo.creditNoteLinesOf(tx, note.id)) {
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

    await repo.insertCommissionLine(tx, {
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
