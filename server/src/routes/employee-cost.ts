/** HR: employee cost breakdown — what one employee costs each month, and the
 *  monthly billing rate built on it.
 *
 *   - GET /employees/:id/cost-breakdown      hr:v  one employee's breakdown
 *   - PUT /employees/:id/cost-breakdown      hr:e  save profile + lines
 *   - GET /employee-cost-breakdowns          hr:v  one row per employee
 *
 *  The basic salary is the employee record's (`employees.salary_halalas`), so
 *  payroll and the breakdown read one figure. Every monthly amount and total is
 *  worked out here on read by `computeCostBreakdown` (`@salis/contract/rules`)
 *  and is never taken from the client or stored: a change of salary or of
 *  length of service moves the leave and end-of-service provisions on the next
 *  read without a rewrite.
 *
 *  A save replaces the whole set of lines: the old rows are soft-deleted and
 *  the new ones inserted in one transaction, under the profile's version check
 *  (`version` 0 = no profile saved yet). The save is audited with the totals
 *  before and after.
 *
 *  Gated on `hr` — the `hr:v` roles read, the `hr:e` roles save. Every pay
 *  figure goes out through `redact` under the `Employee salary` rule, so a
 *  role that rule hides pay from would get nulls; no such role holds `hr:v`
 *  today, which makes that defence in depth. Row security (`drizzle/0179`)
 *  denies the own, self and external scopes outright. Another tenant's
 *  employee is a 404.
 */
import {
  employeeCostBreakdownSave,
  fieldHidden,
  type EmployeeCostBreakdownRow,
  type EmployeeCostSummary,
  type EmployeeCostSummaryRow,
} from '@salis/contract'
import {
  computeCostBreakdown,
  STANDARD_COST_PROFILE,
  type CostLineInput,
  type CostProfileInput,
} from '@salis/contract/rules'
import { and, asc, eq, inArray, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { writeAudit } from '../audit/audit'
import { employeeCostLines, employeeCostProfiles, employees } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, forbidden, notFound, versionConflict } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { redact, requirePermission, type RedactionRule } from '../security/permissions'
import type { RouteDeps } from './collections'

const HR_MODULE = 'hr'
const SALARY_RULE = 'Employee salary'

/** Every pay figure of a breakdown, nulled together for a role the salary rule
 *  hides pay from. `basicSalaryHalalas` is also in `GLOBAL_REDACTIONS`. */
const COST_REDACTIONS: readonly RedactionRule[] = [
  {
    ruleField: SALARY_RULE,
    rowKeys: [
      'basicSalaryHalalas',
      'wageBaseHalalas',
      'totalMonthlyCostHalalas',
      'overheadHalalas',
      'markupHalalas',
      'totalMonthlyBillingHalalas',
      'annualCostHalalas',
    ],
  },
]

type EmployeeRow = typeof employees.$inferSelect
type ProfileRow = typeof employeeCostProfiles.$inferSelect
type LineRow = typeof employeeCostLines.$inferSelect

