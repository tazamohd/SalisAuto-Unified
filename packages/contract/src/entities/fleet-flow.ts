/** Fleet payer flow (C5) — HANDOFF §5 (FLOW-F, screens F1–F3, G1–G4, X1).
 *
 *  The fleet is a payer partner. Its manager (role `fleet_manager`, scope
 *  `self`, bound to one fleet through `app_fleet()`) is the only one who
 *  decides its lines; garage staff never decide for a fleet. Everything the
 *  fleet manager reads carries the SALE price only — no supplier cost key
 *  appears in any portal shape here.
 *
 *  Owner decisions this contract encodes:
 *  - #06 auto-approval is per fleet, OFF by default (limit null = off), the
 *    limit is compared to the version total INCLUDING VAT, the decision is
 *    recorded on channel `auto`, and a supplement never auto-approves.
 *  - #15 a collector proves the pickup with the fleet's pickup code, their
 *    name and the last four digits of their ID; a wrong code blocks the
 *    release and notifies the fleet.
 *  - QC is always six of six (job core); rework is never billed; extra work is
 *    a supplementary version that needs a new fleet decision.
 *  - Codes come from the repo helper, `PREFIX-YYYY-NNNN` (REQ-, STM-, RLO-).
 *
 *  Money is integer halalas; every total here is computed by the server
 *  (rules in `../rules/fleet-flow`), never typed. VAT 15% is always apart. */
import { z } from 'zod'
import { halalas, isoDate, isoDateTime, nonEmpty, ulid } from '../primitives'
import { billingInvoiceView, billingStatus, disputeReasonCode, invoiceDisputeView } from './billing'
import type { LocalizedMessage } from './document-verification'
import { odometerOverride } from './odometer'
import { approvalChannel, estimateVersionStatus, gateCheck, lineType, payerDecision, versionTotals } from './job-core'

/* ── enums ── */

export const fleetServiceType = z.enum(['periodic', 'repair'])
export type FleetServiceType = z.infer<typeof fleetServiceType>

/** A service request lives until check-in; it can be cancelled only before. */
export const fleetServiceRequestStatus = z.enum(['requested', 'checked_in', 'cancelled'])
export type FleetServiceRequestStatus = z.infer<typeof fleetServiceRequestStatus>

/** How a fleet vehicle leaves: on account (D-221) or paying at release. */
export const fleetReleaseMode = z.enum(['on_account', 'pay_at_release'])
export type FleetReleaseMode = z.infer<typeof fleetReleaseMode>

/** A plate on the fleet register arriving with no request (HANDOFF §5). */
export const fleetWalkInStatus = z.enum(['awaiting_fleet_confirmation', 'confirmed', 'declined'])
export type FleetWalkInStatus = z.infer<typeof fleetWalkInStatus>

export const fleetFuelLevel = z.enum(['empty', 'quarter', 'half', 'three_quarters', 'full'])
export type FleetFuelLevel = z.infer<typeof fleetFuelLevel>

/** The same level in eighths of a tank, as a job card records it. */
export const FLEET_FUEL_EIGHTHS: Readonly<Record<FleetFuelLevel, number>> = {
  empty: 0,
  quarter: 2,
  half: 4,
  three_quarters: 6,
  full: 8,
}

/** G1: the six check-in photos, all required. */
export const FLEET_CHECKIN_PHOTO_SLOTS = ['front', 'rear', 'right', 'left', 'dashboard', 'existing_damage'] as const
export const fleetPhotoSlot = z.enum(FLEET_CHECKIN_PHOTO_SLOTS)
export type FleetPhotoSlot = z.infer<typeof fleetPhotoSlot>

/** F1 stage chip for a vehicle in service, derived from the job card. */
export const fleetVehicleStage = z.enum([
  'awaiting_fleet_confirmation',
  'checked_in',
  'awaiting_approval',
  'in_repair',
  'waiting_part',
  'qc',
  'ready_for_pickup',
])
export type FleetVehicleStage = z.infer<typeof fleetVehicleStage>

/** F2 queue item kinds. */
export const fleetApprovalKind = z.enum(['estimate', 'supplement', 'walk_in'])
export type FleetApprovalKind = z.infer<typeof fleetApprovalKind>

export const fleetApprovalAction = z.enum(['approve_selected', 'ask_revision', 'reject_all'])
export type FleetApprovalAction = z.infer<typeof fleetApprovalAction>

/** F3: the three dispute reasons a fleet may give (a subset of billing's). */
export const fleetDisputeReason = disputeReasonCode.extract(['more_hours_than_approved', 'billed_twice', 'not_done'])
export type FleetDisputeReason = z.infer<typeof fleetDisputeReason>

export const fleetPaymentAmountMode = z.enum(['overdue_only', 'full', 'other'])
export type FleetPaymentAmountMode = z.infer<typeof fleetPaymentAmountMode>

