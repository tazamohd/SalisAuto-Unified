import * as T from '../generated/tables'
import type { EntityMeta } from './types'
import type { InvoiceAccountingFacts } from './rows-accounts'

/* One slice of `../repository.ts`, the module every importer uses. Row shapes
 * for the core collections. */

/** A branch of the organization, as `GET /branches` presents it. There is no
 *  design fixture for branches — the bundle never listed them — so the shape
 *  is declared here rather than inferred from `generated/tables.ts`. The
 *  collection is read-only on the server; it exists so a transfer destination
 *  can be picked from a directory instead of typed as a raw ULID (F-017). */
export interface BranchRow extends EntityMeta {
  name: string
  nameAr: string
  city: string
  isMain: boolean
  /** Where the branch is (0053). The pin is integer micro-degrees, null
   *  until the branch chose to be found on the public directory. */
  address: string
  phone: string
  latMicro: number | null
  lngMicro: number | null
}

/** A fill-up, as `GET /fuel-logs` presents it (MM-04, N05). No design fixture
 *  exists — the table is new — so the shape is declared here rather than
 *  inferred from `generated/tables.ts`, like `BranchRow`.
 *
 *  `litres` is the exact quantity the pump read (three decimals) and
 *  `priceHalalasPerLitre` is the price **per litre** in halalas — `235` is
 *  SAR 2.35, not SAR 235. `totalHalalas` is what the fill cost, derived once
 *  on the server so two readers cannot disagree about it.
 *
 *  There is no verdict on a row: the flags need the *previous* fill on the
 *  same vehicle, which is what the reconciliation report is for. A row that
 *  cannot be judged is not clean, and this list does not pretend otherwise. */
export interface FuelLogRow extends EntityMeta {
  vehicleId: string
  vehicleLabel: string
  litres: number
  priceHalalasPerLitre: number
  totalHalalas: number
  totalFormatted: string
  odometerKm: number | null
  driverId: string | null
  driverName: string | null
  station: string
  filledAt: string | null
  notes: string | null
}

/** A driver, as `GET /drivers` presents it (MM-01, N03). No design fixture
 *  exists — the roster is new — so the shape is declared here rather than
 *  inferred from `generated/tables.ts`, like `BranchRow`.
 *
 *  The dates are the raw `YYYY-MM-DD` the server stored, not a display
 *  string, so a screen can compare a licence's expiry with today without
 *  parsing a formatted date. */
export interface DriverRow extends EntityMeta {
  name: string
  licenceNumber: string
  licenceExpiresOn: string
  /** Where the licence stands against today, computed by the server on read. */
  licenceState: 'valid' | 'expiring' | 'expired'
  licenceDaysRemaining: number | null
  iqamaNumber: string | null
  iqamaExpiresOn: string | null
  /** Null when the driver holds no residence permit on record. */
  iqamaState: 'valid' | 'expiring' | 'expired' | null
  iqamaDaysRemaining: number | null
  vehicleId: string | null
  /** The assigned vehicle as the server resolved it: `"Toyota Camry · RUH 4821"`. */
  vehicleLabel: string | null
  vehiclePlate: string | null
  phone: string | null
  status: 'active' | 'on_leave' | 'suspended' | 'inactive'
  notes: string | null
}

/** Customer feedback, as `GET /customer-feedback` presents it (F-027). The
 *  design bundle carries no feedback fixture — the capture form was write-only
 *  in the prototype — so the shape is declared here rather than inferred from
 *  `generated/tables.ts`, like `BranchRow`. */
export interface FeedbackRow extends EntityMeta {
  rating: number
  comment: string
  customer: string
  jobCardId: string | null
  customerId: string | null
}

/** A bank statement line, as `GET /bank-statements` presents it (F-028). The
 *  design bundle carries no bank-statement fixture — the reconciliation screen
 *  was gapped in the prototype — so the shape is declared here rather than
 *  inferred from `generated/tables.ts`, like `BranchRow`. Read-only through the
 *  collection; the reconciling write is `POST /bank-statements/:id/match`. */
/** A declined job, as `GET /declined-jobs` presents it (Sprint 1, P0). No
 *  design fixture — the capability is new — so the shape is declared here
 *  rather than inferred, like `BankStatementRow`. Read-only through the
 *  collection except for the follow-up lifecycle (`status`, `followUpDate`,
 *  `followUpNotes`), which the server accepts on `PATCH`; every other field,
 *  including creation itself, is server-owned and only ever set by
 *  `POST /estimates/:id/lines/:lineId/decline` or a whole-estimate reject. */
