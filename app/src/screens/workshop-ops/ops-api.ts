/** The bespoke reads and actions of BLK-013 wave 2 · pack AC — workshop
 *  operations A.
 *
 *  Two kinds of call live here, for the reasons `workshop/inspection-api.ts`
 *  gives for its own:
 *
 *   - **Summaries** (`GET …/summary`, the bay board, QC results). Each counts
 *     over the whole tenant scope on the server (§A10): the list endpoints cap
 *     `pageSize` at 200, so a screen totalling the page it holds would report a
 *     page as the whole. On the fixture build there is no server to count, and
 *     `opsApi` is null — the screens say so rather than counting their rows.
 *   - **Actions** that are not a generic collection write: moving a car into a
 *     bay, walking a checklist, uploading a photo, recording tread, checking an
 *     item into storage, issuing and returning a loaner. Each reads or locks
 *     other rows server-side, so it is its own route.
 *
 *  Everything goes through `apiCall` — the same `request()`, bearer token and
 *  error envelope `data/repository.ts` uses for collections.
 */
import { API_URL, RepositoryError } from '@/data/repository'
import { apiCall } from '@/data/api-call'
import type {
  ChecklistAnswerRow,
  LoanerAgreementRow,
  PartWarrantyClaimRow,
  PartWarrantyRow,
  StoredItemRow,
  TyreMeasurementRow,
  VehicleChecklistRow,
  VehicleWalkaroundRow,
  WorkshopPhotoRow,
} from '@/data/repository'

/* ------------------------------------------------------------ report shapes */

export type BayOccupancy = 'free' | 'occupied' | 'blocked' | 'unknown'

export interface BayBoardEntry {
  id: string
  code: string
  name: string
  nameAr: string | null
  kind: string
  status: 'active' | 'blocked'
  occupancy: BayOccupancy
  blockedReason: string | null
  blockedSince: string | null
  job: {
    id: string
    code: string | null
    vehicle: string | null
    customer: string | null
    stage: string | null
    since: string | null
    service: string | null
    expectedMinutes: number | null
    /** Net minutes timed on the job, not time in the bay. Null: never timed. */
    workedMinutes: number | null
    timerRunning: boolean
    /** Open holds: `parts`, `approval`. */
    holds: string[]
  } | null
  technician: { id: string; name: string | null } | null
  /** The next booking naming this bay that is still to start today. */
  nextBooking: { startMinute: number; vehicle: string; customer: string } | null
}

/** `GET /workshop/bays/board`. `occupancyComplete` is false for a reader who
 *  sees only their own job cards — a bay with no visible job is then `unknown`,
 *  never `free`. `bayTimeTracked` is false: nothing records when a car entered. */
export interface BayBoard {
  bays: BayBoardEntry[]
  totals: { bays: number; free: number; occupied: number; blocked: number; unknown: number }
  occupancyComplete: boolean
  bayTimeTracked: boolean
}

export type TechnicianBoardState = 'working' | 'paused' | 'on_break' | 'available' | 'on_leave' | 'off'

/** One technician of `GET /workshop/technicians/board`. The shapes here mirror
 *  `packages/contract/src/entities/technician-board.ts`, which says what each
 *  figure counts. */
export interface TechnicianBoardRow {
  id: string
  name: string
  specialty: string | null
  /** Null when the reader may not see this person's job cards. */
  activeJobs: number | null
  /** Null when the reader may not see attendance. */
  state: TechnicianBoardState | null
  currentJob: { id: string; code: string; vehicle: string | null; workedMinutes: number } | null
  bay: { code: string; jobCode: string; vehicle: string | null } | null
  efficiencyBps: number | null
  needsCorrection: boolean
}

export interface TechnicianBoard {
  asOf: string
  timeZone: string
  weekStart: string
  technicians: TechnicianBoardRow[]
  /** Null when the reader may not see everyone's attendance. */
  totals: {
    technicians: number
    onShift: number
    onBreak: number
    onLeave: number | null
    needsCorrection: number
    today: { jobMinutes: number; clockedMinutes: number; utilisationBps: number | null }
    week: {
      billedMinutes: number
      clockedMinutes: number
      billedJobs: number
      billedJobsWithoutDuration: number
      billedToClockedBps: number | null
    }
  } | null
}

export interface UnassignedJob {
  id: string
  code: string
  customer: string | null
  vehicle: string | null
  service: string | null
  stage: string
  expectedMinutes: number | null
  bookedStartAt: string | null
  promisedAt: string | null
  waitingSince: string
  lateMinutes: number | null
}

