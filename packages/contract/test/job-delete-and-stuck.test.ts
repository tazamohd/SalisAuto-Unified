import { describe, expect, it } from 'vitest'
import { ORG_DECISIONS } from '../src/entities/org-decisions'
import {
  STUCK_JOB_DECISIONS,
  STUCK_JOB_DEFAULT_MINUTES,
  STUCK_JOB_STAGES,
  judgeStuck,
  stuckThresholdMinutes,
} from '../src/entities/workshop-floor'
import { jobStage } from '../src/entities/jobCard'
import { JOB_DELETE_LOCKED_STAGES, checkJobDeletable } from '../src/rules/workshop'

/** MVP fix list item 8: a card past QC is not deletable. */
describe('checkJobDeletable', () => {
  it('allows a delete while the job is still in the workshop', () => {
    for (const stage of ['checkin', 'inspection', 'estimate', 'repair', 'qc']) {
      expect(checkJobDeletable({ stage, status: stage === 'checkin' ? 'pending' : 'in_progress' })).toBeNull()
    }
  })

  it('refuses from delivery onwards', () => {
    expect(JOB_DELETE_LOCKED_STAGES).toEqual(['delivery', 'invoiced', 'closed'])
    for (const stage of JOB_DELETE_LOCKED_STAGES) {
      expect(checkJobDeletable({ stage, status: 'completed' })?.message).toMatch(/cannot be deleted/)
    }
  })

  it('refuses a completed or delivered board status even if the stage disagrees', () => {
    expect(checkJobDeletable({ stage: 'repair', status: 'delivered' })).not.toBeNull()
    expect(checkJobDeletable({ stage: 'qc', status: 'completed' })).not.toBeNull()
  })
})

/** Stuck-job escalation thresholds (D-223..D-229). */
describe('stuck-job thresholds', () => {
  it('covers every stage but closed, each with a positive default and its own decision key', () => {
    expect([...STUCK_JOB_STAGES].sort()).toEqual(jobStage.options.filter((s) => s !== 'closed').sort())
    for (const stage of STUCK_JOB_STAGES) {
      expect(STUCK_JOB_DEFAULT_MINUTES[stage]).toBeGreaterThan(0)
      const key = STUCK_JOB_DECISIONS[stage]
      expect(ORG_DECISIONS[key]).toBeTruthy()
      expect(ORG_DECISIONS[key].schema.safeParse(0).success).toBe(true)
      expect(ORG_DECISIONS[key].schema.safeParse(-1).success).toBe(false)
      expect(ORG_DECISIONS[key].schema.safeParse(1.5).success).toBe(false)
    }
  })

  it('uses the default when unset, the garage figure when set, and switches off at 0', () => {
    expect(stuckThresholdMinutes('qc', null)).toBe(STUCK_JOB_DEFAULT_MINUTES.qc)
    expect(stuckThresholdMinutes('qc', 30)).toBe(30)
    expect(stuckThresholdMinutes('qc', 0)).toBeNull()
    expect(stuckThresholdMinutes('closed', null)).toBeNull()
  })

  it('judges a stay stuck at the threshold, not before', () => {
    const now = new Date('2026-12-13T12:00:00Z')
    const at = (minutesAgo: number) => new Date(now.getTime() - minutesAgo * 60_000)
    expect(judgeStuck({ stage: 'qc', enteredAt: at(239), now, thresholdMinutes: 240 }).stuck).toBe(false)
    expect(judgeStuck({ stage: 'qc', enteredAt: at(240), now, thresholdMinutes: 240 })).toEqual({
      ageMinutes: 240,
      overdueMinutes: 0,
      stuck: true,
    })
    expect(judgeStuck({ stage: 'qc', enteredAt: at(300), now, thresholdMinutes: 240 }).overdueMinutes).toBe(60)
    expect(judgeStuck({ stage: 'qc', enteredAt: at(10_000), now, thresholdMinutes: null }).stuck).toBe(false)
  })
})