export interface DeclinedJobRow extends EntityMeta {
  estimateId: string
  estimateLineId: string | null
  jobCardId: string | null
  customer: string
  vehicle: string
  advisorId: string | null
  description: string
  reasonCategory: 'cost' | 'timing' | 'second_opinion' | 'not_urgent' | 'trust' | 'other'
  reasonNotes: string | null
  safetySeverity: 'monitor' | 'attention' | 'urgent' | 'unsafe'
  value: string
  valueHalalas: number
  status:
    | 'declined'
    | 'follow_up_scheduled'
    | 'contacted'
    | 'reconsidering'
    | 'approved_later'
    | 'permanently_declined'
    | 'expired'
  followUpDate: string | null
  followUpNotes: string | null
  declinedAt: string | null
  resolvedAt: string | null
}

/* The workshop's evidence rows — inspection findings, their media, the
 *  delivery sign-off and the gate pass — live in `rows-inspection.ts`, beside
 *  this file rather than in it: this one had grown past the 1,000-line ratchet
 *  (`scripts/check-ux-ratchet.mjs`). They are re-exported here, so every
 *  importer keeps the path it had. */
export * from './rows-inspection'

/** A canned job — a predefined, priced service package (build-order item
 *  5), as `GET /canned-jobs` presents it. No design fixture — the capability
 *  is new — so the shape is declared here rather than inferred, like
 *  `DeclinedJobRow`. Read-only through the collection except for `PATCH`;
 *  creation is only ever `POST /canned-jobs`
 *  (`screens/workshop/canned-job-api.ts`), never this collection's `POST`. */
export interface CannedJobRow extends EntityMeta {
  name: string
  nameAr: string | null
  category: string | null
  description: string | null
  active: boolean
  priceHalalas: number
  lineCount: number
}

/** An equipment warranty — cover on the shop's own tools and fixed assets
 *  (a lift, a scanner, a paint booth), never a customer's vehicle (BLK-004),
 *  as `GET /equipment-warranties` presents it. No design fixture — the shape
 *  is declared here rather than inferred, like `CannedJobRow`. Writable
 *  through the generic collection: create, edit, delete and the one
 *  lifecycle move (`active` → `claimed`) are all a plain `POST`/`PATCH`/
 *  `DELETE` on this same collection, unlike `cannedJobs`, which needs a
 *  bespoke route. */
export interface EquipmentWarrantyRow extends EntityMeta {
  warrantyNumber: string
  itemName: string
  provider: string
  coverage: 'full' | 'limited' | 'extended'
  start: string
  end: string
  status: 'active' | 'claimed' | 'expired'
  claimedAt: string | null
  claimNotes: string | null
  notes: string | null
}

/** A notification — a job, appointment, invoice or stock alert on the
 *  tenant's own feed (BLK-004), as `GET /notifications` presents it. No
 *  design fixture — the shape is declared here rather than inferred, like
 *  `EquipmentWarrantyRow`. Writable through the generic collection: create,
 *  edit, delete and the one lifecycle move (unread → read) are all a plain
 *  `POST`/`PATCH`/`DELETE` on this same collection. */
export interface NotificationRow extends EntityMeta {
  category: 'job' | 'appointment' | 'invoice' | 'stock' | 'system'
  severity: 'info' | 'warning' | 'critical'
  title: string
  message: string
  link: string | null
  read: boolean
  readAt: string | null
}

/** Which of an org's dashboard widgets it has customized (BLK-004), as
 *  `GET /dashboard-widgets` presents it. A widget with no row here shows the
 *  catalog's own default — see `screens/admin/DashboardWidgets.tsx`. Not
 *  writable through the generic collection (`dashboardWidgetsApi` below
 *  does the one write this needs), so there is no design fixture: reading
 *  this collection in demo mode is honestly empty, the same way
 *  `notifications`/`equipmentWarranties` are. */
export interface DashboardWidgetPrefRow extends EntityMeta {
  widgetKey: string
  enabled: boolean
  position: number
}

/* ------------------------------------------- parts supply network (BLK-004)
 *
 * The four collections behind the eight parts-network screens, which all
 * rendered an honest "no data source yet" shell. No design fixture — the
 * shapes are declared here rather than inferred, like `NotificationRow`.
 *
 * Nothing in this domain crosses the tenant boundary: every row belongs to one
 * organization, and a `memberId` names a counterparty in *this* tenant's own
 * directory, never a foreign org. `direction` is what makes that honest — an
 * `incoming` request is one this workshop recorded as sent to it. See
 * `server/drizzle/0024_parts_network.sql`. */

/** A participant this workshop trades parts with. `supplierId` points at the
 *  matching `suppliers` row when the member is also a vendor of record, rather
 *  than duplicating the vendor concept. */
