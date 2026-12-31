/** The fleet manager's portal (workshop-flow board `FleetPortal`).
 *
 *  A fleet manager is a portal customer (role `customer`, scope `self`) whose
 *  `customers` row is flagged `fleet_portal_manager` and carries a `fleet_id`.
 *  They see the estimates of every customer on that fleet, never another
 *  fleet's and never another tenant's.
 *
 *  Money is integer halalas throughout. The budget arithmetic is the server's:
 *  `remainingHalalas = monthlyBudgetHalalas - committedHalalas`, and it is
 *  SIGNED on purpose — a fleet that has committed more than its budget has a
 *  negative remainder, which is a fact to show, not a number to clamp.
 *
 *  `autoApprovalLimitHalalas` is the threshold at or below which an estimate
 *  needs no fleet decision. Null means no auto-approval is configured, so
 *  every sent estimate waits for the fleet manager.
 *
 *  A fleet decision is the customer's side of an estimate: it never moves
 *  `estimates.status`. The shop still authorises the spend through
 *  `POST /estimates/:id/approve`, with its ceiling and segregation of duties.
 */
import { z } from 'zod'
import { halalas } from '../primitives'

export const fleetPortalDecision = z.enum(['approve', 'ask', 'decline'])
export type FleetPortalDecision = z.infer<typeof fleetPortalDecision>

/** What is stored: `ask` is recorded as `question`. */
export const fleetPortalDecisionKind = z.enum(['approved', 'declined', 'question'])
export type FleetPortalDecisionKind = z.infer<typeof fleetPortalDecisionKind>

/** Staff: set a fleet's budget and limit, and who may manage it. Null clears,
 *  and what is left out stays as it is, so two people changing different
 *  settings do not undo each other. `managerCustomerIds` replaces the whole
 *  list; `manager` changes one customer and leaves the others alone. */
export const fleetPortalSettingsUpdate = z
  .object({
    monthlyBudgetHalalas: halalas.nullable().optional(),
    autoApprovalLimitHalalas: halalas.nullable().optional(),
    managerCustomerIds: z.array(z.string().min(1).max(26)).max(50).optional(),
    manager: z.object({ customerId: z.string().min(1).max(26), manages: z.boolean() }).optional(),
  })
  .refine((body) => !(body.manager && body.managerCustomerIds), {
    message: 'Send the whole list of managers or a change to one, not both.',
    path: ['manager'],
  })
export type FleetPortalSettingsUpdate = z.infer<typeof fleetPortalSettingsUpdate>

/** The fleet manager's decision on one estimate. A question must say what it
 *  asks; an approval or decline may carry a reason. */
export const fleetPortalDecisionBody = z
  .object({
    decision: fleetPortalDecision,
    note: z.string().trim().max(1000).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.decision === 'ask' && !value.note) {
      ctx.addIssue({ code: 'custom', path: ['note'], message: 'A question must say what it asks.' })
    }
  })
export type FleetPortalDecisionBody = z.infer<typeof fleetPortalDecisionBody>

/** One question the fleet put to the workshop, and the workshop's answer once
 *  it has one. A question gets one answer. */
export interface FleetPortalQuestion {
  id: string
  question: string
  askedAt: string
  answer: string | null
  answeredAt: string | null
}

/** An answer to read on an estimate that no longer waits for the fleet: it was
 *  decided, or the workshop moved it on, before the workshop answered. */
export interface FleetPortalLateAnswer extends FleetPortalQuestion {
  estimateId: string
  code: string
  vehicleLabel: string
  plate: string | null
}

export interface FleetPortalAwaitingEstimate {
  estimateId: string
  code: string
  vehicleLabel: string
  plate: string | null
  /** What the job card says is wrong; null when no card is behind it. */
  complaint: string | null
  customerName: string
  subtotalHalalas: number
  discountHalalas: number
  taxHalalas: number
  totalHalalas: number
  /** How far over the auto-approval limit; the whole total when none is set. */
  overLimitHalalas: number
  notes: string | null
  lines: Array<{
    description: string
    descriptionAr: string | null
    qty: number
    unitPriceHalalas: number
    /** `qty × unit price`, rounded once, before VAT. */
    totalHalalas: number
  }>
  /** Oldest first. */
  questions: FleetPortalQuestion[]
  /** Questions the workshop has not answered. */
  openQuestions: number
  /** Photos of the findings an advisor released to the customer; the bytes are
   *  at `GET /portal/fleet/photos/:id/file`. */
  photoIds: string[]
}

/** Where a fleet's car stands, in the words its manager needs: what they owe
 *  the workshop first, then what the workshop is doing. */
export const fleetVehicleState = z.enum([
  'awaiting_approval',
  'question_open',
  'declined',
  'declined_ready',
  'waiting_parts',
  'approved_in_repair',
  'checkin',
  'inspection',
  'estimate',
  'repair',
  'qc',
  'ready',
])
export type FleetVehicleState = z.infer<typeof fleetVehicleState>

/** One car's state from its card and the fleet's side of its estimates.
 *
 *  A car that is ready is ready whatever is still open on paper. A declined
 *  estimate counts only while the work has not started, so a later approved
 *  repair is not shown as declined. */
