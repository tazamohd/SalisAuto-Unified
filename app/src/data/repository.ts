/** The seam between screens and their data.
 *
 *  Screens never import the mock tables directly — they go through a
 *  `Repository`. Swapping the fixtures for the REST API in `API_ENDPOINTS.md`
 *  is then a matter of setting `VITE_API_URL`, and no screen has to move. That
 *  is the whole point of this file: the shape below is the contract, and both
 *  implementations satisfy it.
 *
 *  Money crossing this boundary is already formatted by the server. A row also
 *  carries the underlying halalas (`totalHalalas`, `amountHalalas`, …) for the
 *  rare case a screen needs to compare two amounts — but a total a screen
 *  computes is a display convenience, never a value the server will accept
 *  back.
 */
import * as T from './generated/tables'
import type {
  CalibrationEquipmentRow,
  CalibrationRecordRow,
  CalibrationStatus,
  ComplianceObligationRow,
  ComplianceSummary,
  ContractRow,
  ContractsSummary,
  NonconformityRow,
  QualitySummary,
  SafetyIncidentRow,
  SafetySummary,
  WasteDisposalRow,
} from './compliance-types'

/* ------------------------------------------------------------------- types */

/** The standard list query from `API_ENDPOINTS.md`. */
export interface Query {
  page?: number
  pageSize?: number
  /** `field` or `field:asc` / `field:desc`. */
  sort?: string
  /** Free-text search across the collection's searchable columns. */
  q?: string
  filter?: Record<string, string | number | boolean>
  includeDeleted?: boolean
}

export interface PageMeta {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

/** The pagination envelope every list endpoint returns. */
export interface Paged<TRow> {
  rows: readonly TRow[]
  page: PageMeta
}

/** Server-assigned fields present on every row the API returns. The mock rows
 *  do not carry them, which is why they are optional here rather than
 *  required — a screen must not depend on one existing. */
export interface EntityMeta {
  _id?: string
  _version?: number
  _createdAt?: string
  _updatedAt?: string
}

export interface MutationOptions {
  /** The row version the caller read. A mismatch is a 409, not an overwrite. */
  version?: number
  /** Replay protection for anything that moves money or stock. */
  idempotencyKey?: string
  /** Recorded in the audit trail beside the change. */
  reason?: string
}

export type RepositoryErrorCode =
  | 'bad_request'
  | 'validation_failed'
  | 'unauthenticated'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'version_conflict'
  | 'idempotency_conflict'
  | 'rule_violated'
  | 'approval_required'
  | 'rate_limited'
  /** An integration exists as an adapter but has no credentials configured
   *  (the OBD bridge, SMS/WhatsApp, SSO/WebAuthn) — the server's real code,
   *  mirrored from `packages/contract`'s `ErrorCode`. Screens already branch
   *  on `error.status === 503` for this (workshop/api.ts's
   *  `isExternalDependency`); naming the code here just lets that check stop
   *  casting `error.code as string` to compare against a literal outside the
   *  union. */
  | 'external_dependency_unavailable'
  | 'internal'
  | 'network'
  | 'unsupported'

/** A failure a screen can act on: `version_conflict` prompts a reload,
 *  `approval_required` names the ceiling, `forbidden` is final. */
export class RepositoryError extends Error {
  readonly code: RepositoryErrorCode
  readonly field?: string
  readonly status?: number
  readonly requestId?: string

  constructor(
    code: RepositoryErrorCode,
    message: string,
    options: { field?: string; status?: number; requestId?: string } = {},
  ) {
    super(message)
    this.name = 'RepositoryError'
    this.code = code
    this.field = options.field
    this.status = options.status
    this.requestId = options.requestId
  }
}

export function isVersionConflict(error: unknown): boolean {
  return error instanceof RepositoryError && error.code === 'version_conflict'
}

/** A collection of rows. Reads are implemented by both repositories; writes
 *  need a server, and the mock refuses them rather than pretending. */
export interface Collection<TRow> {
  list(query?: Query): Promise<Paged<TRow>>
  get(id: string): Promise<TRow>
  create(input: Partial<TRow>, options?: MutationOptions): Promise<TRow>
  update(id: string, patch: Partial<TRow>, options?: MutationOptions): Promise<TRow>
  delete(id: string): Promise<void>
  bulkCreate(inputs: readonly Partial<TRow>[]): Promise<TRow[]>
  bulkUpdate(ids: readonly string[], patch: Partial<TRow>): Promise<TRow[]>
  bulkDelete(ids: readonly string[]): Promise<void>
}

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

/** One overlay drawn on a piece of DVHC evidence, in the media's own 0–1
 *  fractional coordinates. Mirrors `packages/contract/src/entities/inspection.ts`'s
 *  `inspectionAnnotation`. */
export interface InspectionAnnotation {
  type: 'arrow' | 'box' | 'text'
  x: number
  y: number
  x2?: number
  y2?: number
  text?: string
  color: 'blue' | 'orange'
}

/** A DVHC inspection finding, as `GET /inspection-findings` presents it
 *  (Sprint 2, P0). No design fixture — the capability is new — so the shape is
 *  declared here rather than inferred, like `DeclinedJobRow`. Read-only
 *  through the collection except for `PATCH` (severity, notes, the estimate
 *  line link); creation is only ever `POST /job-cards/:id/inspection-findings`
 *  (`screens/workshop/inspection-api.ts`), never this collection's `POST`. */
export interface InspectionFindingRow extends EntityMeta {
  jobCardId: string
  category: string
  categoryAr: string | null
  item: string
  itemAr: string | null
  severity: 'ok' | 'monitor' | 'attention' | 'urgent' | 'unsafe'
  /** Shop-only. Server-redacted to `null` for a customer-scoped principal —
   *  see `server/src/registry.ts`'s `REDACTIONS` — so this can genuinely be
   *  `null` here even on a row the caller may otherwise fully read. */
  internalNote: string | null
  customerNote: string | null
  estimateLineId: string | null
  recordedBy: string | null
}

/** The photo/video evidence attached to a finding, as `GET /inspection-media`
 *  presents it. `url` is the only way to reach the bytes — never a storage
 *  path — and works the same way whether the row came from this collection or
 *  from a health-check report. Read-only except for `PATCH` (`annotations`);
 *  creation is only ever the multipart `POST /inspection-findings/:id/media`. */
export interface InspectionMediaRow extends EntityMeta {
  findingId: string
  jobCardId: string
  kind: 'photo' | 'video'
  stage: 'before' | 'after'
  mimeType: string
  sizeBytes: number
  annotations: InspectionAnnotation[]
  uploadedBy: string | null
  url: string
}

/** The six items `WorkshopDelivery.tsx`'s checklist walks. Mirrors
 *  `packages/contract/src/entities/deliverySignoff.ts`'s
 *  `deliverySignoffChecklist`. */
export interface DeliverySignoffChecklist {
  customerNotified: boolean
  keysReturned: boolean
  documentsReady: boolean
  invoiceAttached: boolean
  cleaned: boolean
  qualityCheck: boolean
}

/** Customer sign-off at delivery, as `GET /delivery-signoffs` presents it
 *  (Sprint 2, P0). No design fixture — the capability is new — so the shape
 *  is declared here rather than inferred, like `InspectionFindingRow`.
 *  Read-only through the collection except for `PATCH` (checklist,
 *  odometer); creation is only ever the multipart
 *  `POST /job-cards/:id/delivery-signoff` (`screens/workshop/delivery-api.ts`),
 *  never this collection's `POST`. */
export interface DeliverySignoffRow extends EntityMeta {
  jobCardId: string
  signedByName: string
  agreedAt: string
  checklist: DeliverySignoffChecklist
  odometerOut: number | null
  mimeType: string
  sizeBytes: number
  /** `GET /delivery-signoffs/:id/signature` — the only way to reach the
   *  signature image's bytes, never a storage path. */
  url: string
}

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
 *  below. `amountApproved` is null until the claim is approved. */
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
 *  design fixture, so declared here. Read-only; the schedule's amounts sum to
 *  principal + interest across the contract. */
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
type WithMeta<TRow> = TRow & EntityMeta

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
}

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
  purpose: 'walkaround' | 'qc'
  jobCardId: string | null
  walkaroundId: string | null
  caption: string | null
  mimeType: string
  sizeBytes: number
  url: string
}

export interface ChecklistPoint {
  key: string
  label: string
  labelAr?: string
}

export interface ChecklistTemplateRow extends EntityMeta {
  name: string
  nameAr: string | null
  items: ChecklistPoint[]
  itemCount: number
  active: boolean
}

export type ChecklistResult = 'pass' | 'fail' | 'na'

export interface ChecklistAnswerRow {
  key: string
  result: ChecklistResult
  note?: string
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

export interface Repository {
  branches: Collection<BranchRow>
  vehicles: Collection<VehicleRow>
  invoices: Collection<InvoiceRow>
  invoiceLines: Collection<WithMeta<(typeof T.INVOICE_LINES)[number]>>
  invoicePayments: Collection<WithMeta<(typeof T.INVOICE_PAYMENTS)[number]>>
  jobs: Collection<WithMeta<(typeof T.JOBS)[number]>>
  appointments: Collection<AppointmentRow>
  estimates: Collection<EstimateRow>
  declinedJobs: Collection<DeclinedJobRow>
  inspectionFindings: Collection<InspectionFindingRow>
  inspectionMedia: Collection<InspectionMediaRow>
  deliverySignoffs: Collection<DeliverySignoffRow>
  cannedJobs: Collection<CannedJobRow>
  customers: Collection<CustomerRow>
  fleets: Collection<WithMeta<(typeof T.FLEETS)[number]>>
  parts: Collection<PartRow>
  warehouseZones: Collection<WarehouseZoneRow>
  technicians: Collection<WithMeta<(typeof T.TECHS)[number]>>
  services: Collection<WithMeta<(typeof T.SERVICES)[number]>>
  leads: Collection<WithMeta<(typeof T.LEADS)[number]>>
  opportunities: Collection<WithMeta<(typeof T.OPPORTUNITIES)[number]>>
  campaigns: Collection<WithMeta<(typeof T.CAMPAIGNS)[number]>>
  segments: Collection<WithMeta<(typeof T.SEGMENTS)[number]>>
  crmTasks: Collection<WithMeta<(typeof T.CRM_TASKS)[number]>>
  feedback: Collection<FeedbackRow>
  chartOfAccounts: Collection<WithMeta<(typeof T.ACCOUNTS_COA)[number]>>
  journalEntries: Collection<WithMeta<(typeof T.JOURNAL_ENTRIES)[number]>>
  expenses: Collection<WithMeta<(typeof T.EXPENSES_DATA)[number]>>
  bankStatements: Collection<BankStatementRow>
  savedReports: Collection<SavedReportRow>
  insurancePolicies: Collection<InsurancePolicyRow>
  insuranceClaims: Collection<InsuranceClaimRow>
  loanContracts: Collection<LoanContractRow>
  loanRepayments: Collection<LoanRepaymentRow>
  employees: Collection<EmployeeRow>
  payrollRuns: Collection<PayrollRunRow>
  payrollLines: Collection<PayrollLineRow>
  timesheets: Collection<TimesheetRow>
  leaveRequests: Collection<LeaveRequestRow>
  trainingCourses: Collection<TrainingCourseRow>
  trainingEnrolments: Collection<TrainingEnrolmentRow>
  suppliers: Collection<SupplierRow>
  requisitions: Collection<RequisitionRow>
  purchaseOrders: Collection<PurchaseOrderRow>
  reorderRules: Collection<ReorderRuleRow>
  equipmentWarranties: Collection<EquipmentWarrantyRow>
  notifications: Collection<NotificationRow>
  dashboardWidgets: Collection<DashboardWidgetPrefRow>
  partsNetworkMembers: Collection<PartsNetworkMemberRow>
  partsNetworkRequests: Collection<PartsNetworkRequestRow>
  partsNetworkQuotations: Collection<PartsNetworkQuotationRow>
  partsNetworkOrders: Collection<PartsNetworkOrderRow>
  receipts: Collection<WithMeta<(typeof T.RECEIPTS)[number]>>
  departments: Collection<WithMeta<(typeof T.DEPARTMENTS)[number]>>
  aiAgents: Collection<WithMeta<(typeof T.AI_AGENTS)[number]>>
  conversations: Collection<WithMeta<(typeof T.CONVERSATIONS)[number]>>
  obdDevices: Collection<WithMeta<(typeof T.OBD_DEVICES)[number]>>
  supportTickets: Collection<SupportTicketRow>
  obdReadings: Collection<ObdReadingRow>
  dtcCodes: Collection<WithMeta<(typeof T.DTC_CODES)[number]>>
  oemTools: Collection<OemToolRow>
  integrations: Collection<WithMeta<(typeof T.SYS_INTEGRATIONS)[number]>>
  kbProcedures: Collection<WithMeta<(typeof T.KB_PROCEDURES)[number]>>
  approvalLines: Collection<WithMeta<(typeof T.APPROVAL_LINES)[number]>>
  diagStages: Collection<WithMeta<(typeof T.DIAG_STAGES)[number]>>
  diagFindings: Collection<WithMeta<(typeof T.DIAG_FINDINGS)[number]>>
  diagParts: Collection<WithMeta<(typeof T.DIAG_PARTS)[number]>>
  diagLabour: Collection<WithMeta<(typeof T.DIAG_LABOUR)[number]>>
  diagCopies: Collection<WithMeta<(typeof T.DIAG_COPIES)[number]>>
  /* Compliance registers (BLK-013 wave 2, pack AF) — `./compliance-types`. */
  complianceObligations: Collection<ComplianceObligationRow>
  qualityNonconformities: Collection<NonconformityRow>
  wasteDisposals: Collection<WasteDisposalRow>
  safetyIncidents: Collection<SafetyIncidentRow>
  calibrationEquipment: Collection<CalibrationEquipmentRow>
  calibrationRecords: Collection<CalibrationRecordRow>
  contracts: Collection<ContractRow>
  // ── BLK-013 wave 2 · pack AD ──
  vinDecodes: Collection<VinDecodeRow>
  towProviders: Collection<TowProviderRow>
  towTrucks: Collection<TowTruckRow>
  towRequests: Collection<TowRequestRow>
  estimateVideos: Collection<EstimateVideoRow>
  // ── BLK-013 wave 2 · pack AH2 ──
  documentTemplates: Collection<DocumentTemplateRow>
  documents: Collection<DocumentRow>
  franchiseUnits: Collection<FranchiseUnitRow>
  workshopTools: Collection<WorkshopToolRow>
  workshopToolCheckouts: Collection<WorkshopToolCheckoutRow>
  salesPlaybookEntries: Collection<SalesPlaybookEntryRow>
  // ── BLK-013 wave 2 · pack AC ──
  serviceBays: Collection<ServiceBayRow>
  workshopPhotos: Collection<WorkshopPhotoRow>
  checklistTemplates: Collection<ChecklistTemplateRow>
  vehicleChecklists: Collection<VehicleChecklistRow>
  vehicleWalkarounds: Collection<VehicleWalkaroundRow>
  tyreSets: Collection<TyreSetRow>
  tyres: Collection<TyreRow>
  tyreMeasurements: Collection<TyreMeasurementRow>
  storageSlots: Collection<StorageSlotRow>
  storedItems: Collection<StoredItemRow>
  loanerVehicles: Collection<LoanerVehicleRow>
  loanerAgreements: Collection<LoanerAgreementRow>
  /* ── BLK-013 pack R: call center ── */
  callLogs: Collection<CallLogRow>
  /* ── end pack R ── */
  /* ── BLK-013 pack S: accounts payable & refunds ── */
  supplierBills: Collection<SupplierBillRow>
  /* ── end pack S ── */
  /* ── BLK-013 pack T: time & attendance ── */
  timeClockEntries: Collection<TimeClockEntryRow>
  /* ── end pack T ── */
  /* ── BLK-013 pack U: staff scheduling & reviews ── */
  staffSchedules: Collection<StaffScheduleRow>
  performanceCriteria: Collection<PerformanceCriterionRow>
  performanceReviews: Collection<PerformanceReviewRow>
  /* ── end pack U ── */
}

export type CollectionKey = keyof Repository

/** Where each collection lives on the API. Mirrors `server/src/registry.ts`;
 *  the seed-fidelity suite fetches every one of these paths, so a name that
 *  drifts fails a test rather than a screen. */
export const ENDPOINTS: Readonly<Record<CollectionKey, string>> = {
  branches: 'branches',
  customers: 'customers',
  vehicles: 'vehicles',
  fleets: 'fleets',
  services: 'services',
  jobs: 'jobs',
  appointments: 'appointments',
  estimates: 'estimates',
  declinedJobs: 'declined-jobs',
  inspectionFindings: 'inspection-findings',
  inspectionMedia: 'inspection-media',
  deliverySignoffs: 'delivery-signoffs',
  cannedJobs: 'canned-jobs',
  invoices: 'invoices',
  invoiceLines: 'invoice-lines',
  invoicePayments: 'payments',
  receipts: 'receipts',
  parts: 'inventory',
  warehouseZones: 'warehouse-zones',
  technicians: 'technicians',
  departments: 'admin/departments',
  leads: 'crm/leads',
  opportunities: 'crm/opportunities',
  campaigns: 'crm/campaigns',
  segments: 'crm/segments',
  crmTasks: 'crm/tasks',
  feedback: 'customer-feedback',
  chartOfAccounts: 'accounting/coa',
  journalEntries: 'accounting/journal-entries',
  expenses: 'accounting/expenses',
  bankStatements: 'bank-statements',
  savedReports: 'saved-reports',
  insurancePolicies: 'insurance-policies',
  insuranceClaims: 'insurance-claims',
  loanContracts: 'loan-contracts',
  loanRepayments: 'loan-repayments',
  employees: 'employees',
  payrollRuns: 'payroll/runs',
  payrollLines: 'payroll/lines',
  timesheets: 'timesheets',
  leaveRequests: 'leave-requests',
  trainingCourses: 'training/courses',
  trainingEnrolments: 'training/enrolments',
  suppliers: 'procurement/suppliers',
  requisitions: 'procurement/requisitions',
  purchaseOrders: 'procurement/purchase-orders',
  reorderRules: 'reorder-rules',
  equipmentWarranties: 'equipment-warranties',
  notifications: 'notifications',
  dashboardWidgets: 'dashboard-widgets',
  partsNetworkMembers: 'parts-network/members',
  partsNetworkRequests: 'parts-network/requests',
  partsNetworkQuotations: 'parts-network/quotations',
  partsNetworkOrders: 'parts-network/orders',
  aiAgents: 'ai/agents',
  conversations: 'ai/conversations',
  supportTickets: 'support-tickets',
  obdDevices: 'diagnostics/devices',
  obdReadings: 'diagnostics/readings',
  dtcCodes: 'kb/dtc',
  oemTools: 'integrations/oem-tools',
  integrations: 'integrations',
  kbProcedures: 'kb/procedures',
  approvalLines: 'approvals/lines',
  diagStages: 'diagnostics/stages',
  diagFindings: 'diagnostics/findings',
  diagParts: 'diagnostics/parts',
  diagLabour: 'diagnostics/labour',
  diagCopies: 'diagnostics/copies',
  complianceObligations: 'compliance/obligations',
  qualityNonconformities: 'quality/nonconformities',
  wasteDisposals: 'environment/waste-disposals',
  safetyIncidents: 'safety/incidents',
  calibrationEquipment: 'quality/calibration/equipment',
  calibrationRecords: 'quality/calibration/records',
  contracts: 'contracts',
  // ── BLK-013 wave 2 · pack AD ──
  vinDecodes: 'vin/decodes',
  towProviders: 'towing/providers',
  towTrucks: 'towing/trucks',
  towRequests: 'towing/requests',
  estimateVideos: 'estimate-videos',
  // ── BLK-013 wave 2 · pack AH2 ──
  documentTemplates: 'document-templates',
  documents: 'documents',
  franchiseUnits: 'franchise/units',
  workshopTools: 'workshop-tools',
  workshopToolCheckouts: 'workshop-tool-checkouts',
  salesPlaybookEntries: 'sales-playbook',
  // ── BLK-013 wave 2 · pack AC ──
  serviceBays: 'service-bays',
  workshopPhotos: 'workshop-photos',
  checklistTemplates: 'checklist-templates',
  vehicleChecklists: 'vehicle-checklists',
  vehicleWalkarounds: 'vehicle-walkarounds',
  tyreSets: 'tyre-sets',
  tyres: 'tyres',
  tyreMeasurements: 'tyre-measurements',
  storageSlots: 'storage-slots',
  storedItems: 'stored-items',
  loanerVehicles: 'loaner-vehicles',
  loanerAgreements: 'loaner-agreements',
  /* ── BLK-013 pack R: call center ── */
  callLogs: 'call-logs',
  /* ── end pack R ── */
  /* ── BLK-013 pack S: accounts payable & refunds ── */
  supplierBills: 'accounting/supplier-bills',
  /* ── end pack S ── */
  /* ── BLK-013 pack T: time & attendance ── */
  timeClockEntries: 'time-clock/entries',
  /* ── end pack T ── */
  /* ── BLK-013 pack U: staff scheduling & reviews ── */
  staffSchedules: 'staff-schedules',
  performanceCriteria: 'performance/criteria',
  performanceReviews: 'performance-reviews',
  /* ── end pack U ── */
}

/* ------------------------------------------------------------ mock backend */

const DEFAULT_PAGE_SIZE = 25

function matchesSearch(row: unknown, term: string): boolean {
  const needle = term.toLowerCase()
  if (Array.isArray(row)) return row.some((v) => String(v).toLowerCase().includes(needle))
  if (row && typeof row === 'object') {
    return Object.values(row as Record<string, unknown>).some(
      (value) =>
        (typeof value === 'string' || typeof value === 'number') &&
        String(value).toLowerCase().includes(needle),
    )
  }
  return false
}

function matchesFilter(row: unknown, filter: Record<string, string | number | boolean>): boolean {
  if (!row || typeof row !== 'object') return false
  return Object.entries(filter).every(
    ([field, value]) => String((row as Record<string, unknown>)[field]) === String(value),
  )
}

function compare(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a ?? '').localeCompare(String(b ?? ''))
}

let nextSeq = 1
function generateId(): string {
  return `demo_${Date.now()}_${nextSeq++}`
}

function applyMeta<TRow>(row: TRow, id: string, version: number): TRow & EntityMeta {
  const now = new Date().toISOString()
  return { ...row, _id: id, _version: version, _createdAt: now, _updatedAt: now }
}

function rowId(row: unknown): string {
  const r = row as Record<string, unknown> & EntityMeta
  return r._id ?? String(r.id ?? '')
}

function listSlice<TRow>(data: TRow[], query: Query) {
  let result = data.slice()
  if (query.q) result = result.filter((row) => matchesSearch(row, query.q as string))
  if (query.filter) {
    result = result.filter((row) => matchesFilter(row, query.filter as Record<string, string>))
  }
  if (query.sort) {
    const [field = '', dir = 'asc'] = query.sort.split(':')
    result.sort((a, b) => {
      const order = compare(
        (a as Record<string, unknown>)[field],
        (b as Record<string, unknown>)[field],
      )
      return dir === 'desc' ? -order : order
    })
  }
  const total = result.length
  const pageSize = query.pageSize ?? Math.max(total, 1)
  const page = query.page ?? 1
  const start = (page - 1) * pageSize
  return {
    rows: result.slice(start, start + pageSize),
    page: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  }
}

/** In-memory collection seeded from the design bundle.
 *
 *  Reads work identically to the old fixture. Writes mutate a session-local
 *  copy — data resets on reload, which is honest: no fake persistence, no
 *  silent data loss. This lets every screen with mutation hooks work in demo
 *  mode without a backend. */
function fixture<TRow>(seed: readonly TRow[]): Collection<TRow> {
  const data: TRow[] = seed.slice()

  const idempotencyLog = new Map<string, TRow | TRow[] | void>()

  return {
    async list(query = {}) {
      return listSlice(data, query)
    },

    async get(id) {
      /* By `_id` or `id`, as the server resolves a ULID or a business code: a
       * row created this session carries both, and a detail link may name it
       * by either (DEF-002 parity). */
      const found = data.find((row) => {
        const r = row as Record<string, unknown> & EntityMeta
        return rowId(row) === id || (typeof r.id === 'string' && r.id === id)
      })
      if (!found) throw new RepositoryError('not_found', `No record with id "${id}".`)
      return found
    },

    async create(input, options) {
      if (options?.idempotencyKey && idempotencyLog.has(options.idempotencyKey)) {
        return idempotencyLog.get(options.idempotencyKey) as TRow
      }
      const id = generateId()
      const created = applyMeta(input as TRow, id, 1)
      data.unshift(created)
      if (options?.idempotencyKey) idempotencyLog.set(options.idempotencyKey, created)
      return created
    },

    async update(id, patch, options) {
      const idx = data.findIndex((row) => rowId(row) === id)
      if (idx === -1) throw new RepositoryError('not_found', `No record with id "${id}".`)
      const existing = data[idx] as TRow & EntityMeta
      if (options?.version !== undefined && existing._version !== undefined
          && options.version !== existing._version) {
        throw new RepositoryError('version_conflict', 'Record was modified by another user.')
      }
      const updated = {
        ...existing,
        ...patch,
        _id: existing._id ?? id,
        _version: (existing._version ?? 0) + 1,
        _updatedAt: new Date().toISOString(),
      }
      data[idx] = updated
      return updated
    },

    async delete(id) {
      const idx = data.findIndex((row) => rowId(row) === id)
      if (idx === -1) throw new RepositoryError('not_found', `No record with id "${id}".`)
      data.splice(idx, 1)
    },

    async bulkCreate(inputs) {
      const results: TRow[] = []
      for (const input of inputs) {
        const id = generateId()
        const created = applyMeta(input as TRow, id, 1)
        data.unshift(created)
        results.push(created)
      }
      return results
    },

    async bulkUpdate(ids, patch) {
      const results: TRow[] = []
      for (const id of ids) {
        const idx = data.findIndex((row) => rowId(row) === id)
        if (idx === -1) throw new RepositoryError('not_found', `No record with id "${id}".`)
        const existing = data[idx] as TRow & EntityMeta
        const updated = {
          ...existing,
          ...patch,
          _id: existing._id ?? id,
          _version: (existing._version ?? 0) + 1,
          _updatedAt: new Date().toISOString(),
        }
        data[idx] = updated
        results.push(updated)
      }
      return results
    },

    async bulkDelete(ids) {
      for (const id of ids) {
        const idx = data.findIndex((row) => rowId(row) === id)
        if (idx === -1) throw new RepositoryError('not_found', `No record with id "${id}".`)
        data.splice(idx, 1)
      }
    },
  }
}

/** Which warehouse zone each design-bundle part is racked in (BLK-004), by
 *  SKU. The prototype had no zones, so this assignment lives here rather than
 *  in the generated fixture — filters and pads on the main floor, the smaller
 *  service items on the mezzanine.
 *
 *  Mirrored by `PART_ZONE_CODES` in `server/scripts/seed.ts`, which assigns the
 *  same zone to the same SKU; `server/tests/repository-swap.test.ts` compares
 *  the fixture rows against the seeded ones field by field, so the two copies
 *  cannot drift apart unnoticed. */
export const PART_ZONE_CODES: Readonly<Record<string, string>> = {
  'OF-TY-118': 'A1',
  'BP-FR-220': 'A1',
  'AF-UN-002': 'A2',
  'SP-SET-04': 'A2',
}

/** The eight training courses the fixture build serves (BLK-004).
 *
 *  Most collections new to BLK-004 ship an **empty** fixture, because
 *  `server/tests/repository-swap.test.ts` asserts each collection's live rows are
 *  exactly this fixture's rows plus `SEED_COHERENCE_EXTRAS`. The course
 *  catalogue is an exception on purpose, the same one `WAREHOUSE_ZONE_FIXTURE`
 *  below is: Golden Path 14 (`app/e2e/employee-onboarding.spec.ts`) asserts the
 *  catalogue contains `Workplace Safety Essentials` in a build with **no API**,
 *  so an empty fixture here would leave the screen with nothing real to render.
 *  The answer is not to weaken the assertion but to ship the same eight courses
 *  the server seeds: `server/scripts/seed.ts` inserts these rows, in this order,
 *  with `SEED_COHERENCE_EXTRAS.trainingCourses = 0`, and both
 *  `repository-swap.test.ts` and `seed-fidelity.test.ts` compare the two copies
 *  field by field.
 *
 *  The titles, categories and durations are ported from the array
 *  `TrainingLMS.tsx` used to render (course names, not invented people). What is
 *  deliberately *not* ported is that array's `enrolled` and `completion`: both
 *  are counted from `trainingEnrolments`, so a course row has no place to record
 *  them. One title is not verbatim — the mock's `Regulatory Compliance 2024` is
 *  `Regulatory Compliance 2026` here, so a course published in 2026 is not named
 *  after a compliance year two years gone.
 *
 *  There is no matching enrolment fixture, and so no head count in this build:
 *  an enrolment names an employee, and the app's `employees` fixture is
 *  deliberately empty (the prototype had no staff records). Inventing fixture
 *  employees to make the percentages look busy is exactly the fabrication this
 *  change removes, so a fixture build reads 0 enrolled and no completion figure —
 *  which is what "nobody is enrolled" honestly looks like. */
