/** The three envelopes every endpoint in `API_ENDPOINTS.md` shares: the list
 *  query, the paged result and the error body. Defined once so the client's
 *  parser and the server's serialiser cannot drift apart. */
import { z } from 'zod'

/** `?page=1&pageSize=25&sort=field:desc&q=search&filter[field]=value`
 *
 *  `filter` arrives from Fastify's query parser as a nested object; the schema
 *  accepts the flattened `filter[field]` form too so a hand-built URL works. */
export const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
  /** `field` or `field:asc` / `field:desc`. */
  sort: z
    .string()
    .regex(/^[a-zA-Z_][a-zA-Z0-9_]*(:(asc|desc))?$/, 'expected field or field:asc|desc')
    .optional(),
  q: z.string().trim().max(200).optional(),
  filter: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  /** Include soft-deleted rows. Refused unless the caller may delete. */
  includeDeleted: z.coerce.boolean().optional(),
})

export type ListQuery = z.infer<typeof listQuery>
export type ListQueryInput = z.input<typeof listQuery>

export const pageMeta = z.object({
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
  /** `total` is exact unless this is true, in which case the set holds
   *  *at least* `total` rows and the count stopped at the server's ceiling
   *  (DEF-012: a whole-tenant `count(*)` on every page is O(all rows), which
   *  is what put the big lists over their p95 budget). Render it as
   *  "5000+", never as an exact figure. */
  totalIsLowerBound: z.boolean().default(false),
  total: z.number().int().min(0),
  totalPages: z.number().int().min(0),
})

export type PageMeta = z.infer<typeof pageMeta>

/** `{ rows, page }` — the pagination envelope every list endpoint returns. */
export function paged<TSchema extends z.ZodTypeAny>(row: TSchema) {
  return z.object({ rows: z.array(row), page: pageMeta })
}

export interface Paged<TRow> {
  rows: readonly TRow[]
  page: PageMeta
}

/** The failure taxonomy. Every non-2xx body is `{error:{code,message,field?}}`.
 *
 *  `not_found` covers cross-tenant reads deliberately: a 403 would confirm the
 *  record exists, which is itself a disclosure. */
export const errorCode = z.enum([
  'bad_request',
  'validation_failed',
  'unauthenticated',
  'forbidden',
  'not_found',
  'conflict',
  'version_conflict',
  'idempotency_conflict',
  'rule_violated',
  'approval_required',
  'rate_limited',
  // The tenant's plan does not allow it (OC-04): a seat/branch ceiling is
  // reached, or a feature flag is off. 403, not 422 — the request is valid;
  // the plan is the limit. A distinct code each, so a screen can say exactly
  // which of the two it was, in the user's language.
  'plan_limit_exceeded',
  'feature_not_enabled',
  // The caller is acting as another user (OC-07) and this is one of the
  // actions an impersonated session may not take. 403, and its own code rather
  // than plain `forbidden`, because the two need different words: `forbidden`
  // means "your role does not allow this" and sends the user to ask for a
  // grant, while this one means "end the impersonation and do it as
  // yourself" — a different instruction, and the only one that works.
  'impersonation_blocked',
  // The account has passed its `expires_at` (OC-07). 401, beside
  // `unauthenticated`, so a client can tell "sign in again" from "this account
  // has reached its end date and signing in again will not help".
  'account_expired',
  // An integration exists as an adapter but has no credentials configured, so
  // the route refuses rather than pretending. The auth work emits this for SSO,
  // WebAuthn, social login and TOTP; without it in the enum, a client parsing
  // with `errorEnvelope` rejects a response the server legitimately sends.
  'external_dependency_unavailable',
  // The caller is authenticated and their password must be changed before
  // anything else (OC-05/T13): an administrator reset it, so the credential
  // they just signed in with is one somebody else chose and knows. 403, and a
  // code of its own rather than a plain `forbidden`, because the client's
  // response is specific — send them to the change-password screen — and
  // indistinguishable from "you may not open this screen" without it.
  'password_change_required',
  // The tenant's access policy — its permission matrix, its branch confinement
  // — could not be read, so the request is refused rather than answered with
  // the authority the policy may have taken away. 503: the caller is
  // authenticated, the request is valid, and the same request will succeed
  // once the policy can be read again. Its own code because a screen must say
  // "we could not check your access" and not "you are not allowed".
  'access_policy_unavailable',
  'internal',
])

export type ErrorCode = z.infer<typeof errorCode>

export const errorEnvelope = z.object({
  error: z.object({
    code: errorCode,
    message: z.string(),
    field: z.string().optional(),
    /** Correlates a client report with a server log line. */
    requestId: z.string().optional(),
    /** Both languages of the refusal, for the errors that carry one — the
     *  government-access refusals, where the reason a check cannot be run is
     *  the whole message. A client renders the language it needs rather than
     *  keeping its own copy of the wording in step with the server's. */
    messages: z.object({ en: z.string(), ar: z.string() }).optional(),
  }),
})

export type ErrorEnvelope = z.infer<typeof errorEnvelope>

export const HTTP_STATUS_FOR_CODE: Record<ErrorCode, number> = {
  bad_request: 400,
  validation_failed: 422,
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  version_conflict: 409,
  idempotency_conflict: 409,
  rule_violated: 422,
  approval_required: 403,
  rate_limited: 429,
  plan_limit_exceeded: 403,
  feature_not_enabled: 403,
  impersonation_blocked: 403,
  account_expired: 401,
  password_change_required: 403,
  // 503, not 500: the service is fine, the integration is not configured. A
  // client should tell the user the feature is unavailable, not that something
  // broke.
  external_dependency_unavailable: 503,
  // 503 for the same reason: the request is fine, the policy behind it is not
  // readable right now. 403 would be a lie — nothing was decided.
  access_policy_unavailable: 503,
  internal: 500,
}

/** Mutations that create a business effect carry this header. A replay returns
 *  the first response and creates no second effect. */
export const IDEMPOTENCY_HEADER = 'idempotency-key'
export const idempotencyKey = z.string().min(8).max(128)

/** Sent by the client on an update to claim the row version it read. */
export const IF_MATCH_VERSION_HEADER = 'if-match-version'
