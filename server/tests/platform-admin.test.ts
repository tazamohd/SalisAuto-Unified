/** Platform administration (BLK-013 pack Q): `/platform/*`.
 *
 *  The SuperAdmin console and the Organizations directory are the one place
 *  this API deliberately crosses tenants, so this file is mostly about the
 *  fences around that:
 *
 *   - only the platform operator gets in (scope `platform` AND the module) —
 *     every other role, the switch-role `test` account included, gets 403;
 *   - a tenant owner cannot see another tenant through these routes, nor
 *     through any route that existed before them;
 *   - every platform read and write leaves an audit row naming the platform
 *     actor, stored with `org_id NULL` so no tenant can read or forge it;
 *   - the status lifecycle is the framework's, and the database refuses a
 *     tenant changing its own status even where `p_self` would allow the
 *     UPDATE;
 *   - suspension really cuts the tenant off: open sessions revoked, login and
 *     refresh refused, and re-activation restores it.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SignJWT } from 'jose'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { PLATFORM_OPERATOR_ROLES, ROLE_IDS, type RoleId } from '@salis/contract'
import { buildApp } from '../src/app'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { auditLog, organizations, userSessions, users } from '../src/db/schema'
import { systemPrincipal, withTenant, type Principal } from '../src/db/tenant'
import type { Env } from '../src/env'
import { resetDatabase, SEED } from './harness'

const PASSWORD = 'a-perfectly-ordinary-password'
const TEST_ACCOUNT = 'test@salisauto.sa'
const PLATFORM_ACCOUNT = 'admin@salisauto.com'
const OTHER_OWNER = 'owner@neighbour-garage.sa'
const SUSPENDED_MESSAGE = 'This organization is suspended. Contact the platform administrator.'

let app: FastifyInstance
let handle: DbHandle
let env: Env
let superadminId: string
let superadminOrg: string
let otherOwnerId: string

async function token(
  role: RoleId,
  opts: { sub?: string; orgId?: string; branchId?: string | null } = {},
): Promise<string> {
  const key = new TextEncoder().encode(env.JWT_SECRET as string)
  return new SignJWT({
    role,
    org_id: opts.orgId ?? SEED.orgId,
    branch_id: opts.branchId === undefined ? SEED.mainBranchId : opts.branchId,
    /* Claims the widest scope on purpose: the server derives scope from the
     * role, so this must change nothing. */
    scope: 'platform',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(opts.sub ?? `01JPLAT${role.toUpperCase().padEnd(19, 'X').slice(0, 19)}`)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(key)
}

const platformToken = () => token('superadmin', { sub: superadminId, orgId: superadminOrg })

function get(url: string, bearer?: string) {
  return app.inject({
    method: 'GET',
    url: `/api/v1${url}`,
    headers: bearer ? { authorization: `Bearer ${bearer}` } : {},
  })
}

function post(url: string, body: unknown, bearer?: string) {
  return app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: {
      'content-type': 'application/json',
      ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
    },
    payload: JSON.stringify(body ?? {}),
  })
}

async function orgState(id: string) {
  const [row] = await withAuthPlane(handle.db, (tx) =>
    tx
      .select({ status: organizations.status, version: organizations.version, reason: organizations.statusReason })
      .from(organizations)
      .where(eq(organizations.id, id)),
  )
  return row!
}

/** The PostgreSQL SQLSTATE a rejected statement failed with, whether the
 *  driver error arrives bare or wrapped by the query builder. */
async function sqlstateOf(work: Promise<unknown>): Promise<string | null> {
  try {
    await work
    return null
  } catch (error) {
    let e: unknown = error
    for (let depth = 0; e && depth < 5; depth += 1) {
      const code = (e as { code?: unknown }).code
      if (typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code)) return code
      e = (e as { cause?: unknown }).cause
    }
    throw error
  }
}

/** Puts an org back to `active` through the platform plane, so each case
 *  starts from a known state whatever the previous one left. */
async function reactivate(id: string) {
  await withAuthPlane(handle.db, (tx) =>
    tx.update(organizations).set({ status: 'active', statusReason: null }).where(eq(organizations.id, id)),
  )
}

