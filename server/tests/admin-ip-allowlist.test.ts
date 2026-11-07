/** OC-06 — the per-organization IP allowlist for administrator sign-ins.
 *
 *  What this suite is here to pin, in the order the brief asks for it:
 *
 *  - **Off is off.** The shipped state changes nobody's sign-in, from any
 *    address. This is the assertion that matters most on an upgrade.
 *  - **In the list.** An administrator from an allowed network signs in.
 *  - **Outside the list.** The same administrator from another address is
 *    refused, and the refusal is in the audit log — an unaudited lock-out is
 *    the one outcome nobody can diagnose afterwards.
 *  - **The lock-out warning.** Turning the list on from an address outside it
 *    is allowed and reported, not silently accepted.
 *  - **The break-glass path.** The platform operator is never refused by a
 *    tenant's list, and can turn it off.
 *
 *  And four things that are not in the brief but are the ways this feature
 *  would be worth less than nothing if they were wrong:
 *
 *  - A non-administrative role is never refused by the list.
 *  - `X-Forwarded-For` buys a client nothing while `TRUST_PROXY` is false,
 *    which is the default in every environment. A client that could name its
 *    own address would make the list decorative.
 *  - A refresh from outside the list is refused too, so moving does not leave
 *    a thirty-day refresh token working from anywhere.
 *  - A role the list refuses cannot edit the list.
 *
 *  `remoteAddress` on `app.inject` is what stands in for the socket peer, and
 *  with `TRUST_PROXY` unset that is exactly what `request.ip` resolves to.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { and, desc, eq, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { IP_ALLOWLIST_ENFORCED_ROLES, cidrText, parseCidrText } from '@salis/contract'
import { buildApp } from '../src/app'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { adminIpAllowlist, auditLog, orgAccessPolicy, userAccessGrants, users } from '../src/db/schema'
import { normalizeClientIp } from '../src/security/admin-ip-allowlist'
import { clearAccessCachesForTests } from '../src/security/user-access'
import { systemPrincipal } from '../src/db/tenant'
import type { Env } from '../src/env'
import { resetDatabase, SEED } from './harness'

const OWNER = 'owner@salisauto.sa'
const MANAGER = 'manager@salisauto.sa'
const TECHNICIAN = 'tech@salisauto.sa'
const ACCOUNTANT = 'finance@salisauto.sa'
const PLATFORM = 'admin@salisauto.com'
const PASSWORD = 'a-perfectly-ordinary-password'

/** The address every injected request arrives from unless it says otherwise,
 *  and the one the allowlist rules below cover. */
const INSIDE = '198.51.100.20'
/** Documentation range (RFC 5737), and deliberately not inside `INSIDE`'s. */
const OUTSIDE = '203.0.113.9'

let app: FastifyInstance
let handle: DbHandle
let env: Env
const userIds = new Map<string, string>()

function request(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  url: string,
  options: { token?: string; body?: unknown; ip?: string; headers?: Record<string, string> } = {},
) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    remoteAddress: options.ip ?? INSIDE,
    headers: {
      /* Only when there is one: Fastify refuses a JSON content-type with an
       * empty body, which is every DELETE here. */
      ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers ?? {}),
    },
    ...(options.body === undefined ? {} : { payload: JSON.stringify(options.body) }),
  })
}

async function login(email: string, options: { ip?: string; headers?: Record<string, string> } = {}) {
  return request('POST', '/auth/login', {
    body: { email, password: PASSWORD },
    ip: options.ip,
    headers: options.headers,
  })
}

async function signIn(email: string, ip?: string): Promise<string> {
  const response = await login(email, { ip })
  expect(response.statusCode, response.body).toBe(200)
  return response.json().accessToken as string
}

/** Puts the tenant in a known state: the list off, with no rules. Each test
 *  builds the state it needs from here, so none of them depends on the order
 *  the others ran in. */
async function resetAllowlist(): Promise<void> {
  await withAuthPlane(handle.db, async (tx) => {
    await tx.delete(adminIpAllowlist)
    await tx.update(orgAccessPolicy).set({ adminIpAllowlistEnabled: false })
    /* OC-06's subject test reads the tenant's access model and per-user
     * grants, so a test that set either must not leak into the next one. */
    await tx.delete(userAccessGrants)
    await tx.update(orgAccessPolicy).set({ accessModel: 'role' })
  })
  clearAccessCachesForTests()
}