/** `bank_transfer` is a notice finance confirms against the bank; `sadad` and
 *  `mada` are payment rails behind ports and refuse with
 *  `GovAccessNotConfigured` until a provider is contracted. */
export const fleetPaymentMethod = z.enum(['bank_transfer', 'sadad', 'mada'])
export type FleetPaymentMethod = z.infer<typeof fleetPaymentMethod>

export const fleetPaymentNoticeStatus = z.enum(['submitted', 'allocated', 'rejected'])
export type FleetPaymentNoticeStatus = z.infer<typeof fleetPaymentNoticeStatus>

/** The statement's per-invoice payment state (F3 chips). */
export const fleetInvoicePaymentStatus = z.enum(['unpaid', 'partial', 'paid', 'overdue', 'credited'])
export type FleetInvoicePaymentStatus = z.infer<typeof fleetInvoicePaymentStatus>

/** X1 aging. The design shows three; 61–90 and 90+ are added so no balance
 *  falls outside a bucket. */
export const FLEET_AGING_BUCKETS = ['current', 'd1_30', 'd31_60', 'd61_90', 'd90_plus'] as const
export const fleetAgingBucket = z.enum(FLEET_AGING_BUCKETS)
export type FleetAgingBucket = z.infer<typeof fleetAgingBucket>

/** G4: what reception may do on a blocked release. */
export const fleetReleaseBlockOption = z.enum(['finance_override', 'take_payment', 'keep_and_notify'])
export type FleetReleaseBlockOption = z.infer<typeof fleetReleaseBlockOption>

export const fleetReleaseOverrideStatus = z.enum(['pending', 'approved', 'declined', 'used'])
export type FleetReleaseOverrideStatus = z.infer<typeof fleetReleaseOverrideStatus>

/** What a fleet's history entry records (F2 timeline). */
export const fleetHistoryAction = z.enum([
  'sent',
  'auto_approved',
  'approved',
  'rejected',
  'revision_requested',
  'new_version',
  'supplement_sent',
  'reminder_sent',
])
export type FleetHistoryAction = z.infer<typeof fleetHistoryAction>

/* ── value formats ── */

/** The fleet's pickup code: six digits. Stored hashed; never read back. */
export const fleetPickupCode = z.string().regex(/^\d{6}$/, 'expected six digits')
/** The last four digits of a driver's ID. */
export const idLast4 = z.string().regex(/^\d{4}$/, 'expected four digits')
export const poNumber = z.string().trim().min(1).max(40)
const plate = nonEmpty.max(20)
const vin = z.string().trim().toUpperCase().regex(/^[A-HJ-NPR-Z0-9]{17}$/, 'expected a 17-character VIN')
const yearMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'expected YYYY-MM')

/* ── bodies: fleet manager (portal) ── */

/** `POST /portal/fleet/service-requests` (F1). */
export const fleetServiceRequestCreate = z
  .object({
    vehicleId: ulid,
    branchId: ulid,
    serviceType: fleetServiceType,
    complaint: nonEmpty.max(2000),
    preferredDate: isoDate,
    poNumber: poNumber.optional(),
    driverName: nonEmpty.max(120),
  })
  .strict()
export type FleetServiceRequestCreate = z.infer<typeof fleetServiceRequestCreate>

/** `POST /portal/fleet/service-requests/:id/cancel` — only before check-in. */
export const fleetServiceRequestCancel = z.object({ reason: z.string().trim().max(500).optional() }).strict()
export type FleetServiceRequestCancel = z.infer<typeof fleetServiceRequestCancel>

/** `POST /portal/fleet/walk-ins/:jobCardId/decision` (F1). Declined → retail. */
export const fleetWalkInDecision = z
  .object({
    decision: z.enum(['confirm', 'decline']),
    poNumber: poNumber.optional(),
    note: z.string().trim().max(1000).optional(),
  })
  .strict()
export type FleetWalkInDecision = z.infer<typeof fleetWalkInDecision>

/** `POST /portal/fleet/approvals/:versionId/decision` (F2).
 *  `approve_selected`: `lineIds` approved, every other pending line rejected
 *  and kept as a recommendation for the next visit. `ask_revision` needs a
 *  note. `reject_all` rejects every pending line. A fleet approves or rejects;
 *  it does not adjust amounts. */
export const fleetApprovalDecision = z
  .object({
    action: fleetApprovalAction,
    lineIds: z.array(ulid).max(200).default([]),
    note: z.string().trim().max(2000).optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.action === 'approve_selected' && v.lineIds.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['lineIds'], message: 'Select at least one line to approve.' })
    }
    if (v.action !== 'approve_selected' && v.lineIds.length > 0) {
      ctx.addIssue({ code: 'custom', path: ['lineIds'], message: 'Only "approve selected" takes lines.' })
    }
    if (v.action === 'ask_revision' && !v.note) {
      ctx.addIssue({ code: 'custom', path: ['note'], message: 'Say what the garage should revise.' })
    }
  })
