/** The fleet portal's wire shapes, as `GET /portal/fleet/overview` and
 *  `POST /portal/fleet/estimates/:id/decision` send them.
 *
 *  Mirrors `packages/contract/src/entities/fleet-portal.ts`, which is the
 *  boundary of record: the app does not import the contract package (it has no
 *  path to it), so the shapes are restated here and a change there is a change
 *  here. Money is integer halalas; `remainingHalalas` is signed. */
export type FleetPortalDecision = 'approve' | 'ask' | 'decline'
export type FleetPortalDecisionKind = 'approved' | 'declined' | 'question'

export interface FleetPortalDecisionBody {
  decision: FleetPortalDecision
  note?: string
}

export interface FleetPortalAwaitingEstimate {
  estimateId: string
  code: string
  vehicleLabel: string
  customerName: string
  totalHalalas: number
  overLimitHalalas: number
  notes: string | null
  lines: Array<{ description: string; descriptionAr: string | null; qty: number; unitPriceHalalas: number }>
  openQuestions: number
}

export interface FleetPortalWorkshopVehicle {
  jobCardId: string
  vehicleLabel: string
  customerName: string
  status: string
}

export interface FleetPortalBudget {
  monthlyBudgetHalalas: number | null
  spentHalalas: number
  pendingHalalas: number
  committedHalalas: number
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
  replayed: boolean
  overBudget: boolean
}
