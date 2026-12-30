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

/** The sentence a refusal is shown in: the reader's half when the server sent
 *  both languages, else its one message, else `fallback`.
 *
 *  Chosen here because most screens print `error.message` as it is, and an
 *  Arabic reader was given English although the Arabic had arrived. The
 *  document's `lang` is what `PreferencesProvider` keeps in step with the
 *  language switch. Code that tests the wording reads `messages.en`. */
export function errorWording(error: ErrorBody['error'], fallback: string): string {
  const page = (globalThis as { document?: { documentElement?: { lang?: string } } }).document
  const language = page?.documentElement?.lang === 'ar' ? 'ar' : 'en'
  return error?.messages?.[language] ?? error?.message ?? fallback
}

/** Everything `request()` accepts on top of `fetch`'s own init. Each extra is
 *  stripped before `fetch` sees the init. */
export interface RequestOptions extends RequestInit {
  idempotencyKey?: string
  version?: number
  /** For the few endpoints that carry a verdict, not a failure, on a non-2xx
   *  status (the OTP verify answers a wrong code with 401 and a dead
   *  challenge with 410, each with a `{ verified: false, reason }` body
   *  rather than the error envelope; the bank-statement import answers 422
   *  with its own report). Returning true hands that body back as the result
   *  instead of throwing. */
  acceptBody?: (status: number, body: unknown) => boolean
  /** For a call whose credential is in the request itself — a public link's
   *  token, an invite, a one-time code, a public lead form: send no bearer
   *  token and no cookies, even when a staff member is signed in on the same
   *  browser. A forwarded link has no business carrying the session of
   *  whoever happens to open it. */
  anonymous?: boolean
  /** The bearer to send in place of the one the session registered — for the
   *  session's own calls, which hold the token they are signing in with,
   *  refreshing or revoking before (or after) the provider knows it. `null`
   *  sends none; cookies still go, unlike `anonymous`, because the refresh
   *  cookie is how a session renews. Omitted, the registered provider's. */
  token?: string | null
  /** How to read a successful body. `json` (the default) parses it; `text`
   *  hands back the string (a CSV export); `blob` hands back the bytes (a
   *  file download). A refusal is read as the error envelope whichever is
   *  chosen. */
  responseType?: 'json' | 'text' | 'blob'
  /** The message a refusal carries when its body has none of its own. The
   *  default is "Request failed with status N."; a screen that words its own
   *  fallback passes it here, and `''` lets the caller tell a server-worded
   *  refusal from one that said nothing. */
  fallbackMessage?: string | ((status: number) => string)
}

/** A body `fetch` sends as it is, with its own content type: a multipart
 *  upload, raw bytes, a form encoding. Anything else is a JSON string. */
function isBinaryBody(body: unknown): boolean {
  return (
    (typeof FormData !== 'undefined' && body instanceof FormData) ||
    (typeof Blob !== 'undefined' && body instanceof Blob) ||
    (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) ||
    body instanceof ArrayBuffer ||
    ArrayBuffer.isView(body)
  )
}

/** A refusal body is read as JSON when it is JSON. A proxy's HTML error page
 *  or an empty 502 is not an envelope, and must not turn into a parse error
 *  that hides the status. */
function parseErrorBody(text: string): unknown {
  if (!text) return null
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

/** `Retry-After` in seconds, when a refusal sends it as a number. */
function retryAfterOf(response: Response): number | undefined {
  const raw = response.headers?.get?.('retry-after')
  if (raw == null || raw === '') return undefined
  const seconds = Number(raw)
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined
}

/** The one function every HTTP call in the app goes through: one place that
 *  attaches the bearer token, one cookie policy, one error envelope. */
export async function request<TResult>(url: string, init: RequestOptions = {}): Promise<TResult> {
  const {
    acceptBody,
    anonymous,
    responseType = 'json',
    fallbackMessage,
    idempotencyKey,
    version,
    token: explicitToken,
    ...fetchInit
  } = init
  const headers = new Headers(init.headers)
  if (!headers.has('accept')) headers.set('accept', 'application/json')
  if (init.body && !isBinaryBody(init.body) && !headers.has('content-type')) {
    headers.set('content-type', 'application/json')
  }
  const token = anonymous ? null : explicitToken !== undefined ? explicitToken : accessToken()
  if (token) headers.set('authorization', `Bearer ${token}`)
  if (idempotencyKey) headers.set('idempotency-key', idempotencyKey)
  if (version !== undefined) headers.set('if-match-version', String(version))

  let response: Response
  try {
    response = await fetch(url, { ...fetchInit, headers, credentials: anonymous ? 'omit' : 'include' })
  } catch (cause) {
    throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
  }

  if (response.ok && responseType === 'blob') return (await response.blob()) as TResult
  if (response.status === 204) return undefined as TResult
  const text = await response.text()

  if (!response.ok) {
    const body = parseErrorBody(text)
    // A status some endpoints use to carry a verdict rather than a failure.
    if (acceptBody?.(response.status, body)) return body as TResult
    const envelope = (body ?? {}) as ErrorBody
    const fallback =
      typeof fallbackMessage === 'function'
        ? fallbackMessage(response.status)
        : (fallbackMessage ?? `Request failed with status ${response.status}.`)
    throw new RepositoryError(
      (envelope.error?.code as RepositoryErrorCode) ?? 'internal',
      errorWording(envelope.error, fallback),
      {
        field: envelope.error?.field,
        status: response.status,
        requestId: envelope.error?.requestId,
        messages: envelope.error?.messages,
        retryAfterSeconds: retryAfterOf(response),
        body,
      },
    )
  }
  if (responseType === 'text') return text as TResult
  return (text ? (JSON.parse(text) as unknown) : null) as TResult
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