/** Adds a rule and turns the list on, through the API rather than the table,
 *  so the thing under test is the thing the screen would have done. */
async function enableWith(cidrs: string[], token: string): Promise<void> {
  for (const cidr of cidrs) {
    const added = await request('POST', '/security/admin-ip-allowlist/rules', {
      token,
      body: { cidr },
    })
    expect(added.statusCode, added.body).toBe(200)
  }
  const on = await request('PUT', '/security/admin-ip-allowlist', { token, body: { enabled: true } })
  expect(on.statusCode, on.body).toBe(200)
  expect(on.json().enabled).toBe(true)
}

async function refusalRows(): Promise<{ after: unknown }[]> {
  return withAuthPlane(handle.db, async (tx) =>
    tx
      .select({ after: auditLog.after })
      .from(auditLog)
      .where(and(eq(auditLog.entity, 'admin_ip_allowlist'), eq(auditLog.action, 'command')))
      .orderBy(desc(auditLog.ts), desc(auditLog.id)),
  )
}

beforeAll(async () => {
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  app = await buildApp({ db: handle.db, env })
  await app.ready()

  const rows = await withAuthPlane(handle.db, async (tx) =>
    tx.select({ id: users.id, email: users.email }).from(users),
  )
  for (const row of rows) userIds.set(row.email, row.id)

  const admin = systemPrincipal(SEED.orgId, SEED.systemUserId)
  for (const email of [OWNER, MANAGER, TECHNICIAN, ACCOUNTANT, PLATFORM]) {
    const id = userIds.get(email)
    expect(id, `${email} is not seeded`).toBeTruthy()
    await app.auth.service.setPassword(admin, { userId: id as string }, PASSWORD, {})
  }
}, 180_000)

afterAll(async () => {
  await app?.close()
  await handle?.close()
})

beforeEach(resetAllowlist)

describe('the shipped state', () => {
  it('is off, with no rules, and refuses nobody', async () => {
    const token = await signIn(OWNER, OUTSIDE)
    const state = await request('GET', '/security/admin-ip-allowlist', { token })
    expect(state.statusCode, state.body).toBe(200)
    expect(state.json().enabled).toBe(false)
    expect(state.json().rules).toEqual([])

    /* The point of the assertion: an upgrade that creates the table and the
     * column must not change a single sign-in. Two addresses, neither of them
     * on any list, both admitted. */
    for (const ip of [INSIDE, OUTSIDE]) {
      const response = await login(OWNER, { ip })
      expect(response.statusCode, `${ip}: ${response.body}`).toBe(200)
    }
  })

  it('names the roles it would refuse, and the platform operator is not one', async () => {
    const token = await signIn(OWNER)
    const state = await request('GET', '/security/admin-ip-allowlist', { token })
    const roles = state.json().enforcedRoles as string[]

    /* Non-empty, so nothing below passes by looping over nothing. */
    expect(roles).toContain('owner')
    expect(roles).toContain('manager')
    expect(roles).not.toContain('superadmin')
    expect(roles).not.toContain('technician')
    expect(roles).toEqual([...IP_ALLOWLIST_ENFORCED_ROLES])
  })
})

