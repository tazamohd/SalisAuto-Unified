import { describe, expect, it } from 'vitest'
import {
  rules,
  JOB_PAUSE_REASON_DEFAULTS,
  JOB_TIMER_STATUS_TRANSITIONS,
  jobPauseReject,
  jobPauseStatus,
  jobTimerPause,
  jobTimerStart,
  jobTimerStatus,
  type JobTimerStatus,
} from '@contract'

/** Per-job timer arithmetic, lifecycle and reason catalog (CC-01, checklist W12).
 *
 *  These are the pure halves of `server/src/routes/job-timer.ts`: the same
 *  `jobNetMinutes` the route recomputes with, the same `checkTransition` its
 *  `assertTransition` calls, and the same default catalog `loadReasons` falls
 *  back to. `server/tests/job-timer.test.ts` drives the routes end to end
 *  against PostgreSQL; this file needs no database, so the maths and the state
 *  machine are checked on every run of the app suite rather than only where a
 *  database is reachable.
 *
 *  What is deliberately NOT here: "one live timer per technician". That rule is
 *  the partial unique index `job_time_entries_one_live_idx` in
 *  `server/drizzle/0094_job_timer.sql`, not a line of TypeScript — two
 *  simultaneous starts race, and only the index makes one of them lose. It can
 *  only be proved against a real database, and it is proved in the server
 *  suite. Asserting it here would test a restatement of the rule instead of the
 *  rule. */

describe('elapsedWholeMinutes', () => {
  const minute = 60_000

  it('counts whole minutes between two instants', () => {
    expect(rules.elapsedWholeMinutes(0, 90 * minute)).toBe(90)
  })

  it('floors a partial minute rather than rounding it up', () => {
    // 59.98 s of work is not a minute: rounding up invents time nobody worked.
    expect(rules.elapsedWholeMinutes(0, minute - 20)).toBe(0)
    expect(rules.elapsedWholeMinutes(0, 2 * minute - 1)).toBe(1)
  })

  it('is zero, never negative, when the end precedes the start', () => {
    expect(rules.elapsedWholeMinutes(10 * minute, 0)).toBe(0)
  })
})

describe('jobNetMinutes', () => {
  it.each([
    // 4 h on the job with a 25 min approved wait for parts.
    { clocked: 240, paused: 25, net: 215, case: 'one approved pause' },
    { clocked: 215, paused: 0, net: 215, case: 'nothing paused at all' },
    // Two automatic prayer pauses of 12 and 9 minutes inside a 3 h stint.
    { clocked: 180, paused: 21, net: 159, case: 'several pauses summed' },
  ])('is clocked time less the approved pause minutes: $case', ({ clocked, paused, net }) => {
    expect(rules.jobNetMinutes(clocked, paused)).toBe(net)
  })

  it('never goes negative when the pauses outrun the clock', () => {
    // Clock skew or a long pause straddling the stop must not read as debt.
    expect(rules.jobNetMinutes(10, 45)).toBe(0)
  })
})

describe('job timer state machine', () => {
  const move = (from: string, to: string) =>
    rules.checkTransition('jobTimer', from, to, { via: 'action', allowSame: false })

  it('runs, pauses, resumes and stops', () => {
    expect(move('running', 'paused')).toBeNull()
    expect(move('paused', 'running')).toBeNull()
    expect(move('running', 'stopped')).toBeNull()
    expect(move('paused', 'stopped')).toBeNull()
  })

  it('cannot pause a stopped job', () => {
    const failure = move('stopped', 'paused')
    expect(failure).not.toBeNull()
    expect(failure?.code).toBe('rule_violated')
    expect(failure?.message).toContain('final')
  })

  it('cannot resume or re-stop a stopped job either — stopped is terminal', () => {
    expect(move('stopped', 'running')).not.toBeNull()
    expect(move('stopped', 'stopped')).not.toBeNull()
    expect(JOB_TIMER_STATUS_TRANSITIONS.stopped).toEqual([])
  })

  it('refuses a repeat of the state the timer is already in', () => {
    // The route passes `allowSame: false`: pausing a paused timer is a mistake
    // to name, not a no-op to swallow.
    expect(move('running', 'running')).not.toBeNull()
    expect(move('paused', 'paused')).not.toBeNull()
  })

  it('refuses a status outside the lifecycle', () => {
    expect(move('running', 'cancelled')).not.toBeNull()
    expect(move('abandoned', 'stopped')).not.toBeNull()
  })

  it('names exactly the three statuses the contract enumerates', () => {
    const fromTable = Object.keys(JOB_TIMER_STATUS_TRANSITIONS).sort()
    expect(fromTable).toEqual([...jobTimerStatus.options].sort())
  })

  it('moves no timer by a generic edit — every move is an action', () => {
    for (const to of jobTimerStatus.options as readonly JobTimerStatus[]) {
      const failure = rules.checkTransition('jobTimer', 'running', to, { via: 'edit', allowSame: false })
      expect(failure, `edit should not reach ${to}`).not.toBeNull()
    }
  })
})