export type FleetApprovalDecision = z.infer<typeof fleetApprovalDecision>

/** `PUT /portal/fleet/settings`: the fleet's own terms. Auto-approval is off
 *  until the manager turns it on with a limit (incl. VAT). */
export const fleetPortalTerms = z
  .object({
    autoApprovalEnabled: z.boolean(),
    autoApprovalLimitHalalas: halalas.nullable(),
    poRequired: z.boolean(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.autoApprovalEnabled && (v.autoApprovalLimitHalalas === null || v.autoApprovalLimitHalalas <= 0)) {
      ctx.addIssue({ code: 'custom', path: ['autoApprovalLimitHalalas'], message: 'Auto-approval needs a limit above zero.' })
    }
  })
export type FleetPortalTerms = z.infer<typeof fleetPortalTerms>

/** `PUT /portal/fleet/pickup-code`: set or rotate the code. */
export const fleetPickupCodeSet = z.object({ code: fleetPickupCode }).strict()
export type FleetPickupCodeSet = z.infer<typeof fleetPickupCodeSet>

/** `POST /portal/fleet/invoices/:id/disputes` (F3). */
export const fleetDisputeCreate = z
  .object({
    invoiceLineId: ulid.nullable(),
    reasonCode: fleetDisputeReason,
    note: nonEmpty.max(2000),
  })
  .strict()
export type FleetDisputeCreate = z.infer<typeof fleetDisputeCreate>

/** `POST /portal/fleet/payments` (F3). The amount for `overdue_only` and
 *  `full` is the server's; only `other` carries one. */
export const fleetPaymentNoticeCreate = z
  .object({
    statementId: ulid,
    amountMode: fleetPaymentAmountMode,
    amountHalalas: halalas.optional(),
    method: fleetPaymentMethod,
    reference: nonEmpty.max(60),
    receiptMediaId: ulid.optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.amountMode === 'other' && (v.amountHalalas === undefined || v.amountHalalas <= 0)) {
      ctx.addIssue({ code: 'custom', path: ['amountHalalas'], message: 'Enter the amount.' })
    }
    if (v.amountMode !== 'other' && v.amountHalalas !== undefined) {
      ctx.addIssue({ code: 'custom', path: ['amountHalalas'], message: 'The amount is computed for this option.' })
    }
  })
export type FleetPaymentNoticeCreate = z.infer<typeof fleetPaymentNoticeCreate>

/* ── bodies: garage staff ── */

/** `POST /fleet/check-ins` (G1): from a fleet request or a walk-in. */
export const fleetCheckInCreate = z
  .object({
    serviceRequestId: ulid.nullable(),
    plate,
    vin: vin.nullable(),
    poNumber: poNumber.nullable(),
    odometerKm: z.number().int().min(0).max(5_000_000),
    /** Carried when the reading is below the vehicle's highest, as on any
     *  check-in: a supervisor's reason. */
    odometerOverride: odometerOverride.optional(),
    fuelLevel: fleetFuelLevel,
    dropOffDriverName: nonEmpty.max(120),
    dropOffDriverIdLast4: idLast4,
    complaint: nonEmpty.max(2000),
    photos: z.array(z.object({ slot: fleetPhotoSlot, mediaId: ulid }).strict()).max(12),
  })
  .strict()
  .superRefine((v, ctx) => {
    const seen = new Set(v.photos.map((p) => p.slot))
    for (const slot of FLEET_CHECKIN_PHOTO_SLOTS) {
      if (!seen.has(slot)) ctx.addIssue({ code: 'custom', path: ['photos'], message: `Photo missing: ${slot}.` })
    }
  })
export type FleetCheckInCreate = z.infer<typeof fleetCheckInCreate>

/** `PUT /fleets/:id/release-terms` (staff, finance): release mode only. The
 *  credit limit and hold are billing's (`PUT /billing/partners/:id/hold`). */
export const fleetReleaseTerms = z.object({ releaseMode: fleetReleaseMode }).strict()
export type FleetReleaseTerms = z.infer<typeof fleetReleaseTerms>

/** `POST /fleet/jobs/:id/collector-check` and the body of the fleet gate pass
 *  (`POST /job-cards/:id/gate-pass`, extended): who is collecting (G4). */
export const fleetCollector = z
  .object({
    driverName: nonEmpty.max(120),
    driverIdLast4: idLast4,
    /** Not format-checked: a mistyped code is a wrong code. */
    pickupCode: z.string().trim().min(1).max(12),
  })
  .strict()
export type FleetCollector = z.infer<typeof fleetCollector>

/** `POST /fleet/jobs/:id/release-overrides` (G4, reception asks finance). */
export const fleetReleaseOverrideRequest = z.object({ reason: nonEmpty.max(1000) }).strict()
export type FleetReleaseOverrideRequest = z.infer<typeof fleetReleaseOverrideRequest>

