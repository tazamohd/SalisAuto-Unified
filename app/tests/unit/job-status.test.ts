import { describe, expect, it } from 'vitest'
import { jobStatus as contractJobStatus, jobStage as contractJobStage } from '@contract'
import {
  BOARD_STATUSES,
  STATUS_FOR_STAGE,
  STAGE_FOR_STATUS,
  isBoardStatus,
  jobStatusCounts,
  jobStatusFor,
} from '@/screens/workshop/stages'
import { JOBS } from '@/data/generated/tables'

/** One job card, one status (SAL-08).
 *
 *  A job card carries two facts: the *stage* it is at — the gate machine the
 *  work walks through — and the *status* the board shows, which the server
 *  projects from the stage. The dashboard, the job queue and the job card
 *  itself all read them, and they used to disagree: the dashboard and the
 *  queue read the status, the job card's rail read the stage, and the
 *  services panel on that same card derived a third status from the rail
 *  position, so one card read "In Progress" on its pill and "Pending" two
 *  centimetres below it.
 *
 *  These are the rules that stop that: one status function, one stage
 *  function, and the server's own projection between them. */

/** The projection the server applies when a card moves
 *  (`STATUS_FOR_STAGE` in `server/src/routes/workshop.ts`), transcribed. */
const SERVER_PROJECTION: Record<string, string> = {
  checkin: 'pending',
  inspection: 'in_progress',
  estimate: 'in_progress',
  repair: 'in_progress',
  qc: 'in_progress',
  delivery: 'completed',
  invoiced: 'completed',
  closed: 'delivered',
}

describe('the board status vocabulary', () => {
  it('carries the five statuses the contract declares', () => {
    expect(BOARD_STATUSES.map((entry) => entry.id)).toEqual([...contractJobStatus.options])
  })

  it('recognises only a status the contract declares', () => {
    expect(isBoardStatus('in_progress')).toBe(true)
    expect(isBoardStatus('cancelled')).toBe(true)
    expect(isBoardStatus('IN_PROGRESS')).toBe(false)
    expect(isBoardStatus(undefined)).toBe(false)
    expect(isBoardStatus(4)).toBe(false)
  })

  it('mirrors the server\'s projection of each stage', () => {
    expect(STATUS_FOR_STAGE).toEqual(SERVER_PROJECTION)
  })
})

describe('the status and the stage stay in step', () => {
  it('reads the board status the row carries', () => {
    expect(jobStatusFor({ st: 'completed' }).key).toBe('completed')
    expect(jobStatusFor({ st: 'delivered' }).key).toBe('delivered')
    expect(jobStatusFor({ st: 'cancelled' }).key).toBe('cancelled')
  })

  it('reads the status through the server\'s projection when the row carries only a stage', () => {
    for (const [stage, status] of Object.entries(SERVER_PROJECTION)) {
      expect(jobStatusFor({ stage }).key, stage).toBe(status)
    }
  })

  it('fails closed on a row that carries neither', () => {
    expect(jobStatusFor({}).key).toBe('pending')
    expect(jobStatusFor({ st: 'not-a-status', stage: 'not-a-stage' }).key).toBe('pending')
  })

  it('reads the stage its status implies, for the reading aid', () => {
    for (const status of ['pending', 'in_progress', 'completed', 'delivered'] as const) {
      expect(STAGE_FOR_STATUS[status], status).toBeDefined()
    }
  })

  it('round-trips: a status read from a stage projects back onto that stage', () => {
    for (const stage of contractJobStage.options) {
      const status = STATUS_FOR_STAGE[stage]
      const back = STAGE_FOR_STATUS[status]
      /* `in_progress` spans four stages, so it names the middle of the work
       * — every status that projects onto it agrees with that choice. */
      expect(STATUS_FOR_STAGE[back], stage).toBe(status)
    }
  })

  it('never reports two statuses for one card', () => {
    for (const job of JOBS) {
      const status = jobStatusFor(job)
      /* A card that records a stage reads the status that stage projects to;
       * a card that records only a status reads that status. Either way one
       * word, and the same word the dashboard counts and the queue prints. */
      const fromStage = job.stage
        ? STATUS_FOR_STAGE[job.stage as keyof typeof STATUS_FOR_STAGE]
        : undefined
      expect(status.key, job.id).toBe(fromStage ?? status.key)
    }
  })
})

describe('the aggregate counts the same cards the list shows', () => {
  it('counts every card into exactly one status', () => {
    const counts = jobStatusCounts(JOBS)
    const total = counts.reduce((sum, entry) => sum + entry.count, 0)
    expect(total).toBe(JOBS.length)
    expect(counts).toHaveLength(BOARD_STATUSES.length)
  })

  it('agrees with the status each card carries', () => {
    const counts = jobStatusCounts(JOBS)
    for (const job of JOBS) {
      const entry = counts.find((row) => row.id === jobStatusFor(job).key)
      expect(entry, job.id).toBeDefined()
    }
  })

  it('counts a card with no status under the status it starts in', () => {
    const counts = jobStatusCounts([{ id: 'A' }, { id: 'B', stage: 'qc' }])
    expect(counts.find((row) => row.id === 'pending')?.count).toBe(1)
    expect(counts.find((row) => row.id === 'in_progress')?.count).toBe(1)
  })

  it('reports zero for a status nothing is in', () => {
    const counts = jobStatusCounts([{ st: 'pending' }])
    expect(counts.find((row) => row.id === 'cancelled')?.count).toBe(0)
    expect(counts.find((row) => row.id === 'delivered')?.count).toBe(0)
  })
})
