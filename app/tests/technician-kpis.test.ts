/** The technician KPI formulas, with fixed numbers (CC-02, checklist W3).
 *
 *  The module under test is `packages/contract/src/rules/technician-kpis.ts`,
 *  imported by path exactly as `finance-money.test.ts` imports the money rules:
 *  it is the authority both sides divide with, and it is pure, so it is tested
 *  here — in the suite that needs no PostgreSQL — rather than in the server
 *  suite, which refuses to start without a database.
 *
 *  Every expectation below is a number worked out by hand and written in the
 *  test. None of them is computed from the function being tested, which is the
 *  only way a formula test proves anything: a test that recomputes the formula
 *  passes for any formula.
 */
import { describe, expect, it } from 'vitest'
import {
  EXPECTED_MINUTES_MAX,
  EXPECTED_MINUTES_MIN,
  KPI_FORMULAS,
  SUGGESTION_MIN_SAMPLES,
  attendanceBps,
  avgRatingTenths,
  efficiencyBps,
  medianMinutes,
  productivityBps,
  qualityBps,
  reworkBps,
  suggestedExpectedMinutes,
  technicianKpis,
} from '../../packages/contract/src/rules/technician-kpis'
import { expectedMinutes } from '../../packages/contract/src/entities/jobCard'

describe('productivity', () => {
  it('is expected job time over attended time', () => {
    /* 300 expected minutes against a 480-minute day: 300/480 = 62.5%. */
    expect(productivityBps(300, 480)).toBe(6250)
  })

  it('is null when nothing was clocked, never 0%', () => {
    expect(productivityBps(300, 0)).toBeNull()
  })

  it('rounds half-up to the nearest basis point', () => {
    /* 1/3 = 3333.33… bps. */
    expect(productivityBps(100, 300)).toBe(3333)
    /* 2/3 = 6666.67… bps, which rounds up. */
    expect(productivityBps(200, 300)).toBe(6667)
  })
})

describe('efficiency', () => {
  it('is expected job time over net worked time', () => {
    /* Expected 120, took 150 net: 80%. */
    expect(efficiencyBps(120, 150)).toBe(8000)
  })

  it('exceeds 100% when the work beat its expectation, and is not capped', () => {
    /* Expected 180, took 90 net: 200%. A cap would hide the figure a reader
     * most wants, so there is none. */
    expect(efficiencyBps(180, 90)).toBe(20_000)
  })

  it('is null when no timer was ever stopped on the work', () => {
    expect(efficiencyBps(180, 0)).toBeNull()
  })
})

describe('rework', () => {
  it('is comebacks over completed jobs', () => {
    /* 2 comebacks against 40 completed jobs: 5%. */
    expect(reworkBps(2, 40)).toBe(500)
  })

  it('can exceed 100% when one job is redone more than once', () => {
    /* 3 comebacks against 2 completed jobs: 150%. Real, and not clamped. */
    expect(reworkBps(3, 2)).toBe(15_000)
  })

  it('is null for a technician with no completed job', () => {
    expect(reworkBps(0, 0)).toBeNull()
  })

  it('is 0% when nothing came back', () => {
    expect(reworkBps(0, 12)).toBe(0)
  })
})

describe('quality', () => {
  it('is the share of completed jobs no comeback was raised against', () => {
    /* 40 completed, 2 of them came back: 38/40 = 95%. */
    expect(qualityBps(40, 2)).toBe(9500)
  })

  it('is not the complement of rework when a job came back twice', () => {
    /* 2 completed jobs, 3 comebacks, but only 1 job came back. Quality is
     * 1/2 = 50%; rework is 3/2 = 150%. The two are different questions, and
     * 100% − 150% is not an answer to either. */
    expect(qualityBps(2, 1)).toBe(5000)
    expect(reworkBps(3, 2)).toBe(15_000)
  })

  it('is 0% when every completed job came back', () => {
    expect(qualityBps(5, 5)).toBe(0)
  })

  it('never goes below 0% even if more jobs are flagged than completed', () => {
    /* Cannot arise from the leaderboard's own queries, which count comebacks
     * only against completed originals — but a formula that returns a negative
     * share on bad input hides the bad input instead of absorbing it. */
    expect(qualityBps(3, 5)).toBe(0)
  })

  it('is null for a technician with no completed job', () => {
    expect(qualityBps(0, 0)).toBeNull()
  })
})

