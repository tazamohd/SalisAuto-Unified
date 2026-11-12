import {
  type Collection,
  type Paged,
  type Query,
  RepositoryError,
  type RepositoryErrorCode,
} from './types'
import { ENDPOINTS, type Repository } from './collections'

/* One slice of `../repository.ts`, the module every importer uses. The HTTP
 * backend and the shared `request` primitive. */

/* ------------------------------------------------------------ HTTP backend */

/** The access token is owned by the session layer, not by this module. It
 *  registers a provider here so the repository never reaches into storage that
 *  belongs to somebody else — and so a test can supply a token without a DOM. */
type TokenProvider = () => string | null | undefined

export let accessToken: TokenProvider = () => null

export function setAccessTokenProvider(provider: TokenProvider): void {
  accessToken = provider
}

/** Reads the current access token.
 *
 *  Exported for the handful of screens that call an *action* endpoint —
 *  `POST /jobs/:id/transition`, `POST /invoices/:id/issue`,
 *  `POST /inventory/:id/movement` — which have no collection shape and so make
 *  the request themselves rather than through `createHttpRepository`. Without
 *  this they defaulted to sending no token, so every such call was a 401 in a
 *  live build (reported honestly as a failure, never faked). They register the
 *  same token the session already gave this module, so there is one source of
 *  truth for who the caller is, not four. */
export function getAccessToken(): string | null | undefined {
  return accessToken()
}

/** Parse an API URL. `VITE_API_URL` may be origin-relative (`/api/v1`, the
 *  docker-compose build, where nginx proxies `/api/`), and `new URL` rejects a
 *  relative string without a base — so resolve against the page origin. An
 *  absolute URL ignores the base. */
export function apiUrl(href: string): URL {
  /* `globalThis`, not `window`: the server's tsconfig (no DOM lib) also compiles this file. */
  const location = (globalThis as { location?: { origin?: string } }).location
  return new URL(href, location?.origin)
}

export function buildUrl(base: string, path: string, query: Query = {}): string {
  const url = apiUrl(`${base.replace(/\/$/, '')}/${path}`)
  if (query.page !== undefined) url.searchParams.set('page', String(query.page))
  if (query.pageSize !== undefined) url.searchParams.set('pageSize', String(query.pageSize))
  if (query.sort) url.searchParams.set('sort', query.sort)
  if (query.q) url.searchParams.set('q', query.q)
  if (query.includeDeleted) url.searchParams.set('includeDeleted', 'true')
  for (const [field, value] of Object.entries(query.filter ?? {})) {
    url.searchParams.set(`filter[${field}]`, String(value))
  }
  return url.toString()
}

export interface ErrorBody {
  error?: {
    code?: string
    message?: string
    field?: string
    requestId?: string
    /** Both languages, for the refusals that carry them — an unconfigured
     *  integration or government dependency answers with the reason in
     *  Arabic and English so the screen renders the server's wording rather
     *  than keeping its own copy of it in step (V5-03, GV-02). */
    messages?: { en: string; ar: string }
  }
}

export async function request<TResult>(
  url: string,
  init: RequestInit & {
    idempotencyKey?: string
    version?: number
    /** For the few endpoints that carry a verdict, not a failure, on a non-2xx
     *  status (the OTP verify answers a wrong code with 401 and a dead
     *  challenge with 410, each with a `{ verified: false, reason }` body
     *  rather than the error envelope). Returning true hands that body back
     *  as the result instead of throwing. Stripped before `fetch`. */
    acceptBody?: (status: number, body: unknown) => boolean
    /** For a public link read whose token in the URL is the whole credential:
     *  send no bearer token and no cookies, even when a staff member is signed
     *  in on the same browser. A forwarded link has no business carrying the
     *  session of whoever happens to open it. Stripped before `fetch`. */
    anonymous?: boolean
  } = {},
): Promise<TResult> {
  const { acceptBody, anonymous, ...fetchInit } = init
  const headers = new Headers(init.headers)
  headers.set('accept', 'application/json')
  /* A FormData body carries its own multipart boundary; forcing JSON here would
   * make the server reject the upload. */
  if (init.body && !(init.body instanceof FormData)) headers.set('content-type', 'application/json')
  const token = anonymous ? null : accessToken()
  if (token) headers.set('authorization', `Bearer ${token}`)
  if (init.idempotencyKey) headers.set('idempotency-key', init.idempotencyKey)
  if (init.version !== undefined) headers.set('if-match-version', String(init.version))

  let response: Response
  try {
    response = await fetch(url, { ...fetchInit, headers, credentials: anonymous ? 'omit' : 'include' })
  } catch (cause) {
    throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
  }

  if (response.status === 204) return undefined as TResult
  const text = await response.text()
  const body = text ? (JSON.parse(text) as unknown) : null

  if (!response.ok) {
    // A status some endpoints use to carry a verdict rather than a failure.
    if (acceptBody?.(response.status, body)) return body as TResult
    const envelope = (body ?? {}) as ErrorBody
    throw new RepositoryError(
      (envelope.error?.code as RepositoryErrorCode) ?? 'internal',
      envelope.error?.message ?? `Request failed with status ${response.status}.`,
      {
        field: envelope.error?.field,
        status: response.status,
        requestId: envelope.error?.requestId,
        messages: envelope.error?.messages,
      },
    )
  }
  return body as TResult
}

function httpCollection<TRow>(base: string, path: string): Collection<TRow> {
  const root = `${base.replace(/\/$/, '')}/${path}`
  return {
    async list(query = {}) {
      const result = await request<Paged<TRow>>(buildUrl(base, path, query))
      /* A malformed envelope is a server bug, and surfacing it as one beats
       * letting `undefined.map` fail three components away. */
      if (!result || !Array.isArray(result.rows) || !result.page) {
        throw new RepositoryError('internal', `The API returned an unexpected shape for ${path}.`)
      }
      return result
    },

    async get(id) {
      return request<TRow>(`${root}/${encodeURIComponent(id)}`)
    },

    async create(input, options = {}) {
      return request<TRow>(root, {
        method: 'POST',
        body: JSON.stringify(input),
        idempotencyKey: options.idempotencyKey,
      })
    },

    async update(id, patch, options = {}) {
      return request<TRow>(`${root}/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
        version: options.version,
        idempotencyKey: options.idempotencyKey,
      })
    },

    async delete(id) {
      await request<void>(`${root}/${encodeURIComponent(id)}`, { method: 'DELETE' })
    },

    async bulkCreate(inputs) {
      const created: TRow[] = []
      for (const input of inputs) {
        created.push(await this.create(input))
      }
      return created
    },

    async bulkUpdate(ids, patch) {
      const result = await request<{ rows: TRow[] }>(`${root}/bulk-update`, {
        method: 'POST',
        body: JSON.stringify({ ids, patch }),
      })
      return result.rows
    },

    async bulkDelete(ids) {
      await request<{ deleted: number }>(`${root}/bulk-delete`, {
        method: 'POST',
        body: JSON.stringify({ ids }),
      })
    },
  }
}

export function createHttpRepository(baseUrl: string): Repository {
  const entries = Object.entries(ENDPOINTS).map(([key, path]) => [
    key,
    httpCollection(baseUrl, path),
  ])
  return Object.fromEntries(entries) as Repository
}
