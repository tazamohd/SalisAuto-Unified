import type {
  CalibrationStatus,
  ComplianceSummary,
  ContractsSummary,
  QualitySummary,
  SafetySummary,
} from '../compliance-types'
import type {
  DashboardWidgetPrefRow,
  PartsNetworkOrderRow,
  PartsNetworkQuotationRow,
  PartsNetworkRequestRow,
  PurchaseOrderRow,
} from './rows'
import type { Repository } from './collections'
import { createRepairCasesApi, type RepairCasesApi } from './apis-repair-cases'
import { request } from './http'
import {
  type ApprovalLinksApi,
  createApprovalLinksApi,
  createDiagnosticsApi,
  createEstimateOtpApi,
  createOrganizationApi,
  createPublicEstimateApi,
  type DiagnosticsApi,
  type EstimateOtpApi,
  type OrganizationApi,
  type PublicEstimateApi,
  reportUrl,
} from './apis-core'
import {
  createInsuranceClaimsApi,
  createProcurementApi,
  createProductReports,
  createSupportReports,
  type InsuranceClaimsApi,
  type ProcurementApi,
  type ProductReportsApi,
  type SupportReportsApi,
} from './apis-lifecycle'
import { API_URL, httpRepository, repository } from './active'

/* One slice of `../repository.ts`, the module every importer uses. The
 * remaining core live-only accessors, procurement insights, dashboard
 * widgets, subscription, org decisions, compliance reports, and `isLive`. */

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
 *  caller's own row-level scope like every other tenant read.
 *
 *  `adminIpAllowlistEnabled` / `adminIpAllowlistRules` (OC-06) are the two
 *  that came back: the row this screen deleted for describing a feature that
 *  did not exist now describes one that does, and is read from the same place
 *  the sign-in path reads it from. */
