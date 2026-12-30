/** Business registration and verification states (V5-01).
 *
 *  Two audiences, two clients, one API:
 *
 *   - `registrationApi` — the organization's own legal identity:
 *     `GET /registration/form` for the industry form to render,
 *     `GET /registration` for what was submitted and where each of the six
 *     verification states stands, `POST /registration` to submit or replace it;
 *   - `platformRegistrationApi` — the platform operator's manual approval
 *     screen: the queue, one registration in full, a decision on one state,
 *     and the automatic registry check that is deliberately not available.
 *
 *  Neither has a fixture mock, for the reason `platformApi` gives: an invented
 *  legal identity or a fabricated "verified" badge is exactly the thing these
 *  screens exist to stop. Without `VITE_API_URL` both are null and the screens
 *  say so.
 *
 *  The types are the contract's shapes, restated here as interfaces rather
 *  than imported, exactly as the rest of `repository/` does — the app does not
 *  depend on zod at runtime.
 *
 *  **Imported from here, not from `repository.ts`.** Every other `apis-*`
 *  slice is re-exported by that barrel, which is reached from the entry chunk
 *  — the one `check-bundle` holds to 300 kB and every first paint downloads.
 *  Two lazily loaded admin screens need this client and nothing else does, so
 *  they import this module directly and it lands in their chunk instead of
 *  everybody's.
 */
import { request } from './http'
import { API_URL } from './active'

/* ─────────────────────────────────────────────────────────── the shapes */

export type VerificationStateKey =
  | 'submitted_info'
  | 'legal_registration'
  | 'tax'
  | 'representative'
  | 'industry_licence'
  | 'platform_approval'

export type VerificationStatusKey = 'pending' | 'in_review' | 'verified' | 'rejected'

export type RegistrationStandingKey = 'active' | 'expired' | 'suspended' | 'cancelled'

export interface NationalAddressValue {
  buildingNumber: string
  street: string
  secondaryNumber?: string
  district: string
  city: string
  postalCode: string
  shortAddress?: string
}

/** One field of an industry form, as the table stores it. The screen renders
 *  whatever it is handed: nothing in the app enumerates the industries, so a
 *  fifth one is a row in `registration_form_definitions`, not a release. */
export interface RegistrationFormFieldDef {
  key: string
  label: string
  type: 'text' | 'number' | 'date' | 'select' | 'boolean'
  required: boolean
  options?: { value: string; label: string }[]
  maxLength?: number
  min?: number
  max?: number
  help?: string
}

export interface RegistrationFormSectionDef {
  key: string
  title: string
  fields: RegistrationFormFieldDef[]
}

export interface RegistrationFormDef {
  kind: string
  version: number
  title: string
  sections: RegistrationFormSectionDef[]
}

/** An activity the organization may declare, with what it needs. */
export interface RegistrationActivityOption {
  code: string
  label: string
  restricted: boolean
  requires: VerificationStateKey[]
}

export interface RegistrationFormResponse {
  kind: string
  organizationKind: string
  /** The organization's own branches: locations *are* branches, so the form
   *  attaches a national address to each rather than keeping a second list of
   *  places. Present even before a first registration exists. */
  locations: { branchId: string; branchName: string; address: NationalAddressValue | null }[]
  /** Null when no form is configured for that kind yet — an honest answer the
   *  screen shows rather than rendering an empty form. */
  form: RegistrationFormDef | null
  activities: RegistrationActivityOption[]
}

/** A declared activity as it stands: `outstanding` names the verification
 *  states still in the way, and `enabled` is what the server's own gate
 *  enforces on every request. */
export interface RegistrationActivityState extends RegistrationActivityOption {
  outstanding: VerificationStateKey[]
  enabled: boolean
  featureKey: string | null
}

export interface VerificationStateValue {
  state: VerificationStateKey
  status: VerificationStatusKey
  reason: string | null
  decidedBy: string | null
  decidedByName: string | null
  decidedAt: string | null
  source: 'manual' | 'gov_api' | null
  updatedAt: string
}

