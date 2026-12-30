import { request } from './http'
import { type OrgTaxProfile, type PeriodActivity, reportUrl } from './apis-core'
import { API_URL } from './active'
import type { OrgDecisionRow } from './accessors'

/* One slice of `../repository.ts`, the module every importer uses. BLK-013
 * wave 2 packs AA, AH and AJ: statements, budgets, BI, portals, org decisions
 * editor, pricing. */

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

export const financeStatements: FinanceStatementsApi | null = API_URL ? /* @__PURE__ */ createFinanceStatementsApi(API_URL) : null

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

export const budgetsApi: BudgetsApi | null = API_URL ? /* @__PURE__ */ createBudgetsApi(API_URL) : null

/* ----------------------------------------------------------- sales targets */

export interface SalesTargetRow {
  id: string
  code: string
  periodStart: string
  periodEnd: string
  targetHalalas: number
  /** Invoiced sales over the target's own period, derived server-side. */
  achievementHalalas: number
  varianceHalalas: number
  notes: string | null
  version: number
  createdAt: string | null
}

/** `GET /sales-targets`. */
export interface SalesTargetList {
  achievementScope: 'organization' | 'branch'
  saleStatusesExcluded: string[]
  rows: SalesTargetRow[]
  totals: {
    count: number
    targetHalalas: number
    achievementHalalas: number
  }
}

export interface SalesTargetCreateInput {
  periodStart: string
  periodEnd: string
  targetHalalas: number
  notes?: string
}

export interface SalesTargetsApi {
  list(): Promise<SalesTargetList>
  create(input: SalesTargetCreateInput): Promise<SalesTargetRow>
  update(
    id: string,
    patch: { targetHalalas?: number; periodStart?: string; periodEnd?: string; notes?: string | null; version: number },
  ): Promise<SalesTargetRow>
  remove(id: string): Promise<void>
}

