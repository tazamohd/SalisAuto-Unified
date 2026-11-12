/** Partner portals · the fleet portal (`drizzle/0160`–`0164`,
 *  `server/src/partner/fleet/`, `app/src/screens/partner/fleet/`).
 *
 *  A fleet or rental company registers its vehicles and drivers, asks a linked
 *  workshop to service them, approves the workshop's estimates against its
 *  members' own money limits, and reads the workshop's invoices.
 *
 *  Who owns what:
 *
 *   - the fleet's OWN registry (vehicles, drivers, settings) lives in the
 *     partner's home organisation and is nobody else's business;
 *   - a service request and an estimate approval live in the WORKSHOP's
 *     organisation, because the workshop is the tenant that does the work;
 *     they name the partner, and the partner reaches them through the link;
 *   - the workshop's own estimates, vehicles, job cards and invoices are NOT
 *     copied: the fleet reads them through `fleet_account_links`, which the
 *     workshop creates to say "this customer account is that fleet".
 *
 *  Money is integer halalas. Dates that mean a calendar day are `YYYY-MM-DD`;
 *  instants are ISO date-times with an offset. */
import { z } from 'zod'
import { halalas, isoDate, isoDateTime, plate, ulid } from '../primitives'
import type { LocalizedMessage } from './document-verification'

/* ------------------------------------------------------------- vocabulary */

export const FLEET_SERVICE_KINDS = ['maintenance', 'inspection', 'repair', 'tyres'] as const
export const fleetServiceKind = z.enum(FLEET_SERVICE_KINDS)
export type FleetServiceKind = z.infer<typeof fleetServiceKind>

/** English source strings; the app translates them at render. */
export const FLEET_SERVICE_KIND_LABEL: Readonly<Record<FleetServiceKind, string>> = {
  maintenance: 'Scheduled maintenance',
  inspection: 'Periodic inspection',
  repair: 'Repair',
  tyres: 'Tyres',
}

export const FLEET_LOGISTICS = ['driver', 'tow', 'pickup'] as const
export const fleetLogistics = z.enum(FLEET_LOGISTICS)
export type FleetLogistics = z.infer<typeof fleetLogistics>

export const FLEET_LOGISTICS_LABEL: Readonly<Record<FleetLogistics, string>> = {
  driver: 'The driver brings it',
  tow: 'Tow from the location',
  pickup: 'Collect from the workshop',
}

/** `submitted` is waiting for the workshop; the workshop answers it once. */
export const FLEET_REQUEST_STATUSES = ['submitted', 'accepted', 'declined', 'cancelled'] as const
export const fleetRequestStatus = z.enum(FLEET_REQUEST_STATUSES)
export type FleetRequestStatus = z.infer<typeof fleetRequestStatus>

export const FLEET_APPROVAL_STATUSES = ['pending', 'approved', 'declined'] as const
export const fleetApprovalStatus = z.enum(FLEET_APPROVAL_STATUSES)
export type FleetApprovalStatus = z.infer<typeof fleetApprovalStatus>

export const FLEET_VEHICLE_STATUSES = ['active', 'retired'] as const
export const fleetVehicleStatus = z.enum(FLEET_VEHICLE_STATUSES)
export type FleetVehicleStatus = z.infer<typeof fleetVehicleStatus>

export const FLEET_DOCUMENT_KINDS = ['registration', 'insurance', 'inspection'] as const
export type FleetDocumentKind = (typeof FLEET_DOCUMENT_KINDS)[number]

export const FLEET_DOCUMENT_LABEL: Readonly<Record<FleetDocumentKind, string>> = {
  registration: 'Registration',
  insurance: 'Insurance',
  inspection: 'Periodic inspection',
}

/** The most vehicles one request may name. */
export const FLEET_REQUEST_MAX_VEHICLES = 25

/** Defaults for `fleet_settings`, restated by migration 0161. */
export const FLEET_DEFAULT_SERVICE_WARNING_KM = 1000
export const FLEET_DEFAULT_DOCUMENT_WARNING_DAYS = 30

/* ---------------------------------------------------------------- vehicles */

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()

const vinField = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-HJ-NPR-Z0-9]{17}$/, 'A VIN is 17 letters and digits, without I, O or Q.')

