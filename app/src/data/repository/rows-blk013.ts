import type { EntityMeta } from './types'

/* One slice of `../repository.ts`, the module every importer uses. Row shapes
 * added by BLK-013 wave 2 pack AC and pack R. */

// ── BLK-013 wave 2 · pack AC ──
/* Workshop operations A — the rows `server/src/registry-workshop-ops.ts`
 * presents. No design fixture for any of them (the tables are new in 0042), so
 * the shapes are declared here like `BranchRow`, and the fixture build serves
 * each one empty rather than inventing a bay, a tyre or a loan. */

/** A service bay's own record. Occupancy is NOT here: it is derived from the
 *  live job card holding the bay and read from `GET /workshop/bays/board`. */
export interface ServiceBayRow extends EntityMeta {
  id: string
  code: string
  name: string
  nameAr: string | null
  kind: 'general' | 'lift' | 'alignment' | 'diagnostic' | 'wash'
  status: 'active' | 'blocked'
  blockedReason: string | null
  blockedSince: string | null
  notes: string | null
}

/** A walkaround or QC photo's metadata. `url` is relative to the API root and
 *  gated like the row; read it through `useAuthenticatedMediaUrl`. */
export interface WorkshopPhotoRow extends EntityMeta {
  /** `part_new` / `part_old` are a part line's photos (GL-07): the new part
   *  before fitting and the old part removed. They carry the job card too. */
  purpose: 'walkaround' | 'qc' | 'part_new' | 'part_old' | 'checklist'
  jobCardId: string | null
  walkaroundId: string | null
  partWarrantyId: string | null
  /** A `checklist` photo's checklist, and the key of the point it shows. */
  vehicleChecklistId: string | null
  checklistItemKey: string | null
  caption: string | null
  mimeType: string
  sizeBytes: number
  url: string
}

export type ChecklistPointKind = 'check' | 'mm' | 'text'

export interface ChecklistPoint {
  key: string
  label: string
  labelAr?: string
  /** The heading the point is listed under; absent, it is listed with the
   *  other points that have none. */
  section?: string
  sectionAr?: string
  /** What it asks for beside a verdict; absent reads as `check`. */
  kind?: ChecklistPointKind
  photoRequired?: boolean
}

export interface ChecklistTemplateRow extends EntityMeta {
  name: string
  nameAr: string | null
  items: ChecklistPoint[]
  itemCount: number
  active: boolean
}

export type ChecklistResult = 'pass' | 'attention' | 'fail' | 'na'

export interface ChecklistAnswerRow {
  key: string
  result: ChecklistResult
  note?: string
  /** An `mm` point's reading, in hundredths of a millimetre. */
  hundredths?: number
  /** A `text` point's text. */
  text?: string
}

export interface VehicleChecklistRow extends EntityMeta {
  templateId: string
  templateName: string
  jobCardId: string | null
  vehicleId: string | null
  vehicleLabel: string
  items: ChecklistPoint[]
  answers: ChecklistAnswerRow[]
  status: 'in_progress' | 'completed'
  passCount: number
  attentionCount: number
  failCount: number
  naCount: number
  completedAt: string | null
}

export interface DamageMarkRow {
  zone: string
  kind: string
  note?: string
}

export interface VehicleWalkaroundRow extends EntityMeta {
  jobCardId: string | null
  vehicleId: string | null
  vehicleLabel: string
  kind: 'checkin' | 'checkout'
  odometerKm: number | null
  /** Eighths of a tank, 0–8. */
  fuelEighths: number | null
  damage: DamageMarkRow[]
  damageCount: number
  notes: string | null
  recordedBy: string | null
}

/** One odometer reading in a vehicle's history (CC-04). Written by the server
 *  from the three capture points, never through a screen; `flagged` marks a
 *  rollback the supervisor overrode. */
export interface OdometerReadingRow extends EntityMeta {
  vehicleId: string
  jobCardId: string | null
  source: 'checkin' | 'walkaround' | 'delivery'
  km: number
  recordedBy: string | null
  recordedAt: string | null
  flagged: boolean
  overrideBy: string | null
  overrideReason: string | null
  overrideAt: string | null
}

// ── GL-07: customer part warranties and supplier/OEM claims ──
/** One part fitted on a job card, with the customer's warranty on it
 *  (`server/src/registry-workshop-ops.ts`). Dates are `YYYY-MM-DD`;
 *  `warrantyEnd` is inclusive. Written only by `routes/part-warranties.ts`. */
export interface PartWarrantyRow extends EntityMeta {
  jobCardId: string
  jobCardCode: string
  vehicleId: string | null
  vehicleLabel: string
  customerId: string | null
  invoiceLineId: string | null
  partId: string | null
  supplierId: string | null
  partNumber: string
  partName: string
  serialNumber: string | null
  manufactureDate: string | null
  warrantyStart: string
  warrantyEnd: string
  labourWarrantyEnd: string | null
  status: 'pending' | 'fitted'
  fittedAt: string | null
  fittedBy: string | null
  notes: string | null
}

