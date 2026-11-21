/* The Fleet Partner portal's row shapes (FLTHome, FLTVehicles, FLTRequest,
 * FLTApprovals, FLTBilling, FLTSettings — the fleet/rental company's own
 * surface). Codes, never display strings: every label the reader sees is a
 * literal `t()` case in `screens/partner/fleet/text-fleet.ts`, and every name
 * travels as a `name`/`nameAr` pair, the same split the Control Room rows use.
 * Money is integer halalas throughout. */

/** The vehicle models the demo fleet carries; each is one literal label case. */
export type FltVehicleModel = 'camry' | 'elantra' | 'patrol' | 'accent' | 'yaris' | 'hilux'

/** A chip's meaning, one literal label case each in `useFltText().chip`. */
export type FltChip =
  | 'approval'
  | 'in_workshop'
  | 'workshop'
  | 'insurance'
  | 'due'
  | 'document'
  | 'over_limit'
  | 'outside_insurance'
  | 'auto'
  | 'outstanding'
  | 'paid'
  | 'active'
  | 'manager'
  | 'driver_active'
  | 'linked'
  | 'invited'

/** The map row → StatusChip tone, written at the row so the fixture states
 *  the design's colour choice (blue chip vs tint chip for the same word). */
export type FltTone = 'neutral' | 'progress' | 'done' | 'attention' | 'hot'

export interface FltName {
  name: string
  nameAr: string
}

export interface FltWorkshopRow extends FltName {
  id: string
  /** The short form the queue lines carry («ورشة الوسام» beside a plate). */
  shortName: string
  shortNameAr: string
  contracted: boolean
  rating: string
  distanceKm: number
  /** The next open slot, a literal label case; null where none is offered. */
  slot: 'sun_0930' | 'mon_1000' | null
  /** Periodic-maintenance price per vehicle. */
  pmPriceHalalas: number
}

export interface FltVehicleRow {
  id: string
  model: FltVehicleModel
  year: number
  /** Latin plate code, pinned LTR on screen. */
  plate: string
  odometerKm: number
  /** The line under the vehicle, a literal case in `vehicleCaption`. */
  caption: FltVehicleCaption
  chip: FltChip | null
  tone: FltTone
  /** 'ws' in a workshop · 'doc' a document is expiring · null neither. */
  filter: 'ws' | 'doc' | null
  action: FltAction | null
  outcome: FltOutcome | null
  /** The driver, where one is assigned — shown by `vehicleCaption('driver')`. */
  driver: FltName | null
}

export type FltVehicleCaption =
  | 'driver_camry'
  | 'at_wisam_ac'
  | 'at_nukhba_jeddah'
  | 'inspection_expires_nov5'
  | 'claim_fahd'
  | 'insurance_expires_nov12'
  | 'added'

/** Button labels, one literal case each. */
export type FltAction = 'review' | 'book' | 'book_inspection' | 'renew' | 'sign_off' | 'pay' | 'assign_vehicle' | 'remind'

/** What the line reads once its action is taken, one literal case each. */
export type FltOutcome =
  | 'review_opened'
  | 'booked_sun_wisam'
  | 'booked'
  | 'sent_for_renewal'
  | 'signed_off_repair_started'
  | 'signed_off'
  | 'sent_for_payment'
  | 'renewal_requested'
  | 'hilux_assigned'
  | 'sent'

export interface FltHomeLineRow {
  id: string
  vehicleId: string
  /** The workshop in the title, where the line names one. */
  workshopId: string | null
  caption: 'ac_over_limit' | 'waiting_parts_thu' | 'claim_aman' | 'service_due_400' | 'inspection_9_days'
  chip: FltChip
  tone: FltTone
  amountHalalas: number | null
  filter: 'appr' | 'due' | 'doc' | null
  action: FltAction | null
  outcome: FltOutcome | null
}

export interface FltApprovalRow {
  id: string
  vehicleId: string
  workshopId: string | null
  caption: 'compressor_breakdown' | 'pads_discs_contract' | 'wipers_not_covered' | 'service_within_limit'
  chip: FltChip
  tone: FltTone
  amountHalalas: number
  /** 'pending' sits under «بانتظارك», 'done' under «معتمدة هذا الشهر». */
  bucket: 'pending' | 'done'
  action: FltAction | null
  outcome: FltOutcome | null
}

