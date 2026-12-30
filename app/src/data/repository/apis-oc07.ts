import { request } from './http'
import { API_URL } from './active'

/* One slice of `../repository.ts`, the module every importer uses. OC-07:
 * support impersonation.
 *
 * Its own file rather than another block inside `apis-blk013.ts`, for two
 * reasons: this is not BLK-013's work, and that module is a hundred lines
 * under the 1000-line ratchet `check-ux` enforces — the first draft of this
 * API pushed it over, which is the ratchet doing its job.
 *
 * Separate from `platformApi` too, though both speak to `/platform/*`. The
 * authority is different in kind: `platformApi` reads the tenant directory and
 * suspends tenants, while this signs in **as a named person**. Keeping the
 * clients apart keeps that distinction visible on the client as well as on the
 * server, where it is two different module grants.
 */

/** One impersonation, as `GET /platform/impersonation` lists it.
 *
 *  Names both sides, which is the point of the record: the operator who acted
 *  (`actorUserId`/`actorEmail`) and the person acted as
 *  (`subjectUserId`/`subjectEmail`), plus the tenant they belong to. `active`
 *  is the server's own reading of `endedAt` and `expiresAt` together, so a
 *  window that ran out without anybody ending it does not read as live. */
export interface ImpersonationRow {
  id: string
  orgId: string
  orgName: string
  actorUserId: string
  actorEmail: string
  subjectUserId: string
  subjectEmail: string
  subjectRole: string
  reason: string
  startedAt: string
  expiresAt: string
  endedAt: string | null
  endedReason: 'ended' | 'expired' | 'revoked' | null
  active: boolean
}

/** What `POST /platform/impersonation` hands back: a token pair for a session
 *  that runs **as the tenant user**, plus the banner that session will show.
 *
 *  The tokens are the operator's to adopt — the subject is not party to the
 *  exchange and never sees them. Under the server's cookie transport
 *  `refreshToken` is absent because it was set as a cookie this code cannot
 *  read; `SessionProvider.adoptImpersonation` handles both shapes exactly as
 *  the sign-in paths do.
 *
 *  `expiresIn` is the *signed* lifetime, which the server caps to the
 *  impersonation window — so a one-minute impersonation reports sixty-odd
 *  seconds, not the configured access-token TTL, and a client scheduling its
 *  renewal from it does not sit on a dead token. */
export interface ImpersonationStarted {
  accessToken: string
  refreshToken?: string
  expiresIn: number
  tokenType: string
  user: {
    id: string
    email: string
    name: string
    role: string
    baseRole: string
    orgId: string
    branchId: string | null
  }
  impersonation: {
    id: string
    actorEmail: string
    actorName: string
    reason: string
    expiresAt: string
  }
}

export interface ImpersonationApi {
  list(query?: { limit?: number; subjectUserId?: string; activeOnly?: boolean }): Promise<{
    rows: ImpersonationRow[]
  }>
  /** `expectOrgId`: refuse, before anything is created, when the account is
   *  not in that tenant. */
  start(body: { userId: string; reason: string; minutes?: number; expectOrgId?: string }): Promise<ImpersonationStarted>
  end(id: string): Promise<void>
}

/** `undefined` is dropped rather than sent as an empty parameter. */
function params(query: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') search.set(key, String(value))
  }
  return search.toString()
}

export function createImpersonationApi(baseUrl: string): ImpersonationApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async list(query = {}) {
      return request<{ rows: ImpersonationRow[] }>(
        `${root}/platform/impersonation?${params({
          limit: query.limit,
          subjectUserId: query.subjectUserId,
          /* Sent as the literal `true`/`false` the server parses explicitly.
           * It reads "false" as false, which `z.coerce.boolean()` did not —
           * under coercion a history read was silently handed live rows only. */
          activeOnly: query.activeOnly === undefined ? undefined : String(query.activeOnly),
        })}`,
      )
    },
    async start(body) {
      return request<ImpersonationStarted>(`${root}/platform/impersonation`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
    async end(id) {
      await request<unknown>(`${root}/platform/impersonation/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
    },
  }
}

/** Null on the fixtures, and deliberately with no mock — the same reasoning
 *  `platformApi` carries. There is nothing to simulate here: a local fake
 *  would either pretend to open somebody else's session, which it cannot, or
 *  show an invented record of support having done so, which is exactly the
 *  fabricated history the no-fake rule exists to keep out. The console says so
 *  in words instead. */
export const impersonationApi: ImpersonationApi | null = API_URL
  ? /* @__PURE__ */ createImpersonationApi(API_URL)
  : null
