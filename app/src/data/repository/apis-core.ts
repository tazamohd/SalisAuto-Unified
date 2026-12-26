import { RepositoryError, type EntityMeta } from './types'
import type { ObdReadingRow } from './rows'
import type { InspectionMeasurement } from './rows-inspection'
import { accessToken, apiUrl, request, type ErrorBody } from './http'
import type {
  AgingQuery,
  AgingReport,
  GeneralLedger,
  GeneralLedgerQuery,
  PartnerLedgerQuery,
  PartnerLedgerReport,
  TrialBalancePeriod,
  TrialBalancePeriodQuery,
} from '@contract'

/* One slice of `../repository.ts`, the module every importer uses. Bespoke
 * live-only APIs: approvals, history, audit log, finance and CRM totals,
 * organization, integrations, customer approval, workshop analytics. */

/* --------------------------------------------------------- approval queue */

/** One pending decision in the unified queue, as `GET /approvals` presents it
 *  (F-029). Uniform across sources: a `kind` discriminates estimate /
 *  requisition / purchase order / insurance claim, but the fields a screen
 *  renders are the same. The row carries `amountHalalas` and `module` so the
 *  client's own `canApprove` reads honestly, plus the server's standing so the
 *  two cannot disagree, and `approvePath`/`rejectPath` so a mixed queue posts
 *  each decision to the endpoint that actually decides it. */
export interface ApprovalItem extends EntityMeta {
  kind:
    | 'estimate'
    | 'requisition'
    | 'purchase_order'
    | 'insurance_claim'
    | 'leave_request'
    | 'contract_version'
  module: string
  entityId: string
  reference: string
  title: string
  /** Whoever the document is with — customer, supplier, requester, policy. */
  party: string
  /** What it is about — vehicle, department. Empty where the source has none. */
  subject: string
  /** Null where the document carries no amount (a leave request). */
  amountHalalas: number | null
  amount: string | null
  /** What the person who raised it wrote. */
  note: string | null
  leave: { type: string; days: number; startDate: string; endDate: string } | null
  contract: { versionNo: number; currentValueHalalas: number | null; newValueHalalas: number | null } | null
  submittedBy: string | null
  status: string
  submittedAt: string
  approvePath: string
  /** Null where the source has no reject endpoint (a purchase order). */
  rejectPath: string | null
  /** The body that tells the two decisions apart where one endpoint takes both. */
  approveBody: { decision: string } | null
  rejectBody: { decision: string } | null
  approval: {
    canApprove: boolean
    ceilingHalalas: number | null
    withinCeiling: boolean
    isSubmitter: boolean
  }
  /** The approval chain deciding this row, when one is. */
  workflow: { stepNumber: number; stepCount: number; stepTitle: string; isCurrentApprover: boolean } | null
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
  /** `GET /audit-log/export` as CSV text. Needs `audit:x`; the server records
   *  the export in the trail itself. */
  exportCsv(query?: Pick<AuditLogQuery, 'category' | 'q'>): Promise<string>
}

