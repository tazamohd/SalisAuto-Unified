import { describe, expect, it } from 'vitest'
import * as contract from '../src'
import {
  STANDARD_COST_PROFILE,
  STANDARD_COST_TEMPLATE,
  completedYears,
  computeCostBreakdown,
  roundedDivide,
  roundedMulDiv,
  type CostLineInput,
} from '../src/rules/employee-cost'

/** The HR Cost Breakdown sheet: basic 2,000 SAR, hired recently. */
const SHEET = { basicSalaryHalalas: 200_000, hireDate: '2026-01-01', asOf: '2026-12-13' }

const byCode = (lines: readonly { code: string; monthlyHalalas: number }[]) =>
  Object.fromEntries(lines.map((line) => [line.code, line.monthlyHalalas]))

describe('the standard template reproduces the Cost Breakdown sheet — computeCostBreakdown', () => {
  const result = computeCostBreakdown(STANDARD_COST_PROFILE, STANDARD_COST_TEMPLATE, SHEET)

  it('works every line out to the sheet figure, to the halala', () => {
    expect(byCode(result.lines)).toEqual({
      HOUSING: 0,
      TRANSPORT: 0,
      FOOD: 20_000,
      OTHER_ALLOWANCE: 10_000,
      LEAVE_SALARY: 11_667, // 2000 / 30 × 42 / 24 = 116.67
      END_OF_SERVICE: 8_333, // 2000 / 24 = 83.33
      AIR_TICKET: 8_333, // 2000 / 24
      MEDICAL: 3_333, // 400 / 12
      IQAMA: 5_417, // 54.17
      WORK_PERMIT: 80_833, // 9700 / 12
      GOSI: 2_000,
      NITAQAT: 45_000,
      AJEER: 2_000,
      VISA: 8_300,
    })
  })

  it('totals the rounded lines plus the basic salary: 4,052.16 SAR', () => {
    const lineSum = result.lines.reduce((sum, line) => sum + line.monthlyHalalas, 0)
    expect(result.totalMonthlyCostHalalas).toBe(200_000 + lineSum)
    expect(result.totalMonthlyCostHalalas).toBe(405_216)
  })

  it('bills the cost unchanged when there is no overhead or markup, as on the sheet', () => {
    expect(result.markupHalalas).toBe(0)
    expect(result.totalMonthlyBillingHalalas).toBe(405_216)
    expect(result.annualCostHalalas).toBe(405_216 * 12)
  })

  it('uses 21 leave days and the basic salary as the wage', () => {
    expect(result.leaveDaysPerYear).toBe(21)
    expect(result.wageBaseHalalas).toBe(200_000)
  })

  it('validates as a save body', () => {
    const body = { version: 0, profile: STANDARD_COST_PROFILE, lines: STANDARD_COST_TEMPLATE }
    expect(contract.employeeCostBreakdownSave.safeParse(body).success).toBe(true)
  })
})

describe('Labour Law provisions', () => {
  const provisions: CostLineInput[] = [
    { code: 'LEAVE_SALARY', label: 'Leave', category: 'provision', basis: 'leave_provision', amountHalalas: 0 },
    { code: 'END_OF_SERVICE', label: 'EOS', category: 'provision', basis: 'eos_provision', amountHalalas: 0 },
  ]

  it('moves to 30 leave days and a full month of end of service after five years', () => {
    const before = computeCostBreakdown(STANDARD_COST_PROFILE, provisions, {
      basicSalaryHalalas: 600_000,
      hireDate: '2021-12-14',
      asOf: '2026-12-13',
    })
    expect(before.serviceYears).toBe(4)
    expect(byCode(before.lines)).toEqual({ LEAVE_SALARY: 35_000, END_OF_SERVICE: 25_000 })

    const after = computeCostBreakdown(STANDARD_COST_PROFILE, provisions, {
      basicSalaryHalalas: 600_000,
      hireDate: '2021-12-13',
      asOf: '2026-12-13',
    })
    expect(after.serviceYears).toBe(5)
    expect(after.leaveDaysPerYear).toBe(30)
    expect(byCode(after.lines)).toEqual({ LEAVE_SALARY: 50_000, END_OF_SERVICE: 50_000 })
  })

  it('lets a profile set its own leave days', () => {
    const result = computeCostBreakdown({ ...STANDARD_COST_PROFILE, annualLeaveDays: 30 }, provisions, SHEET)
    expect(result.leaveDaysPerYear).toBe(30)
    expect(byCode(result.lines).LEAVE_SALARY).toBe(16_667)
  })

  it('counts monthly lines marked as wage toward the provisions', () => {
    const lines: CostLineInput[] = [
      { code: 'HOUSING', label: 'Housing', category: 'allowance', basis: 'monthly', amountHalalas: 50_000, inWageBase: true },
      ...provisions,
    ]
    const result = computeCostBreakdown(STANDARD_COST_PROFILE, lines, SHEET)
    expect(result.wageBaseHalalas).toBe(250_000)
    expect(byCode(result.lines).END_OF_SERVICE).toBe(10_417)
  })
})