export interface PartsNetworkMemberRow extends EntityMeta {
  id: string
  code: string
  name: string
  nameAr: string | null
  kind: 'garage' | 'dealer' | 'store' | 'supplier'
  city: string | null
  contactName: string | null
  contactPhone: string | null
  contactEmail: string | null
  supplierId: string | null
  status: 'active' | 'pending' | 'suspended'
  ratingTenths: number | null
  /** `46` presented as `4.6`; null when unrated, never a fabricated default. */
  rating: number | null
  notes: string | null
}

/** A part request. `outgoing` went out to the network, `incoming` came in from
 *  a member — the Incoming view is a filtered read over this one collection,
 *  not a second table. `quotationCount` and every `*At` are server-maintained. */
export interface PartsNetworkRequestRow extends EntityMeta {
  id: string
  code: string
  direction: 'outgoing' | 'incoming'
  memberId: string | null
  memberName: string | null
  partSku: string | null
  partName: string
  partNumber: string | null
  qty: number
  urgency: 'low' | 'normal' | 'high' | 'urgent'
  vehicleInfo: string | null
  jobCode: string | null
  neededBy: string | null
  status: 'open' | 'quoted' | 'ordered' | 'closed' | 'cancelled'
  quotationCount: number
  quotedAt: string | null
  orderedAt: string | null
  closedAt: string | null
  notes: string | null
}

/** A member's offer against a request. `accepted` is unreachable through the
 *  generic `PATCH` — accepting also rejects the siblings and raises the order,
 *  so it goes through `partsNetwork.acceptQuotation` (live only). */
export interface PartsNetworkQuotationRow extends EntityMeta {
  id: string
  code: string
  requestId: string
  memberId: string | null
  memberName: string
  unitPriceHalalas: number
  unitPrice: string
  qtyAvailable: number
  leadTimeDays: number | null
  condition: 'new' | 'used' | 'oem' | 'aftermarket'
  warrantyMonths: number | null
  status: 'pending' | 'accepted' | 'rejected' | 'withdrawn'
  acceptedAt: string | null
  rejectedAt: string | null
  notes: string | null
}

/** An accepted quotation, become an order. `outbound` is one this workshop
 *  placed, `inbound` one it is fulfilling; the total is computed server-side. */
export interface PartsNetworkOrderRow extends EntityMeta {
  id: string
  code: string
  requestId: string | null
  quotationId: string | null
  memberId: string | null
  memberName: string
  direction: 'outbound' | 'inbound'
  partName: string
  qty: number
  unitPriceHalalas: number
  totalHalalas: number
  total: string
  status: 'placed' | 'shipped' | 'received' | 'cancelled'
  trackingRef: string | null
  expectedAt: string | null
  shippedAt: string | null
  receivedAt: string | null
  cancelledAt: string | null
  notes: string | null
}

export interface BankStatementRow extends EntityMeta {
  date: string
  description: string
  reference: string
  account: string
  amount: string
  amountHalalas: number
  direction: 'credit' | 'debit'
  matched: boolean
  matchedReceiptId: string | null
}

/** A per-device DTC reading, as `GET /diagnostics/readings` presents it
 *  (F-029). No design fixture — the device↔dtc link is new — so the shape is
 *  declared here, like `BranchRow`. Read-only through the collection; the writes
 *  are the OBD command routes, which touch the external bridge. `mock` is true
 *  when the reading came from the mock bridge rather than a live scan. */
/** One support ticket and the thread recorded on it.
 *
 *  No design fixture: the table pre-dates any screen that reads it, so the
 *  shape is declared here like `BranchRow`. Read-only through the collection —
 *  a ticket is opened by a support flow that does not exist yet, and `thread`
 *  is `jsonb` of unverified shape, so nothing writes into it generically.
 *
 *  `messages` is the thread's length, not its content. Its entries are
 *  `unknown[]`: nothing validates an author, a body or a timestamp, so the
 *  count of recorded entries is the one honest thing the server serves from it.
 *  `assignee` is a user id and `''` when nobody holds the ticket. */
export interface SupportTicketRow extends EntityMeta {
  subject: string
  body: string
  priority: string
  status: string
  assignee: string
  messages: number
}

/* ── BLK-013 pack T: time & attendance ── */
/** A technician punch, as `GET /time-clock/entries` presents it
 *  (`server/src/registry.ts`, `timeClockEntries`). Read-only through the
 *  collection: every time on it came from the server's clock
 *  (`timeClockApi.clockIn()` and friends), and only a manager correction —
 *  audited, with a reason — writes any other value. Integer minutes only;
 *  `workedMinutes` is null while the shift is open. */
