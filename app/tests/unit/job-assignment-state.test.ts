import { describe, expect, it } from 'vitest'
import { JOB_ASSIGNMENT_STATUS_TRANSITIONS, jobAssignmentStatus, rules, type JobAssignmentStatus } from '@contract'

/** CC-03 — the assignment state machine, as pure functions (checklist W9 · N20).
 *
 *  These run without a database on purpose: the machine is a table and three
 *  pure functions in `packages/contract`, and the route is a thin shell over
 *  them (`server/src/routes/job-assignment.ts`). The route's own behaviour —
 *  that a rejection clears `job_cards.assigned_tech_id`, that only the
 *  technician the job was offered to may answer, that the assigner is notified
 *  — needs PostgreSQL and is covered by the server suite.
 *
 *  What is pinned here:
 *
 *   1. the table's shape: every state a key, no self-loop, no unknown target;
 *   2. both answers are final, so an offer is answered once;
 *   3. `change_requested` goes back to `offered` when the assigner answers;
 *   4. a rejection and a change request need a reason, and an acceptance does
 *      not;
 *   5. an unknown stored status fails closed.
 */

const STATES = jobAssignmentStatus.options

describe('the assignment lifecycle table', () => {
  it('has every declared status as a key and nothing else', () => {
    expect(Object.keys(JOB_ASSIGNMENT_STATUS_TRANSITIONS).sort()).toEqual([...STATES].sort())
  })

  it('targets only declared states, and never itself', () => {
    for (const [from, targets] of Object.entries(JOB_ASSIGNMENT_STATUS_TRANSITIONS)) {
      for (const to of targets) {
        expect(STATES, `${from} -> ${to}`).toContain(to)
        expect(to, `${from} lists itself`).not.toBe(from)
      }
    }
  })

  it('is final at accepted and rejected — an offer is answered once', () => {
    const terminal = STATES.filter((state) => rules.isTerminalStatus('jobAssignment', state))
    expect([...terminal].sort()).toEqual(['accepted', 'rejected'])
  })
})

describe('the answers the technician can give', () => {
  it('lets an unanswered offer be accepted, rejected or questioned', () => {
    expect(rules.isTransitionAllowed('jobAssignment', 'offered', 'accepted')).toBe(true)
    expect(rules.isTransitionAllowed('jobAssignment', 'offered', 'rejected')).toBe(true)
    expect(rules.isTransitionAllowed('jobAssignment', 'offered', 'change_requested')).toBe(true)
  })

  it('refuses a second answer to an answered offer, and says it is final', () => {
    for (const final of ['accepted', 'rejected'] as const) {
      for (const to of STATES) {
        if (to === final) continue
        const failure = rules.checkTransition('jobAssignment', final, to, { allowSame: false })
        expect(failure, `${final} -> ${to}`).not.toBeNull()
        expect(failure!.message).toContain(`${final} is final`)
        expect(failure!.field).toBe('status')
      }
    }
  })

  it('maps each action to exactly one status', () => {
    expect(rules.JOB_ASSIGNMENT_STATUS_FOR_ACTION).toEqual({
      accept: 'accepted',
      reject: 'rejected',
      request_change: 'change_requested',
    })
  })
})

describe('answering a change request', () => {
  it('re-offers the job to the same technician', () => {
    expect(rules.checkTransition('jobAssignment', 'change_requested', 'offered')).toBeNull()
  })

  it('still lets the technician settle it themselves', () => {
    expect(rules.checkTransition('jobAssignment', 'change_requested', 'accepted')).toBeNull()
    expect(rules.checkTransition('jobAssignment', 'change_requested', 'rejected')).toBeNull()
  })
})

describe('checkAssignmentResponse', () => {
  it('asks for nothing when the technician accepts', () => {
    expect(rules.checkAssignmentResponse({ action: 'accept' })).toBeNull()
    expect(rules.checkAssignmentResponse({ action: 'accept', reason: 'glad to' })).toBeNull()
  })

  it('requires a reason to reject, and names the field', () => {
    const failure = rules.checkAssignmentResponse({ action: 'reject' })
    expect(failure).toMatchObject({ code: 'rule_violated', field: 'reason' })
    expect(failure!.message).toContain('Say why')
  })

  it('requires a reason to ask for a change', () => {
    expect(rules.checkAssignmentResponse({ action: 'request_change' })).toMatchObject({
      code: 'rule_violated',
      field: 'reason',
    })
  })

  it('treats whitespace and null as no reason at all', () => {
    expect(rules.checkAssignmentResponse({ action: 'reject', reason: '   ' })).not.toBeNull()
    expect(rules.checkAssignmentResponse({ action: 'reject', reason: null })).not.toBeNull()
    expect(rules.checkAssignmentResponse({ action: 'reject', reason: 'the lift is down' })).toBeNull()
  })
})

describe('an unknown stored status', () => {
  it('fails closed rather than allowing a move', () => {
    const unknown = 'withdrawn' as JobAssignmentStatus
    expect(rules.isTransitionAllowed('jobAssignment', unknown, 'accepted')).toBe(false)
    expect(rules.checkTransition('jobAssignment', unknown, 'accepted')).not.toBeNull()
  })
})
