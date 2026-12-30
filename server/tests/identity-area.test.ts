import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { decodeJwt } from 'jose'
import type { FastifyInstance } from 'fastify'
import { PERMS } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { users } from '../src/db/schema'
import { systemPrincipal } from '../src/db/tenant'
import { startHarness, SEED, type Harness } from './harness'

/** Area 3 — identity and access: the guarantees the identity plane makes,
 *  asserted together so a change to any of them is a change to this area's
 *  contract.
 *
 *  1. Role and action enforcement. A module grant decides who may call a
 *     gated route, and the *letter* decides what: a manager may read the
 *     staff list and may not add to it.
 *  2. The identity plane's own routes are self-service. Holding the session
 *     is the gate, so a role with no module grant at all may still read its
 *     own account and its own sessions.
 *  3. Session invalidation. A revoked session cannot be refreshed, and the
 *     refresh family stops with it.
 *  4. Tenant isolation. Another tenant's record is 404, never 403: a 403
 *     would confirm the record exists, which is the fact isolation protects.
 *
 *  Each of these is also covered by the suite it belongs to
 *  (`authz-matrix.test.ts`, `auth.test.ts`, `isolation.test.ts`,
 *  `impersonation.test.ts`). This file is the area's own statement of them:
 *  one place to read when the identity plane's guarantees are in question.
 */

const OWNER = 'owner@salisauto.sa'
const MANAGER = 'manager@salisauto.sa'
/* A password for the suite only. The seed ships no hashes — a seeded
 * credential in a repository is a credential in a repository — so the
 * accounts are given one here, through the same service an administrator
 * would use. */
const PASSWORD = 'area3-suite-password-not-a-credential'

let harness: Harness
let app: FastifyInstance

beforeAll(async () => {
  /* The per-route budgets exist and are exercised by their own suite; the
   * rest of this file would otherwise spend its time being rate limited. */
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  harness = await startHarness()
  app = harness.app

  const rows = await withAuthPlane(harness.handle.db, async (tx) =>
    tx.select({ id: users.id, email: users.email }).from(users),
  )
  const idOf = (email: string) => {
    const row = rows.find((r) => r.email === email)
    if (!row) throw new Error(email + ' is not seeded')
    return row.id
  }
  const admin = systemPrincipal(SEED.orgId, SEED.systemUserId)
  await app.auth.service.setPassword(admin, { userId: idOf(OWNER) }, PASSWORD, {})
  await app.auth.service.setPassword(admin, { userId: idOf(MANAGER) }, PASSWORD, {})
}, 180_000)

afterAll(async () => {
  await harness?.close()
})

function get(url: string, token?: string) {
  return app.inject({
    method: 'GET',
    url: `/api/v1${url}`,
    headers: token ? { authorization: `Bearer ${token}` } : {},
  })
}

function post(url: string, body: unknown, token?: string) {
  return app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    payload: JSON.stringify(body ?? {}),
  })
}

function del(url: string, token?: string) {
  return app.inject({
    method: 'DELETE',
    url: `/api/v1${url}`,
    headers: token ? { authorization: `Bearer ${token}` } : {},
  })
}

async function login(email: string) {
  return post('/auth/login', { email, password: PASSWORD })
}

describe('role and action enforcement', () => {
  it('refuses a role with no grant on the module', async () => {
    expect(PERMS.admin.technician, 'the matrix this test rests on').toBe('')
    const response = await get('/admin/staff', await harness.token('technician'))
    expect(response.statusCode).toBe(403)
    expect(response.json().error.code).toBe('forbidden')
  })

  it('lets a role that holds the letter call it', async () => {
    expect(PERMS.admin.manager).toContain('v')
    const response = await get('/admin/staff', await harness.token('manager'))
    expect(response.statusCode, response.body).toBe(200)
  })

  it('refuses the action the role does not hold, even when it may view', async () => {
    /* 'manager' may read the staff list and may not add to it: the letters
     * are per action, not per module. */
    expect(PERMS.admin.manager).not.toContain('c')
    const response = await post(
      '/admin/staff',
      { email: 'new.staff@example.sa', name: 'New Staff', role: 'advisor' },
      await harness.token('manager'),
    )
    expect(response.statusCode).toBe(403)
    expect(response.json().error.code).toBe('forbidden')
  })
})

describe('the identity plane is self-service', () => {
  it('lets a role with no module grant read its own account and sessions', async () => {
    const token = await harness.token('technician')
    expect((await get('/auth/me', token)).statusCode).toBe(200)
    expect((await get('/auth/sessions', token)).statusCode).toBe(200)
  })

  it('refuses the same routes without a session', async () => {
    expect((await get('/auth/me')).statusCode).toBe(401)
    expect((await get('/auth/sessions')).statusCode).toBe(401)
  })

  it('refuses to end an impersonation a session is not in', async () => {
    /* A 204 would confirm the misunderstanding; the route says 403. */
    const token = await harness.token('owner')
    const response = await post('/auth/impersonation/end', {}, token)
    expect(response.statusCode).toBe(403)
    expect((await post('/auth/impersonation/end', {})).statusCode).toBe(401)
  })
})

describe('session invalidation', () => {
  it('kills the session when the caller revokes every device', async () => {
    const session = (await login(OWNER)).json()
    expect(session.accessToken).toBeTypeOf('string')

    const revoked = await post('/auth/sessions/revoke-all', {}, session.accessToken)
    expect(revoked.statusCode, revoked.body).toBe(200)
    expect(revoked.json().revoked).toBeGreaterThanOrEqual(1)

    /* The refresh token is the session's own life: once the row is revoked
     * it cannot be exchanged for a new pair. */
    const refreshed = await post('/auth/refresh', { refreshToken: session.refreshToken })
    expect(refreshed.statusCode).toBe(401)
  })

  it('stops the whole family, not only the session that asked', async () => {
    const one = (await login(OWNER)).json()
    const two = (await login(OWNER)).json()
    expect((await post('/auth/sessions/revoke-all', {}, one.accessToken)).statusCode).toBe(200)
    expect((await post('/auth/refresh', { refreshToken: one.refreshToken })).statusCode).toBe(401)
    expect((await post('/auth/refresh', { refreshToken: two.refreshToken })).statusCode).toBe(401)
  })
})

describe('tenant isolation', () => {
  it('answers 404, not 403, for another account’s session id', async () => {
    const mine = (await login(OWNER)).json()
    const theirs = (await login(MANAGER)).json()
    const theirSessionId = (decodeJwt(theirs.refreshToken) as Record<string, string>).sid

    const response = await del(`/auth/sessions/${theirSessionId}`, mine.accessToken)
    expect(response.statusCode).toBe(404)
    expect(response.json().error.code).toBe('not_found')

    /* And theirs still works, so the 404 was a refusal and not a silent
     * success. */
    expect((await post('/auth/refresh', { refreshToken: theirs.refreshToken })).statusCode).toBe(200)
  })
})
