/** Employee cost breakdown — the shapes the API serves and the rule the editor
 *  previews with.
 *
 *  **The server decides every figure.** `packages/contract/src/rules/
 *  employee-cost.ts` is the authority: the API works out each line's monthly
 *  amount and the totals on every read and save, and the screen shows what
 *  comes back. `computeCostBreakdown` below is here only so an edit that has
 *  not been saved yet can show HR the provisional total as they type, and it
 *  is a transcription of that rule rather than an independent implementation.
 *
 *  Transcribed rather than imported because `@salis/contract` is not one of the
 *  app's dependencies (see `screens/finance/money.ts` for the same decision).
 *  `tests/hr-employee-cost-parity.test.ts` imports the contract rule and the
 *  standard template and asserts the two agree case for case, so this copy
 *  cannot drift silently. **If that parity test is ever deleted, delete the
 *  arithmetic here with it** and show only the saved figures.
 */

export type CostLineBasis = 'monthly' | 'amortised' | 'leave_provision' | 'eos_provision' | 'percent_of_wage'
export type CostLineCategory = 'allowance' | 'provision' | 'benefit' | 'government' | 'other'
export type CostLineCode =
  | 'HOUSING'
  | 'TRANSPORT'
  | 'FOOD'
  | 'OTHER_ALLOWANCE'
  | 'LEAVE_SALARY'
  | 'END_OF_SERVICE'
  | 'AIR_TICKET'
  | 'MEDICAL'
  | 'IQAMA'
  | 'WORK_PERMIT'
  | 'GOSI'
  | 'NITAQAT'
  | 'AJEER'
  | 'VISA'
  | 'CUSTOM'
export type EmployeeNationality = 'saudi' | 'non_saudi'

export const COST_LINE_BASES: readonly CostLineBasis[] = [
  'monthly',
  'amortised',
  'leave_provision',
  'eos_provision',
  'percent_of_wage',
]

export const ANNUAL_LEAVE_DAYS = 21
export const ANNUAL_LEAVE_DAYS_AFTER_FIVE_YEARS = 30
export const SERVICE_YEARS_FOR_HIGHER_RATES = 5
export const GOSI_WAGE_CAP_HALALAS = 4_500_000
export const MAX_AMORTISATION_MONTHS = 60
export const MAX_COST_LINES = 40

export interface CostLineInput {
  code: CostLineCode
  label: string
  labelAr?: string | null
  category: CostLineCategory
  basis: CostLineBasis
  amountHalalas: number
  periodMonths?: number | null
  rateBasisPoints?: number | null
  inWageBase?: boolean
  active?: boolean
  sort?: number
}

export interface CostProfileInput {
  nationality: EmployeeNationality
  annualLeaveDays?: number | null
  overheadHalalas?: number
  markupBasisPoints?: number
}

export interface CostContext {
  basicSalaryHalalas: number
  hireDate: string | null
  asOf: string
}

export interface CostBreakdown {
  basicSalaryHalalas: number
  wageBaseHalalas: number
  serviceYears: number
  leaveDaysPerYear: number
  lines: Array<CostLineInput & { monthlyHalalas: number }>
  totalMonthlyCostHalalas: number
  overheadHalalas: number
  markupHalalas: number
  totalMonthlyBillingHalalas: number
  annualCostHalalas: number
}

/** `GET /employees/:id/cost-breakdown`. Pay figures are null for a role the
 *  `Employee salary` rule hides pay from. */
export interface EmployeeCostBreakdown {
  employeeId: string
  employeeNumber: string
  employeeName: string
  employeeNameAr: string | null
  hireDate: string | null
  saved: boolean
  version: number
  profile: {
    nationality: EmployeeNationality
    annualLeaveDays: number | null
    overheadHalalas: number | null
    markupBasisPoints: number
    notes: string | null
  }
  lines: Array<{
    id: string
    code: CostLineCode
    label: string
    labelAr: string | null
    category: CostLineCategory
    basis: CostLineBasis
    amountHalalas: number | null
    periodMonths: number | null
    rateBasisPoints: number | null
    inWageBase: boolean
    active: boolean
    sort: number
    monthlyHalalas: number | null
  }>
  basicSalaryHalalas: number | null
  wageBaseHalalas: number | null
  serviceYears: number
  leaveDaysPerYear: number
  totalMonthlyCostHalalas: number | null
  overheadHalalas: number | null
  markupHalalas: number | null
  totalMonthlyBillingHalalas: number | null
  annualCostHalalas: number | null
  updatedAt: string | null
}

/** The body of `PUT /employees/:id/cost-breakdown`. */
export interface EmployeeCostBreakdownSave {
  version: number
  profile: {
    nationality: EmployeeNationality
    annualLeaveDays: number | null
    overheadHalalas: number
    markupBasisPoints: number
    notes: string | null
  }
  lines: CostLineInput[]
}

export function roundedDivide(numerator: number, denominator: number): number {
  if (denominator <= 0) throw new RangeError('denominator must be positive')
  const n = BigInt(Math.trunc(numerator))
  const d = BigInt(Math.trunc(denominator))
  return Number((2n * n + d) / (2n * d))
}

export function roundedMulDiv(a: number, b: number, denominator: number): number {
  if (denominator <= 0) throw new RangeError('denominator must be positive')
  const n = BigInt(Math.trunc(a)) * BigInt(Math.trunc(b))
  const d = BigInt(Math.trunc(denominator))
  return Number((2n * n + d) / (2n * d))
}

export function completedYears(from: string, to: string): number {
  const [fy, fm, fd] = from.split('-').map(Number) as [number, number, number]
  const [ty, tm, td] = to.split('-').map(Number) as [number, number, number]
  let years = ty - fy
  if (tm < fm || (tm === fm && td < fd)) years -= 1
  return Math.max(0, years)
}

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
      return roundedMulDiv(wageBaseHalalas, leaveDaysPerYear, 360)
    case 'eos_provision':
      return roundedDivide(wageBaseHalalas, serviceYears >= SERVICE_YEARS_FOR_HIGHER_RATES ? 12 : 24)
    case 'percent_of_wage': {
      const wage = line.code === 'GOSI' ? Math.min(wageBaseHalalas, GOSI_WAGE_CAP_HALALAS) : wageBaseHalalas
      return roundedMulDiv(wage, line.rateBasisPoints ?? 0, 10_000)
    }
  }
}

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
  const results = lines.map((line) => ({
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

/** The standard lines of the HR Cost Breakdown sheet. */
export const STANDARD_COST_TEMPLATE: readonly CostLineInput[] = TEMPLATE_LINES.map((line, index) => ({
  inWageBase: false,
  active: true,
  periodMonths: null,
  rateBasisPoints: null,
  ...line,
  sort: (index + 1) * 10,
}))

/** Today in Riyadh, `YYYY-MM-DD` — the date the server counts service to. */
export function todayInRiyadh(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Riyadh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}
