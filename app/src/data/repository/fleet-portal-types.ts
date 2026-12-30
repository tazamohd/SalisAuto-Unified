/** The fleet portal's wire shapes: `GET /portal/fleet/overview`, `POST
 *  /portal/fleet/estimates/:id/decision`, and the staff's half,
 *  `GET /estimates/:id/fleet-decisions`.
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

export interface FleetPortalQuestion {
  id: string
  question: string
  askedAt: string
  answer: string | null
  answeredAt: string | null
}

/** An answer on an estimate that no longer waits for the fleet. */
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
  complaint: string | null
  customerName: string
  subtotalHalalas: number
  discountHalalas: number
  taxHalalas: number
  totalHalalas: number
  overLimitHalalas: number
  notes: string | null
  lines: Array<{
    description: string
    descriptionAr: string | null
    qty: number
    unitPriceHalalas: number
    totalHalalas: number
  }>
  questions: FleetPortalQuestion[]
  openQuestions: number
  photoIds: string[]
}

export type FleetVehicleState =
  | 'awaiting_approval'
  | 'question_open'
  | 'declined'
  | 'declined_ready'
  | 'waiting_parts'
  | 'approved_in_repair'
  | 'checkin'
  | 'inspection'
  | 'estimate'
  | 'repair'
  | 'qc'
  | 'ready'

export interface FleetPortalWorkshopVehicle {
  jobCardId: string
  vehicleLabel: string
  plate: string | null
  customerName: string
  complaint: string | null
  status: string
  state: FleetVehicleState
  promisedAt: string | null
}

export interface FleetPortalInvoice {
  invoiceId: string
  code: string
  customerName: string
  dueDate: string
  balanceHalalas: number
  overdueDays: number
}

export interface FleetPortalStatement {
  totalHalalas: number
  overdueHalalas: number
  overdueDays: number
  invoices: FleetPortalInvoice[]
}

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
  answers: FleetPortalLateAnswer[]
  inWorkshop: FleetPortalWorkshopVehicle[]
  statement: FleetPortalStatement
  groupVisits: FleetPortalGroupVisit[]
}

export interface EstimateFleetDecision {
  id: string
  decision: FleetPortalDecisionKind
  note: string | null
  /** Null for a role that may not see estimate prices. */
  totalHalalas: number | null
  decidedAt: string
  decidedByName: string | null
  answer: string | null
  answeredAt: string | null
  answeredByName: string | null
}

export interface EstimateFleetDecisions {
  fleet: { id: string; name: string } | null
  needsDecision: boolean
  rows: EstimateFleetDecision[]
}

export interface FleetPortalDecisionResult {
  estimateId: string
  decision: FleetPortalDecisionKind
  decidedAt: string
  replayed: boolean
  overBudget: boolean
}