/** A claim against the part's supplier or the OEM. Money in halalas. */
export interface PartWarrantyClaimRow extends EntityMeta {
  claimNumber: string
  partWarrantyId: string
  claimAgainst: 'supplier' | 'oem'
  supplierId: string | null
  oemName: string | null
  reason: string
  status: 'draft' | 'submitted' | 'accepted' | 'rejected' | 'settled' | 'cancelled'
  claimedHalalas: number
  recoveredHalalas: number | null
  settlementKind: 'replacement' | 'credit' | 'refund' | null
  externalReference: string | null
  decisionNotes: string | null
  submittedAt: string | null
  decidedAt: string | null
  settledAt: string | null
}
// ── end GL-07 ──

export interface TyreSetRow extends EntityMeta {
  vehicleId: string
  vehicleLabel: string
  label: string
  season: 'summer' | 'winter' | 'all_season'
  status: 'fitted' | 'stored' | 'disposed'
  notes: string | null
}

export interface TyreRow extends EntityMeta {
  tyreSetId: string
  vehicleId: string
  position: 'fl' | 'fr' | 'rl' | 'rr' | 'spare'
  brand: string
  size: string
  dotCode: string | null
  /** Tenths of a millimetre — `72` is 7.2 mm. Null until first measured. */
  latestTreadTenthsMm: number | null
  lastMeasuredAt: string | null
}

export interface TyreMeasurementRow extends EntityMeta {
  tyreId: string
  tyreSetId: string
  treadTenthsMm: number
  pressureKpa: number | null
  jobCardId: string | null
  note: string | null
  measuredAt: string | null
  measuredBy: string | null
}

export interface StorageSlotRow extends EntityMeta {
  id: string
  code: string
  name: string
  kind: 'vehicle' | 'tyre' | 'mixed'
  status: 'active' | 'closed'
  dailyRateHalalas: number
  notes: string | null
}

export interface StoredItemRow extends EntityMeta {
  slotId: string
  kind: 'vehicle' | 'tyre_set'
  vehicleId: string | null
  tyreSetId: string | null
  customerId: string | null
  label: string
  status: 'stored' | 'released'
  checkedInAt: string | null
  checkedOutAt: string | null
  dailyRateHalalas: number
  /** Recorded at release in halalas; null while the item is still stored. */
  feeHalalas: number | null
  notes: string | null
}

export interface LoanerVehicleRow extends EntityMeta {
  plate: string
  makeModel: string
  vin: string | null
  status: 'available' | 'maintenance' | 'retired'
  mileageKm: number
  fuelEighths: number
  notes: string | null
}

export interface LoanerAgreementRow extends EntityMeta {
  loanerId: string
  loanerLabel: string
  customerId: string | null
  customerName: string
  jobCardId: string | null
  status: 'out' | 'returned' | 'cancelled'
  outAt: string | null
  dueAt: string | null
  returnedAt: string | null
  outMileageKm: number
  inMileageKm: number | null
  outFuelEighths: number
  inFuelEighths: number | null
  notes: string | null
}

/* ── BLK-013 pack R: call center ── */
/** A call an agent has logged, as `GET /call-logs` presents it (BLK-013 pack
 *  R). No design fixture — the design's call log was eight invented calls — so
 *  the shape is declared here, mirroring `callLogRow` in `packages/contract`.
 *
 *  `id` is the CALL-YYYY-NNNN code and `_id` the ULID. The agent, the code, the
 *  duration and every `*Name`/`*Label`/`jobCode` snapshot are server-derived;
 *  a create sends only the facts of the call and the links. Snapshots are `''`
 *  for an empty link; the links, `endedAt`, `durationSeconds`, `followUpDue`
 *  and `resolvedAt` are `null` when unknown — a call logged without an end time
 *  has no duration, not a zero one. */
/** A vehicle party role (V5-05) — who holds a role on a vehicle, independent
 *  of every other role. Mirrors the server's `vehiclePartyRow` contract. */
export type VehiclePartyRole =
  | 'legal_owner'
  | 'registered_operator'
  | 'authorized_driver'
  | 'company'
  | 'responsible_payer'
  | 'beneficiary'
  | 'approval_authority'
  | 'warranty_provider'
  | 'insurance_provider'

export interface VehiclePartyRow extends EntityMeta {
  vehicleId: string
  role: VehiclePartyRole
  partyType: 'customer' | 'organization'
  partyId: string
  partyName: string | null
  startDate: string | null
  endDate: string | null
  active: boolean
  notes: string | null
}

export interface CallLogRow extends EntityMeta {
  id: string
  code: string
  direction: 'inbound' | 'outbound'
  phone: string
  disposition: 'answered' | 'no_answer' | 'voicemail' | 'busy' | 'wrong_number' | 'other'
  status: 'logged' | 'follow_up_required' | 'resolved'
  customerId: string | null
  customerName: string
  vehicleId: string | null
  vehicleLabel: string
  appointmentId: string | null
  appointmentLabel: string
  jobCardId: string | null
  jobCode: string
  agentId: string
  agentName: string
  startedAt: string
  endedAt: string | null
  durationSeconds: number | null
  notes: string
  followUpDue: string | null
  resolvedAt: string | null
}
/* ── end pack R ── */