/** `POST /fleet/release-overrides/:id/decision` (X1, finance). Allow-once is
 *  spent by the gate pass it unblocks. */
export const fleetReleaseOverrideDecision = z
  .object({ decision: z.enum(['allow_once', 'decline']), note: z.string().trim().max(1000).optional() })
  .strict()
  .refine((v) => v.decision === 'allow_once' || (v.note ?? '').length > 0, {
    message: 'Say why the override is declined.',
    path: ['note'],
  })
export type FleetReleaseOverrideDecision = z.infer<typeof fleetReleaseOverrideDecision>

/** `POST /fleet/statements/issue` (X1): issue every fleet's statement for a month. */
export const fleetStatementIssue = z.object({ month: yearMonth }).strict()
export type FleetStatementIssue = z.infer<typeof fleetStatementIssue>

/** `POST /fleet/payment-notices/:id/reject` (X1): a notice that matches no money. */
export const fleetPaymentNoticeReject = z.object({ reason: nonEmpty.max(500) }).strict()
export type FleetPaymentNoticeReject = z.infer<typeof fleetPaymentNoticeReject>

/* ── views ── */

export const fleetPortalKpis = z.object({
  inGarage: z.number().int().min(0),
  awaitingApproval: z.number().int().min(0),
  readyForPickup: z.number().int().min(0),
  owedHalalas: halalas,
  creditLimitHalalas: halalas.nullable(),
})
export type FleetPortalKpis = z.infer<typeof fleetPortalKpis>

export const fleetVehicleInService = z.object({
  jobCardId: ulid,
  jobCode: z.string(),
  plate: z.string(),
  vehicleLabel: z.string(),
  branchId: ulid,
  garageName: z.string(),
  stage: fleetVehicleStage,
  /** The fleet's next action on this row, if any. */
  action: z.enum(['review_approval', 'confirm_walk_in', 'pickup']).nullable(),
  /** The version waiting for the fleet, when `action` is `review_approval`. */
  versionId: ulid.nullable(),
})
export type FleetVehicleInService = z.infer<typeof fleetVehicleInService>

export const fleetGarageCount = z.object({ branchId: ulid, name: z.string(), count: z.number().int().min(0) })
export type FleetGarageCount = z.infer<typeof fleetGarageCount>

/** `GET /portal/fleet/home` (F1). */
export const fleetPortalHome = z.object({
  fleet: z.object({ id: ulid, name: z.string() }),
  kpis: fleetPortalKpis,
  vehicles: z.array(fleetVehicleInService),
  garages: z.array(fleetGarageCount),
  walkIns: z.array(
    z.object({
      jobCardId: ulid,
      jobCode: z.string(),
      plate: z.string(),
      vehicleLabel: z.string(),
      garageName: z.string(),
      arrivedAt: isoDateTime,
      status: fleetWalkInStatus,
    }),
  ),
})
export type FleetPortalHome = z.infer<typeof fleetPortalHome>

/** `GET /portal/fleet/vehicles`: the fleet register for the request form. */
export const fleetRegisterVehicle = z.object({ vehicleId: ulid, plate: z.string(), vehicleLabel: z.string(), vin: z.string().nullable() })
export type FleetRegisterVehicle = z.infer<typeof fleetRegisterVehicle>

/** `GET /portal/fleet/garages`: the branches the fleet can book. */
export const fleetGarage = z.object({ branchId: ulid, name: z.string(), nameAr: z.string().nullable() })
export type FleetGarage = z.infer<typeof fleetGarage>

export const fleetServiceRequestView = z.object({
  id: ulid,
  code: z.string(),
  vehicleId: ulid,
  plate: z.string(),
  vehicleLabel: z.string(),
  branchId: ulid,
  garageName: z.string(),
  serviceType: fleetServiceType,
  complaint: z.string(),
  preferredDate: isoDate,
  poNumber: z.string().nullable(),
  driverName: z.string(),
  status: fleetServiceRequestStatus,
  jobCardId: ulid.nullable(),
  cancellable: z.boolean(),
  createdAt: isoDateTime,
  cancelledAt: isoDateTime.nullable(),
})
export type FleetServiceRequestView = z.infer<typeof fleetServiceRequestView>

export const fleetApprovalQueueItem = z.object({
  versionId: ulid,
  estimateId: ulid,
  jobCardId: ulid,
  jobCode: z.string(),
  plate: z.string(),
  vehicleLabel: z.string(),
  garageName: z.string(),
  kind: fleetApprovalKind,
  versionNo: z.number().int().min(1),
  /** The version total including VAT. */
  totalHalalas: halalas,
  /** Above the fleet's auto-approval limit (true when auto-approval is off). */
  aboveLimit: z.boolean(),
  sentAt: isoDateTime,
  /** A supplement waiting 4 h or more; the fleet has been reminded. */
  reminderDue: z.boolean(),
})
export type FleetApprovalQueueItem = z.infer<typeof fleetApprovalQueueItem>

