/** Employee cost breakdown: what one employee costs the workshop each month,
 *  and what the workshop bills for that employee.
 *
 *  Built from the HR "Cost Breakdown" sheet: a basic salary, allowances, two
 *  Saudi Labour Law provisions (leave salary and end of service), yearly or
 *  two-yearly costs spread over the months they cover (air ticket, medical
 *  insurance, iqama, work permit, visa) and monthly government fees (GOSI,
 *  Nitaqat, Ajeer). An optional overhead and markup turn the monthly cost into
 *  a monthly billing rate.
 *
 *  Shared client↔server so the editor's live preview and the figures the
 *  server stores and returns are one definition. Money is an integer count of
 *  halalas throughout. Each line is rounded half-up to the halala and the total
 *  is the sum of the rounded lines, so every figure on screen adds up to the
 *  total shown. (The source sheet adds unrounded decimals and shows 4,052.17;
 *  the same lines rounded to the halala sum to 4,052.16.)
 *
 *  The basic salary is never a line here: it is the employee record's
 *  `salaryHalalas`, passed in through the context, so payroll and the cost
 *  breakdown read one figure.
 */

/* ------------------------------------------------------------ vocabularies */

/** How a line's monthly amount is worked out.
 *
 *  - `monthly` — the amount as entered.
 *  - `amortised` — an actual cost spread evenly over `periodMonths`.
 *  - `leave_provision` — Labour Law art. 109: wage ÷ 30 × leave days ÷ 12.
 *  - `eos_provision` — art. 84: half a month's wage per year for the first
 *    five years of service, a full month per year after that.
 *  - `percent_of_wage` — a rate in basis points of the wage base (GOSI). */
export const COST_LINE_BASES = [
  'monthly',
  'amortised',
  'leave_provision',
  'eos_provision',
  'percent_of_wage',
] as const
export type CostLineBasis = (typeof COST_LINE_BASES)[number]

export const COST_LINE_CATEGORIES = ['allowance', 'provision', 'benefit', 'government', 'other'] as const
export type CostLineCategory = (typeof COST_LINE_CATEGORIES)[number]

/** The standard lines, plus `CUSTOM` for anything an organisation adds. Every
 *  code but `CUSTOM` appears at most once per employee. */
export const COST_LINE_CODES = [
  'HOUSING',
  'TRANSPORT',
  'FOOD',
  'OTHER_ALLOWANCE',
  'LEAVE_SALARY',
  'END_OF_SERVICE',
  'AIR_TICKET',
  'MEDICAL',
  'IQAMA',
  'WORK_PERMIT',
  'GOSI',
  'NITAQAT',
  'AJEER',
  'VISA',
  'CUSTOM',
] as const
export type CostLineCode = (typeof COST_LINE_CODES)[number]

export const EMPLOYEE_NATIONALITIES = ['saudi', 'non_saudi'] as const
export type EmployeeNationality = (typeof EMPLOYEE_NATIONALITIES)[number]

/* --------------------------------------------------------------- constants */

/** Annual leave under Labour Law art. 109: 21 days, 30 once the employee has
 *  completed five years of service. A profile may set its own figure. */
export const ANNUAL_LEAVE_DAYS = 21
export const ANNUAL_LEAVE_DAYS_AFTER_FIVE_YEARS = 30
export const SERVICE_YEARS_FOR_HIGHER_RATES = 5

/** The most of a monthly wage GOSI contributions are worked out on:
 *  SAR 45,000. Applied to the `GOSI` line's wage, not to other percentage
 *  lines. */
export const GOSI_WAGE_CAP_HALALAS = 4_500_000

/** Suggested employer GOSI rates in basis points, offered when HR switches the
 *  GOSI line to a percentage. Not applied silently: the rate is stored on the
 *  line and HR can change it. Check against GOSI's current schedule. */
export const SUGGESTED_GOSI_RATE_BASIS_POINTS: Readonly<Record<EmployeeNationality, number>> = {
  saudi: 1175,
  non_saudi: 200,
}

/** The longest an amortised cost may be spread over. */
export const MAX_AMORTISATION_MONTHS = 60

/* ------------------------------------------------------------------ shapes */

export interface CostLineInput {
  code: CostLineCode
  label: string
  labelAr?: string | null
  category: CostLineCategory
  basis: CostLineBasis
  /** `monthly`: the monthly amount. `amortised`: the actual cost of the whole
   *  period. Provisions and percentages: 0 (they are worked out). */
  amountHalalas: number
  /** `amortised` only: how many months the actual cost covers. */
  periodMonths?: number | null
  /** `percent_of_wage` only: the rate, 100 = 1%. */
  rateBasisPoints?: number | null
  /** Whether this line counts toward the wage that provisions and percentages
   *  are worked out from. Only a `monthly` line can. */
  inWageBase?: boolean
  active?: boolean
  sort?: number
}

