/** The HTTP client every live provider adapter uses, and the one error shape
 *  a provider failure becomes.
 *
 *  Two properties matter:
 *
 *  - **A timeout on every call.** A provider that hangs must not hold a
 *    request — or a database transaction — open indefinitely.
 *  - **Provider bodies never reach the client.** A gateway's error payload can
 *    carry account names, card fingerprints or request ids for *their*
 *    support desk; the log gets it, the client gets a sentence and our request
 *    id, the same rule `app.ts` applies to driver errors.
 */
import { createHmac, timingSafeEqual } from 'node:crypto'
import { ApiError } from '../http/errors'

export type FetchLike = typeof fetch

/** The provider answered with an error, timed out, or could not be reached.
 *  Surfaces as a 503 `external_dependency_unavailable` — the API is fine, the
 *  dependency is not — with the provider's own detail kept for the log. */
export class ProviderFailure extends ApiError {
  readonly provider: string
  readonly upstreamStatus: number | null
  constructor(provider: string, message: string, upstreamStatus: number | null, detail?: unknown) {
    super('external_dependency_unavailable', message, {
      detail: { provider, upstreamStatus, upstream: detail },
    })
    this.name = 'ProviderFailure'
    this.provider = provider
    this.upstreamStatus = upstreamStatus
  }
}

export interface ProviderRequest {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE'
  url: string
  headers?: Record<string, string>
  /** An object is sent as JSON; a `URLSearchParams` as a form. */
  body?: unknown
  timeoutMs?: number
}

export interface ProviderResponse<T = unknown> {
  status: number
  body: T
}

/** Calls a provider and returns its parsed JSON, or throws `ProviderFailure`
 *  for a transport error, a timeout or any non-2xx. */
export async function callProvider<T = unknown>(
  provider: string,
  request: ProviderRequest,
  fetchImpl: FetchLike = fetch,
): Promise<ProviderResponse<T>> {
  const headers: Record<string, string> = { accept: 'application/json', ...request.headers }
  let body: string | undefined
  if (request.body instanceof URLSearchParams) {
    headers['content-type'] = 'application/x-www-form-urlencoded'
    body = request.body.toString()
  } else if (request.body !== undefined) {
    headers['content-type'] = 'application/json'
    body = JSON.stringify(request.body)
  }

  let response: Response
  try {
    response = await fetchImpl(request.url, {
      method: request.method,
      headers,
      body,
      signal: AbortSignal.timeout(request.timeoutMs ?? 15_000),
    })
  } catch (cause) {
    const reason = cause instanceof Error ? cause.message : String(cause)
    throw new ProviderFailure(provider, `${provider} could not be reached. Nothing was charged or sent.`, null, reason)
  }

  /* The timeout covers the body too, so a provider that sends its headers and
   * then stalls, or drops the connection mid-reply, fails here. The request
   * DID reach it: for a write, whether it took effect is not known, and the
   * message must not say otherwise. */
  let text: string
  try {
    text = await response.text()
  } catch (cause) {
    const reason = cause instanceof Error ? cause.message : String(cause)
    throw new ProviderFailure(provider, `${provider} did not finish its reply, so the outcome of the request is unknown. Check with the provider before retrying.`, null, reason)
  }
  let parsed: unknown = text
  try {
    parsed = text ? JSON.parse(text) : null
  } catch {
    /* Not JSON — kept as text for the log. */
  }
  if (!response.ok) {
    throw new ProviderFailure(
      provider,
      `${provider} refused the request (HTTP ${response.status}).`,
      response.status,
      parsed,
    )
  }
  return { status: response.status, body: parsed as T }
}

export function hmacSha256Hex(secret: string, payload: string | Buffer): string {
  return createHmac('sha256', secret).update(payload).digest('hex')
}

/** Verifies an HMAC-SHA256 signature header over the exact raw request body.
 *
 *  Accepts the bare hex digest or the `sha256=<hex>` spelling most providers
 *  use. Constant-time on the digest; an empty secret never verifies anything —
 *  a webhook with no secret configured must refuse, not accept everyone. */
export function verifyHmacSignature(secret: string, rawBody: string | Buffer, header: string | undefined): boolean {
  if (!secret || !header) return false
  const presented = header.trim().replace(/^sha256=/i, '').toLowerCase()
  if (!/^[0-9a-f]{64}$/.test(presented)) return false
  const expected = Buffer.from(hmacSha256Hex(secret, rawBody), 'hex')
  return timingSafeEqual(expected, Buffer.from(presented, 'hex'))
}

/** Constant-time string equality for shared tokens. */
export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, 'utf8')
  const right = Buffer.from(b, 'utf8')
  if (left.length !== right.length || left.length === 0) return false
  return timingSafeEqual(left, right)
}