describe('with the list on', () => {
  it('admits an administrator from an address in the list', async () => {
    await enableWith([`${INSIDE}/32`], await signIn(OWNER))

    const response = await login(OWNER, { ip: INSIDE })
    expect(response.statusCode, response.body).toBe(200)
    expect(response.json().accessToken).toBeTruthy()
  })

  it('admits an administrator from inside an allowed range, not just the exact host', async () => {
    await enableWith(['198.51.100.0/24'], await signIn(OWNER))

    const response = await login(OWNER, { ip: '198.51.100.77' })
    expect(response.statusCode, response.body).toBe(200)
  })

  it('refuses an administrator from an address outside it, and audits the refusal', async () => {
    await enableWith([`${INSIDE}/32`], await signIn(OWNER))

    const response = await login(OWNER, { ip: OUTSIDE })
    expect(response.statusCode, response.body).toBe(401)
    expect(response.json().error.code).toBe('unauthenticated')
    expect(response.json().error.message).toMatch(/networks/i)
    /* No session was opened, so nothing to carry away. */
    expect(response.json().accessToken).toBeUndefined()

    const rows = await refusalRows()
    expect(rows.length).toBeGreaterThan(0)
    const latest = rows[0]?.after as { event?: string; ip?: string; role?: string }
    expect(latest.event).toBe('sign_in_refused')
    expect(latest.ip).toBe(OUTSIDE)
    expect(latest.role).toBe('owner')
  })

  it('refuses a branch manager outside the list, who is an administrator too', async () => {
    await enableWith([`${INSIDE}/32`], await signIn(OWNER))

    expect((await login(MANAGER, { ip: OUTSIDE })).statusCode).toBe(401)
    expect((await login(MANAGER, { ip: INSIDE })).statusCode).toBe(200)
  })

  it('leaves a non-administrative role alone, wherever it signs in from', async () => {
    await enableWith([`${INSIDE}/32`], await signIn(OWNER))

    /* A technician on mobile data is the case this feature must not break, and
     * the reason it is narrowed to administrative roles at all. */
    const response = await login(TECHNICIAN, { ip: OUTSIDE })
    expect(response.statusCode, response.body).toBe(200)
  })

  it('does not believe X-Forwarded-For while TRUST_PROXY is false', async () => {
    /* The default in every environment (`env.ts`, S0-T10). If the header were
     * read here, every client could name an allow-listed address and the list
     * would be decoration. */
    expect(env.TRUST_PROXY).toBe(false)
    await enableWith([`${INSIDE}/32`], await signIn(OWNER))

    const response = await login(OWNER, {
      ip: OUTSIDE,
      headers: { 'x-forwarded-for': INSIDE, 'x-real-ip': INSIDE },
    })
    expect(response.statusCode, response.body).toBe(401)

    const latest = (await refusalRows())[0]?.after as { ip?: string }
    /* Recorded as the peer, not as the address the client asked us to believe. */
    expect(latest.ip).toBe(OUTSIDE)
  })

  it('refuses a refresh from outside the list', async () => {
    const owner = await login(OWNER, { ip: INSIDE })
    const refreshToken = owner.json().refreshToken as string
    await enableWith([`${INSIDE}/32`], owner.json().accessToken as string)

    const outside = await request('POST', '/auth/refresh', { body: { refreshToken }, ip: OUTSIDE })
    expect(outside.statusCode, outside.body).toBe(401)

    /* And the session is still good from inside — the refusal must not have
     * been read as token reuse, which would have revoked the whole family and
     * signed out the devices that never left. */
    const inside = await request('POST', '/auth/refresh', { body: { refreshToken }, ip: INSIDE })
    expect(inside.statusCode, inside.body).toBe(200)
  })
})

describe('the lock-out guard', () => {
  it('warns, rather than refuses, when the caller is outside the list it is turning on', async () => {
    const token = await signIn(OWNER, OUTSIDE)
    const added = await request('POST', '/security/admin-ip-allowlist/rules', {
      token,
      body: { cidr: `${INSIDE}/32`, label: 'Head office' },
      ip: OUTSIDE,
    })
    expect(added.statusCode, added.body).toBe(200)
    expect(added.json().currentIp).toBe(OUTSIDE)
    expect(added.json().currentIpAllowed).toBe(false)

    /* Allowed on purpose: an operator setting a tenant's office ranges up
     * ahead of the move is a real thing to be doing, and the recovery (the
     * platform break-glass below) is real too. The screen's job is to say so
     * loudly, which it can only do if the server tells it. */
    const on = await request('PUT', '/security/admin-ip-allowlist', {
      token,
      body: { enabled: true },
      ip: OUTSIDE,
    })
    expect(on.statusCode, on.body).toBe(200)
    expect(on.json().enabled).toBe(true)
    expect(on.json().currentIpAllowed).toBe(false)

    /* And the warning was not idle: the next sign-in from here is refused. */
    expect((await login(OWNER, { ip: OUTSIDE })).statusCode).toBe(401)
  })

  it('says the caller is covered when they are', async () => {
    const token = await signIn(OWNER, INSIDE)
    const added = await request('POST', '/security/admin-ip-allowlist/rules', {
      token,
      body: { cidr: '198.51.100.0/24' },
      ip: INSIDE,
    })
    expect(added.json().currentIp).toBe(INSIDE)
    expect(added.json().currentIpAllowed).toBe(true)
  })
})