/** `GET /workshop/unassigned-jobs`: the most urgent first, at most 50, while
 *  `total` and `late` count them all. `complete` is false for a reader who sees
 *  only their own job cards. */
export interface UnassignedJobs {
  total: number
  late: number
  jobs: UnassignedJob[]
  complete: boolean
}

export interface QcDecision {
  id: string
  jobId: string
  jobCode: string
  vehicle: string
  outcome: 'passed' | 'returned'
  reason: string | null
  actorId: string | null
  actorName: string | null
  actorRole: string | null
  at: string
  photos: number
}

/** `GET /workshop/qc/results` — QC gate decisions read from the audit trail. */
export interface QcResults {
  decisions: number
  passes: number
  returns: number
  jobsDecided: number
  passedFirstTime: number
  awaitingQc: number
  qcPhotos: number
  recent: QcDecision[]
  vision: { configured: boolean; transport: string; requires: string[]; state: string }
  defectScoreTracked: boolean
}

export interface QcPerson {
  id: string
  name: string | null
}

/** One QC decision of `GET /workshop/qc/summary` (the server's `QcCheck`). */
export interface QcCheck {
  id: string
  jobId: string
  jobCode: string
  vehicle: string
  result: 'passed' | 'returned'
  firstDecision: boolean
  reason: string | null
  inspector: (QcPerson & { role: string | null }) | null
  technician: QcPerson | null
  handedOverBy: QcPerson | null
  handedOverAt: string | null
  decidedAt: string
  /** Whole minutes from hand-over into QC to the decision; null with no hand-over recorded. */
  turnaroundMinutes: number | null
}

/** `GET /workshop/qc/summary` — one month of QC decisions in the org's time
 *  zone. `firstTimePassPercent` and `avgTurnaroundMinutes` are null when there
 *  is nothing to divide by; the screen shows that as no figure, never as 0. */
export interface QcSummary {
  period: { month: string; from: string; to: string; timeZone: string }
  checks: number
  passed: number
  returned: number
  firstDecisions: number
  passedFirstTime: number
  firstTimePassPercent: number | null
  avgTurnaroundMinutes: number | null
  turnaroundSampled: number
  awaitingQc: number
  recent: QcCheck[]
}

export interface VisionScore {
  photoId: string
  score: number | null
  defects: { kind: string; confidence: number }[]
  scoredAt: string
  mock: boolean
}

export interface ChecklistSummary {
  checklists: number
  completed: number
  inProgress: number
  completedClean: number
  /** Attention on some point and a failure on none. */
  completedWithAttention: number
  completedWithFailures: number
  failedItems: number
  templates: number
  activeTemplates: number
  /** One entry per template a checklist was started from. `mostSkipped` is the
   *  point answered "not applicable" most often in the last 12 months, and
   *  null until the server has enough of them to say so. */
  byTemplate: {
    templateId: string
    checklists: number
    mostSkipped: { key: string; skipped: number; answered: number } | null
  }[]
}

export interface WalkaroundSummary {
  walkarounds: number
  checkin: number
  checkout: number
  withDamage: number
  damageMarks: number
  photos: number
  sharingTracked: boolean
  reviewTracked: boolean
}

export interface ServiceTemplateSummary {
  templates: number
  active: number
  inactive: number
  withoutLines: number
  byCategory: { category: string | null; templates: number }[]
  usageTracked: boolean
}

export interface TyreSummary {
  sets: number
  setsByStatus: { status: string; sets: number }[]
  tyres: number
  measured: number
  neverMeasured: number
  belowLegalMinimum: number
  legalMinimumTenthsMm: number
  measurements: number
}

export interface StorageSummary {
  slots: number
  activeSlots: number
  occupiedSlots: number
  freeSlots: number
  stored: number
  storedVehicles: number
  storedTyreSets: number
  released: number
  accruedHalalas: number
  recordedFeesHalalas: number
  invoiced: boolean
}

export interface LoanerSummary {
  fleet: number
  available: number
  onLoan: number
  maintenance: number
  retired: number
  openAgreements: number
  overdue: number
  returned: number
  reservationsTracked: boolean
}

/* ------------------------------------------------------------ action inputs */

export interface ChecklistStart {
  templateId: string
  jobCardId?: string
  vehicleId?: string
  answers?: ChecklistAnswerRow[]
  complete?: boolean
}

export interface WalkaroundInput {
  jobCardId?: string
  vehicleId?: string
  kind: 'checkin' | 'checkout'
  odometerKm?: number
  fuelEighths?: number
  damage: { zone: string; kind: string; note?: string }[]
  notes?: string
  /** A supervisor's reason for recording a reading below the vehicle's highest
   *  earlier one (CC-04). The server refuses the reading without it. */
  odometerOverride?: { reason: string }
}

