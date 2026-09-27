/** Vehicle & mobility services (BLK-013 wave 2, pack AD) — Loaner Vehicles,
 *  Towing Assistance, Towing Services, Vehicle Storage, Tire Management,
 *  Vehicle Health Monitoring and VIN Decoder, which rendered an honest GAP
 *  state because nothing recorded any of this.
 *
 *  The discipline is the compliance registers' (`./compliance.ts`):
 *
 *  - **A lifecycle is a table.** Loaner vehicles, loans, tow requests, storage
 *    records and tires each carry an explicit `*_TRANSITIONS` map below;
 *    `server/src/mobility-writers.ts` refuses any move it does not list (422
 *    `rule_violated`), and the screens' buttons read the same map.
 *  - **A record starts at the start.** No create schema accepts `status`.
 *  - **Transition timestamps and names are derived, never posted.** A loan's
 *    `outAt`/`returnedAt` and who recorded each hand-over, a tow's
 *    `dispatchedAt`/`enRouteAt`/`deliveredAt`, a storage record's
 *    `releasedOn`, a tire's `removedOn` — all written by the server from the
 *    move itself. What a *person* reads off the car — the odometer and the
 *    fuel gauge at hand-over, a tread depth — is recorded, and required by the
 *    move that needs it.
 *  - **Availability, overdue, days stored, tire age and tread state are
 *    derived on read**, never stored.
 *  - **Nothing is invented.** No tow ETA, no GPS position, no tow price, no
 *    health score. A storage fee rate, the free-storage period and the tread
 *    thresholds are organization decisions — `ORG_DECISIONS` keys with no
 *    default (D-120…D-123) — and until they are set the screens say so.
 */
