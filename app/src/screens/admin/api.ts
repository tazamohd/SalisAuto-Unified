/** The Users & Teams write path — creating a garage's own staff accounts.
 *
 *  Not a registered collection, so — exactly as `screens/hr/api.ts`,
 *  `screens/workshop/api.ts` and `screens/crm/api.ts` document — there is no
 *  base URL that turns `createHttpRepository` into it. This module makes the
 *  call itself and reads the bearer token from `getAccessToken`, the one
 *  source `repository.ts` attaches to every request.
 *
 *  `POST /admin/staff` is gated on `admin:c`, which today only `owner`,
 *  `superadmin` and `test` hold (the matrix gives `manager` view-only on
 *  `admin`) — a manager can load the list below but a create attempt answers
 *  403, and the screen shows the server's own message for that rather than
 *  hiding the button, since the server is the one source of truth for who may
 *  add staff. */
import { API_URL, RepositoryError, getAccessToken, isLive } from '@/data/repository'

type TokenReader = () => string | null | undefined

let readAccessToken: TokenReader = getAccessToken

/** Supplies the bearer token to the calls that cannot go through the
 *  repository. See the module note. */
export function setAdminAccessTokenProvider(read: TokenReader): void {
  readAccessToken = read
}

interface ErrorBody {
  error?: { code?: string; message?: string; field?: string; requestId?: string }
}

function errorFrom(body: unknown, status: number): RepositoryError {
  const envelope = (body ?? {}) as ErrorBody
  return new RepositoryError(
    (envelope.error?.code as RepositoryError['code']) ?? 'internal',
    envelope.error?.message ?? `Request failed with status ${status}.`,
    { field: envelope.error?.field, status, requestId: envelope.error?.requestId },
  )
}

function authHeaders(): Headers {
  const headers = new Headers({ accept: 'application/json', 'content-type': 'application/json' })
  const token = readAccessToken()
  if (token) headers.set('authorization', `Bearer ${token}`)
  return headers
}

async function call<TResult>(path: string, init: RequestInit = {}): Promise<TResult> {
  if (!isLive) {
    throw new RepositoryError(
      'unsupported',
      'The fixture build cannot perform this action. Set VITE_API_URL to run against the API.',
    )
  }
  let response: Response
  try {
    response = await fetch(`${API_URL.replace(/\/$/, '')}/${path}`, {
      ...init,
      headers: authHeaders(),
      credentials: 'include',
    })
  } catch {
    throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
  }

  const text = await response.text()
  const parsed: unknown = text ? JSON.parse(text) : null
  if (!response.ok) throw errorFrom(parsed, response.status)
  return parsed as TResult
}

const get = <TResult>(path: string) => call<TResult>(path, { method: 'GET' })
const post = <TResult>(path: string, body: unknown) =>
  call<TResult>(path, { method: 'POST', body: JSON.stringify(body) })
const patch = <TResult>(path: string, body: unknown) =>
  call<TResult>(path, { method: 'PATCH', body: JSON.stringify(body) })
const put = <TResult>(path: string, body: unknown) =>
  call<TResult>(path, { method: 'PUT', body: JSON.stringify(body) })
const del = <TResult>(path: string) => call<TResult>(path, { method: 'DELETE' })

/** The internal roles `POST /admin/staff` may create — mirrors the server's
 *  own `STAFF_ROLES` allowlist (`server/src/auth/service.ts`). Kept as a
 *  literal list here, not imported, because the app and the API are separate
 *  packages; the server is the one that actually enforces it. */
export const STAFF_ROLES = [
  'manager',
  'advisor',
  'technician',
  'qc',
  'parts',
  'accountant',
  'hr',
  'frontdesk',
  'callcenter',
  'procurement',
] as const

export type StaffRole = (typeof STAFF_ROLES)[number]

export interface StaffUser {
  id: string
  email: string
  name: string
  role: string
  baseRole: string
  orgId: string
  branchId: string | null
  status: string
  /** OC-07. ISO-8601 when the account stops working, null when it does not.
   *  Optional on the type rather than required, so a response from a server
   *  that predates the column reads as "no expiry" instead of `undefined`
   *  leaking into a date formatter. */
  expiresAt?: string | null
}

export async function listStaff(): Promise<StaffUser[]> {
  const result = await get<{ users: StaffUser[] }>('admin/staff')
  return result.users
}

