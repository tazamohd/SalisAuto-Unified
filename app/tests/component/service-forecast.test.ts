import { describe, expect, it } from 'vitest'
import { serviceForecast, type OdometerPoint } from '@/screens/registry/service-forecast'

const NOW = new Date('2026-12-29T09:00:00.000Z')
const point = (daysAgo: number, km: number, flagged = false): OdometerPoint => ({
  km,
  at: new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString(),
  flagged,
})
/** 3,000 km in 90 days: about 1,000 a month. */
const steady = [point(0, 48_000), point(90, 45_000), point(40, 46_500)]

describe('serviceForecast', () => {
  it('projects the nearest mileage ahead from the car’s own rate, whatever order the readings come in', () => {
    const forecast = serviceForecast(steady, [null, 60_000, 50_000, 47_000], NOW)!
    expect(forecast).toMatchObject({ kmPerMonth: 1000, dueKm: 50_000 })
    expect(Math.round((forecast.at.getTime() - NOW.getTime()) / 86_400_000)).toBe(60)
  })

  it.each([
    ['no readings', [], [50_000]],
    ['one reading', [point(0, 48_000)], [50_000]],
    ['less than two months of readings', [point(0, 48_000), point(45, 45_000)], [50_000]],
    ['a car that has not moved', [point(0, 45_000), point(90, 45_000)], [50_000]],
    ['nothing due ahead', steady, [47_000, null]],
    ['more than two years away', steady, [100_000]],
    ['a date already past', [point(200, 48_000), point(300, 45_000)], [48_500]],
  ])('says nothing for %s', (_name, points, due) => {
    expect(serviceForecast(points, due, NOW)).toBeNull()
  })

  it('starts over from a reading a supervisor accepted below the last one', () => {
    const replaced = [point(200, 90_000), point(80, 1_000, true), point(0, 5_000)]
    expect(serviceForecast(replaced, [10_000], NOW)).toMatchObject({ kmPerMonth: 1500, dueKm: 10_000 })
    expect(serviceForecast([point(200, 90_000), point(20, 1_000, true), point(0, 5_000)], [10_000], NOW)).toBeNull()
  })
})
