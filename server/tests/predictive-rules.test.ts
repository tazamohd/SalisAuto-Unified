/** The pack AJ methods (`packages/contract/src/rules/predictive.ts`), as pure
 *  functions on constructed numbers. The contract package has no test runner
 *  of its own; its rules are tested here, beside `rules.test.ts`, like every
 *  other rule it exports. Each case is worked by hand in the comment so the
 *  expected value is not just the function's own output copied back. */
import { describe, expect, it } from 'vitest'
import {
  associationRules,
  bookedMinutesWithin,
  checkBayFree,
  daysOfCover,
  daysUntil,
  exponentialSmoothing,
  forecastWeeklyDemand,
  freeBaySlots,
  marginBps,
  marginSuggestion,
  movingAverage,
  priceForMarginBps,
  projectNextService,
  projectedNeed,
  rankTechnicians,
  segmentItemFrequency,
  serviceIntervals,
  shareBps,
  suggestedReorderPoint,
  weeklySeries,
} from '@salis/contract/rules'

describe('demand forecast', () => {
  it('moving average counts a week with no issues as a zero', () => {
    expect(movingAverage([2, 0, 4])).toBe(2)
    expect(movingAverage([])).toBeNull()
  })

  it('simple exponential smoothing starts at the first value and moves by alpha of each error', () => {
    // level 2 → 0.5·4 + 0.5·2 = 3 → 0.5·6 + 0.5·3 = 4.5
    expect(exponentialSmoothing([2, 4, 6], 0.5)).toBeCloseTo(4.5)
    // alpha 0.2: 10 → 0.2·0 + 0.8·10 = 8
    expect(exponentialSmoothing([10, 0], 0.2)).toBeCloseTo(8)
    expect(exponentialSmoothing([], 0.5)).toBeNull()
    expect(() => exponentialSmoothing([1], 1)).toThrow(RangeError)
    expect(() => exponentialSmoothing([1], 0)).toThrow(RangeError)
  })

  it('dispatches on the configured method and refuses smoothing with no alpha', () => {
    expect(forecastWeeklyDemand([2, 4, 6], { method: 'moving_average' })).toBe(4)
    expect(forecastWeeklyDemand([2, 4, 6], { method: 'exponential_smoothing', alphaPct: 50 })).toBeCloseTo(4.5)
    expect(forecastWeeklyDemand([2, 4, 6], { method: 'exponential_smoothing', alphaPct: null })).toBeNull()
  })

  it('builds the weekly series oldest first, zero-filled, ignoring buckets outside the window', () => {
    // bucket 0 = most recent week → last position
    expect(weeklySeries([{ bucket: 0, qty: 6 }, { bucket: 2, qty: 2 }, { bucket: 0, qty: 1 }, { bucket: 3, qty: 99 }], 3)).toEqual([2, 0, 7])
  })

  it('days of cover rounds down, is zero with nothing available and null with no demand', () => {
    expect(daysOfCover(100, 4 / 7)).toBe(175)
    expect(daysOfCover(10, 3)).toBe(3)
    expect(daysOfCover(0, 3)).toBe(0)
    expect(daysOfCover(-2, 3)).toBe(0)
    expect(daysOfCover(10, 0)).toBeNull()
  })

  it('projected need and reorder point round up, without a float overshoot on exact products', () => {
    expect(projectedNeed(4 / 7, 30)).toBe(18) // 17.14…
    expect(projectedNeed(4 / 7, 14)).toBe(8) // exactly 8
    expect(suggestedReorderPoint(0.1, 30)).toBe(3) // 0.1·30 is 3.0000000000000004 in floating point
    expect(projectedNeed(0, 30)).toBe(0)
  })
})