export interface RegistrationLicenceValue {
  id: string
  authority: string
  licenceType: string
  number: string
  issuedOn: string | null
  expiresOn: string | null
  standing: RegistrationStandingKey | null
  evidenceRef: string | null
  activityCode: string | null
}

export type CrClaimStateKey = 'none' | 'held' | 'unheld' | 'disputed' | 'released'

export interface CrClaimValue {
  state: CrClaimStateKey
  policy: 'first_claim' | 'verified_only' | 'dispute'
  releasedAt: string | null
  releaseReason: string | null
  disputeOpenedAt: string | null
  note: { en: string; ar: string } | null
}

/** Another live registration naming the same number — an operator's view. */
export interface CrContenderValue {
  id: string
  orgId: string
  legalName: string
  status: string
  holdsNumber: boolean
  legalRegistrationVerified: boolean
  disputeState: string | null
}

export interface RegistrationValue {
  id: string
  orgId: string | null
  kind: string
  legalName: string
  legalNameAr: string | null
  legalEntityType: string | null
  legalEntityLabel: string | null
  crNumber: string | null
  /** Whether this registration holds its number, and what the server says to
   *  the tenant about it when it does not. */
  crClaim: CrClaimValue
  crStanding: RegistrationStandingKey | null
  crIssuedOn: string | null
  crExpiresOn: string | null
  vatRequired: boolean
  vatNumber: string | null
  nationalAddress: NationalAddressValue | null
  notes: string | null
  answers: Record<string, unknown>
  formVersion: number
  submittedAt: string
  version: number
  activities: RegistrationActivityState[]
  licences: RegistrationLicenceValue[]
  locations: { branchId: string; branchName: string; address: NationalAddressValue | null }[]
  representative: {
    id: string
    name: string
    nameAr: string | null
    identityType: 'national_id' | 'iqama' | 'passport'
    /** The last four characters only: the whole number is personal data no
     *  screen needs, and the operator reads the document itself. */
    identityLast4: string
    position: string
    authorization: 'cr_manager' | 'power_of_attorney' | 'board_resolution' | 'delegation_letter'
    authorizationRef: string | null
    authorizationExpiresOn: string | null
    phone: string
    email: string | null
    adminPermissions: string[]
  } | null
  verification: VerificationStateValue[]
}

/** What `POST /registration` takes. The server validates it against the same
 *  contract schema, so a field the form did not ask for is refused rather than
 *  stored. */
export interface RegistrationSubmitBody {
  legalName: string
  legalNameAr?: string
  legalEntityType: string
  crNumber?: string
  crStanding?: RegistrationStandingKey
  crIssuedOn?: string
  crExpiresOn?: string
  vatRequired: boolean
  vatNumber?: string
  nationalAddress?: NationalAddressValue
  activities?: string[]
  licences?: {
    authority: string
    licenceType: string
    number: string
    issuedOn?: string
    expiresOn?: string
    standing?: RegistrationStandingKey
    evidenceRef?: string
    activityCode?: string
  }[]
  locations?: { branchId: string; address: NationalAddressValue }[]
  representative: {
    name: string
    nameAr?: string
    identityType: 'national_id' | 'iqama' | 'passport'
    identityNumber: string
    position: string
    authorization: 'cr_manager' | 'power_of_attorney' | 'board_resolution' | 'delegation_letter'
    authorizationRef?: string
    authorizationExpiresOn?: string
    phone: string
    /** Required: a registration under review is a correspondence, and the
     *  server stores this as the registration's reply address. */
    email: string
    adminPermissions?: string[]
  }
  answers?: Record<string, unknown>
  notes?: string
}

export interface RegistrationApi {
  form(kind?: string): Promise<RegistrationFormResponse>
  read(): Promise<{ registration: RegistrationValue | null; organizationKind: string }>
  submit(body: RegistrationSubmitBody): Promise<{ registration: RegistrationValue }>
}

/** `undefined` and empty values are dropped rather than sent as `state=`, the
 *  same rule `platformParams` applies in `apis-blk013.ts`. */
