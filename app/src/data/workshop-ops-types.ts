/** Row and report shapes for the pack AC workshop-operation screens
 *  (BLK-013 wave 2). The rows mirror `server/src/registry.ts`'s presenters for
 *  `serviceBays`, `staffShifts` and `performanceReviews`; the reports mirror
 *  `server/src/routes/workshop-ops.ts`. The transition tables are the
 *  contract's own (`packages/contract/src/entities/workshop-ops.ts`), restated
 *  here so a screen offers exactly the moves the server's writer accepts. */

interface Meta {
  _id: string
  _version: number
  _createdAt: string
  _updatedAt: string
  branchId?: string | null
}

/* ------------------------------------------------------------ registers */

export type ServiceBayStatus = 'active' | 'out_of_service' | 'retired'
export const SERVICE_BAY_TRANSITIONS: Readonly<Record<ServiceBayStatus, readonly ServiceBayStatus[]>> = {
  active: ['out_of_service', 'retired'],
  out_of_service: ['active', 'retired'],
  retired: [],
}
export interface ServiceBayRow extends Meta {
  code: string
  name: string | null
  status: ServiceBayStatus
  notes: string | null
}

export type StaffShiftStatus = 'planned' | 'published' | 'cancelled'
export const STAFF_SHIFT_TRANSITIONS: Readonly<Record<StaffShiftStatus, readonly StaffShiftStatus[]>> = {
  planned: ['published', 'cancelled'],
  published: ['cancelled'],
  cancelled: [],
}
export interface StaffShiftRow extends Meta {
  employeeId: string
  employeeName: string
  shiftDate: string
  startMinute: number
  endMinute: number
  assignment: string | null
  notes: string | null
  status: StaffShiftStatus
  publishedAt: string | null
}

export type PerformanceReviewStatus = 'draft' | 'submitted' | 'acknowledged'
export const PERFORMANCE_REVIEW_TRANSITIONS: Readonly<
  Record<PerformanceReviewStatus, readonly PerformanceReviewStatus[]>
> = {
  draft: ['submitted'],
  submitted: ['acknowledged', 'draft'],
  acknowledged: [],
}
export interface PerformanceReviewRow extends Meta {
  id: string
  code: string
  employeeId: string
  employeeName: string
  reviewerName: string | null
  periodStart: string
  periodEnd: string
  rating: number | null
  ratingMax: number | null
  strengths: string | null
  improvements: string | null
  goals: string | null
  employeeComment: string | null
  status: PerformanceReviewStatus
  submittedAt: string | null
  acknowledgedAt: string | null
}

/* -------------------------------------------------------------- reports */

export interface Period {
  from: string
  to: string
  basis: 'requested' | 'utc_day'
}

export interface Decision {
  configured: boolean
  value: number | string | null
  decision: string
}

export interface BayBoardJob {
  id: string
  code: string
  vehicle: string
  customer: string
  stage: string
  technician: string | null
}
export interface BayBoardBay {
  code: string
  name: string | null
  registered: boolean
  bayId: string | null
  blocked: boolean
  notes: string | null
  jobs: BayBoardJob[]
  bookingsOnDate: number
  firstBookingLabel: string | null
  state: 'occupied' | 'free' | 'blocked'
}
export interface BayBoard {
  date: string
  bays: BayBoardBay[]
  totals: { bays: number; registered: number; occupied: number; free: number; blocked: number }
  walkInsWithoutBay: number
}

export interface LiveJob {
  id: string
  code: string
  vehicle: string
  customer: string
  stage: string
  priority: string
  openedAt: string | null
  stageSince: string | null
  minutesInStage: number
  minutesOpen: number
  booking: { date: string | null; timeLabel: string | null; durationMins: number; bay: string | null; endsAt: string | null } | null
  behindSchedule: boolean | null
}
export interface LiveTracking {
  timeZone: Decision
  totals: { open: number; behindSchedule: number | null; byStage: Record<string, number> }
  truncated: boolean
  jobs: LiveJob[]
  viewersTracked: false
  updatesSentTracked: false
}

export interface QcDecisionRow {
  jobId: string
  jobCode: string
  vehicle: string
  technician: string | null
  inspector: string | null
  inspectorRole: string | null
  result: 'pass' | 'rework'
  at: string | null
}
export interface QcSummary {
  period: Period
  checks: number
  passes: number
  reworks: number
  firstTimePassPct: number | null
  firstTimeJobs: number
  averageRepairToSignOffMinutes: number | null
  awaitingQc: number
  recent: QcDecisionRow[]
}