export const TRAINING_COURSE_FIXTURE: readonly TrainingCourseRow[] = [
  { id: 'TRN-0001', code: 'TRN-0001', title: 'Workplace Safety Essentials', titleAr: 'أساسيات السلامة في مكان العمل', category: 'safety', durationMinutes: 240, status: 'active', publishedAt: '2026-01-15T08:00:00.000Z', archivedAt: null, notes: null },
  { id: 'TRN-0002', code: 'TRN-0002', title: 'Advanced Engine Diagnostics', titleAr: 'تشخيص المحركات المتقدم', category: 'technical', durationMinutes: 480, status: 'active', publishedAt: '2026-02-01T08:00:00.000Z', archivedAt: null, notes: null },
  { id: 'TRN-0003', code: 'TRN-0003', title: 'Customer Communication Skills', titleAr: 'مهارات التواصل مع العملاء', category: 'customer_service', durationMinutes: 180, status: 'active', publishedAt: '2026-02-20T08:00:00.000Z', archivedAt: null, notes: null },
  { id: 'TRN-0004', code: 'TRN-0004', title: 'Regulatory Compliance 2026', titleAr: 'الالتزام التنظيمي 2026', category: 'compliance', durationMinutes: 120, status: 'active', publishedAt: '2026-03-05T08:00:00.000Z', archivedAt: null, notes: null },
  { id: 'TRN-0005', code: 'TRN-0005', title: 'Electrical Systems Overview', titleAr: 'نظرة عامة على الأنظمة الكهربائية', category: 'technical', durationMinutes: 360, status: 'active', publishedAt: '2026-03-18T08:00:00.000Z', archivedAt: null, notes: null },
  /* Two courses still being written, so the publish move the screen can drive is
   * visible in the demo build too. */
  { id: 'TRN-0006', code: 'TRN-0006', title: 'Fire Safety Procedures', titleAr: 'إجراءات السلامة من الحرائق', category: 'safety', durationMinutes: 90, status: 'draft', publishedAt: null, archivedAt: null, notes: null },
  { id: 'TRN-0007', code: 'TRN-0007', title: 'Hybrid Vehicle Maintenance', titleAr: 'صيانة المركبات الهجينة', category: 'technical', durationMinutes: 600, status: 'draft', publishedAt: null, archivedAt: null, notes: null },
  /* Retired from the catalogue. Its roster outlives it on the server: who has
   * done a course is a fact the course being withdrawn does not undo. */
  { id: 'TRN-0008', code: 'TRN-0008', title: 'Service Desk Best Practices', titleAr: 'أفضل ممارسات مكتب الخدمة', category: 'customer_service', durationMinutes: 150, status: 'archived', publishedAt: '2025-06-01T08:00:00.000Z', archivedAt: '2026-06-30T08:00:00.000Z', notes: null },
]

/** The six warehouse zones the fixture build serves (BLK-004).
 *
 *  Every other collection new to BLK-004 ships an **empty** fixture, because
 *  `server/tests/repository-swap.test.ts` asserts each collection's live rows
 *  are exactly this fixture's rows plus `SEED_COHERENCE_EXTRAS`. Zones are the
 *  exception on purpose: Golden Path 7 (`app/e2e/inventory-receiving.spec.ts`)
 *  asserts a real numeric utilisation per zone in a build with **no API**, so an
 *  empty fixture here would leave the screen with nothing real to render. The
 *  answer is not to weaken the assertion but to ship the same six zones the
 *  server seeds: `server/scripts/seed.ts` inserts these rows, in this order,
 *  with `SEED_COHERENCE_EXTRAS.warehouseZones = 0`, and both
 *  `repository-swap.test.ts` and `seed-fidelity.test.ts` compare the two copies
 *  field by field.
 *
 *  The names and capacities are ported from the array `InternalWarehouse.tsx`
 *  used to render (they are plausible shop bays, not invented people or
 *  customers). What is deliberately *not* ported is that array's `utilized` and
 *  `itemCount`: those are derived from the parts assigned to each zone, so a
 *  zone row has no place to record them. */
export const WAREHOUSE_ZONE_FIXTURE: readonly WarehouseZoneRow[] = [
  { id: 'A1', code: 'A1', name: 'Main Floor', nameAr: 'الصالة الرئيسية', kind: 'storage', capacityUnits: 500, status: 'active', maintenanceSince: null, notes: null },
  { id: 'A2', code: 'A2', name: 'Mezzanine', nameAr: 'الميزانين', kind: 'storage', capacityUnits: 200, status: 'active', maintenanceSince: null, notes: null },
  /* One bay genuinely out of service, so the lifecycle the screen can drive is
   * visible in the demo build too. `maintenanceSince` matches the seed's fixed
   * timestamp exactly — through the API it is derived from the status
   * transition and never posted. */
  {
    id: 'A3',
    code: 'A3',
    name: 'Cold Storage',
    nameAr: 'التخزين المبرد',
    kind: 'cold',
    capacityUnits: 80,
    status: 'maintenance',
    maintenanceSince: '2026-09-10T06:00:00.000Z',
    notes: 'Compressor service; chiller offline.',
  },
  { id: 'A4', code: 'A4', name: 'Hazmat', nameAr: 'المواد الخطرة', kind: 'hazmat', capacityUnits: 50, status: 'active', maintenanceSince: null, notes: null },
  { id: 'A5', code: 'A5', name: 'Receiving', nameAr: 'الاستلام', kind: 'receiving', capacityUnits: 150, status: 'active', maintenanceSince: null, notes: null },
  { id: 'A6', code: 'A6', name: 'Shipping', nameAr: 'الشحن', kind: 'shipping', capacityUnits: 120, status: 'active', maintenanceSince: null, notes: null },
]

/** Demo data straight from the design bundle. Same rows every screen in the
 *  prototypes showed, so a rebuilt screen can be diffed against its `.dc.html`
 *  original without accounting for different content — and the same rows
 *  `server/scripts/seed.ts` loads, so the API serves them identically. */
export const mockRepository: Repository = {
  /* The bundle carries no branches. An empty read-only collection is the
   * honest mock: the fixture repository never invents rows, and the transfer
   * form already explains that a live API is needed for stock operations. */
  branches: fixture<BranchRow>([]),
  vehicles: fixture(T.VEHICLES),
  invoices: fixture(T.INVOICES),
  invoiceLines: fixture(T.INVOICE_LINES),
  invoicePayments: fixture(T.INVOICE_PAYMENTS),
  jobs: fixture(T.JOBS),
  appointments: fixture(T.APPOINTMENTS),
  estimates: fixture(T.ESTIMATES),
  /* No design fixture — declined job tracking is new (Sprint 1, P0). An empty
   * read-only mock is the honest fixture: every row is born from an estimate
   * decline action, which the fixture repository cannot perform (`isLive` is
   * false), so there is nothing to seed here. The live API serves rows once a
   * line has actually been declined. */
  declinedJobs: fixture<DeclinedJobRow>([]),
  /* No design fixture — DVHC is new (Sprint 2, P0). An empty read-only mock is
   * the honest fixture, same reasoning as declinedJobs: every finding is born
   * from `POST /job-cards/:id/inspection-findings` and every media row from a
   * multipart upload, neither of which the fixture repository can perform
   * (`isLive` is false) — `screens/workshop/inspection-api.ts` refuses both
   * outright in that mode rather than routing through this collection. */
  inspectionFindings: fixture<InspectionFindingRow>([]),
  inspectionMedia: fixture<InspectionMediaRow>([]),
  /* No design fixture — customer sign-off at delivery is new (Sprint 2, P0).
   * An empty read-only mock is the honest fixture, same reasoning as
   * inspectionFindings: every row is born from
   * `POST /job-cards/:id/delivery-signoff`, which the fixture repository
   * cannot perform (`isLive` is false) — `screens/workshop/delivery-api.ts`
   * refuses it outright in that mode rather than routing through this
   * collection. */
  deliverySignoffs: fixture<DeliverySignoffRow>([]),
  /* No design fixture — canned jobs are new (build-order item 5). An empty
   * read-only mock is the honest fixture, same reasoning as declinedJobs:
   * every row is born from `POST /canned-jobs`, which the fixture
   * repository cannot perform (`isLive` is false) —
   * `screens/workshop/canned-job-api.ts` refuses it outright in that mode
   * rather than routing through this collection. */
  cannedJobs: fixture<CannedJobRow>([]),
  customers: fixture(T.CUSTOMERS),
  fleets: fixture(T.FLEETS),
  /* The design bundle's parts, each with the bay it is racked in (BLK-004).
   * `zoneCode` is absent from the generated fixture — the prototype had no
   * warehouse zones — so it is added here rather than left undefined, because
   * Golden Path 7 asserts a real numeric utilisation per zone in a build with
   * no API, and a fixture with no zone assignment could only ever show 0%. */
  parts: fixture<PartRow>(
    T.PARTS.map((part) => ({ ...part, zoneCode: PART_ZONE_CODES[part.sku] ?? null }) as PartRow),
  ),
  warehouseZones: fixture<WarehouseZoneRow>(WAREHOUSE_ZONE_FIXTURE),
  technicians: fixture(T.TECHS),
  services: fixture(T.SERVICES),
  leads: fixture(T.LEADS),
  opportunities: fixture(T.OPPORTUNITIES),
  campaigns: fixture(T.CAMPAIGNS),
  segments: fixture(T.SEGMENTS),
  crmTasks: fixture(T.CRM_TASKS),
  /* The bundle carries no feedback fixture — the capture form was write-only in
   * the prototype. An empty read-only collection is the honest mock; the live
   * API serves the seeded feedback rows. */
  feedback: fixture<FeedbackRow>([]),
  chartOfAccounts: fixture(T.ACCOUNTS_COA),
  journalEntries: fixture(T.JOURNAL_ENTRIES),
  expenses: fixture(T.EXPENSES_DATA),
  /* No design fixture for either report-source table (F-028). An empty
   * read-only collection is the honest mock; the live API serves the seeded
   * rows. Writes to `savedReports` need a server and are refused by the mock. */
  bankStatements: fixture<BankStatementRow>([]),
  savedReports: fixture<SavedReportRow>([]),
  /* No design fixture for any financial-products table (vertical A) — they were
   * mock in the prototype. An empty read-only collection is the honest mock; the
   * live API serves the seeded coherent rows. */
  insurancePolicies: fixture<InsurancePolicyRow>([]),
  insuranceClaims: fixture<InsuranceClaimRow>([]),
  loanContracts: fixture<LoanContractRow>([]),
  loanRepayments: fixture<LoanRepaymentRow>([]),
  /* No design fixture for any HR table (vertical B) — they were mock in the
   * prototype. An empty read-only collection is the honest mock; the live API
   * serves the seeded coherent rows, and writes need a server. */
  employees: fixture<EmployeeRow>([]),
  payrollRuns: fixture<PayrollRunRow>([]),
  payrollLines: fixture<PayrollLineRow>([]),
  timesheets: fixture<TimesheetRow>([]),
  leaveRequests: fixture<LeaveRequestRow>([]),
  /* The course catalogue is the one HR collection with a real fixture, because
   * Golden Path 14 asserts a course *title* in a build with no API (see
   * `TRAINING_COURSE_FIXTURE`). The roster stays empty: an enrolment names an
   * employee, and there are no fixture employees to name — so this build shows
   * no head count rather than an invented one. */
  trainingCourses: fixture<TrainingCourseRow>(TRAINING_COURSE_FIXTURE),
  trainingEnrolments: fixture<TrainingEnrolmentRow>([]),
  /* No design fixture for any procurement table (F-022) — the procurement
   * server did not exist in the prototype. An empty read-only collection is the
   * honest mock; the live API serves the seeded coherent rows, and the writes
   * (raise/approve/receive) need a server. */
  suppliers: fixture<SupplierRow>([]),
  requisitions: fixture<RequisitionRow>([]),
  purchaseOrders: fixture<PurchaseOrderRow>([]),
  /* No design fixture — auto-reorder rules are new (BLK-013 wave 2). Empty:
   * a reorder point is a figure a person records against a real part, and the
   * evaluation that acts on it needs a server, so the demo build shows no
   * rules rather than invented ones. */
  reorderRules: fixture<ReorderRuleRow>([]),
  /* No design fixture — equipment warranties are new (BLK-004). Unlike
   * `cannedJobs`/`declinedJobs`, a warranty is born from a plain create on
   * this same collection rather than a bespoke route, so `fixture()`'s
   * generic create/update/delete genuinely works here in demo mode too —
   * session-local, same as everywhere else `isLive` is false. */
  equipmentWarranties: fixture<EquipmentWarrantyRow>([]),
  /* No design fixture — notifications are new (BLK-004). Empty, same as
   * `equipmentWarranties`: `tests/repository-swap.test.ts` asserts every
   * collection's live rows are exactly this fixture's rows plus
   * `SEED_COHERENCE_EXTRAS`, so a literal seed here would have to match the
   * server's seeded rows verbatim or break that check. Unlike
   * `equipmentWarranties` there is no create action on the real screen (a
   * notification is filed by the system, not typed in by a user, so
   * `dashboard` grants `c` only to `test` — see `writers.ts`), so
   * `app/tests/component/notification-center.test.tsx` seeds this fixture
   * directly through `repository.notifications.create(...)` before
   * rendering, the same generic write path the real API's `test` role
   * uses. */
  notifications: fixture<NotificationRow>([]),
  /* No design fixture — dashboard widget preferences are new (BLK-004), for
   * the same reason `notifications` above has none: a literal seed here
   * would have to match the server's own rows verbatim or break
   * `tests/repository-swap.test.ts`'s seed-coherence check. Empty, so a demo
   * build shows every widget at the catalog's own default rather than a
   * fabricated per-org layout. */
  dashboardWidgets: fixture<DashboardWidgetPrefRow>([]),
  /* No design fixture — the parts network is new (BLK-004). Empty, for the
   * same reason `notifications` is: `tests/repository-swap.test.ts` asserts
   * every collection's live rows are exactly this fixture's rows plus
   * `SEED_COHERENCE_EXTRAS`, so a literal seed here would have to match the
   * server's seeded rows verbatim or break that check. The generic
   * create/update/delete genuinely works against these in demo mode, so
   * `app/tests/component/parts-network.test.tsx` seeds them through
   * `repository.partsNetworkRequests.create(...)` and friends before
   * rendering — the same write path a live deployment uses. */
  partsNetworkMembers: fixture<PartsNetworkMemberRow>([]),
  partsNetworkRequests: fixture<PartsNetworkRequestRow>([]),
  partsNetworkQuotations: fixture<PartsNetworkQuotationRow>([]),
  partsNetworkOrders: fixture<PartsNetworkOrderRow>([]),
  receipts: fixture(T.RECEIPTS),
  departments: fixture(T.DEPARTMENTS),
  aiAgents: fixture(T.AI_AGENTS),
  conversations: fixture(T.CONVERSATIONS),
  obdDevices: fixture(T.OBD_DEVICES),
  /* No design fixture — the device↔dtc readings link is new (F-029). An empty
   * read-only collection is the honest mock; the live API serves recorded
   * readings, and the commands that write them refuse without a bridge. */
  /* Empty rather than invented: the design data has no support tickets, and a
   * fabricated one would be the fixture-as-real defect this seam refuses. */
  supportTickets: fixture<SupportTicketRow>([]),
  obdReadings: fixture<ObdReadingRow>([]),
  dtcCodes: fixture(T.DTC_CODES),
  oemTools: fixture(T.OEM_TOOLS),
  integrations: fixture(T.SYS_INTEGRATIONS),
  kbProcedures: fixture(T.KB_PROCEDURES),
  approvalLines: fixture(T.APPROVAL_LINES),
  diagStages: fixture(T.DIAG_STAGES),
  diagFindings: fixture(T.DIAG_FINDINGS),
  diagParts: fixture(T.DIAG_PARTS),
  diagLabour: fixture(T.DIAG_LABOUR),
  diagCopies: fixture(T.DIAG_COPIES),
  /* No design fixture — the compliance registers are new (BLK-013 wave 2,
   * pack AF) and the server seeds none of them, because every row is a record
   * a person makes and a seeded one would be an invented compliance history.
   * Empty, for the reason `notifications` is: `tests/repository-swap.test.ts`
   * compares these with the live rows. The generic create/update genuinely
   * works against them in a demo build (session-local), which is what the
   * component tests exercise; the derived flags and the summaries need the
   * server, and the screens say so rather than computing them here. */
  complianceObligations: fixture<ComplianceObligationRow>([]),
  qualityNonconformities: fixture<NonconformityRow>([]),
  wasteDisposals: fixture<WasteDisposalRow>([]),
  safetyIncidents: fixture<SafetyIncidentRow>([]),
  calibrationEquipment: fixture<CalibrationEquipmentRow>([]),
  calibrationRecords: fixture<CalibrationRecordRow>([]),
  contracts: fixture<ContractRow>([]),
  // ── BLK-013 wave 2 · pack AD ──
  /* Empty rather than invented: no design fixture carries a VIN decode, a tow
   * request, a tow operator or an estimate video, and a fabricated one would be
   * the fixture-as-real defect this seam refuses. The live API serves the real
   * rows; on a fixture build the screens show their empty states. */
  vinDecodes: fixture<VinDecodeRow>([]),
  towProviders: fixture<TowProviderRow>([]),
  towTrucks: fixture<TowTruckRow>([]),
  towRequests: fixture<TowRequestRow>([]),
  estimateVideos: fixture<EstimateVideoRow>([]),
  // ── BLK-013 wave 2 · pack AH2 ──
  /* Empty rather than invented: the design data has no templates, documents,
   * franchise units, tools, checkouts or playbook entries, and a fabricated
   * one would be the fixture-as-real defect this seam refuses. The generic
   * writes work against these in demo mode, which is how the component tests
   * seed them. */
  documentTemplates: fixture<DocumentTemplateRow>([]),
  documents: fixture<DocumentRow>([]),
  franchiseUnits: fixture<FranchiseUnitRow>([]),
  workshopTools: fixture<WorkshopToolRow>([]),
  workshopToolCheckouts: fixture<WorkshopToolCheckoutRow>([]),
  salesPlaybookEntries: fixture<SalesPlaybookEntryRow>([]),
  // ── BLK-013 wave 2 · pack AC ──
  /* Empty, not invented: none of these has a design fixture, and a fabricated
   * bay, tyre, stay or loan on the fixture build would be the fixture-as-real
   * defect this seam refuses. The generic writes still work against them in
   * demo mode, which is how the component tests seed real-shaped rows. */
  serviceBays: fixture<ServiceBayRow>([]),
  workshopPhotos: fixture<WorkshopPhotoRow>([]),
  checklistTemplates: fixture<ChecklistTemplateRow>([]),
  vehicleChecklists: fixture<VehicleChecklistRow>([]),
  vehicleWalkarounds: fixture<VehicleWalkaroundRow>([]),
  tyreSets: fixture<TyreSetRow>([]),
  tyres: fixture<TyreRow>([]),
  tyreMeasurements: fixture<TyreMeasurementRow>([]),
  storageSlots: fixture<StorageSlotRow>([]),
  storedItems: fixture<StoredItemRow>([]),
  loanerVehicles: fixture<LoanerVehicleRow>([]),
  loanerAgreements: fixture<LoanerAgreementRow>([]),
  /* ── BLK-013 pack R: call center ── Empty, never invented: the design's call
   * log was eight fictional calls, and a seeded one here would be the caller
   * the console used to make up. Every row is born from an agent logging a
   * call against the live API. */
  callLogs: fixture<CallLogRow>([]),
  /* ── end pack R ── */
  /* ── BLK-013 pack S: accounts payable & refunds ──
   * No fixture: every supplier bill is born from the bespoke create route
   * (`POST /accounting/supplier-bills`), and an invented payable would be the
   * fixture-as-real defect this seam refuses. The demo build shows the empty
   * state, not rows. */
  supplierBills: fixture<SupplierBillRow>([]),
  /* ── end pack S ── */
  /* ── BLK-013 pack T: time & attendance ── */
  /* Empty, and it stays empty in a build with no API: a punch is stamped by
   * the server's clock, so there is nothing a demo build could honestly hold
   * here. The clock screens show a read-only notice instead of a live Clock In
   * button. Component tests seed it through `repository.timeClockEntries
   * .create(...)`, the fixture's generic write. */
  timeClockEntries: fixture<TimeClockEntryRow>([]),
  /* ── end pack T ── */
  /* ── BLK-013 pack U: staff scheduling & reviews ──
   * No fixture for any of the three, and deliberately empty rather than
   * invented: a shift and a review name employees, and the `employees` fixture
   * is empty by design (the prototype had no staff records); the criteria are
   * each tenant's own configuration. Both screens show their ConnectApi state
   * in a build with no API rather than reading these. */
  staffSchedules: fixture<StaffScheduleRow>([]),
  performanceCriteria: fixture<PerformanceCriterionRow>([]),
  performanceReviews: fixture<PerformanceReviewRow>([]),
  /* ── end pack U ── */
}

/* ------------------------------------------------------------ HTTP backend */

/** The access token is owned by the session layer, not by this module. It
 *  registers a provider here so the repository never reaches into storage that
 *  belongs to somebody else — and so a test can supply a token without a DOM. */
type TokenProvider = () => string | null | undefined

let accessToken: TokenProvider = () => null

export function setAccessTokenProvider(provider: TokenProvider): void {
  accessToken = provider
}

/** Reads the current access token.
 *
 *  Exported for the handful of screens that call an *action* endpoint —
 *  `POST /jobs/:id/transition`, `POST /invoices/:id/issue`,
 *  `POST /inventory/:id/movement` — which have no collection shape and so make
 *  the request themselves rather than through `createHttpRepository`. Without
 *  this they defaulted to sending no token, so every such call was a 401 in a
 *  live build (reported honestly as a failure, never faked). They register the
 *  same token the session already gave this module, so there is one source of
 *  truth for who the caller is, not four. */
export function getAccessToken(): string | null | undefined {
  return accessToken()
}

function buildUrl(base: string, path: string, query: Query = {}): string {
  const url = new URL(`${base.replace(/\/$/, '')}/${path}`)
  if (query.page !== undefined) url.searchParams.set('page', String(query.page))
  if (query.pageSize !== undefined) url.searchParams.set('pageSize', String(query.pageSize))
  if (query.sort) url.searchParams.set('sort', query.sort)
  if (query.q) url.searchParams.set('q', query.q)
  if (query.includeDeleted) url.searchParams.set('includeDeleted', 'true')
  for (const [field, value] of Object.entries(query.filter ?? {})) {
    url.searchParams.set(`filter[${field}]`, String(value))
  }
  return url.toString()
}

interface ErrorBody {
  error?: { code?: string; message?: string; field?: string; requestId?: string }
}

async function request<TResult>(
  url: string,
  init: RequestInit & {
    idempotencyKey?: string
    version?: number
    /** For the few endpoints that carry a verdict, not a failure, on a non-2xx
     *  status (the OTP verify answers a wrong code with 401 and a dead
     *  challenge with 410, each with a `{ verified: false, reason }` body
     *  rather than the error envelope). Returning true hands that body back
     *  as the result instead of throwing. Stripped before `fetch`. */
    acceptBody?: (status: number, body: unknown) => boolean
  } = {},
): Promise<TResult> {
  const { acceptBody, ...fetchInit } = init
  const headers = new Headers(init.headers)
  headers.set('accept', 'application/json')
  if (init.body) headers.set('content-type', 'application/json')
  const token = accessToken()
  if (token) headers.set('authorization', `Bearer ${token}`)
  if (init.idempotencyKey) headers.set('idempotency-key', init.idempotencyKey)
  if (init.version !== undefined) headers.set('if-match-version', String(init.version))

  let response: Response
  try {
    response = await fetch(url, { ...fetchInit, headers, credentials: 'include' })
  } catch (cause) {
    throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
  }

  if (response.status === 204) return undefined as TResult
  const text = await response.text()
  const body = text ? (JSON.parse(text) as unknown) : null

  if (!response.ok) {
    // A status some endpoints use to carry a verdict rather than a failure.
    if (acceptBody?.(response.status, body)) return body as TResult
    const envelope = (body ?? {}) as ErrorBody
    throw new RepositoryError(
      (envelope.error?.code as RepositoryErrorCode) ?? 'internal',
      envelope.error?.message ?? `Request failed with status ${response.status}.`,
      {
        field: envelope.error?.field,
        status: response.status,
        requestId: envelope.error?.requestId,
      },
    )
  }
  return body as TResult
}