export interface CreateStaffInput {
  name: string
  email: string
  role: StaffRole
  branchId?: string
  mode: 'direct' | 'invite'
  /** OC-07. ISO-8601, or omitted for an account that does not expire. The
   *  server refuses a date that has already passed on this path: creating an
   *  account that could never be used is a typo every time. */
  expiresAt?: string
}

export type CreateStaffResult =
  | { mode: 'direct'; user: StaffUser; temporaryPassword: string }
  | { mode: 'invite'; user: StaffUser; expiresAt: string }

export function createStaff(input: CreateStaffInput): Promise<CreateStaffResult> {
  return post('admin/staff', input)
}

/** `PATCH /admin/staff/:id/expiry` — set, move or clear an account's end date
 *  (OC-07).
 *
 *  `expiresAt: null` is how an account becomes permanent again, and the server
 *  distinguishes it from an absent field on purpose: "make this permanent" and
 *  "I forgot to send a value" must not be the same request. A date in the past
 *  is accepted here and revokes that account's sessions, which is what somebody
 *  leaving mid-shift needs. */
export function setStaffExpiry(
  id: string,
  expiresAt: string | null,
  reason?: string,
): Promise<{ user: StaffUser }> {
  return patch(`admin/staff/${encodeURIComponent(id)}/expiry`, { expiresAt, reason })
}

/* ── Access policy and per-user grants ───────────────────────────────────── */

/** The tenant's access policy and the per-user grants that feed it
 *  (`server/src/routes/access-policy.ts`).
 *
 *  Gated on `admin` in the **static** matrix, so the audience is `owner`,
 *  `superadmin` and `test` for writes and those plus `manager` for reads — the
 *  same shape `POST /admin/staff` above carries, and for the same reason: the
 *  editor of an authorization rule cannot be gated on an authorization rule
 *  the editor can change.
 */
export type AccessModel = 'role' | 'role_user' | 'assigned'
export type BranchConfinement = 'off' | 'staff' | 'all'

export interface AccessPolicy {
  accessModel: AccessModel
  branchConfinement: BranchConfinement
}

export interface AccessPolicyResult {
  policy: AccessPolicy
  /** False while the tenant has never chosen and is running the shipped
   *  defaults. The screen says which, because "no row" and "the defaults" are
   *  the same answer and an administrator deciding whether to change something
   *  should know which one they are looking at. */
  configured: boolean
  /** The models this release lets a tenant choose (`ACTIVE_ACCESS_MODELS` in
   *  the contract — role-based access only, as of 2026-11-07). `policy` is
   *  always one of them: a stored row naming another is reported as the
   *  shipped default, the same way the server reads it for every request.
   *  The panel offers the others disabled, and says why. */
  activeAccessModels: AccessModel[]
}

export interface UserAccessGrant {
  id: string
  userId: string
  module: string
  actions: string
  reason: string | null
  updatedAt: string
  userName: string | null
  userRole: string | null
}

/** The tenant's effective RBAC matrix — module → role → granted letters — with
 *  the organization's own rows laid over the shipped defaults
 *  (`server/src/routes/rbac-matrix.ts`; `loadPermsMatrix` is in
 *  `server/src/modules/rbac-matrix/rbac-matrix.service.ts`). Needs `admin:v`. */
export type RbacMatrix = Readonly<Record<string, Readonly<Record<string, string>>>>

export function getRbacMatrix(): Promise<RbacMatrix> {
  return get('admin/rbac-matrix')
}

/** One cell of that matrix: a module, a role, and the letters it may use.
 *
 *  The server's editor (`server/src/routes/rbac-matrix.ts`) writes a cell
 *  three ways, and which one applies depends on what this organization
 *  already stores: `POST /admin/rbac-matrix` creates one (409 when a cell
 *  for that module and role already exists), `PATCH
 *  /admin/rbac-matrix/:module/:role` changes one (404 when there is none to
 *  change) and `DELETE` drops the override so the shipped grant applies
 *  again (404 when there is nothing to drop).
 *
 *  The matrix the server returns is the *effective* one — the shipped table
 *  with this organization's cells laid over it — and it does not say which
 *  rows exist, so the caller learns that from the answer. The gate is static
 *  `admin:c/e/d` on the server, exactly as it is for the read, and the
 *  screen is the reason: an edited grant must not buy the authority to edit
 *  grants. */
export interface RbacCell {
  module: string
  role: string
  actions: string
}

export function createRbacCell(cell: RbacCell): Promise<unknown> {
  return post('admin/rbac-matrix', cell)
}

export function updateRbacCell(module: string, role: string, actions: string): Promise<unknown> {
  return patch(
    `admin/rbac-matrix/${encodeURIComponent(module)}/${encodeURIComponent(role)}`,
    { actions },
  )
}

