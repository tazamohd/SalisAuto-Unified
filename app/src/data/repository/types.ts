/* One slice of `../repository.ts`, the module every importer uses. The shared
 * query, paging, error and collection types. */

/* ------------------------------------------------------------------- types */

/** A display row projected by a declarative feature screen. This is a UI
 *  shape, not a repository collection or a server persistence contract. */
export interface FeatureRow {
  id: string
  route: string
  section: string
  cells: readonly string[]
}

/** The page size a list read falls back to when a query names none.
 *
 *  Here rather than in `./mock`, where it used to sit: it is a property of the
 *  list contract above, both backends answer to it, and `./mock` never read
 *  it — `accessors.ts` imported it from there only to re-export it. That one
 *  import was enough to pull the fixture rows into every build's entry chunk
 *  alongside `deferred-fixtures.ts`'s own edge, so the constant moves to the
 *  module it describes. */
export const DEFAULT_PAGE_SIZE = 25

/** The standard list query from `API_ENDPOINTS.md`. */
export interface Query {
  page?: number
  pageSize?: number
  /** `field` or `field:asc` / `field:desc`. */
  sort?: string
  /** Free-text search across the collection's searchable columns. */
  q?: string
  filter?: Record<string, string | number | boolean>
  includeDeleted?: boolean
}

export interface PageMeta {
  page: number
  pageSize: number
  /** The set holds *at least* `total` rows: the server stopped counting at
   *  its ceiling (DEF-012). Absent on bespoke endpoints and the mock, whose
   *  totals are exact. Render as "5000+", never as an exact figure. */
  totalIsLowerBound?: boolean
  total: number
  totalPages: number
}

/** The pagination envelope every list endpoint returns. */
export interface Paged<TRow> {
  rows: readonly TRow[]
  page: PageMeta
}

/** Server-assigned fields present on every row the API returns. The mock rows
 *  do not carry them, which is why they are optional here rather than
 *  required — a screen must not depend on one existing. */
export interface EntityMeta {
  _id?: string
  _version?: number
  _createdAt?: string
  _updatedAt?: string
}

export interface MutationOptions {
  /** The row version the caller read. A mismatch is a 409, not an overwrite. */
  version?: number
  /** Replay protection for anything that moves money or stock. */
  idempotencyKey?: string
  /** Recorded in the audit trail beside the change. */
  reason?: string
}

export type RepositoryErrorCode =
  | 'bad_request'
  | 'validation_failed'
  | 'unauthenticated'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'version_conflict'
  | 'idempotency_conflict'
  | 'rule_violated'
  | 'approval_required'
  | 'rate_limited'
  /** The tenant's plan does not allow it (OC-04): a seat/branch ceiling is
   *  reached (`plan_limit_exceeded`) or a feature flag is off
   *  (`feature_not_enabled`) — mirrored from `packages/contract`'s `ErrorCode`.
   *  Screens branch on these to say which of the two it was, in the user's
   *  language (screens/admin/api.ts `actionFailureMessage`). */
  | 'plan_limit_exceeded'
  | 'feature_not_enabled'
  /** An integration exists as an adapter but has no credentials configured
   *  (the OBD bridge, SMS/WhatsApp, SSO/WebAuthn) — the server's real code,
   *  mirrored from `packages/contract`'s `ErrorCode`. Screens already branch
   *  on `error.status === 503` for this (workshop/api.ts's
   *  `isExternalDependency`); naming the code here just lets that check stop
   *  casting `error.code as string` to compare against a literal outside the
   *  union. */
  | 'external_dependency_unavailable'
  /** The tenant's access policy could not be read, so the server refused the
   *  request rather than answer with the authority the policy may have taken
   *  away. 503 — the same wire code as `packages/contract`'s `ErrorCode`. */
  | 'access_policy_unavailable'
  | 'internal'
  | 'network'
  | 'unsupported'

/** A failure a screen can act on: `version_conflict` prompts a reload,
 *  `approval_required` names the ceiling, `forbidden` is final. */
export class RepositoryError extends Error {
  readonly code: RepositoryErrorCode
  readonly field?: string
  readonly status?: number
  readonly requestId?: string
  /** The reason in both languages, when the server sent one. Present on the
   *  refusals that are meant to be read by a person — an integration or a
   *  government dependency that is not configured — and absent otherwise. */
  readonly messages?: { en: string; ar: string }
  /** The refusal's `Retry-After`, in seconds, when it sent one — a rate limit
   *  says how long to wait, and a resend timer should wait that long. */
  readonly retryAfterSeconds?: number
  /** The refusal's body as the server sent it (parsed when it was JSON), for
   *  the caller that reads more of it than the fields above. */
  readonly body?: unknown

  constructor(
    code: RepositoryErrorCode,
    message: string,
    options: {
      field?: string
      status?: number
      requestId?: string
      messages?: { en: string; ar: string }
      retryAfterSeconds?: number
      body?: unknown
    } = {},
  ) {
    super(message)
    this.name = 'RepositoryError'
    this.code = code
    this.field = options.field
    this.status = options.status
    this.requestId = options.requestId
    this.messages = options.messages
    this.retryAfterSeconds = options.retryAfterSeconds
    this.body = options.body
  }
}

export function isVersionConflict(error: unknown): boolean {
  return error instanceof RepositoryError && error.code === 'version_conflict'
}

/** The server answered, and the record is not there — `GET /organization`
 *  for a caller whose organization row is gone, say. That is an absence to
 *  describe, not a failure to retry: asking again returns the same 404. */
export function isNotFound(error: unknown): boolean {
  return error instanceof RepositoryError && (error.code === 'not_found' || error.status === 404)
}

/** A collection of rows. Reads are implemented by both repositories; writes
 *  need a server, and the mock refuses them rather than pretending. */
export interface Collection<TRow> {
  list(query?: Query): Promise<Paged<TRow>>
  get(id: string): Promise<TRow>
  create(input: Partial<TRow>, options?: MutationOptions): Promise<TRow>
  update(id: string, patch: Partial<TRow>, options?: MutationOptions): Promise<TRow>
  delete(id: string): Promise<void>
  bulkCreate(inputs: readonly Partial<TRow>[]): Promise<TRow[]>
  bulkUpdate(ids: readonly string[], patch: Partial<TRow>): Promise<TRow[]>
  bulkDelete(ids: readonly string[]): Promise<void>
}
