/** Employee cost breakdown — the boundary schemas.
 *
 *  One profile per employee (nationality, leave days, overhead, markup) and the
 *  employee's cost lines (allowances, provisions, benefits, government fees).
 *  `PUT /employees/:id/cost-breakdown` saves both at once and replaces the
 *  whole set of lines; the server works out every monthly figure and total with
 *  `computeCostBreakdown` (`rules/employee-cost.ts`) — nothing the client sends
 *  as a total is stored.
 *
 *  The basic salary is not part of these bodies: it is the employee record's
 *  `salaryHalalas`, edited on the employee, so payroll and the cost breakdown
 *  read one figure.
 *
 *  The refinements mirror the SQL CHECKs in
 *  `server/drizzle/0182_employee_cost_breakdown.sql`, so a bad shape is a 400
 *  naming the field rather than a constraint error.
 */
import { z } from 'zod'
import { halalas, nonEmpty, ulid } from '../primitives'
import {
  COST_LINE_BASES,
  COST_LINE_CATEGORIES,
  COST_LINE_CODES,
  EMPLOYEE_NATIONALITIES,
  MAX_AMORTISATION_MONTHS,
} from '../rules/employee-cost'

export const costLineBasis = z.enum(COST_LINE_BASES)
export const costLineCategory = z.enum(COST_LINE_CATEGORIES)
export const costLineCode = z.enum(COST_LINE_CODES)
export const employeeNationality = z.enum(EMPLOYEE_NATIONALITIES)

/** At most this many lines per employee — the sheet has fifteen. */
export const MAX_COST_LINES = 40

/* ------------------------------------------------------------------- lines */

const costLineFields = z.object({
  code: costLineCode,
  label: nonEmpty.max(120),
  labelAr: z.string().max(120).nullable().optional(),
  category: costLineCategory,
  basis: costLineBasis,
  amountHalalas: halalas,
  periodMonths: z.number().int().min(1).max(MAX_AMORTISATION_MONTHS).nullable().optional(),
  /** 100 = 1%, at most 100%. */
  rateBasisPoints: z.number().int().min(0).max(10_000).nullable().optional(),
  inWageBase: z.boolean().optional(),
  active: z.boolean().optional(),
  sort: z.number().int().min(0).max(10_000).optional(),
})

export const employeeCostLineInput = costLineFields.superRefine((line, ctx) => {
  if (line.basis === 'amortised' && line.periodMonths == null) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['periodMonths'],
      message: 'Say how many months this cost is spread over.',
    })
  }
  if (line.basis !== 'amortised' && line.periodMonths != null) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['periodMonths'],
      message: 'Only a cost spread over months has a number of months.',
    })
  }
  if (line.basis === 'percent_of_wage' && line.rateBasisPoints == null) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['rateBasisPoints'],
      message: 'Give the percentage of the wage.',
    })
  }
  if (line.basis !== 'percent_of_wage' && line.rateBasisPoints != null) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['rateBasisPoints'],
      message: 'Only a percentage line has a rate.',
    })
  }
  if (
    (line.basis === 'leave_provision' || line.basis === 'eos_provision' || line.basis === 'percent_of_wage') &&
    line.amountHalalas !== 0
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['amountHalalas'],
      message: 'This line is worked out from the wage; leave its amount at 0.',
    })
  }
  if (line.inWageBase === true && line.basis !== 'monthly') {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['inWageBase'],
      message: 'Only a fixed monthly amount can count toward the wage.',
    })
  }
})
export type EmployeeCostLineInput = z.infer<typeof employeeCostLineInput>

/* ----------------------------------------------------------------- profile */

export const employeeCostProfileInput = z.object({
  nationality: employeeNationality,
  /** Null or absent: 21 days, or 30 after five years of service. */
  annualLeaveDays: z.number().int().min(21).max(60).nullable().optional(),
  overheadHalalas: halalas.optional(),
  /** 1000 = 10%, at most 1000%. */
  markupBasisPoints: z.number().int().min(0).max(100_000).optional(),
  notes: z.string().max(2000).nullable().optional(),
})
export type EmployeeCostProfileInput = z.infer<typeof employeeCostProfileInput>

