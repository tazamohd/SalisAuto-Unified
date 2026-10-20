import type { EntityMeta, Paged, Query } from './types'
import type { TimeClockEntryRow } from './rows'
import type { CallLogRow } from './rows-blk013'
import { apiUrl, buildUrl, request } from './http'
import { API_URL } from './active'
import type { SubscriptionRequestRow } from './accessors'

/* One slice of `../repository.ts`, the module every importer uses. BLK-013
 * packs P–U: settings, platform administration, call center, payables, time &
 * attendance, staff scheduling. */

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
  /** Whole km a reading may fall below a vehicle's highest before it counts as
   *  an odometer rollback (CC-04). Null reads as zero. Org-level only. */
  odometerRollbackToleranceKm: number | null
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

/* ── CC-09: workshop check-in policy ── */

/** The effective per-garage check-in policy, read from
 *  `GET /workshop/check-in-policy` (`server/src/routes/workshop.ts`). Every
 *  flag is a boolean; false means the rule is off. Live only, with no fixture
 *  mock — an invented policy would be a gate the real workshop never set. */
export interface CheckInPolicy {
  requirePhoto: boolean
  conditionLog: boolean
  addOnSuggestions: boolean
  lateArrivalApproval: boolean
}

export interface CheckInPolicyApi {
  read(): Promise<CheckInPolicy>
}

export function createCheckInPolicyApi(baseUrl: string): CheckInPolicyApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async read() {
      return request<CheckInPolicy>(`${root}/workshop/check-in-policy`)
    },
  }
}

export const checkInPolicyApi: CheckInPolicyApi | null = API_URL ? createCheckInPolicyApi(API_URL) : null
/* ── end CC-09 ── */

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
      const search = apiUrl(buildUrl(root, 'credit-notes', query)).search.replace(/^\?/, '')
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

/* ── CC-01: per-job timer with pause reasons ── */

export type JobTimerStatus = 'running' | 'paused' | 'stopped'
export type JobPauseStatus = 'auto' | 'pending' | 'approved' | 'rejected'

/** A job timer, as `GET /job-timer/current` presents it. Minutes only. */
export interface JobTimerEntryRow extends EntityMeta {
  technicianId: string
  technicianName: string
  jobCardId: string
  jobCode: string
  startedAt: string
  endedAt: string | null
  status: JobTimerStatus
  pausedMinutes: number
  netMinutes: number | null
}

export interface JobPauseRow extends EntityMeta {
  jobTimeEntryId: string
  reasonCode: string
  reasonLabelEn: string
  reasonLabelAr: string
  note: string | null
  status: JobPauseStatus
  startedAt: string
  endedAt: string | null
  minutes: number | null
  approvedAt: string | null
  rejectedAt: string | null
  rejectionNote: string | null
}

export interface JobPauseReasonRow {
  _id: string | null
  code: string
  labelEn: string
  labelAr: string
  needsApproval: boolean
  requiresNote: boolean
  sort: number
}

export interface JobTimerCurrent {
  serverNow: string
  linked: boolean
  technician: { id: string; name: string } | null
  entry: JobTimerEntryRow | null
  activePause: JobPauseRow | null
  settings: { requireOpenShift: boolean; configured: boolean }
}

export interface JobTimerSettings {
  requireOpenShift: boolean
  configured: boolean
}

export interface JobTimerPauseInput {
  reasonCode: string
  note?: string
}

export interface JobTimerApi {
  current(): Promise<JobTimerCurrent>
  reasons(): Promise<{ reasons: JobPauseReasonRow[] }>
  settings(): Promise<JobTimerSettings>
  updateSettings(input: { requireOpenShift: boolean }): Promise<JobTimerSettings>
  start(jobCardId: string): Promise<JobTimerEntryRow>
  pause(input: JobTimerPauseInput): Promise<{ entry: JobTimerEntryRow; pause: JobPauseRow }>
  resume(): Promise<{ entry: JobTimerEntryRow; pause: JobPauseRow }>
  stop(): Promise<{ entry: JobTimerEntryRow }>
  pendingPauses(): Promise<{ rows: Array<JobPauseRow & { technicianName: string; jobCode: string }> }>
  approvePause(id: string, note?: string): Promise<JobPauseRow>
  rejectPause(id: string, note: string): Promise<JobPauseRow>
}

export function createJobTimerApi(baseUrl: string): JobTimerApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async current() {
      return request<JobTimerCurrent>(`${root}/job-timer/current`)
    },
    async reasons() {
      return request<{ reasons: JobPauseReasonRow[] }>(`${root}/job-timer/reasons`)
    },
    async settings() {
      return request<JobTimerSettings>(`${root}/job-timer/settings`)
    },
    async updateSettings(input) {
      return request<JobTimerSettings>(`${root}/job-timer/settings`, {
        method: 'PUT',
        body: JSON.stringify(input),
      })
    },
    async start(jobCardId) {
      return request<JobTimerEntryRow>(`${root}/job-timer/start`, {
        method: 'POST',
        body: JSON.stringify({ jobCardId }),
      })
    },
    async pause(input) {
      return request<{ entry: JobTimerEntryRow; pause: JobPauseRow }>(`${root}/job-timer/pause`, {
        method: 'POST',
        body: JSON.stringify(input),
      })
    },
    async resume() {
      return request<{ entry: JobTimerEntryRow; pause: JobPauseRow }>(`${root}/job-timer/resume`, {
        method: 'POST',
        body: '{}',
      })
    },
    async stop() {
      return request<{ entry: JobTimerEntryRow }>(`${root}/job-timer/stop`, {
        method: 'POST',
        body: '{}',
      })
    },
    async pendingPauses() {
      return request<{ rows: Array<JobPauseRow & { technicianName: string; jobCode: string }> }>(
        `${root}/job-timer/pauses/pending`,
      )
    },
    async approvePause(id, note) {
      return request<JobPauseRow>(`${root}/job-timer/pauses/${encodeURIComponent(id)}/approve`, {
        method: 'POST',
        body: JSON.stringify(note ? { note } : {}),
      })
    },
    async rejectPause(id, note) {
      return request<JobPauseRow>(`${root}/job-timer/pauses/${encodeURIComponent(id)}/reject`, {
        method: 'POST',
        body: JSON.stringify({ note }),
      })
    },
  }
}

/** The per-job timer (CC-01), live only. Null on the fixtures with no mock: an
 *  invented running timer is exactly the defect the gap state refuses. */
export const jobTimerApi: JobTimerApi | null = API_URL ? createJobTimerApi(API_URL) : null

/* ── end CC-01 ── */
