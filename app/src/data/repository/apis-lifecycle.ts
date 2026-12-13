import type { MutationOptions } from './types'
import type {
  InsuranceClaimRow,
  PurchaseOrderLineRow,
  PurchaseOrderRow,
  RequisitionLineRow,
  RequisitionRow,
  InsuranceCaseSummary,
  InsuranceRepairAuthorizationRow,
  InsuranceClaimSupplementRow,
  InsuranceAuthorizationInput,
  InsuranceSupplementInput,
  InsuranceSupplementRespondInput,
} from './rows'
import { request } from './http'
import type { TimesheetSummary } from './apis-core'

/** The approval chain a requisition decision walked, mirroring
 *  `workflowRunView` in `@salis/contract` — the server's shape, declared here
 *  because this layer deliberately does not depend on the contract package
 *  (the same reason `compliance-types.ts` and `useCollection.ts` restate
 *  theirs). Only the fields these screens read are restated.
 *
 *  `pending` is the one that matters: true means a further signature is owed
 *  and the requisition is deliberately still `submitted`. */
export interface RequisitionWorkflowView {
  id: string
  status: string
  pending: boolean
  stepCount: number
  currentStepNumber: number
  steps: {
    index: number
    title: string
    approverRole: string
    decision: string
    decidedBy: string | null
    decidedAt: string | null
    reason: string | null
  }[]
}

/** A requisition decision's response: the row, plus the approval chain that
 *  decided it when the organization has one running (V5-09). Null or absent
 *  where no chain is drawn, which is the unchanged single-step case. */
export type RequisitionDecision = RequisitionRow & {
  workflow?: RequisitionWorkflowView | null
}

/* One slice of `../repository.ts`, the module every importer uses. Bespoke
 * live-only APIs: leaderboard, AI usage, support queue, insurance-claim and
 * procurement lifecycles, financial-product aggregates. */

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

  /* ── CC-02: the five KPIs, and the inputs each was divided from ──────────
   *
   * Every ratio is in basis points (10_000 = 100%) and is **null when its
   * denominator is 0** — a technician who clocked no time has no
   * productivity, not 0% productivity. The screen prints "—" for null.
   *
   * The inputs are carried beside the ratios on purpose: a reader can check
   * the division instead of trusting it, and a column of "—" is explained by
   * the input that is 0 rather than looking like a bug. The formulas
   * themselves are in `formulas` on the response, from
   * `@salis/contract/rules`' `KPI_FORMULAS`. */
  /** Expected minutes summed over their completed jobs that carry one. */
  expectedMinutes: number
  /** How many of those completed jobs carry an expected duration at all. */
  jobsWithExpected: number
  /** CC-01 net timer minutes on those jobs (clocked less approved pauses). */
  netMinutes: number
  /** Clocked attendance minutes from the punch ledger. */
  attendedMinutes: number
  /** Published rostered minutes, 0 when the technician is not rostered. */
  scheduledMinutes: number
  /** Comebacks raised against their completed jobs. */
  comebackJobs: number
  /** How many of their completed jobs came back at least once. */
  jobsWithComeback: number
  /** expectedMinutes / attendedMinutes. Withheld while no job of theirs
   *  carries an expected duration — 0% would be a claim about them. */
  productivityBps: number | null
  /** expectedMinutes / netMinutes. Above 10_000 means the work beat its
   *  expectation, and is not clamped. */
  efficiencyBps: number | null
  /** comebackJobs / completedJobs. Can exceed 10_000 (a job redone twice). */
  reworkBps: number | null
  /** (completedJobs − jobsWithComeback) / completedJobs — first-time-right. */
  qualityBps: number | null
  /** attendedMinutes / scheduledMinutes. Null when nothing is rostered. */
  attendanceBps: number | null
}

/** One formula as the server states it, so the help text prints the arithmetic
 *  the API actually performed. `expression` is arithmetic over named
 *  quantities and is deliberately untranslated; the sentence beside it on the
 *  screen is what carries the Arabic. */
export interface TechnicianKpiFormula {
  metric: string
  unit: string
  expression: string
}