export interface StorageCheckIn {
  slotId: string
  kind: 'vehicle' | 'tyre_set'
  vehicleId?: string
  tyreSetId?: string
  dailyRateHalalas?: number
  notes?: string
}

export interface LoanerIssue {
  loanerId: string
  customerName: string
  customerId?: string
  jobCardId?: string
  dueAt: string
  notes?: string
}

export interface LoanerReturn {
  inMileageKm: number
  inFuelEighths: number
  notes?: string
}

/* ------------------------------------------------------------ transport */

function send<TResult>(method: 'GET' | 'POST' | 'PUT', path: string, body?: unknown, form?: FormData): Promise<TResult> {
  return apiCall<TResult>(method, path, { body: form ?? body })
}

function photoForm(file: File): FormData {
  const form = new FormData()
  form.append('file', file)
  return form
}

const captionQuery = (caption?: string) => (caption ? `?caption=${encodeURIComponent(caption)}` : '')

/* ── GL-07: part warranties ── */
/** `GET /part-warranty-settings`. `configured: false` — no row; photos are
 *  optional. */
export interface PartWarrantySettings {
  photosRequired: boolean
  configured: boolean
}

/** `POST /job-cards/:id/part-warranties`. The vehicle comes from the job card. */
export interface PartWarrantyInput {
  invoiceLineId?: string
  partNumber?: string
  partName?: string
  manufactureDate?: string
  warrantyStart: string
  warrantyEnd: string
  labourWarrantyEnd?: string
}

export interface PartWarrantyClaimInput {
  claimAgainst: 'supplier' | 'oem'
  supplierId?: string
  oemName?: string
  reason: string
  claimedHalalas?: number
}

export interface PartWarrantyClaimMove {
  to: PartWarrantyClaimRow['status']
  settlementKind?: 'replacement' | 'credit' | 'refund'
  recoveredHalalas?: number
  notes?: string
}
/* ── end GL-07 ── */

export interface OpsApi {
  bayBoard(): Promise<BayBoard>
  technicianBoard(): Promise<TechnicianBoard>
  unassignedJobs(): Promise<UnassignedJobs>
  assignBay(jobId: string, bayId: string | null): Promise<unknown>
  qcResults(): Promise<QcResults>
  qcSummary(): Promise<QcSummary>
  uploadQcPhoto(jobId: string, file: File, caption?: string): Promise<WorkshopPhotoRow>
  visionScore(photoId: string): Promise<VisionScore>
  checklistSummary(): Promise<ChecklistSummary>
  startChecklist(input: ChecklistStart): Promise<VehicleChecklistRow>
  answerChecklist(id: string, answers: ChecklistAnswerRow[], complete: boolean): Promise<VehicleChecklistRow>
  uploadChecklistPhoto(id: string, itemKey: string, file: File): Promise<WorkshopPhotoRow>
  walkaroundSummary(): Promise<WalkaroundSummary>
  recordWalkaround(input: WalkaroundInput): Promise<VehicleWalkaroundRow>
  uploadWalkaroundPhoto(id: string, file: File, caption?: string): Promise<WorkshopPhotoRow>
  serviceTemplateSummary(): Promise<ServiceTemplateSummary>
  tyreSummary(): Promise<TyreSummary>
  measureTyre(tyreId: string, treadTenthsMm: number, pressureKpa?: number): Promise<TyreMeasurementRow>
  storageSummary(): Promise<StorageSummary>
  checkIn(input: StorageCheckIn): Promise<StoredItemRow>
  release(itemId: string): Promise<StoredItemRow>
  loanerSummary(): Promise<LoanerSummary>
  issueLoaner(input: LoanerIssue): Promise<LoanerAgreementRow>
  returnLoaner(agreementId: string, input: LoanerReturn): Promise<LoanerAgreementRow>
  partWarrantySettings(): Promise<PartWarrantySettings>
  createPartWarranty(jobCardId: string, input: PartWarrantyInput): Promise<PartWarrantyRow>
  uploadPartPhoto(partWarrantyId: string, kind: 'new' | 'old', file: File): Promise<WorkshopPhotoRow>
  closePartWarranty(partWarrantyId: string): Promise<PartWarrantyRow>
  raisePartWarrantyClaim(partWarrantyId: string, input: PartWarrantyClaimInput): Promise<PartWarrantyClaimRow>
  movePartWarrantyClaim(claimId: string, move: PartWarrantyClaimMove): Promise<PartWarrantyClaimRow>
}

