/** The compliance registers as the API presents them (BLK-013 wave 2, pack AF).
 *
 *  Declared here rather than in `repository.ts` so the seven row shapes and the
 *  five report shapes read as one piece; `repository.ts` imports them. The data
 *  layer does not depend on `@salis/contract` (see `useCollection.ts`), so
 *  these mirror `packages/contract/src/entities/compliance.ts` by hand, and
 *  `server/tests/compliance-registers.test.ts` pins the wire shape they mirror.
 *
 *  Every lifecycle below has a transition table, copied from the contract so a
 *  screen offers only the moves the server will accept. The server is the rule
 *  (it refuses anything else with 422); these are what the buttons read.
 *
 *  Derived fields (`overdue`, `expiring`, `lapsed`, `noticeDeadline`) are
 *  computed by the server on every read. A row a demo build created locally
 *  does not carry them, so each is optional and a screen treats its absence as
 *  "not derived", never as `false`. */

export interface ComplianceMeta {
  _id?: string
  _version?: number
  _createdAt?: string
  _updatedAt?: string
}

export type ObligationStatus = 'open' | 'in_progress' | 'met' | 'waived'
export const OBLIGATION_TRANSITIONS: Readonly<Record<ObligationStatus, readonly ObligationStatus[]>> = {
  open: ['in_progress', 'met', 'waived'],
  in_progress: ['open', 'met', 'waived'],
  met: ['open'],
  waived: ['open'],
}

export interface ComplianceObligationRow extends ComplianceMeta {
  id: string
  code: string
  title: string
  regulator: string
  reference: string | null
  category: 'licence' | 'permit' | 'inspection' | 'filing' | 'certification' | 'other'
  ownerName: string | null
  dueDate: string | null
  status: ObligationStatus
  overdue?: boolean
  metAt: string | null
  evidenceNote: string | null
  notes: string | null
}

export type NonconformityStatus = 'raised' | 'investigating' | 'action' | 'verified' | 'closed'
export const NONCONFORMITY_TRANSITIONS: Readonly<Record<NonconformityStatus, readonly NonconformityStatus[]>> = {
  raised: ['investigating'],
  investigating: ['action'],
  action: ['verified', 'investigating'],
  verified: ['closed', 'action'],
  closed: [],
}

export interface NonconformityRow extends ComplianceMeta {
  id: string
  code: string
  title: string
  description: string | null
  severity: 'minor' | 'major' | 'critical'
  source: 'qc_inspection' | 'internal_audit' | 'customer_complaint' | 'supplier' | 'other'
  jobCardId: string | null
  jobCardCode: string | null
  rootCause: string | null
  correctiveAction: string | null
  actionDueDate: string | null
  status: NonconformityStatus
  overdue?: boolean
  raisedByName: string | null
  verifiedAt: string | null
  verifiedBy: string | null
  closedAt: string | null
}

export type WasteStatus = 'pending_collection' | 'collected' | 'confirmed' | 'cancelled'
export const WASTE_TRANSITIONS: Readonly<Record<WasteStatus, readonly WasteStatus[]>> = {
  pending_collection: ['collected', 'cancelled'],
  collected: ['confirmed'],
  confirmed: [],
  cancelled: [],
}

export type WasteType =
  | 'used_oil'
  | 'oil_filters'
  | 'batteries'
  | 'tyres'
  | 'coolant'
  | 'brake_fluid'
  | 'solvents'
  | 'scrap_metal'
  | 'other'
export type WasteUnit = 'litre' | 'kg' | 'piece'

export interface WasteDisposalRow extends ComplianceMeta {
  id: string
  code: string
  wasteType: WasteType
  quantity: number
  unit: WasteUnit
  method: 'recycled' | 'recovered' | 'treated' | 'incinerated' | 'landfill'
  carrierName: string
  carrierLicence: string | null
  manifestRef: string | null
  collectedOn: string | null
  costHalalas: number
  cost?: string
  status: WasteStatus
  confirmedAt: string | null
  notes: string | null
}

export type IncidentStatus = 'reported' | 'investigating' | 'actions' | 'closed'
export const INCIDENT_TRANSITIONS: Readonly<Record<IncidentStatus, readonly IncidentStatus[]>> = {
  reported: ['investigating'],
  investigating: ['actions'],
  actions: ['closed', 'investigating'],
  closed: [],
}

