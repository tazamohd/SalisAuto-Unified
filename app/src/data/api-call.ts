import { API_URL, request, type RequestOptions } from './repository'

/* The calls that are not collection CRUD — an action on a record (`POST /jobs/:id/
 * transition`), a report read, a file download, a multipart upload, a public
 * form — named by their path under `VITE_API_URL` and sent through the same
 * `request()` the collections use. So a screen module that needs one is a
 * thin typed wrapper (`approveX = (id) => apiCall('POST', \`x/${id}/approve\`)`)
 * and carries no token, header or error parsing of its own.
 *
 * It reads `API_URL` through `./repository`, the module every importer uses,
 * rather than from inside it, so a test that points that module at a live API
 * points these calls there too. */

export type ApiMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export type ApiQuery = Readonly<Record<string, string | number | boolean | null | undefined>>

export interface ApiCallOptions extends Omit<RequestOptions, 'method' | 'body'> {
  /** A plain value is sent as JSON; a `FormData`, `Blob` or other binary body
   *  is sent as it is, with the browser's own content type. Omitted, the call
   *  carries no body and no content type. */
  body?: unknown
  /** Appended as a query string. `undefined` and `null` entries are left out. */
  query?: ApiQuery
}

/** The absolute href of an API path. A leading slash on `path` is optional:
 *  `apiHref('jobs')` and `apiHref('/jobs')` name the same endpoint. */
export function apiHref(path: string, query?: ApiQuery): string {
  const href = `${API_URL.replace(/\/$/, '')}/${path.replace(/^\//, '')}`
  if (!query) return href
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) params.set(key, String(value))
  }
  const search = params.toString()
  if (!search) return href
  return `${href}${href.includes('?') ? '&' : '?'}${search}`
}

function isRawBody(body: unknown): body is BodyInit {
  return (
    (typeof FormData !== 'undefined' && body instanceof FormData) ||
    (typeof Blob !== 'undefined' && body instanceof Blob) ||
    (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) ||
    body instanceof ArrayBuffer ||
    ArrayBuffer.isView(body)
  )
}

/** One call to the API by method and path. The token, the cookie policy, the
 *  JSON encoding and the error envelope are `request()`'s. */
export function apiCall<TResult>(method: ApiMethod, path: string, options: ApiCallOptions = {}): Promise<TResult> {
  const { body, query, ...rest } = options
  return request<TResult>(apiHref(path, query), {
    ...rest,
    method,
    ...(body === undefined ? {} : { body: isRawBody(body) ? body : JSON.stringify(body) }),
  })
}

/** A file from the API — an export, a document — as bytes. A refusal is the
 *  same `RepositoryError` any other call raises. */
export function apiDownload(path: string, options: Omit<ApiCallOptions, 'responseType'> = {}): Promise<Blob> {
  return apiCall<Blob>('GET', path, { ...options, responseType: 'blob' })
}