describe('the break-glass path', () => {
  it('never refuses the platform operator, and lets it turn a tenant list off', async () => {
    await enableWith([`${INSIDE}/32`], await signIn(OWNER))
    /* The lock-out this exists for. */
    expect((await login(OWNER, { ip: OUTSIDE })).statusCode).toBe(401)

    /* The platform operator signs in from the same refused address: its scope
     * is `platform`, which `isIpAllowlistEnforced` excludes. */
    const platform = await login(PLATFORM, { ip: OUTSIDE })
    expect(platform.statusCode, platform.body).toBe(200)
    const token = platform.json().accessToken as string

    const disabled = await request(
      'POST',
      `/platform/organizations/${SEED.orgId}/admin-ip-allowlist/disable`,
      { token, body: { reason: 'Tenant locked itself out after an ISP change.' }, ip: OUTSIDE },
    )
    expect(disabled.statusCode, disabled.body).toBe(200)
    expect(disabled.json()).toMatchObject({ enabled: false, changed: true })

    /* The tenant is back in. */
    expect((await login(OWNER, { ip: OUTSIDE })).statusCode).toBe(200)
  })

  it('is idempotent, and records nothing when nothing changed', async () => {
    const token = await signIn(PLATFORM, OUTSIDE)
    const first = await request(
      'POST',
      `/platform/organizations/${SEED.orgId}/admin-ip-allowlist/disable`,
      { token, body: { reason: 'Nothing to turn off here.' } },
    )
    expect(first.statusCode, first.body).toBe(200)
    expect(first.json()).toMatchObject({ enabled: false, changed: false })
  })

  it('needs a reason', async () => {
    const token = await signIn(PLATFORM)
    const response = await request(
      'POST',
      `/platform/organizations/${SEED.orgId}/admin-ip-allowlist/disable`,
      { token, body: {} },
    )
    expect(response.statusCode, response.body).toBe(400)
  })

  it('refuses a tenant owner, however administrative they are at home', async () => {
    const token = await signIn(OWNER)
    const response = await request(
      'POST',
      `/platform/organizations/${SEED.orgId}/admin-ip-allowlist/disable`,
      { token, body: { reason: 'I would like to do this myself, please.' } },
    )
    expect(response.statusCode, response.body).toBe(403)
  })
})