/** Which pause statuses reduce net time.
 *
 *  The route's recompute sums `status in ('auto','approved')` in SQL, inside
 *  the same transaction as the write, so the sum itself is not a TypeScript
 *  function and cannot be called from here — `server/tests/job-timer.test.ts`
 *  is what proves a rejected pause's minutes come back as working time, and it
 *  needs a database. What is checkable without one is that the four statuses
 *  the SQL partitions are exactly the four the contract defines: add a fifth to
 *  the enum and this fails, which is the moment to go and decide which side of
 *  that `in` list it belongs on. */
describe('job pause statuses', () => {
  const COUNTED_AGAINST_THE_TIMER = ['auto', 'approved']
  const COUNTED_AS_WORKING_TIME = ['pending', 'rejected']

  it('partitions every pause status into counted or working time', () => {
    expect([...COUNTED_AGAINST_THE_TIMER, ...COUNTED_AS_WORKING_TIME].sort()).toEqual(
      [...jobPauseStatus.options].sort(),
    )
  })
})

describe('JOB_PAUSE_REASON_DEFAULTS', () => {
  const byCode = new Map(JOB_PAUSE_REASON_DEFAULTS.map((r) => [r.code, r]))

  it('makes prayer and a short break automatic, with no note and no approval', () => {
    for (const code of ['prayer', 'short_break']) {
      const reason = byCode.get(code)
      expect(reason, code).toBeDefined()
      expect(reason?.needsApproval, code).toBe(false)
      expect(reason?.requiresNote, code).toBe(false)
    }
  })

  it('makes the waiting reasons and "other" need a note and an approval', () => {
    for (const code of ['waiting_parts', 'waiting_customer', 'waiting_approval', 'other']) {
      const reason = byCode.get(code)
      expect(reason, code).toBeDefined()
      expect(reason?.needsApproval, code).toBe(true)
      expect(reason?.requiresNote, code).toBe(true)
    }
  })

  it('carries both labels for every reason, so the picker reads in either language', () => {
    for (const reason of JOB_PAUSE_REASON_DEFAULTS) {
      expect(reason.labelEn.trim().length, reason.code).toBeGreaterThan(0)
      expect(reason.labelAr.trim().length, reason.code).toBeGreaterThan(0)
      // An "Arabic" label that is only Latin letters is an untranslated string.
      expect(reason.labelAr, reason.code).toMatch(/[؀-ۿ]/)
    }
  })

  it('has unique codes and a stable sort order', () => {
    const codes = JOB_PAUSE_REASON_DEFAULTS.map((r) => r.code)
    expect(new Set(codes).size).toBe(codes.length)
    const sorts = JOB_PAUSE_REASON_DEFAULTS.map((r) => r.sort)
    expect([...sorts].sort((a, b) => a - b)).toEqual(sorts)
  })
})

describe('job timer request bodies', () => {
  const id = '01J0000000000000000000000A'

  it('takes a job card and nothing else on start — the server owns the clock', () => {
    expect(jobTimerStart.safeParse({ jobCardId: id }).success).toBe(true)
    // A client-supplied start time would be a second clock; `.strict()` refuses it.
    expect(jobTimerStart.safeParse({ jobCardId: id, startedAt: '2026-01-01T00:00:00Z' }).success).toBe(false)
    expect(jobTimerStart.safeParse({}).success).toBe(false)
  })

  it('takes a reason code on pause, with an optional note', () => {
    expect(jobTimerPause.safeParse({ reasonCode: 'prayer' }).success).toBe(true)
    expect(jobTimerPause.safeParse({ reasonCode: 'other', note: 'Lift occupied' }).success).toBe(true)
    expect(jobTimerPause.safeParse({ reasonCode: '' }).success).toBe(false)
  })

  it('refuses a rejection with no note — a decision is never silent', () => {
    expect(jobPauseReject.safeParse({ note: 'Parts were on the shelf.' }).success).toBe(true)
    expect(jobPauseReject.safeParse({}).success).toBe(false)
    expect(jobPauseReject.safeParse({ note: '   ' }).success).toBe(false)
  })
})