beforeAll(async () => {
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  app = await buildApp({ db: handle.db, env })
  await app.ready()

  const seeded = await withAuthPlane(handle.db, (tx) =>
    tx.select({ id: users.id, email: users.email, orgId: users.orgId }).from(users),
  )
  const platform = seeded.find((u) => u.email === PLATFORM_ACCOUNT)!
  superadminId = platform.id
  superadminOrg = platform.orgId
  const testAccount = seeded.find((u) => u.email === TEST_ACCOUNT)!

  /* An owner in the neighbouring tenant — the seed has none — so there is a
   * real account whose organization can be suspended out from under it. */
  otherOwnerId = ulid()
  await withAuthPlane(handle.db, (tx) =>
    tx.insert(users).values({
      id: otherOwnerId,
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      email: OTHER_OWNER,
      name: 'Neighbour Owner',
      role: 'owner',
      status: 'active',
    }),
  )
  await app.auth.service.setPassword(
    systemPrincipal(SEED.otherOrgId, otherOwnerId),
    { userId: otherOwnerId },
    PASSWORD,
    {},
  )
  const home = systemPrincipal(SEED.orgId, SEED.systemUserId)
  await app.auth.service.setPassword(home, { userId: superadminId }, PASSWORD, {})
  await app.auth.service.setPassword(home, { userId: testAccount.id }, PASSWORD, {})
}, 120_000)

afterAll(async () => {
  await app?.close()
  await handle?.close()
})

const ENDPOINTS = (id: string) =>
  [
    ['GET', '/platform/organizations'],
    ['GET', `/platform/organizations/${id}`],
    ['POST', `/platform/organizations/${id}/suspend`],
    ['POST', `/platform/organizations/${id}/activate`],
    ['GET', '/platform/audit'],
    /* OC-06's break-glass. On the same fence as the rest: it turns a tenant's
     * administrator IP allowlist off, which is the one way back from a tenant
     * locking itself out, and it must be the platform operator's alone. */
    ['POST', `/platform/organizations/${id}/admin-ip-allowlist/disable`],
  ] as const

describe('who may use /platform/*', () => {
  it('is exactly the superadmin role, derived from scope and module', () => {
    expect(PLATFORM_OPERATOR_ROLES).toEqual(['superadmin'])
  })

  it('refuses every other role with 403 on every endpoint — owner and test included', async () => {
    for (const role of ROLE_IDS.filter((r) => r !== 'superadmin')) {
      const bearer = await token(role)
      for (const [method, url] of ENDPOINTS(SEED.otherOrgId)) {
        const response =
          method === 'GET' ? await get(url, bearer) : await post(url, { reason: 'checking the fence' }, bearer)
        expect(response.statusCode, `${role} ${method} ${url}: ${response.body}`).toBe(403)
        expect(response.json().error.message).toBe('Platform administration is limited to the platform operator.')
      }
    }
    // Nothing moved.
    expect((await orgState(SEED.otherOrgId)).status).toBe('active')
  })

  it('refuses no token at all with 401', async () => {
    expect((await get('/platform/organizations')).statusCode).toBe(401)
  })

  it('refuses the real switch-role test account, as itself and as owner, and it cannot become superadmin', async () => {
    const login = await post('/auth/login', { email: TEST_ACCOUNT, password: PASSWORD })
    expect(login.statusCode, login.body).toBe(200)
    const asTest = login.json().accessToken as string
    expect((await get('/platform/organizations', asTest)).statusCode).toBe(403)

    const switched = await post('/auth/switch-role', { role: 'owner' }, asTest)
    expect(switched.statusCode, switched.body).toBe(200)
    const asOwner = switched.json().accessToken as string
    expect((await get('/platform/organizations', asOwner)).statusCode).toBe(403)
    expect((await get(`/platform/organizations/${SEED.otherOrgId}`, asOwner)).statusCode).toBe(403)

    const escalate = await post('/auth/switch-role', { role: 'superadmin' }, asOwner)
    expect(escalate.statusCode).toBe(403)

    const back = await post('/auth/switch-role', { role: 'test' }, asOwner)
    expect(back.statusCode, back.body).toBe(200)
  })
})