function params(query: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') search.set(key, String(value))
  }
  return search.toString()
}

export function createRegistrationApi(baseUrl: string): RegistrationApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async form(kind) {
      return request<RegistrationFormResponse>(`${root}/registration/form?${params({ kind })}`)
    },
    async read() {
      return request<{ registration: RegistrationValue | null; organizationKind: string }>(
        `${root}/registration`,
      )
    },
    async submit(body) {
      return request<{ registration: RegistrationValue }>(`${root}/registration`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
  }
}

/* ───────────────────────────────────────── the platform's approval screen */

export interface PlatformRegistrationRowValue {
  id: string
  orgId: string | null
  orgName: string
  kind: string
  legalName: string
  crNumber: string | null
  submittedAt: string
  pending: number
  verified: number
  rejected: number
  approved: boolean
}

/** Whether the automatic commercial-registry check can be run, and why not.
 *  The screen disables the button *with this reason* rather than offering an
 *  action that always fails. */
export interface RegistryCheckAvailability {
  available: boolean
  integration: string
  port: string
  doc: string
  reason: { en: string; ar: string } | null
}

export interface PlatformRegistrationDetail {
  registration: RegistrationValue
  organization: { name: string; nameAr: string | null; status: string } | null
  registryCheck: RegistryCheckAvailability
  crContenders: CrContenderValue[]
}

export interface PlatformRegistrationApi {
  list(query?: {
    state?: VerificationStateKey
    status?: VerificationStatusKey
    page?: number
    pageSize?: number
  }): Promise<{
    rows: PlatformRegistrationRowValue[]
    page: { page: number; pageSize: number; total: number; totalPages: number }
  }>
  get(id: string): Promise<PlatformRegistrationDetail>
  decide(
    id: string,
    state: VerificationStateKey,
    body: { status: VerificationStatusKey; reason?: string },
  ): Promise<{ registration: RegistrationValue }>
  /** Always refused today: no adapter is registered, so the server answers 503
   *  with the reason in both languages. Kept because the boundary is real and
   *  the day GV-04 lands this call is the one that starts working. */
  registryCheck(id: string): Promise<unknown>
  /** Ends this registration's hold on its CR number. A reason is required. */
  releaseCrNumber(id: string, reason: string): Promise<{ registration: RegistrationValue }>
  /** Rules on a disputed claim: `uphold` takes the number, `dismiss` refuses it. */
  ruleCrDispute(
    id: string,
    body: { ruling: 'uphold' | 'dismiss'; reason: string },
  ): Promise<{ registration: RegistrationValue }>
}

export function createPlatformRegistrationApi(baseUrl: string): PlatformRegistrationApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async list(query = {}) {
      return request(`${root}/platform/registrations?${params({ ...query })}`)
    },
    async get(id) {
      return request<PlatformRegistrationDetail>(
        `${root}/platform/registrations/${encodeURIComponent(id)}`,
      )
    },
    async decide(id, state, body) {
      return request<{ registration: RegistrationValue }>(
        `${root}/platform/registrations/${encodeURIComponent(id)}/verification/${state}`,
        { method: 'POST', body: JSON.stringify(body) },
      )
    },
    async releaseCrNumber(id, reason) {
      return request(`${root}/platform/registrations/${encodeURIComponent(id)}/cr-number/release`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      })
    },
    async ruleCrDispute(id, body) {
      return request(`${root}/platform/registrations/${encodeURIComponent(id)}/cr-dispute`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
    async registryCheck(id) {
      return request(`${root}/platform/registrations/${encodeURIComponent(id)}/registry-check`, {
        method: 'POST',
        body: JSON.stringify({}),
      })
    },
  }
}

/** Null on the fixtures, and deliberately with no mock — see the module note. */
export const registrationApi: RegistrationApi | null = API_URL ? /* @__PURE__ */ createRegistrationApi(API_URL) : null
export const platformRegistrationApi: PlatformRegistrationApi | null = API_URL
  ? /* @__PURE__ */ createPlatformRegistrationApi(API_URL)
  : null