export interface ChecklistRow {
  jobId: string
  jobCode: string
  vehicle: string
  stage: string
  items: number
  ok: number
  monitor: number
  failed: number
  checkedBy: string | null
  firstAt: string | null
  lastAt: string | null
  state: 'in_progress' | 'complete'
  result: 'passed' | 'needs_work'
}
export interface Checklists {
  period: Period
  totals: {
    checklists: number
    inProgress: number
    completedInPeriod: number
    passedInPeriod: number
    withFailedItemsInPeriod: number
  }
  truncated: boolean
  rows: ChecklistRow[]
}

export interface WalkaroundRow {
  jobId: string
  jobCode: string
  vehicle: string
  customer: string
  photos: number
  videos: number
  damageFindings: number
  recordedBy: string | null
  recordedAt: string | null
}
export interface Walkarounds {
  period: Period
  totals: { walkarounds: number; inPeriod: number; withDamage: number }
  truncated: boolean
  rows: WalkaroundRow[]
  sharedTracked: false
  reviewTracked: false
}

export interface VideoEstimateRow {
  estimateId: string
  estimateCode: string
  jobCode: string
  customer: string
  vehicle: string
  status: string
  totalHalalas: number
  videos: number
  createdAt: string | null
}
export interface VideoEstimates {
  totals: {
    estimates: number
    draft: number
    awaitingResponse: number
    approved: number
    rejected: number
    expired: number
  }
  truncated: boolean
  rows: VideoEstimateRow[]
  viewedTracked: false
}

export interface IntegrationStatusRow {
  id: string
  configured: boolean
  requires: readonly string[]
  state: string
  dependency: string
}

export interface HubDevice {
  id: string
  code: string
  bay: string | null
  vehicle: string | null
  plate: string | null
  status: string
  openCodes: number
  lastReadAt: string | null
  updatedAt: string | null
}
export interface DiagnosticsHub {
  period: Period
  bridge: IntegrationStatusRow
  totals: {
    devices: number
    byStatus: Record<string, number>
    devicesWithOpenCodes: number
    openCodes: number
    readingsInPeriod: number
    mockReadingsInPeriod: number
  }
  devices: HubDevice[]
  sessionsTracked: false
}

export interface ReminderRow {
  appointmentId: string
  date: string
  timeLabel: string
  customer: string
  vehicle: string
  plate: string
  bay: string
  service: string
  status: string
  hasPhone: boolean
  dueOn: string | null
  due: boolean
  reminders: number
  lastReminder: { channel: string | null; dispatchedAt: string | null; mock: boolean } | null
}
export interface Reminders {
  today: string
  period: Period
  leadDays: Decision
  messaging: IntegrationStatusRow
  totals: { upcoming: number; dueUnsent: number | null; reminded: number; sentInPeriod: number; mockInPeriod: number }
  truncated: boolean
  rows: ReminderRow[]
  failuresTracked: false
  noShowAfterReminderTracked: false
}
export interface ReminderSent {
  id: string
  appointmentId: string
  channel: 'sms' | 'whatsapp'
  recipientMasked: string
  dispatchedAt: string | null
  mock: boolean
}

export type OemState = 'active' | 'expiring_soon' | 'expired' | 'no_expiry_recorded'
export interface OemSubscriptionRow {
  id: string
  brand: string
  tool: string
  status: string
  licence: string | null
  expiresOn: string | null
  seats: number | null
  seatsInUse: number | null
  annualCostHalalas: number | null
  state: OemState
}
export interface OemSummary {
  today: string
  noticeDays: Decision
  totals: {
    subscriptions: number
    active: number
    expiringSoon: number | null
    expired: number
    noExpiryRecorded: number
    seats: number
    seatsInUse: number
    subscriptionsWithSeats: number
    annualCostHalalas: number
    subscriptionsWithCost: number
  }
  rows: OemSubscriptionRow[]
}

export interface ScanMatch {
  kind: 'part' | 'vehicle' | 'job_card' | 'equipment'
  id: string
  code: string
  label: string
  detail: string | null
  onHand?: number
}
export interface ScanResolution {
  code: string
  searched: { parts: boolean; vehicles: boolean; jobCards: boolean; equipment: boolean }
  matches: ScanMatch[]
}