describe('an organization admin cannot see other organizations', () => {
  it("gets 403 — the same answer as for its own id — on another org's detail", async () => {
    const owner = await token('owner')
    const other = await get(`/platform/organizations/${SEED.otherOrgId}`, owner)
    const own = await get(`/platform/organizations/${SEED.orgId}`, owner)
    expect(other.statusCode).toBe(403)
    expect(own.statusCode).toBe(403)
    expect(other.json().error.message).toBe(own.json().error.message)
  })

  it('reads only its own organization through GET /organization', async () => {
    const [mine, theirs] = await withAuthPlane(handle.db, async (tx) => [
      (await tx.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, SEED.orgId)))[0]!,
      (await tx.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, SEED.otherOrgId)))[0]!,
    ])
    const response = await get('/organization', await token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }))
    expect(response.statusCode).toBe(200)
    expect(response.json().name).toBe(theirs.name)
    expect(response.json().name).not.toBe(mine.name)
  })

  it('has no generic collection route to the organization directory', async () => {
    const response = await get('/organizations', await token('owner'))
    expect(response.statusCode).toBe(404)
  })

  it('sees exactly its own organization row under RLS', async () => {
    const owner: Principal = { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: null, role: 'owner', scope: 'all' }
    const rows = await withTenant(handle.db, owner, (tx) => tx.select({ id: organizations.id }).from(organizations))
    expect(rows.map((r) => r.id)).toEqual([SEED.orgId])
  })
})

describe('the directory and detail, as the platform operator', () => {
  it('lists every tenant with real counts, as numbers', async () => {
    const response = await get('/platform/organizations', await platformToken())
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json()
    const ids = body.rows.map((r: { id: string }) => r.id)
    expect(ids).toEqual(expect.arrayContaining([SEED.orgId, SEED.otherOrgId]))

    const counts = await withAuthPlane(handle.db, (tx) =>
      tx
        .select({ orgId: users.orgId, n: sql<number>`count(*)`.mapWith(Number) })
        .from(users)
        .where(isNull(users.deletedAt))
        .groupBy(users.orgId),
    )
    for (const row of body.rows as { id: string; users: { total: number; active: number }; branches: number; active: boolean; status: string }[]) {
      expect(typeof row.users.total).toBe('number')
      expect(typeof row.users.active).toBe('number')
      expect(typeof row.branches).toBe('number')
      expect(row.users.total).toBe(counts.find((c) => c.orgId === row.id)?.n ?? 0)
      expect(row.active).toBe(row.status === 'active')
    }
    const home = body.rows.find((r: { id: string }) => r.id === SEED.orgId)
    expect(home.branches).toBe(2)

    for (const value of Object.values(body.summary)) expect(typeof value).toBe('number')
    expect(body.summary.organizations).toBe(2)
    expect(body.summary.users).toBe(counts.reduce((sum, c) => sum + c.n, 0))
    expect(body.page).toMatchObject({ page: 1, pageSize: 25, total: 2, totalPages: 1 })
  })

  it('filters by search term and by status', async () => {
    const bearer = await platformToken()
    const [other] = await withAuthPlane(handle.db, (tx) =>
      tx.select({ slug: organizations.slug }).from(organizations).where(eq(organizations.id, SEED.otherOrgId)),
    )
    const bySlug = (await get(`/platform/organizations?q=${encodeURIComponent(other!.slug)}`, bearer)).json()
    expect(bySlug.rows.map((r: { id: string }) => r.id)).toEqual([SEED.otherOrgId])

    const nothing = (await get('/platform/organizations?q=%25%25no-such-garage', bearer)).json()
    expect(nothing.rows).toEqual([])
    // The KPIs describe the platform, not the filtered page.
    expect(nothing.summary.organizations).toBe(2)

    const suspended = (await get('/platform/organizations?status=suspended', bearer)).json()
    expect(suspended.rows).toEqual([])
    const active = (await get('/platform/organizations?status=active', bearer)).json()
    expect(active.rows).toHaveLength(2)

    expect((await get('/platform/organizations?status=closed', bearer)).statusCode).toBe(400)
    expect((await get('/platform/organizations?pageSize=500', bearer)).statusCode).toBe(400)
  })

  it('shows one tenant with counts, subscription requests and no user list', async () => {
    const response = await get(`/platform/organizations/${SEED.otherOrgId}`, await platformToken())
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json()
    expect(body.organization.id).toBe(SEED.otherOrgId)
    expect(body.organization.users.total).toBe(1)
    expect(Array.isArray(body.subscriptionRequests)).toBe(true)
    expect(Array.isArray(body.platformActivity)).toBe(true)
    // Counts only: no tenant's people cross the boundary.
    expect(JSON.stringify(body)).not.toContain(OTHER_OWNER)
  })

  it('answers 404 for an unknown id and 400 for a malformed one', async () => {
    const bearer = await platformToken()
    expect((await get('/platform/organizations/01JZZZZZZZZZZZZZZZZZZZZZZZ', bearer)).statusCode).toBe(404)
    expect((await get('/platform/organizations/not-an-id', bearer)).statusCode).toBe(400)
  })
})