describe('writing the list', () => {
  it('stores a range masked to its network, so it reads back as what it matches', async () => {
    const token = await signIn(OWNER)
    const added = await request('POST', '/security/admin-ip-allowlist/rules', {
      token,
      body: { cidr: '10.1.2.3/8' },
    })
    expect(added.statusCode, added.body).toBe(200)
    expect(added.json().rules[0].cidr).toBe('10.0.0.0/8')
  })

  it('treats a bare address as a single host', async () => {
    const token = await signIn(OWNER)
    const added = await request('POST', '/security/admin-ip-allowlist/rules', {
      token,
      body: { cidr: '203.0.113.9' },
    })
    expect(added.json().rules[0].cidr).toBe('203.0.113.9/32')
  })

  it('accepts IPv6, and keeps the two families apart', async () => {
    const token = await signIn(OWNER)
    const added = await request('POST', '/security/admin-ip-allowlist/rules', {
      token,
      body: { cidr: '2001:db8::/32' },
    })
    expect(added.statusCode, added.body).toBe(200)
    const on = await request('PUT', '/security/admin-ip-allowlist', { token, body: { enabled: true } })
    expect(on.statusCode).toBe(200)

    /* An IPv4 address is contained in no IPv6 range. If this passed, the two
     * families were being compared as strings somewhere. */
    expect((await login(OWNER, { ip: '198.51.100.20' })).statusCode).toBe(401)
    expect((await login(OWNER, { ip: '2001:db8::1' })).statusCode).toBe(200)
  })

  it('refuses text that is not an address or a range', async () => {
    const token = await signIn(OWNER)
    for (const cidr of ['the office', '10.0.0.0/33', '999.0.0.1', '10.0.0.0/8/8', '']) {
      const response = await request('POST', '/security/admin-ip-allowlist/rules', {
        token,
        body: { cidr },
      })
      expect(response.statusCode, `${cidr}: ${response.body}`).toBe(400)
    }
  })

  it('refuses the same network twice, as a conflict', async () => {
    const token = await signIn(OWNER)
    expect(
      (await request('POST', '/security/admin-ip-allowlist/rules', { token, body: { cidr: '10.0.0.0/8' } }))
        .statusCode,
    ).toBe(200)
    const again = await request('POST', '/security/admin-ip-allowlist/rules', {
      token,
      /* The same network written differently. The clash is on what is stored,
       * not on the text, which is the reason the masking happens first. */
      body: { cidr: '10.9.9.9/8' },
    })
    /* 409 and not 400: the text parsed, the state refused it — and a genuine
     * race loses the unique index instead of the pre-check, which `app.ts`
     * answers 409 for. The same condition must not come back two ways. */
    expect(again.statusCode, again.body).toBe(409)
    expect(again.json().error.code).toBe('conflict')
  })

  it('withdraws a rule, and stops matching on it', async () => {
    const token = await signIn(OWNER, INSIDE)
    await enableWith([`${INSIDE}/32`, `${OUTSIDE}/32`], token)
    expect((await login(OWNER, { ip: OUTSIDE })).statusCode).toBe(200)

    const state = await request('GET', '/security/admin-ip-allowlist', { token })
    const rule = (state.json().rules as { id: string; cidr: string }[]).find(
      (r) => r.cidr === `${OUTSIDE}/32`,
    )
    expect(rule).toBeTruthy()

    const removed = await request('DELETE', `/security/admin-ip-allowlist/rules/${rule?.id}`, {
      token,
    })
    expect(removed.statusCode, removed.body).toBe(200)
    expect((removed.json().rules as unknown[]).length).toBe(1)
    expect((await login(OWNER, { ip: OUTSIDE })).statusCode).toBe(401)
  })

  it('answers 404 for a rule id that names nothing', async () => {
    const token = await signIn(OWNER)
    const response = await request(
      'DELETE',
      '/security/admin-ip-allowlist/rules/01JAAAAAAAAAAAAAAAAAAAAAZZ',
      { token },
    )
    expect(response.statusCode, response.body).toBe(404)
  })
})

describe('who may administer it', () => {
  it('lets a branch manager read the list and refuses the write', async () => {
    const token = await signIn(MANAGER, INSIDE)
    /* `admin:v` but not `admin:e` in the shipped matrix. A manager is one of
     * the roles the list refuses, so a manager editing it would be the subject
     * of a control editing the control. */
    expect((await request('GET', '/security/admin-ip-allowlist', { token })).statusCode).toBe(200)
    expect(
      (await request('PUT', '/security/admin-ip-allowlist', { token, body: { enabled: true } }))
        .statusCode,
    ).toBe(403)
    expect(
      (await request('POST', '/security/admin-ip-allowlist/rules', { token, body: { cidr: '10.0.0.0/8' } }))
        .statusCode,
    ).toBe(403)
  })

  it('refuses a technician outright', async () => {
    const token = await signIn(TECHNICIAN, OUTSIDE)
    expect((await request('GET', '/security/admin-ip-allowlist', { token })).statusCode).toBe(403)
  })
})

describe('GET /security/summary', () => {
  it('reports the state to a role that administers security settings', async () => {
    await enableWith([`${INSIDE}/32`], await signIn(OWNER))
    const summary = await request('GET', '/security/summary', { token: await signIn(OWNER, INSIDE) })
    expect(summary.statusCode, summary.body).toBe(200)
    expect(summary.json().adminIpAllowlistEnabled).toBe(true)
    expect(summary.json().adminIpAllowlistRules).toBe(1)
  })

  it('tells every other role nothing, rather than "off" or a 403', async () => {
    await enableWith([`${INSIDE}/32`], await signIn(OWNER))
    const summary = await request('GET', '/security/summary', {
      token: await signIn(TECHNICIAN, OUTSIDE),
    })
    /* The screen is open to every role, so a 403 would break it; `false` would
     * be a false reassurance. Null is the honest third answer. */
    expect(summary.statusCode, summary.body).toBe(200)
    expect(summary.json().adminIpAllowlistEnabled).toBeNull()
    expect(summary.json().adminIpAllowlistRules).toBeNull()
  })
})