/* -------------------------------------------------------------------- save */

/** The whole breakdown, saved at once. `version` is the profile version the
 *  editor loaded — 0 when the employee has no breakdown yet — so two people
 *  editing the same employee cannot overwrite each other. */
export const employeeCostBreakdownSave = z
  .object({
    version: z.number().int().min(0),
    profile: employeeCostProfileInput,
    lines: z.array(employeeCostLineInput).max(MAX_COST_LINES),
  })
  .superRefine((body, ctx) => {
    const seen = new Set<string>()
    body.lines.forEach((line, index) => {
      if (line.code === 'CUSTOM') return
      if (seen.has(line.code)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['lines', index, 'code'],
          message: `${line.code} appears twice; each standard line can be used once.`,
        })
      }
      seen.add(line.code)
    })
  })
export type EmployeeCostBreakdownSave = z.infer<typeof employeeCostBreakdownSave>

/* -------------------------------------------------------------------- read */

export const employeeCostLineRow = z.object({
  id: ulid,
  code: costLineCode,
  label: z.string(),
  labelAr: z.string().nullable(),
  category: costLineCategory,
  basis: costLineBasis,
  /** Null, like `monthlyHalalas`, for a role the `Employee salary` rule hides
   *  pay from. */
  amountHalalas: z.number().int().min(0).nullable(),
  periodMonths: z.number().int().nullable(),
  rateBasisPoints: z.number().int().nullable(),
  inWageBase: z.boolean(),
  active: z.boolean(),
  sort: z.number().int(),
  /** Worked out by the server. */
  monthlyHalalas: z.number().int().min(0).nullable(),
})
export type EmployeeCostLineRow = z.infer<typeof employeeCostLineRow>

export const employeeCostBreakdownRow = z.object({
  employeeId: ulid,
  employeeNumber: z.string(),
  employeeName: z.string(),
  employeeNameAr: z.string().nullable(),
  hireDate: z.string().nullable(),
  /** False until the first save; the profile is then the standard one and the
   *  line list is empty. */
  saved: z.boolean(),
  version: z.number().int().min(0),
  profile: z.object({
    nationality: employeeNationality,
    annualLeaveDays: z.number().int().nullable(),
    overheadHalalas: z.number().int().min(0).nullable(),
    markupBasisPoints: z.number().int().min(0),
    notes: z.string().nullable(),
  }),
  lines: z.array(employeeCostLineRow),
  /** The employee record's salary. Sensitive: nulled for a role the
   *  `Employee salary` rule hides pay from, like every figure below. */
  basicSalaryHalalas: z.number().int().min(0).nullable(),
  wageBaseHalalas: z.number().int().min(0).nullable(),
  serviceYears: z.number().int().min(0),
  leaveDaysPerYear: z.number().int().min(0),
  totalMonthlyCostHalalas: z.number().int().min(0).nullable(),
  overheadHalalas: z.number().int().min(0).nullable(),
  markupHalalas: z.number().int().min(0).nullable(),
  totalMonthlyBillingHalalas: z.number().int().min(0).nullable(),
  annualCostHalalas: z.number().int().min(0).nullable(),
  updatedAt: z.string().nullable(),
})
export type EmployeeCostBreakdownRow = z.infer<typeof employeeCostBreakdownRow>

/** One row per employee for the list screen. */
export const employeeCostSummaryRow = z.object({
  employeeId: ulid,
  employeeNumber: z.string(),
  employeeName: z.string(),
  employeeNameAr: z.string().nullable(),
  status: z.string(),
  saved: z.boolean(),
  totalMonthlyCostHalalas: z.number().int().min(0).nullable(),
  totalMonthlyBillingHalalas: z.number().int().min(0).nullable(),
  annualCostHalalas: z.number().int().min(0).nullable(),
})
export type EmployeeCostSummaryRow = z.infer<typeof employeeCostSummaryRow>

export const employeeCostSummary = z.object({
  rows: z.array(employeeCostSummaryRow),
  totalMonthlyCostHalalas: z.number().int().min(0).nullable(),
  totalMonthlyBillingHalalas: z.number().int().min(0).nullable(),
})
export type EmployeeCostSummary = z.infer<typeof employeeCostSummary>
