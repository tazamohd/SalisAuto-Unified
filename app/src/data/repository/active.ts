import type { Repository } from './collections'
import { deferredFixtureRepository } from './deferred-fixtures'
import { createHttpRepository } from './http'
import {
  type ApprovalsApi,
  type AuditLogApi,
  createApprovalsApi,
  createAuditLogApi,
  createCrmReports,
  createCustomerReports,
  createFinanceReports,
  createHistoryApi,
  createWorkshopReports,
  type CrmReportsApi,
  type CustomerReportsApi,
  type FinanceReportsApi,
  type HistoryApi,
  type WorkshopReportsApi,
} from './apis-core'
import {
  type AiReportsApi,
  createAiReports,
  createHrReports,
  type HrReportsApi,
} from './apis-lifecycle'
import { type AccountingSettingsApi, createAccountingSettingsApi } from './apis-accounting-settings'

/* One slice of `../repository.ts`, the module every importer uses. The choice
 * of backend (`API_URL`, `repository`) and the first live-only accessors. */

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

/** The backend every screen reads through.
 *
 *  On the fixtures this is the deferred handle, not the mock itself: the rows
 *  load on the first collection call instead of at module scope, which is what
 *  keeps `generated/tables.ts` out of the entry chunk. The mock is still
 *  reachable as `mockRepository` for the tests that arrange rows directly, and
 *  both resolve to the same collection objects — see `./deferred-fixtures`. */
export const repository: Repository = httpRepository ?? deferredFixtureRepository

/** The financial aggregates (§A10), live only against the API. Null on the
 *  fixtures: a period total or a trial balance is a server computation, and a
 *  mock that invented one would be the fake-completion this seam refuses. A
 *  screen reads it when `isLive`, and shows the §A10 gap notice otherwise. */
export const financeReports: FinanceReportsApi | null = API_URL
  ? createFinanceReports(API_URL)
  : null

/** The default-accounts settings (finance F1-03, screen F1-09), live only
 *  against the API: on the fixtures there is no organization to configure. */
export const accountingSettingsApi: AccountingSettingsApi | null = API_URL
  ? createAccountingSettingsApi(API_URL)
  : null

/** The customer-review totals (§A10), live only against the API. Null on the
 *  fixtures for the same reason `financeReports` is: a review count and a mean
 *  rating are computations over every row in the tenant, and a mock that
 *  invented them would be the fake completion this seam refuses. The reviews
 *  list itself is real on both builds — only these totals need the server, and
 *  the screen says so rather than summing the page it holds. */
export const crmReports: CrmReportsApi | null = API_URL ? createCrmReports(API_URL) : null

/** The customer-registry counts by type (live-audit B7), live only against the
 *  API. On the fixtures the screen falls back to the `pageSize=1` list reads it
 *  always used — the fixtures serve those locally, so nothing is invented. */
export const customerReports: CustomerReportsApi | null = API_URL ? createCustomerReports(API_URL) : null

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