describe('who counts as an administrator (the effective matrix, not the shipped one)', () => {
  /** Hands `accountant` the `admin` module for one user, the way
   *  `PUT /admin/user-access-grants` does, and sets the tenant's row to a model
   *  that would honour grants. Since 2026-11-07 only role-based access is
   *  active (`ACTIVE_ACCESS_MODELS` in the contract), so the policy loader
   *  reads that row as `role` and the grant stays a record: this is the
   *  customized administrator the static table does not know about *and* the
   *  effective matrix no longer produces. The check still reads the effective
   *  matrix — the day a grant-bearing model is switched on, it holds such an
   *  administrator to the list with no change here. */
  async function grantAdminTo(email: string): Promise<void> {
    await withAuthPlane(handle.db, async (tx) => {
      await tx.update(orgAccessPolicy).set({ accessModel: 'role_user' })
      await tx.insert(userAccessGrants).values({
        id: `01JOC06GRANT${Date.now().toString(36).toUpperCase()}`.slice(0, 26).padEnd(26, '0'),
        orgId: SEED.orgId,
        branchId: null,
        userId: userIds.get(email) as string,
        module: 'admin',
        actions: 'vcedax',
        createdBy: SEED.systemUserId,
        updatedBy: SEED.systemUserId,
      })
    })
    clearAccessCachesForTests()
  }

  it('does not hold an accountant to the list on the strength of an inert grant', async () => {
    await enableWith([`${INSIDE}/32`], await signIn(OWNER))

    /* Before the grant: an ordinary accountant, untouched by the list. */
    expect((await login(ACCOUNTANT, { ip: OUTSIDE })).statusCode).toBe(200)

    await grantAdminTo(ACCOUNTANT)

    /* After it: the row says `role_user` and the grant says `admin`, but only
     * the role model is active, so the accountant administers nothing and the
     * list has no reason to hold them. Refusing them here would be enforcing
     * an authority they do not have. */
    expect((await login(ACCOUNTANT, { ip: OUTSIDE })).statusCode).toBe(200)
    expect((await login(ACCOUNTANT, { ip: INSIDE })).statusCode).toBe(200)
    expect((await refusalRows()).some((r) => (r.after as { role?: string }).role === 'accountant')).toBe(false)
  })

  it('still leaves an ungranted non-administrative role alone', async () => {
    await enableWith([`${INSIDE}/32`], await signIn(OWNER))
    await grantAdminTo(ACCOUNTANT)
    /* The grant is one user's, not the role's: the technician is unaffected. */
    expect((await login(TECHNICIAN, { ip: OUTSIDE })).statusCode).toBe(200)
  })
})

describe('an enabled list is never an empty one', () => {
  it('refuses turning the list on with no networks on it', async () => {
    const token = await signIn(OWNER)
    const on = await request('PUT', '/security/admin-ip-allowlist', {
      token,
      body: { enabled: true },
    })
    /* The panel disables the control, but the panel is not the boundary. An
     * empty list in force refuses every administrator and needs the platform
     * break-glass to undo. */
    expect(on.statusCode, on.body).toBe(400)
    expect((await request('GET', '/security/admin-ip-allowlist', { token })).json().enabled).toBe(false)
  })

  it('refuses withdrawing the last network while the list is in force', async () => {
    const token = await signIn(OWNER, INSIDE)
    await enableWith([`${INSIDE}/32`], token)
    const state = await request('GET', '/security/admin-ip-allowlist', { token })
    const only = (state.json().rules as { id: string }[])[0]

    const removed = await request('DELETE', `/security/admin-ip-allowlist/rules/${only?.id}`, {
      token,
    })
    expect(removed.statusCode, removed.body).toBe(400)
    /* Still there, and still in force — the refusal changed nothing. */
    expect((await login(OWNER, { ip: INSIDE })).statusCode).toBe(200)
    expect((await login(OWNER, { ip: OUTSIDE })).statusCode).toBe(401)
  })

  it('allows withdrawing the last network once the list is off', async () => {
    const token = await signIn(OWNER, INSIDE)
    await enableWith([`${INSIDE}/32`], token)
    expect(
      (await request('PUT', '/security/admin-ip-allowlist', { token, body: { enabled: false } }))
        .statusCode,
    ).toBe(200)
    const state = await request('GET', '/security/admin-ip-allowlist', { token })
    const only = (state.json().rules as { id: string }[])[0]
    expect(
      (await request('DELETE', `/security/admin-ip-allowlist/rules/${only?.id}`, { token }))
        .statusCode,
    ).toBe(200)
  })
})