export function deleteRbacCell(module: string, role: string): Promise<void> {
  return del(`admin/rbac-matrix/${encodeURIComponent(module)}/${encodeURIComponent(role)}`)
}

export function getAccessPolicy(): Promise<AccessPolicyResult> {
  return get('admin/access-policy')
}

export function setAccessPolicy(patchBody: Partial<AccessPolicy>): Promise<AccessPolicyResult> {
  return patch('admin/access-policy', patchBody)
}

export async function listUserAccessGrants(userId?: string): Promise<UserAccessGrant[]> {
  const query = userId ? `?userId=${encodeURIComponent(userId)}` : ''
  const result = await get<{ grants: UserAccessGrant[] }>(`admin/user-access-grants${query}`)
  return result.grants
}

export interface PutUserAccessGrantInput {
  userId: string
  module: string
  /** The six-letter alphabet, or the empty string — which is a revocation
   *  under `role_user` and a denial under `assigned`, never "no opinion". */
  actions: string
  reason?: string
}

export function putUserAccessGrant(input: PutUserAccessGrantInput): Promise<{ id: string }> {
  return put('admin/user-access-grants', input)
}

export function deleteUserAccessGrant(id: string): Promise<void> {
  return del(`admin/user-access-grants/${encodeURIComponent(id)}`)
}

/* ── OC-06: the administrator IP allowlist ───────────────────────────────── */

/** The per-organization list of networks administrator sign-ins must come
 *  from (`server/src/routes/security.ts`).
 *
 *  Gated on `admin` in the **static** matrix, like the access policy above:
 *  `owner`, `superadmin` and `test` write, those plus `manager` read. The
 *  route picks `admin` rather than `settings` deliberately — the matrix gives
 *  `manager` `settings: 've'`, and a branch manager is itself one of the roles
 *  this list refuses, so editing it would be the subject of a control editing
 *  the control.
 */
export interface AdminIpAllowlistRule {
  id: string
  /** As stored — masked to its network, so `10.0.0.5/8` reads back as
   *  `10.0.0.0/8` and the list says what it actually matches. */
  cidr: string
  label: string | null
  createdAt: string
}

export interface AdminIpAllowlistState {
  enabled: boolean
  rules: AdminIpAllowlistRule[]
  /** The address this request arrived from, as the server resolved it. Behind
   *  a reverse proxy the client cannot know this, which is why the lock-out
   *  warning below is the server's answer and not a guess made here. */
  currentIp: string | null
  currentIpAllowed: boolean
  /** The roles the list can refuse, so the screen names them instead of
   *  asking an administrator what "admin roles" covers. */
  enforcedRoles: string[]
}

export function getAdminIpAllowlist(): Promise<AdminIpAllowlistState> {
  return get('security/admin-ip-allowlist')
}

export function setAdminIpAllowlistEnabled(enabled: boolean): Promise<AdminIpAllowlistState> {
  return put('security/admin-ip-allowlist', { enabled })
}

export function addAdminIpAllowlistRule(input: {
  cidr: string
  label?: string
}): Promise<AdminIpAllowlistState> {
  return post('security/admin-ip-allowlist/rules', input)
}

export function removeAdminIpAllowlistRule(id: string): Promise<AdminIpAllowlistState> {
  return del(`security/admin-ip-allowlist/rules/${encodeURIComponent(id)}`)
}

/* ── end OC-06 ── */

/* ── MVP-26 · C050: the observability posture ──────────────────────────────── */

/** What this deployment can be monitored with
 *  (`server/src/routes/observability.ts`).
 *
 *  Gated on `settings:v` on the server — the module the owner, the
 *  superadmin and the test account hold, and the same module the deployment's
 *  own settings use. The types mirror `@salis/contract`'s observability
 *  entity rather than importing it, the way `STAFF_ROLES` above mirrors the
 *  server's allowlist: the app and the API are separate packages, and the
 *  server is the one that enforces the shape.
 *
 *  The point of the read is the *distinction* it keeps: metrics code present
 *  but not enabled, and paging configured or not, are four different answers
 *  and a screen that flattened them would say "no monitoring" for a build
 *  that ships all of it. */