export interface TimeClockEntryRow extends EntityMeta {
  technicianId: string
  technicianName: string
  /** `YYYY-MM-DD`: the clock-in's local date in the org's policy time zone. */
  workDate: string
  clockInAt: string
  clockOutAt: string | null
  onBreakSince: string | null
  breakMinutes: number
  workedMinutes: number | null
  status: 'open' | 'on_break' | 'closed' | 'voided'
  note: string
  corrected: boolean
  correctedAt: string | null
  correctionReason: string | null
  originalClockInAt: string | null
  originalClockOutAt: string | null
  /* The punch-time attendance evidence (CC-05). Micro-degrees, recorded once
   * at the instant of the punch and never between punches, so these are the
   * only coordinates the time clock holds. `null` throughout when the garage
   * had the location check off — an absence, not a zero.
   *
   * The verified credential id is deliberately absent: the server stores it
   * but does not present it, so a screen cannot fingerprint a colleague's
   * device from a punch list. */
  latMicro: number | null
  lngMicro: number | null
  accuracyM: number | null
  locationStatus: 'inside' | 'outside' | null
  outsideReason: string | null
  biometricVerified: boolean | null
  approvalStatus: 'none' | 'pending' | 'approved' | 'rejected'
  approvedAt: string | null
  clockOutLatMicro: number | null
  clockOutLngMicro: number | null
  clockOutAccuracyM: number | null
  clockOutLocationStatus: 'inside' | 'outside' | null
  clockOutOutsideReason: string | null
  clockOutBiometricVerified: boolean | null
}
/* ── end pack T ── */

export interface ObdReadingRow extends EntityMeta {
  deviceId: string
  deviceCode: string
  dtc: string
  desc: string
  severity: string
  source: string
  cleared: boolean
  at: string | null
  mock: boolean
}

/** A saved report definition, as `GET /saved-reports` presents it (F-028). No
 *  design fixture — the builder could not persist in the prototype — so the
 *  shape is declared here. Writable through the collection. */
export interface SavedReportRow extends EntityMeta {
  name: string
  source: string
  owner: string
  definition: Record<string, unknown>
}

/** An insurance policy, as `GET /insurance-policies` presents it (vertical A).
 *  No design fixture — the financial-products surfaces were mock in the
 *  prototype — so the shape is declared here, like `BranchRow`. Read-only through
 *  the collection. Money crosses formatted, with the raw halalas beside it. */
export interface InsurancePolicyRow extends EntityMeta {
  policyNumber: string
  insurer: string
  type: 'comprehensive' | 'third_party' | 'own_damage'
  holder: string
  customerId: string | null
  vehicleId: string | null
  vehicleLabel: string
  premium: string
  premiumHalalas: number
  coverage: string
  coverageHalalas: number
  start: string
  end: string
  status: 'active' | 'expired' | 'cancelled'
}

/** An insurance claim, as `GET /insurance-claims` presents it (vertical A). No
 *  design fixture, so declared here. Read-only through the collection; the
 *  lifecycle (submit/approve/reject/pay) is the bespoke `insuranceClaims` API
 *  below. `amountApproved` is null until the claim is approved. NS7 case
 *  fields (incident type, fault, liability, coverage, next action) ride the
 *  same row — the server presents them, the client never invents them. */
export interface InsuranceClaimRow extends EntityMeta {
  claimNumber: string
  policyId: string | null
  policyNumber: string
  vehicleId: string | null
  vehicleLabel: string
  jobCardId: string | null
  amountClaimed: string
  amountClaimedHalalas: number
  amountApproved: string | null
  amountApprovedHalalas: number | null
  status: 'submitted' | 'under_review' | 'approved' | 'rejected' | 'paid'
  incidentDate: string
  description: string
  submittedBy: string | null
  approvedBy: string | null
  /* ── NS7 case fields ── */
  incidentId?: string | null
  incidentType?: string
  faultStatus?: string
  claimantType?: string
  reportSource?: string
  reportReference?: string | null
  liabilityStatus?: string
  coverageStatus?: string
  totalLossFlag?: boolean
  customerContribution?: string | null
  customerContributionHalalas?: number
  nextAction?: string | null
  nextUpdateDue?: string | null
}

/** NS7: the seven case answers `GET /insurance-claims/:id/case` computes — what
 *  happened, the coverage picture, who acts next, what is missing, when the
 *  next update is due, the verified customer contribution, and what closure
 *  needs. Every string is the server's; the client displays, never rephrases
 *  into a decision. Nested rows (`incident`, `parties`, `timeline`,
 *  `repairAuthorizations`, `supplements`) are the same presented shapes the
 *  collection routers serve. */