describe('GOSI as a percentage', () => {
  const gosi = (rate: number): CostLineInput => ({
    code: 'GOSI', label: 'GOSI', category: 'government', basis: 'percent_of_wage', amountHalalas: 0, rateBasisPoints: rate,
  })

  it('takes the rate of the wage', () => {
    const result = computeCostBreakdown(STANDARD_COST_PROFILE, [gosi(200)], SHEET)
    expect(byCode(result.lines).GOSI).toBe(4_000)
  })

  it('caps the GOSI wage at 45,000 SAR', () => {
    const result = computeCostBreakdown(STANDARD_COST_PROFILE, [gosi(1175)], {
      ...SHEET,
      basicSalaryHalalas: 6_000_000,
    })
    expect(byCode(result.lines).GOSI).toBe(roundedDivide(4_500_000 * 1175, 10_000))
  })
})

describe('billing', () => {
  it('adds overhead and a markup on the cost', () => {
    const result = computeCostBreakdown(
      { ...STANDARD_COST_PROFILE, overheadHalalas: 30_000, markupBasisPoints: 1_500 },
      STANDARD_COST_TEMPLATE,
      SHEET,
    )
    expect(result.markupHalalas).toBe(roundedDivide(405_216 * 1_500, 10_000))
    expect(result.totalMonthlyBillingHalalas).toBe(405_216 + 30_000 + result.markupHalalas)
  })

  it('leaves inactive lines out of every total', () => {
    const lines = STANDARD_COST_TEMPLATE.map((line) => (line.code === 'WORK_PERMIT' ? { ...line, active: false } : line))
    const result = computeCostBreakdown(STANDARD_COST_PROFILE, lines, SHEET)
    expect(result.totalMonthlyCostHalalas).toBe(405_216 - 80_833)
  })
})

describe('arithmetic helpers', () => {
  it('rounds half up', () => {
    expect(roundedDivide(1, 2)).toBe(1)
    expect(roundedDivide(1, 3)).toBe(0)
    expect(roundedDivide(2, 3)).toBe(1)
  })

  it('multiplies in exact integers before rounding', () => {
    expect(roundedMulDiv(405_216, 1_500, 10_000)).toBe(60_782)
    /* 1,286,742,750,677,857 × 7 overflows a float's exact range; the exact
     * quotient is 900,719,925,474.4999, so it rounds down. */
    expect(roundedMulDiv(1_286_742_750_677_857, 7, 10_000)).toBe(900_719_925_474)
  })

  it('counts completed years', () => {
    expect(completedYears('2020-06-15', '2025-06-14')).toBe(4)
    expect(completedYears('2020-06-15', '2025-06-15')).toBe(5)
    expect(completedYears('2027-01-01', '2026-12-13')).toBe(0)
  })
})

describe('the save body refuses bad shapes', () => {
  const save = (lines: unknown[]) =>
    contract.employeeCostBreakdownSave.safeParse({ version: 0, profile: STANDARD_COST_PROFILE, lines })

  it('needs months on an amortised line', () => {
    expect(save([{ code: 'MEDICAL', label: 'Medical', category: 'benefit', basis: 'amortised', amountHalalas: 40_000 }]).success).toBe(false)
  })

  it('needs a rate on a percentage line, and no amount', () => {
    expect(save([{ code: 'GOSI', label: 'GOSI', category: 'government', basis: 'percent_of_wage', amountHalalas: 0 }]).success).toBe(false)
    expect(save([{ code: 'GOSI', label: 'GOSI', category: 'government', basis: 'percent_of_wage', amountHalalas: 5, rateBasisPoints: 200 }]).success).toBe(false)
  })

  it('refuses a negative or fractional amount', () => {
    expect(save([{ code: 'FOOD', label: 'Food', category: 'allowance', basis: 'monthly', amountHalalas: -1 }]).success).toBe(false)
    expect(save([{ code: 'FOOD', label: 'Food', category: 'allowance', basis: 'monthly', amountHalalas: 1.5 }]).success).toBe(false)
  })

  it('refuses a standard code twice but allows several custom lines', () => {
    const food = { code: 'FOOD', label: 'Food', category: 'allowance', basis: 'monthly', amountHalalas: 100 }
    const custom = { code: 'CUSTOM', label: 'Tools', category: 'other', basis: 'monthly', amountHalalas: 100 }
    expect(save([food, food]).success).toBe(false)
    expect(save([custom, { ...custom, label: 'Uniform' }]).success).toBe(true)
  })

  it('only lets a monthly line count toward the wage', () => {
    expect(save([{ code: 'AIR_TICKET', label: 'Ticket', category: 'benefit', basis: 'amortised', amountHalalas: 1, periodMonths: 24, inWageBase: true }]).success).toBe(false)
  })
})