/** One line as the fleet sees it: sale price only, split into parts and
 *  labour (paint is labour), both ex VAT. */
export const fleetApprovalLine = z.object({
  lineId: ulid,
  description: z.string(),
  descriptionAr: z.string().nullable(),
  type: lineType,
  qty: z.number(),
  partsHalalas: halalas,
  labourHalalas: halalas,
  totalHalalas: halalas,
  photoMediaIds: z.array(ulid),
  /** The garage marks it recommended rather than required. */
  recommended: z.boolean(),
  decision: payerDecision,
  reason: z.string().nullable(),
})
export type FleetApprovalLine = z.infer<typeof fleetApprovalLine>

export const fleetHistoryEntry = z.object({
  at: isoDateTime,
  action: fleetHistoryAction,
  versionNo: z.number().int().min(1),
  actorName: z.string().nullable(),
  channel: approvalChannel.nullable(),
  note: z.string().nullable(),
})
export type FleetHistoryEntry = z.infer<typeof fleetHistoryEntry>

/** `GET /portal/fleet/approvals/:versionId` (F2). `totals.requested` is the
 *  full estimate, `totals.approved` what the current selection approves. */
export const fleetApprovalDetail = z.object({
  item: fleetApprovalQueueItem,
  garageNote: z.string().nullable(),
  lines: z.array(fleetApprovalLine),
  totals: versionTotals,
  autoApprovalLimitHalalas: halalas.nullable(),
  versions: z.array(
    z.object({ versionId: ulid, versionNo: z.number().int().min(1), status: estimateVersionStatus, supplementary: z.boolean() }),
  ),
  history: z.array(fleetHistoryEntry),
})
export type FleetApprovalDetail = z.infer<typeof fleetApprovalDetail>

export const fleetApprovalResult = z.object({
  versionId: ulid,
  action: fleetApprovalAction,
  decidedAt: isoDateTime,
  approvedLineIds: z.array(ulid),
  rejectedLineIds: z.array(ulid),
  totals: versionTotals,
  /** The same decision was already recorded; nothing changed. */
  replayed: z.boolean(),
})
export type FleetApprovalResult = z.infer<typeof fleetApprovalResult>

export const fleetStatementInvoice = z.object({
  invoiceId: ulid,
  code: z.string(),
  issueDate: isoDate,
  dueDate: isoDate,
  plate: z.string(),
  garageName: z.string(),
  jobCode: z.string(),
  totalHalalas: halalas,
  balanceHalalas: z.number().int(),
  zatcaStatus: billingStatus.nullable(),
  paymentStatus: fleetInvoicePaymentStatus,
  creditNoteCode: z.string().nullable(),
  dispute: z
    .object({ id: ulid, status: z.enum(['open', 'resolved']), reasonCode: disputeReasonCode, note: z.string() })
    .nullable(),
})
export type FleetStatementInvoice = z.infer<typeof fleetStatementInvoice>

/** `GET /portal/fleet/statements/:id` and the staff twin (F3). */
export const fleetStatementView = z.object({
  id: ulid,
  code: z.string(),
  fleetId: ulid,
  month: yearMonth,
  periodStart: isoDate,
  periodEnd: isoDate,
  issuedAt: isoDateTime,
  dueDate: isoDate,
  openingHalalas: halalas,
  invoiced: z.object({ count: z.number().int().min(0), totalHalalas: halalas }),
  creditNotes: z.object({ count: z.number().int().min(0), totalHalalas: halalas }),
  paymentsHalalas: halalas,
  /** `opening + invoiced − creditNotes − payments`, signed. */
  balanceDueHalalas: z.number().int(),
  /** Open balance on invoices past their due date. */
  overdueHalalas: halalas,
  overdueDays: z.number().int().min(0).nullable(),
  invoices: z.array(fleetStatementInvoice),
})
export type FleetStatementView = z.infer<typeof fleetStatementView>

export const fleetStatementSummary = fleetStatementView.omit({ invoices: true })
export type FleetStatementSummary = z.infer<typeof fleetStatementSummary>

export const fleetPaymentNoticeView = z.object({
  id: ulid,
  fleetId: ulid,
  statementId: ulid,
  amountMode: fleetPaymentAmountMode,
  amountHalalas: halalas,
  method: fleetPaymentMethod,
  reference: z.string(),
  receiptMediaId: ulid.nullable(),
  status: fleetPaymentNoticeStatus,
  /** The billing payment once finance allocated it. */
  paymentId: ulid.nullable(),
  submittedAt: isoDateTime,
  rejectionReason: z.string().nullable(),
})
export type FleetPaymentNoticeView = z.infer<typeof fleetPaymentNoticeView>