import { z } from 'zod'
import { isoDate, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'
import { transitionAllowed, type TransitionTable } from './compliance'

/* ========================================================== loaner vehicles */

/** The loaner itself. `available` / `on loan` / `reserved` are *not* here:
 *  they are derived from the loans, so they cannot disagree with them. */
export const loanerVehicleStatus = z.enum(['active', 'out_of_service', 'retired'])
export type LoanerVehicleStatus = z.infer<typeof loanerVehicleStatus>

export const LOANER_VEHICLE_TRANSITIONS: TransitionTable<LoanerVehicleStatus> = {
  active: ['out_of_service', 'retired'],
  out_of_service: ['active', 'retired'],
  retired: [],
}

export const canTransitionLoanerVehicle = (from: LoanerVehicleStatus, to: LoanerVehicleStatus) =>
  transitionAllowed(LOANER_VEHICLE_TRANSITIONS, from, to)

export const loanerVehicleCreate = z.object({
  plate: z.string().trim().min(3).max(16),
  makeModel: nonEmpty.max(160),
  vin: z
    .string()
    .transform((v) => v.replace(/[\s-]/g, '').toUpperCase())
    .pipe(z.string().regex(/^[A-HJ-NPR-Z0-9]{17}$/, 'not a VIN'))
    .optional(),
  color: z.string().max(40).optional(),
  notes: z.string().max(2000).optional(),
})
export type LoanerVehicleCreate = z.infer<typeof loanerVehicleCreate>

export const loanerVehicleUpdate = loanerVehicleCreate.partial().extend({
  status: loanerVehicleStatus.optional(),
})
export type LoanerVehicleUpdate = z.infer<typeof loanerVehicleUpdate>

export const loanerVehicleRow = appRow({
  /** `LNR-7K3QX9`. */
  id: z.string(),
  code: z.string(),
  plate: z.string(),
  makeModel: z.string(),
  vin: z.string().nullable(),
  color: z.string().nullable(),
  status: loanerVehicleStatus,
  notes: z.string().nullable(),
})
export type LoanerVehicleRow = z.infer<typeof loanerVehicleRow>

/* ============================================================== loans */

/** Reserved for a customer, handed over (`out`), and returned — or cancelled
 *  before it ever left. Both ends are final: a second loan is a new agreement,
 *  so the register keeps each hand-over's readings. */
export const loanerLoanStatus = z.enum(['reserved', 'out', 'returned', 'cancelled'])
export type LoanerLoanStatus = z.infer<typeof loanerLoanStatus>

export const LOANER_LOAN_TRANSITIONS: TransitionTable<LoanerLoanStatus> = {
  reserved: ['out', 'cancelled'],
  out: ['returned'],
  returned: [],
  cancelled: [],
}

export const canTransitionLoanerLoan = (from: LoanerLoanStatus, to: LoanerLoanStatus) =>
  transitionAllowed(LOANER_LOAN_TRANSITIONS, from, to)

/** A loan is "active" — holding its loaner — while reserved or out. The
 *  database allows one active loan per loaner (a partial unique index). */
export const ACTIVE_LOAN_STATUSES: readonly LoanerLoanStatus[] = ['reserved', 'out']

/** Odometer in whole kilometres, as read off the dashboard. */
const odometerKm = z.number().int().min(0).max(10_000_000)
/** The fuel gauge in eighths: 0 empty … 8 full — what a person can read off a
 *  needle, and nothing finer. */
export const fuelEighths = z.number().int().min(0).max(8)

export const loanerLoanCreate = z.object({
  loanerVehicleId: ulid,
  /** One of this tenant's customers; their name is read from the row. */
  customerId: ulid,
  /** The job card the customer's own car is on, by the code the board shows. */
  jobCardCode: z.string().max(32).optional(),
  /** When the loaner is due back. Optional: without one it is never overdue. */
  dueBackOn: isoDate.optional(),
  notes: z.string().max(2000).optional(),
})
export type LoanerLoanCreate = z.infer<typeof loanerLoanCreate>

/** The loaner and the customer are fixed at reservation — a different car or
 *  a different customer is a different loan. The readings are accepted only
 *  with the move that records them (`out` / `returned`). */
export const loanerLoanUpdate = z.object({
  status: loanerLoanStatus.optional(),
  jobCardCode: z.string().max(32).nullable().optional(),
  dueBackOn: isoDate.nullable().optional(),
  notes: z.string().max(2000).optional(),
  outOdometerKm: odometerKm.optional(),
  outFuelEighths: fuelEighths.optional(),
  returnOdometerKm: odometerKm.optional(),
  returnFuelEighths: fuelEighths.optional(),
})
export type LoanerLoanUpdate = z.infer<typeof loanerLoanUpdate>

export const loanerLoanRow = appRow({
  /** `LNL-7K3QX9`. */
  id: z.string(),
  code: z.string(),
  loanerVehicleId: z.string(),
  loanerPlate: z.string(),
  customerId: z.string(),
  customerName: z.string(),
  jobCardId: z.string().nullable(),
  jobCardCode: z.string().nullable(),
  status: loanerLoanStatus,
  dueBackOn: z.string().nullable(),
  /** Derived on read: out, and the due-back date has passed. */
  overdue: z.boolean(),
  outAt: z.string().nullable(),
  outOdometerKm: z.number().int().nullable(),
  outFuelEighths: z.number().int().nullable(),
  outRecordedByName: z.string().nullable(),
  returnedAt: z.string().nullable(),
  returnOdometerKm: z.number().int().nullable(),
  returnFuelEighths: z.number().int().nullable(),
  returnRecordedByName: z.string().nullable(),
  /** Derived: kilometres driven on the loan, once returned. */
  distanceKm: z.number().int().nullable(),
  cancelledAt: z.string().nullable(),
  notes: z.string().nullable(),
})
export type LoanerLoanRow = z.infer<typeof loanerLoanRow>

/** What `GET /loaners/status` derives for each loaner. */
export const loanerAvailability = z.enum(['available', 'reserved', 'on_loan', 'out_of_service', 'retired'])
export type LoanerAvailability = z.infer<typeof loanerAvailability>

export interface LoanerStatusRow {
  loanerVehicleId: string
  code: string
  plate: string
  makeModel: string
  status: LoanerVehicleStatus
  availability: LoanerAvailability
  /** The active loan holding it, when there is one. */
  loan: {
    loanId: string
    code: string
    status: LoanerLoanStatus
    customerName: string
    jobCardCode: string | null
    dueBackOn: string | null
    overdue: boolean
    outAt: string | null
  } | null
}

export interface LoanerStatus {
  today: string
  counts: {
    fleet: number
    available: number
    reserved: number
    onLoan: number
    outOfService: number
    retired: number
    overdue: number
  }
  rows: LoanerStatusRow[]
}

/* ================================================================ towing */

/** The operators the workshop calls. A directory, not a price list: nothing
 *  here records a rate or a response time. */
export const towProviderCreate = z.object({
  name: nonEmpty.max(200),
  phone: z.string().max(32).optional(),
  serviceArea: z.string().max(200).optional(),
  notes: z.string().max(2000).optional(),
})
export type TowProviderCreate = z.infer<typeof towProviderCreate>

export const towProviderUpdate = towProviderCreate.partial().extend({
  active: z.boolean().optional(),
})
export type TowProviderUpdate = z.infer<typeof towProviderUpdate>

export const towProviderRow = appRow({
  name: z.string(),
  phone: z.string().nullable(),
  serviceArea: z.string().nullable(),
  active: z.boolean(),
  notes: z.string().nullable(),
})
export type TowProviderRow = z.infer<typeof towProviderRow>

/** Requested, dispatched to an operator, en route to the workshop, delivered
 *  — or cancelled at any point before delivery. */
export const towRequestStatus = z.enum(['requested', 'dispatched', 'en_route', 'delivered', 'cancelled'])
export type TowRequestStatus = z.infer<typeof towRequestStatus>

export const TOW_REQUEST_TRANSITIONS: TransitionTable<TowRequestStatus> = {
  requested: ['dispatched', 'cancelled'],
  dispatched: ['en_route', 'cancelled'],
  en_route: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
}

export const canTransitionTowRequest = (from: TowRequestStatus, to: TowRequestStatus) =>
  transitionAllowed(TOW_REQUEST_TRANSITIONS, from, to)

export const ACTIVE_TOW_STATUSES: readonly TowRequestStatus[] = ['requested', 'dispatched', 'en_route']

export const towRequestCreate = z.object({
  /** One of this tenant's customers, when the caller is one; their name is
   *  read from the row. Otherwise `contactName` is who called. */
  customerId: ulid.optional(),
  contactName: z.string().max(200).optional(),
  contactPhone: z.string().max(32).optional(),
  /** One of this tenant's vehicles, when it is on file; its label and plate
   *  are read from the row. Otherwise `vehicleLabel` describes it. */
  vehicleId: ulid.optional(),
  vehicleLabel: z.string().max(160).optional(),
  plate: z.string().max(16).optional(),
  /** Where the car is, as the caller describes it. Text: no GPS is recorded. */
  pickupLocation: nonEmpty.max(500),
  /** The branch it is to be delivered to — one of this organization's. */
  destinationBranchId: z.string().min(1).max(26),
  /** One of the tow-provider directory's rows; its name is read from it. */
  providerId: ulid.optional(),
  /** The operator's own job or booking reference, when they give one. */
  providerRef: z.string().max(120).optional(),
  notes: z.string().max(2000).optional(),
})
export type TowRequestCreate = z.infer<typeof towRequestCreate>

/** Who and what is fixed at the request; the operator and the reference may be
 *  recorded or corrected until delivery. */
export const towRequestUpdate = z.object({
  status: towRequestStatus.optional(),
  providerId: ulid.nullable().optional(),
  providerRef: z.string().max(120).nullable().optional(),
  pickupLocation: nonEmpty.max(500).optional(),
  notes: z.string().max(2000).optional(),
})
export type TowRequestUpdate = z.infer<typeof towRequestUpdate>

export const towRequestRow = appRow({
  /** `TOW-7K3QX9`. */
  id: z.string(),
  code: z.string(),
  customerId: z.string().nullable(),
  customerName: z.string(),
  contactPhone: z.string().nullable(),
  vehicleId: z.string().nullable(),
  vehicleLabel: z.string(),
  plate: z.string().nullable(),
  pickupLocation: z.string(),
  destinationBranchId: z.string(),
  destinationBranchName: z.string(),
  providerId: z.string().nullable(),
  providerName: z.string().nullable(),
  providerRef: z.string().nullable(),
  status: towRequestStatus,
  /** When it was requested: the row's creation. */
  requestedAt: z.string(),
  dispatchedAt: z.string().nullable(),
  enRouteAt: z.string().nullable(),
  deliveredAt: z.string().nullable(),
  cancelledAt: z.string().nullable(),
  notes: z.string().nullable(),
})
export type TowRequestRow = z.infer<typeof towRequestRow>

export interface TowingSummary {
  today: string
  /** `YYYY-MM`, UTC. */
  month: string
  counts: {
    active: number
    requested: number
    dispatched: number
    enRoute: number
    deliveredToday: number
    deliveredThisMonth: number
    cancelledThisMonth: number
  }
  /** Mean minutes from request to recorded delivery, over this month's
   *  deliveries; null when there were none. Measured from recorded status
   *  changes, not from any tracking feed. */
  avgRequestToDeliveredMinutes: number | null
  deliveredSample: number
  /** No ETA or GPS position is recorded, so neither "delayed" nor a live
   *  position can be derived. */
  etaTracked: false
}

/* ======================================================== vehicle storage */

/** Why a vehicle is being held — a classification a person picks. */
export const storageReason = z.enum([
  'awaiting_parts',
  'awaiting_approval',
  'awaiting_collection',
  'insurance_hold',
  'customer_request',
  'other',
])
export type StorageReason = z.infer<typeof storageReason>

export const storageStatus = z.enum(['stored', 'released'])
export type StorageStatus = z.infer<typeof storageStatus>

export const STORAGE_TRANSITIONS: TransitionTable<StorageStatus> = {
  stored: ['released'],
  released: [],
}

export const canTransitionStorage = (from: StorageStatus, to: StorageStatus) =>
  transitionAllowed(STORAGE_TRANSITIONS, from, to)

export const vehicleStorageCreate = z.object({
  /** One of this tenant's vehicles; plate, label and owner are read from it. */
  vehicleId: ulid,
  /** The bay, row or slot it is parked in, as the yard names it. */
  slotCode: z.string().trim().min(1).max(32).optional(),
  reason: storageReason,
  /** The day it went into storage. Not in the future; today when omitted. */
  storedOn: isoDate.optional(),
  notes: z.string().max(2000).optional(),
})
export type VehicleStorageCreate = z.infer<typeof vehicleStorageCreate>

export const vehicleStorageUpdate = z.object({
  status: storageStatus.optional(),
  slotCode: z.string().trim().min(1).max(32).nullable().optional(),
  reason: storageReason.optional(),
  notes: z.string().max(2000).optional(),
})
export type VehicleStorageUpdate = z.infer<typeof vehicleStorageUpdate>

export const vehicleStorageRow = appRow({
  /** `STG-7K3QX9`. */
  id: z.string(),
  code: z.string(),
  vehicleId: z.string(),
  plate: z.string(),
  vehicleLabel: z.string(),
  ownerName: z.string().nullable(),
  slotCode: z.string().nullable(),
  reason: storageReason,
  status: storageStatus,
  storedOn: z.string(),
  releasedOn: z.string().nullable(),
  /** Derived: calendar days from `storedOn` to `releasedOn`, or to today while
   *  still stored. A vehicle in and out on the same day is 0. */
  daysStored: z.number().int(),
  notes: z.string().nullable(),
})
export type VehicleStorageRow = z.infer<typeof vehicleStorageRow>

export interface StorageSummaryRow {
  storageId: string
  code: string
  plate: string
  vehicleLabel: string
  ownerName: string | null
  slotCode: string | null
  reason: StorageReason
  storedOn: string
  daysStored: number
  /** Days beyond the free period (D-121); null while it is not configured. */
  chargeableDays: number | null
  /** `chargeableDays × daily rate` (D-120), in halalas; null while either
   *  setting is not configured. Accrued, not invoiced. */
  accruedFeeHalalas: number | null
}

export interface StorageSummary {
  today: string
  config: {
    dailyFeeHalalas: number | null
    freeDays: number | null
    decisions: { dailyFee: string; freeDays: string }
  }
  counts: {
    stored: number
    chargeable: number | null
    releasedThisMonth: number
  }
  /** Sum of `accruedFeeHalalas` over every vehicle stored now; null while not
   *  configured. */
  accruedFeeHalalas: number | null
  /** Every vehicle currently stored, longest first. */
  rows: StorageSummaryRow[]
}

/* ================================================================== tires */

export const tirePosition = z.enum(['front_left', 'front_right', 'rear_left', 'rear_right', 'spare', 'other'])
export type TirePosition = z.infer<typeof tirePosition>

/** On the car, in (seasonal) storage, or removed for good. */
export const tireStatus = z.enum(['fitted', 'stored', 'removed'])
export type TireStatus = z.infer<typeof tireStatus>

export const TIRE_TRANSITIONS: TransitionTable<TireStatus> = {
  fitted: ['stored', 'removed'],
  stored: ['fitted', 'removed'],
  removed: [],
}

export const canTransitionTire = (from: TireStatus, to: TireStatus) => transitionAllowed(TIRE_TRANSITIONS, from, to)

/** The last four digits of a DOT Tire Identification Number: week (01–53) and
 *  two-digit year of manufacture, e.g. `2423` = week 24 of 2023. */
export const dotWeekYear = z.string().regex(/^(0[1-9]|[1-4][0-9]|5[0-3])[0-9]{2}$/, 'expected WWYY, e.g. 2423')

export const tireRecordCreate = z.object({
  /** One of this tenant's vehicles; its plate is read from it. */
  vehicleId: ulid,
  position: tirePosition,
  brand: nonEmpty.max(80),
  /** As moulded on the sidewall, e.g. `225/45R17`. */
  size: nonEmpty.max(32),
  /** The full DOT/TIN as read off the sidewall, when recorded. */
  dotCode: z.string().max(24).optional(),
  dotWeekYear: dotWeekYear.optional(),
  /** The day it was fitted. Not in the future. */
  fittedOn: isoDate,
  fittedOdometerKm: z.number().int().min(0).max(10_000_000).optional(),
  notes: z.string().max(2000).optional(),
})
export type TireRecordCreate = z.infer<typeof tireRecordCreate>

/** The vehicle is fixed; a tire moved to another car is removed and recorded
 *  again there. */
export const tireRecordUpdate = tireRecordCreate.partial().omit({ vehicleId: true }).extend({
  status: tireStatus.optional(),
  removalReason: z.string().max(200).optional(),
})
export type TireRecordUpdate = z.infer<typeof tireRecordUpdate>

export const tireRecordRow = appRow({
  vehicleId: z.string(),
  plate: z.string(),
  position: tirePosition,
  brand: z.string(),
  size: z.string(),
  dotCode: z.string().nullable(),
  dotWeekYear: z.string().nullable(),
  /** Derived from `dotWeekYear`: the Monday of that ISO week. */
  manufacturedOn: z.string().nullable(),
  fittedOn: z.string(),
  fittedOdometerKm: z.number().int().nullable(),
  status: tireStatus,
  removedOn: z.string().nullable(),
  removalReason: z.string().nullable(),
  notes: z.string().nullable(),
})
export type TireRecordRow = z.infer<typeof tireRecordRow>

export const tireTreadReadingCreate = z.object({
  tireId: ulid,
  /** The day it was measured. Not in the future. */
  measuredOn: isoDate,
  /** Tread depth in tenths of a millimetre, as read off a gauge: 1.6 mm = 16. */
  depthTenthsMm: z.number().int().min(0).max(300),
  odometerKm: z.number().int().min(0).max(10_000_000).optional(),
  notes: z.string().max(2000).optional(),
})
export type TireTreadReadingCreate = z.infer<typeof tireTreadReadingCreate>

/** A reading is a measurement on a day; which tire it was is not edited. */
export const tireTreadReadingUpdate = tireTreadReadingCreate.partial().omit({ tireId: true })
export type TireTreadReadingUpdate = z.infer<typeof tireTreadReadingUpdate>

export const tireTreadReadingRow = appRow({
  tireId: z.string(),
  measuredOn: z.string(),
  depthTenthsMm: z.number().int(),
  odometerKm: z.number().int().nullable(),
  measuredByName: z.string().nullable(),
  notes: z.string().nullable(),
})
export type TireTreadReadingRow = z.infer<typeof tireTreadReadingRow>

/** What `GET /tires/status` derives from a tire's latest reading and the
 *  organization's thresholds (D-122, D-123). `not_configured` when a reading
 *  exists but the legal minimum has not been set. */
export const treadState = z.enum(['below_legal', 'replace_soon', 'ok', 'no_reading', 'not_configured'])
export type TreadState = z.infer<typeof treadState>

export interface TireStatusRow {
  tireId: string
  vehicleId: string
  plate: string
  position: TirePosition
  brand: string
  size: string
  status: TireStatus
  dotWeekYear: string | null
  manufacturedOn: string | null
  /** Whole months since `manufacturedOn`; null without a DOT week-year. */
  ageMonths: number | null
  fittedOn: string
  latestDepthTenthsMm: number | null
  latestMeasuredOn: string | null
  readings: number
  treadState: TreadState
}

export interface TireStatusReport {
  today: string
  config: {
    legalMinTenthsMm: number | null
    replaceSoonTenthsMm: number | null
    decisions: { legalMin: string; replaceSoon: string }
  }
  counts: {
    tracked: number
    fitted: number
    stored: number
    belowLegal: number | null
    replaceSoon: number | null
    noReading: number
  }
  /** Every tire that is fitted or stored — removed tires are history. */
  rows: TireStatusRow[]
  /** No rotation interval is recorded, so "due for rotation" is not derived. */
  rotationTracked: false
}

/** The Monday of ISO week `WW` of `20YY`, as `YYYY-MM-DD`. DOT week-years are
 *  four digits from 2000 on; a three-digit pre-2000 code is not accepted. */
export function dotManufactureDate(weekYear: string): string | null {
  if (!/^(0[1-9]|[1-4][0-9]|5[0-3])[0-9]{2}$/.test(weekYear)) return null
  const week = Number(weekYear.slice(0, 2))
  const year = 2000 + Number(weekYear.slice(2))
  /* ISO week 1 is the week containing 4 January. */
  const jan4 = Date.UTC(year, 0, 4)
  const jan4Weekday = (new Date(jan4).getUTCDay() + 6) % 7 // Monday = 0
  const week1Monday = jan4 - jan4Weekday * 86_400_000
  return new Date(week1Monday + (week - 1) * 7 * 86_400_000).toISOString().slice(0, 10)
}

/* ============================================= vehicle health (read model) */

export const inspectionSeverityLadder = ['ok', 'monitor', 'attention', 'urgent', 'unsafe'] as const

export interface VehicleHealthRow {
  vehicleId: string
  plate: string
  makeModel: string
  ownerName: string | null
  /** Recorded service history: job cards on this vehicle. */
  jobs: { total: number; open: number; lastAt: string | null } | null
  /** The findings recorded on the most recent job card that has any. */
  latestInspection: {
    jobCardCode: string
    recordedAt: string
    counts: Record<(typeof inspectionSeverityLadder)[number], number>
  } | null
  /** Uncleared, non-mock DTC readings on OBD devices currently recorded as
   *  connected to this vehicle (matched by plate or VIN). */
  dtc: { devices: number; activeCodes: string[] } | null
  /** Fitted tires whose latest reading is below each configured threshold. */
  tires: { fitted: number; belowLegal: number | null; replaceSoon: number | null } | null
  /** True when any recorded signal needs attention: an `urgent` or `unsafe`
   *  finding, an active DTC, or a fitted tire below the legal minimum. */
  flagged: boolean
}

export interface VehicleHealth {
  today: string
  /** False when the caller lacks `jobcards:v`: job, inspection and DTC
   *  signals are withheld, not zero. */
  workshopSignals: boolean
  counts: {
    vehicles: number
    flagged: number
    withUrgentFindings: number | null
    withActiveDtc: number | null
    withTireBelowLegal: number | null
    neverInspected: number | null
  }
  /** Flagged vehicles first, at most `limit`; `counts` cover every vehicle. */
  rows: VehicleHealthRow[]
  limit: number
  /** No score is computed: the screen shows the recorded signals. */
  scoreComputed: false
}

/* ========================================================= VIN lookup */

export interface VinLookupMatch {
  vehicleId: string
  plate: string
  makeModel: string
  ownerName: string | null
  mileageKm: number
}

export interface VinLookup {
  normalized: string
  matches: VinLookupMatch[]
}
