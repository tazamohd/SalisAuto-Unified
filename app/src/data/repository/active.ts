/** Which backend is active, the live-only API instances, and the few side APIs
 *  declared beside their instance (security, parts network, dashboard widgets,
 *  subscription). Split out of `data/repository.ts`, which re-exports
 *  everything here; import from `@/data/repository`.
 *
 *  `API_URL` is read once, when this module first loads — the tests that stub
 *  `VITE_API_URL` and re-import `@/data/repository` rely on that. */
import type { DashboardWidgetPrefRow, PartsNetworkOrderRow, PartsNetworkQuotationRow, Repository } from './rows'
import { mockRepository } from './mock'
import { createHttpRepository, request } from './http'
import {
  createApprovalsApi, createAuditLogApi, createCrmReports, createDiagnosticsApi,
  createEstimateOtpApi, createFinanceReports, createHistoryApi, createOrganizationApi,
  createWorkshopReports,
} from './apis-core'
import type {
  ApprovalsApi, AuditLogApi, CrmReportsApi, DiagnosticsApi, EstimateOtpApi, FinanceReportsApi,
  HistoryApi, OrganizationApi, WorkshopReportsApi,
} from './apis-core'
import {
  createAiReports, createHrReports, createInsuranceClaimsApi, createProcurementApi,
  createProductReports, createSupportReports,
} from './apis-lifecycle'
import type {
  AiReportsApi, HrReportsApi, InsuranceClaimsApi, ProcurementApi, ProductReportsApi,
  SupportReportsApi,
} from './apis-lifecycle'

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

/** True when writes will actually persist. A screen can use it to explain why
 *  a save button is unavailable rather than letting the click fail. */
export const isLive: boolean = httpRepository !== null

export async function createRepository(): Promise<Repository> {
  return repository
}
