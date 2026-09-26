/** The vehicle & mobility registers as the API presents them (BLK-013 wave 2,
 *  pack AD) — loaners and loans, tow operators and requests, vehicle storage,
 *  tires and tread readings — and the six read models behind them.
 *
 *  Declared here rather than in `repository.ts` so the shapes read as one
 *  piece. The data layer does not depend on `@salis/contract` (see
 *  `useCollection.ts`), so these mirror
 *  `packages/contract/src/entities/mobility.ts` by hand, and
 *  `server/tests/mobility-services.test.ts` pins the wire shape they mirror.
 *  The transition tables themselves are not copied: the screens import them
 *  from the contract, so the buttons and the server read one table.
 *
 *  Derived fields (`overdue`, `daysStored`, `distanceKm`, `manufacturedOn`)
 *  are computed by the server on every read. A row a demo build created
 *  locally does not carry them, so each is optional and a screen treats its
 *  absence as "not derived", never as `false` or zero. */

export interface MobilityMeta {
  _id?: string
  _version?: number
  _createdAt?: string
  _updatedAt?: string
}

/* ---------------------------------------------------------------- loaners */

export type LoanerVehicleStatus = 'active' | 'out_of_service' | 'retired'

export interface LoanerVehicleRow extends MobilityMeta {
  id: string
  code: string
  plate: string
  makeModel: string
  vin: string | null
  color: string | null
  status: LoanerVehicleStatus
  notes: string | null
}

export type LoanerLoanStatus = 'reserved' | 'out' | 'returned' | 'cancelled'

export interface LoanerLoanRow extends MobilityMeta {
  id: string
  code: string
  loanerVehicleId: string
  loanerPlate: string
  customerId: string
  customerName: string
  jobCardId: string | null
  jobCardCode: string | null
  status: LoanerLoanStatus
  dueBackOn: string | null
  overdue?: boolean
  outAt: string | null
  outOdometerKm: number | null
  outFuelEighths: number | null
  outRecordedByName: string | null
  returnedAt: string | null
  returnOdometerKm: number | null
  returnFuelEighths: number | null
  returnRecordedByName: string | null
  distanceKm?: number | null
  cancelledAt: string | null
  notes: string | null
}

export type LoanerAvailability = 'available' | 'reserved' | 'on_loan' | 'out_of_service' | 'retired'

export interface LoanerStatusRow {
  loanerVehicleId: string
  code: string
  plate: string
  makeModel: string
  status: LoanerVehicleStatus
  availability: LoanerAvailability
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

/* ----------------------------------------------------------------- towing */

export interface TowProviderRow extends MobilityMeta {
  name: string
  phone: string | null
  serviceArea: string | null
  active: boolean
  notes: string | null
}

export type TowRequestStatus = 'requested' | 'dispatched' | 'en_route' | 'delivered' | 'cancelled'

export interface TowRequestRow extends MobilityMeta {
  id: string
  code: string
  customerId: string | null
  customerName: string
  contactPhone: string | null
  vehicleId: string | null
  vehicleLabel: string
  plate: string | null
  pickupLocation: string
  destinationBranchId: string
  destinationBranchName: string
  providerId: string | null
  providerName: string | null
  providerRef: string | null
  status: TowRequestStatus
  requestedAt?: string
  dispatchedAt: string | null
  enRouteAt: string | null
  deliveredAt: string | null
  cancelledAt: string | null
  notes: string | null
}

export interface TowingSummary {
  today: string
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
  avgRequestToDeliveredMinutes: number | null
  deliveredSample: number
  etaTracked: false
}

/* ---------------------------------------------------------------- storage */

export type StorageReason =
  | 'awaiting_parts'
  | 'awaiting_approval'
  | 'awaiting_collection'
  | 'insurance_hold'
  | 'customer_request'
  | 'other'

export type StorageStatus = 'stored' | 'released'

export interface VehicleStorageRow extends MobilityMeta {
  id: string
  code: string
  vehicleId: string
  plate: string
  vehicleLabel: string
  ownerName: string | null
  slotCode: string | null
  reason: StorageReason
  status: StorageStatus
  storedOn: string
  releasedOn: string | null
  daysStored?: number
  notes: string | null
}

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
  chargeableDays: number | null
  accruedFeeHalalas: number | null
}

export interface StorageSummary {
  today: string
  config: {
    dailyFeeHalalas: number | null
    freeDays: number | null
    decisions: { dailyFee: string; freeDays: string }
  }
  counts: { stored: number; chargeable: number | null; releasedThisMonth: number }
  accruedFeeHalalas: number | null
  rows: StorageSummaryRow[]
}

/* ------------------------------------------------------------------ tires */

export type TirePosition = 'front_left' | 'front_right' | 'rear_left' | 'rear_right' | 'spare' | 'other'
export type TireStatus = 'fitted' | 'stored' | 'removed'

export interface TireRecordRow extends MobilityMeta {
  vehicleId: string
  plate: string
  position: TirePosition
  brand: string
  size: string
  dotCode: string | null
  dotWeekYear: string | null
  manufacturedOn?: string | null
  fittedOn: string
  fittedOdometerKm: number | null
  status: TireStatus
  removedOn: string | null
  removalReason: string | null
  notes: string | null
}

export interface TireTreadReadingRow extends MobilityMeta {
  tireId: string
  measuredOn: string
  depthTenthsMm: number
  odometerKm: number | null
  measuredByName: string | null
  notes: string | null
}

export type TreadState = 'below_legal' | 'replace_soon' | 'ok' | 'no_reading' | 'not_configured'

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
  rows: TireStatusRow[]
  rotationTracked: false
}

/* --------------------------------------------------------- vehicle health */

export type InspectionSeverity = 'ok' | 'monitor' | 'attention' | 'urgent' | 'unsafe'

export interface VehicleHealthRow {
  vehicleId: string
  plate: string
  makeModel: string
  ownerName: string | null
  jobs: { total: number; open: number; lastAt: string | null } | null
  latestInspection: {
    jobCardCode: string
    recordedAt: string
    counts: Record<InspectionSeverity, number>
  } | null
  dtc: { devices: number; activeCodes: string[] } | null
  tires: { fitted: number; belowLegal: number | null; replaceSoon: number | null } | null
  flagged: boolean
}

export interface VehicleHealth {
  today: string
  workshopSignals: boolean
  counts: {
    vehicles: number
    flagged: number
    withUrgentFindings: number | null
    withActiveDtc: number | null
    withTireBelowLegal: number | null
    neverInspected: number | null
  }
  rows: VehicleHealthRow[]
  limit: number
  scoreComputed: false
}

/* ------------------------------------------------------------- VIN lookup */

export interface VinLookup {
  normalized: string
  matches: {
    vehicleId: string
    plate: string
    makeModel: string
    ownerName: string | null
    mileageKm: number
  }[]
}