function httpCollection<TRow>(base: string, path: string): Collection<TRow> {
  const root = `${base.replace(/\/$/, '')}/${path}`
  return {
    async list(query = {}) {
      const result = await request<Paged<TRow>>(buildUrl(base, path, query))
      /* A malformed envelope is a server bug, and surfacing it as one beats
       * letting `undefined.map` fail three components away. */
      if (!result || !Array.isArray(result.rows) || !result.page) {
        throw new RepositoryError('internal', `The API returned an unexpected shape for ${path}.`)
      }
      return result
    },

    async get(id) {
      return request<TRow>(`${root}/${encodeURIComponent(id)}`)
    },

    async create(input, options = {}) {
      return request<TRow>(root, {
        method: 'POST',
        body: JSON.stringify(input),
        idempotencyKey: options.idempotencyKey,
      })
    },

    async update(id, patch, options = {}) {
      return request<TRow>(`${root}/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
        version: options.version,
        idempotencyKey: options.idempotencyKey,
      })
    },

    async delete(id) {
      await request<void>(`${root}/${encodeURIComponent(id)}`, { method: 'DELETE' })
    },

    async bulkCreate(inputs) {
      const created: TRow[] = []
      for (const input of inputs) {
        created.push(await this.create(input))
      }
      return created
    },

    async bulkUpdate(ids, patch) {
      const result = await request<{ rows: TRow[] }>(`${root}/bulk-update`, {
        method: 'POST',
        body: JSON.stringify({ ids, patch }),
      })
      return result.rows
    },

    async bulkDelete(ids) {
      await request<{ deleted: number }>(`${root}/bulk-delete`, {
        method: 'POST',
        body: JSON.stringify({ ids }),
      })
    },
  }
}

export function createHttpRepository(baseUrl: string): Repository {
  const entries = Object.entries(ENDPOINTS).map(([key, path]) => [
    key,
    httpCollection(baseUrl, path),
  ])
  return Object.fromEntries(entries) as Repository
}

/* --------------------------------------------------------- approval queue */

/** One pending decision in the unified queue, as `GET /approvals` presents it
 *  (F-029). Uniform across sources: a `kind` discriminates estimate /
 *  requisition / purchase order / insurance claim, but the fields a screen
 *  renders are the same. The row carries `amountHalalas` and `module` so the
 *  client's own `canApprove` reads honestly, plus the server's standing so the
 *  two cannot disagree, and `approvePath`/`rejectPath` so a mixed queue posts
 *  each decision to the endpoint that actually decides it. */
export interface ApprovalItem extends EntityMeta {
  kind: 'estimate' | 'requisition' | 'purchase_order' | 'insurance_claim'
  module: string
  entityId: string
  reference: string
  title: string
  /** Whoever the document is with — customer, supplier, requester, policy. */
  party: string
  /** What it is about — vehicle, department. Empty where the source has none. */
  subject: string
  amountHalalas: number
  amount: string
  submittedBy: string | null
  status: string
  submittedAt: string
  approvePath: string
  /** Null where the source has no reject endpoint (a purchase order). */
  rejectPath: string | null
  approval: {
    canApprove: boolean
    ceilingHalalas: number | null
    withinCeiling: boolean
    isSubmitter: boolean
  }
}

export interface ApprovalQueue {
  rows: ApprovalItem[]
  summary: {
    count: number
    pendingHalalas: number
    byModule: Record<string, { count: number; totalHalalas: number }>
    /** Beside `byModule`, because requisitions and purchase orders share the
     *  `procurement` module and a badge per source needs them apart. */
    byKind: Record<string, { count: number; totalHalalas: number }>
  }
}

/** The unified approval queue the ApprovalInbox reads. Live only: it aggregates
 *  pending records across modules under the caller's scope, which the fixtures
 *  cannot reproduce without inventing an approval standing. */
export interface ApprovalsApi {
  list(): Promise<ApprovalQueue>
}

export function createApprovalsApi(baseUrl: string): ApprovalsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async list() {
      return request<ApprovalQueue>(`${root}/approvals`)
    },
  }
}

/* --------------------------------------------------------- audit history */

/** One entry in a record's audit trail, as `GET /:collection/:id/history`
 *  presents it (F-029, the F-004 client half). The `activities` a row evidences
 *  and the `sodConflicts` an actor holding both sides of a pair would create are
 *  computed server-side, so a screen flags a segregation-of-duties conflict per
 *  row rather than re-deriving the control. Read-only. */
export interface HistoryEntry extends EntityMeta {
  id: string
  actorId: string | null
  actorRole: string | null
  action: string
  at: string | null
  reason: string | null
  before: unknown
  after: unknown
  /** SOD activities this row evidences, e.g. `['Perform repair']`. */
  activities: string[]
}

export interface SodConflict {
  actorId: string
  a: string
  b: string
  risk: string
}

export interface EntityHistory {
  entityId: string
  entries: HistoryEntry[]
  sodConflicts: SodConflict[]
}

/** The audit-trail reads WorkshopQC and EstimateDetail use to show who did what
 *  and flag a segregation-of-duties conflict. Live only: the trail is a server
 *  computation over the audit log, so there is no fixture — a mock that invented
 *  a history would be exactly the fake-completion this seam refuses. `id` is the
 *  record's ULID or its human code. */
export interface HistoryApi {
  estimate(id: string): Promise<EntityHistory>
  job(id: string): Promise<EntityHistory>
}

export function createHistoryApi(baseUrl: string): HistoryApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async estimate(id) {
      return request<EntityHistory>(`${root}/estimates/${encodeURIComponent(id)}/history`)
    },
    async job(id) {
      return request<EntityHistory>(`${root}/jobs/${encodeURIComponent(id)}/history`)
    },
  }
}

/* ------------------------------------------------------------ audit log */

/** One entry in the org-wide audit feed, as `GET /audit-log` presents it.
 *  `category` is a server-derived classification (auth / data / system),
 *  not a stored column — see the route's own docstring for the partition. */
export interface AuditLogEntry {
  id: string
  actorId: string | null
  actorName: string | null
  actorRole: string | null
  action: string
  entity: string
  entityId: string | null
  reason: string | null
  source: string
  ip: string | null
  category: 'auth' | 'data' | 'system'
  at: string
}

export interface AuditLogQuery {
  category?: 'auth' | 'data' | 'system'
  q?: string
  limit?: number
}

/** The org-wide audit trail AuditLog reads. Live only: the feed is a server
 *  computation over the append-only audit log across every entity in the
 *  tenant scope, and there is no fixture that could reproduce it without
 *  fabricating history that never happened. */
export interface AuditLogApi {
  list(query?: AuditLogQuery): Promise<AuditLogEntry[]>
}

export function createAuditLogApi(baseUrl: string): AuditLogApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async list(query = {}) {
      const url = new URL(`${root}/audit-log`)
      if (query.category) url.searchParams.set('category', query.category)
      if (query.q) url.searchParams.set('q', query.q)
      if (query.limit) url.searchParams.set('limit', String(query.limit))
      const { entries } = await request<{ entries: AuditLogEntry[] }>(url.toString())
      return entries
    },
  }
}

/* ------------------------------------------------- financial aggregates */

export interface ReportRange {
  /** `YYYY-MM-DD`, inclusive. Omit for an open bound. */
  from?: string
  to?: string
}

/** The period totals `GET /invoices/summary` computes — what SalesReports and
 *  the invoice dashboards display. Every figure is integer halalas the server
 *  summed over the whole tenant scope, never a page the client added up. */
export interface InvoiceSummary {
  range: { from: string | null; to: string | null }
  count: number
  invoicedHalalas: number
  subtotalHalalas: number
  vatHalalas: number
  discountHalalas: number
  paidHalalas: number
  outstandingHalalas: number
  byStatus: {
    status: string
    count: number
    invoicedHalalas: number
    outstandingHalalas: number
  }[]
}

/** `GET /accounting/tax/return` — TaxManagement's figure. `rateBps` is the
 *  configured ZATCA rate the return is reported under (§A37); `inputVatModelled`
 *  is false because expense-side VAT is not tracked yet, so its zero reads as
 *  "not tracked" rather than "reconciled". */
export interface TaxReturn {
  range: { from: string | null; to: string | null }
  rateBps: number
  invoiceCount: number
  taxableSalesHalalas: number
  grossSalesHalalas: number
  outputVatHalalas: number
  inputVatModelled: boolean
  /** `not_recorded` until purchases carry a supplier tax-invoice VAT amount;
   *  the two figures below are then null rather than a zero that would read
   *  as "nothing to reclaim". */
  inputVatStatus?: 'not_recorded' | 'recorded'
  inputVatReason?: string
  inputVatHalalas: number | null
  netVatPayableHalalas: number | null
}

export interface TrialBalanceAccount {
  code: string
  name: string
  type: string
  debitHalalas: number
  creditHalalas: number
}

/** `GET /accounting/reports/trial-balance`. Reports reality: `balanced` and
 *  `balanceSheet.differenceHalalas` surface F-008's SAR 257,050 imbalance rather
 *  than forcing the books to tie. */
export interface TrialBalance {
  accounts: TrialBalanceAccount[]
  totals: { debitHalalas: number; creditHalalas: number; differenceHalalas: number }
  balanced: boolean
  balanceSheet: {
    assetsHalalas: number
    liabilitiesHalalas: number
    equityHalalas: number
    liabilitiesPlusEquityHalalas: number
    differenceHalalas: number
    balanced: boolean
  }
  profitAndLoss: { revenueHalalas: number; expenseHalalas: number; netHalalas: number }
  journal: {
    postedDebitHalalas: number
    postedCreditHalalas: number
    postedCount: number
    draftCount: number
  }
}

/** `GET /accounting/reports/net-income-by-year` — net income per fiscal year,
 *  computed in SQL from the posted ledger (BLK-004, F-160).
 *
 *  One year, one row: revenue less expense over the journal entries *dated*
 *  inside that year, counting only posted ones. Revenue is credit-less-debit
 *  and expense is debit-less-credit on their own accounts, so a contra posting
 *  nets off rather than reading as income.
 *
 *  The three `*Tracked` flags are the point of the shape. Retained earnings
 *  itself, dividends, and period closes are **not** modelled anywhere in the
 *  schema — there is no retained-earnings account in the chart of accounts, no
 *  distributions table, and no period-close entries — so the server says so
 *  explicitly rather than returning zeros a screen would render as facts. A
 *  client must show the gap, not a balance. */
export interface NetIncomeYear {
  year: number
  revenueHalalas: number
  expenseHalalas: number
  /** `revenueHalalas - expenseHalalas`, as the server computed it. */
  netIncomeHalalas: number
  /** Posted entries behind the figure, so a reader can see it is not empty. */
  entryCount: number
}

export interface NetIncomeByYear {
  range: { from: string | null; to: string | null }
  years: NetIncomeYear[]
  /** False because no retained-earnings account exists, not because it is zero. */
  retainedEarningsTracked: boolean
  /** False because no dividends or distributions table exists. */
  dividendsTracked: boolean
  /** False because the ledger has no period-close entries. */
  periodClosesTracked: boolean
}

/** The financial aggregates the server computes and the client only displays
 *  (§A10). Not a `Collection` — an aggregate has no row identity and no writes —
 *  so it lives beside the repository rather than inside it, and there is no mock
 *  implementation: a cross-record total is a server computation the client must
 *  not fabricate. */
export interface FinanceReportsApi {
  invoicesSummary(query?: ReportRange & { status?: string }): Promise<InvoiceSummary>
  taxReturn(query?: ReportRange): Promise<TaxReturn>
  trialBalance(): Promise<TrialBalance>
  netIncomeByYear(query?: ReportRange): Promise<NetIncomeByYear>
}

function reportUrl(
  base: string,
  path: string,
  query: Record<string, string | undefined> = {},
): string {
  const url = new URL(`${base.replace(/\/$/, '')}/${path}`)
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') url.searchParams.set(key, value)
  }
  return url.toString()
}

export function createFinanceReports(baseUrl: string): FinanceReportsApi {
  return {
    async invoicesSummary(query = {}) {
      return request<InvoiceSummary>(
        reportUrl(baseUrl, 'invoices/summary', {
          from: query.from,
          to: query.to,
          'filter[status]': query.status,
        }),
      )
    },
    async taxReturn(query = {}) {
      return request<TaxReturn>(
        reportUrl(baseUrl, 'accounting/tax/return', { from: query.from, to: query.to }),
      )
    },
    async trialBalance() {
      return request<TrialBalance>(reportUrl(baseUrl, 'accounting/reports/trial-balance'))
    },
    async netIncomeByYear(query = {}) {
      return request<NetIncomeByYear>(
        reportUrl(baseUrl, 'accounting/reports/net-income-by-year', {
          from: query.from,
          to: query.to,
        }),
      )
    },
  }
}

/* ------------------------------------------------- customer feedback totals */

/** One star and how many reviews gave it. Every star 1..5 is always present, so
 *  a star nobody gave reads zero rather than being missing from the chart. */
export interface FeedbackStar {
  rating: number
  count: number
}

/** `GET /crm/reports/feedback-summary` — the review totals (§A10).
 *
 *  The rows themselves come from the `feedback` collection; only the counts and
 *  the mean live here, because the list caps `pageSize` at 200 and a mean taken
 *  over the page a screen happens to hold is not the workshop's mean.
 *
 *  `avgRatingTenths` is integer tenths, never a float, and `null` rather than 0
 *  when nothing has been reviewed — the same shape the technician leaderboard
 *  uses. `repliesTracked` is false: no reply, responder or replied-at column
 *  exists, so a response rate is not computable rather than zero. */
export interface FeedbackSummary {
  reviews: number
  withComment: number
  avgRatingTenths: number | null
  distribution: readonly FeedbackStar[]
  repliesTracked: boolean
}

/* ------------------------------------------------ staff productivity totals */

/** One active employee and the time recorded against them. `minutes` is the
 *  stored figure; hours are derived at the boundary, never served as a float. */
export interface StaffTime {
  employeeId: string
  name: string
  title: string | null
  daysRecorded: number
  minutes: number
  approvedDays: number
}

/** `GET /hr/reports/timesheet-summary` — recorded time per employee (§A10).
 *
 *  Every active employee is present, so one with no recorded time reads zero
 *  days rather than being absent. `utilisationTracked` is false: billable-vs-paid
 *  time needs labour booked against a job with an expected duration, which no
 *  timesheet row references, so no efficiency figure is computable. */
export interface TimesheetSummary {
  rankedBy: string
  approvedStatus: string
  staff: readonly StaffTime[]
  counted: {
    activeEmployees: number
    employeesWithRecordedTime: number
    daysRecorded: number
    minutes: number
    minutesNotShown: number
  }
  utilisationTracked: boolean
}

export interface CrmReportsApi {
  feedbackSummary(): Promise<FeedbackSummary>
}

export function createCrmReports(baseUrl: string): CrmReportsApi {
  return {
    async feedbackSummary() {
      return request<FeedbackSummary>(reportUrl(baseUrl, 'crm/reports/feedback-summary'))
    },
  }
}

/* ------------------------------------------- organization tax identity */

/** `GET /organization` — what the organization has *recorded* about
 *  its own tax identity, plus the VAT rate the deployment *enforces*.
 *
 *  The two are different kinds of fact and the field names keep them apart.
 *  `vatNumber` and `crNumber` are recorded properties of the organization's own
 *  row; `POST /invoices/:id/issue` reads the VAT number, stamps it onto the
 *  invoice and its ZATCA QR, and refuses to issue when it is null — so `null`
 *  here means "not recorded, and invoicing is blocked", which is a state a
 *  screen must show rather than paper over with a plausible-looking number.
 *  `vatRateBps` is read from the server's own configuration, the same value the
 *  invoice pricing rule charges at, so a screen displaying it cannot quote a
 *  rate the ledger did not apply. Nothing here is editable: the rate is a
 *  deployment setting, and a form over it would be a control the enforcement
 *  ignores. */
export interface OrgTaxProfile {
  name: string
  nameAr: string | null
  /** The ZATCA VAT registration number on the organization's row, or null when
   *  it has recorded none. Never a stand-in. */
  vatNumber: string | null
  /** Commercial-registration number, same discipline. */
  crNumber: string | null
  /** The enforced rate, in basis points — 1500 is 15%. */
  vatRateBps: number
  /** Where `vatRateBps` came from, so a screen can label it honestly. */
  vatRateSource: string
}

export interface OrganizationApi {
  taxProfile(): Promise<OrgTaxProfile>
}

export function createOrganizationApi(baseUrl: string): OrganizationApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async taxProfile() {
      return request<OrgTaxProfile>(`${root}/organization`)
    },
  }
}

/* ------------------------------------------ external integrations (§40) */

/** The status of one external-integration adapter, as `GET
 *  /diagnostics/integrations` reports it (F-029). `configured` is the honest
 *  answer — false for the OBD bridge and the SMS transport in every deployment
 *  this code has run in — and `dependency`/`requires` name what is missing. A
 *  screen shows the EXTERNAL_DEPENDENCY state from this rather than assuming a
 *  command will work. */
export interface IntegrationStatus {
  id: string
  configured: boolean
  requires: string[]
  state: string
  dependency: string
}

/** The outcome of an OBD command. `mock` is true when the reading came from the
 *  mock bridge, never a live device — a screen showing the result must be able
 *  to say the scan was not real. */
export interface ObdCommandResult {
  command: string
  deviceId: string
  status: string
  found?: number
  cleared?: number
  dtcs?: { code: string; description: string; severity: string }[]
  mock: boolean
}

/** The OBD device commands and the integration-status read (F-029). Live only:
 *  a command touches an external bridge, so there is no fixture — a mock that
 *  returned a scan result would be the faked-live integration §40 forbids. The
 *  command itself still refuses with a 503 (RepositoryError code
 *  `external_dependency_unavailable`) until a bridge is deployed. */
export interface DiagnosticsApi {
  rescan(deviceId: string): Promise<ObdCommandResult>
  clearCodes(deviceId: string): Promise<ObdCommandResult>
  readings(deviceId: string): Promise<{ rows: ObdReadingRow[] }>
  integrations(): Promise<{ integrations: IntegrationStatus[] }>
}

export function createDiagnosticsApi(baseUrl: string): DiagnosticsApi {
  const root = baseUrl.replace(/\/$/, '')
  const device = (id: string) => `${root}/diagnostics/devices/${encodeURIComponent(id)}`
  return {
    async rescan(deviceId) {
      return request<ObdCommandResult>(`${device(deviceId)}/rescan`, { method: 'POST', body: '{}' })
    },
    async clearCodes(deviceId) {
      return request<ObdCommandResult>(`${device(deviceId)}/clear-codes`, { method: 'POST', body: '{}' })
    },
    async readings(deviceId) {
      return request<{ rows: ObdReadingRow[] }>(`${device(deviceId)}/readings`)
    },
    async integrations() {
      return request<{ integrations: IntegrationStatus[] }>(`${root}/diagnostics/integrations`)
    },
  }
}

/** The customer-approval OTP e-signature over an estimate (F-029). Live only,
 *  and SMS is an external dependency: `request` refuses with a 503
 *  (`external_dependency_unavailable`) until a messaging provider is set — it
 *  never reports a code as sent that was not. `destination` comes back masked.
 *
 *  `verify` RESOLVES with the server's verdict on a wrong code (401) or a dead
 *  challenge (410, `expired` / `exhausted` / `no_challenge`): those responses
 *  carry `{ verified: false, reason }`, not the error envelope, and are the
 *  answer to the question asked. A 401 carrying the error envelope (no or
 *  expired session) still rejects as `unauthenticated`.
 *
 *  `verify` sends back the `challengeId` that `request` returned. The server
 *  binds each approval code to one estimate and one purpose, and checks the
 *  pair on verification (DEF-004): a code sent for another estimate, or a
 *  login code for the same phone, answers `no_challenge`. A body without the
 *  id is a 400. */
export interface EstimateOtpApi {
  request(estimateId: string): Promise<{ challengeId: string; expiresAt: string; destination: string }>
  verify(
    estimateId: string,
    challengeId: string,
    code: string,
  ): Promise<{ verified: boolean; challengeId?: string; reason?: string; attemptsLeft?: number }>
}

/* ----------------------------------------- customer-approval (Sprint 03) */

/** The shape `POST /estimates/:id/issue-approval-link` returns. The plaintext
 *  `token` is shown here **once** and is the only place it ever appears on the
 *  client — the URL is the customer's, the database only holds its SHA-256. */
export interface ApprovalLinkIssued {
  id: string
  token: string
  url: string
  expiresAt: string
  estimateVersion: number
}

/** The shape `GET /public/estimates/:token` returns. Enough for the
 *  customer-approval page to render the estimate context, line items, the
 *  totals the server computed, and the version bound to this link. */
export interface PublicEstimate {
  estimate: {
    id: string
    code: string
    version: number
    status: 'draft' | 'sent' | 'approved' | 'rejected' | 'expired'
    subtotalHalalas: number
    taxHalalas: number
    discountHalalas: number
    totalHalalas: number
    notes: string | null
    validUntil: string | null
  }
  customer: { name: string; phone: string | null }
  vehicle: { label: string; plate: string | null }
  advisor: { name: string }
  lines: Array<{
    id: string
    description: string
    descriptionAr?: string | null
    kind: 'part' | 'labour'
    qty: number
    unitPriceHalalas: number
    lineTotalHalalas: number
    urgency?: string
    note?: string | null
    noteAr?: string | null
    sort: number
  }>
  hoursLeft: number
  expiresAt: string
}

export interface PublicOtpRequested {
  challengeId: string
  expiresAt: string
  destination: string
}

export interface PublicOtpVerified {
  verified: true
  challengeId: string
}

export interface PublicSignResult {
  action: 'approve' | 'reject' | 'request_changes'
  estimateStatus: 'draft' | 'sent' | 'approved' | 'rejected' | 'expired'
  evidenceId: string
}

/** The body of `POST /public/estimates/:token/sign`. The customer picks the
 *  signature surface (`drawn` or `typed`), supplies the artifact, and chooses
 *  which line set they accept on `approve`. `challengeId` is the OTP challenge
 *  the verify step returned — `/sign` rejects without it. */
export interface PublicSignInput {
  action: 'approve' | 'reject' | 'request_changes'
  signatureShape: 'drawn' | 'typed'
  signatureSvgPath?: string
  fullName?: string
  consent?: boolean
  acceptedLineIds?: string[]
  reason?: string
  challengeId: string
}

/** The staff-side approval-link API. Live only — issuing or revoking a link
 *  is a server transition under the same audit discipline the staff approve
 *  action is. The mock cannot fake one without inventing a token hash. */
export interface ApprovalLinksApi {
  issue(estimateId: string): Promise<ApprovalLinkIssued>
  revoke(estimateId: string, reason: string): Promise<{ id: string | null; revoked: boolean }>
}

export function createApprovalLinksApi(baseUrl: string): ApprovalLinksApi {
  const root = baseUrl.replace(/\/$/, '')
  const est = (id: string) => `${root}/estimates/${encodeURIComponent(id)}`
  return {
    async issue(estimateId) {
      return request<ApprovalLinkIssued>(`${est(estimateId)}/issue-approval-link`, {
        method: 'POST',
        body: '{}',
      })
    },
    async revoke(estimateId, reason) {
      return request<{ id: string | null; revoked: boolean }>(`${est(estimateId)}/revoke-approval-link`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      })
    },
  }
}

/** The public, unauthenticated customer-approval API. Every method takes the
 *  plaintext token in the URL — there is no JWT, no session, no cookie. The
 *  token is the entire authentication surface; the server validates its hash
 *  on every call. SMS is an external dependency: `requestOtp` refuses with a
 *  503 (`external_dependency_unavailable`) until a provider is configured. */
export interface PublicEstimateApi {
  load(token: string): Promise<PublicEstimate>
  requestOtp(token: string): Promise<PublicOtpRequested>
  verifyOtp(token: string, code: string): Promise<PublicOtpVerified | { verified: false; reason: string; attemptsLeft?: number }>
  sign(token: string, body: PublicSignInput): Promise<PublicSignResult>
}

export function createPublicEstimateApi(baseUrl: string): PublicEstimateApi {
  const root = baseUrl.replace(/\/$/, '')
  const est = (token: string) => `${root}/public/estimates/${encodeURIComponent(token)}`
  return {
    async load(token) {
      return request<PublicEstimate>(est(token))
    },
    async requestOtp(token) {
      return request<PublicOtpRequested>(`${est(token)}/request-otp`, {
        method: 'POST',
        body: '{}',
      })
    },
    async verifyOtp(token, code) {
      return request(`${est(token)}/verify-otp`, {
        method: 'POST',
        body: JSON.stringify({ code }),
      })
    },
    async sign(token, body) {
      return request<PublicSignResult>(`${est(token)}/sign`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
  }
}

export function createEstimateOtpApi(baseUrl: string): EstimateOtpApi {
  const root = baseUrl.replace(/\/$/, '')
  const estimate = (id: string) => `${root}/estimates/${encodeURIComponent(id)}`
  return {
    async request(estimateId) {
      return request(`${estimate(estimateId)}/request-approval-otp`, { method: 'POST', body: '{}' })
    },
    async verify(estimateId, challengeId, code) {
      return request(`${estimate(estimateId)}/verify-approval-otp`, {
        method: 'POST',
        body: JSON.stringify({ challengeId, code }),
        acceptBody: (status, body) =>
          (status === 401 || status === 410) &&
          typeof body === 'object' &&
          body !== null &&
          (body as { verified?: unknown }).verified === false,
      })
    },
  }
}

/* --------------------------------------------------- workshop analytics */

/** The server-computed workshop analytics `GET /reports/workshop` returns
 *  (F-029). Every figure is summed in SQL over the whole tenant scope — job
 *  counts, the QC pass rate from the audit trail, bay time, technician hours and
 *  the diagnostic-report total (VAT at the configured rate, §5b). The client
 *  displays; it never re-derives one of these from a page of rows. */
export interface WorkshopReport {
  jobs: {
    total: number
    byStatus: { status: string; count: number }[]
    byStage: { stage: string; count: number }[]
    serviceMix: { service: string; count: number }[]
  }
  qc: {
    decisions: number
    passes: number
    reworks: number
    /** Null when nothing has been through QC — undefined, not zero. */
    passRatePct: number | null
  }
  bay: { appointments: number; totalBayMinutes: number; averageBayMinutes: number }
  technicians: {
    technicianId: string
    name: string
    appointments: number
    bayMinutes: number
    hours: number
  }[]
  diagnostics: {
    rateBps: number
    subtotalHalalas: number
    taxHalalas: number
    totalHalalas: number
  }
}

export interface WorkshopReportsApi {
  workshop(): Promise<WorkshopReport>
}

export function createWorkshopReports(baseUrl: string): WorkshopReportsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async workshop() {
      return request<WorkshopReport>(`${root}/reports/workshop`)
    },
  }
}

/* ------------------------------------------ technician leaderboard aggregate */

/** One technician's derived performance figures, as
 *  `GET /reports/technician-leaderboard` returns them (BLK-004).
 *
 *  Every field is computed by the server from records the workshop holds — job
 *  cards grouped by `assignedTechId`, the invoices raised against those jobs and
 *  the customer feedback left on them. None of it is stored against the
 *  technician, and there is deliberately no `rank`: a rank is an ordering over
 *  these numbers, so the screen derives it from the order rather than reading a
 *  column that could disagree with the figures beside it. */
export interface TechnicianLeaderboardRow {
  technicianId: string
  name: string
  specialty: string | null
  jobsAssigned: number
  jobsCompleted: number
  /** Invoices raised against their completed jobs, excluding draft/cancelled. */
  invoiceCount: number
  invoicedHalalas: number
  /** How many of their jobs a customer rated — the denominator of the average. */
  ratedJobs: number
  /** Tenths (4.6 reads as 46), or null when none of their jobs is rated. */
  avgRatingTenths: number | null
}

export interface TechnicianLeaderboard {
  /** The metric the server ordered by, named rather than implied. */
  rankedBy: string
  /** The job statuses counted as completed work. */
  completedStatuses: string[]
  /** Invoice statuses left out of the invoiced total. */
  excludedInvoiceStatuses: string[]
  counted: {
    technicians: number
    jobCards: number
    assignedJobCards: number
    completedJobCards: number
    ratedJobCards: number
    invoices: number
  }
  rows: TechnicianLeaderboardRow[]
}

export interface HrReportsApi {
  technicianLeaderboard(): Promise<TechnicianLeaderboard>
  /** `GET /hr/reports/timesheet-summary` — recorded time per employee. Added
   *  beside the leaderboard rather than in a client of its own: both are `hr:v`
   *  aggregates over staff records, and one seam per module is the shape the
   *  other report clients already follow. */
  timesheetSummary(): Promise<TimesheetSummary>
}

/* ------------------------------------------------------- AI usage reports */

/** One month of recorded AI conversations. `month` is `YYYY-MM` from the
 *  database, not a formatted label: the client owns presentation. */
export interface AiUsageMonth {
  month: string
  conversations: number
  messages: number
}

/** The configured agents of one status, with the tasks they carry. */
export interface AiAgentStatus {
  status: string
  agents: number
  tasks: number
}

/** `GET /ai/reports/usage-summary` — AI usage from what is recorded (§A10).
 *
 *  Reports the two figures the data supports (conversations and the messages
 *  they hold, by month, plus the agent roster by status) and names the three it
 *  does not. `responseTimeTracked` and `satisfactionTracked` are false because
 *  no column anywhere measures either; `tokensAggregated` is false because
 *  `conversations.tokens_label` is a display string (`2.4k`), so a total would
 *  invent precision the column never had. A screen reads these flags and says
 *  so, rather than rendering a zero that reads as "none". */
export interface AiUsageSummary {
  conversations: {
    total: number
    messages: number
    dated: number
    undated: number
    firstDate: string | null
    lastDate: string | null
  }
  byMonth: readonly AiUsageMonth[]
  agents: {
    total: number
    tasks: number
    byStatus: readonly AiAgentStatus[]
  }
  responseTimeTracked: boolean
  satisfactionTracked: boolean
  tokensAggregated: boolean
}

export interface AiReportsApi {
  usageSummary(): Promise<AiUsageSummary>
}

/* --------------------------------------------------- support queue reports */

/** The tickets of one status, or of one priority. Both are read from the rows
 *  rather than assumed: the columns are `varchar` with a default, not enums. */
export interface SupportTicketGroup {
  tickets: number
}

export interface SupportStatusCount extends SupportTicketGroup {
  status: string
}

export interface SupportPriorityCount extends SupportTicketGroup {
  priority: string
}

/** `GET /support/reports/queue-summary` — the support queue counted over every
 *  ticket (§A10).
 *
 *  `withThread` and `messages` answer different questions: how many tickets have
 *  had anything said on them, and how much has been said across the queue. The
 *  three `*Tracked` flags are false because first-response time, resolution time
 *  and satisfaction are recorded nowhere — a ticket carries only `createdAt` and
 *  `updatedAt`, nothing rates one, and `thread`'s entries are unvalidated, so no
 *  reply can be dated. A screen reads the flags and says so rather than showing
 *  a zero that reads as a measurement. */
export interface SupportQueueSummary {
  tickets: number
  unassigned: number
  withThread: number
  messages: number
  byStatus: readonly SupportStatusCount[]
  byPriority: readonly SupportPriorityCount[]
  firstResponseTracked: boolean
  resolutionTimeTracked: boolean
  satisfactionTracked: boolean
}

export interface SupportReportsApi {
  queueSummary(): Promise<SupportQueueSummary>
}

export function createSupportReports(baseUrl: string): SupportReportsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async queueSummary() {
      return request<SupportQueueSummary>(`${root}/support/reports/queue-summary`)
    },
  }
}

export function createAiReports(baseUrl: string): AiReportsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async usageSummary() {
      return request<AiUsageSummary>(`${root}/ai/reports/usage-summary`)
    },
  }
}

export function createHrReports(baseUrl: string): HrReportsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async technicianLeaderboard() {
      return request<TechnicianLeaderboard>(`${root}/reports/technician-leaderboard`)
    },
    async timesheetSummary() {
      return request<TimesheetSummary>(`${root}/hr/reports/timesheet-summary`)
    },
  }
}

/* --------------------------------------------- insurance claim lifecycle */

/** The insurance-claim lifecycle actions (vertical A). Live only: each action
 *  transitions a claim server-side under the ceiling and segregation-of-duties
 *  controls, so there is no fixture — a mock that faked an approval would be the
 *  fake-completion this seam refuses. `submit` records a new claim against a
 *  policy; `approve` may approve less than was claimed; `reject` needs a reason;
 *  `pay` settles an approved claim. All return the updated `InsuranceClaimRow`. */
export interface InsuranceClaimSubmit {
  policyId: string
  vehicleId?: string
  vehicleLabel?: string
  jobCardId?: string
  amountClaimedHalalas: number
  incidentDate: string
  description: string
}

export interface InsuranceClaimsApi {
  submit(input: InsuranceClaimSubmit, options?: MutationOptions): Promise<InsuranceClaimRow>
  approve(
    id: string,
    body?: { approvedAmountHalalas?: number; reason?: string },
  ): Promise<InsuranceClaimRow>
  reject(id: string, reason: string): Promise<InsuranceClaimRow>
  pay(id: string): Promise<InsuranceClaimRow>
}

export function createInsuranceClaimsApi(baseUrl: string): InsuranceClaimsApi {
  const root = baseUrl.replace(/\/$/, '')
  const claim = (id: string) => `${root}/insurance-claims/${encodeURIComponent(id)}`
  return {
    async submit(input, options = {}) {
      return request<InsuranceClaimRow>(`${root}/insurance-claims`, {
        method: 'POST',
        body: JSON.stringify(input),
        idempotencyKey: options.idempotencyKey,
      })
    },
    async approve(id, body = {}) {
      return request<InsuranceClaimRow>(`${claim(id)}/approve`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
    async reject(id, reason) {
      return request<InsuranceClaimRow>(`${claim(id)}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      })
    },
    async pay(id) {
      return request<InsuranceClaimRow>(`${claim(id)}/pay`, { method: 'POST', body: '{}' })
    },
  }
}