export interface FltStatementRow {
  id: string
  workshopId: string
  month: 'october' | 'september'
  caption: 'wisam_october' | 'nukhba_october' | 'paid_oct_2'
  visits: number | null
  vehicles: number | null
  amountHalalas: number
  chip: FltChip
  tone: FltTone
  action: FltAction | null
  outcome: FltOutcome | null
}

export interface FltContractRow {
  id: string
  workshopId: string
  /** Full name with the city for the Jeddah line. */
  caption: 'wisam_terms' | 'nukhba_terms'
  chip: FltChip
  tone: FltTone
  action: FltAction | null
  outcome: FltOutcome | null
}

export interface FltCostCenterRow {
  id: string
  label: 'daily_rental' | 'corporate_monthly'
  vehicles: number
  amountHalalas: number
}

export interface FltPersonRow extends FltName {
  id: string
  caption: 'fleet_manager_limit' | 'coordinator_requests_only' | 'finance_above_limit' | 'driver_camry_link' | 'no_vehicle'
  chip: FltChip | null
  tone: FltTone
  action: FltAction | null
  outcome: FltOutcome | null
}

export interface FltLinkedWorkshopRow {
  id: string
  workshopId: string
  caption: 'contract_since_march' | 'linked' | 'invited_not_accepted'
  chip: FltChip
  tone: FltTone
  action: FltAction | null
  outcome: FltOutcome | null
}

export interface FltBudgetLine {
  key: 'maintenance' | 'repairs' | 'tyres'
  spentHalalas: number
  pct: number
}

/** What each read hands its screen. Counts the design pins (due-this-week,
 *  documents, approved-this-month) ride as figures; the rest derive. */
export interface FltHome {
  manager: FltName
  company: FltName
  vehiclesTotal: number
  workshopsTotal: number
  counts: { inWorkshops: number; awaitingApproval: number; maintenanceDue: number; documentsExpiring: number }
  lines: FltHomeLineRow[]
  /** The vehicles and workshops the lines name, by id. */
  vehicles: { id: string; model: FltVehicleModel; plate: string }[]
  workshops: FltWorkshopRow[]
  budget: { monthHalalas: number; lines: FltBudgetLine[] }
  suggestion: { vehicles: number; done: boolean }
  outcomes: Record<string, boolean>
}

export interface FltVehicles {
  rows: FltVehicleRow[]
  counts: { all: number; inWorkshops: number; documentsExpiring: number }
  stats: { avgAgeYears: string; costPerKm: string; withoutDriver: number }
  outcomes: Record<string, boolean>
}

export interface FltRequestOptions {
  vehicles: { id: string; model: FltVehicleModel; plate: string; caption: 'camry_due' | 'yaris_inspection' | 'hilux_km' }[]
  workshops: FltWorkshopRow[]
}

export interface FltApprovals {
  rows: FltApprovalRow[]
  vehicles: { id: string; model: FltVehicleModel; plate: string }[]
  workshops: FltWorkshopRow[]
  counts: { pending: number; approvedThisMonth: number }
  limits: { autoHalalas: number; managerHalalas: number }
  outcomes: Record<string, boolean>
}

export interface FltBilling {
  statements: FltStatementRow[]
  contracts: FltContractRow[]
  costCenters: FltCostCenterRow[]
  workshops: FltWorkshopRow[]
  month: { dueHalalas: number; paidHalalas: number; remainingBudgetHalalas: number }
  outcomes: Record<string, boolean>
}

export interface FltTeam {
  members: FltPersonRow[]
  drivers: FltPersonRow[]
  workshops: FltLinkedWorkshopRow[]
  /** The workshops the linked lines name, by id. */
  workshopNames: FltWorkshopRow[]
  outcomes: Record<string, boolean>
}

export interface FltVehicleDraft {
  plate: string
  vin: string
  driver: string
  odometer: string
}

export interface FltRequestDraft {
  vehicleIds: readonly string[]
  service: 'pm' | 'inspection' | 'repair' | 'tyres'
  delivery: 'driver' | 'tow' | 'pickup'
  workshopId: string
  note: string
}

export interface FltInviteDraft {
  who: 'staff' | 'driver' | 'workshop'
  mobile: string
  role: 'coordinator' | 'manager' | 'finance'
}

export interface FltUndoable {
  undo: () => Promise<void>
}