export interface ObservabilityPosture {
  metrics: {
    codePresent: boolean
    enabled: boolean
    path: string
    requires: string[]
    note: LocalizedText
  }
  probes: { path: string; touchesDatabase: boolean; purpose: string }[]
  logs: { format: string; destination: string; redaction: LocalizedText }
  paging: { channel: string; transport: string; configured: boolean; requires: string[] }
  backupMonitoring: { metricPrefix: string; source: string; operatorSide: boolean }
  alerts: {
    id: string
    class: string
    severity: string
    implements: string[]
    responderRole: string
    summary: LocalizedText
  }[]
}

export function getObservabilityPosture(): Promise<ObservabilityPosture> {
  return get('diagnostics/observability')
}

/* ── end MVP-26 ── */

/** What to put in front of the user when a call above fails. The API's own
 *  wording wins wherever it has any — it is the only party that knows which
 *  rule refused. */
export function actionFailureMessage(error: unknown, fallback: string): string {
  if (error instanceof RepositoryError) {
    if (error.code === 'unauthenticated') return 'Your session has ended. Sign in and try again.'
    if (error.code === 'network') return 'The server could not be reached. Nothing was saved.'
    return error.message || fallback
  }
  return error instanceof Error && error.message ? error.message : fallback
}

export { RepositoryError }

/* ── V5-04: data retention ───────────────────────────────────────────────── */

/** The retention policies, the runs and "run now"
 *  (`server/src/routes/retention.ts`).
 *
 *  Gated on `admin` like the two surfaces above, so the audience is `owner`,
 *  `superadmin` and `test` for writes and those plus `manager` for reads.
 *  "Run now" erases data, so the server gates it on `e` rather than `v` — a
 *  manager can read a policy and cannot trigger one.
 *
 *  The types mirror `@salis/contract`'s retention entities rather than
 *  importing them, the way `STAFF_ROLES` above mirrors the server's allowlist:
 *  the app and the API are separate packages, and the server is the one that
 *  enforces the shape. */
export interface LocalizedText {
  en: string
  ar: string
}

export type RetentionAction = 'anonymise' | 'archive'

export type RetentionSkipReason =
  | 'exempt'
  | 'no_policy'
  | 'disabled'
  | 'no_period'
  | 'counsel_not_confirmed'
  | 'nothing_due'
  | 'failed'

export interface RetentionPolicy {
  _id: string
  dataClass: string
  retentionMonths: number | null
  action: RetentionAction
  enabled: boolean
  counselConfirmedAt: string | null
  counselConfirmedBy: string | null
  counselConfirmedByName: string | null
  counselNote: string | null
}

export interface RetentionClassView {
  dataClass: string
  label: LocalizedText
  description: LocalizedText
  tables: string[]
  countedFrom: LocalizedText
  exempt: boolean
  exemptReason: LocalizedText | null
  suggestedAction: RetentionAction | null
  /** Null when this tenant has never set a policy for the class. */
  policy: RetentionPolicy | null
  /** Whether the job would act on this class tonight. The server computes it,
   *  so the screen never has to re-derive the three-way condition. */
  active: boolean
}

export interface RetentionRunItem {
  dataClass: string
  action: RetentionAction | null
  rowsAffected: number
  skipReason: RetentionSkipReason | null
  error: string | null
}

export interface RetentionRun {
  _id: string
  trigger: 'schedule' | 'manual'
  status: 'completed' | 'failed'
  startedAt: string
  finishedAt: string | null
  rowsAnonymised: number
  rowsArchived: number
  classesActed: number
  classesSkipped: number
  classesFailed: number
  items: RetentionRunItem[]
}

export interface RetentionOverview {
  classes: RetentionClassView[]
  /** The product's position on retention periods, in both languages. Rendered
   *  rather than restated here, so the API and the screen cannot disagree
   *  about the wording of a legal caveat. */
  counselNotice: LocalizedText
  lastRun: RetentionRun | null
}

export function getRetentionOverview(): Promise<RetentionOverview> {
  return get('retention/policies')
}

export interface PutRetentionPolicyInput {
  /** Null switches the period off; the policy stays and stops acting. */
  retentionMonths: number | null
  action: RetentionAction
  enabled: boolean
  counselConfirmed: boolean
  /** Required by the server when confirming. */
  counselNote?: string | null
}

export function putRetentionPolicy(
  dataClass: string,
  input: PutRetentionPolicyInput,
): Promise<RetentionClassView> {
  return put(`retention/policies/${encodeURIComponent(dataClass)}`, input)
}

export async function listRetentionRuns(): Promise<RetentionRun[]> {
  const result = await get<{ runs: RetentionRun[] }>('retention/runs')
  return result.runs
}

export async function runRetentionNow(): Promise<RetentionRun | null> {
  const result = await post<{ run: RetentionRun | null }>('retention/runs', {})
  return result.run
}