export interface InsuranceCaseSummary extends EntityMeta {
  whatHappened: string
  coverageSummary: string
  whoActsNext: string
  missingItems: string[]
  nextUpdateDue: string | null
  verifiedContributionHalalas: number
  closureRequirements: string[]
  incidentType?: string
  liabilityStatus?: string
  coverageStatus?: string
  incident: Record<string, unknown> | null
  parties: Record<string, unknown>[]
  repairAuthorizations: Record<string, unknown>[]
  supplements: Record<string, unknown>[]
  timeline: Record<string, unknown>[]
}

/** A repair authorization, as the case layer's authorize endpoint presents it.
 *  Money is integer halalas. Status is the server's (`authorized`,
 *  `superseded`). */
export interface InsuranceRepairAuthorizationRow extends EntityMeta {
  authorizationNumber: string
  claimId: string
  jobCardId: string | null
  authorizedRepairer: string | null
  scopeSummary: string
  authorizedHalalas: number
  customerContributionHalalas: number
  status: string
  authorizedAt: string | null
  expiresAt: string | null
  source: string
  externalRef: string | null
  notes: string | null
}

/** A claim supplement, as the case layer's supplement endpoints present it. */
export interface InsuranceClaimSupplementRow extends EntityMeta {
  supplementNumber: string
  claimId: string
  authorizationId: string | null
  description: string
  amountHalalas: number
  status: string
  insurerResponse: string | null
  respondedAt: string | null
  respondedBy: string | null
  responseNotes: string | null
  evidenceRefs: string | null
}

/** The create body `POST /insurance-claims/:id/authorize` accepts. The server
 *  requires an approved claim, `insurance:a`, and the caller's ceiling. */
export interface InsuranceAuthorizationInput {
  claimId: string
  authorizedHalalas: number
  scopeSummary: string
  authorizedRepairer?: string
  customerContributionHalalas?: number
  notes?: string
}

/** The create body `POST /insurance-claims/:id/supplements` accepts. The server
 *  refuses supplements on rejected/paid claims and requires `insurance:c`. */
export interface InsuranceSupplementInput {
  claimId: string
  description: string
  amountHalalas: number
  authorizationId?: string
}

/** The body `POST /insurance-supplements/:id/respond` accepts. A partial
 *  response requires an approved amount that does not exceed the supplement. */
export interface InsuranceSupplementRespondInput {
  insurerResponse: 'approved' | 'rejected' | 'partial'
  responseNotes?: string
  approvedAmountHalalas?: number
}


/** An auto-loan contract, as `GET /loan-contracts` presents it (vertical A). No
 *  design fixture, so declared here. Read-only; the monthly instalment is the
 *  amortised figure the server computes at origination. */
export interface LoanContractRow extends EntityMeta {
  contractNumber: string
  borrower: string
  customerId: string | null
  principal: string
  principalHalalas: number
  rateBps: number
  termMonths: number
  start: string
  status: 'active' | 'settled' | 'defaulted' | 'cancelled'
  monthlyInstalment: string
  monthlyInstalmentHalalas: number
}

/** A loan repayment, as `GET /loan-repayments` presents it (vertical A). No
 *  design fixture, so declared here. Read-only; the monthly instalment is the
 *  amortised figure the server computes at origination. */
export interface LoanRepaymentRow extends EntityMeta {
  contractId: string | null
  contractNumber: string
  sequence: number
  dueDate: string
  amountDue: string
  amountDueHalalas: number
  amountPaid: string
  amountPaidHalalas: number
  paidDate: string | null
  status: 'due' | 'paid' | 'overdue'
}

/** An insurance incident, as `GET /insurance-incidents` presents it (NS7).
 *  No design fixture, so declared here. Writable through the collection,
 *  gated on `insurance:c`. */
export interface InsuranceIncidentRow extends EntityMeta {
  incidentNumber: string
  occurredAt: string
  location: string | null
  city: string | null
  description: string
  incidentType: string
  faultStatus: string
  reportSource: string
  reportReference: string | null
  reportDate: string | null
  customerId: string | null
}

/** An insurance ecosystem provider, as `GET /insurance-providers` presents it
 *  (NS7 register). No design fixture, so declared here. `deliveryMode` is how
 *  work is handed over (MANUAL/HANDOFF/API); `readiness` is how verified the
 *  connection is (UNVERIFIED/BLOCKED/SANDBOX/LIVE) — the two are separate on
 *  purpose, and LIVE is refused by the writer without an official URL and an
 *  evidence date. */
export interface InsuranceProviderRow extends EntityMeta {
  code: string
  name: string
  category: string
  deliveryMode: string
  readiness: string
  capabilities: string[]
  officialUrl: string | null
  evidenceDate: string | null
  activationBlocker: string | null
}