/** `GET /fleets/:id/account` (G1 side panel, G4). */
export const fleetAccountPanel = z.object({
  fleetId: ulid,
  partnerId: ulid,
  name: z.string(),
  status: z.enum(['active', 'on_hold', 'overdue', 'suspended']),
  creditUsedHalalas: halalas,
  creditLimitHalalas: halalas.nullable(),
  onHold: z.boolean(),
  overdue: z.boolean(),
  oldestOverdueDays: z.number().int().min(0).nullable(),
  /** Null = auto-approval off. */
  autoApprovalLimitHalalas: halalas.nullable(),
  poRequired: z.boolean(),
  releaseMode: fleetReleaseMode,
  pickupCodeSet: z.boolean(),
})
export type FleetAccountPanel = z.infer<typeof fleetAccountPanel>

/** `GET /portal/fleet/settings`. The pickup code itself is never returned. */
export const fleetPortalTermsView = z.object({
  autoApprovalEnabled: z.boolean(),
  autoApprovalLimitHalalas: halalas.nullable(),
  poRequired: z.boolean(),
  pickupCodeSet: z.boolean(),
  pickupCodeRotatedAt: isoDateTime.nullable(),
  updatedBy: z.string().nullable(),
  updatedAt: isoDateTime.nullable(),
})
export type FleetPortalTermsView = z.infer<typeof fleetPortalTermsView>

export const fleetCheckInView = z.object({
  jobCardId: ulid,
  jobCode: z.string(),
  /** `retail` when the plate is not on any fleet register. */
  status: z.enum(['checked_in', 'awaiting_fleet_confirmation', 'retail']),
  serviceRequestId: ulid.nullable(),
  fleetId: ulid.nullable(),
  fleetNotified: z.boolean(),
})
export type FleetCheckInView = z.infer<typeof fleetCheckInView>

export const fleetCollectorCheck = z.object({
  codeMatches: z.boolean(),
  /** The collector is not the driver who dropped the car off. */
  differentDriver: z.boolean(),
  /** A wrong code was reported to the fleet. */
  fleetNotified: z.boolean(),
})
export type FleetCollectorCheck = z.infer<typeof fleetCollectorCheck>

export const fleetReleaseOverrideView = z.object({
  id: ulid,
  code: z.string(),
  jobCardId: ulid,
  jobCode: z.string(),
  fleetId: ulid,
  fleetName: z.string(),
  invoiceTotalHalalas: halalas,
  overLimitHalalas: halalas,
  overdueDays: z.number().int().min(0).nullable(),
  onHold: z.boolean(),
  reason: z.string(),
  status: fleetReleaseOverrideStatus,
  requestedBy: z.string(),
  requestedAt: isoDateTime,
  decidedBy: z.string().nullable(),
  decidedAt: isoDateTime.nullable(),
  decisionNote: z.string().nullable(),
})
export type FleetReleaseOverrideView = z.infer<typeof fleetReleaseOverrideView>

/** `GET /fleet/jobs/:id/release` (G4). The job-core gate checks plus the
 *  fleet's credit, hold and overdue checks. */
export const fleetReleaseView = z.object({
  jobCardId: ulid,
  jobCode: z.string(),
  fleetId: ulid,
  releaseMode: fleetReleaseMode,
  canRelease: z.boolean(),
  checks: z.array(gateCheck),
  /** The invoice this release would raise, incl. VAT. */
  invoiceTotalHalalas: halalas,
  creditUsedAfterHalalas: halalas,
  creditLimitHalalas: halalas.nullable(),
  overLimitHalalas: halalas,
  options: z.array(fleetReleaseBlockOption),
  override: fleetReleaseOverrideView.nullable(),
  dropOffDriverName: z.string().nullable(),
})
export type FleetReleaseView = z.infer<typeof fleetReleaseView>

/** What the fleet gate pass returns beyond the gate pass itself. */
export const fleetGatePassResult = z.object({
  gatePassId: ulid,
  gatePassCode: z.string(),
  collector: fleetCollectorCheck,
  invoiceIds: z.array(ulid),
  statementId: ulid.nullable(),
  overrideId: ulid.nullable(),
  fleetNotified: z.boolean(),
})
export type FleetGatePassResult = z.infer<typeof fleetGatePassResult>

export const fleetAgingRow = z.object({
  fleetId: ulid,
  partnerId: ulid,
  name: z.string(),
  buckets: z.record(fleetAgingBucket, halalas),
  totalHalalas: halalas,
  limitHalalas: halalas.nullable(),
  /** `round(total / limit × 100)`; null without a limit. */
  utilisationPct: z.number().int().min(0).nullable(),
})
export type FleetAgingRow = z.infer<typeof fleetAgingRow>

export const fleetBillingKpis = z.object({
  owedHalalas: halalas,
  overdueHalalas: halalas,
  overdueFleetCount: z.number().int().min(0),
  awaitingZatcaCount: z.number().int().min(0),
  rejectedCount: z.number().int().min(0),
})
export type FleetBillingKpis = z.infer<typeof fleetBillingKpis>

