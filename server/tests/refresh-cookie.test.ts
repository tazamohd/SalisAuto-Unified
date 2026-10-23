/** Refresh token as an httpOnly cookie (S4-T9, `AUTH_REFRESH_TRANSPORT=cookie`).
 *
 *  Two apps on one database: the default (`body`) one, which must be exactly
 *  what it always was, and a `cookie` one. The cookie one is checked for the
 *  cookie's attributes, for the JSON no longer carrying the token on any of
 *  the four issuing endpoints, for the CSRF header rule, for the one-time
 *  body-to-cookie migration, and for logout. The cookie helpers are unit
 *  tested at the bottom.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { inArray } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { buildApp } from '../src/app'
import { withAuthPlane } from '../src/auth/context'
import {
  REFRESH_COOKIE,
  clearRefreshCookie,
  readCookie,
  refreshCookie,
  secureFor,
} from '../src/auth/cookies'
import { memoryTransport } from '../src/auth/otp'
import { createDb, type DbHandle } from '../src/db/client'
import { users } from '../src/db/schema'
import { systemPrincipal } from '../src/db/tenant'
import type { Env } from '../src/env'
import { resetDatabase, SEED } from './harness'

const PASSWORD = 'correct-horse-battery-staple'
const OWNER = 'owner@salisauto.sa'
const TEST_ACCOUNT = 'test@salisauto.sa'
const CSRF = { 'x-salis-csrf': '1' }

let env: Env
let handle: DbHandle
let bodyApp: FastifyInstance
let cookieApp: FastifyInstance

function post(
  app: FastifyInstance,
  url: string,
  body: unknown,
  headers: Record<string, string> = {},
) {
  return app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: { 'content-type': 'application/json', ...headers },
    payload: JSON.stringify(body ?? {}),
  })
}

/** The single `set-cookie` a response carried, as a string. */
function setCookieOf(response: { headers: Record<string, unknown> }): string {
  const raw = response.headers['set-cookie']
  const value = Array.isArray(raw) ? raw.join('\n') : String(raw ?? '')
  return value
}

function cookieValue(response: { headers: Record<string, unknown> }): string | undefined {
  const header = setCookieOf(response)
  const match = new RegExp(`${REFRESH_COOKIE}=([^;]*)`).exec(header)
  return match?.[1] || undefined
}

async function cookieLogin(email = OWNER, headers: Record<string, string> = {}) {
  const response = await post(cookieApp, '/auth/login', { email, password: PASSWORD }, headers)
  expect(response.statusCode, response.body).toBe(200)
  return response
}

beforeAll(async () => {
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  bodyApp = await buildApp({ db: handle.db, env, otpTransport: memoryTransport() })
  await bodyApp.ready()
  process.env.AUTH_REFRESH_TRANSPORT = 'cookie'
  try {
    cookieApp = await buildApp({ db: handle.db, env, otpTransport: memoryTransport() })
    await cookieApp.ready()
  } finally {
    delete process.env.AUTH_REFRESH_TRANSPORT
  }

  const rows = await withAuthPlane(handle.db, (tx) =>
    tx.select({ id: users.id }).from(users).where(inArray(users.email, [OWNER, TEST_ACCOUNT])),
  )
  const admin = systemPrincipal(SEED.orgId, SEED.systemUserId)
  for (const row of rows) await bodyApp.auth.service.setPassword(admin, { userId: row.id }, PASSWORD, {})
})

afterAll(async () => {
  await bodyApp?.close()
  await cookieApp?.close()
  await handle?.close()
})