describe('the lifecycle', () => {
  it('suspends once, then 409 on a repeat; activates once, then 409 on a repeat', async () => {
    const bearer = await platformToken()
    const first = await post(`/platform/organizations/${SEED.otherOrgId}/suspend`, { reason: 'Unpaid invoice' }, bearer)
    expect(first.statusCode, first.body).toBe(200)
    expect(first.json()).toMatchObject({ status: 'suspended', active: false, statusReason: 'Unpaid invoice' })

    const again = await post(`/platform/organizations/${SEED.otherOrgId}/suspend`, { reason: 'Unpaid invoice' }, bearer)
    expect(again.statusCode).toBe(409)
    expect(again.json().error.message).toBe('The organization is already suspended.')

    const activate = await post(`/platform/organizations/${SEED.otherOrgId}/activate`, {}, bearer)
    expect(activate.statusCode, activate.body).toBe(200)
    expect(activate.json()).toMatchObject({ status: 'active', active: true })

    const twice = await post(`/platform/organizations/${SEED.otherOrgId}/activate`, {}, bearer)
    expect(twice.statusCode).toBe(409)
    expect(twice.json().error.message).toBe('The organization is already active.')
  })

  it("refuses to suspend the platform operator's own organization with 422 on 'id'", async () => {
    const response = await post(`/platform/organizations/${superadminOrg}/suspend`, { reason: 'Locking myself out' }, await platformToken())
    expect(response.statusCode).toBe(422)
    expect(response.json().error).toMatchObject({
      code: 'rule_violated',
      field: 'id',
      message: "The platform operator's own organization cannot be suspended.",
    })
    expect((await orgState(superadminOrg)).status).toBe('active')
  })

  it('refuses a stale version with 409 and changes nothing', async () => {
    const { version } = await orgState(SEED.otherOrgId)
    const response = await post(
      `/platform/organizations/${SEED.otherOrgId}/suspend`,
      { reason: 'Stale screen', version: version - 1 },
      await platformToken(),
    )
    expect(response.statusCode).toBe(409)
    expect(response.json().error.code).toBe('version_conflict')
    expect((await orgState(SEED.otherOrgId)).status).toBe('active')
  })

  it('requires a reason of at least 3 characters to suspend', async () => {
    const bearer = await platformToken()
    for (const body of [{}, { reason: '' }, { reason: '  x ' }]) {
      const response = await post(`/platform/organizations/${SEED.otherOrgId}/suspend`, body, bearer)
      expect(response.statusCode, JSON.stringify(body)).toBe(400)
    }
    expect((await orgState(SEED.otherOrgId)).status).toBe('active')
  })

  it("refuses a tenant changing its own status in the database, even though p_self allows the UPDATE", async () => {
    const owner: Principal = {
      userId: otherOwnerId,
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      role: 'owner',
      scope: 'all',
    }
    expect(
      await sqlstateOf(
      withTenant(handle.db, owner, (tx) =>
        tx.update(organizations).set({ status: 'suspended' }).where(eq(organizations.id, SEED.otherOrgId)),
      ),
      ),
    ).toBe('42501')
    expect(
      await sqlstateOf(
      withTenant(handle.db, owner, (tx) =>
        tx.update(organizations).set({ statusReason: 'self-cleared' }).where(eq(organizations.id, SEED.otherOrgId)),
      ),
      ),
    ).toBe('42501')
    // Other columns are still the tenant's own to change.
    await withTenant(handle.db, owner, (tx) =>
      tx.update(organizations).set({ crNumber: '1010999999' }).where(eq(organizations.id, SEED.otherOrgId)),
    )
    // And the platform plane may change status.
    await withAuthPlane(handle.db, (tx) =>
      tx.update(organizations).set({ status: 'suspended' }).where(eq(organizations.id, SEED.otherOrgId)),
    )
    expect((await orgState(SEED.otherOrgId)).status).toBe('suspended')
    await reactivate(SEED.otherOrgId)
  })

  it('refuses a status outside the closed set at the database', async () => {
    expect(
      await sqlstateOf(
      withAuthPlane(handle.db, (tx) =>
        tx.update(organizations).set({ status: 'closed' }).where(eq(organizations.id, SEED.otherOrgId)),
      ),
      ),
    ).toBe('23514')
  })
})