/* ------------------------------------------------ procurement lifecycle */

/** A requisition line a create or edit sends. Money crosses as integer halalas. */
export interface RequisitionLineInput {
  partSku?: string
  description: string
  descriptionAr?: string
  qty: number
  estUnitPriceHalalas: number
}

export interface RequisitionInput {
  requesterName: string
  department?: string
  priority?: 'low' | 'normal' | 'high' | 'urgent'
  neededBy?: string
  notes?: string
  lines: readonly RequisitionLineInput[]
}

export interface PurchaseOrderLineInput {
  partSku?: string
  description: string
  descriptionAr?: string
  qty: number
  unitPriceHalalas: number
}

export interface PurchaseOrderInput {
  supplierId?: string
  supplierName?: string
  requisitionId?: string
  expectedDate?: string
  /** `true` stamps the order date on raise; approval remains a separate action. */
  place?: boolean
  notes?: string
  lines: readonly PurchaseOrderLineInput[]
}

/** One line's incoming quantity, addressed by the line's ULID (`_id`). */
export interface PurchaseOrderReceipt {
  lineId: string
  qty: number
}

/** The procurement lifecycle actions (F-022). Live only: each transitions a
 *  record server-side under the ceiling, segregation-of-duties and
 *  received-≤-ordered controls, so there is no fixture — a mock that faked an
 *  approval or a receipt would be the fake-completion this seam refuses.
 *  `raisePurchaseOrder` optionally converts an approved requisition; `approve`
 *  is refused above the caller's procurement ceiling and to the raiser; `receive`
 *  refuses an over-receipt unless `overReceiptApproved` is set by a caller with
 *  approval authority, and needs an idempotency key so a retry cannot double-book. */
export interface ProcurementApi {
  createRequisition(input: RequisitionInput, options?: MutationOptions): Promise<RequisitionRow>
  updateRequisition(
    id: string,
    patch: Partial<RequisitionInput>,
    options?: MutationOptions,
  ): Promise<RequisitionRow>
  submitRequisition(id: string): Promise<RequisitionRow>
  approveRequisition(id: string, reason?: string): Promise<RequisitionRow>
  rejectRequisition(id: string, reason: string): Promise<RequisitionRow>
  requisitionLines(id: string): Promise<{ rows: RequisitionLineRow[] }>
  raisePurchaseOrder(input: PurchaseOrderInput, options?: MutationOptions): Promise<PurchaseOrderRow>
  updatePurchaseOrder(
    id: string,
    patch: Partial<PurchaseOrderInput>,
    options?: MutationOptions,
  ): Promise<PurchaseOrderRow>
  approvePurchaseOrder(id: string, reason?: string): Promise<PurchaseOrderRow>
  receivePurchaseOrder(
    id: string,
    body: { lines: readonly PurchaseOrderReceipt[]; overReceiptApproved?: boolean; reason?: string },
    options: MutationOptions & { idempotencyKey: string },
  ): Promise<PurchaseOrderRow>
  purchaseOrderLines(id: string): Promise<{ rows: PurchaseOrderLineRow[] }>
}

export function createProcurementApi(baseUrl: string): ProcurementApi {
  const root = baseUrl.replace(/\/$/, '')
  const req = (id: string) => `${root}/procurement/requisitions/${encodeURIComponent(id)}`
  const po = (id: string) => `${root}/procurement/purchase-orders/${encodeURIComponent(id)}`
  return {
    async createRequisition(input, options = {}) {
      return request<RequisitionRow>(`${root}/procurement/requisitions`, {
        method: 'POST',
        body: JSON.stringify(input),
        idempotencyKey: options.idempotencyKey,
      })
    },
    async updateRequisition(id, patch, options = {}) {
      return request<RequisitionRow>(req(id), {
        method: 'PATCH',
        body: JSON.stringify(patch),
        version: options.version,
      })
    },
    async submitRequisition(id) {
      return request<RequisitionRow>(`${req(id)}/submit`, { method: 'POST', body: '{}' })
    },
    async approveRequisition(id, reason) {
      return request<RequisitionRow>(`${req(id)}/approve`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      })
    },
    async rejectRequisition(id, reason) {
      return request<RequisitionRow>(`${req(id)}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      })
    },
    async requisitionLines(id) {
      return request<{ rows: RequisitionLineRow[] }>(`${req(id)}/lines`)
    },
    async raisePurchaseOrder(input, options = {}) {
      return request<PurchaseOrderRow>(`${root}/procurement/purchase-orders`, {
        method: 'POST',
        body: JSON.stringify(input),
        idempotencyKey: options.idempotencyKey,
      })
    },
    async updatePurchaseOrder(id, patch, options = {}) {
      return request<PurchaseOrderRow>(po(id), {
        method: 'PATCH',
        body: JSON.stringify(patch),
        version: options.version,
      })
    },
    async approvePurchaseOrder(id, reason) {
      return request<PurchaseOrderRow>(`${po(id)}/approve`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      })
    },
    async receivePurchaseOrder(id, body, options) {
      return request<PurchaseOrderRow>(`${po(id)}/receive`, {
        method: 'POST',
        body: JSON.stringify(body),
        idempotencyKey: options.idempotencyKey,
      })
    },
    async purchaseOrderLines(id) {
      return request<{ rows: PurchaseOrderLineRow[] }>(`${po(id)}/lines`)
    },
  }
}

/* ------------------------------------------ financial-product aggregates */

/** The insurance-claim totals `GET /insurance/claims/summary` computes — what
 *  the Insurance report displays. Every figure is integer halalas the server
 *  summed over the whole tenant scope, never a page the client added up. */
export interface InsuranceClaimsSummary {
  count: number
  claimedHalalas: number
  approvedHalalas: number
  paidHalalas: number
  byStatus: { status: string; count: number; claimedHalalas: number; approvedHalalas: number }[]
}

/** The loan-portfolio totals `GET /loans/summary` computes — what the Loan
 *  report displays. `outstandingHalalas` is the unpaid portion of every
 *  scheduled repayment, summed in SQL. */
export interface LoansSummary {
  contractCount: number
  principalHalalas: number
  monthlyInstalmentHalalas: number
  scheduledHalalas: number
  collectedHalalas: number
  outstandingHalalas: number
  overdueHalalas: number
  byStatus: { status: string; count: number; principalHalalas: number }[]
}

/** The financial-product aggregates the server computes and the client only
 *  displays (§A10). Not a `Collection` — an aggregate has no row identity — and
 *  there is no mock: a cross-record total is a server computation the client
 *  must not fabricate. */
export interface ProductReportsApi {
  insuranceClaimsSummary(): Promise<InsuranceClaimsSummary>
  loansSummary(): Promise<LoansSummary>
}

export function createProductReports(baseUrl: string): ProductReportsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async insuranceClaimsSummary() {
      return request<InsuranceClaimsSummary>(`${root}/insurance/claims/summary`)
    },
    async loansSummary() {
      return request<LoansSummary>(`${root}/loans/summary`)
    },
  }
}

/* ------------------------------------------------------------- the choice */

/** `VITE_API_URL` selects the backend. Unset — which is every build until the
 *  API is deployed — keeps the fixtures, so the app runs with no server at
 *  all and every screen renders the same rows either way.
 *
 *  Read through a widened `import.meta` so this module also imports cleanly
 *  outside Vite: the server's contract tests drive `createHttpRepository` in
 *  Node, and a bare `import.meta.env` would not type-check there. */
const viteEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env

export const API_URL: string = viteEnv?.VITE_API_URL ?? ''

export const httpRepository: Repository | null = API_URL
  ? createHttpRepository(API_URL)
  : null

export const repository: Repository = httpRepository ?? mockRepository

/** The financial aggregates (§A10), live only against the API. Null on the
 *  fixtures: a period total or a trial balance is a server computation, and a
 *  mock that invented one would be the fake-completion this seam refuses. A
 *  screen reads it when `isLive`, and shows the §A10 gap notice otherwise. */
export const financeReports: FinanceReportsApi | null = API_URL
  ? createFinanceReports(API_URL)
  : null

/** The customer-review totals (§A10), live only against the API. Null on the
 *  fixtures for the same reason `financeReports` is: a review count and a mean
 *  rating are computations over every row in the tenant, and a mock that
 *  invented them would be the fake completion this seam refuses. The reviews
 *  list itself is real on both builds — only these totals need the server, and
 *  the screen says so rather than summing the page it holds. */
export const crmReports: CrmReportsApi | null = API_URL ? createCrmReports(API_URL) : null

/** The audit-trail reads (F-029), live only against the API. Null on the
 *  fixtures: a record's history is a server computation over the append-only
 *  audit log, and a mock that fabricated one would be fake completion. A screen
 *  reads it when `isLive` and shows the honest gap otherwise. */
export const history: HistoryApi | null = API_URL ? createHistoryApi(API_URL) : null

/** The org-wide audit feed (BLK-004), live only against the API. Null on the
 *  fixtures: the trail is a server computation across every entity in the
 *  tenant scope, and there is no fixture set rich enough to reproduce it
 *  without fabricating history. AuditLog reads this when `isLive` and shows
 *  the honest gap otherwise. */
export const auditLogApi: AuditLogApi | null = API_URL ? createAuditLogApi(API_URL) : null

/** The unified approval queue (F-029), live only against the API. Null on the
 *  fixtures: a per-caller approval standing is a server computation, and a mock
 *  that invented one would misinform the gate it drives. */
export const approvals: ApprovalsApi | null = API_URL ? createApprovalsApi(API_URL) : null

/** The server-computed workshop analytics (F-029), live only against the API.
 *  Null on the fixtures: a QC pass rate or an average bay time is a server
 *  computation over the whole tenant scope, and a mock that averaged the pages
 *  it holds would be the §A10-style fabrication this seam refuses. */
export const workshopReports: WorkshopReportsApi | null = API_URL
  ? createWorkshopReports(API_URL)
  : null

/** The server-computed technician leaderboard (BLK-004), live only against the
 *  API. Null on the fixtures, for the same reason as the workshop analytics
 *  above: the invoiced value of a technician's completed jobs is a cross-record
 *  money total, and §5b puts that on the server. In that build the screen
 *  derives its job counts and ratings from the real `jobs`, `technicians` and
 *  `feedback` collections — tallies a client may compute — and shows the money
 *  column as unavailable rather than summing the page of invoices it holds. */
export const hrReports: HrReportsApi | null = API_URL ? createHrReports(API_URL) : null

/** The AI usage aggregates (BLK-013), live only. Null on the fixtures and with
 *  no mock: a fabricated usage figure presented as a platform metric is exactly
 *  what `AIAnalytics` used to render, and the screen says it has no source
 *  rather than substituting one. */
export const aiReports: AiReportsApi | null = API_URL ? createAiReports(API_URL) : null

/* ------------------------------------------------------ AI platform (batch 8)
 *
 * Mirrors `packages/contract/src/entities/ai.ts`. Live only, with no fixture
 * and no mock: an assistant reply, a recommendation or a consent record that a
 * build without an API invented would be exactly the fabrication the AI
 * governance document forbids. Every screen that reads these renders an honest
 * gap when `aiApi` is null. */

export type AiLocale = 'ar' | 'en'
export type Confidence = 'low' | 'medium' | 'high'

export interface AiSettings {
  enabled: boolean
  pdplOptIn: boolean
  consentAt: string | null
  consentBy: string | null
  subProcessor: string
  subProcessorRegion: string
  model: string
  monthlyTokenBudget: number
  tokensUsedThisMonth: number
  automationEnabled: boolean
  providerConfigured: boolean
}

export interface AiSettingsUpdate {
  enabled: boolean
  pdplOptIn?: boolean
  subProcessorAcknowledged?: boolean
  monthlyTokenBudget?: number
  automationEnabled?: boolean
}

export type AiTemplateKey = 'assistant.system' | 'explain.recommendation'

export interface AiTemplate {
  id: string
  templateKey: AiTemplateKey
  locale: AiLocale
  version: number
  title: string
  body: string
  builtin: boolean
  active: boolean
  createdAt: string | null
}

export interface AiOutput {
  id: string
  surface: 'assistant' | 'explain' | 'damage'
  subjectRef: string | null
  templateId: string
  model: string
  locale: AiLocale
  content: string
  stopReason: string | null
  inputTokens: number
  outputTokens: number
  aiGenerated: true
  userId: string
  createdAt: string
}

export interface AssistantThread {
  id: string
  title: string
  locale: AiLocale
  createdAt: string
  updatedAt: string
}

export interface AssistantMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  outputId: string | null
  aiGenerated: boolean
  templateId: string | null
  model: string | null
  createdAt: string
}

export interface PendingAction {
  id: string
  threadId: string
  tool: string
  method: 'POST' | 'PUT' | 'PATCH'
  path: string
  body: unknown
  summary: string
  status: 'pending' | 'confirmed' | 'rejected' | 'failed'
  resultStatus: number | null
  resultRef: string | null
  decidedAt: string | null
  createdAt: string
}

export interface AssistantThreadDetail extends AssistantThread {
  messages: AssistantMessage[]
  actions: PendingAction[]
}

export type RecommendationKind =
  | 'parts'
  | 'assignment'
  | 'schedule'
  | 'maintenance'
  | 'diagnostics'
  | 'inventory'
  | 'damage'

export interface PartsRecommendation {
  service: string
  makeModel: string | null
  basis: { serviceEstimates: number; makeEstimates: number }
  confidence: Confidence
  recommendations: {
    sku: string
    name: string
    score: number
    serviceSupport: number
    makeSupport: number
    available: number
    inStock: boolean
    priceHalalas: number | null
  }[]
}

export interface AssignmentRecommendation {
  jobCardId: string
  service: string
  confidence: Confidence
  ranking: {
    techId: string
    name: string
    score: number
    specialtyMatch: boolean
    serviceHistory: number
    openJobs: number
  }[]
}

export interface ScheduleRecommendation {
  date: string
  durationMins: number
  bays: string[]
  confidence: Confidence
  slots: { bay: string; startMinute: number; timeLabel: string; freeTechnicianIds: string[] }[]
}

export interface MaintenancePrediction {
  vehicleId: string
  basis: 'vehicle' | 'fleet' | 'none'
  visits: number
  meanIntervalDays: number | null
  stddevDays: number | null
  lastVisit: string | null
  predictedNext: string | null
  window: { earliest: string; latest: string } | null
  confidence: Confidence
}

export interface DiagnosticsPrediction {
  vehicleId: string
  makeModel: string | null
  peerVehicles: number
  confidence: Confidence
  recurring: { code: string; description: string | null; reads: number; recurrences: number; lastRead: string }[]
  likely: { code: string; description: string | null; probability: number; peers: number }[]
}

export interface InventoryForecast {
  windowDays: number
  leadTimeDays: number
  horizonDays: number
  serviceLevel: number
  rows: {
    partId: string
    sku: string
    name: string
    available: number
    meanDailyUsage: number
    stddevDailyUsage: number
    daysOfCover: number | null
    safetyStock: number
    reorderPoint: number
    suggestedOrderQty: number
    belowReorderPoint: boolean
    confidence: Confidence
  }[]
}

export type AutomationEvent =
  | 'job.created'
  | 'job.stage_changed'
  | 'appointment.created'
  | 'estimate.created'
  | 'part.low_stock'

export interface AutomationCondition {
  field: string
  op: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'contains'
  value: string | number | boolean | string[]
}

export interface AutomationRule {
  id: string
  name: string
  event: AutomationEvent
  conditions: AutomationCondition[]
  action: 'notify' | 'assign' | 'create_draft'
  actionParams: Record<string, unknown>
  enabled: boolean
  createdAt: string
  updatedAt: string
}

export interface AutomationRuleCreate {
  name: string
  event: AutomationEvent
  conditions: AutomationCondition[]
  enabled: boolean
  action: AutomationRule['action']
  actionParams: Record<string, unknown>
}

export interface AutomationRun {
  id: string
  ruleId: string
  event: AutomationEvent
  subjectRef: string | null
  action: string
  outcome: 'done' | 'skipped' | 'failed' | 'killed' | 'dry_run'
  detail: string | null
  createdAt: string
}

export type DamageZone =
  | 'front_bumper'
  | 'rear_bumper'
  | 'hood'
  | 'trunk'
  | 'roof'
  | 'front_left_fender'
  | 'front_right_fender'
  | 'rear_left_quarter'
  | 'rear_right_quarter'
  | 'left_front_door'
  | 'right_front_door'
  | 'left_rear_door'
  | 'right_rear_door'
  | 'windshield'
  | 'headlight'
  | 'taillight'
  | 'side_mirror'

export interface DamageObservation {
  zone: DamageZone
  type: 'scratch' | 'dent' | 'crack' | 'broken' | 'paint'
  severity: 'minor' | 'moderate' | 'severe'
}

export interface DamageDraftLine {
  zone: DamageZone
  operation: 'refinish' | 'repair' | 'replace'
  description: string
  descriptionAr: string
  kind: 'part' | 'labour'
  qty: number
  labourMinutes: number
  partSku: string | null
  unitPriceHalalas: number | null
}

export interface DamageAssessment {
  id: string
  jobCardId: string | null
  vehicleId: string | null
  observations: DamageObservation[]
  draft: { lines: DamageDraftLine[]; advisory: true; basis: string }
  labourMinutes: number
  status: 'advisory' | 'discarded'
  createdAt: string
}

export interface AiApi {
  settings(): Promise<AiSettings>
  updateSettings(input: AiSettingsUpdate): Promise<AiSettings>
  templates(): Promise<{ data: AiTemplate[] }>
  createTemplate(input: { templateKey: AiTemplateKey; locale: AiLocale; title: string; body: string }): Promise<AiTemplate>
  outputs(): Promise<{ data: AiOutput[] }>
  threads(): Promise<{ data: AssistantThread[] }>
  createThread(input: { title?: string; locale: AiLocale }): Promise<AssistantThread>
  thread(id: string): Promise<AssistantThreadDetail>
  send(threadId: string, content: string): Promise<AssistantThreadDetail>
  confirm(actionId: string): Promise<{ action: PendingAction; result: unknown }>
  reject(actionId: string): Promise<PendingAction>
  recommendParts(jobCardId: string): Promise<PartsRecommendation>
  recommendAssignment(jobCardId: string): Promise<AssignmentRecommendation>
  recommendSchedule(date: string, durationMins: number): Promise<ScheduleRecommendation>
  predictMaintenance(vehicleId: string): Promise<MaintenancePrediction>
  predictDiagnostics(vehicleId: string): Promise<DiagnosticsPrediction>
  forecastInventory(): Promise<InventoryForecast>
  explain(input: { kind: RecommendationKind; subjectRef?: string; locale: AiLocale; result: object }): Promise<AiOutput>
  damageAssessments(jobCardId?: string): Promise<{ data: DamageAssessment[] }>
  createDamageAssessment(input: { jobCardId?: string; vehicleId?: string; observations: DamageObservation[] }): Promise<DamageAssessment>
  discardDamageAssessment(id: string): Promise<DamageAssessment>
  automationRules(): Promise<{ data: AutomationRule[] }>
  createAutomationRule(input: AutomationRuleCreate): Promise<AutomationRule>
  toggleAutomationRule(id: string, enabled: boolean): Promise<AutomationRule>
  deleteAutomationRule(id: string): Promise<void>
  automationRuns(): Promise<{ data: AutomationRun[] }>
}

export function createAiApi(baseUrl: string): AiApi {
  const root = `${baseUrl.replace(/\/$/, '')}/ai`
  const q = (params: Record<string, string | number | undefined>) => {
    const search = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) if (value !== undefined) search.set(key, String(value))
    return search.toString()
  }
  const json = (method: string, body: unknown = {}) => ({ method, body: JSON.stringify(body) })
  const id = encodeURIComponent
  return {
    async settings() {
      return request<AiSettings>(`${root}/settings`)
    },
    async updateSettings(input) {
      return request<AiSettings>(`${root}/settings`, json('PUT', input))
    },
    async templates() {
      return request<{ data: AiTemplate[] }>(`${root}/templates`)
    },
    async createTemplate(input) {
      return request<AiTemplate>(`${root}/templates`, json('POST', input))
    },
    async outputs() {
      return request<{ data: AiOutput[] }>(`${root}/outputs`)
    },
    async threads() {
      return request<{ data: AssistantThread[] }>(`${root}/assistant/threads`)
    },
    async createThread(input) {
      return request<AssistantThread>(`${root}/assistant/threads`, json('POST', input))
    },
    async thread(threadId) {
      return request<AssistantThreadDetail>(`${root}/assistant/threads/${id(threadId)}`)
    },
    async send(threadId, content) {
      return request<AssistantThreadDetail>(`${root}/assistant/threads/${id(threadId)}/messages`, json('POST', { content }))
    },
    async confirm(actionId) {
      return request<{ action: PendingAction; result: unknown }>(`${root}/assistant/actions/${id(actionId)}/confirm`, json('POST'))
    },
    async reject(actionId) {
      return request<PendingAction>(`${root}/assistant/actions/${id(actionId)}/reject`, json('POST'))
    },
    async recommendParts(jobCardId) {
      return request<PartsRecommendation>(`${root}/recommend/parts?${q({ jobCardId })}`)
    },
    async recommendAssignment(jobCardId) {
      return request<AssignmentRecommendation>(`${root}/recommend/assignment?${q({ jobCardId })}`)
    },
    async recommendSchedule(date, durationMins) {
      return request<ScheduleRecommendation>(`${root}/recommend/schedule?${q({ date, durationMins })}`)
    },
    async predictMaintenance(vehicleId) {
      return request<MaintenancePrediction>(`${root}/predict/maintenance?${q({ vehicleId })}`)
    },
    async predictDiagnostics(vehicleId) {
      return request<DiagnosticsPrediction>(`${root}/predict/diagnostics?${q({ vehicleId })}`)
    },
    async forecastInventory() {
      return request<InventoryForecast>(`${root}/predict/inventory`)
    },
    async explain(input) {
      return request<AiOutput>(`${root}/explain`, json('POST', input))
    },
    async damageAssessments(jobCardId) {
      return request<{ data: DamageAssessment[] }>(`${root}/damage-assessments${jobCardId ? `?${q({ jobCardId })}` : ''}`)
    },
    async createDamageAssessment(input) {
      return request<DamageAssessment>(`${root}/damage-assessments`, json('POST', input))
    },
    async discardDamageAssessment(assessmentId) {
      return request<DamageAssessment>(`${root}/damage-assessments/${id(assessmentId)}/discard`, json('POST'))
    },
    async automationRules() {
      return request<{ data: AutomationRule[] }>(`${root}/automation/rules`)
    },
    async createAutomationRule(input) {
      return request<AutomationRule>(`${root}/automation/rules`, json('POST', input))
    },
    async toggleAutomationRule(ruleId, enabled) {
      return request<AutomationRule>(`${root}/automation/rules/${id(ruleId)}`, json('PATCH', { enabled }))
    },
    async deleteAutomationRule(ruleId) {
      return request<void>(`${root}/automation/rules/${id(ruleId)}`, { method: 'DELETE' })
    },
    async automationRuns() {
      return request<{ data: AutomationRun[] }>(`${root}/automation/runs`)
    },
  }
}

/** The AI platform (batch 8), live only — see the block above. */
export const aiApi: AiApi | null = API_URL ? createAiApi(API_URL) : null

/** The support-queue aggregate (BLK-013), live only. Null on the fixtures and
 *  with no mock: a fabricated backlog is exactly what the dashboard used to
 *  render, and the screen explains the missing aggregate instead. */
export const supportReports: SupportReportsApi | null = API_URL
  ? createSupportReports(API_URL)
  : null

/** The OBD device commands and integration status (F-029), live only. Null on
 *  the fixtures: a device command touches an external bridge, and even live it
 *  refuses with a 503 until a bridge is deployed (§40) — the mock never fakes a
 *  scan. */
export const diagnostics: DiagnosticsApi | null = API_URL ? createDiagnosticsApi(API_URL) : null

/** The organization's recorded tax identity and the enforced VAT rate
 *  (BLK-004), live only. Null on the fixtures, and deliberately with no mock: a
 *  VAT registration number is the seller identity on every tax document this
 *  system issues, and a fixture that invented one is exactly what the compliance
 *  screens used to do. Those screens read this where it exists and say plainly
 *  that they cannot know it otherwise. */
export const organizationApi: OrganizationApi | null = API_URL
  ? createOrganizationApi(API_URL)
  : null

/** The security policy this deployment actually enforces (BLK-004), read from
 *  `GET /security/summary` rather than the six hand-picked literals
 *  `SecuritySettings` used to show. `passwordMinLength` / `loginMaxAttempts` /
 *  `loginLockoutSeconds` / `refreshTokenTtlDays` are deployment configuration —
 *  the same figures the login/password-change endpoints actually enforce, not
 *  a database row. `activeSessions` is the one figure that varies by caller: a
 *  real count of that org's live `user_sessions` rows, narrowed to the
 *  caller's own row-level scope like every other tenant read. */
export interface SecuritySummary {
  passwordMinLength: number
  loginMaxAttempts: number
  loginLockoutSeconds: number
  refreshTokenTtlDays: number
  activeSessions: number
}

export interface SecurityApi {
  summary(): Promise<SecuritySummary>
}

export function createSecurityApi(baseUrl: string): SecurityApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async summary() {
      return request<SecuritySummary>(`${root}/security/summary`)
    },
  }
}

/** Null on the fixtures, and deliberately with no mock: a "Require 2FA" or
 *  "IP Whitelist Enabled" toggle with nothing behind it is exactly what this
 *  screen used to show. */
export const securityApi: SecurityApi | null = API_URL ? createSecurityApi(API_URL) : null

/** The customer-approval OTP e-signature (F-029), live only. SMS is an external
 *  dependency; the request refuses with a 503 until a provider is configured. */
export const estimateOtp: EstimateOtpApi | null = API_URL ? createEstimateOtpApi(API_URL) : null

/** The staff-side approval-link API. Live only — issuing a link mints a
 *  server-side bearer and revoking one invalidates it, and a fixture that
 *  returned a token nothing would honour is the fake completion this seam
 *  refuses. */
export const approvalLinks: ApprovalLinksApi | null = API_URL
  ? createApprovalLinksApi(API_URL)
  : null

/** The public, unauthenticated customer-approval API. Live only, for the same
 *  reason: the token *is* the authentication, and only the server can answer
 *  whether one is valid, expired, used or bound to a stale revision. */
export const publicEstimateApi: PublicEstimateApi | null = API_URL
  ? createPublicEstimateApi(API_URL)
  : null

/** The insurance-claim lifecycle actions (vertical A), live only. Null on the
 *  fixtures: a claim approval is a server transition under the ceiling and SOD
 *  controls, and a mock that faked one would be the fake-completion this seam
 *  refuses. */
export const insuranceClaimsApi: InsuranceClaimsApi | null = API_URL
  ? createInsuranceClaimsApi(API_URL)
  : null

/** The financial-product aggregates (vertical A), live only. Null on the
 *  fixtures: a claim total or a loan-outstanding figure is a server computation
 *  over the whole tenant scope, and a mock that summed the pages it holds would
 *  be the §A10-style fabrication this seam refuses. */
export const productReports: ProductReportsApi | null = API_URL
  ? createProductReports(API_URL)
  : null

/** The procurement lifecycle actions (F-022), live only. Null on the fixtures:
 *  a requisition approval, a purchase-order approval under the ceiling, or a
 *  receipt under `received ≤ ordered` is a server transition, and a mock that
 *  faked one would be the fake-completion this seam refuses. Agent 11's
 *  Procurement screens read this when `isLive` and show the honest gap otherwise. */
export const procurement: ProcurementApi | null = API_URL ? createProcurementApi(API_URL) : null

/** Accepting a parts-network quotation (BLK-004). Not a field write: it rejects
 *  the request's other pending quotations, moves the request to `ordered` and
 *  creates the order, all in one server transaction with its audit entry
 *  (`server/src/routes/parts-network.ts`), and it is gated on `network:a`
 *  because it commits money.
 *
 *  Live only, and `null` on the fixtures for the same reason
 *  `procurement`/`insuranceClaimsApi` are: a mock that faked the acceptance
 *  would leave the siblings pending, the request `quoted` and no order
 *  anywhere — the false-success write BLK-004 forbids. The Quotations screen
 *  shows an honest read-only notice instead of an Accept button when this is
 *  null, rather than offering a button that cannot work. */
export interface PartsNetworkApi {
  acceptQuotation(
    id: string,
    body?: { qty?: number; expectedAt?: string; notes?: string },
  ): Promise<{
    quotation: PartsNetworkQuotationRow
    order: PartsNetworkOrderRow
    rejectedQuotationCodes: string[]
  }>
}

export function createPartsNetworkApi(baseUrl: string): PartsNetworkApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async acceptQuotation(id, body = {}) {
      return request(`${root}/parts-network/quotations/${encodeURIComponent(id)}/accept`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
  }
}

export const partsNetwork: PartsNetworkApi | null = API_URL ? createPartsNetworkApi(API_URL) : null

/* ------------------------------------------ procurement insights (BLK-013 wave 2, pack AB)
 *
 * The server-derived read models behind the Purchase-Agent Tasks / Delivery /
 * Tracking / Price-Compare / Reports screens, Parts Availability, and the
 * auto-reorder status and evaluation (`server/src/routes/procurement-reports.ts`,
 * `server/src/routes/reorder.ts`). Every count and total is aggregated over the
 * caller's whole RLS scope on the server (§A10) — the client never sums a page.
 * Live only, `null` on the fixtures: a task list, a lead time or a drafted
 * requisition invented locally would be the fabrication this seam refuses. */

export type ProcurementTaskKind =
  | 'submit_requisition'
  | 'approve_requisition'
  | 'raise_purchase_order'
  | 'approve_purchase_order'
  | 'receive_purchase_order'
  | 'chase_quotations'
  | 'compare_quotations'

export interface ProcurementTaskItem {
  refId: string
  ref: string
  title: string
  qty: number | null
  amountHalalas: number | null
  raisedAt: string | null
  dueAt: string | null
  overdue: boolean
  canAct: boolean
  pendingQuotations: number | null
}

export interface ProcurementTasks {
  asOf: string
  networkIncluded: boolean
  total: number
  groups: { kind: ProcurementTaskKind; count: number; truncated: boolean; items: ProcurementTaskItem[] }[]
}

export interface DeliveryOrder {
  _id: string
  code: string
  supplierName: string
  status: PurchaseOrderRow['status']
  orderedAt: string | null
  approvedAt: string | null
  expectedAt: string | null
  receivedAt: string | null
  createdAt: string | null
  totalHalalas: number
  orderedQty: number
  receivedQty: number
  lineCount: number
  overdue: boolean
}

export interface DeliveryNetworkOrder {
  _id: string
  code: string
  memberName: string
  partName: string
  qty: number
  status: PartsNetworkOrderRow['status']
  trackingRef: string | null
  expectedAt: string | null
  shippedAt: string | null
  receivedAt: string | null
  createdAt: string | null
  overdue: boolean
}

export interface ProcurementDeliveries {
  asOf: string
  view: 'open' | 'all'
  counts: {
    awaitingApproval: number
    awaitingDelivery: number
    partiallyReceived: number
    received: number
    closed: number
    overdue: number
    noExpectedDate: number
  }
  orders: DeliveryOrder[]
  truncated: boolean
  networkIncluded: boolean
  networkOrders: DeliveryNetworkOrder[]
}

export interface ProcurementSummary {
  range: { from: string | null; to: string | null }
  timeZone: string
  committed: { orders: number; subtotalHalalas: number; taxHalalas: number; totalHalalas: number }
  draftsExcluded: { orders: number; totalHalalas: number }
  bySupplier: { supplierId: string | null; supplierName: string; orders: number; totalHalalas: number }[]
  byMonth: { month: string; orders: number; totalHalalas: number }[]
  leadTime: {
    samples: number
    avgMinutes: number | null
    receivedWithoutOrderDate: number
    bySupplier: {
      supplierId: string | null
      supplierName: string
      samples: number
      avgMinutes: number
      minMinutes: number
      maxMinutes: number
    }[]
  }
  networkIncluded: boolean
  network: {
    orders: number
    totalHalalas: number
    byMember: { memberId: string | null; memberName: string; orders: number; totalHalalas: number }[]
  } | null
  savingsTracked: boolean
}

export interface PriceCompareQuotation {
  _id: string
  code: string
  memberName: string
  unitPriceHalalas: number
  qtyAvailable: number
  leadTimeDays: number | null
  condition: PartsNetworkQuotationRow['condition']
  warrantyMonths: number | null
  status: PartsNetworkQuotationRow['status']
  coversQty: boolean
  lowest: boolean
}

export interface PriceCompareRequest {
  _id: string
  code: string
  partName: string
  partSku: string | null
  partNumber: string | null
  qty: number
  status: PartsNetworkRequestRow['status']
  urgency: PartsNetworkRequestRow['urgency']
  neededBy: string | null
  lastPurchasePriceHalalas: number | null
  lowestPendingHalalas: number | null
  highestPendingHalalas: number | null
  spreadHalalas: number | null
  quotations: PriceCompareQuotation[]
}

export interface PriceCompare {
  lastPurchasePriceIncluded: boolean
  /** Counted over every quoted request, not only the ones listed. */
  totals: { requests: number; quotations: number; pending: number }
  truncated: boolean
  requests: PriceCompareRequest[]
}

export interface AvailabilityRow {
  _id: string
  sku: string
  name: string
  branchId: string | null
  branchName: string | null
  zoneCode: string | null
  onHand: number
  reserved: number
  available: number
  reorderLevel: number
  stockStatus: 'out' | 'low' | 'ok'
  onOrderQty: number | null
  networkOfferCount: number | null
  networkOffers:
    | {
        quotationCode: string
        requestCode: string
        memberName: string
        qtyAvailable: number
        unitPriceHalalas: number
        leadTimeDays: number | null
        condition: string
      }[]
    | null
}

export interface PartsAvailability {
  onOrderTracked: boolean
  networkIncluded: boolean
  summary: { tracked: number; outOfStock: number; low: number; inStock: number; onOrder: number | null }
  page: { page: number; pageSize: number; total: number; totalPages: number }
  rows: AvailabilityRow[]
}

export type ReorderStanding = 'paused' | 'not_due' | 'covered' | 'due'

export interface ReorderStatusRow {
  _id: string
  _version: number
  partId: string
  partSku: string
  partName: string
  onHand: number
  reserved: number
  available: number
  partReorderLevel: number
  reorderPoint: number
  reorderQty: number
  preferredSupplierId: string | null
  preferredSupplierName: string | null
  preferredSupplierCode: string | null
  status: 'active' | 'paused'
  pausedAt: string | null
  standing: ReorderStanding
  coveredBy: string | null
  lastTriggeredAt: string | null
  lastRequisitionId: string | null
  lastRequisitionCode: string | null
  lastRequisitionStatus: string | null
  notes: string | null
}

export interface ReorderStatus {
  leadTime: { key: string; decision: string; configured: boolean; days: number | null }
  counts: { rules: number; active: number; paused: number; due: number; covered: number; notDue: number }
  rows: ReorderStatusRow[]
  truncated: boolean
}

export interface ReorderEvaluation {
  evaluatedAt: string
  rulesEvaluated: number
  created: {
    ruleId: string
    partSku: string
    requisitionId: string
    requisitionCode: string
    qty: number
    priceSource: 'last_purchase_order' | 'none'
  }[]
  covered: { ruleId: string; partSku: string; coveredBy: string }[]
  notDue: number
  paused: number
  leadTimeDays: number | null
}

export interface ProcurementInsightsApi {
  tasks(): Promise<ProcurementTasks>
  deliveries(view?: 'open' | 'all'): Promise<ProcurementDeliveries>
  summary(range?: { from?: string; to?: string }): Promise<ProcurementSummary>
  priceCompare(): Promise<PriceCompare>
  availability(query?: { q?: string; page?: number; pageSize?: number }): Promise<PartsAvailability>
  reorderStatus(): Promise<ReorderStatus>
  evaluateReorder(): Promise<ReorderEvaluation>
}

export function createProcurementInsightsApi(baseUrl: string): ProcurementInsightsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async tasks() {
      return request<ProcurementTasks>(`${root}/procurement/tasks`)
    },
    async deliveries(view = 'open') {
      return request<ProcurementDeliveries>(reportUrl(baseUrl, 'procurement/deliveries', { view }))
    },
    async summary(range = {}) {
      return request<ProcurementSummary>(
        reportUrl(baseUrl, 'procurement/reports/summary', { from: range.from, to: range.to }),
      )
    },
    async priceCompare() {
      return request<PriceCompare>(`${root}/procurement/reports/price-compare`)
    },
    async availability(query = {}) {
      return request<PartsAvailability>(
        reportUrl(baseUrl, 'inventory/reports/availability', {
          q: query.q,
          page: query.page === undefined ? undefined : String(query.page),
          pageSize: query.pageSize === undefined ? undefined : String(query.pageSize),
        }),
      )
    },
    async reorderStatus() {
      return request<ReorderStatus>(`${root}/procurement/reorder/status`)
    },
    async evaluateReorder() {
      return request<ReorderEvaluation>(`${root}/procurement/reorder/evaluate`, { method: 'POST', body: '{}' })
    },
  }
}

export const procurementInsights: ProcurementInsightsApi | null = API_URL ? createProcurementInsightsApi(API_URL) : null

/** Setting a dashboard widget's `enabled`/`position` (BLK-004). Not a plain
 *  field write on an existing row: the first toggle of a widget an org has
 *  never touched has no row yet, so this is a create-or-update
 *  (`PUT /dashboard-widgets/:widgetKey`, `server/src/routes/dashboard-widgets.ts`),
 *  gated on `dashboard:e` rather than the generic collection's `c`/`e` pair.
 *
 *  Live only, and `null` on the fixtures for the same reason `partsNetwork`
 *  is: there is no server here to upsert against, and faking the write would
 *  make the toggle look like it persisted when it did not. The Dashboard
 *  Widgets screen disables the toggle and says so, the same way `PartsNetwork.tsx`
 *  disables Accept when this is null rather than offering a button that
 *  cannot work. */
export interface DashboardWidgetsApi {
  setPref(widgetKey: string, body: { enabled: boolean; position: number }): Promise<DashboardWidgetPrefRow>
}

export function createDashboardWidgetsApi(baseUrl: string): DashboardWidgetsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async setPref(widgetKey, body) {
      return request(`${root}/dashboard-widgets/${encodeURIComponent(widgetKey)}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      })
    },
  }
}