describe('cookie transport — issuing', () => {
  it('login sets an httpOnly, SameSite=Strict, path-scoped cookie and omits the token from the JSON', async () => {
    const response = await cookieLogin()
    const header = setCookieOf(response)
    expect(header).toContain(`${REFRESH_COOKIE}=`)
    expect(header).toContain('HttpOnly')
    expect(header).toContain('SameSite=Strict')
    expect(header).toContain('Path=/api/v1/auth')
    expect(header).toContain('Max-Age=2592000')
    // The default inject host is localhost: no Secure, so local dev works.
    expect(header).not.toContain('Secure')
    expect(Object.keys(response.json())).not.toContain('refreshToken')
    expect(response.json().accessToken).toBeTypeOf('string')
  })

  it('is Secure on any non-loopback host', async () => {
    const response = await cookieLogin(OWNER, { host: 'api.example.com' })
    expect(setCookieOf(response)).toContain('Secure')
  })

  it('register and switch-role set the cookie too, and omit the body token', async () => {
    const registered = await post(cookieApp, '/auth/register', {
      name: 'Cookie Garage Owner',
      email: 'cookie-owner@nowhere.invalid',
      password: 'a-long-enough-new-password',
      organizationName: 'Cookie Garage',
    })
    expect(registered.statusCode, registered.body).toBe(201)
    expect(cookieValue(registered)).toBeDefined()
    expect(Object.keys(registered.json())).not.toContain('refreshToken')

    const signedIn = await cookieLogin(TEST_ACCOUNT)
    const switched = await cookieApp.inject({
      method: 'POST',
      url: '/api/v1/auth/switch-role',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${signedIn.json().accessToken}`,
      },
      payload: JSON.stringify({ role: 'manager' }),
    })
    expect(switched.statusCode, switched.body).toBe(200)
    expect(cookieValue(switched)).toBeDefined()
    expect(Object.keys(switched.json())).not.toContain('refreshToken')
    expect(switched.json().entitlements).toBeDefined()
    // Put the test account back as it was.
    await cookieApp.inject({
      method: 'POST',
      url: '/api/v1/auth/switch-role',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${switched.json().accessToken}` },
      payload: JSON.stringify({ role: 'test' }),
    })
  })
})

describe('cookie transport — refresh and logout', () => {
  it('refuses a refresh without the CSRF header, and rotates the cookie with it', async () => {
    const token = cookieValue(await cookieLogin()) as string
    const cookie = { cookie: `${REFRESH_COOKIE}=${token}` }

    const noHeader = await post(cookieApp, '/auth/refresh', {}, cookie)
    expect(noHeader.statusCode).toBe(403)
    expect(noHeader.json().error.code).toBe('forbidden')

    const rotated = await post(cookieApp, '/auth/refresh', {}, { ...cookie, ...CSRF })
    expect(rotated.statusCode, rotated.body).toBe(200)
    const next = cookieValue(rotated)
    expect(next).toBeDefined()
    expect(next).not.toBe(token)
    expect(Object.keys(rotated.json())).not.toContain('refreshToken')

    // DEF-003's grace replay works through the cookie as well.
    const replay = await post(cookieApp, '/auth/refresh', {}, { ...cookie, ...CSRF })
    expect(replay.statusCode, replay.body).toBe(200)
    expect(cookieValue(replay)).toBe(next)
  })

  it('with the header but no cookie and no body: 401, and the cookie is cleared', async () => {
    const response = await post(cookieApp, '/auth/refresh', {}, CSRF)
    expect(response.statusCode).toBe(401)
    expect(response.json().error.code).toBe('unauthenticated')
    expect(setCookieOf(response)).toContain('Max-Age=0')
  })

  it('a dead cookie is cleared on refusal', async () => {
    const response = await post(
      cookieApp,
      '/auth/refresh',
      {},
      { ...CSRF, cookie: `${REFRESH_COOKIE}=not-a-real-token.at.all` },
    )
    expect(response.statusCode).toBe(401)
    expect(setCookieOf(response)).toContain('Max-Age=0')
  })

  it('migrates a body-held token into the cookie once', async () => {
    // What a client that signed in before the switch holds: a body-mode token.
    const legacy = (await post(bodyApp, '/auth/login', { email: OWNER, password: PASSWORD })).json()
    expect(legacy.refreshToken).toBeTypeOf('string')
    const moved = await post(cookieApp, '/auth/refresh', { refreshToken: legacy.refreshToken }, CSRF)
    expect(moved.statusCode, moved.body).toBe(200)
    expect(cookieValue(moved)).toBeDefined()
    expect(Object.keys(moved.json())).not.toContain('refreshToken')
  })

  it('logout revokes the session behind the cookie and clears it', async () => {
    const token = cookieValue(await cookieLogin()) as string
    const cookie = { cookie: `${REFRESH_COOKIE}=${token}` }
    expect((await post(cookieApp, '/auth/logout', {}, cookie)).statusCode).toBe(403)

    const out = await post(cookieApp, '/auth/logout', {}, { ...cookie, ...CSRF })
    expect(out.statusCode).toBe(204)
    expect(setCookieOf(out)).toContain('Max-Age=0')
    expect(setCookieOf(out)).toContain('Path=/api/v1/auth')
    expect((await post(cookieApp, '/auth/refresh', {}, { ...cookie, ...CSRF })).statusCode).toBe(401)
  })
})

