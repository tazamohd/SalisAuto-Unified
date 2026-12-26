/** "Remember me" (task 6.3.1): the option on POST /auth/login lengthens the
 *  session it opens, leaves an ordinary session exactly as it was, survives
 *  refresh rotation and the DEF-003 grace replay, and still ends on sign-out.
 *
 *  The refresh token is checked by its own signed claims — exp minus iat is
 *  the lifetime the client actually receives — and the session row by its
 *  expires_at. Both must agree: a longer token over a short row would fail at
 *  the first refresh.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { decodeJwt } from 'jose'
import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { loadAuthConfig } from '../src/auth/config'
import { withAuthPlane } from '../src/auth/context'
import { REFRESH_COOKIE } from '../src/auth/cookies'
import { memoryTransport } from '../src/auth/otp'
import { createDb, type DbHandle } from '../src/db/client'
import { userSessions, users } from '../src/db/schema'
import { systemPrincipal } from '../src/db/tenant'
import type { Env } from '../src/env'
import { resetDatabase, SEED } from './harness'

const DAY_SECONDS = 24 * 60 * 60
const DEFAULT_TTL = 30 * DAY_SECONDS
const REMEMBER_TTL = 90 * DAY_SECONDS
const ACCESS_TTL = 15 * 60
const PASSWORD = 'correct-horse-battery-staple'
const OWNER = 'owner@salisauto.sa'
const CSRF = { 'x-salis-csrf': '1' }

let app: FastifyInstance
let cookieApp: FastifyInstance
let handle: DbHandle
let env: Env
const previousEnv = {
  refresh: process.env.REFRESH_TOKEN_TTL_DAYS,
  remember: process.env.REMEMBER_ME_TTL_DAYS,
}

function post(
  target: FastifyInstance,
  url: string,
  body: unknown,
  headers: Record<string, string> = {},
) {
  return target.inject({
    method: 'POST',
    url: '/api/v1' + url,
    headers: { 'content-type': 'application/json', ...headers },
    payload: JSON.stringify(body ?? {}),
  })
}

async function signIn(options: { rememberMe?: boolean; target?: FastifyInstance } = {}) {
  const target = options.target ?? app
  const body: Record<string, unknown> = { email: OWNER, password: PASSWORD }
  if (options.rememberMe !== undefined) body.rememberMe = options.rememberMe
  const response = await post(target, '/auth/login', body)
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as {
    accessToken: string
    refreshToken: string
    expiresIn: number
    tokenType: string
  }
}

const refresh = (token: string, target: FastifyInstance = app) =>
  post(target, '/auth/refresh', { refreshToken: token })

function claimsOf(token: string): Record<string, unknown> {
  return decodeJwt(token) as Record<string, unknown>
}

function ttlOf(token: string): number {
  const claims = claimsOf(token)
  return Number(claims.exp) - Number(claims.iat)
}

const sidOf = (token: string) => String(claimsOf(token).sid)

async function sessionRow(id: string) {
  const [row] = await withAuthPlane(handle.db, (tx) =>
    tx.select().from(userSessions).where(eq(userSessions.id, id)),
  )
  return row
}

const daysUntil = (date: Date) => (date.getTime() - Date.now()) / 1000 / DAY_SECONDS

/** The single salis_rt Set-Cookie header on a response, or undefined. */
function refreshCookieHeader(response: { headers: Record<string, unknown> }): string | undefined {
  const raw = response.headers['set-cookie']
  const entries = Array.isArray(raw) ? raw.map(String) : raw ? [String(raw)] : []
  const pieces = entries.flatMap((entry) => entry.split(', '))
  return pieces.find((piece) => piece.trim().startsWith(REFRESH_COOKIE + '='))?.trim()
}

function refreshCookieValue(response: { headers: Record<string, unknown> }): string | undefined {
  const header = refreshCookieHeader(response)
  const match = header ? /^salis_rt=([^;]*)/.exec(header) : null
  return match?.[1] || undefined
}

function refreshCookieMaxAge(response: { headers: Record<string, unknown> }): number | undefined {
  const header = refreshCookieHeader(response)
  const match = header ? /Max-Age=([0-9]+)/.exec(header) : null
  return match ? Number(match[1]) : undefined
}

beforeAll(async () => {
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.REFRESH_TOKEN_TTL_DAYS = '30'
  process.env.REMEMBER_ME_TTL_DAYS = '90'
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  app = await buildApp({ db: handle.db, env, otpTransport: memoryTransport() })
  await app.ready()
  process.env.AUTH_REFRESH_TRANSPORT = 'cookie'
  try {
    cookieApp = await buildApp({ db: handle.db, env, otpTransport: memoryTransport() })
    await cookieApp.ready()
  } finally {
    delete process.env.AUTH_REFRESH_TRANSPORT
  }

  const [owner] = await withAuthPlane(handle.db, (tx) =>
    tx.select({ id: users.id }).from(users).where(eq(users.email, OWNER)),
  )
  await app.auth.service.setPassword(
    systemPrincipal(SEED.orgId, SEED.systemUserId),
    { userId: owner!.id },
    PASSWORD,
    {},
  )
})