describe('platform audit rows', () => {
  it('records every platform read and write under the platform actor, with no organization', async () => {
    const bearer = await platformToken()
    await get('/platform/organizations', bearer)
    await get(`/platform/organizations/${SEED.otherOrgId}`, bearer)
    await post(`/platform/organizations/${SEED.otherOrgId}/suspend`, { reason: 'Audit trail check' }, bearer)
    await post(`/platform/organizations/${SEED.otherOrgId}/activate`, { reason: 'Resolved' }, bearer)

    const rows = await withAuthPlane(handle.db, (tx) =>
      tx.select().from(auditLog).where(and(isNull(auditLog.orgId), eq(auditLog.actorId, superadminId))),
    )
    for (const row of rows) {
      expect(row.actorRole).toBe('superadmin')
      expect(row.branchId).toBeNull()
      expect(row.source).toBe('api')
    }

    const list = rows.filter((r) => r.entity === 'organizations' && r.action === 'read')
    expect(list.length).toBeGreaterThan(0)
    expect((list.at(-1)!.after as { orgIds: string[] }).orgIds).toEqual(
      expect.arrayContaining([SEED.orgId, SEED.otherOrgId]),
    )

    const detail = rows.filter((r) => r.entity === 'organization' && r.action === 'read' && r.entityId === SEED.otherOrgId)
    expect(detail.length).toBeGreaterThan(0)

    const suspend = rows.find(
      (r) => r.action === 'transition' && r.reason === 'Audit trail check' && r.entityId === SEED.otherOrgId,
    )
    expect(suspend).toBeDefined()
    expect(suspend!.before).toMatchObject({ status: 'active' })
    expect(suspend!.after).toMatchObject({ status: 'suspended' })
    expect(typeof (suspend!.after as { revokedSessions: number }).revokedSessions).toBe('number')

    const activate = rows.find((r) => r.action === 'transition' && r.reason === 'Resolved')
    expect(activate!.after).toMatchObject({ status: 'active' })
  })

  it('serves them in the platform feed, newest first, with the actor and org named', async () => {
    const response = await get(`/platform/audit?orgId=${SEED.otherOrgId}&limit=5`, await platformToken())
    expect(response.statusCode, response.body).toBe(200)
    const rows = response.json().rows as { actorName: string; orgName: string; entityId: string; at: string }[]
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.length).toBeLessThanOrEqual(5)
    for (const row of rows) {
      expect(row.entityId).toBe(SEED.otherOrgId)
      expect(row.actorName).toBe('Platform Admin')
      expect(row.orgName).toBeTruthy()
    }
    const times = rows.map((r) => Date.parse(r.at))
    expect([...times].sort((a, b) => b - a)).toEqual(times)
  })

  it('carries the event detail: IP, request id, impersonator and the before/after state', async () => {
    const bearer = await platformToken()
    await post(`/platform/organizations/${SEED.otherOrgId}/suspend`, { reason: 'Feed detail check' }, bearer)
    await post(`/platform/organizations/${SEED.otherOrgId}/activate`, { reason: 'Feed detail restored' }, bearer)

    const response = await get(`/platform/audit?orgId=${SEED.otherOrgId}&limit=50`, bearer)
    expect(response.statusCode, response.body).toBe(200)
    const rows = response.json().rows as Record<string, unknown>[]
    for (const row of rows) {
      for (const key of ['ip', 'requestId', 'impersonatorId', 'before', 'after']) expect(row).toHaveProperty(key)
    }
    const suspend = rows.find((r) => r.action === 'transition' && r.reason === 'Feed detail check')
    expect(suspend).toBeDefined()
    expect(suspend!.before).toMatchObject({ status: 'active' })
    expect(suspend!.after).toMatchObject({ status: 'suspended' })
    expect(typeof suspend!.ip).toBe('string')
    expect(typeof suspend!.requestId).toBe('string')
    expect(suspend!.impersonatorId).toBeNull()
  })

  it('shows the status history on the detail', async () => {
    const body = (await get(`/platform/organizations/${SEED.otherOrgId}`, await platformToken())).json()
    expect(body.platformActivity.length).toBeGreaterThanOrEqual(2)
    expect(body.platformActivity[0]).toMatchObject({ action: 'transition', actorName: 'Platform Admin' })
  })
})