describe('body transport (the default) is unchanged', () => {
  it('puts no refresh cookie on the reply and needs no CSRF header', async () => {
    const login = await post(bodyApp, '/auth/login', { email: OWNER, password: PASSWORD })
    expect(login.statusCode).toBe(200)
    /* The property this test exists for: under `body` transport the refresh
     * token travels in the JSON and never in a cookie. Asserted by name rather
     * than as "no Set-Cookie at all", because a sign-in now also sets the
     * `salis_did` device correlator (OC-05/T22) — a different cookie, with a
     * different purpose, that is not a credential and authorizes nothing. Its
     * own attributes are pinned in `auth-password-change-devices.test.ts`;
     * what matters here is that the *refresh token* is not among them. */
    const cookies = login.headers['set-cookie']
    const all = Array.isArray(cookies) ? cookies : cookies ? [String(cookies)] : []
    expect(all.some((line) => line.startsWith(`${REFRESH_COOKIE}=`))).toBe(false)
    expect(login.json().refreshToken).toBeTypeOf('string')
    expect(Object.keys(login.json())).toEqual(['accessToken', 'refreshToken', 'expiresIn', 'tokenType', 'user'])

    const refreshed = await post(bodyApp, '/auth/refresh', { refreshToken: login.json().refreshToken })
    expect(refreshed.statusCode, refreshed.body).toBe(200)
    expect(refreshed.headers['set-cookie']).toBeUndefined()
    expect(refreshed.json().refreshToken).toBeTypeOf('string')

    // A missing body is still a 400, not a cookie lookup.
    expect((await post(bodyApp, '/auth/refresh', {})).statusCode).toBe(400)
  })
})

describe('CORS preflight for the CSRF header', () => {
  it('allows credentials and the x-salis-csrf header for a configured origin', async () => {
    const app = await buildApp({
      db: handle.db,
      env: { ...env, corsOrigins: ['http://localhost:5173'] },
      otpTransport: memoryTransport(),
    })
    await app.ready()
    try {
      const response = await app.inject({
        method: 'OPTIONS',
        url: '/api/v1/auth/refresh',
        headers: {
          origin: 'http://localhost:5173',
          'access-control-request-method': 'POST',
          'access-control-request-headers': 'content-type,x-salis-csrf',
        },
      })
      expect(response.statusCode).toBeLessThan(300)
      expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173')
      expect(response.headers['access-control-allow-credentials']).toBe('true')
      expect(String(response.headers['access-control-allow-headers'])).toContain('x-salis-csrf')
    } finally {
      await app.close()
    }
  })
})

describe('cookie helpers', () => {
  it('reads one cookie by exact name', () => {
    expect(readCookie(undefined, REFRESH_COOKIE)).toBeUndefined()
    expect(readCookie('', REFRESH_COOKIE)).toBeUndefined()
    expect(readCookie('a=1; salis_rt=abc.def-ghi_j; b=2', REFRESH_COOKIE)).toBe('abc.def-ghi_j')
    expect(readCookie('salis_rt2=nope', REFRESH_COOKIE)).toBeUndefined()
    expect(readCookie('xsalis_rt=nope; salis_rt=yes', REFRESH_COOKIE)).toBe('yes')
    expect(readCookie('salis_rt=', REFRESH_COOKIE)).toBeUndefined()
    expect(readCookie('garbage; salis_rt=v', REFRESH_COOKIE)).toBe('v')
  })

  it('writes and clears with matching attributes', () => {
    expect(refreshCookie({ value: 'v', maxAgeSeconds: 60, path: '/p', secure: true })).toBe(
      'salis_rt=v; Path=/p; Max-Age=60; HttpOnly; SameSite=Strict; Secure',
    )
    expect(clearRefreshCookie({ path: '/p', secure: false })).toBe(
      'salis_rt=; Path=/p; Max-Age=0; HttpOnly; SameSite=Strict',
    )
  })

  it('is Secure except on loopback outside production', () => {
    const at = (hostname: string) => ({ hostname }) as FastifyRequest
    expect(secureFor(at('localhost'), false)).toBe(false)
    expect(secureFor(at('127.0.0.1'), false)).toBe(false)
    expect(secureFor(at('[::1]'), false)).toBe(false)
    expect(secureFor(at('localhost'), true)).toBe(true)
    expect(secureFor(at('app.salisauto.sa'), false)).toBe(true)
  })
})
