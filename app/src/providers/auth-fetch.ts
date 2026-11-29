/** The one transport `SessionProvider` uses for `/auth/*`: JSON in and out,
 *  credentials included for the cookie transport, the CSRF header on request.
 *  Its own file for the 1,000-line budget `check-ux-ratchet` holds every
 *  source file to; nothing outside the provider calls it. */
import { API_URL } from '@/data/repository'

/** The server's error envelope, `{ error: { code, message } }`, read off an
 *  `authFetch` body; `fallback` when the body carries none. */
export function errorCode(body: unknown, fallback: string): string {
  const envelope = body as { error?: { code?: string } } | null
  return envelope?.error?.code ?? fallback
}

export function errorMessage(body: unknown, fallback: string): string {
  const envelope = body as { error?: { message?: string } } | null
  return envelope?.error?.message ?? fallback
}

function authUrl(path: string): string {
  return `${API_URL.replace(/\/$/, '')}/auth${path}`
}

export async function authFetch(
  path: string,
  init: RequestInit & { token?: string; csrf?: boolean } = {},
): Promise<{ ok: boolean; status: number; body: unknown; retryAfter?: number }> {
  const { token, csrf, ...rest } = init
  const headers = new Headers(rest.headers)
  headers.set('accept', 'application/json')
  if (rest.body) headers.set('content-type', 'application/json')
  if (token) headers.set('authorization', `Bearer ${token}`)
  /* The server's cookie transport refuses refresh and logout without it: a
   * custom header forces a CORS preflight that only allowed origins pass. Sent
   * in body mode too, where it is ignored, so switching the server over needs
   * no client release. */
  if (csrf) headers.set('x-salis-csrf', '1')
  let response: Response
  try {
    response = await fetch(authUrl(path), { ...rest, headers, credentials: 'include' })
  } catch {
    return { ok: false, status: 0, body: null }
  }
  const text = await response.text()
  /* Present only when the server sent one — the brute-force lockout's 429
   * says how long it lasts, and nothing here guesses at it. */
  const retryAfter = Number(response.headers?.get('retry-after') ?? NaN)
  return {
    ok: response.ok,
    status: response.status,
    body: text ? (JSON.parse(text) as unknown) : null,
    ...(Number.isFinite(retryAfter) && retryAfter > 0 ? { retryAfter } : {}),
  }
}