export interface CostProfileInput {
  nationality: EmployeeNationality
  /** Null: the Labour Law default for the employee's length of service. */
  annualLeaveDays?: number | null
  overheadHalalas?: number
  /** Markup on the monthly cost, 1000 = 10%. */
  markupBasisPoints?: number
}

export interface CostContext {
  /** The employee record's basic salary. */
  basicSalaryHalalas: number
  /** `YYYY-MM-DD`, or null when the employee has no hire date. */
  hireDate: string | null
  /** `YYYY-MM-DD` — the day the breakdown is worked out for. */
  asOf: string
}

export interface CostLineResult extends CostLineInput {
  monthlyHalalas: number
}

export interface CostBreakdown {
  basicSalaryHalalas: number
  /** Basic salary plus every active monthly line marked `inWageBase`. */
  wageBaseHalalas: number
  /** Completed years of service at `asOf`; 0 without a hire date. */
  serviceYears: number
  /** The leave days the leave provision used. */
  leaveDaysPerYear: number
  lines: CostLineResult[]
  totalMonthlyCostHalalas: number
  overheadHalalas: number
  markupHalalas: number
  totalMonthlyBillingHalalas: number
  annualCostHalalas: number
}

/* --------------------------------------------------------------- arithmetic */

/** `numerator ÷ denominator`, rounded half-up, for non-negative integers.
 *  BigInt so a large salary times a rate never leaves the exact range. */
export function roundedDivide(numerator: number, denominator: number): number {
  if (denominator <= 0) throw new RangeError('denominator must be positive')
  const n = BigInt(Math.trunc(numerator))
  const d = BigInt(Math.trunc(denominator))
  return Number((2n * n + d) / (2n * d))
}

/** `a × b ÷ denominator`, rounded half-up, for non-negative integers. The
 *  product is taken in BigInt too, so a large amount times a rate cannot lose
 *  a halala before it is divided. */
export function roundedMulDiv(a: number, b: number, denominator: number): number {
  if (denominator <= 0) throw new RangeError('denominator must be positive')
  const n = BigInt(Math.trunc(a)) * BigInt(Math.trunc(b))
  const d = BigInt(Math.trunc(denominator))
  return Number((2n * n + d) / (2n * d))
}

/** Completed years between two `YYYY-MM-DD` dates (0 if `to` is earlier). */
export function completedYears(from: string, to: string): number {
  const [fy, fm, fd] = from.split('-').map(Number) as [number, number, number]
  const [ty, tm, td] = to.split('-').map(Number) as [number, number, number]
  let years = ty - fy
  if (tm < fm || (tm === fm && td < fd)) years -= 1
  return Math.max(0, years)
}

/** The monthly amount of one line, given the wage the provisions use. */
export function lineMonthlyHalalas(
  line: CostLineInput,
  wageBaseHalalas: number,
  leaveDaysPerYear: number,
  serviceYears: number,
): number {
  switch (line.basis) {
    case 'monthly':
      return line.amountHalalas
    case 'amortised':
      return roundedDivide(line.amountHalalas, Math.max(1, line.periodMonths ?? 1))
    case 'leave_provision':
      /* wage ÷ 30 days × leave days ÷ 12 months = wage × days ÷ 360. */
      return roundedMulDiv(wageBaseHalalas, leaveDaysPerYear, 360)
    case 'eos_provision':
      /* Half a month per year = wage ÷ 24 a month; a full month per year once
       * five years are complete = wage ÷ 12 a month. */
      return roundedDivide(wageBaseHalalas, serviceYears >= SERVICE_YEARS_FOR_HIGHER_RATES ? 12 : 24)
    case 'percent_of_wage': {
      const wage = line.code === 'GOSI' ? Math.min(wageBaseHalalas, GOSI_WAGE_CAP_HALALAS) : wageBaseHalalas
      return roundedMulDiv(wage, line.rateBasisPoints ?? 0, 10_000)
    }
  }
}

/** The whole breakdown: every active line's monthly amount, the total monthly
 *  cost, and the billing rate after overhead and markup. Inactive lines are
 *  returned with a monthly amount of 0 and count toward nothing. */
export function computeCostBreakdown(
  profile: CostProfileInput,
  lines: readonly CostLineInput[],
  context: CostContext,
): CostBreakdown {
  const basic = context.basicSalaryHalalas
  const serviceYears = context.hireDate ? completedYears(context.hireDate, context.asOf) : 0
  const leaveDaysPerYear =
    profile.annualLeaveDays ??
    (serviceYears >= SERVICE_YEARS_FOR_HIGHER_RATES ? ANNUAL_LEAVE_DAYS_AFTER_FIVE_YEARS : ANNUAL_LEAVE_DAYS)

  const isActive = (line: CostLineInput) => line.active !== false
  const wageBaseHalalas =
    basic +
    lines
      .filter((line) => isActive(line) && line.basis === 'monthly' && line.inWageBase === true)
      .reduce((sum, line) => sum + line.amountHalalas, 0)

  const results: CostLineResult[] = lines.map((line) => ({
    ...line,
    monthlyHalalas: isActive(line) ? lineMonthlyHalalas(line, wageBaseHalalas, leaveDaysPerYear, serviceYears) : 0,
  }))

  const totalMonthlyCostHalalas = basic + results.reduce((sum, line) => sum + line.monthlyHalalas, 0)
  const overheadHalalas = profile.overheadHalalas ?? 0
  const markupHalalas = roundedMulDiv(totalMonthlyCostHalalas, profile.markupBasisPoints ?? 0, 10_000)

  return {
    basicSalaryHalalas: basic,
    wageBaseHalalas,
    serviceYears,
    leaveDaysPerYear,
    lines: results,
    totalMonthlyCostHalalas,
    overheadHalalas,
    markupHalalas,
    totalMonthlyBillingHalalas: totalMonthlyCostHalalas + overheadHalalas + markupHalalas,
    annualCostHalalas: totalMonthlyCostHalalas * 12,
  }
}