/** `GET /fleet/billing` (X1). Invoices and disputes are billing's own views. */
export const fleetBillingOverview = z.object({
  kpis: fleetBillingKpis,
  invoices: z.array(billingInvoiceView.extend({ fleetId: ulid, fleetName: z.string(), jobCode: z.string() })),
  aging: z.array(fleetAgingRow),
  overrides: z.array(fleetReleaseOverrideView),
  disputes: z.array(invoiceDisputeView),
  paymentNotices: z.array(fleetPaymentNoticeView),
})
export type FleetBillingOverview = z.infer<typeof fleetBillingOverview>

export const fleetStatementIssueResult = z.object({
  month: yearMonth,
  issued: z.array(z.object({ statementId: ulid, code: z.string(), fleetId: ulid })),
  /** Fleets that already had a statement for the month. */
  skipped: z.array(ulid),
})
export type FleetStatementIssueResult = z.infer<typeof fleetStatementIssueResult>

/* ── messages ── */

/** Every fleet refusal, in both languages. The server answers with the key
 *  as `code` and these strings; the screens render the same text. */
export const FLEET_FLOW_MESSAGES = {
  notYourFleet: {
    en: 'This belongs to another fleet.',
    ar: 'هذا السجل يخص أسطولًا آخر.',
  },
  vehicleNotOnFleet: {
    en: 'This vehicle is not on your fleet register.',
    ar: 'هذه المركبة غير مسجّلة في أسطولك.',
  },
  requestNotCancellable: {
    en: 'The vehicle has been checked in, so this request can no longer be cancelled.',
    ar: 'تم استقبال المركبة، فلم يعد بالإمكان إلغاء هذا الطلب.',
  },
  poRequired: {
    en: 'This fleet requires a purchase order number.',
    ar: 'هذا الأسطول يشترط رقم أمر شراء.',
  },
  photosMissing: {
    en: 'All six check-in photos are required: front, rear, right, left, dashboard and existing damage.',
    ar: 'الصور الست مطلوبة عند الاستقبال: الأمام، الخلف، اليمين، اليسار، لوحة العدادات، والأضرار الموجودة.',
  },
  awaitingFleetConfirmation: {
    en: 'This walk-in is waiting for the fleet to confirm it. No estimate can be sent until it does.',
    ar: 'هذه الزيارة بانتظار تأكيد الأسطول، ولا يُرسل أي تقدير قبل التأكيد.',
  },
  walkInDecided: {
    en: 'The fleet has already answered for this walk-in.',
    ar: 'سبق أن ردّ الأسطول على هذه الزيارة.',
  },
  staffCannotDecide: {
    en: 'Only the fleet manager can decide this fleet’s lines.',
    ar: 'لا يقرر بنود الأسطول إلا مدير الأسطول.',
  },
  versionNotAwaiting: {
    en: 'This version is not waiting for the fleet’s decision.',
    ar: 'هذه النسخة ليست بانتظار قرار الأسطول.',
  },
  lineNotInVersion: {
    en: 'A selected line is not on this version.',
    ar: 'أحد البنود المختارة ليس ضمن هذه النسخة.',
  },
  selectAtLeastOneLine: {
    en: 'Select at least one line to approve.',
    ar: 'اختر بندًا واحدًا على الأقل للموافقة.',
  },
  revisionNeedsNote: {
    en: 'Say what the garage should revise.',
    ar: 'اذكر ما يجب على الورشة تعديله.',
  },
  autoApprovalNeedsLimit: {
    en: 'Auto-approval needs a limit above zero (including VAT).',
    ar: 'الموافقة التلقائية تحتاج حدًا أكبر من صفر (شامل الضريبة).',
  },
  pickupCodeNotSet: {
    en: 'The fleet has not set a pickup code yet. Ask the fleet manager to set one.',
    ar: 'لم يحدد الأسطول رمز استلام بعد. اطلب من مدير الأسطول تحديده.',
  },
  pickupCodeWrong: {
    en: 'The pickup code is wrong. The vehicle stays, and the fleet has been told.',
    ar: 'رمز الاستلام غير صحيح. تبقى المركبة في الورشة وتم إبلاغ الأسطول.',
  },
  pickupCodeLocked: {
    en: 'Pickup is locked after 5 wrong codes. The fleet manager must set a new code, or finance must grant a release override.',
    ar: 'أُقفل الاستلام بعد 5 رموز خاطئة. يجب أن يحدد مدير الأسطول رمزًا جديدًا أو أن تمنح المالية تجاوزًا للتسليم.',
  },
  releaseOverLimit: {
    en: 'This invoice would take the fleet over its credit limit.',
    ar: 'هذه الفاتورة تتجاوز حد الائتمان للأسطول.',
  },
  releaseOnHold: {
    en: 'The fleet account is on hold.',
    ar: 'حساب الأسطول موقوف.',
  },
  releaseOverdue: {
    en: 'A fleet statement is overdue.',
    ar: 'لدى الأسطول كشف متأخر السداد.',
  },
  paymentDue: {
    en: 'This fleet pays at release. Take the payment before the gate pass.',
    ar: 'هذا الأسطول يسدد عند التسليم. حصّل المبلغ قبل تصريح الخروج.',
  },
  releaseBlocked: {
    en: 'No gate pass until finance approves an override or the amount is paid.',
    ar: 'لا يُصدر تصريح خروج حتى تعتمد المالية استثناءً أو يُدفع المبلغ.',
  },
  overrideNotPending: {
    en: 'This override has already been decided.',
    ar: 'سبق البتّ في طلب الاستثناء هذا.',
  },
  overridePending: {
    en: 'An override request for this release is already waiting for finance.',
    ar: 'يوجد طلب استثناء لهذا التسليم بانتظار المالية.',
  },
  overrideNotNeeded: {
    en: 'This release is not blocked, so it needs no override.',
    ar: 'هذا التسليم غير موقوف ولا يحتاج إلى استثناء.',
  },
  otherAmountRequired: {
    en: 'Enter the amount you are paying.',
    ar: 'أدخل المبلغ الذي تسدده.',
  },
  nothingToPay: {
    en: 'There is nothing to pay for this option.',
    ar: 'لا يوجد مبلغ مستحق لهذا الخيار.',
  },
  amountOverBalance: {
    en: 'The amount is more than the statement balance.',
    ar: 'المبلغ أكبر من رصيد الكشف.',
  },
  paymentRailNotConfigured: {
    en: 'Paying by SADAD or mada is not available yet. Pay by bank transfer and enter the reference.',
    ar: 'السداد عبر سداد أو مدى غير متاح بعد. ادفع بتحويل بنكي وأدخل رقم المرجع.',
  },
  noticeNotSubmitted: {
    en: 'This payment notice has already been handled.',
    ar: 'تمت معالجة إشعار الدفع هذا مسبقًا.',
  },
  statementExists: {
    en: 'A statement for this month has already been issued.',
    ar: 'صدر كشف هذا الشهر مسبقًا.',
  },
  disputeOpen: {
    en: 'This invoice already has an open dispute.',
    ar: 'لهذه الفاتورة اعتراض مفتوح بالفعل.',
  },
} as const satisfies Record<string, LocalizedMessage>
export type FleetFlowMessageKey = keyof typeof FLEET_FLOW_MESSAGES

