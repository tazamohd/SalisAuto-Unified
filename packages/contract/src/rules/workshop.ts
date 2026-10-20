/** Workshop and appointment rules (`MASTER_BUSINESS_RULES.md` §Workshop). */
import type { JobAssignmentAction, JobAssignmentStatus, JobStage } from '../entities/jobCard'
import type { RuleFailure } from './money'
import { isTransitionAllowed } from './transitions'

/** A stage gate cannot be skipped. The table is consulted through the shared
 *  lifecycle framework (`rules/transitions.ts`), but the job keeps its own
 *  sentences and its `to` field: `POST /jobs/:id/transition` and the app's
 *  workshop screens pin these exact messages, and routing them through
 *  `checkTransition` would append " closed is final." to the closed case. */
export function checkStageTransition(from: JobStage, to: JobStage): RuleFailure | null {
  if (from === to) {
    return { code: 'rule_violated', message: `The job is already at ${to}.`, field: 'to' }
  }
  if (!isTransitionAllowed('jobStage', from, to)) {
    return {
      code: 'rule_violated',
      message: `A job at ${from} cannot move to ${to}.`,
      field: 'to',
    }
  }
  return null
}

/* ── CC-03: the technician answers an assignment (W9 · N20) ── */

/** The status one answer moves the offer to. Pure, and the only mapping: the
 *  route never names a status of its own, so the lifecycle table in
 *  `entities/jobCard.ts` is what decides whether the move is legal. */
export const JOB_ASSIGNMENT_STATUS_FOR_ACTION: Readonly<
  Record<JobAssignmentAction, JobAssignmentStatus>
> = {
  accept: 'accepted',
  reject: 'rejected',
  request_change: 'change_requested',
}

/** Rejecting an assignment, or asking for a change, needs a reason.
 *
 *  Accepting does not: the acceptance *is* the answer. For the other two the
 *  reason is the whole content of the response — the assigner's next move
 *  (reassign, or answer the question) is decided by it — so a blank or
 *  whitespace-only reason is refused here rather than stored as an empty
 *  string. The column carries the same rule as a CHECK, so a reason cannot be
 *  lost by a path that skips this function. */
export function checkAssignmentResponse(args: {
  action: JobAssignmentAction
  reason?: string | null
}): RuleFailure | null {
  if (args.action === 'accept') return null
  if ((args.reason ?? '').trim().length === 0) {
    return {
      code: 'rule_violated',
      message:
        args.action === 'reject'
          ? 'Say why you cannot take this job, so it can be assigned to someone who can.'
          : 'Say what needs to change, so the assigner can answer it.',
      field: 'reason',
    }
  }
  return null
}

/* ── end CC-03 ── */

/** A completed job card is required before invoicing. */
export function checkInvoiceable(args: { stage: JobStage; status: string }): RuleFailure | null {
  if (args.stage !== 'delivery' && args.stage !== 'invoiced' && args.stage !== 'closed') {
    return {
      code: 'rule_violated',
      message: 'A job must reach delivery before it can be invoiced.',
    }
  }
  return null
}

/** An expired estimate cannot be approved. */
export function checkEstimateFresh(args: {
  validUntil: string | null
  now?: Date
}): RuleFailure | null {
  if (!args.validUntil) return null
  const now = args.now ?? new Date()
  if (new Date(args.validUntil).getTime() < now.getTime()) {
    return { code: 'rule_violated', message: 'This estimate has expired and cannot be approved.' }
  }
  return null
}

export interface BaySlot {
  bay: string
  scheduledDate: string
  startMinute: number
  durationMins: number
}

/** An appointment cannot double-book a bay. Half-open intervals, so a job
 *  ending at 10:30 and one starting at 10:30 do not collide. */
export function overlaps(a: BaySlot, b: BaySlot): boolean {
  if (a.bay !== b.bay || a.scheduledDate !== b.scheduledDate) return false
  const aEnd = a.startMinute + a.durationMins
  const bEnd = b.startMinute + b.durationMins
  return a.startMinute < bEnd && b.startMinute < aEnd
}

export function checkBayFree(candidate: BaySlot, existing: readonly BaySlot[]): RuleFailure | null {
  if (existing.some((slot) => overlaps(candidate, slot))) {
    return {
      code: 'rule_violated',
      message: `${candidate.bay} is already booked for that time.`,
      field: 'bay',
    }
  }
  return null
}
