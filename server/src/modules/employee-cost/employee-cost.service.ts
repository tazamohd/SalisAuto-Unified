/** Employee cost breakdown use cases: load one employee's breakdown, load
 *  every employee's, and save one under its version check with the audit row.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns rows; the route presents them. Queries live in
 *  `employee-cost.repository.ts`. The route has already checked the `hr`
 *  grant, the salary rule and the body before any of this runs; the "why" is
 *  written at the top of `routes/employee-cost.ts`.
 */
import type { EmployeeCostBreakdownSave } from '@salis/contract'
import {
  computeCostBreakdown,
  STANDARD_COST_PROFILE,
  type CostLineInput,
  type CostProfileInput,
} from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, notFound, versionConflict } from '../../http/errors'
import * as repo from './employee-cost.repository'
import type { EmployeeRow, LineRow, ProfileRow } from './employee-cost.repository'

export type { EmployeeRow, LineRow, ProfileRow } from './employee-cost.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** One employee with what is saved of their breakdown. */
export type BreakdownParts = {
  employee: EmployeeRow
  profile: ProfileRow | undefined
  lines: LineRow[]
}

export function profileInputOf(profile: ProfileRow | undefined): CostProfileInput {
  if (!profile) return STANDARD_COST_PROFILE
  return {
    nationality: profile.nationality === 'saudi' ? 'saudi' : 'non_saudi',
    annualLeaveDays: profile.annualLeaveDays,
    overheadHalalas: profile.overheadHalalas,
    markupBasisPoints: profile.markupBasisPoints,
  }
}

export function lineInputOf(line: LineRow): CostLineInput {
  return {
    code: line.code as CostLineInput['code'],
    label: line.label,
    labelAr: line.labelAr,
    category: line.category as CostLineInput['category'],
    basis: line.basis as CostLineInput['basis'],
    amountHalalas: line.amountHalalas,
    periodMonths: line.periodMonths,
    rateBasisPoints: line.rateBasisPoints,
    inWageBase: line.inWageBase,
    active: line.active,
    sort: line.sort,
  }
}

/** The breakdown worked out from the employee record and what is saved. */
export function computeFor(parts: BreakdownParts, asOf: string) {
  return computeCostBreakdown(profileInputOf(parts.profile), parts.lines.map(lineInputOf), {
    basicSalaryHalalas: parts.employee.salaryHalalas,
    hireDate: parts.employee.hireDate,
    asOf,
  })
}

async function loadEmployee(tx: Tx, id: string, options: { forUpdate?: boolean } = {}): Promise<EmployeeRow> {
  const row = await repo.findLiveEmployee(tx, id, options)
  if (!row) throw notFound('Employee')
  return row
}

/** One employee's breakdown parts. Another tenant's employee is invisible
 *  under RLS and 404s. */
export async function loadBreakdown(tx: Tx, id: string): Promise<BreakdownParts> {
  const employee = await loadEmployee(tx, id)
  const profile = await repo.findProfile(tx, employee.id)
  const lines = await repo.findLines(tx, employee.id)
  return { employee, profile, lines }
}

/** Every live employee with their saved profile and lines. */
export async function loadAllBreakdowns(tx: Tx): Promise<BreakdownParts[]> {
  const staff = await repo.listLiveEmployees(tx)
  const profiles = await repo.listProfiles(tx)
  const allLines = await repo.listLines(tx)
  const profileBy = new Map(profiles.map((profile) => [profile.employeeId, profile]))
  const linesBy = new Map<string, LineRow[]>()
  for (const line of allLines) {
    const list = linesBy.get(line.employeeId)
    if (list) list.push(line)
    else linesBy.set(line.employeeId, [line])
  }
  return staff.map((employee) => ({
    employee,
    profile: profileBy.get(employee.id),
    lines: linesBy.get(employee.id) ?? [],
  }))
}

/** Replaces the employee's profile and whole set of lines, at `body.version`
 *  (0 = no profile saved yet), and audits the totals before and after. */
export async function saveBreakdown(
  tx: Tx,
  principal: Principal,
  id: string,
  body: EmployeeCostBreakdownSave,
  asOf: string,
  meta: AuditMeta = {},
): Promise<BreakdownParts> {
  /* The employee row is the lock: two saves of one breakdown queue here,
   * and the second then fails the version check below. */
  const employee = await loadEmployee(tx, id, { forUpdate: true })
  const before = await repo.findProfile(tx, employee.id)
  const beforeLines = await repo.findLines(tx, employee.id)
  if ((before?.version ?? 0) !== body.version) {
    throw versionConflict('This cost breakdown changed since you loaded it.')
  }
  const beforeTotals = computeFor({ employee, profile: before, lines: beforeLines }, asOf)

  const now = new Date()
  const values: repo.ProfileValues = {
    nationality: body.profile.nationality,
    annualLeaveDays: body.profile.annualLeaveDays ?? null,
    overheadHalalas: body.profile.overheadHalalas,
    markupBasisPoints: body.profile.markupBasisPoints,
    notes: body.profile.notes?.trim() ? body.profile.notes.trim() : null,
  }
  const owner = {
    orgId: principal.orgId,
    branchId: employee.branchId,
    employeeId: employee.id,
    userId: principal.userId,
  }
  if (before) await repo.updateProfile(tx, before.id, values, principal.userId, now)
  else await repo.insertProfile(tx, owner, values)

  await repo.retireLines(
    tx,
    beforeLines.map((line) => line.id),
    principal.userId,
    now,
  )
  await repo.insertLines(
    tx,
    owner,
    body.lines.map((line, index) => ({
      code: line.code,
      label: line.label.trim(),
      labelAr: line.labelAr?.trim() ? line.labelAr.trim() : null,
      category: line.category,
      basis: line.basis,
      amountHalalas: line.amountHalalas,
      periodMonths: line.periodMonths ?? null,
      rateBasisPoints: line.rateBasisPoints ?? null,
      inWageBase: line.inWageBase ?? false,
      active: line.active ?? true,
      sort: line.sort ?? (index + 1) * 10,
    })),
  )

  const after: BreakdownParts = {
    employee,
    profile: await repo.findProfile(tx, employee.id),
    lines: await repo.findLines(tx, employee.id),
  }
  const afterTotals = computeFor(after, asOf)
  /* Each amount is within range on its own, but forty of them, or a large
   * total under a markup, can add up past what a number holds exactly.
   * Turn that away (the transaction rolls back) rather than store a total
   * that is off by a halala. */
  if (
    ![afterTotals.totalMonthlyCostHalalas, afterTotals.totalMonthlyBillingHalalas, afterTotals.annualCostHalalas].every(
      Number.isSafeInteger,
    )
  ) {
    throw badRequest('The amounts add up to more than the system can hold. Check the figures.', 'lines')
  }

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'employee_cost_breakdown',
    entityId: employee.id,
    before: {
      lineCount: beforeLines.length,
      totalMonthlyCostHalalas: beforeTotals.totalMonthlyCostHalalas,
      totalMonthlyBillingHalalas: beforeTotals.totalMonthlyBillingHalalas,
    },
    after: {
      lineCount: after.lines.length,
      totalMonthlyCostHalalas: afterTotals.totalMonthlyCostHalalas,
      totalMonthlyBillingHalalas: afterTotals.totalMonthlyBillingHalalas,
    },
    reason: `cost breakdown saved for ${employee.employeeNumber}`,
    ...meta,
  })
  return after
}
