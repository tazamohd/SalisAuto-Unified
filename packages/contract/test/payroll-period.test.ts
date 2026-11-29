/** `payrollPeriod` — a payroll run's period is a calendar month.
 *
 *  Live audit (HR row): `2026-13` used to pass the shape-only regex and become
 *  a run nobody could ever post a thirteenth month for. The schema now holds
 *  the month to 01–12 while keeping the shape error distinct, so a caller is
 *  told whether the *form* or the *month* is wrong.
 */
import { describe, expect, it } from 'vitest'
import { payrollPeriod, payrollRunCreate, payrollRunUpdate } from '../src/entities/hr'

describe('payrollPeriod', () => {
  it('accepts every real calendar month', () => {
    for (const month of ['01', '02', '06', '09', '10', '11', '12']) {
      expect(payrollPeriod.safeParse(`2026-${month}`).success, `2026-${month}`).toBe(true)
    }
  })

  it('refuses a month outside 01–12', () => {
    for (const period of ['2026-00', '2026-13', '2026-99']) {
      const parsed = payrollPeriod.safeParse(period)
      expect(parsed.success, period).toBe(false)
      if (!parsed.success) {
        expect(parsed.error.issues[0]?.message).toBe('The month must be between 01 and 12.')
      }
    }
  })

  it('still refuses the wrong shape, with the shape message', () => {
    for (const period of ['2026-3', '202613', '2026/12', 'July 2026', '']) {
      const parsed = payrollPeriod.safeParse(period)
      expect(parsed.success, period).toBe(false)
      if (!parsed.success) {
        expect(parsed.error.issues[0]?.message).toBe('expected YYYY-MM')
      }
    }
  })

  it('holds on both the create and the update body', () => {
    expect(payrollRunCreate.safeParse({ period: '2026-13' }).success).toBe(false)
    expect(payrollRunCreate.safeParse({ period: '2026-12' }).success).toBe(true)
    expect(payrollRunUpdate.safeParse({ period: '2026-13' }).success).toBe(false)
    expect(payrollRunUpdate.safeParse({ period: '2026-12' }).success).toBe(true)
    /* The update's period is optional — an empty patch stays valid. */
    expect(payrollRunUpdate.safeParse({}).success).toBe(true)
  })
})