/* ── OC-03: consent and data-subject erasure ─────────────────────────────── */

/** Erasure requests (`server/src/routes/erasure-requests.ts`).
 *
 *  Gated on `admin` like retention above — `v` to read the queue, `e` to log
 *  and handle one — with the erasure itself behind `x`. The server enforces
 *  all three; the screen shows the server's own message rather than hiding a
 *  button, because the server is the one source of truth for who may erase a
 *  customer's data. */
export type ErasureRequestChannel = 'portal' | 'email' | 'phone' | 'in_person' | 'letter'

export type ErasureRequestStatus =
  | 'received'
  | 'identity_pending'
  | 'identity_verified'
  | 'completed'
  | 'refused'

export type ErasureOutcomeKind =
  | 'erased'
  | 'nothing_held'
  | 'already_erased'
  | 'retained_by_law'
  | 'not_linkable'
  | 'failed'

export interface ErasureRequestItem {
  dataClass: string
  outcome: ErasureOutcomeKind
  rowsAffected: number
  reason: string | null
}

export interface ErasureRequest {
  _id: string
  customerId: string | null
  /** Null while unmatched — and null after a completed erasure too, because
   *  the name it would show has been anonymised. That is the feature working,
   *  not a gap. */
  customerName: string | null
  requesterName: string
  requesterContact: string
  channel: ErasureRequestChannel
  receivedAt: string
  status: ErasureRequestStatus
  requestNote: string | null
  identityVerifiedAt: string | null
  identityVerifiedByName: string | null
  identityVerificationSource: string | null
  identityVerificationNote: string | null
  completedAt: string | null
  refusedAt: string | null
  refusalReason: string | null
  items: ErasureRequestItem[]
}

export interface ErasurePreviewItem {
  dataClass: string
  label: LocalizedText
  exempt: boolean
  tables: string[]
  rowsFound: number
  projectedOutcome: ErasureOutcomeKind
  reason: LocalizedText | null
}

export interface ConsentSnapshotEntry {
  channel: string
  /** Null is "no decision on record", never a withdrawal. */
  decision: string | null
  decidedAt: string | null
  policyVersion: string | null
}

export interface ConsentSnapshot {
  customerId: string
  marketing: ConsentSnapshotEntry[]
  notificationPreferencesSet: number
  notificationPreferencesOff: number
}

export interface ErasureRequestDetail {
  request: ErasureRequest
  /** Null until a customer is matched: there is nothing to preview without a
   *  subject, and an empty list would read as "we hold no data about this
   *  person". */
  preview: ErasurePreviewItem[] | null
  consent: ConsentSnapshot | null
  officialIdentityCheck: {
    available: boolean
    port: string
    integration: string
    message: LocalizedText
    doc: string
  }
}

export async function listErasureRequests(): Promise<ErasureRequest[]> {
  const result = await get<{ requests: ErasureRequest[] }>('erasure-requests')
  return result.requests
}

export function getErasureRequest(id: string): Promise<ErasureRequestDetail> {
  return get(`erasure-requests/${encodeURIComponent(id)}`)
}

export interface LogErasureRequestInput {
  requesterName: string
  requesterContact: string
  channel: ErasureRequestChannel
  customerId?: string | null
  requestNote?: string | null
}

export function logErasureRequest(input: LogErasureRequestInput): Promise<ErasureRequest> {
  return post('erasure-requests', input)
}

export function identifyErasureRequest(id: string, customerId: string): Promise<ErasureRequest> {
  return post(`erasure-requests/${encodeURIComponent(id)}/identify`, { customerId })
}

export function verifyErasureIdentity(id: string, note: string): Promise<ErasureRequest> {
  return post(`erasure-requests/${encodeURIComponent(id)}/verify-identity`, { note })
}

/** The official check. Expected to fail with `external_dependency_unavailable`
 *  until government access exists; the screen shows the server's reason. */
export function verifyErasureIdentityOfficial(id: string): Promise<ErasureRequest> {
  return post(`erasure-requests/${encodeURIComponent(id)}/verify-identity-official`, {})
}

export function executeErasureRequest(
  id: string,
): Promise<{ request: ErasureRequest; rowsErased: number; classesFailed: number }> {
  return post(`erasure-requests/${encodeURIComponent(id)}/execute`, {})
}

export function refuseErasureRequest(id: string, reason: string): Promise<ErasureRequest> {
  return post(`erasure-requests/${encodeURIComponent(id)}/refuse`, { reason })
}
