/** The refresh token as an httpOnly cookie (S4-T9, `AUTH_REFRESH_TRANSPORT=cookie`).
 *
 *  In the default `body` transport the refresh token travels in the JSON and
 *  the app keeps it in `localStorage`, where any script that runs on the page
 *  — an injected one included — can read it and take a 30-day session away.
 *  In `cookie` transport it travels only in a cookie the page cannot read:
 *
 *  - `HttpOnly` — no script, ours or anyone else's, can read it.
 *  - `SameSite=Strict` — the browser never attaches it to a request that
 *    another site initiated, which is the primary CSRF defence.
 *  - `Secure` — always in production, and everywhere but a loopback host, so
 *    `vite preview` against `http://localhost` still works in development.
 *  - `Path` — `AUTH_REFRESH_COOKIE_PATH`, default `/api/v1/auth`. Not
 *    `/api/v1/auth/refresh`: the browser would then never send it to
 *    `/auth/logout`, logout could not revoke the session row, and every
 *    sign-out would leave a live 30-day session behind. The auth routes are
 *    the only ones that see it; no data route ever does.
 *
 *  The `__Host-` prefix would pin the cookie to its host more strictly, but it
 *  requires `Path=/`, which would send the credential with every API request.
 *  Scoping the path was judged the larger win.
 *
 *  The second CSRF layer is `REFRESH_CSRF_HEADER`: `/auth/refresh` and
 *  `/auth/logout` refuse a cookie-mode request without it. A custom header
 *  cannot be set by a form or a simple cross-origin request; it forces a CORS
 *  preflight, which only an origin in `CORS_ORIGINS` passes.
 *
 *  No dependency: `@fastify/cookie` is not installed and this needs one read
 *  and two writes of a single, fixed-name cookie.
 */
import type { FastifyRequest } from 'fastify'

export const REFRESH_COOKIE = 'salis_rt'
export const REFRESH_CSRF_HEADER = 'x-salis-csrf'
export const REFRESH_CSRF_VALUE = '1'

/** Reads one cookie from a `Cookie` header. Exact name match (`salis_rt2` is
 *  not `salis_rt`), no decoding — a JWT is base64url and dots, which need
 *  none, and a value we did not write is simply an invalid token. */
export function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined
  for (const part of header.split(';')) {
    const pair = part.trim()
    const eq = pair.indexOf('=')
    if (eq <= 0) continue
    if (pair.slice(0, eq).trim() !== name) continue
    const value = pair.slice(eq + 1).trim()
    return value.length > 0 ? value : undefined
  }
  return undefined
}

export interface RefreshCookieOptions {
  value: string
  maxAgeSeconds: number
  path: string
  secure: boolean
}

export function refreshCookie(options: RefreshCookieOptions): string {
  return [
    `${REFRESH_COOKIE}=${options.value}`,
    `Path=${options.path}`,
    `Max-Age=${Math.max(0, Math.floor(options.maxAgeSeconds))}`,
    'HttpOnly',
    'SameSite=Strict',
    ...(options.secure ? ['Secure'] : []),
  ].join('; ')
}

/** Same name, path and attributes, empty value and `Max-Age=0`: a browser
 *  only deletes a cookie whose name *and* path match the one it holds. */
export function clearRefreshCookie(options: { path: string; secure: boolean }): string {
  return refreshCookie({ value: '', maxAgeSeconds: 0, path: options.path, secure: options.secure })
}

/** The device correlator (`salis_did`, OC-05/T22) — same writer, different
 *  rules, and the differences are deliberate:
 *
 *  - `Path=/`, not the auth path. The refresh cookie is scoped tightly because
 *    it is a credential and must not ride along on data requests; this one is
 *    not a credential, and it has to be present on whichever path a sign-in is
 *    attempted from.
 *  - `SameSite=Lax`, not `Strict`. Strict is the refresh token's primary CSRF
 *    defence; here there is nothing to defend — the cookie authorizes nothing
 *    — and Lax keeps a device recognised when the sign-in page was arrived at
 *    from a link in an email, which Strict would make look like a new device
 *    every time.
 *  - `HttpOnly` all the same: nothing in the page needs to read it, and a
 *    value no script can touch is one an XSS cannot copy to make a stolen
 *    password's sign-in look familiar.
 */
export function deviceCookie(options: { name: string; value: string; maxAgeSeconds: number; secure: boolean }): string {
  return [
    `${options.name}=${options.value}`,
    'Path=/',
    `Max-Age=${Math.max(0, Math.floor(options.maxAgeSeconds))}`,
    'HttpOnly',
    'SameSite=Lax',
    ...(options.secure ? ['Secure'] : []),
  ].join('; ')
}

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])

/** `Secure` everywhere except a loopback host outside production. Fastify 5's
 *  `request.hostname` carries no port. */
export function secureFor(request: FastifyRequest, production: boolean): boolean {
  return production || !LOOPBACK_HOSTS.has(request.hostname)
}