export function fleetVehicleStateOf(input: {
  stage: string
  waitingForParts: boolean
  /** An estimate over the limit with no final fleet decision. */
  awaiting: 'none' | 'question' | 'decision'
  latestDecision: 'approved' | 'declined' | null
}): FleetVehicleState {
  const { stage, latestDecision } = input
  if (stage === 'delivery' || stage === 'invoiced' || stage === 'closed') {
    return latestDecision === 'declined' ? 'declined_ready' : 'ready'
  }
  if (input.awaiting === 'question') return 'question_open'
  if (input.awaiting === 'decision') return 'awaiting_approval'
  if (latestDecision === 'declined' && stage === 'estimate') return 'declined'
  if (input.waitingForParts) return 'waiting_parts'
  if (stage === 'repair') return latestDecision === 'approved' ? 'approved_in_repair' : 'repair'
  if (stage === 'inspection' || stage === 'estimate' || stage === 'qc') return stage
  return 'checkin'
}

export interface FleetPortalWorkshopVehicle {
  jobCardId: string
  vehicleLabel: string
  plate: string | null
  customerName: string
  /** What the car came in for, as the card says. */
  complaint: string | null
  status: string
  state: FleetVehicleState
  /** When the workshop promised it; null when it has not promised a time. */
  promisedAt: string | null
}

export interface FleetPortalInvoice {
  invoiceId: string
  code: string
  customerName: string
  dueDate: string
  balanceHalalas: number
  /** Whole days past the due date; 0 when it is not late. */
  overdueDays: number
}

/** The fleet's unpaid invoices, oldest due date first. */
export interface FleetPortalStatement {
  totalHalalas: number
  overdueHalalas: number
  /** Days late of the oldest unpaid invoice; 0 when none is late. */
  overdueDays: number
  invoices: FleetPortalInvoice[]
}

/** A coming day on which two or more of the fleet's cars are booked. */
export interface FleetPortalGroupVisit {
  date: string
  bookings: Array<{
    appointmentId: string
    vehicleLabel: string
    plate: string | null
    startMinute: number
    serviceLabel: string
  }>
}

export interface FleetPortalBudget {
  /** Null when staff have not set a budget; then nothing is computed from it. */
  monthlyBudgetHalalas: number | null
  /** Estimates the shop approved this month for the fleet's customers. */
  spentHalalas: number
  /** Fleet-approved estimates the shop has not approved yet. */
  pendingHalalas: number
  /** `spent + pending`. */
  committedHalalas: number
  /** `budget - committed`, signed; null when no budget is set. */
  remainingHalalas: number | null
  overBudget: boolean
}

export interface FleetPortalOverview {
  fleet: { id: string; name: string; autoApprovalLimitHalalas: number | null }
  budget: FleetPortalBudget
  awaiting: FleetPortalAwaitingEstimate[]
  /** Answers of the last 30 days on estimates outside `awaiting`, newest first. */
  answers: FleetPortalLateAnswer[]
  inWorkshop: FleetPortalWorkshopVehicle[]
  statement: FleetPortalStatement
  groupVisits: FleetPortalGroupVisit[]
}

export interface FleetPortalDecisionResult {
  estimateId: string
  decision: FleetPortalDecisionKind
  decidedAt: string
  /** True when this call found the same final decision already recorded. */
  replayed: boolean
  /** Approving this estimate takes the fleet past its budget. */
  overBudget: boolean
}

/* ───────────────────────────────────────────── the workshop's side */

/** Staff answer one question. The fleet manager reads it in the portal. */
export const fleetQuestionAnswerBody = z.object({
  answer: z.string().trim().min(1, 'An answer must say something.').max(1000),
})
export type FleetQuestionAnswerBody = z.infer<typeof fleetQuestionAnswerBody>

/** One entry of what the fleet said about an estimate, as staff read it. */
export interface EstimateFleetDecision {
  id: string
  decision: FleetPortalDecisionKind
  note: string | null
  /** The estimate total the manager was looking at; null for a role that may
   *  not see estimate prices. */
  totalHalalas: number | null
  decidedAt: string
  decidedByName: string | null
  answer: string | null
  answeredAt: string | null
  answeredByName: string | null
}

/** `GET /estimates/:id/fleet-decisions`. */
export interface EstimateFleetDecisions {
  /** Null when the estimate's customer belongs to no fleet. */
  fleet: { id: string; name: string } | null
  /** Whether this estimate is over the limit, so the fleet has to decide. */
  needsDecision: boolean
  /** Oldest first. */
  rows: EstimateFleetDecision[]
}

/** What the fleet manager is told when the workshop answers. */
export function fleetAnswerMessage(language: 'en' | 'ar', estimateCode: string): { title: string; body: string } {
  return language === 'ar'
    ? { title: 'ردّت الورشة على سؤالك', body: `اقرأ الرد على العرض ${estimateCode} في بوابة الأسطول.` }
    : { title: 'The workshop answered your question', body: `Read the answer on estimate ${estimateCode} in the fleet portal.` }
}

/** What staff read back for a fleet's portal terms. */
export const fleetPortalSettingsRow = z.object({
  fleetId: z.string(),
  monthlyBudgetHalalas: halalas.nullable(),
  autoApprovalLimitHalalas: halalas.nullable(),
  managerCustomerIds: z.array(z.string()),
})
export type FleetPortalSettingsRow = z.infer<typeof fleetPortalSettingsRow>

/** The budget arithmetic, in one place so the server and its tests agree.
 *  Signed: over budget is a negative remainder. No budget is `null`. */
export function fleetBudgetOf(
  monthlyBudgetHalalas: number | null,
  spentHalalas: number,
  pendingHalalas: number,
): FleetPortalBudget {
  const committedHalalas = spentHalalas + pendingHalalas
  const remainingHalalas = monthlyBudgetHalalas === null ? null : monthlyBudgetHalalas - committedHalalas
  return {
    monthlyBudgetHalalas,
    spentHalalas,
    pendingHalalas,
    committedHalalas,
    remainingHalalas,
    overBudget: remainingHalalas !== null && remainingHalalas < 0,
  }
}