describe('association rules', () => {
  const baskets = [['A', 'B'], ['A', 'B'], ['A', 'C'], ['B'], ['A', 'A', 'B']]
  // counts: A 4, B 4, C 1; AB 3, AC 1

  it('keeps a rule only at or above both thresholds, confidence in basis points rounded down', () => {
    const rules = associationRules(baskets, { minSupport: 2, minConfidenceBps: 5000 })
    expect(rules).toEqual([
      { antecedent: 'A', consequent: 'B', support: 3, antecedentCount: 4, confidenceBps: 7500 },
      { antecedent: 'B', consequent: 'A', support: 3, antecedentCount: 4, confidenceBps: 7500 },
    ])
  })

  it('a rare pair can still be a confident one-way rule', () => {
    const rules = associationRules(baskets, { minSupport: 1, minConfidenceBps: 9000 })
    expect(rules).toEqual([{ antecedent: 'C', consequent: 'A', support: 1, antecedentCount: 1, confidenceBps: 10000 }])
  })

  it('counts a part twice on one document once', () => {
    const rules = associationRules([['A', 'A', 'B']], { minSupport: 1, minConfidenceBps: 0 })
    expect(rules.map((r) => r.support)).toEqual([1, 1])
  })

  it('segment frequency is the share of the segment’s documents carrying the part', () => {
    const out = segmentItemFrequency(
      [
        { segment: 'Camry', items: ['A', 'B'] },
        { segment: 'Camry', items: ['A'] },
        { segment: 'Camry', items: ['C'] },
        { segment: 'Patrol', items: ['A'] },
      ],
      { minSupport: 2, minConfidenceBps: 0 },
    )
    expect(out).toEqual([{ segment: 'Camry', item: 'A', support: 2, segmentBaskets: 3, confidenceBps: 6666 }])
  })

  it('share of an empty whole is zero, not a division by zero', () => {
    expect(shareBps(1, 0)).toBe(0)
    expect(shareBps(1, 3)).toBe(3333)
  })
})

describe('next service due', () => {
  it('sorts and de-duplicates dates and averages the intervals to whole days', () => {
    expect(serviceIntervals(['2026-03-02', '2026-01-01', '2026-03-02', '2026-05-01'])).toEqual({
      dates: ['2026-01-01', '2026-03-02', '2026-05-01'],
      intervals: [60, 60],
      averageDays: 60,
    })
  })

  it('uses the vehicle’s own average once it has enough recorded intervals', () => {
    const p = projectNextService({
      serviceDates: ['2026-01-01', '2026-03-02', '2026-05-01'],
      minIntervals: 2,
      configuredIntervalDays: 180,
    })
    expect(p).toMatchObject({ method: 'own_average', intervalDays: 60, lastServiceOn: '2026-05-01', dueOn: '2026-06-30' })
  })

  it('falls back to the configured interval below the minimum, and to nothing when neither is set', () => {
    const fewer = projectNextService({ serviceDates: ['2026-01-01', '2026-03-02'], minIntervals: 2, configuredIntervalDays: 90 })
    expect(fewer).toMatchObject({ method: 'configured_interval', intervalDays: 90, dueOn: '2026-05-31' })
    const noMinimum = projectNextService({ serviceDates: ['2026-01-01', '2026-03-02', '2026-05-01'], minIntervals: null, configuredIntervalDays: 90 })
    expect(noMinimum.method).toBe('configured_interval')
    expect(projectNextService({ serviceDates: ['2026-01-01'], minIntervals: null, configuredIntervalDays: null })).toMatchObject({
      method: null,
      reason: 'not_configured',
      lastServiceOn: '2026-01-01',
    })
    expect(projectNextService({ serviceDates: [], minIntervals: 1, configuredIntervalDays: 90 })).toMatchObject({
      method: null,
      reason: 'no_service_recorded',
    })
  })

  it('counts days to a due date across a month boundary', () => {
    expect(daysUntil('2026-10-01', '2026-09-26')).toBe(5)
    expect(daysUntil('2026-09-20', '2026-09-26')).toBe(-6)
  })
})