export function createAuditLogApi(baseUrl: string): AuditLogApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async list(query = {}) {
      const url = apiUrl(`${root}/audit-log`)
      if (query.category) url.searchParams.set('category', query.category)
      if (query.q) url.searchParams.set('q', query.q)
      if (query.limit) url.searchParams.set('limit', String(query.limit))
      const { entries } = await request<{ entries: AuditLogEntry[] }>(url.toString())
      return entries
    },
    async exportCsv(query = {}) {
      const url = apiUrl(`${root}/audit-log/export`)
      if (query.category) url.searchParams.set('category', query.category)
      if (query.q) url.searchParams.set('q', query.q)
      /* Text, not JSON, so this cannot go through `request()`; the token and
       * the error envelope are handled the same way it would be. */
      const headers = new Headers({ accept: 'text/csv' })
      const token = accessToken()
      if (token) headers.set('authorization', `Bearer ${token}`)
      let response: Response
      try {
        response = await fetch(url.toString(), { headers, credentials: 'include' })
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

/* ------------------------------------------------- financial aggregates */

export interface ReportRange {
  /** `YYYY-MM-DD`, inclusive. Omit for an open bound. */
  from?: string
  to?: string
}

/** Notes and cash of a period, each by its own date: a note by the day it was
 *  issued, money by the day it was paid. In integer halalas. */
export interface PeriodActivity {
  creditNoteCount: number
  creditNoteHalalas: number
  debitNoteCount: number
  debitNoteHalalas: number
  /** Invoiced plus debit notes less credit notes. Not recognized revenue,
   *  which only the ledger reports. */
  netInvoicedHalalas: number
  /** The three cash figures are null for a role that may not read payments. */
  receivedHalalas: number | null
  /** Money paid back, and payments that were cancelled. */
  refundedHalalas: number | null
  /** Received less refunded. */
  collectedHalalas: number | null
}

/** The period totals `GET /invoices/summary` computes — what SalesReports and
 *  the invoice dashboards display. Every figure is integer halalas the server
 *  summed over the whole tenant scope, never a page the client added up. */
export interface InvoiceSummary {
  range: { from: string | null; to: string | null }
  /** The dated period's own notes and cash. Null when the request named no
   *  dates or picked one status. `paidHalalas` below is different: everything
   *  ever paid on the invoices issued in the period, whenever it was paid. */
  period?: PeriodActivity | null
  count: number
  invoicedHalalas: number
  subtotalHalalas: number
  vatHalalas: number
  discountHalalas: number
  paidHalalas: number
  outstandingHalalas: number
  /** Statuses listed in `byStatus` but not added into the totals above: with
   *  no status filter, the ones that are not a sale (draft, pending clearance,
   *  rejected, cancelled). Empty when a single status was asked for. */
  excludedStatuses?: string[]
  /** How many invoices still carry money owed — the payable statuses
   *  (unpaid, partly paid, overdue). The headline above is what was *billed*;
   *  this is what is still *owed*, and it is a different set. */
  payableCount?: number
  /** What those invoices still owe, in halalas. */
  payableOutstandingHalalas?: number
  /** How many of them are late, by the one shared overdue rule (the due date
   *  has passed and the invoice can still be paid), on the organization's day. */
  overdueCount?: number
  /** What the late ones owe, in halalas. */
  overdueHalalas?: number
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
  /** `GET /accounting/reports/trial-balance-by-period` (finance F1-09, F2). */
  trialBalanceByPeriod(query?: TrialBalancePeriodQuery): Promise<TrialBalancePeriod>
  /** `GET /accounting/reports/general-ledger` (finance F1-09, F2). */
  generalLedger(query: GeneralLedgerQuery): Promise<GeneralLedger>
  /** `GET /accounting/reports/aging` — the five buckets for one side of the
   *  ledger, overall and per counterparty (finance F2-09). */
  aging(query: AgingQuery): Promise<AgingReport>
  /** `GET /accounting/reports/partner-ledger` — one partner's movement on the
   *  reconcilable accounts, with a running balance (finance F2-09). */
  partnerLedger(query: PartnerLedgerQuery): Promise<PartnerLedgerReport>
  netIncomeByYear(query?: ReportRange): Promise<NetIncomeByYear>
}

export function reportUrl(
  base: string,
  path: string,
  query: Record<string, string | undefined> = {},
): string {
  const url = apiUrl(`${base.replace(/\/$/, '')}/${path}`)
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
    async trialBalanceByPeriod(query = {}) {
      return request<TrialBalancePeriod>(
        reportUrl(baseUrl, 'accounting/reports/trial-balance-by-period', {
          from: query.from,
          to: query.to,
          groupLevel: query.groupLevel === undefined ? undefined : String(query.groupLevel),
        }),
      )
    },
    async generalLedger(query) {
      return request<GeneralLedger>(
        reportUrl(baseUrl, 'accounting/reports/general-ledger', {
          accountId: query.accountId,
          from: query.from,
          to: query.to,
        }),
      )
    },
    async aging(query) {
      return request<AgingReport>(
        reportUrl(baseUrl, 'accounting/reports/aging', { side: query.side, asOf: query.asOf }),
      )
    },
    async partnerLedger(query) {
      return request<PartnerLedgerReport>(
        reportUrl(baseUrl, 'accounting/reports/partner-ledger', {
          partnerId: query.partnerId,
          from: query.from,
          to: query.to,
          accountId: query.accountId,
        }),
      )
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

/** The fields `PATCH /organization` accepts (`organizationProfileUpdate` in the
 *  contract); each is optional and `null` clears a number. */
export interface OrgProfilePatch {
  name?: string
  nameAr?: string | null
  vatNumber?: string | null
  crNumber?: string | null
}

export interface OrganizationApi {
  taxProfile(): Promise<OrgTaxProfile>
  /** Writes the organization's own registration identity. The server answers
   *  403 to a role without `admin` edit and 400 to a malformed VAT or CR. */
  updateProfile(patch: OrgProfilePatch): Promise<OrgTaxProfile>
}

export function createOrganizationApi(baseUrl: string): OrganizationApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async taxProfile() {
      return request<OrgTaxProfile>(`${root}/organization`)
    },
    async updateProfile(patch) {
      return request<OrgTaxProfile>(`${root}/organization`, { method: 'PATCH', body: JSON.stringify(patch) })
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
 *  id is a 400.
 *
 *  A verified code on its own signs nothing. `sign` is the third step
 *  (`POST /estimates/:id/customer-sign`): the captured signature — drawn, or
 *  typed with a consent tick — together with the `challengeId` that `verify`
 *  just proved. The server writes the signature columns and the evidence row
 *  and leaves `status` alone: the customer saying yes is not the shop
 *  authorising the spend. */
export interface EstimateCustomerSignBody {
  challengeId: string
  /** The version and total the customer was shown. The server refuses (409
   *  `version_conflict`) once the estimate has moved on. */
  version: number
  totalHalalas: number
  signatureShape: 'drawn' | 'typed'
  signatureSvgPath?: string
  fullName?: string
  consent?: boolean
}
export interface EstimateCustomerSignOutcome {
  signed: true
  challengeId: string
  customerSignedAt: string
  estimateStatus: 'draft' | 'sent' | 'approved' | 'rejected' | 'expired'
  evidenceId: string
}
export interface EstimateOtpApi {
  request(estimateId: string): Promise<{ challengeId: string; expiresAt: string; destination: string }>
  verify(
    estimateId: string,
    challengeId: string,
    code: string,
  ): Promise<{ verified: boolean; challengeId?: string; reason?: string; attemptsLeft?: number }>
  sign(estimateId: string, body: EstimateCustomerSignBody): Promise<EstimateCustomerSignOutcome>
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
  /** Present when the link was sent to the customer: the channel, and what the
   *  messaging boundary answered — an acceptance at best, never a delivery. */
  delivery?: { channel: 'sms' | 'whatsapp'; outcome: ApprovalLinkDeliveryOutcome } | null
}

/** Mirrors `approvalLinkDeliveryOutcome` in `packages/contract/src/entities/approval.ts`. */
export type ApprovalLinkDeliveryOutcome = 'accepted' | 'sent_mock' | 'unavailable' | 'opted_out' | 'no_phone' | 'failed'

/** The totals of a partial selection, as `POST /public/estimates/:token/quote` computes them. */
export interface PublicQuote {
  subtotalHalalas: number
  taxHalalas: number
  totalHalalas: number
}

/** The shape `GET /public/estimates/:token` returns. Enough for the
 *  customer-approval page to render the estimate context, line items, the
 *  totals the server computed, and the version bound to this link. */
export interface PublicEstimateFinding {
  id: string
  item: string
  itemAr: string | null
  /** What the advisor wrote for the customer. */
  note: string | null
  measurements: InspectionMeasurement[]
  /** Read one with `PublicEstimateApi.photo`. */
  photoIds: string[]
}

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
    /** The job card's number; null when the estimate has no job card. */
    jobCode?: string | null
  }
  customer: { name: string }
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
    /** From the worst inspection finding behind the line; null when none was
     *  released to the customer. */
    urgency?: 'critical' | 'due' | 'advisory' | null
    /** The findings behind the line that the advisor released. */
    findings?: PublicEstimateFinding[]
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
  /** On `approve` this is still the pre-sign status (normally `sent`): the
   *  customer's acceptance is not the workshop's approval. */
  estimateStatus: 'draft' | 'sent' | 'approved' | 'rejected' | 'expired'
  /** The estimate total after the sign — on a partial acceptance, the total of
   *  the accepted lines. */
  totalHalalas: number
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
  /** The declined-job reason code, mirrored from `declinedJobReasonCategory`.
   *  Required on `reject`, and nothing the other two actions take: the server
   *  files every
   *  line of a declined estimate under this code, and the declined-jobs report
   *  groups the shop's lost revenue by it (CC-09 W10). */
  reasonCategory?: 'cost' | 'timing' | 'second_opinion' | 'not_urgent' | 'trust' | 'other'
  challengeId: string
}

/** The staff-side approval-link API. Live only — issuing or revoking a link
 *  is a server transition under the same audit discipline the staff approve
 *  action is. The mock cannot fake one without inventing a token hash. */
export interface ApprovalLinksApi {
  /** `deliver` also sends the link to the customer's phone on that channel. */
  issue(estimateId: string, deliver?: { channel: 'sms' | 'whatsapp' }): Promise<ApprovalLinkIssued>
  revoke(estimateId: string, reason: string): Promise<{ id: string | null; revoked: boolean }>
}

export function createApprovalLinksApi(baseUrl: string): ApprovalLinksApi {
  const root = baseUrl.replace(/\/$/, '')
  const est = (id: string) => `${root}/estimates/${encodeURIComponent(id)}`
  return {
    async issue(estimateId, deliver) {
      return request<ApprovalLinkIssued>(`${est(estimateId)}/issue-approval-link`, {
        method: 'POST',
        body: JSON.stringify(deliver ? { deliver } : {}),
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
  /** One inspection photo's bytes. Refused once the link is used or
   *  has expired. */
  photo(token: string, photoId: string): Promise<Blob>
  requestOtp(token: string): Promise<PublicOtpRequested>
  /** `challengeId` is the one `requestOtp` returned — the server verifies the
   *  code against that challenge and this estimate only. */
  verifyOtp(
    token: string,
    challengeId: string,
    code: string,
  ): Promise<PublicOtpVerified | { verified: false; reason: string; attemptsLeft?: number }>
  sign(token: string, body: PublicSignInput): Promise<PublicSignResult>
  /** The server's totals for the lines the customer has ticked. */
  quote(token: string, acceptedLineIds: readonly string[]): Promise<PublicQuote>
}

export function createPublicEstimateApi(baseUrl: string): PublicEstimateApi {
  const root = baseUrl.replace(/\/$/, '')
  const est = (token: string) => `${root}/public/estimates/${encodeURIComponent(token)}`
  return {
    async load(token) {
      return request<PublicEstimate>(est(token))
    },
    async photo(token, photoId) {
      const response = await fetch(`${est(token)}/photos/${encodeURIComponent(photoId)}`)
      if (!response.ok) throw new Error(`photo refused: ${response.status}`)
      return response.blob()
    },
    async requestOtp(token) {
      return request<PublicOtpRequested>(`${est(token)}/request-otp`, {
        method: 'POST',
        body: '{}',
      })
    },
    async verifyOtp(token, challengeId, code) {
      return request(`${est(token)}/verify-otp`, {
        method: 'POST',
        body: JSON.stringify({ challengeId, code }),
      })
    },
    async sign(token, body) {
      return request<PublicSignResult>(`${est(token)}/sign`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
    async quote(token, acceptedLineIds) {
      return request<PublicQuote>(`${est(token)}/quote`, {
        method: 'POST',
        body: JSON.stringify({ acceptedLineIds }),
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
    async sign(estimateId, body) {
      return request(`${estimate(estimateId)}/customer-sign`, {
        method: 'POST',
        body: JSON.stringify(body),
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