/** An employee, as `GET /employees` presents it (vertical B). No design fixture,
 *  so declared here. **Salary is sensitive**: both `salary` and `salaryHalalas`
 *  arrive null for a role the `Employee salary` field rule hides pay from, so
 *  each is nullable. Writable through the collection; gated on `hr`. */
export interface EmployeeRow extends EntityMeta {
  employeeNumber: string
  name: string
  nameAr: string
  title: string
  departmentId: string | null
  hireDate: string
  status: 'active' | 'on_leave' | 'terminated'
  salary: string | null
  salaryHalalas: number | null
  /** BLK-013 pack U: the login this employee signs in with, or null. */
  userId?: string | null
}

/** A payroll run, as `GET /payroll/runs` presents it (vertical B). The totals
 *  are frozen from the lines when the run is posted (`POST /payroll/runs/:id/
 *  post`); a posted run cannot be reopened or edited. Pay figures arrive null
 *  for a role the salary rule hides pay from. */
export interface PayrollRunRow extends EntityMeta {
  period: string
  status: 'draft' | 'posted'
  grossPay: string | null
  grossPayHalalas: number | null
  allowances: string | null
  allowancesHalalas: number | null
  deductions: string | null
  deductionsHalalas: number | null
  netPay: string | null
  netPayHalalas: number | null
  postedAt: string | null
}

/** A payroll line, as `GET /payroll/lines` presents it (vertical B). The net is
 *  computed on the server as gross + allowances − deductions. Pay figures are
 *  redacted exactly as the run's are. */
export interface PayrollLineRow extends EntityMeta {
  payrollRunId: string
  employeeId: string
  employeeName: string
  grossPay: string | null
  grossPayHalalas: number | null
  allowances: string | null
  allowancesHalalas: number | null
  deductions: string | null
  deductionsHalalas: number | null
  netPay: string | null
  netPayHalalas: number | null
}

/** A timesheet, as `GET /timesheets` presents it (vertical B). Worked minutes
 *  are the stored integer; `hours` is the decimal presentation. */
export interface TimesheetRow extends EntityMeta {
  employeeId: string
  employeeName: string
  workDate: string
  clockIn: string | null
  clockOut: string | null
  minutes: number
  hours: number
  status: 'submitted' | 'approved' | 'rejected'
}

/** A leave request, as `GET /leave-requests` presents it (vertical B). The
 *  approve/reject decision is the bespoke leave-request API; the approver is
 *  recorded for segregation of duties. */
export interface LeaveRequestRow extends EntityMeta {
  employeeId: string
  employeeName: string
  type: 'annual' | 'sick' | 'unpaid' | 'other'
  startDate: string
  endDate: string
  days: number
  status: 'submitted' | 'approved' | 'rejected'
  reason: string | null
  approverId: string | null
}

/** A training course, as `GET /training/courses` presents it (BLK-004). No
 *  design fixture, so the shape is declared here like `EmployeeRow`.
 *
 *  Note what is absent: no `enrolled` and no `completion`. Those are aggregates
 *  over `trainingEnrolments`, not properties of a course, and
 *  `screens/hr/TrainingLMS.tsx` counts the roster for them — so neither can
 *  drift from the enrolments it describes. `durationMinutes` is the one recorded
 *  number, and correctly so: how long a course takes to sit is a property of the
 *  course, and no roster knows it.
 *
 *  Writable through the generic collection: publishing and archiving are plain
 *  `PATCH`es, and `publishedAt`/`archivedAt` are derived server-side from the
 *  status transition rather than accepted as input. */
export interface TrainingCourseRow extends EntityMeta {
  /** The catalogue code, `TRN-0001` — the id the detail route accepts. */
  id: string
  code: string
  title: string
  titleAr: string | null
  category: 'safety' | 'technical' | 'customer_service' | 'compliance'
  durationMinutes: number
  status: 'draft' | 'active' | 'archived'
  publishedAt: string | null
  archivedAt: string | null
  notes: string | null
}

/** One employee's enrolment on one course, as `GET /training/enrolments`
 *  presents it (BLK-004). This is the collection a course's head count and
 *  completion percentage are *counted from*: `enrolled` is the rows naming a
 *  course minus the withdrawn ones, and completion is how many of those are
 *  `completed`.
 *
 *  `withdrawn` is a state rather than a deletion — somebody who started and
 *  stopped is a fact about the course — and is excluded from both the count and
 *  the completion denominator. `completedAt` is derived from the status
 *  transition server-side, never posted. */
export interface TrainingEnrolmentRow extends EntityMeta {
  courseCode: string
  employeeId: string
  employeeName: string
  status: 'enrolled' | 'in_progress' | 'completed' | 'withdrawn'
  completedAt: string | null
  notes: string | null
}