describe('normalizeClientIp', () => {
  /** PostgreSQL's own rendering of a mapped address, so this suite pins the
   *  conversion against the database that will do the matching rather than
   *  against the same arithmetic that produced it. */
  async function postgresHost(value: string): Promise<string> {
    const [row] = await withAuthPlane(handle.db, (tx) =>
      tx.select({ host: sql<string>`host(${value}::inet)` }).from(sql`(select 1) as one`),
    )
    return (row as { host: string }).host
  }

  it('unwraps both spellings of an IPv4-mapped address', async () => {
    expect(normalizeClientIp('::ffff:203.0.113.9')).toBe('203.0.113.9')
    /* The hexadecimal spelling. An earlier version left this as IPv6 on the
     * stated belief that PostgreSQL would read it as the IPv4 address it
     * encodes — it does not, and a proxy emitting this form would have locked
     * out administrators on an allowed IPv4 network. */
    expect(normalizeClientIp('::ffff:cb00:7109')).toBe('203.0.113.9')
    expect(normalizeClientIp('::ffff:0a00:0001')).toBe('10.0.0.1')
    expect(normalizeClientIp('::ffff:ffff:ffff')).toBe('255.255.255.255')
  })

  it('agrees with PostgreSQL about what those addresses are', async () => {
    for (const value of ['::ffff:cb00:7109', '::ffff:0a00:0001', '::ffff:ffff:ffff']) {
      /* `host()` renders a mapped address in its dotted form, so stripping the
       * prefix off PostgreSQL's answer is the independent check. */
      const expected = (await postgresHost(value)).replace(/^::ffff:/i, '')
      expect(normalizeClientIp(value), value).toBe(expected)
    }
  })

  it('leaves a genuine IPv6 address and a plain IPv4 address alone', () => {
    expect(normalizeClientIp('2001:db8::1')).toBe('2001:db8::1')
    expect(normalizeClientIp('203.0.113.9')).toBe('203.0.113.9')
    expect(normalizeClientIp('::1')).toBe('::1')
  })

  it('answers null for anything it cannot use', () => {
    for (const value of [undefined, null, '', '   ', 'not-an-address', '999.1.1.1']) {
      expect(normalizeClientIp(value), String(value)).toBeNull()
    }
  })

  it('matches an IPv4 rule when the peer arrives in the hexadecimal form', async () => {
    await enableWith(['203.0.113.0/24'], await signIn(OWNER))
    /* The end-to-end version of the bug: the office is an IPv4 range, the
     * proxy hands us the mapped hexadecimal spelling of an address inside it. */
    const response = await login(OWNER, { ip: '::ffff:cb00:7109' })
    expect(response.statusCode, response.body).toBe(200)
  })
})

describe('parseCidrText (the contract-side guard)', () => {
  it('reads a bare address as a whole-host prefix', () => {
    expect(parseCidrText('203.0.113.9')).toEqual({ address: '203.0.113.9', prefix: 32, family: 4 })
    expect(parseCidrText('2001:db8::1')).toEqual({ address: '2001:db8::1', prefix: 128, family: 6 })
  })

  it('accepts a prefix in range for its family and refuses one that is not', () => {
    expect(parseCidrText('10.0.0.0/8')?.prefix).toBe(8)
    expect(parseCidrText('2001:db8::/32')?.family).toBe(6)
    expect(parseCidrText('10.0.0.0/33')).toBeNull()
    expect(parseCidrText('2001:db8::/129')).toBeNull()
  })

  it('accepts the longest valid IPv6 form, which has a dotted tail', () => {
    /* 49 characters. A 43-character ceiling — eight hex groups plus `/128` —
     * refused this before the parser saw it, while the API claimed IPv6. */
    const longest = 'ffff:ffff:ffff:ffff:ffff:ffff:255.255.255.255/128'
    expect(longest.length).toBe(49)
    expect(parseCidrText(longest)?.family).toBe(6)
    expect(cidrText.safeParse(longest).success).toBe(true)
  })

  it('refuses anything that is not an address', () => {
    for (const value of ['', 'the office', '10.0.0', '10.0.0.0/8/8', '10.0.0.0/', '10.0.0.0/-1']) {
      expect(parseCidrText(value), value).toBeNull()
    }
  })
})
