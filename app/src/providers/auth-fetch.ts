/** The one transport `SessionProvider` uses for `/auth/*`: JSON in and out,
 *  credentials included for the cookie transport, the CSRF header on request.
 *  It goes through the shared `request()` like every other call; what it adds
 *  is the session's own token (passed in, not read from the provider it is
 *  about to set) and an answer the provider reads as a verdict rather than a
 *  thrown error. Its own file for the 1,000-line budget `check-ux-ratchet`
 *  holds every source file to; nothing outside the provider calls it. */
import { API_URL, RepositoryError, request } from '@/data/repository'
import { errorWording, type ErrorBody } from '@/data/repository/http'

/** The server's error envelope, `{ error: { code, message } }`, read off an
 *  `authFetch` body; `fallback` when the body carries none. */
export function errorCode(body: unknown, fallback: string): string {
  const envelope = body as { error?: { code?: string } } | null
  return envelope?.error?.code ?? fallback
}

export function errorMessage(body: unknown, fallback: string): string {
  return errorWording((body as ErrorBody | null)?.error, fallback)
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
  /* The server's cookie transport refuses refresh and logout without it: a
   * custom header forces a CORS preflight that only allowed origins pass. Sent
   * in body mode too, where it is ignored, so switching the server over needs
   * no client release. */
  if (csrf) headers.set('x-salis-csrf', '1')
  try {
    const body = await request<unknown>(authUrl(path), { ...rest, headers, token: token ?? null })
    /* `status` matters only on a refusal (0, 401, 409, 429); every success
     * reads the same to the provider, so it is reported as 200. */
    return { ok: true, status: 200, body: body ?? null }
  } catch (error) {
    if (!(error instanceof RepositoryError) || !error.status) return { ok: false, status: 0, body: null }
    /* Present only when the server sent one — the brute-force lockout's 429
     * says how long it lasts, and nothing here guesses at it. */
    const retryAfter = error.retryAfterSeconds
    return {
      ok: false,
      status: error.status,
      body: error.body ?? null,
      ...(retryAfter !== undefined && retryAfter > 0 ? { retryAfter } : {}),
    }
  }
}