describe('no platform data leaks into tenant endpoints', () => {
  it("keeps platform rows out of every tenant's /audit-log", async () => {
    for (const [role, orgId, branchId] of [
      ['owner', SEED.orgId, SEED.mainBranchId],
      ['accountant', SEED.orgId, SEED.mainBranchId],
      ['owner', SEED.otherOrgId, SEED.otherBranchId],
      ['test', SEED.orgId, SEED.mainBranchId],
    ] as const) {
      const response = await get('/audit-log?limit=200', await token(role, { orgId, branchId }))
      expect(response.statusCode, `${role}@${orgId}: ${response.body}`).toBe(200)
      const entries = response.json().entries as {
        entity: string
        entityId: string | null
        action: string
        actorRole: string | null
      }[]
      /* The seed writes one `organization`/`seed` row into each tenant's own
       * log about itself; that is the tenant's data and predates this. What
       * must never appear is a platform read or transition, a row by the
       * platform actor, or another tenant's id. */
      const foreign = orgId === SEED.orgId ? SEED.otherOrgId : SEED.orgId
      expect(
        entries.filter(
          (e) =>
            (e.entity === 'organization' || e.entity === 'organizations') &&
            (e.action === 'read' || e.action === 'transition'),
        ),
      ).toEqual([])
      expect(entries.filter((e) => e.actorRole === 'superadmin')).toEqual([])
      expect(entries.filter((e) => e.entityId === foreign)).toEqual([])
    }
  })

  it('shows a tenant principal zero NULL-org audit rows, and refuses it writing one', async () => {
    const owner: Principal = { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: null, role: 'owner', scope: 'all' }
    const visible = await withTenant(handle.db, owner, (tx) =>
      tx.select({ id: auditLog.id }).from(auditLog).where(isNull(auditLog.orgId)),
    )
    expect(visible).toEqual([])

    expect(
      await sqlstateOf(
      withTenant(handle.db, owner, (tx) =>
        tx.insert(auditLog).values({
          id: ulid(),
          orgId: null,
          actorId: SEED.systemUserId,
          actorRole: 'superadmin',
          action: 'transition',
          entity: 'organization',
          entityId: SEED.otherOrgId,
        }),
      ),
      ),
    ).toBe('42501')
  })
})

describe('suspension cuts the tenant off', () => {
  it('revokes sessions and refuses login and refresh until re-activated', async () => {
    const first = await post('/auth/login', { email: OTHER_OWNER, password: PASSWORD })
    expect(first.statusCode, first.body).toBe(200)
    const kept = first.json().refreshToken as string
    const second = await post('/auth/login', { email: OTHER_OWNER, password: PASSWORD })
    expect(second.statusCode).toBe(200)

    const suspended = await post(
      `/platform/organizations/${SEED.otherOrgId}/suspend`,
      { reason: 'Terms of service breach' },
      await platformToken(),
    )
    expect(suspended.statusCode, suspended.body).toBe(200)

    const sessions = await withAuthPlane(handle.db, (tx) =>
      tx.select({ revokedAt: userSessions.revokedAt }).from(userSessions).where(eq(userSessions.orgId, SEED.otherOrgId)),
    )
    expect(sessions.length).toBeGreaterThanOrEqual(2)
    for (const s of sessions) expect(s.revokedAt).not.toBeNull()

    const [audit] = await withAuthPlane(handle.db, (tx) =>
      tx
        .select({ after: auditLog.after })
        .from(auditLog)
        .where(and(isNull(auditLog.orgId), eq(auditLog.reason, 'Terms of service breach'))),
    )
    expect((audit!.after as { revokedSessions: number }).revokedSessions).toBeGreaterThanOrEqual(2)

    const login = await post('/auth/login', { email: OTHER_OWNER, password: PASSWORD })
    expect(login.statusCode).toBe(401)
    expect(login.json().error.message).toBe(SUSPENDED_MESSAGE)

    const refresh = await post('/auth/refresh', { refreshToken: kept })
    expect(refresh.statusCode).toBe(401)
    expect(refresh.json().error.message).toBe(SUSPENDED_MESSAGE)

    // A wrong password still answers as a wrong password: the tenant's state
    // is disclosed only to someone who proved the credential.
    const wrong = await post('/auth/login', { email: OTHER_OWNER, password: 'not-the-password-at-all' })
    expect(wrong.statusCode).toBe(401)
    expect(wrong.json().error.message).not.toBe(SUSPENDED_MESSAGE)

    // The platform operator's own tenant is unaffected.
    const platform = await post('/auth/login', { email: PLATFORM_ACCOUNT, password: PASSWORD })
    expect(platform.statusCode, platform.body).toBe(200)

    const activated = await post(
      `/platform/organizations/${SEED.otherOrgId}/activate`,
      {},
      platform.json().accessToken as string,
    )
    expect(activated.statusCode, activated.body).toBe(200)

    const back = await post('/auth/login', { email: OTHER_OWNER, password: PASSWORD })
    expect(back.statusCode, back.body).toBe(200)
  })
})