/** Labels for the F1 stage chip. */
export const FLEET_STAGE_LABELS: Record<FleetVehicleStage, LocalizedMessage> = {
  awaiting_fleet_confirmation: { en: 'Awaiting your confirmation', ar: 'بانتظار تأكيدك' },
  checked_in: { en: 'Checked in', ar: 'تم الاستقبال' },
  awaiting_approval: { en: 'Awaiting approval', ar: 'بانتظار الموافقة' },
  in_repair: { en: 'In repair', ar: 'قيد الإصلاح' },
  waiting_part: { en: 'Waiting for a part', ar: 'بانتظار قطعة' },
  qc: { en: 'Quality check', ar: 'فحص الجودة' },
  ready_for_pickup: { en: 'Ready for pickup', ar: 'جاهزة للاستلام' },
}

/** Labels for the G1 photo slots. */
export const FLEET_PHOTO_SLOT_LABELS: Record<FleetPhotoSlot, LocalizedMessage> = {
  front: { en: 'Front', ar: 'الأمام' },
  rear: { en: 'Rear', ar: 'الخلف' },
  right: { en: 'Right side', ar: 'الجانب الأيمن' },
  left: { en: 'Left side', ar: 'الجانب الأيسر' },
  dashboard: { en: 'Dashboard', ar: 'لوحة العدادات' },
  existing_damage: { en: 'Existing damage', ar: 'أضرار موجودة' },
}

/** Labels for the three F3 dispute reasons. */
export const FLEET_DISPUTE_REASON_LABELS: Record<FleetDisputeReason, LocalizedMessage> = {
  more_hours_than_approved: { en: 'More hours than approved', ar: 'ساعات أكثر من المعتمد' },
  billed_twice: { en: 'Billed twice', ar: 'مفوترة مرتين' },
  not_done: { en: 'Work not done', ar: 'عمل لم يُنفذ' },
}

/** Labels for the X1 aging columns. */
export const FLEET_AGING_LABELS: Record<FleetAgingBucket, LocalizedMessage> = {
  current: { en: 'Current', ar: 'جارٍ' },
  d1_30: { en: '1–30 days', ar: '١–٣٠ يومًا' },
  d31_60: { en: '31–60 days', ar: '٣١–٦٠ يومًا' },
  d61_90: { en: '61–90 days', ar: '٦١–٩٠ يومًا' },
  d90_plus: { en: 'Over 90 days', ar: 'أكثر من ٩٠ يومًا' },
}