afterAll(async () => {
  await cookieApp?.close()
  await app?.close()
  await handle?.close()
  if (previousEnv.refresh === undefined) delete process.env.REFRESH_TOKEN_TTL_DAYS
  else process.env.REFRESH_TOKEN_TTL_DAYS = previousEnv.refresh
  if (previousEnv.remember === undefined) delete process.env.REMEMBER_ME_TTL_DAYS
  else process.env.REMEMBER_ME_TTL_DAYS = previousEnv.remember
})

describe('POST /auth/login — remember me changes only the selected session lifetime', () => {
  it('leaves the default session at 30 days when rememberMe is omitted', async () => {
    const body = await signIn()
    expect(body.expiresIn).toBe(ACCESS_TTL)
    expect(ttlOf(body.accessToken)).toBe(ACCESS_TTL)
    expect(ttlOf(body.refreshToken)).toBe(DEFAULT_TTL)
    expect(claimsOf(body.refreshToken).rmb).toBeUndefined()

    const row = await sessionRow(sidOf(body.refreshToken))
    expect(row).toBeDefined()
    expect(daysUntil(row!.expiresAt)).toBeGreaterThan(29.9)
    expect(daysUntil(row!.expiresAt)).toBeLessThan(30.1)
  })

  it('leaves the default session at 30 days when rememberMe is explicitly false', async () => {
    const body = await signIn({ rememberMe: false })
    expect(ttlOf(body.refreshToken)).toBe(DEFAULT_TTL)
    expect(claimsOf(body.refreshToken).rmb).toBeUndefined()
    const row = await sessionRow(sidOf(body.refreshToken))
    expect(daysUntil(row!.expiresAt)).toBeGreaterThan(29.9)
    expect(daysUntil(row!.expiresAt)).toBeLessThan(30.1)
  })

  it('issues a 90-day remembered session when rememberMe is true, with the access token unchanged', async () => {
    const body = await signIn({ rememberMe: true })
    expect(body.expiresIn).toBe(ACCESS_TTL)
    expect(ttlOf(body.accessToken)).toBe(ACCESS_TTL)
    expect(body.tokenType).toBe('Bearer')
    expect(ttlOf(body.refreshToken)).toBe(REMEMBER_TTL)
    expect(claimsOf(body.refreshToken).rmb).toBe(true)

    const row = await sessionRow(sidOf(body.refreshToken))
    expect(row).toBeDefined()
    expect(daysUntil(row!.expiresAt)).toBeGreaterThan(89.9)
    expect(daysUntil(row!.expiresAt)).toBeLessThan(90.1)
  })

  it('refuses a non-boolean rememberMe instead of treating it as true', async () => {
    const response = await post(app, '/auth/login', {
      email: OWNER,
      password: PASSWORD,
      rememberMe: 'yes',
    })
    expect(response.statusCode).toBe(400)
    expect(response.json().error.code).toBe('bad_request')
  })
})

describe('refresh — remembered sessions keep the longer lifetime', () => {
  it('rotation preserves the 90-day lifetime and the signed claim', async () => {
    const first = await signIn({ rememberMe: true })
    const firstSid = sidOf(first.refreshToken)
    const rotatedResponse = await refresh(first.refreshToken)
    expect(rotatedResponse.statusCode, rotatedResponse.body).toBe(200)
    const rotated = rotatedResponse.json() as { refreshToken: string }

    expect(ttlOf(rotated.refreshToken)).toBe(REMEMBER_TTL)
    expect(claimsOf(rotated.refreshToken).rmb).toBe(true)
    const secondSid = sidOf(rotated.refreshToken)
    expect(secondSid).not.toBe(firstSid)

    const second = await sessionRow(secondSid)
    expect(daysUntil(second!.expiresAt)).toBeGreaterThan(89.9)
    expect(daysUntil(second!.expiresAt)).toBeLessThan(90.1)
    const old = await sessionRow(firstSid)
    expect(old!.replacedBy).toBe(secondSid)
  })

  it('grace replay of a remembered token returns the same 90-day successor', async () => {
    const first = await signIn({ rememberMe: true })
    const rotated = (await refresh(first.refreshToken)).json() as { refreshToken: string }
    const replayResponse = await refresh(first.refreshToken)
    expect(replayResponse.statusCode, replayResponse.body).toBe(200)
    const replay = replayResponse.json() as { refreshToken: string }

    expect(replay.refreshToken).toBe(rotated.refreshToken)
    expect(ttlOf(replay.refreshToken)).toBe(REMEMBER_TTL)
    expect(claimsOf(replay.refreshToken).rmb).toBe(true)
  })

  it('rotation keeps an ordinary session at the 30-day default with no remembered claim', async () => {
    const first = await signIn()
    const rotatedResponse = await refresh(first.refreshToken)
    expect(rotatedResponse.statusCode, rotatedResponse.body).toBe(200)
    const rotated = rotatedResponse.json() as { refreshToken: string }

    expect(ttlOf(rotated.refreshToken)).toBe(DEFAULT_TTL)
    expect(claimsOf(rotated.refreshToken).rmb).toBeUndefined()
    const row = await sessionRow(sidOf(rotated.refreshToken))
    expect(daysUntil(row!.expiresAt)).toBeGreaterThan(29.9)
    expect(daysUntil(row!.expiresAt)).toBeLessThan(30.1)
  })

  it('a remembered session still loses its whole family when a token is replayed outside the grace rule', async () => {
    const first = await signIn({ rememberMe: true })
    const second = (await refresh(first.refreshToken)).json() as { refreshToken: string }
    const third = (await refresh(second.refreshToken)).json() as { refreshToken: string }

    const replay = await refresh(first.refreshToken)
    expect(replay.statusCode).toBe(401)
    expect(replay.json().error.message).toMatch(/already used/i)
    expect((await refresh(third.refreshToken)).statusCode).toBe(401)
  })
})