export interface SafetyIncidentRow extends ComplianceMeta {
  id: string
  code: string
  branchId: string | null
  occurredAt: string
  location: string | null
  severity: 'near_miss' | 'minor' | 'serious' | 'critical'
  injury: boolean
  description: string
  immediateAction: string | null
  rootCause: string | null
  correctiveActions: string | null
  status: IncidentStatus
  reportedByName: string | null
  closedAt: string | null
}

export type EquipmentStatus = 'active' | 'out_of_service' | 'retired'
export const EQUIPMENT_TRANSITIONS: Readonly<Record<EquipmentStatus, readonly EquipmentStatus[]>> = {
  active: ['out_of_service', 'retired'],
  out_of_service: ['active', 'retired'],
  retired: [],
}

export interface CalibrationEquipmentRow extends ComplianceMeta {
  id: string
  code: string
  name: string
  category: string
  serialNumber: string | null
  manufacturer: string | null
  location: string | null
  intervalDays: number | null
  status: EquipmentStatus
  notes: string | null
}

export interface CalibrationRecordRow extends ComplianceMeta {
  equipmentId: string
  equipmentCode: string
  calibratedOn: string
  performedBy: string
  certificateRef: string | null
  result: 'pass' | 'adjusted' | 'fail'
  notes: string | null
}

export type ContractStatus = 'draft' | 'active' | 'expired' | 'terminated'
export const CONTRACT_TRANSITIONS: Readonly<Record<ContractStatus, readonly ContractStatus[]>> = {
  draft: ['active'],
  active: ['expired', 'terminated'],
  expired: [],
  terminated: [],
}

export interface ContractRow extends ComplianceMeta {
  id: string
  code: string
  title: string
  counterpartyType: 'customer' | 'supplier' | 'other'
  customerId: string | null
  supplierId: string | null
  counterpartyName: string
  contractType: 'service_agreement' | 'maintenance' | 'supply' | 'lease' | 'rental' | 'consulting' | 'other'
  startDate: string
  endDate: string | null
  valueHalalas: number
  value?: string
  autoRenew: boolean
  noticeDays: number | null
  renewalTerms: string | null
  status: ContractStatus
  noticeDeadline?: string | null
  expiring?: boolean
  lapsed?: boolean
  activatedAt: string | null
  endedAt: string | null
  notes: string | null
}

/* -------------------------------------------------------------- reports */

export interface ComplianceSummary {
  today: string
  obligations: { total: number; open: number; inProgress: number; met: number; waived: number; overdue: number }
  waste: {
    month: string
    pendingCollection: number
    awaitingManifest: number
    confirmed: number
    collectedThisMonth: number
    costThisMonthHalalas: number
    thisMonth: Array<{
      wasteType: WasteType
      unit: WasteUnit
      quantity: number
      recycledQuantity: number
      limit: number | null
      overLimit: boolean | null
    }>
    limits: { configured: boolean; decision: string }
  }
}

export type CalibrationState =
  | 'valid'
  | 'due_soon'
  | 'overdue'
  | 'failed'
  | 'never_calibrated'
  | 'no_interval'
  | 'out_of_service'
  | 'retired'

export type CalibrationCounts = Record<CalibrationState, number> & { total: number; inUse: number }

export interface DueSoonSetting {
  configured: boolean
  days: number | null
  decision: string
}

export interface QualitySummary {
  today: string
  nonconformities: {
    total: number
    open: number
    awaitingClosure: number
    overdue: number
    closedThisMonth: number
    openCritical: number
  }
  calibration: { dueSoon: DueSoonSetting; counts: CalibrationCounts }
  complianceScoreTracked: false
}

export interface CalibrationStatusRow {
  equipmentId: string
  code: string
  name: string
  category: string
  location: string | null
  status: EquipmentStatus
  intervalDays: number | null
  lastCalibratedOn: string | null
  lastResult: 'pass' | 'adjusted' | 'fail' | null
  lastCertificateRef: string | null
  nextDueOn: string | null
  state: CalibrationState
}

export interface CalibrationStatus {
  today: string
  dueSoon: DueSoonSetting
  rows: CalibrationStatusRow[]
  counts: CalibrationCounts
}

export interface SafetySummary {
  today: string
  year: number
  total: number
  thisYear: number
  injuriesThisYear: number
  open: number
  underInvestigation: number
  lastOccurredAt: string | null
  daysSinceLast: number | null
  recordableTracked: false
}

export interface ContractsSummary {
  today: string
  total: number
  draft: number
  active: number
  ended: number
  expiring: number
  lapsed: number
  noNoticeRecorded: number
  activeValueHalalas: number
  utilisationTracked: false
  slaTracked: false
}
