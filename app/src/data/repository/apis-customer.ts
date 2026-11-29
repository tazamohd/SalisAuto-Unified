import { RepositoryError } from './types'
import { accessToken, type ErrorBody, request } from './http'
import { API_URL } from './active'
import type { OdooImportEntity, OdooImportResult } from '@contract'

/* One slice of `../repository.ts`, the module every importer uses. BLK-013
 * wave 2 packs AH1 and AG: customer app, restore drills, data transfer,
 * loyalty, referrals, automation, reminders, chat. */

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

/** One policy on the customer's own cover, as `GET /customer-app/insurance`
 *  serves it. Money is integer halalas; dates are `YYYY-MM-DD`. */
export interface CustomerPolicyView {
  id: string
  policyNumber: string
  insurer: string
  type: string
  holder: string
  vehicleId: string | null
  vehicleLabel: string
  coverageHalalas: number
  startDate: string
  endDate: string
  status: string
}

/** One claim the customer can reach through a stored link: the policy it sits
 *  on, or the incident it names. Claims carry no `customerId` on the server. */
export interface CustomerClaimView {
  id: string
  claimNumber: string
  policyNumber: string
  vehicleLabel: string
  amountClaimedHalalas: number
  amountApprovedHalalas: number | null
  status: string
  incidentDate: string
  description: string
  incidentType: string
  faultStatus: string
  coverageStatus: string
  nextAction: string | null
  nextUpdateDue: string | null
}

/** One incident recorded against this customer. */
export interface CustomerIncidentView {
  id: string
  incidentNumber: string
  occurredAt: string
  location: string
  city: string
  description: string
  incidentType: string
  faultStatus: string
  reportSource: string
  reportReference: string | null
}

/** `GET /customer-app/insurance` — the customer's own cover, claims and
 *  incidents. `canFileClaim` is false: the customer role holds no `insurance:c`
 *  (F-034), so filing stays a workshop act and this surface offers no control
 *  that would 403. */
export interface CustomerInsuranceOverview {
  policies: CustomerPolicyView[]
  claims: CustomerClaimView[]
  incidents: CustomerIncidentView[]
  canFileClaim: false
}

/** What the customer types when recording an incident. No `customerId`: the
 *  server stamps the session's linked customer. */
export interface CustomerIncidentInput {
  occurredAt: string
  location?: string
  city?: string
  description: string
  incidentType?: string
  faultStatus?: string
  reportSource?: string
  reportReference?: string
}

export interface CustomerInsuranceApi {
  overview(): Promise<CustomerInsuranceOverview>
  recordIncident(input: CustomerIncidentInput): Promise<CustomerIncidentView>
}

export function createCustomerInsuranceApi(baseUrl: string): CustomerInsuranceApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async overview() {
      return request<CustomerInsuranceOverview>(`${root}/customer-app/insurance`)
    },
    async recordIncident(input) {
      return request<CustomerIncidentView>(`${root}/customer-app/insurance/incidents`, {
        method: 'POST',
        body: JSON.stringify(input),
      })
    },
  }
}

export const customerInsuranceApi: CustomerInsuranceApi | null = API_URL
  ? createCustomerInsuranceApi(API_URL)
  : null

/** One of the borrower's own loan contracts, as `GET /customer-app/loans`
 *  serves it (mirrors `CustomerLoanView` in `@salis/contract`). Money is
 *  integer halalas, decided by the server at origination. */
export interface CustomerLoanView {
  id: string
  contractNumber: string
  status: 'active' | 'settled' | 'defaulted' | 'cancelled'
  principalHalalas: number
  rateBps: number
  termMonths: number
  startDate: string
  monthlyInstalmentHalalas: number
}

export interface CustomerLoansApi {
  list(): Promise<{ contracts: CustomerLoanView[] }>
}

export function createCustomerLoansApi(baseUrl: string): CustomerLoansApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async list() {
      return request<{ contracts: CustomerLoanView[] }>(`${root}/customer-app/loans`)
    },
  }
}

export const customerLoansApi: CustomerLoansApi | null = API_URL ? createCustomerLoansApi(API_URL) : null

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
export type OdooImportEntityKey = OdooImportEntity
export type { OdooImportResult }

/** The columns each entity's import accepts — the contract create schema's
 *  field names, not the export's presented keys (`IMPORT_SPECS`). */