/** A supplier, as `GET /procurement/suppliers` presents it (F-022). No design
 *  fixture — the parts network carried only free-text supplier names — so the
 *  shape is declared here, like `BranchRow`. Writable through the collection;
 *  gated on `procurement`. */
export interface SupplierRow extends EntityMeta {
  id: string
  code: string
  name: string
  nameAr: string | null
  contact: string | null
  contactPhone: string | null
  contactEmail: string | null
  status: 'active' | 'inactive'
  /** The supplier's partner (finance F1-05). */
  partnerId?: string | null
}

/** A requisition, as `GET /procurement/requisitions` presents it (F-022). No
 *  design fixture, so declared here. Read-only through the collection; the
 *  lifecycle (create/submit/approve/reject) is the bespoke `procurement` API
 *  below. The estimated total is summed from the lines by the server. */
export interface RequisitionRow extends EntityMeta {
  id: string
  code: string
  requester: string
  department: string | null
  priority: 'low' | 'normal' | 'high' | 'urgent'
  status: 'draft' | 'submitted' | 'approved' | 'rejected' | 'ordered'
  neededBy: string | null
  amount: string
  estimatedTotalHalalas: number
  notes: string | null
  submittedBy: string | null
  approvedBy: string | null
}

/** A purchase order, as `GET /procurement/purchase-orders` presents it (F-022).
 *  No design fixture, so declared here. Read-only through the collection; the
 *  lifecycle (raise/approve/receive) is the bespoke `procurement` API below. The
 *  total is the server's subtotal + VAT of the lines, never client-computed. */
export interface PurchaseOrderRow extends EntityMeta {
  id: string
  code: string
  supplierId: string | null
  supplierName: string
  requisitionId: string | null
  status: 'draft' | 'approved' | 'sent' | 'receiving' | 'received' | 'closed'
  amount: string
  subtotalHalalas: number
  taxHalalas: number
  totalHalalas: number
  orderedAt: string | null
  expectedAt: string | null
  submittedBy: string | null
  approvedBy: string | null
  /** The workshop the goods are delivered to — the branch the order belongs
   *  to. Null for an order that belongs to the organization rather than to
   *  one branch. */
  branchId?: string | null
  /** When it was approved and when its last line arrived (BLK-013 wave 2) —
   *  derived from the transitions server-side, never sent. */
  approvedAt?: string | null
  receivedAt?: string | null
}

/** An auto-reorder rule, as `GET /reorder-rules` presents it (BLK-013 wave 2,
 *  pack AB). One live rule per part; writable through the collection under
 *  `inventory`. `pausedAt`, `lastTriggeredAt` and `lastRequisitionId` are the
 *  server's — derived from the lifecycle and the evaluation, never sent. The
 *  part's stock and whether the rule is due are joined by
 *  `procurementInsights.reorderStatus()`, not carried here. */
export interface ReorderRuleRow extends EntityMeta {
  partId: string
  reorderPoint: number
  reorderQty: number
  preferredSupplierId: string | null
  status: 'active' | 'paused'
  pausedAt: string | null
  lastTriggeredAt: string | null
  lastRequisitionId: string | null
  notes: string | null
}

/** A purchase-order line, as `GET /procurement/purchase-orders/:id/lines`
 *  presents it (F-022). `receivedQty` is the running total the receiving route
 *  maintains under `received ≤ ordered`. */
export interface PurchaseOrderLineRow {
  _id: string
  partSku: string | null
  description: string
  descriptionAr: string | null
  qty: number
  receivedQty: number
  unitPriceHalalas: number
  lineTotalHalalas: number
  sort: number
}

/** A requisition line, as `GET /procurement/requisitions/:id/lines` presents it
 *  (F-022). The estimated unit price is the budget figure at request time. */
export interface RequisitionLineRow {
  _id: string
  partSku: string | null
  description: string
  descriptionAr: string | null
  qty: number
  estUnitPriceHalalas: number
  sort: number
}

/** A fixture-backed collection's row: the design shape (`generated/tables.ts`,
 *  literally the JSON the `.dc.html` prototypes carried) plus the entity
 *  metadata every real record has. `EntityMeta`'s fields are optional, same as
 *  `BranchRow`/`FeedbackRow`/every other hand-declared row below, because the
 *  mock's seed rows do not carry them either — only `create`/`update` mint one
 *  (F-020: this used to be missing project-wide, so most screens re-declared
 *  `& { _id?: string }` themselves, one guess per file). */
export type WithMeta<TRow> = TRow & EntityMeta

/** Columns `GET /vehicles` serves that the design fixture never carried
 *  (F-020) — every screen reading vehicles used to widen `RowOf<'vehicles'>`
 *  with its own copy of this. */
