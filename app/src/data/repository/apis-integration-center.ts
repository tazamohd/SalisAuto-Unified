/** The Integration Center (V5-03 · P0-14) — the client half of
 *  `server/src/routes/integration-center.ts`.
 *
 *  Live only, and deliberately: an integration's status is the one thing on
 *  this screen that must never come from a fixture. A mock that answered
 *  "connected" would be the claim this whole feature exists to delete — the
 *  old `integrations` collection seeded exactly that for six providers nobody
 *  had ever authenticated against. With no API configured the screen says so
 *  and shows nothing instead.
 *
 *  **No credential value crosses this seam in either direction but one.** A
 *  credential is sent once, on `saveCredentials`, and is never read back: the
 *  server returns the field *names* on record and a digest, and there is no
 *  endpoint that returns a secret. A refusal (503 with
 *  `external_dependency_unavailable`) carries the reason in both languages,
 *  so the screen renders the server's wording rather than keeping its own
 *  copy of it in step.
 */
import { API_URL } from './active'
import { request } from './http'
import { RepositoryError } from './types'

export { RepositoryError }

/** The four words, and no fifth. */
export type IntegrationCenterStatus = 'not_connected' | 'needs_credentials' | 'sandbox' | 'live'
export type IntegrationCenterMode = 'sandbox' | 'live'
export type IntegrationCenterCategory =
  | 'government'
  | 'automotive'
  | 'insurance'
  | 'payments'
  | 'communications'
  | 'accounting'
  | 'crm'
  | 'callcentre'
  | 'marketing'
  | 'logistics'
export type IntegrationCredentialScope = 'deployment' | 'tenant' | 'onboarding'
export type IntegrationEventKind =
  | 'credentials_saved'
  | 'credentials_cleared'
  | 'health_check'
  | 'sync_enabled'
  | 'sync_disabled'
  | 'sync_run'
export type IntegrationEventOutcome = 'ok' | 'refused' | 'failed'

/** A message the server sends in both languages. */
export interface LocalizedText {
  en: string
  ar: string
}

export interface IntegrationHealthView {
  ok: boolean
  mode: IntegrationCenterMode | null
  checkedAt: string
  detail: LocalizedText
}

export interface IntegrationCenterView {
  providerKey: string
  nameEn: string
  nameAr: string
  category: IntegrationCenterCategory
  icon: string
  scope: IntegrationCredentialScope
  status: IntegrationCenterStatus
  /** False for most of the catalog. The connect control is disabled on this
   *  and `unavailableReason` is shown beside it — a disabled control with no
   *  reason reads as a bug. */
  hasAdapter: boolean
  unavailableReason: LocalizedText | null
  /** Field names only. There is no field here that holds a secret. */
  credentialKeys: string[]
  missingCredentialKeys: string[]
  credentialsPresent: boolean
  credentialsUpdatedAt: string | null
  health: IntegrationHealthView | null
  syncEnabled: boolean
  lastSyncAt: string | null
  lastSyncOutcome: IntegrationEventOutcome | null
}

export interface IntegrationEventView {
  id: string
  providerKey: string
  kind: IntegrationEventKind
  outcome: IntegrationEventOutcome
  statusBefore: IntegrationCenterStatus | null
  statusAfter: IntegrationCenterStatus
  detail: LocalizedText
  actorId: string | null
  occurredAt: string
}

export interface IntegrationCenterList {
  integrations: IntegrationCenterView[]
  byStatus: Record<IntegrationCenterStatus, number>
  /** How many entries this build ships an adapter for — the honest headline
   *  beside the size of the catalog. */
  withAdapter: number
}

export interface IntegrationCenterWriteResult {
  integration: IntegrationCenterView
  event: IntegrationEventView
}

/** Why this workshop does not offer card payment, and what its owner needs to
 *  connect its own Moyasar account. No key value is ever part of it. */
export interface CardPaymentsSetupView {
  /** True only for the workshop's owner. */
  canManage: boolean
  mock: boolean
  enabled: boolean
  offered: boolean
  testMode: boolean | null
  blockers: { code: string; message: LocalizedText }[]
  webhookPath: string
  verificationCode: string | null
  webhookReceivedAt: string | null
}

export interface IntegrationCenterApi {
  cardPayments(): Promise<CardPaymentsSetupView>
  setCardPayments(enabled: boolean): Promise<CardPaymentsSetupView>
  list(): Promise<IntegrationCenterList>
  events(providerKey: string): Promise<{ providerKey: string; events: IntegrationEventView[] }>
  healthCheck(providerKey: string): Promise<IntegrationCenterWriteResult>
  setSync(providerKey: string, enabled: boolean): Promise<IntegrationCenterWriteResult>
  runSync(providerKey: string): Promise<IntegrationCenterWriteResult>
  saveCredentials(providerKey: string, values: Record<string, string>): Promise<IntegrationCenterWriteResult>
  clearCredentials(providerKey: string): Promise<IntegrationCenterWriteResult>
}

export function createIntegrationCenterApi(baseUrl: string): IntegrationCenterApi {
  const root = baseUrl.replace(/\/$/, '')
  /** One integration's base path. The provider key comes from the catalog the
   *  server sent, and is encoded rather than trusted into a URL. */
  const at = (key: string) => `${root}/integration-center/${encodeURIComponent(key)}`
  return {
    async cardPayments() {
      return request<CardPaymentsSetupView>(`${at('card_gateway')}/card-payments`)
    },
    async setCardPayments(enabled) {
      return request<CardPaymentsSetupView>(`${at('card_gateway')}/card-payments`, {
        method: 'PUT',
        body: JSON.stringify({ enabled }),
      })
    },
    async list() {
      return request<IntegrationCenterList>(`${root}/integration-center`)
    },
    async events(providerKey) {
      return request<{ providerKey: string; events: IntegrationEventView[] }>(`${at(providerKey)}/events`)
    },
    async healthCheck(providerKey) {
      return request<IntegrationCenterWriteResult>(`${at(providerKey)}/health-check`, {
        method: 'POST',
        body: '{}',
      })
    },
    async setSync(providerKey, enabled) {
      return request<IntegrationCenterWriteResult>(`${at(providerKey)}/sync`, {
        method: 'PUT',
        body: JSON.stringify({ enabled }),
      })
    },
    async runSync(providerKey) {
      return request<IntegrationCenterWriteResult>(`${at(providerKey)}/sync`, { method: 'POST', body: '{}' })
    },
    async saveCredentials(providerKey, values) {
      return request<IntegrationCenterWriteResult>(`${at(providerKey)}/credentials`, {
        method: 'PUT',
        body: JSON.stringify({ values }),
      })
    },
    async clearCredentials(providerKey) {
      return request<IntegrationCenterWriteResult>(`${at(providerKey)}/credentials`, { method: 'DELETE' })
    },
  }
}

export const integrationCenterApi: IntegrationCenterApi | null = API_URL ? createIntegrationCenterApi(API_URL) : null