export const IMPORT_COLUMNS: Readonly<Record<ImportEntityKey, readonly string[]>> = {
  customers: ['name', 'phone', 'email', 'type', 'notes'],
  vehicles: ['plate', 'makeModel', 'customerId', 'ownerName', 'vin', 'mileageKm', 'tankCapacityLitres', 'status'],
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

/* ── MM-08 · notification preferences and marketing consent ──
 * `GET /customer-app/notification-preferences` — the whole channel × event grid
 * with each event's default filled in, so the screen renders a complete matrix
 * without re-implementing the rule that marketing defaults off.
 * `defaultEnabled` travels with every row for that reason.
 * The wire shapes are transcribed from
 * `packages/contract/src/entities/customer-notification-preferences.ts`. */
export type NotificationChannel = 'email' | 'sms' | 'whatsapp'
export type NotificationEvent =
  | 'service'
  | 'estimate'
  | 'invoice'
  | 'appointment'
  | 'message'
  | 'marketing'

export interface CustomerNotificationPreferenceView {
  channel: NotificationChannel
  event: NotificationEvent
  enabled: boolean
  /** What this row is with no preference recorded. Marketing is false. */
  defaultEnabled: boolean
  /** Null until the customer has actually changed this switch. */
  updatedAt: string | null
}

export interface MarketingConsentView {
  channel: NotificationChannel
  granted: boolean
  decidedAt: string | null
  policyVersion: string | null
  source: string | null
}

export interface CustomerNotificationPreferences {
  rows: CustomerNotificationPreferenceView[]
  consent: MarketingConsentView[]
  policyVersion: string
  marketingRequiresConsent: boolean
  /** Channels the customer has expressed nothing on yet. */
  unconfigured: NotificationChannel[]
  /** False when the account is not linked to a customer record, so the grid is
   *  all defaults and a change could not be saved anywhere. */
  linked: boolean
}

export interface CustomerNotificationPreferencesApi {
  read(): Promise<CustomerNotificationPreferences>
  set(channel: NotificationChannel, event: NotificationEvent, enabled: boolean): Promise<CustomerNotificationPreferenceView & { changed: boolean }>
  /** Granting or withdrawing marketing consent. This is the only way to turn
   *  marketing on: the server refuses the preference route for it, because a
   *  marketing opt-in without a recorded decision is not consent. */
  consent(input: { channel: NotificationChannel; granted: boolean; locale: 'ar' | 'en' }): Promise<MarketingConsentView>
}

export function createCustomerNotificationPreferencesApi(baseUrl: string): CustomerNotificationPreferencesApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async read() {
      return request<CustomerNotificationPreferences>(`${root}/customer-app/notification-preferences`)
    },
    async set(channel, event, enabled) {
      return request<CustomerNotificationPreferenceView & { changed: boolean }>(
        `${root}/customer-app/notification-preferences/${encodeURIComponent(channel)}/${encodeURIComponent(event)}`,
        { method: 'PUT', body: JSON.stringify({ enabled }) },
      )
    },
    async consent(input) {
      return request<MarketingConsentView>(`${root}/customer-app/notification-preferences/marketing-consent`, {
        method: 'POST',
        body: JSON.stringify(input),
      })
    },
  }
}

export const customerNotificationPreferencesApi: CustomerNotificationPreferencesApi | null = API_URL
  ? createCustomerNotificationPreferencesApi(API_URL)
  : null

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
  /** The same route for Odoo's own export files (finance F1-08). A dry run
   *  reports the plan; a real run is all-or-nothing and refuses (422) if any
   *  row has an error. `applyRenames` opts the real run in to the file's
   *  renames of groups and accounts that already exist (audit O1); without it
   *  they keep their current names and the run reports the difference. */
  importOdoo(entity: OdooImportEntityKey, csv: string, dryRun: boolean, opts?: { applyRenames?: boolean }): Promise<OdooImportResult>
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
    async importOdoo(entity, csv, dryRun, opts) {
      return request<OdooImportResult>(
        `${root}/data-import/${encodeURIComponent(entity)}?dryRun=${dryRun ? 'true' : 'false'}`,
        { method: 'POST', body: JSON.stringify({ csv, ...(opts?.applyRenames === undefined ? {} : { applyRenames: opts.applyRenames }) }) },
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