describe('attendance', () => {
  it('is clocked time over published rostered time', () => {
    /* Clocked 2340 of 2400 rostered minutes: 97.5%. */
    expect(attendanceBps(2340, 2400)).toBe(9750)
  })

  it('is null when nothing is rostered, never 0%', () => {
    expect(attendanceBps(2340, 0)).toBeNull()
  })

  it('exceeds 100% when more was clocked than rostered', () => {
    /* Overtime is a fact about the punch ledger; the ratio reports it. */
    expect(attendanceBps(2640, 2400)).toBe(11_000)
  })
})

describe('rating', () => {
  it('averages in tenths', () => {
    /* 23 stars over 5 rated jobs = 4.6 → 46. */
    expect(avgRatingTenths(23, 5)).toBe(46)
  })

  it('rounds half-up', () => {
    /* 10 over 3 = 3.333… → 33. */
    expect(avgRatingTenths(10, 3)).toBe(33)
    /* 11 over 3 = 3.666… → 37. */
    expect(avgRatingTenths(11, 3)).toBe(37)
  })

  it('is null when no job was rated', () => {
    expect(avgRatingTenths(0, 0)).toBeNull()
  })
})

describe('median net time', () => {
  it('takes the middle value of an odd count', () => {
    expect(medianMinutes([50, 90, 70])).toBe(70)
  })

  it('averages the two middle values of an even count, rounding half-up', () => {
    /* (70 + 75) / 2 = 72.5 → 73. */
    expect(medianMinutes([50, 70, 75, 200])).toBe(73)
  })

  it('ignores an outlier a mean would not', () => {
    /* A job that waited overnight for a part: the mean of these five is 262,
     * which is a duration nobody should be held to. The median is 70. */
    expect(medianMinutes([60, 65, 70, 75, 1040])).toBe(70)
  })

  it('is null for no history at all', () => {
    expect(medianMinutes([])).toBeNull()
  })
})

describe('suggested expected duration', () => {
  it('needs at least three completed jobs of the service', () => {
    expect(SUGGESTION_MIN_SAMPLES).toBe(3)
    expect(suggestedExpectedMinutes([60, 90])).toBeNull()
    expect(suggestedExpectedMinutes([60, 90, 120])).toBe(90)
  })

  it('offers nothing rather than a weaker number below the sample size', () => {
    /* One job is not history. The screen says how many more are needed. */
    expect(suggestedExpectedMinutes([90])).toBeNull()
  })
})