export interface TechnicianLeaderboard {
  /** The metric the server ordered by, named rather than implied. */
  rankedBy: string
  /** The job statuses counted as completed work. */
  completedStatuses: string[]
  /** Invoice statuses left out of the invoiced total. */
  excludedInvoiceStatuses: string[]
  /** CC-02: the formulas behind the five KPI columns. */
  formulas: TechnicianKpiFormula[]
  counted: {
    technicians: number
    jobCards: number
    assignedJobCards: number
    completedJobCards: number
    ratedJobCards: number
    invoices: number
    /** How many comeback links exist at all. Zero means nothing was
     *  recorded — which is not the same claim as "no work came back". */
    comebackLinks: number
    /** How many job cards carry an expected duration. Zero means the garage
     *  has not started setting them, which is why the two expected-duration
     *  KPIs read "—". */
    jobCardsWithExpected: number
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

/** One person holding tickets, and how many.
 *
 *  `name` is null when the stored assignee id matches no user this tenant can
 *  see. The server leaves it null rather than echoing the id back as a name, so
 *  a caller that cannot name someone says so instead of printing an id dressed
 *  up as one. */
export interface SupportAssignee {
  id: string
  name: string | null
  tickets: number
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
  /** Every assignee in the queue, not just the page the client holds — so a
   *  ticket on any page can be shown against a name. Unheld tickets are absent:
   *  they have nobody to name, and `unassigned` already counts them. */
  assignees: readonly SupportAssignee[]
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
  /** NS7: optional join to a recorded incident. When present the server keeps
   *  the claim's case fields consistent with that incident. */
  incidentId?: string
  incidentType?: string
  faultStatus?: string
  reportSource?: string
  reportReference?: string
  liabilityStatus?: string
  coverageStatus?: string
}

export interface InsuranceClaimsApi {
  submit(input: InsuranceClaimSubmit, options?: MutationOptions): Promise<InsuranceClaimRow>
  approve(
    id: string,
    body?: { approvedAmountHalalas?: number; reason?: string },
  ): Promise<InsuranceClaimRow>
  reject(id: string, reason: string): Promise<InsuranceClaimRow>
  pay(id: string): Promise<InsuranceClaimRow>
  /** NS7: the seven case answers for one claim. A read, not a transition —
   *  still live-only, because the case panel has nothing honest to show on
   *  fixtures and inventing case facts would be the fake this seam refuses. */
  caseSummary(id: string): Promise<InsuranceCaseSummary>
  /** NS7: commit a repair permit against an approved claim. Ceiling-gated
   *  server-side; a second authorization supersedes the live one. */
  authorize(id: string, body: InsuranceAuthorizationInput): Promise<InsuranceRepairAuthorizationRow>
  /** NS7: request more cover against an open claim. */
  requestSupplement(id: string, body: InsuranceSupplementInput): Promise<InsuranceClaimSupplementRow>
  /** NS7: the insurer's decision on a pending supplement. */
  respondToSupplement(
    id: string,
    body: InsuranceSupplementRespondInput,
  ): Promise<InsuranceClaimSupplementRow>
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
    async caseSummary(id) {
      return request<InsuranceCaseSummary>(`${claim(id)}/case`)
    },
    async authorize(id, body) {
      return request<InsuranceRepairAuthorizationRow>(`${claim(id)}/authorize`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
    async requestSupplement(id, body) {
      return request<InsuranceClaimSupplementRow>(`${claim(id)}/supplements`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
    async respondToSupplement(id, body) {
      return request<InsuranceClaimSupplementRow>(
        `${root}/insurance-supplements/${encodeURIComponent(id)}/respond`,
        { method: 'POST', body: JSON.stringify(body) },
      )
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
  /** The requisition as it stands after the decision, plus the approval chain
   *  that decided it when one is running (V5-09). `workflow.pending` true means
   *  a further signature is owed and the requisition is deliberately still
   *  `submitted` — a caller that reports "approved" on that is lying to the
   *  person who just signed. Null where the organization has drawn no chain,
   *  which is the unchanged single-step case. */
  approveRequisition(id: string, reason?: string): Promise<RequisitionDecision>
  rejectRequisition(id: string, reason: string): Promise<RequisitionRow>
  requisitionLines(id: string): Promise<{ rows: RequisitionLineRow[] }>
  raisePurchaseOrder(input: PurchaseOrderInput, options?: MutationOptions): Promise<PurchaseOrderRow>
  updatePurchaseOrder(
    id: string,
    patch: Partial<PurchaseOrderInput>,
    options?: MutationOptions,
  ): Promise<PurchaseOrderRow>
  approvePurchaseOrder(id: string, reason?: string): Promise<PurchaseOrderRow>
  /** Publishes an approved order to the supplier's portal — the step that
   *  makes it visible to the supplier at all. */
  sendPurchaseOrder(id: string, reason?: string): Promise<PurchaseOrderRow>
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
      return request<RequisitionDecision>(`${req(id)}/approve`, {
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
    async sendPurchaseOrder(id, reason) {
      return request<PurchaseOrderRow>(`${po(id)}/send`, {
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
