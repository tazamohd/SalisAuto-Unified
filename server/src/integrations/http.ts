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
  /** Opt-in retry for a failure that provably did not take effect. Absent,
   *  the call is made exactly once, as before. */
  retry?: RetryPolicy
}

/** Bounded retry for a provider call whose failure means the request was not
 *  acted on, so sending it again cannot duplicate a text or a charge:
 *
 *   - **HTTP 429 and 503.** The provider said it is overloaded or throttling
 *     and did not process the request. `Retry-After` (seconds) is honoured up
 *     to `maxDelayMs`; a longer wait is not attempted.
 *   - **A connection that never opened** (`ECONNREFUSED`, DNS failure). The
 *     request did not leave this machine.
 *
 *  Never retried: a timeout, a dropped reply, a 502 or 504, or any other
 *  status. Each of those may have reached the provider, and an SMS sent twice
 *  is a second code on the customer's phone. */
export interface RetryPolicy {
  /** Total tries, including the first. 1 means no retry. */
  attempts: number
  /** Wait before the first retry; doubled each time. Default 250 ms. */
  baseDelayMs?: number
  /** Cap on any single wait, `Retry-After` included. Default 2000 ms. */
  maxDelayMs?: number
  /** Injectable for tests. */
  sleep?: (ms: number) => Promise<void>
}

/** The retry used for interactive SMS sends: one more try, quickly, so a
 *  one-time code is not refused for a provider's momentary 503 while the
 *  person waits on the sign-in screen. */
export const SMS_SEND_RETRY: RetryPolicy = { attempts: 2, baseDelayMs: 300, maxDelayMs: 2000 }

const RETRYABLE_STATUS = new Set([429, 503])
const NEVER_CONNECTED = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN'])

/** True when a fetch rejection means no connection was ever made. */
function neverConnected(cause: unknown): boolean {
  let current: unknown = cause
  for (let depth = 0; depth < 4 && current; depth += 1) {
    const code = (current as { code?: unknown }).code
    if (typeof code === 'string' && NEVER_CONNECTED.has(code)) return true
    current = (current as { cause?: unknown }).cause
  }
  return false
}

/** `Retry-After` as milliseconds from now: delay-seconds or an HTTP-date. */
function retryAfterMs(header: string | null, now = Date.now()): number | null {
  const value = header?.trim()
  if (!value) return null
  if (/^\d+$/.test(value)) return Number(value) * 1000
  const at = Date.parse(value)
  return Number.isNaN(at) ? null : Math.max(0, at - now)
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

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
  const policy = request.retry
  const attempts = Math.max(1, Math.floor(policy?.attempts ?? 1))
  const base = policy?.baseDelayMs ?? 250
  const cap = policy?.maxDelayMs ?? 2000
  const sleep = policy?.sleep ?? defaultSleep
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await callProviderOnce<T>(provider, request, fetchImpl)
    } catch (error) {
      if (attempt >= attempts || !(error instanceof RetryableFailure)) {
        throw error instanceof RetryableFailure ? error.failure : error
      }
      const backoff = base * 2 ** (attempt - 1)
      const wait = error.retryAfterMs ?? backoff
      if (wait > cap) throw error.failure
      await sleep(wait)
    }
  }
}

/** A failure `callProvider` may retry; carries the error to throw if it does
 *  not. Internal: callers only ever see the `ProviderFailure`. */
class RetryableFailure extends Error {
  constructor(
    readonly failure: ProviderFailure,
    readonly retryAfterMs: number | null,
  ) {
    super(failure.message)
  }
}

async function callProviderOnce<T>(
  provider: string,
  request: ProviderRequest,
  fetchImpl: FetchLike,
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
    /* Only a connection that was never made proves nothing happened. A timeout
     * or a dropped connection may come after the provider acted on the request. */
    const unsent = neverConnected(cause)
    const failure = new ProviderFailure(
      provider,
      unsent
        ? `${provider} could not be reached. Nothing was charged or sent.`
        : `${provider} did not answer, so the outcome of the request is not yet known. Check with the provider before retrying.`,
      null,
      reason,
    )
    throw request.retry && unsent ? new RetryableFailure(failure, null) : failure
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
    const failure = new ProviderFailure(
      provider,
      `${provider} refused the request (HTTP ${response.status}).`,
      response.status,
      parsed,
    )
    throw request.retry && RETRYABLE_STATUS.has(response.status)
      ? new RetryableFailure(failure, retryAfterMs(response.headers?.get?.('retry-after') ?? null))
      : failure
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
