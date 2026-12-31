/** Account creation by invitation, followed through to the sessions it
 *  produces — the angles `auth.test.ts` does not already take.
 *
 *  - An invite link is a bearer secret: a tampered one previews and accepts as
 *    nothing (404 / 400), and the preview discloses only what the invitee
 *    needs to see.
 *  - The preview and the acceptance name the membership — the organization's
 *    display name and the assigned role — and nothing else about the
 *    organization; an acceptance creates exactly one account, and a repeat,
 *    a race or an expired link creates none.
 *  - Portal access is granted per tenant: another organization's customer id
 *    is 404, and the account an accepted portal invite produces is bound to
 *    exactly that customer.
 *  - A session is revoked by its own id, once; the refresh token dies with it.
 *  - Social sign-in has no adapter in this build and says so (503) without
 *    minting anything.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { decodeJwt } from 'jose'
import type { FastifyInstance } from 'fastify'
import postgres from 'postgres'
import { buildApp } from '../src/app'
import { withAuthPlane } from '../src/auth/context'
import { memoryTransport, type MemoryTransport } from '../src/auth/otp'
import { createDb, type DbHandle } from '../src/db/client'
import { auditLog, organizations, users } from '../src/db/schema'
import { withTenant } from '../src/db/tenant'
import { portalLoginEraser } from '../src/retention/erasers'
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

describe('the membership an invitation creates', () => {
  /* The seeded primary organization (`scripts/seed.ts`): its display name is
   * what every preview and acceptance below must say, and its slug, tax
   * number and plan are what none of them may. */
  const ORG = { id: SEED.orgId, name: 'SALIS AUTO Riyadh', slug: 'salis-riyadh', vat: '300123456700003' }

  /** The account rows an address has in one tenant, read from the database
   *  as the application role on the platform scope — never through the API —
   *  so the count and the state are PostgreSQL's and not a presenter's. */
  async function accounts(email: string, orgId: string = ORG.id) {
    return withAuthPlane(handle.db, async (tx) =>
      tx
        .select({
          id: users.id,
          role: users.role,
          status: users.status,
          customerId: users.customerId,
          hasPassword: sql<boolean>`${users.passwordHash} is not null`,
        })
        .from(users)
        .where(and(eq(users.email, email), eq(users.orgId, orgId), isNull(users.deletedAt))),
    )
  }

  /** The `invite_accepted` entries on record for one account. */
  async function acceptances(userId: string) {
    const rows = await withAuthPlane(handle.db, async (tx) =>
      tx
        .select({ id: auditLog.id })
        .from(auditLog)
        .where(
          and(
            eq(auditLog.entity, 'user'),
            eq(auditLog.entityId, userId),
            sql`${auditLog.after}->>'event' = 'invite_accepted'`,
          ),
        ),
    )
    return rows.length
  }

  /** Ages the invite's challenge past its expiry, as time would. On the
   *  admin connection: the application role holds no UPDATE grant on
   *  `otp_challenges` (0172), so this is the test moving the clock, not a
   *  capability anything in the product has. */
  async function expire(token: string) {
    const admin = postgres(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, { max: 1, onnotice: () => {} })
    try {
      await admin`update otp_challenges set expires_at = now() - interval '1 minute' where id = ${token.slice(0, token.indexOf('.'))}`
    } finally {
      await admin.end({ timeout: 5 })
    }
  }

  it('names the organization and the assigned role on the preview, and nothing else about the organization', async () => {
    const email = `preview-membership-${Date.now()}@salisauto.sa`
    const token = await inviteStaff(email)

    const preview = await call('GET', '/api/v1/auth/invite/:token', { token })
    expect(preview.status, preview.text).toBe(200)
    expect(preview.body).toEqual({
      name: 'Lifecycle Hire',
      email,
      membership: { organizationName: ORG.name, organizationNameAr: null, role: 'advisor' },
    })
    /* Not the sign-in slug, the tax number, the plan, or a neighbour. */
    for (const undisclosed of [ORG.slug, ORG.vat, 'enterprise', 'Neighbouring Garage', SEED.orgId]) {
      expect(preview.text, undisclosed).not.toContain(undisclosed)
    }
    /* A preview consumes nothing: the account is still pending, with no credential. */
    const [waiting] = await accounts(email)
    expect(waiting).toMatchObject({ status: 'pending', hasPassword: false, role: 'advisor' })
  })

  it('accepts into exactly one membership, with the organization and role the database holds', async () => {
    const email = `one-membership-${Date.now()}@salisauto.sa`
    const token = await inviteStaff(email)

    const accepted = await call('POST', '/api/v1/auth/invite/:token/accept', { token }, { password: PASSWORD })
    expect(accepted.status, accepted.text).toBe(200)
    expect(accepted.body.membership).toEqual({
      organizationName: ORG.name,
      organizationNameAr: null,
      role: 'advisor',
    })

    /* Exactly one account for that address in that tenant, active, with a
     * password, holding the role the answer named. */
    const rows = await accounts(email)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ status: 'active', hasPassword: true, role: 'advisor' })

    /* …and the organization the answer named is the one the row belongs to. */
    const [organization] = await withAuthPlane(handle.db, async (tx) =>
      tx
        .select({ name: organizations.name, nameAr: organizations.nameAr })
        .from(organizations)
        .where(eq(organizations.id, ORG.id)),
    )
    expect(organization.name).toBe(accepted.body.membership.organizationName)
    expect(await acceptances(rows[0].id)).toBe(1)

    /* The session the new credential opens carries the same two facts. */
    const signedIn = await call('POST', '/api/v1/auth/login', {}, { email, password: PASSWORD })
    expect(signedIn.status, signedIn.text).toBe(200)
    const claims = decodeJwt(signedIn.body.accessToken) as Record<string, unknown>
    expect(claims).toMatchObject({ role: 'advisor', org_id: ORG.id })
  })

  it('a repeat acceptance writes nothing and answers as an invalid link', async () => {
    const email = `repeat-${Date.now()}@salisauto.sa`
    const token = await inviteStaff(email)
    expect((await call('POST', '/api/v1/auth/invite/:token/accept', { token }, { password: PASSWORD })).status).toBe(200)
    const [before] = await accounts(email)
    expect(await acceptances(before.id)).toBe(1)

    const again = await call('POST', '/api/v1/auth/invite/:token/accept', { token }, { password: 'a-different-long-password' })
    expect(again.status, again.text).toBe(400)
    expect(again.body.error.message).toBe('That invite link is invalid or has expired.')
    expect(again.text).not.toContain('membership')

    /* Still one account, still the first password, nothing new on record. */
    const rows = await accounts(email)
    expect(rows).toHaveLength(1)
    expect(rows[0].id).toBe(before.id)
    expect((await call('POST', '/api/v1/auth/login', {}, { email, password: PASSWORD })).status).toBe(200)
    expect((await call('POST', '/api/v1/auth/login', {}, { email, password: 'a-different-long-password' })).status).toBe(401)
    expect(await acceptances(before.id)).toBe(1)
  })

  it('two acceptances of the same link at once leave one membership', async () => {
    const email = `race-${Date.now()}@salisauto.sa`
    const token = await inviteStaff(email)

    const [first, second] = await Promise.all([
      call('POST', '/api/v1/auth/invite/:token/accept', { token }, { password: PASSWORD }),
      call('POST', '/api/v1/auth/invite/:token/accept', { token }, { password: PASSWORD }),
    ])
    const statuses = [first.status, second.status].sort()
    expect(statuses, `${first.text} ${second.text}`).toEqual([200, 400])
    expect([first, second].find((r) => r.status === 200)?.body.membership.role).toBe('advisor')

    const rows = await accounts(email)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ status: 'active', role: 'advisor' })
    expect(await acceptances(rows[0].id)).toBe(1)
  })

  it('an expired invitation previews and accepts as nothing, and creates no membership', async () => {
    const email = `expired-${Date.now()}@salisauto.sa`
    const token = await inviteStaff(email)
    await expire(token)

    const preview = await call('GET', '/api/v1/auth/invite/:token', { token })
    expect(preview.status, preview.text).toBe(404)
    expect(preview.text).not.toContain('membership')

    const accepted = await call('POST', '/api/v1/auth/invite/:token/accept', { token }, { password: PASSWORD })
    expect(accepted.status, accepted.text).toBe(400)
    expect(accepted.body.error.message).toBe('That invite link is invalid or has expired.')

    /* The pending account the invitation created is still exactly that:
     * pending, with no password, so no credential and no membership exist. */
    const rows = await accounts(email)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ status: 'pending', hasPassword: false })
    expect(await acceptances(rows[0].id)).toBe(0)
    expect((await call('POST', '/api/v1/auth/login', {}, { email, password: PASSWORD })).status).toBe(401)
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
    const accepted = await call('POST', '/api/v1/auth/invite/:token/accept', { token: invite }, { password: PASSWORD })
    expect(accepted.status, accepted.text).toBe(200)
    /* The acceptance names the customer membership it wrote: the garage the
     * customer record belongs to, and `customer` — never a staff role. */
    expect(accepted.body.membership).toEqual({
      organizationName: 'SALIS AUTO Riyadh',
      organizationNameAr: null,
      role: 'customer',
    })
    const signedIn = await call('POST', '/api/v1/auth/login', {}, { email, password: PASSWORD })
    expect(signedIn.status, signedIn.text).toBe(200)
    const claims = decodeJwt(signedIn.body.accessToken) as Record<string, unknown>
    expect(claims).toMatchObject({ role: 'customer', org_id: SEED.orgId, customer_id: customerId, scope: 'self' })
  })

  it('may be granted again once the retention engine has ended the old login', async () => {
    const email = `ended-${Date.now()}@example.com`
    const desk = await staffToken('frontdesk')
    const customerId = await customerWithEmail(email, desk)
    const grant = () => call('POST', '/api/v1/customers/:id/portal-access', { id: customerId }, {}, desk)
    const accept = () => call('POST', '/api/v1/auth/invite/:token/accept', { token: codes.codeFor(email) as string }, { password: PASSWORD })
    const signIn = () => call('POST', '/api/v1/auth/login', {}, { email, password: PASSWORD })
    const first = await grant()
    expect(first.status, first.text).toBe(201)
    expect((await accept()).status).toBe(200)
    expect((await grant()).status, 'a live login is not doubled').toBe(409)
    const held = (await signIn()).body.accessToken as string
    const profile = () => call('GET', '/api/v1/portal/customer/profile', {}, undefined, held)
    expect((await profile()).status).toBe(200)

    const org = { userId: 'retention', role: 'manager', orgId: SEED.orgId, branchId: null, scope: 'org', sessionId: null, customerId: null, supplierId: null } as const
    await withTenant(handle.db, org as never, async (tx) => {
      const plan = await portalLoginEraser.plan(tx, { subjectIds: [customerId] })
      await portalLoginEraser.apply(tx, plan, 'anonymise', { kind: 'erasure_request', requestId: '01JEINVITEERASE00000000001' })
    })
    expect((await signIn()).status).toBe(401)
    const refused = await profile()
    expect(refused.status, 'a token the old login still holds').not.toBe(200)

    const second = await grant()
    expect(second.status, second.text).toBe(201)
    expect((await profile()).status, 'and it stays refused once the login is replaced').toBe(refused.status)
    expect(second.body.user.id).not.toBe(first.body.user.id)
    expect((await accept()).status).toBe(200)
    expect((await signIn()).status).toBe(200)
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