export const fleetVehicleCreate = z
  .object({
    plate,
    vin: vinField.nullish(),
    makeModel: z.string().trim().min(1).max(160),
    year: z.number().int().min(1950).max(2100).nullish(),
    odometerKm: z.number().int().min(0).max(5_000_000).default(0),
    driverId: ulid.nullish(),
    costCenter: optionalText(80).optional(),
    serviceIntervalKm: z.number().int().min(1).max(200_000).nullish(),
    lastServiceKm: z.number().int().min(0).max(5_000_000).nullish(),
    registrationExpiresOn: isoDate.nullish(),
    insuranceExpiresOn: isoDate.nullish(),
    inspectionExpiresOn: isoDate.nullish(),
  })
  .strict()
export type FleetVehicleCreate = z.infer<typeof fleetVehicleCreate>

export const fleetVehicleUpdate = fleetVehicleCreate
  .partial()
  .extend({ status: fleetVehicleStatus.optional() })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to change.' })
export type FleetVehicleUpdate = z.infer<typeof fleetVehicleUpdate>

/** What the board derives from a vehicle's own dates and odometer. Computed in
 *  one place (`fleetVehicleHealth`) so the server and the tests agree. */
export interface FleetVehicleHealth {
  /** Kilometres until the next service; null when no interval is recorded.
   *  Negative once overdue. */
  kmToService: number | null
  serviceDue: boolean
  /** Documents already past, or inside the warning window. */
  expiringDocuments: { kind: FleetDocumentKind; expiresOn: string; daysLeft: number }[]
}

export interface FleetVehicleHealthInput {
  odometerKm: number
  serviceIntervalKm: number | null
  lastServiceKm: number | null
  registrationExpiresOn: string | null
  insuranceExpiresOn: string | null
  inspectionExpiresOn: string | null
}

const DAY_MS = 86_400_000