/* ----------------------------------------------------------------- template */

/** The standard lines, with the figures and bases of the HR Cost Breakdown
 *  sheet, for a new employee's breakdown. The basic salary comes from the
 *  employee record.
 *
 *  Where the sheet is unclear the template keeps the sheet's monthly figure:
 *  - the sheet's "oter" row (100, with 700 in its basis column) is an other
 *    allowance of 100 a month — the 100 is what the sheet totals;
 *  - the work permit is labelled "Actual /24" but its formula is 9,700 ÷ 12,
 *    so it is 9,700 over 12 months (808.33);
 *  - the iqama's 54.17 is 1,300 over 24 months, and the visa's 83.00 is 1,992
 *    over 24 months;
 *  - GOSI is the sheet's fixed 20 a month (a percentage basis is available). */
const TEMPLATE_LINES: readonly CostLineInput[] = [
  { code: 'HOUSING', label: 'Housing allowance', labelAr: 'بدل السكن', category: 'allowance', basis: 'monthly', amountHalalas: 0 },
  { code: 'TRANSPORT', label: 'Transportation allowance', labelAr: 'بدل النقل', category: 'allowance', basis: 'monthly', amountHalalas: 0 },
  { code: 'FOOD', label: 'Food allowance', labelAr: 'بدل الطعام', category: 'allowance', basis: 'monthly', amountHalalas: 20_000 },
  { code: 'OTHER_ALLOWANCE', label: 'Other allowance', labelAr: 'بدلات أخرى', category: 'allowance', basis: 'monthly', amountHalalas: 10_000 },
  { code: 'LEAVE_SALARY', label: 'Leave salary provision', labelAr: 'مخصص رواتب الإجازة', category: 'provision', basis: 'leave_provision', amountHalalas: 0 },
  { code: 'END_OF_SERVICE', label: 'End-of-service provision', labelAr: 'مخصص مكافأة نهاية الخدمة', category: 'provision', basis: 'eos_provision', amountHalalas: 0 },
  { code: 'AIR_TICKET', label: 'Annual air ticket', labelAr: 'تذكرة الطيران السنوية', category: 'benefit', basis: 'amortised', amountHalalas: 200_000, periodMonths: 24 },
  { code: 'MEDICAL', label: 'Medical insurance', labelAr: 'التأمين الطبي', category: 'benefit', basis: 'amortised', amountHalalas: 40_000, periodMonths: 12 },
  { code: 'IQAMA', label: 'Iqama cost', labelAr: 'تكلفة الإقامة', category: 'government', basis: 'amortised', amountHalalas: 130_000, periodMonths: 24 },
  { code: 'WORK_PERMIT', label: 'Work permit', labelAr: 'رخصة العمل', category: 'government', basis: 'amortised', amountHalalas: 970_000, periodMonths: 12 },
  { code: 'GOSI', label: 'GOSI', labelAr: 'التأمينات الاجتماعية', category: 'government', basis: 'monthly', amountHalalas: 2_000 },
  { code: 'NITAQAT', label: 'Nitaqat fee and Saudization', labelAr: 'رسوم نطاقات والسعودة', category: 'government', basis: 'monthly', amountHalalas: 45_000 },
  { code: 'AJEER', label: 'Ajeer fees', labelAr: 'رسوم أجير', category: 'government', basis: 'monthly', amountHalalas: 2_000 },
  { code: 'VISA', label: 'Visa charges', labelAr: 'رسوم التأشيرة', category: 'government', basis: 'amortised', amountHalalas: 199_200, periodMonths: 24 },
]

export const STANDARD_COST_TEMPLATE: readonly CostLineInput[] = TEMPLATE_LINES.map((line, index) => ({
  inWageBase: false,
  active: true,
  periodMonths: null,
  rateBasisPoints: null,
  ...line,
  sort: (index + 1) * 10,
}))

/** The profile a new breakdown starts from: no overhead, no markup, the
 *  Labour Law leave default. */
export const STANDARD_COST_PROFILE: CostProfileInput = {
  nationality: 'non_saudi',
  annualLeaveDays: null,
  overheadHalalas: 0,
  markupBasisPoints: 0,
}