export const dashboardWidgetsApi: DashboardWidgetsApi | null = API_URL ? createDashboardWidgetsApi(API_URL) : null

/* -------------------------------------------------------------- subscription */

/** The organization's current plan and its own subscription-change request
 *  history (BLK-013), live only. `Subscription.tsx` used to show a fabricated
 *  plan name, a fabricated billing amount and fabricated usage stats
 *  disclosed as "simulated demo data" but rendered either way (BLK-004), then
 *  — once nothing in this repository backed any of it — was converted to an
 *  honest gap state naming `subscription_requests` as its missing source.
 *
 *  There is no plan catalogue anywhere in the schema this reads from: no
 *  price list, no per-plan seat or storage limit, no billing-amount column.
 *  `plan` is the one real fact — `organizations.plan` — and `requests` is
 *  this org's own upgrade/downgrade filings against it, each with the
 *  `direction` the requester themselves characterized it as (there is no
 *  plan ranking to derive that from). No billing figure is invented to fill
 *  the gap the old fixture left. */
export interface SubscriptionRequestRow {
  id: string
  fromPlan: string
  toPlan: string
  direction: 'upgrade' | 'downgrade'
  reason: string | null
  status: 'pending' | 'approved' | 'rejected'
  reviewedAt: string | null
  effectiveAt: string | null
  createdAt: string
}

export interface SubscriptionOverview {
  plan: string
  requests: SubscriptionRequestRow[]
}

export interface SubscriptionApi {
  overview(): Promise<SubscriptionOverview>
  requestChange(input: {
    toPlan: string
    direction: 'upgrade' | 'downgrade'
    reason?: string
  }): Promise<SubscriptionRequestRow>
}

export function createSubscriptionApi(baseUrl: string): SubscriptionApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async overview() {
      return request<SubscriptionOverview>(`${root}/subscription`)
    },
    async requestChange(input) {
      return request<SubscriptionRequestRow>(`${root}/subscription/requests`, {
        method: 'POST',
        body: JSON.stringify(input),
      })
    },
  }
}

/** Null on the fixtures, and deliberately with no mock: an invented plan name
 *  or billing figure with nothing behind it is exactly what this screen used
 *  to show. */
export const subscriptionApi: SubscriptionApi | null = API_URL ? createSubscriptionApi(API_URL) : null

/* ------------------------------------------------------------ org settings */

/** The organization's own configuration (BLK-013 wave 2), live only. Each
 *  key's type, governing module and open decision is declared in
 *  `@salis/contract`'s `ORG_DECISIONS`; an unset key comes back
 *  `configured: false, value: null`, and a screen that depends on one says
 *  "not configured" and names the decision rather than assuming a value. */
export interface OrgDecisionRow {
  key: string
  module: string
  /** The `[D]` id in project-control/DECISIONS.md. */
  decision: string
  description: string
  configured: boolean
  value: unknown
  updatedAt: string | null
  version: number | null
}

export interface OrgDecisionsApi {
  list(): Promise<{ rows: OrgDecisionRow[] }>
  set(key: string, value: unknown): Promise<OrgDecisionRow>
}

export function createOrgDecisionsApi(baseUrl: string): OrgDecisionsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async list() {
      return request<{ rows: OrgDecisionRow[] }>(`${root}/org-decisions`)
    },
    async set(key, value) {
      return request<OrgDecisionRow>(`${root}/org-decisions/${encodeURIComponent(key)}`, {
        method: 'PUT',
        body: JSON.stringify({ value }),
      })
    },
  }
}

/** Null on the fixtures, with no mock: a configured value with no organization
 *  behind it is the invented business value this seam exists to refuse. */
export const orgDecisionsApi: OrgDecisionsApi | null = API_URL ? createOrgDecisionsApi(API_URL) : null

/* ---------------------------------------------- compliance reports (AF) */

/** The compliance registers' server-side aggregates (BLK-013 wave 2, pack AF),
 *  one per permission module: `compliance`, `quality`, `safety` and
 *  `accounting`. Every figure is a count or a sum over every record in scope,
 *  and "overdue", "next due" and "expiring" are derived from recorded dates on
 *  the server — so a screen shows these, never a tally of the page it holds. */
export interface ComplianceReportsApi {
  complianceSummary(): Promise<ComplianceSummary>
  qualitySummary(): Promise<QualitySummary>
  calibrationStatus(): Promise<CalibrationStatus>
  safetySummary(): Promise<SafetySummary>
  contractsSummary(): Promise<ContractsSummary>
}

export function createComplianceReportsApi(baseUrl: string): ComplianceReportsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async complianceSummary() {
      return request<ComplianceSummary>(`${root}/compliance/summary`)
    },
    async qualitySummary() {
      return request<QualitySummary>(`${root}/quality/summary`)
    },
    async calibrationStatus() {
      return request<CalibrationStatus>(`${root}/quality/calibration/status`)
    },
    async safetySummary() {
      return request<SafetySummary>(`${root}/safety/summary`)
    },
    async contractsSummary() {
      return request<ContractsSummary>(`${root}/contracts/summary`)
    },
  }
}

/** Null on the fixtures, with no mock: an overdue count or a next calibration
 *  date computed from a demo build's session rows would be presented as the
 *  organization's compliance position, which is the fabrication this seam
 *  refuses. The screens show the register and say the totals need the server. */
export const complianceReports: ComplianceReportsApi | null = API_URL
  ? createComplianceReportsApi(API_URL)
  : null


/** True when writes will actually persist. A screen can use it to explain why
 *  a save button is unavailable rather than letting the click fail. */
export const isLive: boolean = httpRepository !== null

export async function createRepository(): Promise<Repository> {
  return repository
}

export { DEFAULT_PAGE_SIZE }

/* ------------------------------------------ BLK-013 wave 2 — pack AA (Finance/BI)
 *
 * Period financial statements, budgets and BI aggregates. Live only, like
 * `financeReports`: each is a server computation over the posted ledger, and a
 * mock that invented one would be the fabrication these seams refuse. A screen
 * reads them when `isLive` and names the gap otherwise. */

/** How a report's period was resolved. `fiscal` when the organization has set
 *  `finance.fiscalYearStartMonth` (D-001), `calendar` when a year was asked
 *  for without it, `range` for explicit dates, `all` for no bound. */
export interface StatementPeriod {
  from: string | null
  to: string | null
  basis: 'all' | 'range' | 'fiscal' | 'calendar'
  year: number | null
  fiscalYearStartMonth: number | null
  fiscalYearDecision: string
  currentYear: number
}

/** `?year=` or `?from=&to=`; omit all three for all time. */
export interface PeriodQuery {
  from?: string
  to?: string
  year?: number
}

export interface LedgerAccount {
  code: string
  name: string
  type: string
  carriedHalalas: number
  openingHalalas: number
  debitHalalas: number
  creditHalalas: number
  movementHalalas: number
  closingHalalas: number
}

export interface LedgerClassTotals {
  carriedHalalas: number
  openingHalalas: number
  movementHalalas: number
  closingHalalas: number
}

export type LedgerClass = 'Assets' | 'Liabilities' | 'Equity' | 'Revenue' | 'Expense'

/** `GET /accounting/reports/statements`. */
export interface FinancialStatements {
  period: StatementPeriod
  carriedBalancesIncluded: boolean
  carriedHalalas: number
  accounts: LedgerAccount[]
  classes: Record<LedgerClass, LedgerClassTotals>
  unclassified: string[]
  balanceSheet: {
    asOf: string | null
    assetsHalalas: number
    liabilitiesHalalas: number
    equityHalalas: number
    unclosedEarningsHalalas: number
    liabilitiesEquityAndEarningsHalalas: number
    differenceHalalas: number
    balanced: boolean
  }
  profitAndLoss: { revenueHalalas: number; expenseHalalas: number; netIncomeHalalas: number }
  movementCheck: {
    assetsHalalas: number
    liabilitiesHalalas: number
    equityHalalas: number
    netIncomeHalalas: number
    differenceHalalas: number
    balanced: boolean
  }
  periodClosesTracked: boolean
}

export interface CashFlowLine {
  code: string
  name: string
  type: string
  inflowHalalas: number
  outflowHalalas: number
  netHalalas: number
  entryCount: number
}

/** `GET /accounting/reports/cash-flow` — direct method. */
export interface CashFlowReport {
  period: StatementPeriod
  method: 'direct'
  carriedBalancesIncluded: boolean
  cashAccounts: { code: string; name: string }[]
  byClass: { type: string; inflowHalalas: number; outflowHalalas: number; netHalalas: number }[]
  byAccount: CashFlowLine[]
  totals: { inflowHalalas: number; outflowHalalas: number; netHalalas: number }
  reconciliation: {
    openingCashHalalas: number
    closingCashHalalas: number
    changeHalalas: number
    netFlowHalalas: number
    differenceHalalas: number
    reconciled: boolean
  }
  activityClassificationTracked: boolean
}

export interface AccountActivityLine {
  accountCode: string
  entryCode: string
  entryDate: string
  ref: string | null
  narration: string | null
  debitHalalas: number
  creditHalalas: number
  balanceHalalas: number
}

/** `GET /accounting/reports/account-activity?type=`. */
export interface AccountActivityReport {
  period: StatementPeriod
  type: LedgerClass
  carriedBalancesIncluded: boolean
  accounts: LedgerAccount[]
  totals: { openingHalalas: number; debitHalalas: number; creditHalalas: number; closingHalalas: number }
  lines: AccountActivityLine[]
  truncated: boolean
  lineLimit: number
  partnerAccountsTracked: boolean
}

export interface FinanceStatementsApi {
  statements(query?: PeriodQuery): Promise<FinancialStatements>
  cashFlow(query?: PeriodQuery): Promise<CashFlowReport>
  accountActivity(type: LedgerClass, query?: PeriodQuery): Promise<AccountActivityReport>
}

function periodParams(query: PeriodQuery = {}): Record<string, string | undefined> {
  return {
    from: query.from,
    to: query.to,
    year: query.year === undefined ? undefined : String(query.year),
  }
}

export function createFinanceStatementsApi(baseUrl: string): FinanceStatementsApi {
  return {
    async statements(query = {}) {
      return request<FinancialStatements>(reportUrl(baseUrl, 'accounting/reports/statements', periodParams(query)))
    },
    async cashFlow(query = {}) {
      return request<CashFlowReport>(reportUrl(baseUrl, 'accounting/reports/cash-flow', periodParams(query)))
    },
    async accountActivity(type, query = {}) {
      return request<AccountActivityReport>(
        reportUrl(baseUrl, 'accounting/reports/account-activity', { ...periodParams(query), type }),
      )
    },
  }
}

export const financeStatements: FinanceStatementsApi | null = API_URL ? createFinanceStatementsApi(API_URL) : null

/* ----------------------------------------------------------------- budgets */

export type BudgetStatus = 'draft' | 'submitted' | 'approved' | 'closed'

export interface BudgetRow {
  id: string
  code: string
  accountCode: string
  accountName: string | null
  accountType: string | null
  periodStart: string
  periodEnd: string
  amountHalalas: number
  status: BudgetStatus
  notes: string | null
  submittedBy: string | null
  submittedAt: string | null
  approvedBy: string | null
  approvedAt: string | null
  closedBy: string | null
  closedAt: string | null
  version: number
  createdAt: string | null
  /** Posted movement on the account over the budget's own period. */
  actualHalalas?: number
  varianceHalalas?: number
}

/** `GET /budgets`. */
export interface BudgetList {
  period: StatementPeriod
  actualsScope: 'organization' | 'branch'
  rows: BudgetRow[]
  totals: {
    count: number
    byStatus: { status: string; count: number; amountHalalas: number }[]
    approvedBudgetHalalas: number
    approvedActualHalalas: number
  }
}

export interface BudgetCreateInput {
  accountCode: string
  periodStart: string
  periodEnd: string
  amountHalalas: number
  notes?: string
}

export interface BudgetsApi {
  list(query?: PeriodQuery): Promise<BudgetList>
  create(input: BudgetCreateInput): Promise<BudgetRow>
  update(id: string, patch: { amountHalalas?: number; notes?: string | null; version: number }): Promise<BudgetRow>
  transition(id: string, to: BudgetStatus, reason?: string): Promise<BudgetRow>
}