export type VehicleRow = WithMeta<(typeof T.VEHICLES)[number]> & {
  vin?: string | null
  mileageKm?: number
  customerId?: string | null
}

/** Columns `GET /customers` serves that the design fixture never carried
 *  (F-020), same story as `VehicleRow`. `totalSpentHalalas` is the halalas
 *  figure `spent` is formatted from — see `customerRow` in
 *  `packages/contract`. */
export type CustomerRow = WithMeta<(typeof T.CUSTOMERS)[number]> & {
  email?: string | null
  type?: 'individual' | 'fleet'
  totalSpentHalalas?: number
  /** The customer's partner (finance F1-05). */
  partnerId?: string | null
}

/** `costHalalas` is redacted (null) for a role the margin field rule hides it
 *  from, and every column here is absent entirely from the design fixture
 *  either way (F-020) — `Inventory.tsx` and `ProcurementPurchaseOrder.tsx`
 *  each re-declared this same set by hand as a local `PartExtras`. */
export type PartRow = WithMeta<(typeof T.PARTS)[number]> & {
  reserved?: number
  available?: number
  priceHalalas?: number
  costHalalas?: number | null
  backorderable?: boolean
  /** The `warehouseZones.code` this part is racked in, or null when it has not
   *  been put away yet (BLK-004). This is the field `InternalWarehouse.tsx`
   *  groups on, which is what makes each zone's item count and utilisation
   *  *derived* from the stock rather than a number typed onto the zone. Unlike
   *  the other extras here it is present in the fixture build too (see
   *  `PART_ZONE_CODES`), because Golden Path 7 asserts a real per-zone
   *  utilisation with no API at all. */
  zoneCode?: string | null
}

/** A warehouse zone — a bay, rack or bin stock is put away in (BLK-004), as
 *  `GET /warehouse-zones` presents it. No design fixture; the shape is
 *  declared here rather than inferred, like `EquipmentWarrantyRow`.
 *
 *  Note what is absent: no `itemCount`, no `utilization`. Those are facts about
 *  stock, not about the bay, and `screens/inventory/InternalWarehouse.tsx`
 *  derives them by grouping `parts` on `zoneCode`, so they cannot drift from
 *  the inventory they describe. `capacityUnits` is the one recorded number, and
 *  correctly so: how many units a bay holds is a property of the bay.
 *
 *  Writable through the generic collection: the lifecycle move a bay makes
 *  (`active` ⇄ `maintenance`) is a plain `PATCH`, and `maintenanceSince` is
 *  derived server-side from that transition rather than accepted as input. */
export interface WarehouseZoneRow extends EntityMeta {
  id: string
  code: string
  name: string
  nameAr: string | null
  kind: 'storage' | 'receiving' | 'shipping' | 'cold' | 'hazmat'
  capacityUnits: number
  status: 'active' | 'maintenance' | 'closed'
  maintenanceSince: string | null
  notes: string | null
}

/** `scheduledDate`/`startMinute` are the machine values `timeLabel` is
 *  rendered from; the design fixture carries only the label (F-020). */
export type AppointmentRow = WithMeta<(typeof T.APPOINTMENTS)[number]> & {
  scheduledDate?: string | null
  startMinute?: number
  /** The vehicle label's parts and the VIN taken at booking (0052), plus the
   *  ids behind the names, so an edit reopens on the same records. Null on a
   *  booking made with a label only; absent on a fixture row. */
  vehicleBrand?: string | null
  vehicleSeries?: string | null
  vehicleModel?: string | null
  vehicleYear?: number | null
  vin?: string | null
  technicianId?: string | null
  customerId?: string | null
  /** The series this booking is one date of, or null for a one-off (MM-10). */
  seriesId?: string | null
}

/** The VAT breakdown and document chain `GET /invoices` serves beside the
 *  design's `amount`/`due` strings (F-029, F-020). */
export type InvoiceRow = WithMeta<(typeof T.INVOICES)[number]> & {
  subtotalHalalas?: number
  taxHalalas?: number
  discountHalalas?: number
  totalHalalas?: number
  paidHalalas?: number
  balanceHalalas?: number
  jobCardId?: string | null
  estimateId?: string | null
} & InvoiceAccountingFacts

/** The VAT breakdown and approval chain `GET /estimates` serves beside the
 *  design's `amount` string (F-029, F-020). */
export type EstimateRow = WithMeta<(typeof T.ESTIMATES)[number]> & {
  subtotalHalalas?: number
  taxHalalas?: number
  discountHalalas?: number
  totalHalalas?: number
  jobCardId?: string | null
  submittedBy?: string | null
  approvedBy?: string | null
}