/** Whole days from `today` to `expiresOn`, both calendar dates (UTC midnight). */
export function fleetDaysUntil(expiresOn: string, today: string): number {
  return Math.round((Date.parse(`${expiresOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY_MS)
}

/** A service is due once the car is within `warningKm` of the next service, or
 *  past it. With no interval or no last-service reading nothing is claimed:
 *  `kmToService` is null and `serviceDue` is false, never a guess. */
export function fleetVehicleHealth(
  v: FleetVehicleHealthInput,
  today: string,
  warningKm: number = FLEET_DEFAULT_SERVICE_WARNING_KM,
  warningDays: number = FLEET_DEFAULT_DOCUMENT_WARNING_DAYS,
): FleetVehicleHealth {
  const kmToService =
    v.serviceIntervalKm !== null && v.lastServiceKm !== null ? v.lastServiceKm + v.serviceIntervalKm - v.odometerKm : null
  const dates: [FleetDocumentKind, string | null][] = [
    ['registration', v.registrationExpiresOn],
    ['insurance', v.insuranceExpiresOn],
    ['inspection', v.inspectionExpiresOn],
  ]
  const expiringDocuments = dates.flatMap(([kind, expiresOn]) => {
    if (!expiresOn) return []
    const daysLeft = fleetDaysUntil(expiresOn, today)
    return daysLeft <= warningDays ? [{ kind, expiresOn, daysLeft }] : []
  })
  return { kmToService, serviceDue: kmToService !== null && kmToService <= warningKm, expiringDocuments }
}

export const fleetVehicle = z.object({
  id: ulid,
  plate: z.string(),
  vin: z.string().nullable(),
  makeModel: z.string(),
  year: z.number().int().nullable(),
  odometerKm: z.number().int(),
  odometerAt: isoDateTime.nullable(),
  driverId: ulid.nullable(),
  driverName: z.string().nullable(),
  costCenter: z.string().nullable(),
  status: fleetVehicleStatus,
  serviceIntervalKm: z.number().int().nullable(),
  lastServiceKm: z.number().int().nullable(),
  registrationExpiresOn: isoDate.nullable(),
  insuranceExpiresOn: isoDate.nullable(),
  inspectionExpiresOn: isoDate.nullable(),
  kmToService: z.number().int().nullable(),
  serviceDue: z.boolean(),
  expiringDocuments: z.array(
    z.object({
      kind: z.enum(FLEET_DOCUMENT_KINDS),
      expiresOn: isoDate,
      daysLeft: z.number().int(),
    }),
  ),
  /** The workshop currently holding the car, read from that workshop's own open
   *  job card; null when none of the linked workshops has it. */
  atWorkshop: z.object({ workshopOrgId: ulid, workshopName: z.string(), jobStatus: z.string() }).nullable(),
  version: z.number().int(),
})
export type FleetVehicle = z.infer<typeof fleetVehicle>

/** The VIN checks that need no authority: length, characters, check digit. The
 *  national vehicle registry is a different question — see the lookup below. */
export const fleetVehicleRegistryLookup = z.object({ plate, vin: vinField.nullish() }).strict()
export type FleetVehicleRegistryLookup = z.infer<typeof fleetVehicleRegistryLookup>

export const FLEET_VEHICLE_REGISTRY_NOT_CONFIGURED_MESSAGE: LocalizedMessage = {
  en: 'Looking a vehicle up in the national registry is not available yet. Enter its details by hand.',
  ar: 'البحث عن المركبة في السجل الوطني غير متاح بعد. أدخل بياناتها يدوياً.',
}

/* ----------------------------------------------------------------- drivers */

export const fleetDriverCreate = z
  .object({
    name: z.string().trim().min(1).max(200),
    phone: optionalText(32).optional(),
  })
  .strict()
export type FleetDriverCreate = z.infer<typeof fleetDriverCreate>

export const fleetDriverUpdate = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    phone: optionalText(32).optional(),
    status: z.enum(['active', 'inactive']).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to change.' })
export type FleetDriverUpdate = z.infer<typeof fleetDriverUpdate>

export const fleetDriver = z.object({
  id: ulid,
  name: z.string(),
  phone: z.string().nullable(),
  status: z.enum(['active', 'inactive']),
  vehicles: z.array(z.object({ id: ulid, plate: z.string(), makeModel: z.string() })),
})
export type FleetDriver = z.infer<typeof fleetDriver>

/* ---------------------------------------------------------------- settings */

export const fleetSettings = z.object({
  monthlyBudgetHalalas: halalas.nullable(),
  serviceWarningKm: z.number().int().min(0).max(50_000),
  documentWarningDays: z.number().int().min(0).max(365),
})
export type FleetSettings = z.infer<typeof fleetSettings>

export const fleetSettingsUpdate = fleetSettings.partial().strict().refine((v) => Object.keys(v).length > 0, {
  message: 'Nothing to change.',
})
export type FleetSettingsUpdate = z.infer<typeof fleetSettingsUpdate>

/* ---------------------------------------------------------------- requests */

/** `GET /partner/fleet/workshops` — the workshops this fleet may send work to. */
export const fleetWorkshop = z.object({
  workshopOrgId: ulid,
  name: z.string(),
  /** True once the workshop has tied a customer account to this fleet. A
   *  linked workshop with no account can still receive a request; it cannot
   *  yet send estimates or invoices back. */
  contracted: z.boolean(),
  contractType: z.string().nullable(),
  contractEndDate: isoDate.nullable(),
})
export type FleetWorkshop = z.infer<typeof fleetWorkshop>

export const fleetServiceRequestCreate = z
  .object({
    workshopOrgId: ulid,
    serviceKind: fleetServiceKind,
    logistics: fleetLogistics,
    vehicleIds: z.array(ulid).min(1).max(FLEET_REQUEST_MAX_VEHICLES),
    preferredAt: isoDateTime.nullish(),
    notes: optionalText(1000).optional(),
    /** The most the requester pre-authorises the workshop to spend without
     *  coming back, in halalas. Checked against the member's request limit. */
    budgetHalalas: halalas.nullish(),
  })
  .strict()
  .refine((v) => new Set(v.vehicleIds).size === v.vehicleIds.length, {
    message: 'A vehicle can be named once.',
    path: ['vehicleIds'],
  })
export type FleetServiceRequestCreate = z.infer<typeof fleetServiceRequestCreate>

/** The vehicle as the request recorded it. A snapshot: the workshop reads it
 *  without any access to the fleet's registry. */
export const fleetRequestVehicle = z.object({
  fleetVehicleId: ulid,
  plate: z.string(),
  vin: z.string().nullable(),
  makeModel: z.string(),
  odometerKm: z.number().int(),
})
export type FleetRequestVehicle = z.infer<typeof fleetRequestVehicle>

export const fleetServiceRequest = z.object({
  id: ulid,
  code: z.string(),
  workshopOrgId: ulid,
  workshopName: z.string(),
  partnerOrgId: ulid,
  partnerName: z.string(),
  serviceKind: fleetServiceKind,
  logistics: fleetLogistics,
  vehicles: z.array(fleetRequestVehicle),
  preferredAt: isoDateTime.nullable(),
  notes: z.string().nullable(),
  budgetHalalas: halalas.nullable(),
  requesterName: z.string(),
  status: fleetRequestStatus,
  responseNote: z.string().nullable(),
  respondedAt: isoDateTime.nullable(),
  createdAt: isoDateTime,
})
export type FleetServiceRequest = z.infer<typeof fleetServiceRequest>

/** The workshop's answer to a request. A decline says why. */
export const fleetRequestRespond = z
  .object({
    decision: z.enum(['accept', 'decline']),
    note: optionalText(500).optional(),
  })
  .strict()
  .refine((v) => v.decision === 'accept' || (v.note ?? '').length > 0, {
    message: 'Say why you are declining the request.',
    path: ['note'],
  })
export type FleetRequestRespond = z.infer<typeof fleetRequestRespond>

/* --------------------------------------------------------------- approvals */

export const fleetApprovalLine = z.object({
  description: z.string(),
  descriptionAr: z.string().nullable(),
  kind: z.string(),
  qty: z.number(),
  unitPriceHalalas: halalas,
})
export type FleetApprovalLine = z.infer<typeof fleetApprovalLine>

export const fleetApproval = z.object({
  id: ulid,
  estimateId: ulid,
  estimateCode: z.string(),
  workshopOrgId: ulid,
  workshopName: z.string(),
  vehicleLabel: z.string(),
  /** The estimate's total when it was sent for approval. The decision is made
   *  against this figure; a later edit to the estimate does not move it. */
  totalHalalas: halalas,
  status: fleetApprovalStatus,
  /** True when the signed-in member's own limit covers this total. */
  withinYourLimit: z.boolean(),
  note: z.string().nullable(),
  submittedAt: isoDateTime,
  decidedAt: isoDateTime.nullable(),
  decidedByName: z.string().nullable(),
  decisionNote: z.string().nullable(),
  lines: z.array(fleetApprovalLine),
})
export type FleetApproval = z.infer<typeof fleetApproval>

export const fleetApprovalDecision = z
  .object({
    decision: z.enum(['approve', 'decline']),
    note: optionalText(500).optional(),
  })
  .strict()
  .refine((v) => v.decision === 'approve' || (v.note ?? '').length > 0, {
    message: 'Say why you are declining the estimate.',
    path: ['note'],
  })
export type FleetApprovalDecision = z.infer<typeof fleetApprovalDecision>

/** The workshop sends one of its estimates to a linked fleet for approval. */
export const fleetEstimateSubmit = z
  .object({ estimateId: ulid, partnerOrgId: ulid, note: optionalText(500).optional() })
  .strict()
export type FleetEstimateSubmit = z.infer<typeof fleetEstimateSubmit>

/** The workshop ties a customer account (and its fleet record) to a fleet partner. */
export const fleetAccountLink = z
  .object({ partnerOrgId: ulid, fleetId: ulid, customerId: ulid })
  .strict()
export type FleetAccountLink = z.infer<typeof fleetAccountLink>

/* ------------------------------------------------- the workshop's own side */

/** `GET /partner-fleet/accounts` — one row per fleet the workshop has tied to a
 *  customer account. Names are resolved by the server; a name that no longer
 *  resolves is an empty string, never a guess. */
export const fleetAccountRow = z.object({
  id: ulid,
  partnerOrgId: ulid,
  partnerName: z.string(),
  fleetId: ulid,
  fleetName: z.string(),
  customerId: ulid,
  customerName: z.string(),
})
export type FleetAccountRow = z.infer<typeof fleetAccountRow>

/** `GET /partner-fleet/approvals` — an estimate this workshop sent to a fleet,
 *  and what the fleet decided. The decision is the fleet's record only: it does
 *  not change the workshop's estimate. */
export const fleetWorkshopApproval = z.object({
  id: ulid,
  estimateId: ulid,
  estimateCode: z.string(),
  partnerOrgId: ulid,
  partnerName: z.string(),
  totalHalalas: halalas,
  status: fleetApprovalStatus,
  decidedAt: isoDateTime.nullable(),
  decidedByName: z.string().nullable(),
  decisionNote: z.string().nullable(),
})
export type FleetWorkshopApproval = z.infer<typeof fleetWorkshopApproval>

/** `POST /partner-fleet/approvals` answers 201 with this. */
export const fleetEstimateSent = z.object({
  id: ulid,
  estimateId: ulid,
  totalHalalas: halalas,
  status: z.literal('pending'),
})
export type FleetEstimateSent = z.infer<typeof fleetEstimateSent>

/** `POST /partner-fleet/requests/:id/respond` answers with the new status. */
export const fleetRequestAnswered = z.object({ id: ulid, status: z.enum(['accepted', 'declined']) })
export type FleetRequestAnswered = z.infer<typeof fleetRequestAnswered>

/* ----------------------------------------------------------------- billing */

export const fleetInvoice = z.object({
  id: ulid,
  code: z.string(),
  workshopOrgId: ulid,
  workshopName: z.string(),
  plate: z.string().nullable(),
  status: z.string(),
  totalHalalas: halalas,
  paidHalalas: halalas,
  balanceHalalas: halalas,
  dueDate: isoDate,
  issuedAt: isoDateTime.nullable(),
})
export type FleetInvoice = z.infer<typeof fleetInvoice>

export const fleetStatement = z.object({
  workshopOrgId: ulid,
  workshopName: z.string(),
  /** `YYYY-MM`, in UTC. */
  month: z.string().regex(/^\d{4}-\d{2}$/),
  invoices: z.number().int(),
  vehicles: z.number().int(),
  totalHalalas: halalas,
  paidHalalas: halalas,
  balanceHalalas: halalas,
})
export type FleetStatement = z.infer<typeof fleetStatement>

export const fleetContract = z.object({
  workshopOrgId: ulid,
  workshopName: z.string(),
  fleetName: z.string(),
  contractType: z.string().nullable(),
  contractStatus: z.string(),
  contractStartDate: isoDate.nullable(),
  contractEndDate: isoDate.nullable(),
  contractValueHalalas: halalas.nullable(),
})
export type FleetContract = z.infer<typeof fleetContract>

export const fleetCostCenter = z.object({
  costCenter: z.string().nullable(),
  vehicles: z.number().int(),
  invoicedHalalas: halalas,
})
export type FleetCostCenter = z.infer<typeof fleetCostCenter>

export const fleetBilling = z.object({
  invoices: z.array(fleetInvoice),
  statements: z.array(fleetStatement),
  contracts: z.array(fleetContract),
  costCenters: z.array(fleetCostCenter),
})
export type FleetBilling = z.infer<typeof fleetBilling>

/* ---------------------------------------------------------------- overview */

export const FLEET_ATTENTION_KINDS = ['approval', 'workshop', 'service', 'document'] as const
export const fleetAttentionKind = z.enum(FLEET_ATTENTION_KINDS)
export type FleetAttentionKind = z.infer<typeof fleetAttentionKind>

export const fleetAttention = z.object({
  kind: fleetAttentionKind,
  /** The vehicle's plate, or the estimate's vehicle label. */
  title: z.string(),
  /** The id of the approval (kind `approval`) or the vehicle (the others). */
  refId: ulid,
  amountHalalas: halalas.nullable(),
  /** Machine-readable detail the screen words: workshop name, km, days, document. */
  workshopName: z.string().nullable(),
  km: z.number().int().nullable(),
  days: z.number().int().nullable(),
  document: z.enum(FLEET_DOCUMENT_KINDS).nullable(),
})
export type FleetAttention = z.infer<typeof fleetAttention>

export const fleetOverview = z.object({
  vehicles: z.number().int(),
  inWorkshop: z.number().int(),
  /** Null for a member who holds no approval grant: a figure they may not see
   *  is withheld, never shown as zero. */
  pendingApprovals: z.number().int().nullable(),
  serviceDue: z.number().int(),
  documentsExpiring: z.number().int(),
  linkedWorkshops: z.number().int(),
  monthlyBudgetHalalas: halalas.nullable(),
  /** Invoiced by linked workshops this calendar month (UTC), excluding
   *  drafts and cancelled invoices. */
  spentThisMonthHalalas: halalas.nullable(),
  attention: z.array(fleetAttention),
})
export type FleetOverview = z.infer<typeof fleetOverview>
