/** Account creation by invitation, followed through to the sessions it
 *  produces — the angles `auth.test.ts` does not already take.
 *
 *  - An invite link is a bearer secret: a tampered one previews and accepts as
 *    nothing (404 / 400), and the preview discloses only what the invitee
 *    needs to see.
 *  - Portal access is granted per tenant: another organization's customer id
 *    is 404, and the account an accepted portal invite produces is bound to
 *    exactly that customer.
 *  - A session is revoked by its own id, once; the refresh token dies with it.
 *  - Social sign-in has no adapter in this build and says so (503) without
 *    minting anything.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { decodeJwt } from 'jose'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { memoryTransport, type MemoryTransport } from '../src/auth/otp'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { resetDatabase, SEED } from './harness'
import { fill } from './route-client'

let app: FastifyInstance
let handle: DbHandle
let env: Env
let codes: MemoryTransport

const PASSWORD = 'a-long-and-entirely-adequate-password'

async function call(
  method: 'GET' | 'POST' | 'DELETE',
  pattern: string,
  params: Record<string, string> = {},
  body?: unknown,
  token?: string,
) {
  const response = await app.inject({
    method,
    url: fill(pattern, params),
    headers: {
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
  let parsed: any
  try {
    parsed = response.json()
  } catch {
    parsed = undefined
  }
  return { status: response.statusCode, body: parsed, text: response.body }
}

/** A signed token for a seeded role, as the harness mints them. */
async function staffToken(role: string, orgId: string = SEED.orgId, branchId: string = SEED.mainBranchId) {
  const { SignJWT } = await import('jose')
  return new SignJWT({ role, org_id: orgId, branch_id: branchId, name: `${role} tester` })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(`01JUSER${role.toUpperCase().padEnd(18, 'X').slice(0, 18)}`)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(new TextEncoder().encode(env.JWT_SECRET as string))
}

beforeAll(async () => {
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  codes = memoryTransport()
  app = await buildApp({ db: handle.db, env, otpTransport: codes })
  await app.ready()
}, 120_000)

afterAll(async () => {
  await app?.close()
  await handle?.close()
})

async function inviteStaff(email: string) {
  const owner = await staffToken('owner')
  const created = await call('POST', '/api/v1/admin/staff', {}, { name: 'Lifecycle Hire', email, role: 'advisor', mode: 'invite' }, owner)
  expect(created.status, created.text).toBe(201)
  const token = codes.codeFor(email)
  expect(token).toBeTypeOf('string')
  return token as string
}

