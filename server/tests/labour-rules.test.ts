/** Labour economics rules (v5.0 WS1). The worked example is the one in the
 *  workshop job guide: a technician at 6 000 SAR a month, 176 paid hours, a
 *  2.5-hour job booked at 3 hours on the bench, billed at 180 SAR an hour. */
import { describe, expect, it } from 'vitest'
import { rules } from '@salis/contract'

const {
  hourlyCostHalalas,
  labourCostHalalas,
  labourRevenueHalalas,
  labourContributionHalalas,
  labourEfficiencyBps,
  overrunMinutes,
  plannedSlotMinutes,
  idleMinutes,
  utilisationBps,
  reworkRateBps,
} = rules

const SAR = 100
const MONTHLY_COST = 6_000 * SAR
const PAID_MINUTES = 176 * 60
const BILLING_RATE = 180 * SAR

describe('labour economics — the job guide example', () => {
  it('derives the hourly cost of the technician, rounded once to the halala', () => {
    const hourly = hourlyCostHalalas({ monthlyCostHalalas: MONTHLY_COST, paidMinutesPerMonth: PAID_MINUTES })
    expect(hourly).toBe(3409)
  })

  it('prices the job labour at actual hands-on time', () => {
    const hourly = hourlyCostHalalas({ monthlyCostHalalas: MONTHLY_COST, paidMinutesPerMonth: PAID_MINUTES })
    expect(labourCostHalalas(180, hourly)).toBe(10_227)
  })

  it('bills the job labour at standard time', () => {
    expect(labourRevenueHalalas(150, BILLING_RATE)).toBe(45_000)
  })

  it('reports contribution as revenue minus cost', () => {
    const cost = labourCostHalalas(180, 3409)
    const revenue = labourRevenueHalalas(150, BILLING_RATE)
    expect(labourContributionHalalas(revenue, cost)).toBe(34_773)
  })

  it('reports efficiency, overrun and the planned slot', () => {
    expect(labourEfficiencyBps(150, 180)).toBe(8_333)
    expect(overrunMinutes(150, 180)).toBe(30)
    expect(plannedSlotMinutes(150, 9_000)).toBe(167)
  })
})

describe('labour economics — rounding', () => {
  it('rounds a half-halala up, away from zero', () => {
    expect(labourCostHalalas(30, 3_001)).toBe(1_501)
  })

  it('keeps an exact result exact', () => {
    expect(labourCostHalalas(60, 3_409)).toBe(3_409)
  })
})

describe('labour economics — time breakdown', () => {
  it('computes utilisation from hands-on time over attendance', () => {
    expect(utilisationBps(480, 540)).toBe(8_889)
  })

  it('computes idle time as attendance not on a job and not indirect', () => {
    expect(idleMinutes(540, 480, 30)).toBe(30)
  })

  it('computes rework as a share of hands-on time', () => {
    expect(reworkRateBps(30, 480)).toBe(625)
  })

  it('returns null where a ratio has no denominator', () => {
    expect(labourEfficiencyBps(150, 0)).toBeNull()
    expect(utilisationBps(0, 0)).toBeNull()
    expect(reworkRateBps(0, 0)).toBeNull()
  })
})

describe('labour economics — refusals', () => {
  it('refuses a fractional minute rather than rounding it', () => {
    expect(() => labourCostHalalas(1.5, 3_409)).toThrow(RangeError)
  })

  it('refuses a negative amount', () => {
    expect(() => hourlyCostHalalas({ monthlyCostHalalas: -1, paidMinutesPerMonth: PAID_MINUTES })).toThrow(RangeError)
  })

  it('refuses a month with no paid time', () => {
    expect(() => hourlyCostHalalas({ monthlyCostHalalas: MONTHLY_COST, paidMinutesPerMonth: 0 })).toThrow(RangeError)
  })

  it('refuses hours booked twice, where idle time would go negative', () => {
    expect(() => idleMinutes(540, 500, 60)).toThrow(RangeError)
  })

  it('refuses a target efficiency of zero', () => {
    expect(() => plannedSlotMinutes(150, 0)).toThrow(RangeError)
  })
})
