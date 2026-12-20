import { describe, expect, it } from 'vitest'
import * as app from '../src/screens/hr/employee-cost'
import * as contract from '../../packages/contract/src/rules/employee-cost'

/** The employee cost editor previews with a transcription of the contract
 *  rule (`screens/hr/employee-cost.ts` says why). This is what keeps the copy
 *  honest: the template, the constants and the arithmetic must agree with the
 *  contract case for case. If this test is deleted, the preview arithmetic
 *  goes with it. */

const context = (over: Partial<contract.CostContext> = {}): contract.CostContext => ({
  basicSalaryHalalas: 200_000,
  hireDate: '2024-03-01',
  asOf: '2026-12-13',
  ...over,
})

const profile: contract.CostProfileInput = { nationality: 'non_saudi', annualLeaveDays: null }

describe('the transcribed employee cost rule agrees with the contract', () => {
  it('has the same standard template', () => {
    expect(app.STANDARD_COST_TEMPLATE).toEqual(contract.STANDARD_COST_TEMPLATE)
  })

  it('has the same constants', () => {
    expect(app.ANNUAL_LEAVE_DAYS).toBe(contract.ANNUAL_LEAVE_DAYS)
    expect(app.ANNUAL_LEAVE_DAYS_AFTER_FIVE_YEARS).toBe(contract.ANNUAL_LEAVE_DAYS_AFTER_FIVE_YEARS)
    expect(app.SERVICE_YEARS_FOR_HIGHER_RATES).toBe(contract.SERVICE_YEARS_FOR_HIGHER_RATES)
    expect(app.GOSI_WAGE_CAP_HALALAS).toBe(contract.GOSI_WAGE_CAP_HALALAS)
    expect(app.MAX_AMORTISATION_MONTHS).toBe(contract.MAX_AMORTISATION_MONTHS)
    expect([...app.COST_LINE_BASES]).toEqual([...contract.COST_LINE_BASES])
  })

  const cases: Array<[string, contract.CostProfileInput, readonly contract.CostLineInput[], contract.CostContext]> = [
    ['the sheet', profile, contract.STANDARD_COST_TEMPLATE, context()],
    ['five completed years', profile, contract.STANDARD_COST_TEMPLATE, context({ hireDate: '2021-12-13' })],
    ['no hire date', profile, contract.STANDARD_COST_TEMPLATE, context({ hireDate: null })],
    [
      'custom leave days, overhead and markup',
      { nationality: 'saudi', annualLeaveDays: 30, overheadHalalas: 50_000, markupBasisPoints: 1_250 },
      contract.STANDARD_COST_TEMPLATE,
      context(),
    ],
    [
      'housing in the wage, GOSI as a capped percentage, an inactive line',
      profile,
      [
        { code: 'HOUSING', label: 'Housing', category: 'allowance', basis: 'monthly', amountHalalas: 50_000, inWageBase: true },
        { code: 'LEAVE_SALARY', label: 'Leave', category: 'provision', basis: 'leave_provision', amountHalalas: 0 },
        { code: 'GOSI', label: 'GOSI', category: 'government', basis: 'percent_of_wage', amountHalalas: 0, rateBasisPoints: 1_175 },
        { code: 'FOOD', label: 'Food', category: 'allowance', basis: 'monthly', amountHalalas: 20_000, active: false },
      ],
      context({ basicSalaryHalalas: 6_000_000 }),
    ],
  ]

  for (const [name, p, lines, ctx] of cases) {
    it(`works out the same breakdown: ${name}`, () => {
      expect(app.computeCostBreakdown(p, lines, ctx)).toEqual(contract.computeCostBreakdown(p, lines, ctx))
    })
  }

  it('rounds and counts years the same way', () => {
    for (const [n, d] of [[1, 2], [3, 2], [5, 3], [199_200, 24], [970_000, 12]] as const) {
      expect(app.roundedDivide(n, d)).toBe(contract.roundedDivide(n, d))
    }
    for (const [a, b, d] of [[405_216, 1_500, 10_000], [200_000, 21, 360], [1_286_742_750_677_857, 7, 10_000]] as const) {
      expect(app.roundedMulDiv(a, b, d)).toBe(contract.roundedMulDiv(a, b, d))
    }
    for (const [from, to] of [['2020-02-29', '2025-02-28'], ['2021-12-13', '2026-12-13'], ['2026-12-14', '2026-12-13']] as const) {
      expect(app.completedYears(from, to)).toBe(contract.completedYears(from, to))
    }
  })
})