export function createSalesTargetsApi(baseUrl: string): SalesTargetsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async list() {
      return request<SalesTargetList>(`${root}/sales-targets`)
    },
    async create(input) {
      return request<SalesTargetRow>(`${root}/sales-targets`, { method: 'POST', body: JSON.stringify(input) })
    },
    async update(id, patch) {
      return request<SalesTargetRow>(`${root}/sales-targets/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      })
    },
    async remove(id) {
      await request<void>(`${root}/sales-targets/${encodeURIComponent(id)}`, { method: 'DELETE' })
    },
  }
}

export const salesTargetsApi: SalesTargetsApi | null = API_URL ? /* @__PURE__ */ createSalesTargetsApi(API_URL) : null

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
  invoices: { count: number; invoicedHalalas: number; paidHalalas: number; outstandingHalalas: number } & Partial<PeriodActivity>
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
  /** Issue dates. Null when none of the customer's invoices carries one. */
  firstInvoiceOn: string | null
  lastInvoiceOn: string | null
  lastInvoiceEverOn: string | null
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

/** One service category's revenue, from the paid invoice lines that carry it. */
export interface RevenueByServiceCategory {
  /** The catalog's own `canned_jobs.category`. The server names the lines no
   *  single category claims `uncategorised`; the screen shows that bucket in
   *  the reader's own language rather than as an English word. */
  category: string
  lines: number
  invoices: number
  netHalalas: number
  paidHalalas: number
  shareOfNetBps: number | null
  shareOfPaidBps: number | null
}

/** `GET /bi/reports/revenue-by-service`.
 *
 *  The reconciliation block is the point of the report: it carries the
 *  invoices' own totals beside the categories' sum, so a reader can check
 *  that the categories are the invoices rather than take it on trust. */
export interface RevenueByServiceReport {
  period: StatementPeriod
  basis: {
    invoices: 'paid'
    datedBy: string
    excludedStatuses: string[]
    categorySource: string
    attribution: string
  }
  byCategory: RevenueByServiceCategory[]
  uncategorised: { lines: number; netHalalas: number; paidHalalas: number }
  reconciliation: {
    invoices: number
    lines: number
    invoiceSubtotalHalalas: number
    lineNetHalalas: number
    categoryNetHalalas: number
    netRoundingHalalas: number
    invoicePaidHalalas: number
    categoryPaidHalalas: number
    paidRoundingHalalas: number
  }
}

/** `GET /crm/reports/first-visit-conversion`.
 *
 *  `definition` is the report's own statement of what "converted" means, in
 *  the server's words, so the screen never has to paraphrase a definition the
 *  server also has to hold to. */
export interface FirstVisitConversionReport {
  period: StatementPeriod
  definition: {
    visit: string
    firstVisit: string
    converted: string
    datedBy: string
    byMonth: string
  }
  returnWindow: { days: number | null; configured: boolean; decision: string; settingKey: string }
  counts: {
    firstVisits: number
    converted: number | null
    returnedEver: number
    conversionRateBps: number | null
    returnedEverRateBps: number | null
  }
  byMonth: {
    month: string
    firstVisits: number
    converted: number | null
    returnedEver: number
    conversionRateBps: number | null
    returnedEverRateBps: number | null
  }[]
  monthlyReconciles: boolean
}

export interface BiReportsApi {
  overview(query?: PeriodQuery): Promise<BiOverview>
  profit(query?: PeriodQuery): Promise<ProfitReport>
  heatmap(query?: PeriodQuery): Promise<HeatmapReport>
  kpis(month?: string): Promise<KpiReport>
  customerValue(query?: PeriodQuery): Promise<CustomerValueReport>
  revenueByService(query?: PeriodQuery): Promise<RevenueByServiceReport>
  firstVisitConversion(query?: PeriodQuery): Promise<FirstVisitConversionReport>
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
    async revenueByService(query = {}) {
      return request<RevenueByServiceReport>(reportUrl(baseUrl, 'bi/reports/revenue-by-service', periodParams(query)))
    },
    async firstVisitConversion(query = {}) {
      return request<FirstVisitConversionReport>(
        reportUrl(baseUrl, 'crm/reports/first-visit-conversion', periodParams(query)),
      )
    },
  }
}

export const biReports: BiReportsApi | null = API_URL ? /* @__PURE__ */ createBiReportsApi(API_URL) : null

/* ------------------------------------------------------------------ portals */

import type { CustomerPortalProfile, PortalProfilePatch } from './portal-profile-types'
export type { PortalPrefs, PortalProfilePatch, CustomerPortalProfile } from './portal-profile-types'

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
    /** Every invoice the customer holds, what they have paid over all of
     *  them, and how many are paid in full (the Payments screen's tiles). */
    invoicesTotal: number
    paidHalalas: number
    invoicesSettled: number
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
  /** The technician's own requests for more parts (GL-05). No prices. */
  partRequests: PartRequest[]
}

/** One technician part request (GL-05, `routes/part-requests.ts`). */
export interface PartRequest {
  id: string
  code: string
  status: 'requested' | 'approved' | 'declined' | 'issued'
  jobCardId: string
  jobCode: string
  vehicle: string | null
  technicianName: string
  requestedBy: string
  description: string
  partSku: string | null
  /** The catalogue part it was raised for; null when none was picked. */
  partId: string | null
  qty: number
  reason: string
  decidedBy: string | null
  decidedAt: string | null
  decisionNote: string | null
  issuedBy: string | null
  issuedAt: string | null
  issuedPartSku: string | null
  createdAt: string | null
}

export interface PartRequestCreate {
  jobCardId: string
  description: string
  partSku?: string
  qty: number
  reason: string
}

/** `GET /part-requests`: the queue, and who may decide it (D-096). */
export interface PartRequestQueue {
  rows: PartRequest[]
  /** Per open request, by id: what to know before approving or issuing it. */
  warnings?: Record<string, { noApprovedEstimate: boolean; duplicateCodes: string[] }>
  approval: { decision: string; key: string; configured: boolean; roles: string[]; canDecide: boolean }
  canIssue: boolean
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

/** The technician's own job counts (4.3.1).
 *
 *  `assigned` is the one figure: the job cards assigned to this technician
 *  that are still open. Finished (completed or delivered) and cancelled cards
 *  are not open assignments, so they are left out — and the server says which,
 *  rather than leaving a reader to infer it. */
export interface TechnicianJobSummary {
  technicianId: string
  assigned: number
  total: number
  byStatus: Record<string, number>
  excludedStatuses: string[]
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
  createPartRequest(body: PartRequestCreate): Promise<PartRequest>
  technicianJobSummary(): Promise<TechnicianJobSummary>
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
    async createPartRequest(body) {
      return request<PartRequest>(`${root}/portal/technician/part-requests`, { method: 'POST', body: JSON.stringify(body) })
    },
    async technicianJobSummary() {
      return request<TechnicianJobSummary>(`${root}/portal/technician/job-summary`)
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
export const portalApi: PortalApi | null = API_URL ? /* @__PURE__ */ createPortalApi(API_URL) : null

/* ------------------------------------------ GL-05 — technician part requests */

/** The staff side of a technician's part request: the approver's decision and
 *  the storekeeper's issue. */
export interface PartRequestsApi {
  list(status?: PartRequest['status']): Promise<PartRequestQueue>
  approve(id: string, note?: string): Promise<PartRequest>
  decline(id: string, note: string): Promise<PartRequest>
  issue(id: string, partId?: string): Promise<{ request: PartRequest; part: { id: string; sku: string; onHand: number } }>
}

export function createPartRequestsApi(baseUrl: string): PartRequestsApi {
  const root = baseUrl.replace(/\/$/, '')
  const action = (id: string, verb: string) => `${root}/part-requests/${encodeURIComponent(id)}/${verb}`
  return {
    async list(status) {
      return request<PartRequestQueue>(`${root}/part-requests${status ? `?status=${encodeURIComponent(status)}` : ''}`)
    },
    async approve(id, note) {
      return request<PartRequest>(action(id, 'approve'), { method: 'POST', body: JSON.stringify(note ? { note } : {}) })
    },
    async decline(id, note) {
      return request<PartRequest>(action(id, 'decline'), { method: 'POST', body: JSON.stringify({ note }) })
    },
    async issue(id, partId) {
      return request<{ request: PartRequest; part: { id: string; sku: string; onHand: number } }>(action(id, 'issue'), {
        method: 'POST',
        body: JSON.stringify(partId ? { partId } : {}),
      })
    },
  }
}

/** Null on the fixtures, with no mock: a request queue is people's real work,
 *  and a fixture one would be a queue nobody raised. */
export const partRequestsApi: PartRequestsApi | null = API_URL ? /* @__PURE__ */ createPartRequestsApi(API_URL) : null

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
  | { kind: 'paymentTerm' }
  | { kind: 'boolean' }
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

export const orgDecisionsEditor: OrgDecisionsEditorApi | null = API_URL ? /* @__PURE__ */ createOrgDecisionsEditorApi(API_URL) : null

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

export const organizationProfile: OrganizationProfileApi | null = API_URL ? /* @__PURE__ */ createOrganizationProfileApi(API_URL) : null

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
export const predictiveApi: PredictiveApi | null = API_URL ? /* @__PURE__ */ createPredictiveApi(API_URL) : null