export function createBudgetsApi(baseUrl: string): BudgetsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async list(query = {}) {
      return request<BudgetList>(reportUrl(baseUrl, 'budgets', periodParams(query)))
    },
    async create(input) {
      return request<BudgetRow>(`${root}/budgets`, { method: 'POST', body: JSON.stringify(input) })
    },
    async update(id, patch) {
      return request<BudgetRow>(`${root}/budgets/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      })
    },
    async transition(id, to, reason) {
      return request<BudgetRow>(`${root}/budgets/${encodeURIComponent(id)}/transition`, {
        method: 'POST',
        body: JSON.stringify(reason ? { to, reason } : { to }),
      })
    },
  }
}

export const budgetsApi: BudgetsApi | null = API_URL ? createBudgetsApi(API_URL) : null

/* ---------------------------------------------------------- BI aggregates */

export interface BiMonth {
  month: string
  revenueHalalas: number
  expenseHalalas: number
  netIncomeHalalas: number
  invoiceCount: number
  invoicedHalalas: number
  jobsOpened: number
}

export interface BiBranch {
  branchId: string | null
  branchName: string | null
  revenueHalalas: number
  expenseHalalas: number
  netIncomeHalalas: number
}

/** `GET /bi/reports/overview`. */
export interface BiOverview {
  period: StatementPeriod
  ledger: { revenueHalalas: number; expenseHalalas: number; netIncomeHalalas: number }
  invoices: { count: number; invoicedHalalas: number; paidHalalas: number; outstandingHalalas: number }
  jobs: { opened: number; byStatus: { status: string; count: number }[] }
  customers: { total: number; addedInPeriod: number }
  appointments: { scheduledInPeriod: number }
  monthly: BiMonth[]
  byBranch: BiBranch[]
  completionDatesTracked: boolean
}

/** `GET /bi/reports/profit`. */
export interface ProfitReport {
  period: StatementPeriod
  revenueHalalas: number
  expenseHalalas: number
  netIncomeHalalas: number
  marginBps: number | null
  accounts: { code: string; name: string; type: string; amountHalalas: number; shareOfRevenueBps: number | null }[]
  byMonth: { month: string; revenueHalalas: number; expenseHalalas: number; netIncomeHalalas: number }[]
  byBranch: BiBranch[]
}

export interface HeatCell {
  weekday: number
  hour: number
  count: number
  invoicedHalalas?: number
}

export interface BranchMonthCell {
  branchId: string | null
  branchName: string | null
  month: string
  count: number
  invoicedHalalas?: number
}

/** `GET /bi/reports/heatmap`. */
export interface HeatmapReport {
  period: StatementPeriod
  timeZone: string
  timeZoneConfigured: boolean
  timeZoneDecision: string
  weekdayHour: { jobsOpened: HeatCell[]; invoicesRaised: HeatCell[] }
  branchMonth: { jobsOpened: BranchMonthCell[]; invoicesRaised: BranchMonthCell[] }
}

export interface KpiFigure {
  key: string
  unit: 'halalas' | 'count' | 'bps' | 'tenths'
  actual: number | null
  parts: Record<string, number>
  settingKey: string
  decision: string
  target: number | null
  targetConfigured: boolean
}

/** `GET /bi/reports/kpis?month=YYYY-MM`. */
export interface KpiReport {
  month: string
  period: { from: string; to: string }
  kpis: KpiFigure[]
}

export interface CustomerValueRow {
  customerId: string | null
  name: string
  invoiceCount: number
  invoicedHalalas: number
  paidHalalas: number
  jobCards: number
  firstInvoiceOn: string
  lastInvoiceOn: string
  lastInvoiceEverOn: string
  lapsing: boolean | null
}

/** `GET /crm/reports/customer-value`. */
export interface CustomerValueReport {
  period: StatementPeriod
  ltvModelled: boolean
  lapse: { days: number | null; configured: boolean; decision: string; cutoff: string | null }
  counted: {
    customers: number
    invoicedHalalas: number
    repeatCustomers: number
    topDecileCustomers: number
    topDecileInvoicedHalalas: number
    lapsing: number | null
  }
  rows: CustomerValueRow[]
  rowLimit: number
}

export interface BiReportsApi {
  overview(query?: PeriodQuery): Promise<BiOverview>
  profit(query?: PeriodQuery): Promise<ProfitReport>
  heatmap(query?: PeriodQuery): Promise<HeatmapReport>
  kpis(month?: string): Promise<KpiReport>
  customerValue(query?: PeriodQuery): Promise<CustomerValueReport>
}

export function createBiReportsApi(baseUrl: string): BiReportsApi {
  return {
    async overview(query = {}) {
      return request<BiOverview>(reportUrl(baseUrl, 'bi/reports/overview', periodParams(query)))
    },
    async profit(query = {}) {
      return request<ProfitReport>(reportUrl(baseUrl, 'bi/reports/profit', periodParams(query)))
    },
    async heatmap(query = {}) {
      return request<HeatmapReport>(reportUrl(baseUrl, 'bi/reports/heatmap', periodParams(query)))
    },
    async kpis(month) {
      return request<KpiReport>(reportUrl(baseUrl, 'bi/reports/kpis', { month }))
    },
    async customerValue(query = {}) {
      return request<CustomerValueReport>(reportUrl(baseUrl, 'crm/reports/customer-value', periodParams(query)))
    },
  }
}

export const biReports: BiReportsApi | null = API_URL ? createBiReportsApi(API_URL) : null

/* ------------------------------------------------------------------ portals */

/** The self-service portals' own data (BLK-013 wave 2, pack AE), live only.
 *  `server/src/routes/portal.ts` answers every call with the caller's own rows
 *  — the customer, technician or supplier the login *is* — narrowed by the
 *  database's `r_self` / `r_own` / `r_external` policies. Staff who can open a
 *  portal screen to preview it are refused 403 there: they have no rows of
 *  their own in a portal. */
export interface PortalPrefs {
  recorded: boolean
  phone?: string | null
  preferredLanguage: 'ar' | 'en' | null
  notifySms: boolean
  notifyEmail: boolean
  notifyWhatsapp: boolean
}

export interface PortalProfilePatch {
  phone?: string
  preferredLanguage?: 'ar' | 'en' | null
  notifySms?: boolean
  notifyEmail?: boolean
  notifyWhatsapp?: boolean
}

export interface CustomerPortalProfile {
  customer: { id: string; name: string; phone: string; email: string | null } | null
  prefs: PortalPrefs
}

export interface CustomerReminders {
  intervalDays: number | null
  /** The `[D]` id the interval records (project-control/DECISIONS.md). */
  decision: string
  mileageTracked: false
  appointments: Array<{ id: string; date: string; time: string; service: string | null; vehicle: string | null; plate: string | null; status: string }>
  vehicles: Array<{
    id: string
    plate: string
    makeModel: string
    lastServiceOn: string | null
    dueOn: string | null
    state: 'not_configured' | 'no_service_recorded' | 'overdue' | 'upcoming'
  }>
}

export interface PortalMessage {
  id: string
  feedbackId: string | null
  jobCardId: string | null
  jobCode: string | null
  authorKind: 'customer' | 'staff'
  authorName: string
  body: string
  createdAt: string | null
}

export interface CustomerSummary {
  counts: {
    activeJobs: number
    readyJobs: number
    estimatesAwaiting: number
    estimatesAwaitingHalalas: number
    invoicesOutstanding: number
    outstandingHalalas: number
    upcomingAppointments: number
  }
  jobs: Array<{ id: string; code: string; vehicle: string; status: string; stage: string; updatedAt: string | null }>
  nextAppointment: { date: string; time: string; service: string | null } | null
  latestReplies: PortalMessage[]
}

export interface CustomerReviews {
  reviews: Array<{ id: string; rating: number; comment: string | null; jobCardId: string | null; jobCode: string | null; vehicle: string | null; createdAt: string | null }>
  reviewable: Array<{ id: string; code: string; vehicle: string; status: string }>
}

export interface TechnicianParts {
  lines: Array<{
    source: 'estimate' | 'invoice'
    documentCode: string
    documentStatus: string
    jobId: string
    jobCode: string
    vehicle: string
    jobStatus: string
    description: string
    partSku: string | null
    qty: number
  }>
  networkRequests: Array<{ code: string; status: string; partName: string; partSku: string | null; qty: number; jobCode: string; vehicle: string }>
}

export interface TechnicianDocumentation {
  jobs: Array<{
    id: string
    code: string
    vehicle: string
    service: string
    status: string
    procedures: Array<{ id: string; code: string; title: string; titleAr: string | null; category: string | null; make: string | null; mins: number | null; steps: number | null; tsb: boolean; media: string | null }>
  }>
  procedureCount: number
}

export interface TechnicianSoftware {
  tools: Array<{ id: string; brand: string; tool: string; status: string; protocol: string | null; licence: string | null; expiresOn: string | null; expired: boolean | null; forMyJobs: string[] }>
}

export interface SupplierOverview {
  supplier: { id: string; code: string; name: string; nameAr: string | null; status: string } | null
  purchaseOrders: Array<{ id: string; code: string; status: string; totalHalalas: number; orderedAt: string | null; expectedAt: string | null; lines: number; qty: number; receivedQty: number }>
  ordersByStatus: Array<{ status: string; orders: number; totalHalalas: number }>
  openRequests: Array<{ id: string; code: string; partName: string; partNumber: string | null; qty: number; urgency: string; status: string; neededBy: string | null; addressedToYou: boolean }>
  quotations: Array<{ id: string; code: string; requestCode: string | null; partName: string | null; unitPriceHalalas: number; qtyAvailable: number; status: string; createdAt: string | null }>
}

export interface PortalApi {
  customerProfile(): Promise<CustomerPortalProfile>
  updateCustomerProfile(patch: PortalProfilePatch): Promise<CustomerPortalProfile>
  customerReminders(): Promise<CustomerReminders>
  customerSummary(): Promise<CustomerSummary>
  customerReviews(): Promise<CustomerReviews>
  createReview(body: { jobCardId: string; rating: number; comment?: string }): Promise<{ id: string }>
  customerMessages(): Promise<{ messages: PortalMessage[]; truncated: boolean }>
  sendMessage(body: { body: string; feedbackId?: string; jobCardId?: string }): Promise<PortalMessage>
  technicianParts(): Promise<TechnicianParts>
  technicianDocumentation(): Promise<TechnicianDocumentation>
  technicianSoftware(): Promise<TechnicianSoftware>
  supplierOverview(): Promise<SupplierOverview>
}

export function createPortalApi(baseUrl: string): PortalApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async customerProfile() {
      return request<CustomerPortalProfile>(`${root}/portal/customer/profile`)
    },
    async updateCustomerProfile(patch) {
      return request<CustomerPortalProfile>(`${root}/portal/customer/profile`, { method: 'PATCH', body: JSON.stringify(patch) })
    },
    async customerReminders() {
      return request<CustomerReminders>(`${root}/portal/customer/reminders`)
    },
    async customerSummary() {
      return request<CustomerSummary>(`${root}/portal/customer/summary`)
    },
    async customerReviews() {
      return request<CustomerReviews>(`${root}/portal/customer/reviews`)
    },
    async createReview(body) {
      return request<{ id: string }>(`${root}/portal/customer/reviews`, { method: 'POST', body: JSON.stringify(body) })
    },
    async customerMessages() {
      return request<{ messages: PortalMessage[]; truncated: boolean }>(`${root}/portal/customer/messages`)
    },
    async sendMessage(body) {
      return request<PortalMessage>(`${root}/portal/customer/messages`, { method: 'POST', body: JSON.stringify(body) })
    },
    async technicianParts() {
      return request<TechnicianParts>(`${root}/portal/technician/parts`)
    },
    async technicianDocumentation() {
      return request<TechnicianDocumentation>(`${root}/portal/technician/documentation`)
    },
    async technicianSoftware() {
      return request<TechnicianSoftware>(`${root}/portal/technician/software`)
    },
    async supplierOverview() {
      return request<SupplierOverview>(`${root}/portal/supplier/overview`)
    },
  }
}

/** Null on the fixtures, with no mock: a portal shows one real person's own
 *  records, and a fixture person's would be the fabrication the portal's
 *  row-level narrowing exists to rule out. */
export const portalApi: PortalApi | null = API_URL ? createPortalApi(API_URL) : null

/* ------------------------------------------ BLK-013 wave 2 — pack AH */

/* Administration & platform. Every accessor below is live-only (`null` on the
 * fixtures, with no mock): an organization profile, a platform tenant list, a
 * backup log, a template or a stored document invented for a demo build would
 * be presented as the organization's own, which is the fabrication this seam
 * refuses. */

/** The typed input the settings editor renders for one catalog key, derived
 *  server-side from the key's own schema (`describeOrgDecisionInput`). */
export type OrgDecisionInputSpec =
  | {
      kind: 'integer'
      min: number | null
      max: number | null
      unit: 'halalas' | 'bps' | 'tenths' | 'days' | 'minutes' | 'month' | 'count'
    }
  | { kind: 'text'; format: 'timeZone' | 'plain'; maxLength: number | null }
  | { kind: 'json' }

/** `GET /org-decisions` rows as the settings editor reads them: the catalog
 *  row plus whether this caller may edit it and how. */
export interface OrgDecisionEditorRow extends OrgDecisionRow {
  editable: boolean
  input: OrgDecisionInputSpec
}

export interface OrgDecisionsEditorApi {
  list(): Promise<{ rows: OrgDecisionEditorRow[] }>
  set(key: string, value: unknown): Promise<OrgDecisionEditorRow>
  /** Back to "not configured" — the only honest undo of a decision. */
  clear(key: string): Promise<OrgDecisionEditorRow>
}

export function createOrgDecisionsEditorApi(baseUrl: string): OrgDecisionsEditorApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async list() {
      return request<{ rows: OrgDecisionEditorRow[] }>(`${root}/org-decisions`)
    },
    async set(key, value) {
      return request<OrgDecisionEditorRow>(`${root}/org-decisions/${encodeURIComponent(key)}`, {
        method: 'PUT',
        body: JSON.stringify({ value }),
      })
    },
    async clear(key) {
      return request<OrgDecisionEditorRow>(`${root}/org-decisions/${encodeURIComponent(key)}`, { method: 'DELETE' })
    },
  }
}

export const orgDecisionsEditor: OrgDecisionsEditorApi | null = API_URL ? createOrgDecisionsEditorApi(API_URL) : null

/** The organization's own profile: `GET /organization` to read it, `PATCH
 *  /organization` (`admin:e`) to record its name and registration numbers. */
export interface OrganizationProfilePatch {
  name?: string
  nameAr?: string | null
  vatNumber?: string | null
  crNumber?: string | null
}

export interface OrganizationProfileApi {
  profile(): Promise<OrgTaxProfile>
  saveProfile(patch: OrganizationProfilePatch): Promise<OrgTaxProfile>
}

export function createOrganizationProfileApi(baseUrl: string): OrganizationProfileApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async profile() {
      return request<OrgTaxProfile>(`${root}/organization`)
    },
    async saveProfile(patch) {
      return request<OrgTaxProfile>(`${root}/organization`, { method: 'PATCH', body: JSON.stringify(patch) })
    },
  }
}

export const organizationProfile: OrganizationProfileApi | null = API_URL ? createOrganizationProfileApi(API_URL) : null

/* ---------------------------------------------- pricing read models (AJ) */

/** Pricing read models (BLK-013 wave 2, pack AJ;
 *  `server/src/routes/predictive.ts`). There is no trained model: each response
 *  names the deterministic method it ran (`method`) and echoes every
 *  organization setting it ran on with its `[D]` decision, so a screen can
 *  state the method and say "not configured" instead of guessing. Live only —
 *  a suggestion computed from fixtures would be the invention these screens
 *  exist to avoid. (Forecasting and recommendation are batch 8's.) */
export interface PredictiveSetting<V = unknown> {
  key: string
  decision: string
  configured: boolean
  value: V | null
}

export interface PredictivePage<T> {
  page: { page: number; pageSize: number; total: number; totalPages: number }
  rows: T[]
}

export interface PricingRow {
  _id: string
  sku: string
  name: string
  version: number
  priceHalalas: number
  costHalalas: number | null
  marginBps: number | null
  invoiced: {
    lines: number
    qty: number
    minUnitPriceHalalas: number | null
    maxUnitPriceHalalas: number | null
    lastUnitPriceHalalas: number | null
    lastInvoicedAt: string | null
  }
  position: 'below' | 'within' | 'above' | null
  suggestedPriceHalalas: number | null
}

export interface PricingReport extends PredictivePage<PricingRow> {
  method: string
  costVisible: boolean
  bandConfigured: boolean
  invertedBand: boolean
  settings: { min: PredictiveSetting<number>; max: PredictiveSetting<number> }
  summary: {
    parts: number
    costRecorded: number | null
    invoicedParts: number
    below: number | null
    within: number | null
    above: number | null
  }
  mayChangePrice: boolean
}

export interface PriceHistory {
  part: { _id: string; sku: string; name: string; priceHalalas: number }
  invoicesVisible: boolean
  total: number
  history: { invoiceCode: string | null; status: string; at: string | null; qty: number; unitPriceHalalas: number }[]
}

export interface PredictiveApi {
  pricing(query?: { q?: string; page?: number; pageSize?: number; position?: string }): Promise<PricingReport>
  priceHistory(partId: string): Promise<PriceHistory>
}

function predictivePageQuery(query: { q?: string; page?: number; pageSize?: number } = {}) {
  return {
    q: query.q,
    page: query.page === undefined ? undefined : String(query.page),
    pageSize: query.pageSize === undefined ? undefined : String(query.pageSize),
  }
}

export function createPredictiveApi(baseUrl: string): PredictiveApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async pricing(query = {}) {
      return request<PricingReport>(
        reportUrl(baseUrl, 'predictive/pricing', { ...predictivePageQuery(query), position: query.position }),
      )
    },
    async priceHistory(partId) {
      return request<PriceHistory>(`${root}/predictive/pricing/${encodeURIComponent(partId)}/history`)
    },
  }
}

/** Null on the fixtures, with no mock: see the interface comment above. */
export const predictiveApi: PredictiveApi | null = API_URL ? createPredictiveApi(API_URL) : null


// ── BLK-013 wave 2 · pack AH1 ──
/* Customer app (wallet, inbox, marketplace), restore-drill results and bulk
 * CSV import. Every accessor below is live only and `null` on the fixtures,
 * with no mock, for the reason each says: a saved card, a notification, a
 * catalogue price, a drill result or an import result invented locally would
 * be the fabrication BLK-013 exists to remove. */

/* The wire shapes, transcribed from `packages/contract/src/entities/
 * {payment-token,customer-app,data-import}.ts` because the app deliberately
 * does not depend on `@salis/contract` (see `useCollection.ts`'s
 * `MAX_PAGE_SIZE`). `tests/unit/customer-app-contract-parity.test.ts` imports
 * the contract and asserts the import columns agree, so the copy cannot drift
 * silently. */

/** A saved payment method. The provider's token reference is never served to
 *  the device; `brand`/`last4` are as the tokeniser reported them. */
export interface PaymentMethodView {
  id: string
  provider: string
  brand: string | null
  last4: string | null
  label: string | null
  status: 'active' | 'removed'
  /** True when the reference came from the mock tokeniser. */
  mock: boolean
  createdAt: string
}

export interface CustomerNotificationView {
  id: string
  category: 'service' | 'estimate' | 'invoice' | 'appointment' | 'message'
  title: string
  body: string
  link: string | null
  read: boolean
  readAt: string | null
  createdAt: string
}

export interface MarketplaceItem {
  id: string
  kind: 'service' | 'package' | 'part'
  name: string
  nameAr: string | null
  category: string | null
  description: string | null
  /** Null for a service: `services` carries no price. */
  priceHalalas: number | null
  /** Null for anything that is not a part. */
  inStock: boolean | null
}

export interface BackupDrillView {
  id: string
  drilledAt: string
  performedBy: string
  performedByName: string | null
  backupLabel: string
  restoreTarget: string
  durationSeconds: number
  rowsVerified: number
  outcome: 'pass' | 'fail'
  notes: string | null
  createdAt: string
}

export interface BackupDrillInput {
  drilledAt: string
  backupLabel: string
  restoreTarget: string
  durationSeconds: number
  rowsVerified: number
  outcome: 'pass' | 'fail'
  notes?: string
}

export type ImportEntityKey = 'customers' | 'vehicles' | 'parts'

/** The columns each entity's import accepts — the contract create schema's
 *  field names, not the export's presented keys (`IMPORT_SPECS`). */
export const IMPORT_COLUMNS: Readonly<Record<ImportEntityKey, readonly string[]>> = {
  customers: ['name', 'phone', 'email', 'type', 'notes'],
  vehicles: ['plate', 'makeModel', 'customerId', 'ownerName', 'vin', 'mileageKm', 'status'],
  parts: ['name', 'sku', 'priceHalalas', 'costHalalas', 'reorderLevel', 'backorderable', 'openingStock'],
}

/** `IMPORT_MAX_ROWS` in the contract. */
export const IMPORT_ROW_LIMIT = 1000

export interface ImportRowErrorView {
  line: number
  column: string | null
  message: string
}

export interface ImportResultView {
  entity: ImportEntityKey
  dryRun: boolean
  rows: number
  valid: number
  created: number
  errors: ImportRowErrorView[]
}

/** `GET /customer-app/wallet`. `balanceTracked` is false because no stored
 *  value, top-up or ledger exists anywhere in this schema — a screen names the
 *  balance as absent rather than showing a zero. */
export interface WalletOverview {
  methods: PaymentMethodView[]
  tokeniser: {
    id: string
    configured: boolean
    requires: string[]
    state: string
    dependency: string
    transport: string
  }
  balanceTracked: false
}

export interface CustomerWalletApi {
  overview(): Promise<WalletOverview>
  /** Attach the session token a provider's hosted field returned. Never a card
   *  number — the server refuses one by name. */
  attach(input: { sessionToken: string; label?: string }): Promise<PaymentMethodView>
  remove(id: string): Promise<PaymentMethodView & { providerDetached: boolean }>
}

export function createCustomerWalletApi(baseUrl: string): CustomerWalletApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async overview() {
      return request<WalletOverview>(`${root}/customer-app/wallet`)
    },
    async attach(input) {
      return request<PaymentMethodView>(`${root}/customer-app/wallet/tokens`, {
        method: 'POST',
        body: JSON.stringify(input),
      })
    },
    async remove(id) {
      return request<PaymentMethodView & { providerDetached: boolean }>(
        `${root}/customer-app/wallet/tokens/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
      )
    },
  }
}

export const customerWalletApi: CustomerWalletApi | null = API_URL ? createCustomerWalletApi(API_URL) : null

/** `GET /customer-app/notifications` — the customer's own inbox, with totals
 *  counted by the server over the whole inbox (§A10). `pushDelivery` is false:
 *  no push transport exists, so the in-app inbox is the only delivery. */
export interface CustomerInbox {
  notifications: CustomerNotificationView[]
  total: number
  unread: number
  pushDelivery: false
}

export interface CustomerInboxApi {
  list(): Promise<CustomerInbox>
  markRead(id: string): Promise<CustomerNotificationView>
  markAllRead(): Promise<{ updated: number }>
}

export function createCustomerInboxApi(baseUrl: string): CustomerInboxApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async list() {
      return request<CustomerInbox>(`${root}/customer-app/notifications`)
    },
    async markRead(id) {
      return request<CustomerNotificationView>(
        `${root}/customer-app/notifications/${encodeURIComponent(id)}/read`,
        { method: 'POST' },
      )
    },
    async markAllRead() {
      return request<{ updated: number }>(`${root}/customer-app/notifications/read-all`, { method: 'POST' })
    },
  }
}

export const customerInboxApi: CustomerInboxApi | null = API_URL ? createCustomerInboxApi(API_URL) : null

/** `GET /customer-app/marketplace` — real catalogue rows: the workshop's
 *  services (no price column exists for them) and the parts and packages staff
 *  flagged customer-visible. `checkout` is false: nothing takes an order or a
 *  payment. */
export interface MarketplaceCatalogue {
  items: MarketplaceItem[]
  checkout: false
}

export interface MarketplaceApi {
  catalogue(): Promise<MarketplaceCatalogue>
}

export function createMarketplaceApi(baseUrl: string): MarketplaceApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async catalogue() {
      return request<MarketplaceCatalogue>(`${root}/customer-app/marketplace`)
    },
  }
}

export const marketplaceApi: MarketplaceApi | null = API_URL ? createMarketplaceApi(API_URL) : null

/** `GET /backup/drills` — recorded restore drills (`docs/BACKUP_RESTORE.md`
 *  §4). `releaseBlocker` is true until a passing drill is recorded; schedule
 *  and size are untracked because no backup subsystem exists in this system. */
export interface BackupDrills {
  drills: BackupDrillView[]
  latest: BackupDrillView | null
  lastPass: BackupDrillView | null
  releaseBlocker: boolean
  scheduleTracked: false
  sizeTracked: false
}

export interface BackupDrillsApi {
  list(): Promise<BackupDrills>
  record(input: BackupDrillInput): Promise<BackupDrillView>
}

export function createBackupDrillsApi(baseUrl: string): BackupDrillsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async list() {
      return request<BackupDrills>(`${root}/backup/drills`)
    },
    async record(input) {
      return request<BackupDrillView>(`${root}/backup/drills`, {
        method: 'POST',
        body: JSON.stringify(input),
      })
    },
  }
}

export const backupDrillsApi: BackupDrillsApi | null = API_URL ? createBackupDrillsApi(API_URL) : null

/** The export path each importable entity already has (`GET /{path}/export`,
 *  gated on the `x` grant and audited server-side). */
export const IMPORT_EXPORT_PATHS: Readonly<Record<ImportEntityKey, string>> = {
  customers: 'customers',
  vehicles: 'vehicles',
  parts: 'inventory',
}

export interface DataTransferApi {
  /** `POST /data-import/:entity`. A dry run writes nothing; a real run is
   *  all-or-nothing and refuses (422) if any row has an error. */
  importCsv(entity: ImportEntityKey, csv: string, dryRun: boolean): Promise<ImportResultView>
  /** The CSV text of an existing export, for the browser to save. */
  exportCsv(entity: ImportEntityKey): Promise<string>
}

export function createDataTransferApi(baseUrl: string): DataTransferApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async importCsv(entity, csv, dryRun) {
      return request<ImportResultView>(
        `${root}/data-import/${encodeURIComponent(entity)}?dryRun=${dryRun ? 'true' : 'false'}`,
        { method: 'POST', body: JSON.stringify({ csv }) },
      )
    },
    async exportCsv(entity) {
      /* Text, not JSON, so this cannot go through `request()`; the token and
       * the error envelope are handled the same way it would. */
      const headers = new Headers({ accept: 'text/csv' })
      const token = accessToken()
      if (token) headers.set('authorization', `Bearer ${token}`)
      let response: Response
      try {
        response = await fetch(`${root}/${IMPORT_EXPORT_PATHS[entity]}/export`, { headers, credentials: 'include' })
      } catch {
        throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
      }
      const text = await response.text()
      if (!response.ok) {
        let message = `Export failed with status ${response.status}.`
        try {
          message = (JSON.parse(text) as ErrorBody).error?.message ?? message
        } catch {
          /* Not an envelope; keep the status line. */
        }
        throw new RepositoryError(response.status === 403 ? 'forbidden' : 'internal', message, {
          status: response.status,
        })
      }
      return text
    },
  }
}

export const dataTransferApi: DataTransferApi | null = API_URL ? createDataTransferApi(API_URL) : null

// ── BLK-013 wave 2 · pack AG ──
/* CRM / loyalty: the loyalty ledger and its program, referrals, marketing
 * automation, appointment reminders and chat. Every accessor below is live
 * only and `null` on the fixtures, deliberately with no mock: a points balance,
 * a referral count or a "message sent" invented locally is exactly the
 * fabrication these screens used to be. Each screen explains the missing API
 * instead. The server files are named on each block. */

/** What the screens say about the SMS/WhatsApp transport. `mock` means every
 *  dispatch is simulated; `configured` is false in every deployment today. */
export interface MessagingState {
  transport: string
  configured: boolean
  mock: boolean
  requires: readonly string[]
}

/* ------------------------------------------- loyalty (server/src/routes/loyalty.ts) */

export type LoyaltyEntryKind = 'earn' | 'redeem' | 'reversal' | 'adjust'

export interface LoyaltyTierRow {
  id: string
  name: string
  minLifetimePoints: number
}

export interface LoyaltySettingsView {
  configured: boolean
  /** Halalas of paid spend that earn one point; null until configured. */
  earnHalalasPerPoint: number | null
  tiers: LoyaltyTierRow[]
  updatedAt: string | null
}

/** Whole-program totals over every entry (§A10). `expiryTracked` is false:
 *  nothing records an expiry policy, so no "expiring soon" figure exists. */
export interface LoyaltySummary {
  members: number
  entries: number
  outstandingPoints: number
  earnedPoints: number
  redeemedPoints: number
  reversals: number
  adjustedPoints: number
  expiryTracked: boolean
}

export interface LoyaltyMemberRow {
  customerId: string
  name: string
  phone: string
  balance: number
  lifetime: number
  entries: number
  tier: string | null
  lastEntryAt: string | null
}

export interface LoyaltyEntryRow {
  id: string
  kind: LoyaltyEntryKind
  points: number
  source: 'invoice' | 'referral' | 'staff'
  spendHalalas: number | null
  invoiceId: string | null
  invoiceCode?: string | null
  reversesEntryId: string | null
  reversedByEntryId?: string | null
  note: string | null
  createdAt: string
  createdBy: string | null
}

export interface LoyaltyTierReach {
  tier: { name: string; minLifetimePoints: number } | null
  nextTier: { name: string; minLifetimePoints: number; pointsToGo: number } | null
}

export interface LoyaltyEarnableInvoice {
  id: string
  code: string
  status: string
  paidHalalas: number
  /** What the server would award right now; null with no program configured. */
  points: number | null
}

export interface LoyaltyCustomerLedger extends LoyaltyTierReach {
  customer: { id: string; name: string; phone: string }
  balance: number
  lifetime: number
  entryCount: number
  entries: LoyaltyEntryRow[]
  earnableInvoices: LoyaltyEarnableInvoice[]
}

export type LoyaltyEntryInput =
  | { kind: 'earn'; invoiceId: string; note?: string }
  | { kind: 'redeem'; points: number; note?: string }
  | { kind: 'adjust'; points: number; note: string }

export interface LoyaltyWriteResult {
  entry: LoyaltyEntryRow
  balance: number
}

export interface LoyaltyApi {
  settings(): Promise<LoyaltySettingsView>
  saveSettings(input: { earnHalalasPerPoint: number; tiers: { name: string; minLifetimePoints: number }[] }): Promise<LoyaltySettingsView>
  summary(): Promise<LoyaltySummary>
  members(q?: string): Promise<{ total: number; limit: number; rows: LoyaltyMemberRow[] }>
  customerLedger(customerId: string): Promise<LoyaltyCustomerLedger>
  addEntry(customerId: string, input: LoyaltyEntryInput): Promise<LoyaltyWriteResult>
  reverse(entryId: string, note?: string): Promise<LoyaltyWriteResult>
}

export function createLoyaltyApi(baseUrl: string): LoyaltyApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async settings() {
      return request<LoyaltySettingsView>(`${root}/crm/loyalty/settings`)
    },
    async saveSettings(input) {
      return request<LoyaltySettingsView>(`${root}/crm/loyalty/settings`, { method: 'PUT', body: JSON.stringify(input) })
    },
    async summary() {
      return request<LoyaltySummary>(`${root}/crm/loyalty/summary`)
    },
    async members(q) {
      const query = q ? `?q=${encodeURIComponent(q)}` : ''
      return request<{ total: number; limit: number; rows: LoyaltyMemberRow[] }>(`${root}/crm/loyalty/members${query}`)
    },
    async customerLedger(customerId) {
      return request<LoyaltyCustomerLedger>(`${root}/crm/loyalty/customers/${encodeURIComponent(customerId)}`)
    },
    async addEntry(customerId, input) {
      return request<LoyaltyWriteResult>(`${root}/crm/loyalty/customers/${encodeURIComponent(customerId)}/entries`, {
        method: 'POST',
        body: JSON.stringify(input),
      })
    },
    async reverse(entryId, note) {
      return request<LoyaltyWriteResult>(`${root}/crm/loyalty/entries/${encodeURIComponent(entryId)}/reverse`, {
        method: 'POST',
        body: JSON.stringify(note ? { note } : {}),
      })
    },
  }
}

export const loyaltyApi: LoyaltyApi | null = API_URL ? createLoyaltyApi(API_URL) : null

/* --------------------------------------- referrals (server/src/routes/referrals.ts) */

export interface ReferralSummary {
  codes: number
  referrals: number
  pending: number
  rewarded: number
  cancelled: number
  rewardPoints: number
  rewardsReversed: number
  /** False: nothing records a conversion beyond the referral itself. */
  conversionTracked: boolean
}

export interface ReferralCodeRow {
  id: string
  code: string
  customerId: string
  customerName: string | null
  referrals: number
  createdAt: string
}

export interface ReferralRow {
  id: string
  status: 'pending' | 'rewarded' | 'cancelled'
  code: string
  referrerCustomerId: string
  referrerName: string | null
  referredCustomerId: string
  referredName: string | null
  rewardEntryId: string | null
  rewardPoints: number | null
  rewardReversed: boolean
  rewardedAt: string | null
  createdAt: string
}

export interface ReferralOverview {
  summary: ReferralSummary
  limit: number
  codes: ReferralCodeRow[]
  referrals: ReferralRow[]
}

export interface ReferralsApi {
  overview(): Promise<ReferralOverview>
  issueCode(customerId: string): Promise<ReferralCodeRow>
  record(input: { code: string; referredCustomerId: string }): Promise<unknown>
  reward(referralId: string, points: number): Promise<unknown>
  cancel(referralId: string): Promise<unknown>
}

export function createReferralsApi(baseUrl: string): ReferralsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async overview() {
      return request<ReferralOverview>(`${root}/crm/referrals`)
    },
    async issueCode(customerId) {
      return request<ReferralCodeRow>(`${root}/crm/referrals/codes`, { method: 'POST', body: JSON.stringify({ customerId }) })
    },
    async record(input) {
      return request(`${root}/crm/referrals`, { method: 'POST', body: JSON.stringify(input) })
    },
    async reward(referralId, points) {
      return request(`${root}/crm/referrals/${encodeURIComponent(referralId)}/reward`, {
        method: 'POST',
        body: JSON.stringify({ points }),
      })
    },
    async cancel(referralId) {
      return request(`${root}/crm/referrals/${encodeURIComponent(referralId)}/cancel`, { method: 'POST' })
    },
  }
}

