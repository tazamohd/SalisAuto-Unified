/** PDPL consent register and data-subject access/correction requests
 *  (OC-03 · N50) — the client half of `server/src/routes/pdpl.ts`.
 *
 *  **Erasure administration is not here.** V5-04 owns the staff side, with its
 *  own API slice and its own Data Subject Requests screen. What this slice
 *  gained is the subject's own way in: `customerErasureRequestsApi` files one
 *  request from the customer app, and files nothing else.
 *
 *  **Two seams, because there are two audiences.** `/pdpl/*` is the staff half
 *  (gated by the `compliance` module); `/customer-app/privacy-requests` is the
 *  data subject's own, and takes no subject — the server uses the authenticated
 *  customer, so there is no field here through which one person could ask about
 *  another.
 *
 *  **`counselConfirmationRequired` is on every shape on purpose.** The response
 *  period is a per-tenant setting with no default, because a PDPL deadline is a
 *  question for counsel in the tenant's jurisdiction rather than a constant.
 *  The server sends that flag so the screen states it from the server rather
 *  than each screen remembering to; `dueOn: null` means "no deadline is
 *  asserted", never "no deadline".
 *
 *  **`subjectLabel: null` on a completed erasure is correct, not missing.** An
 *  anonymised customer has no name to show, so the server sends null and the
 *  screen renders a translated "erased" label instead of printing the stored
 *  redaction marker where a person's name goes.
 *
 *  The wire shapes are transcribed from `packages/contract/src/entities/pdpl.ts`.
 */
import { API_URL } from './active'
import { request } from './http'
import { RepositoryError } from './types'

export { RepositoryError }

export type ConsentSubjectKind = 'organization' | 'customer' | 'employee'
export type ConsentPurpose = 'ai_processing' | 'marketing' | 'attendance_location'
export type ConsentChannel = 'platform' | 'email' | 'sms' | 'whatsapp'
export type ConsentSource = 'ai_settings' | 'portal_toggle' | 'attendance_notice' | 'staff_recorded'
/** Which table the row was read from. `ai_org_settings` and
 *  `marketing_consent_records` are the two stores that existed before the
 *  register did and are read rather than copied. */
export type ConsentOrigin = 'ai_org_settings' | 'marketing_consent_records' | 'consent_records'

/** Access and correction only. Erasure is V5-04's `erasure_requests` flow,
 *  reached from the Data Subject Requests screen, not from here. */
export type DataSubjectRequestType = 'access' | 'correction'
export type DataSubjectRequestStatus =
  | 'received'
  | 'verifying'
  | 'in_progress'
  | 'completed'
  | 'refused'
  | 'withdrawn'

export interface ConsentRegisterRow {
  subjectKind: ConsentSubjectKind
  subjectId: string | null
  /** Null when the subject's name has been erased. */
  subjectLabel: string | null
  purpose: ConsentPurpose
  channel: ConsentChannel
  /** The notice wording the decision was taken against, or null when the
   *  source table records none. */
  textVersion: string | null
  grantedAt: string | null
  withdrawnAt: string | null
  source: ConsentSource
  origin: ConsentOrigin
  /** Granted and not withdrawn. */
  active: boolean
}

export interface ConsentRegisterView {
  rows: ConsentRegisterRow[]
  textVersion: string
  /** The purposes read from another store, so the screen can say which rows it
   *  is showing rather than owning. */
  reusedPurposes: ConsentPurpose[]
  counselConfirmationRequired: boolean
}

export interface DataSubjectRequestRow {
  _id: string
  _version: number
  _createdAt: string
  _updatedAt: string
  subjectKind: ConsentSubjectKind
  subjectId: string | null
  subjectLabel: string | null
  type: DataSubjectRequestType
  status: DataSubjectRequestStatus
  detail: string
  receivedAt: string
  /** `YYYY-MM-DD`, or null when the tenant has configured no response period. */
  dueOn: string | null
  handledBy: string | null
  handledByName: string | null
  outcomeNote: string | null
}

export interface DataSubjectRequestsView {
  rows: DataSubjectRequestRow[]
  responseDays: number | null
  counselConfirmationRequired: boolean
}

export interface PdplSettingsView {
  responseDays: number | null
  updatedAt: string | null
  counselConfirmationRequired: boolean
}