/** Today in Riyadh, `YYYY-MM-DD` — the date service years are counted to. */
function todayInRiyadh(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Riyadh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/** `?asOf=YYYY-MM-DD` to see the provisions at another date; today otherwise. */
function asOfOf(query: unknown): string {
  const raw = (query as { asOf?: unknown } | undefined)?.asOf
  if (raw === undefined || raw === '') return todayInRiyadh()
  /* The round trip turns away a date that has the shape but not the day,
   * such as 2026-02-31, which Date.parse alone would roll into March. */
  const time = typeof raw === 'string' && ISO_DATE.test(raw) ? Date.parse(`${raw}T00:00:00Z`) : Number.NaN
  if (typeof raw !== 'string' || Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== raw) {
    throw badRequest('asOf must be a date written YYYY-MM-DD.', 'asOf')
  }
  return raw
}

function profileInputOf(profile: ProfileRow | undefined): CostProfileInput {
  if (!profile) return STANDARD_COST_PROFILE
  return {
    nationality: profile.nationality === 'saudi' ? 'saudi' : 'non_saudi',
    annualLeaveDays: profile.annualLeaveDays,
    overheadHalalas: profile.overheadHalalas,
    markupBasisPoints: profile.markupBasisPoints,
  }
}

function lineInputOf(line: LineRow): CostLineInput {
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

function presentBreakdown(
  principal: Principal,
  employee: EmployeeRow,
  profile: ProfileRow | undefined,
  lines: readonly LineRow[],
  asOf: string,
): EmployeeCostBreakdownRow {
  const profileInput = profileInputOf(profile)
  const breakdown = computeCostBreakdown(profileInput, lines.map(lineInputOf), {
    basicSalaryHalalas: employee.salaryHalalas,
    hireDate: employee.hireDate,
    asOf,
  })
  /* A line's monthly amount gives the salary away as surely as the total
   * does (leave salary is basic × days / 360), so it goes with the rest. The
   * line's own amount goes too: for a monthly allowance it is the payment, and
   * redact() only reaches top-level keys, so a role that reads the screen
   * through a tenant's own hr:v grant would otherwise see every allowance. */
  const hidePay = fieldHidden(SALARY_RULE, principal.role)
  const row: EmployeeCostBreakdownRow = {
    employeeId: employee.id,
    employeeNumber: employee.employeeNumber,
    employeeName: employee.name,
    employeeNameAr: employee.nameAr,
    hireDate: employee.hireDate,
    saved: profile !== undefined,
    version: profile?.version ?? 0,
    profile: {
      nationality: profileInput.nationality,
      annualLeaveDays: profileInput.annualLeaveDays ?? null,
      // The saved overhead is a pay figure too, and redact() never reaches
      // inside this nested object, so hide it here as the lines are hidden.
      overheadHalalas: hidePay ? 0 : (profileInput.overheadHalalas ?? 0),
      markupBasisPoints: profileInput.markupBasisPoints ?? 0,
      notes: profile?.notes ?? null,
    },
    lines: lines.map((line, index) => ({
      id: line.id,
      code: line.code as CostLineInput['code'],
      label: line.label,
      labelAr: line.labelAr,
      category: line.category as CostLineInput['category'],
      basis: line.basis as CostLineInput['basis'],
      amountHalalas: hidePay ? 0 : line.amountHalalas,
      periodMonths: line.periodMonths,
      rateBasisPoints: line.rateBasisPoints,
      inWageBase: line.inWageBase,
      active: line.active,
      sort: line.sort,
      monthlyHalalas: hidePay ? 0 : (breakdown.lines[index]?.monthlyHalalas ?? 0),
    })),
    basicSalaryHalalas: breakdown.basicSalaryHalalas,
    wageBaseHalalas: breakdown.wageBaseHalalas,
    serviceYears: breakdown.serviceYears,
    leaveDaysPerYear: breakdown.leaveDaysPerYear,
    totalMonthlyCostHalalas: breakdown.totalMonthlyCostHalalas,
    overheadHalalas: breakdown.overheadHalalas,
    markupHalalas: breakdown.markupHalalas,
    totalMonthlyBillingHalalas: breakdown.totalMonthlyBillingHalalas,
    annualCostHalalas: breakdown.annualCostHalalas,
    updatedAt: profile ? profile.updatedAt.toISOString() : null,
  }
  return redact(principal, row, COST_REDACTIONS)
}

async function loadEmployee(tx: Tx, id: string, options: { forUpdate?: boolean } = {}): Promise<EmployeeRow> {
  const base = tx
    .select()
    .from(employees)
    .where(and(eq(employees.id, id), isNull(employees.deletedAt)))
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  const row = rows[0]
  if (!row) throw notFound('Employee')
  return row
}

async function loadProfile(tx: Tx, employeeId: string): Promise<ProfileRow | undefined> {
  const rows = await tx
    .select()
    .from(employeeCostProfiles)
    .where(and(eq(employeeCostProfiles.employeeId, employeeId), isNull(employeeCostProfiles.deletedAt)))
    .limit(1)
  return rows[0]
}

async function loadLines(tx: Tx, employeeId: string): Promise<LineRow[]> {
  return tx
    .select()
    .from(employeeCostLines)
    .where(and(eq(employeeCostLines.employeeId, employeeId), isNull(employeeCostLines.deletedAt)))
    .orderBy(asc(employeeCostLines.sort), asc(employeeCostLines.id))
}

export function registerEmployeeCostRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/employees/:id/cost-breakdown', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, HR_MODULE, 'v')
    const { id } = request.params as { id: string }
    const asOf = asOfOf(request.query)

    return withTenant(deps.db, principal, async (tx) => {
      const employee = await loadEmployee(tx, id)
      const profile = await loadProfile(tx, employee.id)
      const lines = await loadLines(tx, employee.id)
      return presentBreakdown(principal, employee, profile, lines, asOf)
    })
  })

  app.put('/employees/:id/cost-breakdown', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, HR_MODULE, 'e')
    /* A role that may not see salaries may not save a breakdown either: the
     * screen shows it zeros, so a save would overwrite real figures, and any
     * outcome that depends on the hidden salary would reveal it. */
    if (fieldHidden(SALARY_RULE, principal.role)) {
      throw forbidden('Your role cannot see salaries, so it cannot change a cost breakdown.')
    }
    const { id } = request.params as { id: string }
    const parsed = employeeCostBreakdownSave.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'The cost breakdown is not valid.', issue?.path.join('.'))
    }
    const body = parsed.data
    const asOf = todayInRiyadh()

    return withTenant(deps.db, principal, async (tx) => {
      /* The employee row is the lock: two saves of one breakdown queue here,
       * and the second then fails the version check below. */
      const employee = await loadEmployee(tx, id, { forUpdate: true })
      const before = await loadProfile(tx, employee.id)
      const beforeLines = await loadLines(tx, employee.id)
      if ((before?.version ?? 0) !== body.version) {
        throw versionConflict('This cost breakdown changed since you loaded it.')
      }
      const beforeTotals = computeCostBreakdown(profileInputOf(before), beforeLines.map(lineInputOf), {
        basicSalaryHalalas: employee.salaryHalalas,
        hireDate: employee.hireDate,
        asOf,
      })

      const now = new Date()
      const notes = body.profile.notes?.trim() ? body.profile.notes.trim() : null
      if (before) {
        await tx
          .update(employeeCostProfiles)
          .set({
            nationality: body.profile.nationality,
            annualLeaveDays: body.profile.annualLeaveDays ?? null,
            overheadHalalas: body.profile.overheadHalalas,
            markupBasisPoints: body.profile.markupBasisPoints,
            notes,
            updatedBy: principal.userId,
            updatedAt: now,
          })
          .where(eq(employeeCostProfiles.id, before.id))
      } else {
        await tx.insert(employeeCostProfiles).values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: employee.branchId,
          employeeId: employee.id,
          nationality: body.profile.nationality,
          annualLeaveDays: body.profile.annualLeaveDays ?? null,
          overheadHalalas: body.profile.overheadHalalas,
          markupBasisPoints: body.profile.markupBasisPoints,
          notes,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
      }

      if (beforeLines.length) {
        await tx
          .update(employeeCostLines)
          .set({ deletedAt: now, updatedBy: principal.userId, updatedAt: now })
          .where(
            inArray(
              employeeCostLines.id,
              beforeLines.map((line) => line.id),
            ),
          )
      }
      if (body.lines.length) {
        await tx.insert(employeeCostLines).values(
          body.lines.map((line, index) => ({
            id: ulid(),
            orgId: principal.orgId,
            branchId: employee.branchId,
            employeeId: employee.id,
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
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })),
        )
      }

      const profile = await loadProfile(tx, employee.id)
      const lines = await loadLines(tx, employee.id)
      const afterTotals = computeCostBreakdown(profileInputOf(profile), lines.map(lineInputOf), {
        basicSalaryHalalas: employee.salaryHalalas,
        hireDate: employee.hireDate,
        asOf,
      })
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
          lineCount: lines.length,
          totalMonthlyCostHalalas: afterTotals.totalMonthlyCostHalalas,
          totalMonthlyBillingHalalas: afterTotals.totalMonthlyBillingHalalas,
        },
        reason: `cost breakdown saved for ${employee.employeeNumber}`,
        ...metaOf(request),
      })
      return presentBreakdown(principal, employee, profile, lines, asOf)
    })
  })

  app.get('/employee-cost-breakdowns', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, HR_MODULE, 'v')
    const asOf = asOfOf(request.query)

    return withTenant(deps.db, principal, async (tx): Promise<EmployeeCostSummary> => {
      const staff = await tx
        .select()
        .from(employees)
        .where(isNull(employees.deletedAt))
        .orderBy(asc(employees.employeeNumber))
      const profiles = await tx.select().from(employeeCostProfiles).where(isNull(employeeCostProfiles.deletedAt))
      const allLines = await tx
        .select()
        .from(employeeCostLines)
        .where(isNull(employeeCostLines.deletedAt))
        .orderBy(asc(employeeCostLines.sort), asc(employeeCostLines.id))

      const profileBy = new Map(profiles.map((profile) => [profile.employeeId, profile]))
      const linesBy = new Map<string, LineRow[]>()
      for (const line of allLines) {
        const list = linesBy.get(line.employeeId)
        if (list) list.push(line)
        else linesBy.set(line.employeeId, [line])
      }

      const hidePay = fieldHidden(SALARY_RULE, principal.role)
      let totalCost = 0
      let totalBilling = 0
      const rows: EmployeeCostSummaryRow[] = staff.map((employee) => {
        const profile = profileBy.get(employee.id)
        const lines = linesBy.get(employee.id) ?? []
        const breakdown = computeCostBreakdown(profileInputOf(profile), lines.map(lineInputOf), {
          basicSalaryHalalas: employee.salaryHalalas,
          hireDate: employee.hireDate,
          asOf,
        })
        /* Only a saved breakdown counts toward the totals: an employee nobody
         * has costed yet would otherwise add their bare salary. */
        if (profile && employee.status === 'active') {
          totalCost += breakdown.totalMonthlyCostHalalas
          totalBilling += breakdown.totalMonthlyBillingHalalas
        }
        return {
          employeeId: employee.id,
          employeeNumber: employee.employeeNumber,
          employeeName: employee.name,
          employeeNameAr: employee.nameAr,
          status: employee.status,
          saved: profile !== undefined,
          totalMonthlyCostHalalas: hidePay || !profile ? null : breakdown.totalMonthlyCostHalalas,
          totalMonthlyBillingHalalas: hidePay || !profile ? null : breakdown.totalMonthlyBillingHalalas,
          annualCostHalalas: hidePay || !profile ? null : breakdown.annualCostHalalas,
        }
      })
      return {
        rows,
        totalMonthlyCostHalalas: hidePay ? null : totalCost,
        totalMonthlyBillingHalalas: hidePay ? null : totalBilling,
      }
    })
  })
}