describe('sign-out still ends a remembered session', () => {
  it('revokes the 90-day session row and its refresh token', async () => {
    const signedIn = await signIn({ rememberMe: true })
    const sid = sidOf(signedIn.refreshToken)
    const before = await sessionRow(sid)
    expect(daysUntil(before!.expiresAt)).toBeGreaterThan(89.9)
    expect(before!.revokedAt).toBeNull()

    const logout = await post(app, '/auth/logout', { refreshToken: signedIn.refreshToken })
    expect(logout.statusCode).toBe(204)

    const after = await sessionRow(sid)
    expect(after!.revokedAt).not.toBeNull()
    const afterLogout = await refresh(signedIn.refreshToken)
    expect(afterLogout.statusCode).toBe(401)
  })
})

describe('cookie transport — the refresh cookie follows the session lifetime', () => {
  it('sets a 30-day cookie for an ordinary login and a 90-day cookie for a remembered one', async () => {
    const ordinary = await post(cookieApp, '/auth/login', { email: OWNER, password: PASSWORD })
    expect(ordinary.statusCode, ordinary.body).toBe(200)
    expect(refreshCookieMaxAge(ordinary)).toBe(DEFAULT_TTL)
    expect(refreshCookieValue(ordinary)).toBeDefined()

    const remembered = await post(cookieApp, '/auth/login', {
      email: OWNER,
      password: PASSWORD,
      rememberMe: true,
    })
    expect(remembered.statusCode, remembered.body).toBe(200)
    expect(refreshCookieMaxAge(remembered)).toBe(REMEMBER_TTL)
    expect(refreshCookieValue(remembered)).toBeDefined()
  })

  it('rotates a remembered cookie with the 90-day Max-Age intact', async () => {
    const remembered = await post(cookieApp, '/auth/login', {
      email: OWNER,
      password: PASSWORD,
      rememberMe: true,
    })
    const token = refreshCookieValue(remembered) as string
    expect(token).toBeTruthy()

    const rotated = await post(
      cookieApp,
      '/auth/refresh',
      {},
      { cookie: REFRESH_COOKIE + '=' + token, ...CSRF },
    )
    expect(rotated.statusCode, rotated.body).toBe(200)
    expect(refreshCookieMaxAge(rotated)).toBe(REMEMBER_TTL)
    expect(refreshCookieValue(rotated)).toBeDefined()
    expect(refreshCookieValue(rotated)).not.toBe(token)
  })
})

describe('configuration and the MFA ticket', () => {
  it('defaults to a 90-day remembered lifetime, strictly longer than the 30-day default', () => {
    const config = loadAuthConfig({})
    expect(config.refreshTokenTtlSeconds).toBe(DEFAULT_TTL)
    expect(config.rememberMeTokenTtlSeconds).toBe(REMEMBER_TTL)
  })

  it('refuses a remembered lifetime that is not longer than the default', () => {
    expect(() =>
      loadAuthConfig({ REFRESH_TOKEN_TTL_DAYS: '90', REMEMBER_ME_TTL_DAYS: '90' }),
    ).toThrow(/REMEMBER_ME_TTL_DAYS must be greater/)
    expect(() =>
      loadAuthConfig({ REFRESH_TOKEN_TTL_DAYS: '90', REMEMBER_ME_TTL_DAYS: '30' }),
    ).toThrow(/REMEMBER_ME_TTL_DAYS must be greater/)
  })

  it('carries rememberMe through the MFA ticket so /auth/2fa/verify needs no extra field', async () => {
    const remembered = await app.auth.signer.signMfaTicket({
      userId: 'user-1',
      orgId: 'org-1',
      rememberMe: true,
    })
    expect(await app.auth.signer.verifyMfaTicket(remembered)).toMatchObject({
      userId: 'user-1',
      orgId: 'org-1',
      rememberMe: true,
    })

    const ordinary = await app.auth.signer.signMfaTicket({ userId: 'user-1', orgId: 'org-1' })
    expect(await app.auth.signer.verifyMfaTicket(ordinary)).toMatchObject({
      userId: 'user-1',
      orgId: 'org-1',
      rememberMe: false,
    })
  })
})