describe('a staff invitation, end to end', () => {
  it('previews only what the invitee needs, and a tampered link is nothing', async () => {
    const email = `lifecycle-${Date.now()}@salisauto.sa`
    const token = await inviteStaff(email)

    const preview = await call('GET', '/api/v1/auth/invite/:token', { token })
    expect(preview.status, preview.text).toBe(200)
    expect(preview.body).toMatchObject({ email, name: 'Lifecycle Hire' })
    expect(preview.text).not.toMatch(/hash|password|token/i)

    const tampered = `${token.slice(0, -2)}${token.endsWith('aa') ? 'bb' : 'aa'}`
    expect((await call('GET', '/api/v1/auth/invite/:token', { token: tampered })).status).toBe(404)
    const wrongAccept = await call('POST', '/api/v1/auth/invite/:token/accept', { token: tampered }, { password: PASSWORD })
    expect(wrongAccept.status).toBe(400)

    /* The real link still works after the probes. */
    const accepted = await call('POST', '/api/v1/auth/invite/:token/accept', { token }, { password: PASSWORD })
    expect(accepted.status, accepted.text).toBe(200)
    /* And is spent: the preview no longer resolves. */
    expect((await call('GET', '/api/v1/auth/invite/:token', { token })).status).toBe(404)
  })

  it('produces an account whose sessions can be revoked one at a time', async () => {
    const email = `sessions-${Date.now()}@salisauto.sa`
    const token = await inviteStaff(email)
    expect((await call('POST', '/api/v1/auth/invite/:token/accept', { token }, { password: PASSWORD })).status).toBe(200)

    const first = await call('POST', '/api/v1/auth/login', {}, { email, password: PASSWORD })
    const second = await call('POST', '/api/v1/auth/login', {}, { email, password: PASSWORD })
    expect(first.status, first.text).toBe(200)
    expect(first.body.user).toMatchObject({ role: 'advisor', orgId: SEED.orgId })

    const listed = await call('GET', '/api/v1/auth/sessions', {}, undefined, second.body.accessToken)
    expect(listed.body.sessions.length).toBe(2)

    const sid = (decodeJwt(first.body.refreshToken) as { sid: string }).sid
    const revoked = await call('DELETE', '/api/v1/auth/sessions/:id', { id: sid }, undefined, second.body.accessToken)
    expect(revoked.status, revoked.text).toBe(204)
    expect((await call('DELETE', '/api/v1/auth/sessions/:id', { id: sid }, undefined, second.body.accessToken)).status).toBe(404)

    expect((await call('POST', '/api/v1/auth/refresh', {}, { refreshToken: first.body.refreshToken })).status).toBe(401)
    const survivor = await call('POST', '/api/v1/auth/refresh', {}, { refreshToken: second.body.refreshToken })
    expect(survivor.status, survivor.text).toBe(200)
    const after = await call('GET', '/api/v1/auth/sessions', {}, undefined, survivor.body.accessToken)
    expect(after.body.sessions.length).toBe(1)
  })
})

describe('customer portal access', () => {
  async function customerWithEmail(email: string, token: string) {
    const created = await call(
      'POST',
      '/api/v1/customers',
      {},
      { name: 'Portal Lifecycle', phone: `+9665${String(Date.now()).slice(-8)}`, email },
      token,
    )
    expect(created.status, created.text).toBe(201)
    return created.body._id as string
  }

  it("is refused for another tenant's customer (404) and for a role without customer edit (403)", async () => {
    const neighbourOwner = await staffToken('owner', SEED.otherOrgId, SEED.otherBranchId)
    const theirs = await customerWithEmail(`their-${Date.now()}@example.com`, neighbourOwner)

    const crossTenant = await call('POST', '/api/v1/customers/:id/portal-access', { id: theirs }, {}, await staffToken('frontdesk'))
    expect(crossTenant.status, crossTenant.text).toBe(404)
    const noGrant = await call('POST', '/api/v1/customers/:id/portal-access', { id: theirs }, {}, await staffToken('technician'))
    expect(noGrant.status).toBe(403)
  })

  it('binds the accepted account to exactly that customer', async () => {
    const email = `portal-${Date.now()}@example.com`
    const customerId = await customerWithEmail(email, await staffToken('frontdesk'))
    const granted = await call('POST', '/api/v1/customers/:id/portal-access', { id: customerId }, {}, await staffToken('frontdesk'))
    expect(granted.status, granted.text).toBe(201)
    expect(granted.body.user.role).toBe('customer')

    const invite = codes.codeFor(email) as string
    expect((await call('POST', '/api/v1/auth/invite/:token/accept', { token: invite }, { password: PASSWORD })).status).toBe(200)
    const signedIn = await call('POST', '/api/v1/auth/login', {}, { email, password: PASSWORD })
    expect(signedIn.status, signedIn.text).toBe(200)
    const claims = decodeJwt(signedIn.body.accessToken) as Record<string, unknown>
    expect(claims).toMatchObject({ role: 'customer', org_id: SEED.orgId, customer_id: customerId, scope: 'self' })
  })
})

describe('sign-in adapters this build does not have', () => {
  it('refuses social sign-in with 503 for any provider, and mints no token', async () => {
    for (const provider of ['google', 'apple']) {
      const response = await call('POST', '/api/v1/auth/social/:provider', { provider }, { idToken: 'x' })
      expect(response.status, response.text).toBe(503)
      expect(response.text).not.toContain('accessToken')
    }
  })
})
