/** DEF-003: idempotent refresh rotation inside a short grace window.
 *
 *  Every full page load spends the rotating refresh token on mount. Two loads
 *  racing — double F5, StrictMode's double effect, a reload that lands before
 *  the first response did — used to present one token twice, and reuse
 *  detection signed the real user out. Now the immediately previous token,
 *  replayed within `REFRESH_REUSE_GRACE_SECONDS`, gets the *same* successor
 *  back. Everything outside that narrow case must still be treated as theft,
 *  and most of this file checks exactly that.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { decodeJwt } from 'jose'
import { and, eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { withAuthPlane } from '../src/auth/context'
import { memoryTransport } from '../src/auth/otp'
import { createDb, type DbHandle } from '../src/db/client'
import { auditLog, userSessions, users } from '../src/db/schema'
import { systemPrincipal } from '../src/db/tenant'
import type { Env } from '../src/env'
import { resetDatabase, SEED } from './harness'

const PASSWORD = 'correct-horse-battery-staple'
const OWNER = 'owner@salisauto.sa'

let app: FastifyInstance
let handle: DbHandle
let env: Env

function post(target: FastifyInstance, url: string, body: unknown) {
  return target.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: { 'content-type': 'application/json' },
    payload: JSON.stringify(body ?? {}),
  })
}

async function signIn(target: FastifyInstance = app) {
  const response = await post(target, '/auth/login', { email: OWNER, password: PASSWORD })
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as { accessToken: string; refreshToken: string }
}

const refresh = (token: string, target: FastifyInstance = app) =>
  post(target, '/auth/refresh', { refreshToken: token })

const sidOf = (token: string) => (decodeJwt(token) as Record<string, string>).sid as string
const fidOf = (token: string) => (decodeJwt(token) as Record<string, string>).fid as string

async function sessionRow(id: string) {
  const [row] = await withAuthPlane(handle.db, (tx) =>
    tx.select().from(userSessions).where(eq(userSessions.id, id)),
  )
  return row
}

async function auditEvents(event: string, entityId?: string) {
  const rows = await withAuthPlane(handle.db, (tx) =>
    tx
      .select({ entityId: auditLog.entityId, after: auditLog.after, reason: auditLog.reason })
      .from(auditLog)
      .where(eq(auditLog.entity, 'session')),
  )
  return rows.filter(
    (row) =>
      (row.after as Record<string, unknown> | null)?.event === event &&
      (entityId === undefined || row.entityId === entityId),
  )
}

beforeAll(async () => {
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  app = await buildApp({ db: handle.db, env, otpTransport: memoryTransport() })
  await app.ready()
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
  await app?.close()
  await handle?.close()
})

describe('refresh reuse grace window (DEF-003)', () => {
  it('replaying the previous token within the window returns the same successor', async () => {
    const first = await signIn()
    const rotated = await refresh(first.refreshToken)
    expect(rotated.statusCode, rotated.body).toBe(200)
    const replay = await refresh(first.refreshToken)
    expect(replay.statusCode, replay.body).toBe(200)

    // Byte-identical: nothing new was minted, the lost response is re-sent.
    expect(replay.json().refreshToken).toBe(rotated.json().refreshToken)
    expect(sidOf(replay.json().refreshToken)).toBe(sidOf(rotated.json().refreshToken))
    expect(await auditEvents('refresh_rotation_replayed', sidOf(rotated.json().refreshToken))).toHaveLength(1)

    // And the successor is still an ordinary, live, once-usable token.
    expect((await refresh(rotated.json().refreshToken)).statusCode).toBe(200)
  })

  it('two concurrent refreshes with one token both succeed with one successor', async () => {
    const first = await signIn()
    const [a, b] = await Promise.all([refresh(first.refreshToken), refresh(first.refreshToken)])
    expect(a.statusCode, a.body).toBe(200)
    expect(b.statusCode, b.body).toBe(200)
    expect(a.json().refreshToken).toBe(b.json().refreshToken)

    const family = await withAuthPlane(handle.db, (tx) =>
      tx.select({ id: userSessions.id }).from(userSessions).where(eq(userSessions.familyId, fidOf(first.refreshToken))),
    )
    expect(family).toHaveLength(2)
  })

  it('outside the window, a replay is reuse: the family is revoked and audited', async () => {
    const first = await signIn()
    const second = (await refresh(first.refreshToken)).json()
    await withAuthPlane(handle.db, (tx) =>
      tx
        .update(userSessions)
        .set({ revokedAt: new Date(Date.now() - 60_000) })
        .where(eq(userSessions.id, sidOf(first.refreshToken))),
    )
    const replay = await refresh(first.refreshToken)
    expect(replay.statusCode).toBe(401)
    expect(replay.json().error.message).toMatch(/already used/i)
    expect((await refresh(second.refreshToken)).statusCode).toBe(401)
    expect(await auditEvents('refresh_token_reuse', sidOf(first.refreshToken))).toHaveLength(1)
  })

  it('a signed-out token replayed within the window is still refused', async () => {
    const session = await signIn()
    const out = await post(app, '/auth/logout', { refreshToken: session.refreshToken })
    expect(out.statusCode).toBe(204)
    // Logout sets revoked_at but no replaced_by: there is no successor to hand
    // back, so this is reuse however recent.
    expect((await refresh(session.refreshToken)).statusCode).toBe(401)
  })

  it('only the immediately previous token is covered: two hops back is reuse', async () => {
    const a = await signIn()
    const b = (await refresh(a.refreshToken)).json()
    const c = (await refresh(b.refreshToken)).json()
    const replay = await refresh(a.refreshToken)
    expect(replay.statusCode).toBe(401)
    expect(replay.json().error.message).toMatch(/already used/i)
    expect((await sessionRow(sidOf(c.refreshToken)))?.revokedAt).not.toBeNull()
    expect((await refresh(c.refreshToken)).statusCode).toBe(401)
  })

  it('a successor not derived from the presented token (rotated before this change) is reuse', async () => {
    const first = await signIn()
    const second = (await refresh(first.refreshToken)).json()
    // What a row rotated under the old random-secret scheme looks like: its
    // digest is not the one the predecessor derives.
    await withAuthPlane(handle.db, (tx) =>
      tx
        .update(userSessions)
        .set({ refreshTokenHash: 'f'.repeat(64) })
        .where(eq(userSessions.id, sidOf(second.refreshToken))),
    )
    expect((await refresh(first.refreshToken)).statusCode).toBe(401)
    expect((await sessionRow(sidOf(second.refreshToken)))?.revokedAt).not.toBeNull()
  })

  it('the access token from a replayed rotation authenticates', async () => {
    const first = await signIn()
    await refresh(first.refreshToken)
    const replay = (await refresh(first.refreshToken)).json()
    const me = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { authorization: `Bearer ${replay.accessToken}` },
    })
    expect(me.statusCode, me.body).toBe(200)
  })

  it('REFRESH_REUSE_GRACE_SECONDS=0 restores strict one-use behaviour', async () => {
    process.env.REFRESH_REUSE_GRACE_SECONDS = '0'
    const strict = await buildApp({ db: handle.db, env, otpTransport: memoryTransport() })
    await strict.ready()
    try {
      const first = await signIn(strict)
      const second = (await refresh(first.refreshToken, strict)).json()
      const replay = await refresh(first.refreshToken, strict)
      expect(replay.statusCode).toBe(401)
      expect((await refresh(second.refreshToken, strict)).statusCode).toBe(401)
      const reuse = await withAuthPlane(handle.db, (tx) =>
        tx
          .select({ id: auditLog.id })
          .from(auditLog)
          .where(and(eq(auditLog.entityId, sidOf(first.refreshToken)), eq(auditLog.reason, 'refresh_token_reuse'))),
      )
      expect(reuse).toHaveLength(1)
    } finally {
      await strict.close()
      delete process.env.REFRESH_REUSE_GRACE_SECONDS
    }
  })
})