export function createOpsApi(): OpsApi {
  const id = encodeURIComponent
  return {
    bayBoard: () => send('GET', 'workshop/bays/board'),
    technicianBoard: () => send('GET', 'workshop/technicians/board'),
    unassignedJobs: () => send('GET', 'workshop/unassigned-jobs'),
    assignBay: (jobId, bayId) => send('PUT', `jobs/${id(jobId)}/bay`, { bayId }),
    qcResults: () => send('GET', 'workshop/qc/results'),
    qcSummary: () => send('GET', 'workshop/qc/summary'),
    uploadQcPhoto: (jobId, file, caption) =>
      send('POST', `workshop/qc/${id(jobId)}/photos${captionQuery(caption)}`, undefined, photoForm(file)),
    visionScore: (photoId) => send('POST', `workshop/qc/photos/${id(photoId)}/vision-score`, {}),
    checklistSummary: () => send('GET', 'workshop/checklists/summary'),
    startChecklist: (input) => send('POST', 'vehicle-checklists', input),
    answerChecklist: (checklistId, answers, complete) =>
      send('POST', `vehicle-checklists/${id(checklistId)}/answers`, { answers, complete }),
    uploadChecklistPhoto: (checklistId, itemKey, file) =>
      send('POST', `vehicle-checklists/${id(checklistId)}/photos?item=${id(itemKey)}`, undefined, photoForm(file)),
    walkaroundSummary: () => send('GET', 'workshop/walkarounds/summary'),
    recordWalkaround: (input) => send('POST', 'vehicle-walkarounds', input),
    uploadWalkaroundPhoto: (walkaroundId, file, caption) =>
      send('POST', `vehicle-walkarounds/${id(walkaroundId)}/photos${captionQuery(caption)}`, undefined, photoForm(file)),
    serviceTemplateSummary: () => send('GET', 'workshop/service-templates/summary'),
    tyreSummary: () => send('GET', 'vehicles/tyres/summary'),
    measureTyre: (tyreId, treadTenthsMm, pressureKpa) =>
      send('POST', `tyres/${id(tyreId)}/measurements`, {
        treadTenthsMm,
        ...(pressureKpa === undefined ? {} : { pressureKpa }),
      }),
    storageSummary: () => send('GET', 'vehicle-storage/summary'),
    checkIn: (input) => send('POST', 'vehicle-storage/items', input),
    release: (itemId) => send('POST', `vehicle-storage/items/${id(itemId)}/release`, {}),
    loanerSummary: () => send('GET', 'loaners/summary'),
    issueLoaner: (input) => send('POST', 'loaners/agreements', input),
    returnLoaner: (agreementId, input) => send('POST', `loaners/agreements/${id(agreementId)}/return`, input),
    partWarrantySettings: () => send('GET', 'part-warranty-settings'),
    createPartWarranty: (jobCardId, input) => send('POST', `job-cards/${id(jobCardId)}/part-warranties`, input),
    uploadPartPhoto: (partWarrantyId, kind, file) =>
      send('POST', `part-warranties/${id(partWarrantyId)}/photos?kind=${kind}`, undefined, photoForm(file)),
    closePartWarranty: (partWarrantyId) => send('POST', `part-warranties/${id(partWarrantyId)}/close`, {}),
    raisePartWarrantyClaim: (partWarrantyId, input) => send('POST', `part-warranties/${id(partWarrantyId)}/claims`, input),
    movePartWarrantyClaim: (claimId, move) => send('POST', `part-warranty-claims/${id(claimId)}/transition`, move),
  }
}

/** Live only. Null on the fixture build and deliberately with no mock: every
 *  figure here is a server count, and every action a server-side rule. */
export const opsApi: OpsApi | null = API_URL ? createOpsApi() : null

/** A fixture-build refusal for an action, so a button never pretends a write
 *  happened. Its code is `unsupported`, which `useOpsAction` says as "Needs the
 *  live server"; the message is plain words too, never a build variable, in
 *  case a caller shows it. */
export function liveOnly(): RepositoryError {
  return new RepositoryError('unsupported', 'Needs the live server')
}

/** Tenths of a millimetre → `"7.2 mm"`. */
export function treadMm(tenths: number | null | undefined): string {
  if (tenths === null || tenths === undefined) return '—'
  return `${(tenths / 10).toFixed(1)} mm`
}

/** Eighths of a tank → `"3/8"`. */
export function fuelLabel(eighths: number | null | undefined): string {
  if (eighths === null || eighths === undefined) return '—'
  return `${eighths}/8`
}