describe('technicianKpis', () => {
  /** One technician's month, worked out by hand:
   *
   *   completed jobs      40, of which 36 carry an expected duration
   *   expected minutes  4320  (36 jobs averaging 2 h)
   *   net minutes       4800
   *   attended         10_800 (a 180-hour month)
   *   rostered         11_520
   *   comebacks            3, over 2 distinct jobs
   *   ratings             23 stars over 5 rated jobs
   *
   *   productivity  4320 / 10_800 = 40.00%  → 4000
   *   efficiency    4320 /  4_800 = 90.00%  → 9000
   *   rework           3 /     40 =  7.50%  →  750
   *   quality    (40 − 2)/    40  = 95.00%  → 9500
   *   attendance 10_800 / 11_520 = 93.75%  → 9375
   *   rating          23 /      5 = 4.6     →   46
   */
  const month = {
    completedJobs: 40,
    expectedMinutes: 4320,
    jobsWithExpected: 36,
    netMinutes: 4800,
    attendedMinutes: 10_800,
    scheduledMinutes: 11_520,
    comebackJobs: 3,
    jobsWithComeback: 2,
    ratingSum: 23,
    ratedJobs: 5,
  }

  it('computes all six from one set of summed inputs', () => {
    expect(technicianKpis(month)).toEqual({
      productivityBps: 4000,
      efficiencyBps: 9000,
      reworkBps: 750,
      qualityBps: 9500,
      attendanceBps: 9375,
      avgRatingTenths: 46,
    })
  })

  it('withholds productivity and efficiency when no job carries an expected duration', () => {
    /* A garage that has not started setting durations. 0% productivity would
     * be a claim about the technician rather than about the missing
     * expectation, so both read as null — and the other four still compute. */
    const kpis = technicianKpis({ ...month, expectedMinutes: 0, jobsWithExpected: 0 })
    expect(kpis.productivityBps).toBeNull()
    expect(kpis.efficiencyBps).toBeNull()
    expect(kpis.reworkBps).toBe(750)
    expect(kpis.qualityBps).toBe(9500)
    expect(kpis.attendanceBps).toBe(9375)
    expect(kpis.avgRatingTenths).toBe(46)
  })

  it('withholds attendance for a technician nobody rostered', () => {
    expect(technicianKpis({ ...month, scheduledMinutes: 0 }).attendanceBps).toBeNull()
  })

  it('withholds every job-based ratio for a technician with no completed job', () => {
    const kpis = technicianKpis({
      ...month,
      completedJobs: 0,
      expectedMinutes: 0,
      jobsWithExpected: 0,
      netMinutes: 0,
      comebackJobs: 0,
      jobsWithComeback: 0,
    })
    expect(kpis.productivityBps).toBeNull()
    expect(kpis.efficiencyBps).toBeNull()
    expect(kpis.reworkBps).toBeNull()
    expect(kpis.qualityBps).toBeNull()
    /* Attendance and rating are not about jobs, so they survive: somebody can
     * clock a full month and be rated without finishing a job in it. */
    expect(kpis.attendanceBps).toBe(9375)
    expect(kpis.avgRatingTenths).toBe(46)
  })
})

describe('the published formula table', () => {
  it('names one formula per KPI the leaderboard shows', () => {
    expect(KPI_FORMULAS.map((f) => f.metric)).toEqual([
      'productivity',
      'efficiency',
      'rework',
      'quality',
      'attendance',
      'rating',
    ])
  })

  it('states the unit of every figure, so a percentage is never read as a count', () => {
    for (const formula of KPI_FORMULAS) {
      expect(['bps', 'tenths']).toContain(formula.unit)
      expect(formula.expression).toContain('/')
    }
  })
})

describe('the expected-duration bounds', () => {
  /* Asserted through the schema that enforces them rather than as two
   * literals: a test that only says `MIN === 1` passes for any pair of
   * constants nothing reads. These cases fail if the bound stops being
   * enforced, which is the bug worth catching. The same bounds are a CHECK in
   * the migration (`job_cards_expected_minutes_chk`), and the two constants
   * below are what keeps the three statements of the rule in step. */
  it('refuses zero minutes — "not stated" is the absence of a duration, not zero', () => {
    expect(expectedMinutes.safeParse(0).success).toBe(false)
  })

  it('accepts the whole range from one minute to a day of clock time', () => {
    expect(expectedMinutes.safeParse(EXPECTED_MINUTES_MIN).success).toBe(true)
    expect(expectedMinutes.safeParse(EXPECTED_MINUTES_MAX).success).toBe(true)
    expect(EXPECTED_MINUTES_MIN).toBe(1)
    expect(EXPECTED_MINUTES_MAX).toBe(1440)
  })

  it('refuses a duration longer than a day, and a fraction of a minute', () => {
    expect(expectedMinutes.safeParse(EXPECTED_MINUTES_MAX + 1).success).toBe(false)
    expect(expectedMinutes.safeParse(90.5).success).toBe(false)
  })
})
