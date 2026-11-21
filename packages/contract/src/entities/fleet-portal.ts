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

/** Staff: set a fleet's budget and limit, and who may manage it. Null clears. */
export const fleetPortalSettingsUpdate = z.object({
  monthlyBudgetHalalas: halalas.nullable(),
  autoApprovalLimitHalalas: halalas.nullable(),
  managerCustomerIds: z.array(z.string().min(1).max(26)).max(50).default([]),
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

export interface FleetPortalAwaitingEstimate {
  estimateId: string
  code: string
  vehicleLabel: string
  customerName: string
  totalHalalas: number
  /** How far over the auto-approval limit; the whole total when none is set. */
  overLimitHalalas: number
  notes: string | null
  lines: Array<{ description: string; descriptionAr: string | null; qty: number; unitPriceHalalas: number }>
  /** Questions already put to the workshop and not yet decided. */
  openQuestions: number
}

export interface FleetPortalWorkshopVehicle {
  jobCardId: string
  vehicleLabel: string
  customerName: string
  status: string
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
  inWorkshop: FleetPortalWorkshopVehicle[]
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
