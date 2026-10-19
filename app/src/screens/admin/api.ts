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
}

export type CreateStaffResult =
  | { mode: 'direct'; user: StaffUser; temporaryPassword: string }
  | { mode: 'invite'; user: StaffUser; expiresAt: string }

export function createStaff(input: CreateStaffInput): Promise<CreateStaffResult> {
  return post('admin/staff', input)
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