describe('technician ranking', () => {
  const people = [
    { id: '1', name: 'Yousef', specialty: 'Engine', openJobs: 0, sameServiceCompleted: 0 },
    { id: '2', name: 'Faisal', specialty: 'Brakes', openJobs: 2, sameServiceCompleted: 5 },
    { id: '3', name: 'Bandar', specialty: 'brakes ', openJobs: 1, sameServiceCompleted: 0 },
    { id: '4', name: 'Nasser', specialty: null, openJobs: 1, sameServiceCompleted: 3 },
  ]

  it('puts qualifying specialties first, then fewest open jobs, then experience, then name', () => {
    const ranked = rankTechnicians(people, { qualifyingSpecialties: ['Brakes'] })
    expect(ranked.map((r) => [r.id, r.rank, r.skillMatch])).toEqual([
      ['3', 1, true],
      ['2', 2, true],
      ['1', 3, false],
      ['4', 4, false],
    ])
  })

  it('without a configured mapping, ranks on workload and experience and says skill was not used', () => {
    const ranked = rankTechnicians(people, { qualifyingSpecialties: null })
    expect(ranked.map((r) => r.id)).toEqual(['1', '4', '3', '2'])
    expect(ranked.every((r) => r.skillMatch === null)).toBe(true)
  })
})

describe('bay slots', () => {
  const booked = [
    { bay: 'B1', scheduledDate: '2031-01-15', startMinute: 480, durationMins: 60 },
    { bay: 'B1', scheduledDate: '2031-01-15', startMinute: 600, durationMins: 60 },
    { bay: 'B2', scheduledDate: '2031-01-16', startMinute: 480, durationMins: 240 },
  ]

  it('lists earliest-fit gaps long enough for the job, in start order, never one the booking route refuses', () => {
    const free = freeBaySlots({ bays: ['B1', 'B2'], scheduledDate: '2031-01-15', startMinute: 480, endMinute: 720, durationMins: 60, booked })
    expect(free).toEqual([
      { bay: 'B2', startMinute: 480, gapEndMinute: 720 },
      { bay: 'B1', startMinute: 540, gapEndMinute: 600 },
      { bay: 'B1', startMinute: 660, gapEndMinute: 720 },
    ])
    for (const slot of free) {
      expect(checkBayFree({ bay: slot.bay, scheduledDate: '2031-01-15', startMinute: slot.startMinute, durationMins: 60 }, booked)).toBeNull()
    }
    expect(freeBaySlots({ bays: ['B1'], scheduledDate: '2031-01-15', startMinute: 480, endMinute: 720, durationMins: 61, booked })).toEqual([])
  })

  it('clips booked minutes to working hours for utilisation', () => {
    expect(bookedMinutesWithin({ bays: ['B1', 'B2'], scheduledDate: '2031-01-15', startMinute: 480, endMinute: 630, booked })).toBe(90)
  })
})

describe('margins', () => {
  it('gross margin on the sell price, in basis points', () => {
    expect(marginBps(10_000, 6_000)).toBe(4000)
    expect(marginBps(7_000, 6_000)).toBe(1428)
    expect(marginBps(5_000, 6_000)).toBe(-2000)
    expect(marginBps(0, 6_000)).toBeNull()
    expect(marginBps(10_000, null)).toBeNull()
  })

  it('finds the lowest whole-halala price that reaches a target margin', () => {
    expect(priceForMarginBps(6_000, 2500)).toBe(8000)
    expect(priceForMarginBps(6_000, 3500)).toBe(9231) // 9230.77 up
    expect(priceForMarginBps(6_000, 10_000)).toBeNull()
  })

  it('suggests the nearest band edge and nothing inside the band', () => {
    expect(marginSuggestion({ priceHalalas: 7_000, costHalalas: 6_000, minBps: 2500, maxBps: 3500 })).toEqual({
      position: 'below',
      marginBps: 1428,
      suggestedPriceHalalas: 8000,
    })
    const above = marginSuggestion({ priceHalalas: 10_000, costHalalas: 6_000, minBps: 2500, maxBps: 3500 })
    expect(above).toEqual({ position: 'above', marginBps: 4000, suggestedPriceHalalas: 9231 })
    expect(marginBps(9231, 6000)).toBeLessThanOrEqual(3500)
    expect(marginSuggestion({ priceHalalas: 8_500, costHalalas: 6_000, minBps: 2500, maxBps: 3500 })).toEqual({
      position: 'within',
      marginBps: 2941,
      suggestedPriceHalalas: null,
    })
    expect(marginSuggestion({ priceHalalas: 8_500, costHalalas: null, minBps: 2500, maxBps: 3500 })).toBeNull()
    expect(marginSuggestion({ priceHalalas: 8_500, costHalalas: 6_000, minBps: 4000, maxBps: 3000 })).toBeNull()
  })
})