export interface SecuritySummary {
  passwordMinLength: number
  loginMaxAttempts: number
  loginLockoutSeconds: number
  refreshTokenTtlDays: number
  activeSessions: number
  /** OC-06. Whether this organization holds administrator sign-ins to a list
   *  of networks, and how many are on it — the honest version of the "IP
   *  Whitelist Enabled" toggle that once sat on this screen reading from
   *  nothing.
   *
   *  **Null is a third answer, not a missing one.** The API returns these only
   *  to a caller holding `settings:v` — the roles that administer the screen —
   *  because which networks an organization trusts is not a row for every
   *  role's settings page. For everybody else the field is null, and the
   *  screen says the state is not theirs to read. `false` would be a false
   *  reassurance and a 403 would break a screen every role may open. */
  adminIpAllowlistEnabled: boolean | null
  adminIpAllowlistRules: number | null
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

/** The repair-authorization lifecycle (stage machine, identity/consent OTP,
 *  estimate revisions, the insurer's decision, the ZATCA-gated close), live
 *  only. Null on the fixtures: every one of those is a server transition
 *  under RLS, RBAC, SoD and the approval ceiling, and a mock that faked one
 *  would be the fake-completion this seam refuses. */
export const repairCasesApi: RepairCasesApi | null = API_URL ? createRepairCasesApi(API_URL) : null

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
    /** No money: the order is priced from the quotation's lines. `qty` is for
     *  a quotation pricing one line; `lines` names quantities per request
     *  line; neither orders min(requested, available) of every priced line. */
    body?: {
      qty?: number
      lines?: { requestLineId: string; qty: number }[]
      expectedAt?: string
      notes?: string
    },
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
  /** The order header's summary of its lines (migration 0155): line 1's part
   *  and the quantity summed; `lineCount` is how many parts that stands for. */
  partName: string
  qty: number
  lineCount: number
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


/* ── inventory valuation and the open-payables report (§A10) ───────────── */

/** The server's own stock valuation — `GET /inventory/reports/valuation`.
 *
 *  Aggregated over every part the caller can see, never over the page the
 *  caller holds. The two money figures are the same stock priced two ways,
 *  and either may be `null`: a null means "this role may not see it", never
 *  "it is zero". `basis` is the server's own decision about which figure the
 *  screen prints.
 */
export interface InventoryValuation {
  asOf: string
  trackedSkus: number
  unitsOnHand: number
  unitsReserved: number
  unitsAvailable: number
  lowCount: number
  outCount: number
  inStockCount: number
  costValueHalalas: number | null
  retailValueHalalas: number | null
  basis: 'cost' | 'retail' | 'units'
  partsWithoutCost: number
}

/** One part in the server's low-stock list — `GET /inventory/reports/low-stock`. */
export interface LowStockRow {
  _id: string
  sku: string
  name: string
  onHand: number
  reserved: number
  available: number
  reorderLevel: number
  shortfall: number
  priceHalalas: number | null
  costHalalas: number | null
}

export interface LowStockReport {
  rows: LowStockRow[]
  page: { page: number; pageSize: number; total: number; totalPages: number }
}

/** Why a capture may not go ahead, in the server's own vocabulary. The screen
 *  words it; the server never sends a sentence a screen cannot translate. */
export type CaptureBlockedBy =
  | 'none'
  | 'no_permission'
  | 'no_bill'
  | 'bill_not_payable'
  | 'bill_paid'

/** One open purchase order, as the open-payables report presents it. */
export interface OpenPayablesOrder {
  _id: string
  code: string
  supplierId: string | null
  supplierName: string
  status: string
  /** The order's own VAT-inclusive total, in halalas. */
  totalHalalas: number
  subtotalHalalas: number
  taxHalalas: number
  orderedAt: string | null
  expectedAt: string | null
  /** The supplier bill this order's goods were invoiced on, when there is one. */
  billId: string | null
  billCode: string | null
  billStatus: string | null
  /** What has been captured against that bill, in halalas. */
  billPaidHalalas: number | null
  /** What that bill still owes, in halalas — the bill's own balance. */
  billBalanceHalalas: number | null
  canCapture: boolean
  blockedBy: CaptureBlockedBy
}

/** `GET /procurement/reports/open-payables` — the Purchase Agent Payments
 *  screen's figures.
 *
 *  `openOrders` is what the organization has **committed**; `capturedPayments`
 *  is what has actually been **captured**. They are different documents'
 *  figures and are never subtracted from one another.
 *
 *  `openPurchaseOrders` is the other question: the orders whose goods have
 *  not all arrived. A received order is not among them, though it may still
 *  owe its money — so this block and `openOrders` are not the same set, and
 *  a screen that means "still to come" reads this one.
 */
export interface OpenPayablesReport {
  asOf: string
  openOrders: {
    count: number
    subtotalHalalas: number
    taxHalalas: number
    totalHalalas: number
    truncated: boolean
  }
  /** The open purchase orders — the ones whose goods have not all arrived. */
  openPurchaseOrders: {
    count: number
    totalHalalas: number
  }
  capturedPayments: { count: number; totalHalalas: number }
  capture: {
    available: boolean
    blockedBy: CaptureBlockedBy
    ceilingHalalas: number | null
  }
  orders: {
    page: { page: number; pageSize: number; total: number; totalPages: number }
    rows: OpenPayablesOrder[]
  }
}

export interface ProcurementInsightsApi {
  tasks(): Promise<ProcurementTasks>
  deliveries(view?: 'open' | 'all'): Promise<ProcurementDeliveries>
  summary(range?: { from?: string; to?: string }): Promise<ProcurementSummary>
  priceCompare(): Promise<PriceCompare>
  availability(query?: { q?: string; page?: number; pageSize?: number }): Promise<PartsAvailability>
  /** The server's own stock valuation — the figures the inventory screens print. */
  valuation(): Promise<InventoryValuation>
  /** The server's low-stock list, paginated. */
  lowStock(query?: { q?: string; page?: number; pageSize?: number }): Promise<LowStockReport>
  /** The committed open-order total and the captured-payment total, apart. */
  openPayables(query?: { page?: number; pageSize?: number }): Promise<OpenPayablesReport>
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
    async valuation() {
      return request<InventoryValuation>(`${root}/inventory/reports/valuation`)
    },
    async lowStock(query = {}) {
      return request<LowStockReport>(
        reportUrl(baseUrl, 'inventory/reports/low-stock', {
          q: query.q,
          page: query.page === undefined ? undefined : String(query.page),
          pageSize: query.pageSize === undefined ? undefined : String(query.pageSize),
        }),
      )
    },
    async openPayables(query = {}) {
      return request<OpenPayablesReport>(
        reportUrl(baseUrl, 'procurement/reports/open-payables', {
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
  /** The code the organization is on (`organizations.plan`). */
  plan: string
  /** The catalogue's names for that code (`saas_plans`), null when the
   *  catalogue does not list it. Optional: a server older than the field
   *  sends neither. */
  planName?: string | null
  planNameAr?: string | null
  requests: SubscriptionRequestRow[]
}

/** The plan as a person reads it: the catalogue's name in the reader's
 *  language, the other language's name when only that one is recorded, and
 *  the bare code only when the catalogue does not list the plan at all. */
export function subscriptionPlanLabel(overview: SubscriptionOverview, language: string): string {
  const ar = overview.planNameAr?.trim() || null
  const en = overview.planName?.trim() || null
  return (language === 'ar' ? (ar ?? en) : (en ?? ar)) ?? overview.plan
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
  /** Every module whose grants open this key: the first is the one that
   *  governs it, the rest open it as well. A setting the organization owns
   *  rather than one department owns is opened by more than one module, and
   *  the reader has to be told which grants open it. */
  modules?: string[]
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
