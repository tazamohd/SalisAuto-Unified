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
 *  The queries live in `modules/employee-cost/employee-cost.repository.ts`
 *  and the save in its service; this file checks access and presents.
 *
 *  A save replaces the whole set of lines: the old rows are soft-deleted and
 *  the new ones inserted in one transaction, under the profile's version check
 *  (`version` 0 = no profile saved yet). The save is audited with the totals
 *  before and after.
 *
 *  Gated on `hr` — the `hr:v` roles read, the `hr:e` roles save. Every pay
 *  figure goes out through `redact` under the `Employee salary` rule, so the
 *  manager, who holds `hr:v`, gets nulls (D-1). Row security (`drizzle/0182`)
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
import type { CostLineInput } from '@salis/contract/rules'
import type { FastifyInstance } from 'fastify'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import * as costs from '../modules/employee-cost/employee-cost.service'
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


function presentBreakdown(
  principal: Principal,
  parts: costs.BreakdownParts,
  asOf: string,
): EmployeeCostBreakdownRow {
  const { employee, profile, lines } = parts
  const profileInput = costs.profileInputOf(profile)
  const breakdown = costs.computeFor(parts, asOf)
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
      overheadHalalas: hidePay ? null : (profileInput.overheadHalalas ?? 0),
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
      amountHalalas: hidePay ? null : line.amountHalalas,
      periodMonths: line.periodMonths,
      rateBasisPoints: line.rateBasisPoints,
      inWageBase: line.inWageBase,
      active: line.active,
      sort: line.sort,
      monthlyHalalas: hidePay ? null : (breakdown.lines[index]?.monthlyHalalas ?? 0),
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

export function registerEmployeeCostRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/employees/:id/cost-breakdown', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, HR_MODULE, 'v')
    const { id } = request.params as { id: string }
    const asOf = asOfOf(request.query)

    return withTenant(deps.db, principal, async (tx) =>
      presentBreakdown(principal, await costs.loadBreakdown(tx, id), asOf),
    )
  })

  app.put('/employees/:id/cost-breakdown', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, HR_MODULE, 'e')
    /* A role that may not see salaries may not save a breakdown either: the
     * screen shows it zeros, so a save would overwrite real figures, and any
     * outcome that depends on the hidden salary would reveal it. */
    if (fieldHidden(SALARY_RULE, principal.role)) {
      const message = 'Your role cannot see salaries, so it cannot change a cost breakdown.'
      throw forbidden(message, { en: message, ar: 'دورك لا يطّلع على الرواتب، لذا لا يمكنه تغيير تفصيل التكلفة.' })
    }
    const { id } = request.params as { id: string }
    const parsed = employeeCostBreakdownSave.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'The cost breakdown is not valid.', issue?.path.join('.'))
    }
    const asOf = todayInRiyadh()

    return withTenant(deps.db, principal, async (tx) => {
      const saved = await costs.saveBreakdown(tx, principal, id, parsed.data, asOf, metaOf(request))
      return presentBreakdown(principal, saved, asOf)
    })
  })

  app.get('/employee-cost-breakdowns', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, HR_MODULE, 'v')
    const asOf = asOfOf(request.query)

    return withTenant(deps.db, principal, async (tx): Promise<EmployeeCostSummary> => {
      const everyone = await costs.loadAllBreakdowns(tx)
      const hidePay = fieldHidden(SALARY_RULE, principal.role)
      let totalCost = 0
      let totalBilling = 0
      const rows: EmployeeCostSummaryRow[] = everyone.map((parts) => {
        const { employee, profile } = parts
        const breakdown = costs.computeFor(parts, asOf)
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