export const referralsApi: ReferralsApi | null = API_URL ? createReferralsApi(API_URL) : null

/* ------------------------ marketing automation (server/src/routes/marketing-automation.ts) */

export type AutomationTriggerId = 'service_due' | 'after_visit' | 'birthday' | 'inactive_days'
export type AutomationChannel = 'sms' | 'whatsapp'

export interface AutomationRuleRow {
  id: string
  name: string
  trigger: AutomationTriggerId
  triggerDays: number | null
  channel: AutomationChannel
  template: string
  enabled: boolean
  version: number
  createdAt: string
  updatedAt: string
  runs: number
  lastRunStatus: string | null
  lastRunAt: string | null
}

/** One run. No status is ever `delivered`: `sent_mock` is a simulation and
 *  `accepted` means a provider took the request. */
export interface AutomationRunRow {
  id: string
  ruleId: string
  status: 'sent_mock' | 'accepted' | 'refused_unconfigured' | 'failed' | 'no_audience' | 'unsupported_trigger'
  matched: number
  dispatched: number
  mock: boolean
  detail: string | null
  createdAt: string
  createdBy: string | null
}

export interface AutomationOverview {
  messaging: MessagingState
  /** False: nothing runs a rule on a timer in this deployment. */
  scheduler: boolean
  rules: AutomationRuleRow[]
}

export interface AutomationRuleInput {
  name: string
  trigger: AutomationTriggerId
  triggerDays: number | null
  channel: AutomationChannel
  template: string
}

export interface AutomationApi {
  rules(): Promise<AutomationOverview>
  runs(ruleId?: string): Promise<{ rows: AutomationRunRow[] }>
  create(input: AutomationRuleInput): Promise<AutomationRuleRow>
  setEnabled(ruleId: string, enabled: boolean): Promise<AutomationRuleRow>
  run(ruleId: string): Promise<AutomationRunRow>
}

export function createAutomationApi(baseUrl: string): AutomationApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async rules() {
      return request<AutomationOverview>(`${root}/crm/automation/rules`)
    },
    async runs(ruleId) {
      const query = ruleId ? `?ruleId=${encodeURIComponent(ruleId)}` : ''
      return request<{ rows: AutomationRunRow[] }>(`${root}/crm/automation/runs${query}`)
    },
    async create(input) {
      return request<AutomationRuleRow>(`${root}/crm/automation/rules`, { method: 'POST', body: JSON.stringify(input) })
    },
    async setEnabled(ruleId, enabled) {
      return request<AutomationRuleRow>(`${root}/crm/automation/rules/${encodeURIComponent(ruleId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled }),
      })
    },
    async run(ruleId) {
      return request<AutomationRunRow>(`${root}/crm/automation/rules/${encodeURIComponent(ruleId)}/run`, { method: 'POST' })
    },
  }
}

export const automationApi: AutomationApi | null = API_URL ? createAutomationApi(API_URL) : null

/* ---------------------- appointment reminders (server/src/routes/appointment-reminders.ts) */

export type ReminderStatusId = 'queued' | 'sent_mock' | 'accepted' | 'refused_unconfigured' | 'failed'

export interface ReminderRow {
  id: string
  appointmentId: string
  customerId: string
  customerName: string | null
  channel: AutomationChannel
  offsetMinutes: number
  sendAt: string
  /** Queued and past its send time. Nothing sends it on its own. */
  due: boolean
  status: ReminderStatusId
  attempts: number
  lastAttemptAt: string | null
  mock: boolean | null
  detail: string | null
  createdAt: string
  appointment: { date: string; time: string; service: string; plate: string; startsAt: string }
}

export interface ReminderSummary {
  total: number
  queued: number
  due: number
  sentMock: number
  accepted: number
  refusedUnconfigured: number
  failed: number
  /** Both false: nothing observes a delivery or records a no-show against a reminder. */
  deliveryTracked: boolean
  noShowTracked: boolean
}

export interface ReminderOverview {
  messaging: MessagingState
  scheduler: boolean
  summary: ReminderSummary
  limit: number
  rows: ReminderRow[]
}

export interface RemindersApi {
  list(): Promise<ReminderOverview>
  schedule(appointmentId: string, input: { channel: AutomationChannel; offsetMinutes: number }): Promise<unknown>
  send(reminderId: string): Promise<unknown>
}

export function createRemindersApi(baseUrl: string): RemindersApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async list() {
      return request<ReminderOverview>(`${root}/appointment-reminders`)
    },
    async schedule(appointmentId, input) {
      return request(`${root}/appointments/${encodeURIComponent(appointmentId)}/reminders`, {
        method: 'POST',
        body: JSON.stringify(input),
      })
    },
    async send(reminderId) {
      return request(`${root}/appointment-reminders/${encodeURIComponent(reminderId)}/send`, { method: 'POST' })
    },
  }
}

export const remindersApi: RemindersApi | null = API_URL ? createRemindersApi(API_URL) : null

/* ----------------------------------------------------- chat (server/src/routes/chat.ts) */

export interface ChatThreadRow {
  id: string
  customerId: string
  customerName: string | null
  subject: string
  status: 'open' | 'closed'
  messages: number
  lastMessageAt: string | null
  createdAt: string
}

export interface ChatMessageRow {
  id: string
  threadId: string
  authorUserId: string
  authorName: string
  authorRole: string
  body: string
  createdAt: string
}

export interface ChatThreadDetail {
  id: string
  customerId: string
  customerName: string | null
  subject: string
  status: 'open' | 'closed'
  lastMessageAt: string | null
  createdAt: string
  version: number
  messages: ChatMessageRow[]
}

export interface ChatThreadList {
  /** False: there is no push channel, so the screen polls. */
  realtime: boolean
  /** False: the customer role holds no create grant, so every message is staff-authored. */
  customerCanPost: boolean
  summary: { open: number; closed: number }
  limit: number
  rows: ChatThreadRow[]
}

export interface ChatApi {
  threads(): Promise<ChatThreadList>
  thread(threadId: string): Promise<ChatThreadDetail>
  open(input: { customerId: string; subject: string; body: string }): Promise<ChatThreadDetail>
  reply(threadId: string, body: string): Promise<ChatMessageRow>
  setStatus(threadId: string, status: 'open' | 'closed'): Promise<ChatThreadDetail>
}

export function createChatApi(baseUrl: string): ChatApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async threads() {
      return request<ChatThreadList>(`${root}/support/chat/threads`)
    },
    async thread(threadId) {
      return request<ChatThreadDetail>(`${root}/support/chat/threads/${encodeURIComponent(threadId)}`)
    },
    async open(input) {
      return request<ChatThreadDetail>(`${root}/support/chat/threads`, { method: 'POST', body: JSON.stringify(input) })
    },
    async reply(threadId, body) {
      return request<ChatMessageRow>(`${root}/support/chat/threads/${encodeURIComponent(threadId)}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      })
    },
    async setStatus(threadId, status) {
      return request<ChatThreadDetail>(`${root}/support/chat/threads/${encodeURIComponent(threadId)}/status`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      })
    },
  }
}

export const chatApi: ChatApi | null = API_URL ? createChatApi(API_URL) : null

// ── BLK-013 wave 2 · pack AD ──
/* Workshop ops B: VIN Decoder, Vehicle Health Monitoring, Diagnostics & OBD
 * Hub, Towing (Assistance + Services), Video Estimates, OEM Software
 * Subscriptions and Routing Optimizer. The collections above are generic; the
 * aggregates and actions below are live-only, `null` on a fixture build, for
 * the reason every sibling above gives: a count over the whole tenant, a
 * decode log entry or an uploaded clip invented locally would be the
 * fabrication this seam refuses. */

/** `oemTools` plus the subscription terms `drizzle/0043` added. Null is "not
 *  recorded", never zero; the design fixture carries none of them. */
export type OemToolRow = WithMeta<(typeof T.OEM_TOOLS)[number]> & {
  seats?: number | null
  seatsInUse?: number | null
  annualCostHalalas?: number | null
  subscriptionStatus?: 'active' | 'trial' | 'expired' | 'cancelled' | null
  renewsOn?: string | null
}

/** One logged VIN decode (`GET /vin/decodes`). */
export interface VinDecodeRow extends EntityMeta {
  vin: string
  wmi: string
  valid: boolean
  matched: boolean
  manufacturer: string | null
  make: string | null
  country: string | null
  modelYear: number | null
  checkDigit: 'valid' | 'invalid' | 'not_applicable'
  vehicleId: string | null
  savedAt: string | null
  decodedAt: string
}

export interface VinDecodeSummary {
  total: number
  today: number
  matched: number
  unmatched: number
  invalid: number
  saved: number
}

/** What the server's offline decoder (`decodeVin` in `@salis/contract`)
 *  returned. The VDS is raw by design — no model name is invented from it. */
export interface VinDecodeResult {
  vin: string
  valid: boolean
  problems: ('length' | 'characters')[]
  wmi: string
  vds: string
  vis: string
  region: string | null
  country: string | null
  manufacturer: string | null
  make: string | null
  matched: boolean
  checkDigit: { required: boolean; status: 'valid' | 'invalid' | 'not_applicable'; expected: string | null; actual: string | null }
  modelYear: number | null
  modelYearCandidates: number[]
  modelYearBasis: 'position_7_rule' | 'latest_plausible' | 'none'
  plantCode: string | null
  serial: string | null
}

export interface VinApi {
  decode(vin: string): Promise<{ log: VinDecodeRow; decode: VinDecodeResult }>
  summary(): Promise<VinDecodeSummary>
  saveToVehicle(decodeId: string, vehicleId: string): Promise<{ log: VinDecodeRow }>
}

export function createVinApi(baseUrl: string): VinApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async decode(vin) {
      return request(`${root}/vin/decode`, { method: 'POST', body: JSON.stringify({ vin }) })
    },
    async summary() {
      return request<VinDecodeSummary>(`${root}/vin/decodes/summary`)
    },
    async saveToVehicle(decodeId, vehicleId) {
      return request(`${root}/vin/decodes/${encodeURIComponent(decodeId)}/save-to-vehicle`, {
        method: 'POST',
        body: JSON.stringify({ vehicleId }),
      })
    },
  }
}

export const vinApi: VinApi | null = API_URL ? createVinApi(API_URL) : null

/** `POST /appointments/:id/job-card` (DF-007): a kept booking becomes a job
 *  card. The server copies the customer, the vehicle and the booked
 *  technician from the appointment and marks it completed; only the job-card
 *  service (an enum the free-text booking label cannot be mapped to), the
 *  priority and the complaint come from the caller. Answers the job card as
 *  `GET /jobs` presents it. */
export interface AppointmentsApi {
  openJobCard(
    appointmentId: string,
    body: { service: string; priority?: string; complaint?: string },
  ): Promise<JobCardRowLike>
}

/** The job card row as `GET /jobs` presents it — enough of it to land on the
 *  record (`id` is the human code the detail route takes). */
export interface JobCardRowLike extends EntityMeta {
  id: string
  cust: string
  veh: string
}

export function createAppointmentsApi(baseUrl: string): AppointmentsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async openJobCard(appointmentId, body) {
      return request<JobCardRowLike>(
        `${root}/appointments/${encodeURIComponent(appointmentId)}/job-card`,
        { method: 'POST', body: JSON.stringify(body) },
      )
    },
  }
}

export const appointmentsApi: AppointmentsApi | null = API_URL ? createAppointmentsApi(API_URL) : null

/* ------------------------------------------------------- public plane */

/** A listed garage branch, as `GET /public/garages` presents it — the shop
 *  front only. `garageId` is what registration takes. */
export interface PublicGarage {
  garageId: string
  branchId: string
  name: string
  nameAr: string | null
  branchName: string
  branchNameAr: string | null
  city: string | null
  address: string | null
  phone: string | null
  lat: number
  lng: number
  distanceKm: number | null
}

/** The unauthenticated routes a visitor uses before they have an account:
 *  the garage directory, and registering with the garage they picked. The
 *  server answers registration with 202 and nothing identifying; the account
 *  is usable once the SMS code is verified. */
export interface PublicApi {
  garages(query: { lat?: number; lng?: number; q?: string; limit?: number }): Promise<PublicGarage[]>
  registerCustomer(input: {
    garageId: string
    name: string
    phone: string
    email: string
    password: string
  }): Promise<{ status: 'pending'; message: string; expiresAt: string }>
  verifyCustomer(input: { phone: string; code: string }): Promise<{ verified: boolean }>
  resendCustomerCode(input: { phone: string }): Promise<unknown>
}

export function createPublicApi(baseUrl: string): PublicApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async garages(query) {
      const url = new URL(`${root}/public/garages`)
      if (query.lat !== undefined) url.searchParams.set('lat', String(query.lat))
      if (query.lng !== undefined) url.searchParams.set('lng', String(query.lng))
      if (query.q) url.searchParams.set('q', query.q)
      if (query.limit) url.searchParams.set('limit', String(query.limit))
      const body = await request<{ garages: PublicGarage[] }>(url.toString())
      return body.garages
    },
    async registerCustomer(input) {
      return request(`${root}/public/customers/register`, { method: 'POST', body: JSON.stringify(input) })
    },
    async verifyCustomer(input) {
      return request(`${root}/public/customers/verify-otp`, { method: 'POST', body: JSON.stringify(input) })
    },
    async resendCustomerCode(input) {
      return request(`${root}/public/customers/resend-otp`, { method: 'POST', body: JSON.stringify(input) })
    },
  }
}

export const publicApi: PublicApi | null = API_URL ? createPublicApi(API_URL) : null

export type TowRequestStatus = 'requested' | 'dispatched' | 'en_route' | 'arrived' | 'towing' | 'delivered' | 'cancelled'

export interface TowProviderRow extends EntityMeta {
  name: string
  phone: string
  status: 'active' | 'inactive'
  notes: string
}

export interface TowTruckRow extends EntityMeta {
  providerId: string
  plate: string
  kind: 'flatbed' | 'wheel_lift' | 'heavy_duty'
  status: 'available' | 'busy' | 'out_of_service'
  driverName: string
}

/** A tow request (`GET /towing/requests`). Coordinates are integer
 *  micro-degrees or null; the status timestamps are stamped by the server. */
export interface TowRequestRow extends EntityMeta {
  code: string
  customerId: string | null
  vehicleId: string | null
  vehicleLabel: string
  contactName: string
  contactPhone: string
  pickupLocation: string
  pickupLatMicro: number | null
  pickupLngMicro: number | null
  dropLocation: string
  dropLatMicro: number | null
  dropLngMicro: number | null
  status: TowRequestStatus
  providerId: string | null
  truckId: string | null
  feeHalalas: number | null
  fee: string | null
  requestedAt: string
  etaAt: string | null
  dispatchedAt: string | null
  arrivedAt: string | null
  completedAt: string | null
  cancelledAt: string | null
  notes: string
}

export interface TowingSummary {
  total: number
  active: number
  dispatched: number
  delayed: number
  completedThisMonth: number
  completedToday: number
  cancelled: number
  withCoordinates: number
  /** Request → arrival over requests that have arrived; null until one has. */
  avgResponseMinutes: number | null
  responseSample: number
  feesThisMonthHalalas: number
  byStatus: { status: string; requests: number }[]
}

export interface RoutePlanStop {
  requestId: string
  code: string
  status: string
  vehicleLabel: string
  pickupLocation: string
  latMicro: number
  lngMicro: number
  legMetres: number
}

/** `GET /towing/route-plan`. Distances are straight-line (great-circle), never
 *  road distance — `distanceBasis` says so on the wire. */
export interface RoutePlan {
  distanceBasis: 'straight_line'
  method: 'exact' | 'heuristic' | 'trivial'
  exactLimit: number
  totalMetres: number
  stops: RoutePlanStop[]
  withoutCoordinates: { requestId: string; code: string; pickupLocation: string }[]
  truncated: boolean
  maxStops: number
}

export interface TowingApi {
  summary(): Promise<TowingSummary>
  routePlan(startId?: string): Promise<RoutePlan>
}

export function createTowingApi(baseUrl: string): TowingApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async summary() {
      return request<TowingSummary>(`${root}/towing/summary`)
    },
    async routePlan(startId) {
      const url = new URL(`${root}/towing/route-plan`)
      if (startId) url.searchParams.set('startId', startId)
      return request<RoutePlan>(url.toString())
    },
  }
}

export const towingApi: TowingApi | null = API_URL ? createTowingApi(API_URL) : null

export type VehicleHealthBand = 'critical' | 'attention' | 'watch' | 'good' | 'unknown'

export interface VehicleHealthRow {
  vehicleId: string
  plate: string
  makeModel: string
  band: VehicleHealthBand
  inspectedJobCode: string | null
  findings: number
  flaggedFindings: number
  worstFinding: string | null
  openDtcs: number
  highDtcs: number
  lastServiceAt: string | null
  daysSinceService: number | null
}

/** `GET /vehicle-health`. The three `*Tracked`/telemetry flags are false:
 *  service due-ness, continuous telemetry and a percentage score are measured
 *  nowhere, and the screen names them rather than showing zeros. */
export interface VehicleHealthOverview {
  vehicles: number
  byBand: Record<VehicleHealthBand, number>
  rows: VehicleHealthRow[]
  truncated: boolean
  serviceDueTracked: boolean
  continuousTelemetry: boolean
  scoreTracked: boolean
}

export interface VehicleHealthApi {
  overview(): Promise<VehicleHealthOverview>
}

export function createVehicleHealthApi(baseUrl: string): VehicleHealthApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async overview() {
      return request<VehicleHealthOverview>(`${root}/vehicle-health`)
    },
  }
}

export const vehicleHealthApi: VehicleHealthApi | null = API_URL ? createVehicleHealthApi(API_URL) : null

/** `GET /diagnostics/hub-summary`. Live and mock readings are separate counts
 *  on purpose; `onlineTracked` is false because nothing observes a device's
 *  connection while the bridge is not live. */
export interface DiagnosticsHubSummary {
  bridge: { configured: boolean; state: string; requires: string[]; transport: string }
  devices: number
  devicesWithCodes: number
  devicesByStatus: { status: string; devices: number }[]
  readings: number
  openCodes: number
  liveReadings: number
  mockReadings: number
  readingsToday: number
  lastReadAt: string | null
  openCodesBySeverity: { severity: string; readings: number }[]
  onlineTracked: boolean
}

export interface DiagnosticsHubApi {
  summary(): Promise<DiagnosticsHubSummary>
}

export function createDiagnosticsHubApi(baseUrl: string): DiagnosticsHubApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async summary() {
      return request<DiagnosticsHubSummary>(`${root}/diagnostics/hub-summary`)
    },
  }
}

export const diagnosticsHubApi: DiagnosticsHubApi | null = API_URL ? createDiagnosticsHubApi(API_URL) : null

/** One walkthrough clip (`GET /estimate-videos`). `url` is the authenticated
 *  byte route relative to the API root; the storage key never reaches here. */
export interface EstimateVideoRow extends EntityMeta {
  estimateId: string
  mimeType: string
  sizeBytes: number
  caption: string
  uploadedBy: string | null
  uploadedAt: string
  url: string
}

export interface VideoEstimateEntry {
  estimateId: string
  code: string
  customerName: string
  vehicleLabel: string
  status: string
  totalHalalas: number
  videos: number
  lastUploadAt: string
}

/** `GET /video-estimates`. `customerViewingTracked` is false: no customer path
 *  serves these clips, so no view is ever recorded. */
export interface VideoEstimatesOverview {
  videos: number
  estimatesWithVideo: number
  byStatus: { status: string; estimates: number }[]
  estimates: VideoEstimateEntry[]
  truncated: boolean
  customerViewingTracked: boolean
}

export interface VideoEstimatesApi {
  overview(): Promise<VideoEstimatesOverview>
  /** Multipart — the one request shape `request()` does not send. */
  upload(estimateId: string, file: File, caption?: string): Promise<EstimateVideoRow>
}

export function createVideoEstimatesApi(baseUrl: string): VideoEstimatesApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async overview() {
      return request<VideoEstimatesOverview>(`${root}/video-estimates`)
    },
    async upload(estimateId, file, caption) {
      const url = new URL(`${root}/estimates/${encodeURIComponent(estimateId)}/videos`)
      if (caption) url.searchParams.set('caption', caption)
      const form = new FormData()
      form.append('file', file)
      const headers = new Headers({ accept: 'application/json' })
      const token = accessToken()
      if (token) headers.set('authorization', `Bearer ${token}`)
      let response: Response
      try {
        response = await fetch(url.toString(), {
          method: 'POST',
          body: form,
          headers,
          credentials: 'include',
        })
      } catch {
        throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
      }
      const text = await response.text()
      const body = text ? (JSON.parse(text) as unknown) : null
      if (!response.ok) {
        const envelope = (body ?? {}) as ErrorBody
        throw new RepositoryError(
          (envelope.error?.code as RepositoryErrorCode) ?? 'internal',
          envelope.error?.message ?? `Request failed with status ${response.status}.`,
          { field: envelope.error?.field, status: response.status, requestId: envelope.error?.requestId },
        )
      }
      return body as EstimateVideoRow
    },
  }
}

export const videoEstimatesApi: VideoEstimatesApi | null = API_URL ? createVideoEstimatesApi(API_URL) : null

/** `GET /integrations/oem-subscriptions/summary`. Every figure is counted
 *  over the tools that record it, and is null when none does. */
export interface OemSubscriptionSummary {
  tools: number
  withTerms: number
  active: number
  expiringSoon: number
  expiringWithinDays: number
  expired: number
  seats: number | null
  seatsRecorded: number
  seatsInUse: number | null
  seatsInUseRecorded: number
  annualCostHalalas: number | null
  annualCostRecorded: number
}

export interface OemSubscriptionTerms {
  seats?: number | null
  seatsInUse?: number | null
  annualCostHalalas?: number | null
  subscriptionStatus?: 'active' | 'trial' | 'expired' | 'cancelled' | null
  renewsOn?: string | null
}

export interface OemSubscriptionsApi {
  summary(): Promise<OemSubscriptionSummary>
  create(input: { brand: string; tool: string; protocol?: string } & OemSubscriptionTerms): Promise<OemToolRow>
  update(id: string, terms: OemSubscriptionTerms): Promise<OemToolRow>
}

export function createOemSubscriptionsApi(baseUrl: string): OemSubscriptionsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async summary() {
      return request<OemSubscriptionSummary>(`${root}/integrations/oem-subscriptions/summary`)
    },
    async create(input) {
      return request<OemToolRow>(`${root}/integrations/oem-subscriptions`, {
        method: 'POST',
        body: JSON.stringify(input),
      })
    },
    async update(id, terms) {
      return request<OemToolRow>(`${root}/integrations/oem-subscriptions/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(terms),
      })
    },
  }
}

export const oemSubscriptionsApi: OemSubscriptionsApi | null = API_URL ? createOemSubscriptionsApi(API_URL) : null

// ── BLK-013 wave 2 · pack AH2 ──
/* ------------------------------------------------------ admin remainder rows
 * Templates, documents, franchise units, workshop tools and their checkout
 * log, and the sales playbook. No design fixture exists for any of them, so
 * the shapes are declared here like `BranchRow`, mirroring the presenters in
 * `server/src/registry.ts`. */

/** A document or message template. `placeholders` is computed by the server
 *  from the stored text, never stored beside it. */
export interface DocumentTemplateRow extends EntityMeta {
  name: string
  kind: 'estimate' | 'invoice' | 'job-card' | 'sms' | 'whatsapp' | 'email'
  locale: 'ar' | 'en'
  subject: string | null
  body: string
  status: 'draft' | 'active' | 'archived'
  placeholders: string[]
}

/** An uploaded document's metadata. `url` is the gated byte route
 *  (`documents/:id/file`); the storage key never reaches the client. */
export interface DocumentRow extends EntityMeta {
  title: string
  category: string
  entityType: string | null
  entityId: string | null
  fileName: string
  mimeType: string
  sizeBytes: number
  sha256: string
  uploadedBy: string | null
  uploadedAt: string
  url: string
}

/** A franchise unit: one of the org's branches under an agreement. The
 *  royalty *due* is not here — it is computed server-side from the branch's
 *  issued invoices (`GET /franchise/royalty-summary`). */
export interface FranchiseUnitRow extends EntityMeta {
  id: string
  code: string
  branchId: string
  franchiseeName: string
  franchiseeContact: string | null
  agreementStart: string
  agreementEnd: string | null
  royaltyRateBps: number
  feeHalalas: number
  fee: string
  status: 'prospect' | 'active' | 'suspended' | 'terminated'
  notes: string | null
}

/** A tool in the workshop register. `holder*` is who has it checked out now,
 *  written only by the checkout/return routes. */
export interface WorkshopToolRow extends EntityMeta {
  id: string
  code: string
  name: string
  category: string
  serialNumber: string | null
  location: string | null
  assignedTechnicianId: string | null
  assignedTechnicianName: string | null
  calibrationDue: string | null
  warrantyId: string | null
  status: 'available' | 'checked_out' | 'maintenance' | 'retired'
  holderTechnicianId: string | null
  holderTechnicianName: string | null
  notes: string | null
}

/** One entry in the append-only checkout log. */
export interface WorkshopToolCheckoutRow extends EntityMeta {
  toolId: string
  toolCode: string
  action: 'checkout' | 'return'
  technicianId: string | null
  technicianName: string | null
  note: string | null
  recordedAt: string
  recordedBy: string | null
}

/** A sales playbook entry. No win rate or score: nothing records which entry
 *  an advisor followed on which sale. */
export interface SalesPlaybookEntryRow extends EntityMeta {
  title: string
  category: string
  body: string
  locale: 'ar' | 'en'
  position: number
  published: boolean
  publishedAt: string | null
}

/** `POST /document-templates/preview`. Always `preview: true`: the values are
 *  labelled sample text, never a real record. */
export interface TemplatePreviewResult {
  preview: true
  kind: DocumentTemplateRow['kind']
  locale: DocumentTemplateRow['locale']
  subject: string | null
  body: string
  used: string[]
  unknown: string[]
  malformed: string[]
}

export interface RoyaltyUnitSummary {
  code: string
  branchId: string
  branchName: string | null
  franchiseeName: string
  status: FranchiseUnitRow['status']
  royaltyRateBps: number
  feeHalalas: number
  /** Null when the agreement is not in force over any of the range. */
  window: { from: string; to: string | null } | null
  invoiceCount: number | null
  revenueHalalas: number | null
  royaltyDueHalalas: number | null
}

/** `GET /franchise/royalty-summary`. `royaltyPaidTracked` and
 *  `feeCollectedTracked` are false: no franchise payment ledger exists, so an
 *  outstanding balance cannot be shown. */
export interface RoyaltySummary {
  range: { from: string | null; to: string | null }
  timezone: string
  units: RoyaltyUnitSummary[]
  totals: { units: number; unitsWithWindow: number; revenueHalalas: number; royaltyDueHalalas: number }
  royaltyBase: 'issued_invoices_net_of_discount_ex_vat'
  royaltyPaidTracked: false
  feeCollectedTracked: false
}

/** `GET /workshop-tools/summary` — counted over every tool in scope (§A10). */
export interface WorkshopToolSummary {
  tools: number
  byStatus: { available: number; checkedOut: number; maintenance: number; retired: number }
  calibration: {
    overdue: number
    dueSoon: number
    windowDays: number
    noCalibrationDate: number
    asOf: string | null
    timezone: string
  }
}

export interface DocumentUploadInput {
  title: string
  category: string
  entityType?: string
  entityId?: string
}

/** The admin-remainder actions the generic collection router cannot serve:
 *  a template preview, a multipart document upload, the royalty and tool
 *  aggregates, the org's locale settings, and tool checkout/return. */
export interface AdminRemainderApi {
  previewTemplate(input: {
    kind: DocumentTemplateRow['kind']
    locale: DocumentTemplateRow['locale']
    subject?: string
    body: string
  }): Promise<TemplatePreviewResult>
  uploadDocument(file: File, input: DocumentUploadInput): Promise<DocumentRow>
  royaltySummary(range?: { from?: string; to?: string }): Promise<RoyaltySummary>
  toolSummary(): Promise<WorkshopToolSummary>
  checkoutTool(id: string, input: { technicianId: string; note?: string }): Promise<WorkshopToolRow>
  returnTool(id: string, input: { note?: string }): Promise<WorkshopToolRow>
}

export function createAdminRemainderApi(baseUrl: string): AdminRemainderApi {
  const root = baseUrl.replace(/\/$/, '')
  const json = (body: unknown) => ({ method: 'POST', body: JSON.stringify(body) })
  return {
    async previewTemplate(input) {
      return request<TemplatePreviewResult>(`${root}/document-templates/preview`, json(input))
    },
    async uploadDocument(file, input) {
      const params = new URLSearchParams({ title: input.title, category: input.category })
      if (input.entityType && input.entityId) {
        params.set('entityType', input.entityType)
        params.set('entityId', input.entityId)
      }
      const form = new FormData()
      form.append('file', file)
      const headers = new Headers({ accept: 'application/json' })
      const token = accessToken()
      if (token) headers.set('authorization', `Bearer ${token}`)
      let response: Response
      try {
        response = await fetch(`${root}/documents/upload?${params.toString()}`, {
          method: 'POST',
          body: form,
          headers,
          credentials: 'include',
        })
      } catch {
        throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
      }
      const text = await response.text()
      const body = text ? (JSON.parse(text) as unknown) : null
      if (!response.ok) {
        const envelope = (body ?? {}) as ErrorBody
        throw new RepositoryError(
          (envelope.error?.code as RepositoryErrorCode) ?? 'internal',
          envelope.error?.message ?? `Request failed with status ${response.status}.`,
          { field: envelope.error?.field, status: response.status, requestId: envelope.error?.requestId },
        )
      }
      return body as DocumentRow
    },
    async royaltySummary(range = {}) {
      const params = new URLSearchParams()
      if (range.from) params.set('from', range.from)
      if (range.to) params.set('to', range.to)
      return request<RoyaltySummary>(`${root}/franchise/royalty-summary?${params.toString()}`)
    },
    async toolSummary() {
      return request<WorkshopToolSummary>(`${root}/workshop-tools/summary`)
    },
    async checkoutTool(id, input) {
      return request<WorkshopToolRow>(`${root}/workshop-tools/${encodeURIComponent(id)}/checkout`, json(input))
    },
    async returnTool(id, input) {
      return request<WorkshopToolRow>(`${root}/workshop-tools/${encodeURIComponent(id)}/return`, json(input))
    },
  }
}

/** Live only. Null on the fixture build: a preview, an upload, a royalty
 *  figure and a checkout all need the server, and the screens say so rather
 *  than substituting a figure. */
export const adminRemainderApi: AdminRemainderApi | null = API_URL ? createAdminRemainderApi(API_URL) : null

/* ── BLK-013 pack P: settings ── */

/** Organization and branch settings (BLK-013), live only — `org_settings`
 *  through `server/src/routes/org-settings.ts`. `Settings.tsx` and
 *  `AdvancedSettings.tsx` used to show an honest gap naming
 *  `workshopSettings`; before that, fabricated literals.
 *
 *  Every value is nullable. On the org row null is "not configured" and the
 *  screen says so; on a branch row it is "inherit the organization value".
 *  The VAT rate is deliberately absent (deployment configuration, read from
 *  `organizationApi`), and display prefixes are labels only — they never
 *  change a document number. Null on the fixtures with no mock: an invented
 *  phone number or opening hours is exactly what these screens used to show. */
export interface BusinessHoursDay {
  /** `Date#getDay()` numbering, 0 = Sunday. */
  day: number
  closed: boolean
  opensAt: string | null
  closesAt: string | null
}

export type DisplayPrefixDoc =
  | 'invoice'
  | 'receipt'
  | 'creditNote'
  | 'estimate'
  | 'jobCard'
  | 'purchaseOrder'
  | 'requisition'

export interface OrgSettingsValues {
  contactPhone: string | null
  businessHours: BusinessHoursDay[] | null
  notifyEmail: boolean | null
  notifySms: boolean | null
  invoiceTerms: string | null
  invoiceTermsAr: string | null
  invoiceFooter: string | null
  invoiceFooterAr: string | null
  defaultLanguage: 'ar' | 'en' | null
  timezone: string | null
  calendar: 'gregory' | 'islamic-umalqura' | null
  displayPrefixes: Partial<Record<DisplayPrefixDoc, string>> | null
}

export interface OrgSettingsRow extends OrgSettingsValues {
  _id: string
  _version: number
  branchId: string | null
  updatedAt: string
  updatedBy: string | null
}

export type SettingSource = 'branch' | 'org' | 'unset'

export interface EffectiveOrgSettings {
  settings: OrgSettingsValues
  sources: Record<keyof OrgSettingsValues, SettingSource>
  /** The branch this resolved for — the caller's own unless one was asked. */
  branchId: string | null
}

export interface OrgSettingsAdmin {
  org: OrgSettingsRow | null
  branches: OrgSettingsRow[]
}

export interface OrgSettingsApi {
  effective(branchId?: string): Promise<EffectiveOrgSettings>
  admin(): Promise<OrgSettingsAdmin>
  /** `version` undefined on the first save (no row yet); required after. */
  saveOrg(patch: Partial<OrgSettingsValues>, version?: number): Promise<OrgSettingsRow>
  saveBranch(branchId: string, patch: Partial<OrgSettingsValues>, version?: number): Promise<OrgSettingsRow>
  resetBranch(branchId: string, version: number): Promise<void>
}

export function createOrgSettingsApi(baseUrl: string): OrgSettingsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async effective(branchId) {
      const url = `${root}/org-settings/effective`
      return request<EffectiveOrgSettings>(branchId ? `${url}?branchId=${encodeURIComponent(branchId)}` : url)
    },
    async admin() {
      return request<OrgSettingsAdmin>(`${root}/org-settings`)
    },
    async saveOrg(patch, version) {
      return request<OrgSettingsRow>(`${root}/org-settings/org`, { method: 'PATCH', body: JSON.stringify(patch), version })
    },
    async saveBranch(branchId, patch, version) {
      return request<OrgSettingsRow>(`${root}/org-settings/branches/${encodeURIComponent(branchId)}`, { method: 'PATCH', body: JSON.stringify(patch), version })
    },
    async resetBranch(branchId, version) {
      return request<void>(`${root}/org-settings/branches/${encodeURIComponent(branchId)}`, { method: 'DELETE', version })
    },
  }
}