export interface PdplAdminApi {
  register(): Promise<ConsentRegisterView>
  requests(): Promise<DataSubjectRequestsView>
  /** Moves a request along; needs `compliance:e`. */
  advance(
    id: string,
    input: {
      status: DataSubjectRequestStatus
      outcomeNote?: string | null
      /** The version the screen read, so a stale one gets a 409 it can explain
       *  rather than a transition refusal it cannot. */
      _version?: number
    },
  ): Promise<DataSubjectRequestRow>
  settings(): Promise<PdplSettingsView>
  /** `null` clears the period, which is a real choice: a tenant that learns its
   *  figure was wrong should be able to withdraw it rather than guess again. */
  setResponseDays(responseDays: number | null): Promise<PdplSettingsView>
}

export function createPdplAdminApi(baseUrl: string): PdplAdminApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async register() {
      return request<ConsentRegisterView>(`${root}/pdpl/consent-register`)
    },
    async requests() {
      return request<DataSubjectRequestsView>(`${root}/pdpl/requests`)
    },
    async advance(id, input) {
      return request<DataSubjectRequestRow>(`${root}/pdpl/requests/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      })
    },
    async settings() {
      return request<PdplSettingsView>(`${root}/pdpl/settings`)
    },
    async setResponseDays(responseDays) {
      return request<PdplSettingsView>(`${root}/pdpl/settings`, {
        method: 'PATCH',
        body: JSON.stringify({ responseDays }),
      })
    },
  }
}

export const pdplAdminApi: PdplAdminApi | null = API_URL ? /* @__PURE__ */ createPdplAdminApi(API_URL) : null

export interface CustomerPrivacyRequestsApi {
  read(): Promise<DataSubjectRequestsView>
  /** The subject is the authenticated customer, never a field here. */
  submit(input: { type: DataSubjectRequestType; detail: string }): Promise<DataSubjectRequestRow>
  /** The subject withdraws their own request. */
  withdraw(id: string): Promise<DataSubjectRequestRow>
}

export function createCustomerPrivacyRequestsApi(baseUrl: string): CustomerPrivacyRequestsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async read() {
      return request<DataSubjectRequestsView>(`${root}/customer-app/privacy-requests`)
    },
    async submit(input) {
      return request<DataSubjectRequestRow>(`${root}/customer-app/privacy-requests`, {
        method: 'POST',
        body: JSON.stringify(input),
      })
    },
    async withdraw(id) {
      return request<DataSubjectRequestRow>(
        `${root}/customer-app/privacy-requests/${encodeURIComponent(id)}/withdraw`,
        { method: 'POST' },
      )
    },
  }
}

export const customerPrivacyRequestsApi: CustomerPrivacyRequestsApi | null = API_URL
  ? /* @__PURE__ */ createCustomerPrivacyRequestsApi(API_URL)
  : null

/* ── the subject files their own erasure request ──
 *
 *  The customer app's "Delete account" goes through the existing erasure flow
 *  (`POST /customer-app/erasure-requests` in `server/src/routes/pdpl.ts`, the
 *  `erasure_requests` table and V5-04's eraser port behind it) rather than
 *  hard-deleting rows from the client. Filing is all it does: the subject is
 *  the authenticated customer, the request starts `identity_pending`, and the
 *  workshop's queue takes it from there — there is no read beside the POST,
 *  because who may follow a request mid-flight is the access question 0105
 *  left open (see `docs/gov-access/identity-verification.md`). The staff-side
 *  erasure administration stays in its own slice; this is only the subject's
 *  way in. */
export interface CustomerErasureRequestView {
  id: string
  status: 'received' | 'identity_pending' | 'identity_verified' | 'completed' | 'refused'
  receivedAt: string
}

export interface CustomerErasureRequestsApi {
  /** The subject is the authenticated customer, never a field here. */
  submit(input: { note?: string }): Promise<CustomerErasureRequestView>
}

export function createCustomerErasureRequestsApi(baseUrl: string): CustomerErasureRequestsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async submit(input) {
      return request<CustomerErasureRequestView>(`${root}/customer-app/erasure-requests`, {
        method: 'POST',
        body: JSON.stringify(input),
      })
    },
  }
}

export const customerErasureRequestsApi: CustomerErasureRequestsApi | null = API_URL
  ? /* @__PURE__ */ createCustomerErasureRequestsApi(API_URL)
  : null
