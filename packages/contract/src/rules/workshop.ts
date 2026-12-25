/** Workshop and appointment rules (`MASTER_BUSINESS_RULES.md` §Workshop). */
import type { JobAssignmentAction, JobAssignmentStatus, JobStage } from '../entities/jobCard'
import type { RoleId } from '../rbac'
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

/** Stages from which a job card can no longer be deleted. QC has passed by
 *  `delivery`, so the card is the record of work that was done, and from
 *  there it can carry an invoice, a payment, a gate pass and the vehicle's
 *  service history. Deleting it would take those links with it. */
export const JOB_DELETE_LOCKED_STAGES: readonly JobStage[] = ['delivery', 'invoiced', 'closed']

/** Whether a job card can still be deleted. One rule for the screen, which
 *  hides the Delete action, and for the server, which refuses the delete
 *  itself, so neither can let through what the other blocks. Board statuses
 *  `completed` and `delivered` are checked as well as the stage, so a row
 *  whose two columns disagree is still protected. */
export function checkJobDeletable(args: { stage: string; status: string }): RuleFailure | null {
  if (
    (JOB_DELETE_LOCKED_STAGES as readonly string[]).includes(args.stage) ||
    args.status === 'completed' ||
    args.status === 'delivered'
  ) {
    return {
      code: 'rule_violated',
      message: 'A job card that has passed quality check cannot be deleted.',
      field: 'stage',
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

/* ── CC-09 (N24): the per-garage check-in policy ─────────────────────────── */

/** How late an arrival may be before `workshop.checkInLateArrivalApproval`
 *  bites, in minutes past the booked start. A garage that turns the flag on is
 *  asking for a manager's eye on a car that missed its slot, not on one that
 *  pulled in four minutes after the hour.
 *
 *  Stated here rather than configured: the four flags are the four questions
 *  the owner was asked (D-090 to D-093) and a grace length is not one of them,
 *  so inventing a fifth decision key would be inventing a question. The one
 *  grace the system does configure — `time_clock_policies.late_grace_minutes`,
 *  default 0 — is deliberately not reused: it is about an employee clocking in
 *  against their own shift, not a customer arriving for a booking, and binding
 *  the two would mean a garage tightening its payroll rule silently tightened
 *  what it does to its customers' cars. If a garage asks for its own number,
 *  this is the constant that becomes a decision key. */
export const LATE_ARRIVAL_GRACE_MINUTES = 15

/** What the garage switched on, as `GET /workshop/check-in-policy` serves it. */
export interface CheckInPolicyFlags {
  requirePhoto: boolean
  conditionLog: boolean
  addOnSuggestions: boolean
  lateArrivalApproval: boolean
}

/** What is true of this check-in at the moment it is being completed.
 *
 *  Gathered by the caller — the route reads it from the database, the screen
 *  from what it already loaded — so the decision itself stays pure and is
 *  tested without a database. */
export interface CheckInFacts {
  /** The exterior-condition walkaround has been recorded for this job. */
  conditionLogged: boolean
  /** How many photos hang off that walkaround record. */
  walkaroundPhotos: number
  /** Minutes past the booked arrival time, negative when early, and null when
   *  the job has no booking behind it — a walk-in cannot be late. */
  minutesLate: number | null
  /** Whether the person completing the check-in holds job-card approve
   *  authority. That is what "approved" means for a late arrival: a principal
   *  who may approve job cards completed the check-in, and the transition's
   *  audit row names them and carries their reason. No separate queue row is
   *  created — see `routes/workshop.ts`. */
  actorMayApprove: boolean
}

/** Whether `checkin → inspection` may proceed under this garage's policy.
 *
 *  Three of the four flags gate the move:
 *
 *  - `conditionLog` — the walkaround must have been recorded at all. A
 *    condition log with no photo yet still counts as logged; that is what
 *    makes it a different switch from the next one.
 *  - `requirePhoto` — that walkaround must carry at least one photo. The
 *    stricter of the two, and a garage may run either alone.
 *  - `lateArrivalApproval` — a car more than `LATE_ARRIVAL_GRACE_MINUTES` past
 *    its booked start may only be checked in by someone with approve
 *    authority.
 *
 *  `addOnSuggestions` is deliberately not a gate: the decision it records
 *  ("whether the check-in offers add-on suggestions") is an offer the receiver
 *  may decline on the customer's behalf, so blocking a vehicle on it would
 *  invent a rule the owner was never asked for. It drives what the check-in
 *  screen shows, and is listed here so the shape stays the policy's shape. */
export function checkCheckInPolicy(
  policy: CheckInPolicyFlags,
  facts: CheckInFacts,
): RuleFailure | null {
  if (policy.conditionLog && !facts.conditionLogged) {
    return {
      code: 'rule_violated',
      message:
        'This workshop requires the exterior-condition walkaround to be recorded before the vehicle can move to inspection.',
      field: 'conditionLog',
    }
  }
  if (policy.requirePhoto && facts.walkaroundPhotos < 1) {
    return {
      code: 'rule_violated',
      message:
        'This workshop requires the check-in walkaround photo before the vehicle can move to inspection.',
      field: 'photo',
    }
  }
  if (
    policy.lateArrivalApproval &&
    facts.minutesLate !== null &&
    facts.minutesLate > LATE_ARRIVAL_GRACE_MINUTES &&
    !facts.actorMayApprove
  ) {
    return {
      code: 'rule_violated',
      message: `This vehicle arrived ${Math.round(facts.minutesLate)} minutes after its booked time, and this workshop requires a manager to approve a late arrival before check-in completes.`,
      field: 'lateArrivalApproval',
    }
  }
  return null
}

/* ── Workshop flow, phase 2: the stage gates ── */

/** Which gates a garage holds. Each is a `workshop.gate*` org decision that
 *  reads as **on** when unset (D-214..D-218). */
export interface StageGatePolicy {
  findingsReviewed: boolean
  customerApproval: boolean
  workDone: boolean
  invoiceIssued: boolean
  paidAndSignedOff: boolean
  qcRecorded: boolean
}

/** The org-decision key behind each gate, for the server's one reader. */
export const STAGE_GATE_DECISIONS = {
  findingsReviewed: 'workshop.gateFindingsReviewed',
  customerApproval: 'workshop.gateCustomerApproval',
  workDone: 'workshop.gateWorkDone',
  invoiceIssued: 'workshop.gateInvoiceIssued',
  paidAndSignedOff: 'workshop.gatePaidAndSignedOff',
  qcRecorded: 'workshop.gateQcRecorded',
} as const satisfies Record<keyof StageGatePolicy, string>

/** What the gates judge, counted by the server from the job card's own records.
 *  Only the facts the edge needs are read; the rest stay at their neutral value. */
export interface StageGateFacts {
  /** Findings sent for a supervisor check and not yet decided. */
  findingsAwaitingCheck: number
  /** An estimate on this card that the shop approved and the customer signed. */
  approvedAndSigned: boolean
  /** Estimates on this card still open (draft or sent) — a supplementary
   *  estimate for work found mid-repair holds repair until it is decided. */
  openEstimates: number
  /** Live lines of the card's approved estimates not yet marked done. */
  linesNotDone: number
  /** Job timers on this card still running or paused. */
  liveTimers: number
  /** Holds on this card not yet released. */
  openHolds: number
  /** Invoices for this card that were issued and not cancelled, rejected or credited. */
  issuedInvoices: number
  /** Of those, how many are not paid in full. */
  unpaidInvoices: number
  /** The delivery sign-off exists. */
  signedOff: boolean
  /** The latest QC attempt recorded for the card, or null when none is. */
  latestQc: 'pass' | 'return' | null
}

/** The business gate on one stage edge, after `checkStageTransition` has said
 *  the edge exists. Pure, so the route and the automatic moves share it and it
 *  is tested without a database. A gate the garage switched off never fails.
 *  The `field` names the gate, so a screen can say which step is missing. */
export function checkStageGates(
  from: JobStage,
  to: JobStage,
  policy: StageGatePolicy,
  facts: StageGateFacts,
): RuleFailure | null {
  const fail = (field: keyof StageGatePolicy, message: string): RuleFailure => ({
    code: 'rule_violated',
    message,
    field,
  })
  if (from === 'inspection' && to === 'estimate' && policy.findingsReviewed && facts.findingsAwaitingCheck > 0) {
    return fail(
      'findingsReviewed',
      `${facts.findingsAwaitingCheck} finding(s) are still waiting on a supervisor check. Decide them before the estimate.`,
    )
  }
  if (from === 'estimate' && to === 'repair' && policy.customerApproval) {
    if (!facts.approvedAndSigned) {
      return fail(
        'customerApproval',
        'Repair starts once the shop has approved the estimate and the customer has signed it.',
      )
    }
    if (facts.openEstimates > 0) {
      return fail(
        'customerApproval',
        'An estimate on this job card is still open. Repair resumes once it is approved and signed, or rejected.',
      )
    }
  }
  if (from === 'repair' && to === 'qc' && policy.workDone) {
    if (facts.liveTimers > 0) {
      return fail('workDone', 'A job timer is still running or paused on this job card. Stop it before quality check.')
    }
    if (facts.openHolds > 0) {
      return fail('workDone', 'This job card has an open hold. Release it before quality check.')
    }
    if (facts.linesNotDone > 0) {
      return fail('workDone', `${facts.linesNotDone} approved line(s) are not marked done yet.`)
    }
  }
  if (from === 'qc' && policy.qcRecorded) {
    if (to === 'delivery' && facts.latestQc !== 'pass') {
      return fail('qcRecorded', 'Record the quality check as passed, every item on the checklist, before delivery.')
    }
    if (to === 'repair' && facts.latestQc !== 'return') {
      return fail('qcRecorded', 'Record why the car goes back to repair before sending it.')
    }
  }
  if (from === 'delivery' && to === 'invoiced' && policy.invoiceIssued && facts.issuedInvoices === 0) {
    return fail('invoiceIssued', 'Issue the invoice for this job card before marking it invoiced.')
  }
  if (from === 'invoiced' && to === 'closed' && policy.paidAndSignedOff) {
    if (facts.issuedInvoices === 0 || facts.unpaidInvoices > 0) {
      return fail('paidAndSignedOff', 'The job card closes once its invoice is paid in full.')
    }
    if (!facts.signedOff) {
      return fail('paidAndSignedOff', 'The job card closes once the delivery is signed off.')
    }
  }
  return null
}

/* ── Workshop flow, phase 6: the gate pass waits for the money ── */

/** The org-decision key behind the gate-pass rule (D-221). Unset reads as on. */
export const GATE_PASS_PAYMENT_DECISION = 'workshop.gatePassRequiresPayment' as const

/** A refusal the customer-facing desk shows as it stands, so it carries both
 *  languages rather than leaving the Arabic to a client dictionary. */
export interface BilingualRuleFailure extends RuleFailure {
  messages: { en: string; ar: string }
}

/** How far ahead a promise may be. Not a policy: a promise further out than
 *  this is a mistyped year. */
export const PROMISED_TIME_MAX_DAYS = 365

/** Whether a time may be promised to a customer now. Judged only when the
 *  promise is made or changed: one that has since passed is a late job, and
 *  stays on the card as it was given. */
export function checkPromisedTime(promisedAt: Date, now: Date): RuleFailure | null {
  if (promisedAt.getTime() <= now.getTime()) {
    return { code: 'rule_violated', message: 'The promised time must be later than now.', field: 'promisedAt' }
  }
  if (promisedAt.getTime() - now.getTime() > PROMISED_TIME_MAX_DAYS * 86_400_000) {
    return {
      code: 'rule_violated',
      message: 'The promised time is more than a year away. Check the date.',
      field: 'promisedAt',
    }
  }
  return null
}

/** Whether a gate pass may be issued for a card, given its invoices.
 *
 *  `requiresPayment` is the garage's D-221 answer. On, the car leaves only
 *  once the card has an issued invoice and none of its issued invoices is
 *  still unpaid — the same counting the invoiced → closed gate uses. Off, the
 *  pass is released on account (a fleet or an insurer settles later), and
 *  this rule never refuses. The stage rule (`delivery` or later) is the
 *  route's own and runs before this one. */
export function checkGatePassRelease(args: {
  requiresPayment: boolean
  issuedInvoices: number
  unpaidInvoices: number
  /** Finance F1-07 (decision D7): the customer's partner is a corporate,
   *  insurer or fleet account, so its issued invoices may stay open on its
   *  receivable and the car may leave on account. */
  onAccountEligible?: boolean
  /** The partner's open receivable is above its credit limit. */
  creditLimitExceeded?: boolean
  /** For the credit-limit message: the limit and what is open, in halalas. */
  creditLimitHalalas?: number | null
  openReceivableHalalas?: number
}): BilingualRuleFailure | null {
  if (!args.requiresPayment) return null
  const fail = (en: string, ar: string): BilingualRuleFailure => ({
    code: 'rule_violated',
    message: en,
    field: 'gatePassRequiresPayment',
    messages: { en, ar },
  })
  if (args.issuedInvoices === 0) {
    return fail(
      'Issue the invoice for this job card and record its payment before the gate pass.',
      'أصدر فاتورة بطاقة العمل هذه وسجّل سدادها قبل إصدار تصريح الخروج.',
    )
  }
  if (args.unpaidInvoices > 0) {
    if (args.onAccountEligible && args.creditLimitExceeded) {
      const sar = (h: number | null | undefined) => (Math.max(0, h ?? 0) / 100).toFixed(2)
      return fail(
        `This account's open balance of SAR ${sar(args.openReceivableHalalas)} is above its credit limit of SAR ${sar(args.creditLimitHalalas)}. Record a payment before the vehicle is released on account.`,
        `الرصيد المفتوح لهذا الحساب ${sar(args.openReceivableHalalas)} ريال يتجاوز حده الائتماني ${sar(args.creditLimitHalalas)} ريال. سجّل دفعة قبل تسليم المركبة على الحساب.`,
      )
    }
    if (args.onAccountEligible) return null
    return fail(
      `${args.unpaidInvoices} invoice(s) on this job card are not paid in full. The gate pass is issued once they are.`,
      `${args.unpaidInvoices} فاتورة على بطاقة العمل هذه لم تُسدَّد بالكامل. يصدر تصريح الخروج بعد سدادها.`,
    )
  }
  return null
}

/** Neutral facts: every count zero, nothing approved or signed. */
export const NO_STAGE_GATE_FACTS: StageGateFacts = {
  findingsAwaitingCheck: 0,
  approvedAndSigned: false,
  openEstimates: 0,
  linesNotDone: 0,
  liveTimers: 0,
  openHolds: 0,
  issuedInvoices: 0,
  unpaidInvoices: 0,
  signedOff: false,
  latestQc: null,
}

/** Who may close a job card by hand (the owner's decision, 30 Oct 2026):
 *  advisors and managers, and the owner. The QC inspector also holds
 *  `jobcards:a` — passing QC needs it — so the grant alone would let QC close
 *  a card; this list is the narrower rule for the close itself. The automatic
 *  close runs as the system and is not a person's act. */
export const JOB_CLOSE_ROLES: readonly RoleId[] = ['owner', 'manager', 'advisor']

export function mayCloseJobByHand(role: RoleId): boolean {
  return JOB_CLOSE_ROLES.includes(role)
}