export const orgSettingsApi: OrgSettingsApi | null = API_URL ? createOrgSettingsApi(API_URL) : null
/* ── end pack P ── */

/* ── BLK-013 pack Q: platform administration ── */

/** The platform operator's tenant directory and audit feed (`/platform/*`,
 *  `server/src/routes/platform.ts`), live only.
 *
 *  Only the `superadmin` role (scope `platform`) gets anything back; every
 *  other role — `owner` and the switch-role `test` account included, though the
 *  design matrix shows them the module — is refused 403 by the server, and the
 *  screens do not ask on their behalf. Every read and write here is audited on
 *  the server as a platform row (`org_id NULL`) no tenant can see.
 *
 *  Deliberately not a `CollectionKey`: an organization is the tenant, not a
 *  row a tenant owns, and the generic router it would ride on gates on the
 *  module alone. */
export interface PlatformOrganizationRow {
  id: string
  name: string
  nameAr: string | null
  slug: string
  plan: string
  status: 'active' | 'suspended'
  active: boolean
  createdAt: string
  statusChangedAt: string | null
  statusReason: string | null
  version: number
  users: { total: number; active: number }
  branches: number
  subscription: {
    plan: string
    pendingRequest: { id: string; fromPlan: string; toPlan: string; direction: string; createdAt: string } | null
    lastDecision: { id: string; toPlan: string; status: string; reviewedAt: string | null } | null
  }
}

export interface PlatformOrganizationList {
  rows: PlatformOrganizationRow[]
  page: { page: number; pageSize: number; total: number; totalPages: number }
  summary: { organizations: number; active: number; suspended: number; users: number; activeUsers: number }
}

export interface PlatformOrganizationDetail {
  organization: PlatformOrganizationRow & { crNumber: string | null; vatNumber: string | null }
  subscriptionRequests: SubscriptionRequestRow[]
  platformActivity: {
    id: string
    action: string
    actorId: string | null
    actorName: string | null
    actorRole: string | null
    from: string | null
    to: string | null
    reason: string | null
    at: string
  }[]
}

export interface PlatformAuditRow {
  id: string
  actorId: string | null
  actorName: string | null
  actorRole: string | null
  action: string
  entity: string
  entityId: string | null
  orgName: string | null
  reason: string | null
  at: string
}

export interface PlatformOrganizationQuery {
  q?: string
  status?: 'active' | 'suspended'
  page?: number
  pageSize?: number
  sort?: 'createdAt' | 'name'
  dir?: 'asc' | 'desc'
}

export interface PlatformApi {
  listOrganizations(query?: PlatformOrganizationQuery): Promise<PlatformOrganizationList>
  getOrganization(id: string): Promise<PlatformOrganizationDetail>
  suspendOrganization(
    id: string,
    body: { reason: string; version?: number },
  ): Promise<PlatformOrganizationDetail['organization']>
  activateOrganization(
    id: string,
    body: { reason?: string; version?: number },
  ): Promise<PlatformOrganizationDetail['organization']>
  listAudit(query?: { orgId?: string; limit?: number; before?: string }): Promise<{ rows: PlatformAuditRow[] }>
}

/** `undefined` and empty values are dropped rather than sent as `q=`. */
function platformParams(query: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value))
  }
  return params.toString()
}

export function createPlatformApi(baseUrl: string): PlatformApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async listOrganizations(query = {}) {
      return request<PlatformOrganizationList>(`${root}/platform/organizations?${platformParams({ ...query })}`)
    },
    async getOrganization(id) {
      return request<PlatformOrganizationDetail>(`${root}/platform/organizations/${encodeURIComponent(id)}`)
    },
    async suspendOrganization(id, body) {
      return request<PlatformOrganizationDetail['organization']>(
        `${root}/platform/organizations/${encodeURIComponent(id)}/suspend`,
        { method: 'POST', body: JSON.stringify(body) },
      )
    },
    async activateOrganization(id, body) {
      return request<PlatformOrganizationDetail['organization']>(
        `${root}/platform/organizations/${encodeURIComponent(id)}/activate`,
        { method: 'POST', body: JSON.stringify(body) },
      )
    },
    async listAudit(query = {}) {
      return request<{ rows: PlatformAuditRow[] }>(`${root}/platform/audit?${platformParams({ ...query })}`)
    },
  }
}

/** Null on the fixtures, and deliberately with no mock: a platform-wide tenant
 *  list invented locally is exactly what these two screens used to show. */
export const platformApi: PlatformApi | null = API_URL ? createPlatformApi(API_URL) : null
/* ── end pack Q ── */

/* ── BLK-013 pack R: call center ── */

/** `GET /call-center/follow-ups?on=YYYY-MM-DD` — the open follow-ups due on or
 *  before `on`, oldest due first, with the overdue and due-today counts over
 *  the whole set (the rows are capped; `truncated` says when). `on` is the
 *  caller's own calendar date: the server assumes no organization time zone. */
export interface CallLogFollowUps {
  on: string
  overdue: number
  dueToday: number
  total: number
  truncated: boolean
  rows: readonly CallLogRow[]
}

export interface CallCenterApi {
  followUps(on: string): Promise<CallLogFollowUps>
}

export function createCallCenterApi(baseUrl: string): CallCenterApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async followUps(on) {
      return request<CallLogFollowUps>(`${root}/call-center/follow-ups?on=${encodeURIComponent(on)}`)
    },
  }
}

/** The follow-up queue, live only. Null on the fixtures and with no mock: the
 *  queue is a cross-record read the server owns, and an invented overdue
 *  callback is exactly the fabricated queue the console used to show. */
export const callCenterApi: CallCenterApi | null = API_URL ? createCallCenterApi(API_URL) : null

/* ── end pack R ── */

/* ── BLK-013 pack S: accounts payable & refunds ─────────────────────────── */

export type SupplierBillStatus = 'draft' | 'posted' | 'partially_paid' | 'paid' | 'void'

/** One supplier bill, as `GET /accounting/supplier-bills` presents it
 *  (server/src/registry.ts `supplierBills`). Money is integer halalas beside a
 *  formatted string; `balanceHalalas` is gross − paid, computed by the server.
 *  `accrualClearedHalalas` is the part of the net a linked purchase order's
 *  goods receipts had already put into payables. */
export interface SupplierBillRow extends EntityMeta {
  id: string
  code: string
  supplierId: string
  supplier: string
  supplierBillNumber: string
  supplierVatNumber: string | null
  billDate: string
  dueDate: string
  purchaseOrderId: string | null
  purchaseOrderCode: string | null
  expenseAccountCode: string
  status: SupplierBillStatus
  netHalalas: number
  vatHalalas: number
  grossHalalas: number
  paidHalalas: number
  balanceHalalas: number
  accrualClearedHalalas: number
  net: string
  vat: string
  gross: string
  balance: string
  postedAt: string | null
  voidedAt: string | null
  voidReason: string | null
  notes: string | null
}

export type ApAgingBucketKey = 'current' | 'd1_30' | 'd31_60' | 'd61_90' | 'd90_plus'

/** `GET /accounting/payables/summary` — open bills (posted, partially paid)
 *  counted over the caller's whole scope, never over a page (§A10). BILLS
 *  outstanding: the 2000 ledger balance also carries receipts not yet billed.
 *  `authority` is the caller's standing as the server will judge it; the
 *  screen enables its actions from it and the server re-checks each one. */
export interface PayablesSummary {
  asOf: string
  openCount: number
  outstandingHalalas: number
  overdueHalalas: number
  dueNext7DaysHalalas: number
  buckets: readonly { bucket: ApAgingBucketKey; count: number; balanceHalalas: number }[]
  authority: {
    ceilingHalalas: number | null
    canCreate: boolean
    canEdit: boolean
    canPost: boolean
    canPay: boolean
    canVoid: boolean
  }
}

export interface SupplierBillInput {
  supplierId: string
  supplierBillNumber: string
  billDate: string
  dueDate: string
  netHalalas: number
  vatHalalas: number
  supplierVatNumber?: string
  purchaseOrderId?: string
  expenseAccountCode?: string
  notes?: string
}

export interface SupplierBillPaymentInput {
  /** Omitted means the whole remaining balance. */
  amountHalalas?: number
  method: string
  paidOn?: string
  reference?: string
  note?: string
}

export interface SupplierBillPaymentRow {
  _id: string
  supplierBillId: string
  paidOn: string
  method: string
  reference: string | null
  amountHalalas: number
  amount: string
  note: string | null
}

/** The accounts-payable actions (`server/src/routes/payables.ts`). Live only:
 *  posting, paying and voiding move the ledger under the approval ceiling, and
 *  a mock that pretended to would be the fake completion this seam refuses. */
export interface PayablesApi {
  create(input: SupplierBillInput, idempotencyKey?: string): Promise<SupplierBillRow>
  update(id: string, patch: Partial<SupplierBillInput>, version?: number): Promise<SupplierBillRow>
  post(id: string): Promise<SupplierBillRow>
  pay(
    id: string,
    input: SupplierBillPaymentInput,
    idempotencyKey: string,
  ): Promise<{ payment: SupplierBillPaymentRow; bill: SupplierBillRow }>
  payments(id: string): Promise<{ rows: SupplierBillPaymentRow[] }>
  void(id: string, reason: string): Promise<SupplierBillRow>
  summary(asOf?: string): Promise<PayablesSummary>
}

export function createPayablesApi(baseUrl: string): PayablesApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async create(input, idempotencyKey) {
      return request<SupplierBillRow>(`${root}/accounting/supplier-bills`, {
        method: 'POST',
        body: JSON.stringify(input),
        idempotencyKey,
      })
    },
    async update(id, patch, version) {
      return request<SupplierBillRow>(`${root}/accounting/supplier-bills/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
        version,
      })
    },
    async post(id) {
      return request<SupplierBillRow>(`${root}/accounting/supplier-bills/${encodeURIComponent(id)}/post`, {
        method: 'POST',
        body: '{}',
      })
    },
    async pay(id, input, idempotencyKey) {
      return request<{ payment: SupplierBillPaymentRow; bill: SupplierBillRow }>(
        `${root}/accounting/supplier-bills/${encodeURIComponent(id)}/payments`,
        { method: 'POST', body: JSON.stringify(input), idempotencyKey },
      )
    },
    async payments(id) {
      return request<{ rows: SupplierBillPaymentRow[] }>(
        `${root}/accounting/supplier-bills/${encodeURIComponent(id)}/payments`,
      )
    },
    async void(id, reason) {
      return request<SupplierBillRow>(`${root}/accounting/supplier-bills/${encodeURIComponent(id)}/void`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      })
    },
    async summary(asOf) {
      /* The query is appended outside the template so the registry reads this
       * method's endpoint as `accounting/payables/summary`. */
      return request<PayablesSummary>(`${root}/accounting/payables/summary?` + (asOf ? `asOf=${encodeURIComponent(asOf)}` : ''))
    },
  }
}

/** Null on the fixtures, and deliberately with no mock (see `PayablesApi`). */
export const payablesApi: PayablesApi | null = API_URL ? createPayablesApi(API_URL) : null

export type CreditNoteStatus = 'draft' | 'issued' | 'cancelled'
export type CreditNoteReasonCode = 'cancellation' | 'returned' | 'amount_changed' | 'supply_changed' | 'other'

/** One credit note as `GET /credit-notes` summarises it (no lines, no refunds,
 *  no ZATCA block — `get()` is the full document). `standing` is the caller's
 *  position on the note's actions, computed by the server against the same
 *  running totals the issue and refund routes check under lock. */
export interface CreditNoteListRow extends EntityMeta {
  id: string
  code: string
  /** Exactly one of the invoice or the debit note the note corrects; a note
   *  that reverses a debit note has no invoice. */
  invoiceId: string | null
  invoiceCode: string | null
  debitNoteId: string | null
  debitNoteCode: string | null
  customerName: string
  status: CreditNoteStatus
  reasonCode: CreditNoteReasonCode
  reason: string
  totalHalalas: number
  amount: string
  taxHalalas: number
  refundableHalalas: number
  refundedHalalas: number
  refundBalanceHalalas: number
  issuedAt: string | null
  standing: {
    ceilingHalalas: number | null
    issueWithinCeiling: boolean
    refundWithinCeiling: boolean
    canIssue: boolean
    canCancel: boolean
    canRefund: boolean
  }
}

export interface CreditNotesSummary {
  draftCount: number
  issuedCount: number
  cancelledCount: number
  refundOutstandingHalalas: number
  refundedHalalas: number
}

export interface CreditNotesPage extends Paged<CreditNoteListRow> {
  summary: CreditNotesSummary
}

export interface CreditNoteRefundInput {
  amountHalalas?: number
  method: string
  paidOn?: string
  reference?: string
  note?: string
}

/** Credit notes and customer refunds (`server/src/routes/invoices.ts`). Live
 *  only, for `PayablesApi`'s reason: issuing reverses revenue and a refund
 *  pays money out, both under the approval ceiling. */
export interface CreditNotesApi {
  list(query?: Query): Promise<CreditNotesPage>
  get(id: string): Promise<Record<string, unknown>>
  /** No `lines`: the whole remaining creditable amount of the invoice. */
  create(
    invoiceId: string,
    input: { reasonCode: CreditNoteReasonCode; reason: string; notes?: string },
  ): Promise<Record<string, unknown>>
  issue(id: string): Promise<Record<string, unknown>>
  cancel(id: string): Promise<Record<string, unknown>>
  refund(id: string, input: CreditNoteRefundInput, idempotencyKey: string): Promise<Record<string, unknown>>
}

export function createCreditNotesApi(baseUrl: string): CreditNotesApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async list(query = {}) {
      /* The standard list query (`page`, `pageSize`, `sort`, `q`, `filter[…]`),
       * appended outside the template for the same reason as `summary`. */
      const search = new URL(buildUrl(root, 'credit-notes', query)).search.replace(/^\?/, '')
      return request<CreditNotesPage>(`${root}/credit-notes?` + search)
    },
    async get(id) {
      return request<Record<string, unknown>>(`${root}/credit-notes/${encodeURIComponent(id)}`)
    },
    async create(invoiceId, input) {
      return request<Record<string, unknown>>(`${root}/invoices/${encodeURIComponent(invoiceId)}/credit-notes`, {
        method: 'POST',
        body: JSON.stringify(input),
      })
    },
    async issue(id) {
      return request<Record<string, unknown>>(`${root}/credit-notes/${encodeURIComponent(id)}/issue`, {
        method: 'POST',
        body: '{}',
      })
    },
    async cancel(id) {
      return request<Record<string, unknown>>(`${root}/credit-notes/${encodeURIComponent(id)}/cancel`, {
        method: 'POST',
        body: '{}',
      })
    },
    async refund(id, input, idempotencyKey) {
      return request<Record<string, unknown>>(`${root}/credit-notes/${encodeURIComponent(id)}/refund`, {
        method: 'POST',
        body: JSON.stringify(input),
        idempotencyKey,
      })
    },
  }
}

/** Null on the fixtures, and deliberately with no mock (see `CreditNotesApi`). */
export const creditNotesApi: CreditNotesApi | null = API_URL ? createCreditNotesApi(API_URL) : null
/* ── end pack S ── */

/* ── BLK-013 pack T: time & attendance ── */

/** The org's attendance policy as the time-clock routes report it. `null` on
 *  the shift start or the standard day means lateness or overtime is not
 *  tracked, and a screen says "Not configured" rather than showing a zero. */
export interface TimeClockPolicy {
  timeZone: string
  weekStartsOn: number
  shiftStartMinute: number | null
  lateGraceMinutes: number
  standardDayMinutes: number | null
  paidBreaks: boolean
  maxShiftMinutes: number
  configured: boolean
}

/** `GET /time-clock/current` — the caller's live shift, if any, read with the
 *  server's own clock beside it so a running timer is anchored to it. */
export interface TimeClockCurrent {
  serverNow: string
  linked: boolean
  technician: { id: string; name: string } | null
  entry: TimeClockEntryRow | null
  needsCorrection: boolean
  policy: TimeClockPolicy
}

export interface TimeClockSummaryDay {
  date: string
  technicianId: string
  technicianName: string
  shifts: number
  firstInAt: string
  lastOutAt: string | null
  workedMinutes: number
  breakMinutes: number
  openShift: boolean
  late: boolean | null
  overtimeMinutes: number | null
}

/** `GET /time-clock/summary` — attendance aggregated on the server (§A10), so a
 *  screen never sums the page of entries it happens to hold. Minutes only. */
export interface TimeClockSummary {
  from: string
  to: string
  timeZone: string
  weekStartsOn: number
  lateTracked: boolean
  overtimeTracked: boolean
  days: TimeClockSummaryDay[]
  weeks: { weekStart: string; technicianId: string; workedMinutes: number; overtimeMinutes: number | null }[]
  totals: {
    presentDays: number
    workedMinutes: number
    breakMinutes: number
    lateDays: number | null
    overtimeMinutes: number | null
    openShifts: number
    needsCorrection: number
  }
}

export interface TimeClockCorrectionInput {
  clockInAt?: string
  clockOutAt?: string
  breakMinutes?: number
  reason: string
}

export interface TimeClockApi {
  current(): Promise<TimeClockCurrent>
  clockIn(note?: string): Promise<TimeClockEntryRow>
  clockOut(note?: string): Promise<TimeClockEntryRow>
  startBreak(): Promise<TimeClockEntryRow>
  endBreak(): Promise<TimeClockEntryRow>
  correct(id: string, input: TimeClockCorrectionInput, version?: number): Promise<TimeClockEntryRow>
  voidEntry(id: string, reason: string): Promise<TimeClockEntryRow>
  summary(q?: { from?: string; to?: string; technicianId?: string }): Promise<TimeClockSummary>
  policy(): Promise<TimeClockPolicy>
}

export function createTimeClockApi(baseUrl: string): TimeClockApi {
  const root = baseUrl.replace(/\/$/, '')
  const punch = (note?: string) => JSON.stringify(note ? { note } : {})
  return {
    async current() {
      return request<TimeClockCurrent>(`${root}/time-clock/current`)
    },
    async clockIn(note) {
      return request<TimeClockEntryRow>(`${root}/time-clock/clock-in`, { method: 'POST', body: punch(note) })
    },
    async clockOut(note) {
      return request<TimeClockEntryRow>(`${root}/time-clock/clock-out`, { method: 'POST', body: punch(note) })
    },
    async startBreak() {
      return request<TimeClockEntryRow>(`${root}/time-clock/break/start`, { method: 'POST', body: '{}' })
    },
    async endBreak() {
      return request<TimeClockEntryRow>(`${root}/time-clock/break/end`, { method: 'POST', body: '{}' })
    },
    async correct(id, input, version) {
      return request<TimeClockEntryRow>(`${root}/time-clock/entries/${encodeURIComponent(id)}/correct`, {
        method: 'POST',
        body: JSON.stringify(input),
        version,
      })
    },
    async voidEntry(id, reason) {
      return request<TimeClockEntryRow>(`${root}/time-clock/entries/${encodeURIComponent(id)}/void`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      })
    },
    async summary(q = {}) {
      const params = new URLSearchParams()
      for (const [key, value] of Object.entries(q)) if (value) params.set(key, value)
      return request<TimeClockSummary>(`${root}/time-clock/summary?${params.toString()}`)
    },
    async policy() {
      return request<TimeClockPolicy>(`${root}/time-clock/policy`)
    },
  }
}

/** The technician time clock (BLK-013), live only. Null on the fixtures and
 *  with no mock: an invented punch or an invented "hours today" is exactly the
 *  defect the gap state refused, and a demo Clock In that "worked" would be a
 *  false success. The clock screens show a read-only notice when this is null. */
export const timeClockApi: TimeClockApi | null = API_URL ? createTimeClockApi(API_URL) : null

/** `GET /technician-profile/me`. `linked: false` when the account maps to no
 *  technician row. `profile` is null until the technician first saves one. */
export interface TechnicianProfileMe {
  linked: boolean
  technician: {
    id: string
    name: string
    specialty: string | null
    rating: number | null
    activeJobs: number
  } | null
  profile: TechnicianProfileFields | null
}

export interface TechnicianProfileFields {
  phone: string | null
  emergencyContactName: string | null
  emergencyContactPhone: string | null
  updatedAt: string
}

/** The self-editable whitelist, and nothing else: the server refuses any
 *  other key with a 400. */
export interface TechnicianProfileInput {
  phone?: string | null
  emergencyContactName?: string | null
  emergencyContactPhone?: string | null
}

export interface TechnicianProfileApi {
  me(): Promise<TechnicianProfileMe>
  update(input: TechnicianProfileInput): Promise<TechnicianProfileFields>
}

export function createTechnicianProfileApi(baseUrl: string): TechnicianProfileApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async me() {
      return request<TechnicianProfileMe>(`${root}/technician-profile/me`)
    },
    async update(input) {
      return request<TechnicianProfileFields>(`${root}/technician-profile/me`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      })
    },
  }
}

/** The technician's own profile (BLK-013), live only. Null on the fixtures and
 *  with no mock: an invented phone number is still an invented phone number. */
export const technicianProfileApi: TechnicianProfileApi | null = API_URL
  ? createTechnicianProfileApi(API_URL)
  : null
/* ── end pack T ── */

/* ── BLK-013 pack U: staff scheduling & reviews ── */

/** One shift, as `GET /staff-schedules` presents it. `startMinute`/`endMinute`
 *  are minutes from `workDate`'s midnight; an overnight shift's end runs past
 *  1440 and carries `overnight: true`, and `startTime`/`endTime` are the
 *  server's `HH:MM` formatting of the two. `publishedAt` is derived from the
 *  `published` flag server-side, never posted; the branch comes from the
 *  employee. A technician's read returns published shifts only (RLS). */
export interface StaffScheduleRow extends EntityMeta {
  employeeId: string
  employeeName: string
  /** `YYYY-MM-DD`. */
  workDate: string
  startMinute: number
  endMinute: number
  startTime: string
  endTime: string
  overnight: boolean
  roleLabel: string | null
  bay: string | null
  published: boolean
  publishedAt: string | null
  notes: string | null
}

/** A criterion reviews are rated on — organisation configuration, org-wide.
 *  Retired with `active: false`, never renamed: `code` is the key every stored
 *  rating uses. */
export interface PerformanceCriterionRow extends EntityMeta {
  code: string
  label: string
  labelAr: string | null
  description: string | null
  sort: number
  active: boolean
}

/** One performance review, as `GET /performance-reviews` presents it.
 *  `ratings` is `{criterionCode: 1..5}`; `averageRating` is derived from it by
 *  the server and is null — never 0 — while nothing is rated. `status` moves
 *  only through `POST /performance-reviews/:id/submit` and `/acknowledge`
 *  (`screens/hr/performance-api.ts`), never a PATCH. */
export interface PerformanceReviewRow extends EntityMeta {
  employeeId: string
  employeeName: string
  reviewerId: string
  reviewerName: string
  periodStart: string
  periodEnd: string
  ratings: Record<string, number>
  averageRating: number | null
  comments: string | null
  employeeComment: string | null
  status: 'draft' | 'submitted' | 'acknowledged'
  submittedAt: string | null
  acknowledgedAt: string | null
}

/* ── end pack U ── */
