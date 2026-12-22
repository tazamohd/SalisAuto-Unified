/** Server security hardening (S0-T4, S0-T5, S0-T6, S0-T12, S0-T13).
 *
 *  - **Role switching cannot leave the tenant.** The `test` account used to be
 *    able to act as `superadmin`, whose `platform` scope is the branch every
 *    row-level policy bypasses on: a cross-tenant reader behind a demo login.
 *    Pinned from both ends, the endpoint *and* a stale `acting_role` already on
 *    the row, because login and refresh re-read that column.
 *  - **Role switching is off in production**, whoever asks.
 *  - **The seed refuses production.**
 *  - **The login `orgSlug` hint is a slug.** It used to be compared against the
 *    org id, so it could never match.
 *  - **`GET /organization` and `GET /security/summary` are ungated on purpose**,
 *    and `activeSessions` is org-wide only for the roles holding `settings:v`.
 */
import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { decodeJwt, SignJWT } from 'jose'
import { eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { ROLE_IDS, ROLE_META, type RoleId } from '@salis/contract'
import { buildApp } from '../src/app'
import { hashPassword } from '../src/auth'
import { withAuthPlane } from '../src/auth/context'
import { SWITCHABLE_TARGET_ROLES } from '../src/auth/service'
import { createDb, type DbHandle } from '../src/db/client'
import { userLoginDevices, users, userSessions } from '../src/db/schema'
import { systemPrincipal } from '../src/db/tenant'
import type { Env } from '../src/env'
import { assertSeedAllowed } from '../scripts/seed'
import { resetDatabase, SEED } from './harness'

const TEST_ACCOUNT = 'test@salisauto.sa'
/** The seeded organization's slug, as `organizations.slug` carries it. */
const SEED_ORG_SLUG = 'salis-riyadh'
const OWNER_ACCOUNT = 'owner@salisauto.sa'
const PASSWORD = 'a-perfectly-ordinary-password'

let app: FastifyInstance
let prodApp: FastifyInstance | undefined
let handle: DbHandle
let env: Env
const userIds = new Map<string, string>()

function post(url: string, body: unknown, token?: string, on: FastifyInstance = app) {
  return on.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    payload: JSON.stringify(body ?? {}),
  })
}

function get(url: string, token?: string) {
  return app.inject({
    method: 'GET',
    url: `/api/v1${url}`,
    headers: token ? { authorization: `Bearer ${token}` } : {},
  })
}

/** Signs in to the seeded organization by name.
 *
 *  The slug is not optional decoration. The seed gives `owner@salisauto.sa` an
 *  owner in both organizations — it is the one email in the seed that appears
 *  twice — and login refuses an email that names more than one organization
 *  without a slug, which is correct and is asserted further down this same
 *  file. Signing in without it got 401 "That email address exists in more
 *  than one organization." */
async function signIn(email: string, on: FastifyInstance = app): Promise<string> {
  const response = await post('/auth/login', { email, password: PASSWORD, orgSlug: SEED_ORG_SLUG }, undefined, on)
  expect(response.statusCode, response.body).toBe(200)
  return response.json().accessToken as string
}

/** A signed token for a role, the way the other route suites mint one. */
async function token(role: RoleId, sub: string, orgId: string = SEED.orgId): Promise<string> {
  const key = new TextEncoder().encode(env.JWT_SECRET as string)
  return new SignJWT({
    role,
    org_id: orgId,
    branch_id: orgId === SEED.orgId ? SEED.mainBranchId : SEED.otherBranchId,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(key)
}

async function actingRoleOfTestAccount(): Promise<string | null> {
  const [row] = await withAuthPlane(handle.db, async (tx) =>
    tx.select({ actingRole: users.actingRole }).from(users).where(eq(users.email, TEST_ACCOUNT)),
  )
  return row?.actingRole ?? null
}

async function setActingRoleOfTestAccount(value: string | null): Promise<void> {
  await withAuthPlane(handle.db, async (tx) =>
    tx.update(users).set({ actingRole: value }).where(eq(users.email, TEST_ACCOUNT)),
  )
}

beforeAll(async () => {
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  app = await buildApp({ db: handle.db, env })
  await app.ready()

  /* Only this organization's users. The map is keyed by email, and the seed's
   * duplicate owner would otherwise let the neighbour's row win and have the
   * suite set a password on, and mint tokens for, a principal in the wrong
   * tenant. */
  const rows = await withAuthPlane(handle.db, async (tx) =>
    tx.select({ id: users.id, email: users.email }).from(users).where(eq(users.orgId, SEED.orgId)),
  )
  for (const row of rows) userIds.set(row.email, row.id)

  const admin = systemPrincipal(SEED.orgId, SEED.systemUserId)
  for (const email of [TEST_ACCOUNT, OWNER_ACCOUNT]) {
    await app.auth.service.setPassword(admin, { userId: userIds.get(email) as string }, PASSWORD, {})
  }
}, 120_000)

afterAll(async () => {
  await prodApp?.close()
  await app?.close()
  await handle?.close()
})

describe('POST /auth/switch-role cannot leave the tenant (S0-T4)', () => {
  const platformRoles = ROLE_IDS.filter((role) => ROLE_META[role].scope === 'platform')

  it('refuses superadmin, and leaves the account exactly as it was', async () => {
    const original = await signIn(TEST_ACCOUNT)
    const response = await post('/auth/switch-role', { role: 'superadmin' }, original)
    expect(response.statusCode, response.body).toBe(403)
    expect(response.json().error.code).toBe('forbidden')

    const me = await get('/auth/me', original)
    expect(me.statusCode).toBe(200)
    expect(me.json().user.role).toBe('test')
    expect(await actingRoleOfTestAccount()).toBeNull()
  })

  it('refuses every platform-scoped role in the matrix', async () => {
    // Non-empty, so this cannot pass by looping over nothing.
    expect(platformRoles).toContain('superadmin')
    for (const role of platformRoles) {
      const response = await post('/auth/switch-role', { role }, await signIn(TEST_ACCOUNT))
      expect(response.statusCode, `${role}: ${response.body}`).toBe(403)
      expect(response.json().error.code).toBe('forbidden')
    }
    expect(await actingRoleOfTestAccount()).toBeNull()
  })

  it('derives the allow-list from the matrix: every non-platform role, and no other', () => {
    expect([...SWITCHABLE_TARGET_ROLES].sort()).toEqual(
      ROLE_IDS.filter((role) => ROLE_META[role].scope !== 'platform').sort(),
    )
    expect(SWITCHABLE_TARGET_ROLES).toContain('test')
  })

  it('still switches into every allowed role, never minting a platform-scope token', async () => {
    for (const role of SWITCHABLE_TARGET_ROLES) {
      const response = await post('/auth/switch-role', { role }, await signIn(TEST_ACCOUNT))
      expect(response.statusCode, `${role}: ${response.body}`).toBe(200)
      const claims = decodeJwt(response.json().accessToken) as Record<string, unknown>
      expect(claims.role).toBe(role)
      expect(claims.scope).not.toBe('platform')
    }
    const back = await post('/auth/switch-role', { role: 'test' }, await signIn(TEST_ACCOUNT))
    expect(back.json().user.role).toBe('test')
    expect(await actingRoleOfTestAccount()).toBeNull()
  })

  it('does not honour a stale acting_role of superadmin already on the row', async () => {
    // Written before the allow-list existed, or restored from another
    // database: login and refresh both re-read the column, so fixing the
    // endpoint alone would have left this row minting platform tokens.
    await setActingRoleOfTestAccount('superadmin')
    try {
      const login = await post('/auth/login', { email: TEST_ACCOUNT, password: PASSWORD })
      expect(login.statusCode, login.body).toBe(200)
      expect(login.json().user.role).toBe('test')
      const claims = decodeJwt(login.json().accessToken) as Record<string, unknown>
      expect(claims.role).toBe('test')
      expect(claims.scope).toBe('all')

      const refreshed = await post('/auth/refresh', { refreshToken: login.json().refreshToken })
      expect(refreshed.statusCode, refreshed.body).toBe(200)
      expect(refreshed.json().user.role).toBe('test')
      expect((decodeJwt(refreshed.json().accessToken) as Record<string, unknown>).scope).toBe('all')
    } finally {
      await setActingRoleOfTestAccount(null)
    }
  })

  it('still refuses an account that is not the test account', async () => {
    const response = await post('/auth/switch-role', { role: 'technician' }, await signIn(OWNER_ACCOUNT))
    expect(response.statusCode).toBe(403)
  })
})

describe('POST /auth/switch-role is off in production (S0-T4)', () => {
  it('refuses even a tenant-scoped target, while sign-in keeps working', async () => {
    prodApp = await buildApp({ db: handle.db, env: { ...env, NODE_ENV: 'production' } })
    await prodApp.ready()
    const accessToken = await signIn(TEST_ACCOUNT, prodApp)
    const response = await post('/auth/switch-role', { role: 'technician' }, accessToken, prodApp)
    expect(response.statusCode, response.body).toBe(403)
    expect(response.json().error.code).toBe('forbidden')
    expect(response.json().error.message).toMatch(/production/)
    expect(await actingRoleOfTestAccount()).toBeNull()
  })
})

describe('the seed refuses production (S0-T5)', () => {
  it('throws for NODE_ENV=production and nothing else', () => {
    expect(() => assertSeedAllowed('production')).toThrow(/NODE_ENV=production/)
    expect(() => assertSeedAllowed('development')).not.toThrow()
    expect(() => assertSeedAllowed('test')).not.toThrow()
    expect(() => assertSeedAllowed(undefined)).not.toThrow()
  })

  it('is wired into the script’s entry point, ahead of any database work', () => {
    // The database URL is unreachable on purpose: the refusal must come before
    // a connection is attempted, and before `loadEnv()`'s own production
    // checks (a short JWT_SECRET, no PUBLIC_LEAD_ORG_ID) could answer first.
    const serverRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
    const run = spawnSync(
      process.execPath,
      [resolve(serverRoot, 'node_modules/tsx/dist/cli.mjs'), 'scripts/seed.ts'],
      {
        cwd: serverRoot,
        env: {
          ...process.env,
          NODE_ENV: 'production',
          DATABASE_URL: 'postgresql://nobody@example.invalid/none',
          DATABASE_ADMIN_URL: 'postgresql://nobody@example.invalid/none',
          JWT_SECRET: 'short',
        },
        encoding: 'utf8',
        timeout: 30_000,
      },
    )
    expect(run.status).not.toBe(0)
    expect(run.stderr).toMatch(/seed refuses to run with NODE_ENV=production/)
  })
})

describe('login orgSlug is the organization slug (S0-T12)', () => {
  const login = (orgSlug?: string) =>
    post('/auth/login', { email: OWNER_ACCOUNT, password: PASSWORD, ...(orgSlug ? { orgSlug } : {}) })

  beforeAll(async () => {
    // The same address in the neighbouring tenant — legal, because the unique
    // index is (org_id, email) — so the hint becomes load-bearing.
    const passwordHash = await hashPassword(PASSWORD, app.auth.config)
    await withAuthPlane(handle.db, async (tx) =>
      tx.insert(users).values({
        id: ulid(),
        orgId: SEED.otherOrgId,
        branchId: SEED.otherBranchId,
        email: OWNER_ACCOUNT,
        name: 'Neighbour Owner',
        role: 'owner',
        passwordHash,
      }),
    )
  })

  afterAll(async () => {
    /* The sessions these logins opened point at the neighbour user, and 0138
     * refuses to delete a user one still references. They go first: the block
     * below signs in as this same address and must not meet the ambiguity
     * this one creates on purpose. */
    await withAuthPlane(handle.db, async (tx) => {
      await tx.delete(userSessions).where(eq(userSessions.orgId, SEED.otherOrgId))
      /* Likewise the devices they signed in from (0183: ON DELETE RESTRICT).
       * `r_user` (0111) shows a sign-in history only to its owner, platform
       * included, so each user's rows are deleted as that user. */
      const neighbours = (await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.orgId, SEED.otherOrgId))) as { id: string }[]
      for (const neighbour of neighbours) {
        await tx.execute(sql`select set_config('app.user_id', ${neighbour.id}, true)`)
        await tx.delete(userLoginDevices).where(eq(userLoginDevices.userId, neighbour.id))
      }
      await tx.delete(users).where(eq(users.orgId, SEED.otherOrgId))
    })
  })

  it('refuses to guess between two tenants without a hint', async () => {
    const response = await login()
    expect(response.statusCode, response.body).toBe(401)
    expect(response.json().error.message).toMatch(/more than one organization/)
  })

  it('signs in to the tenant the slug names', async () => {
    const home = await login('salis-riyadh')
    expect(home.statusCode, home.body).toBe(200)
    expect(home.json().user.orgId).toBe(SEED.orgId)

    const neighbour = await login('neighbour')
    expect(neighbour.statusCode, neighbour.body).toBe(200)
    expect(neighbour.json().user.orgId).toBe(SEED.otherOrgId)
  })

  it('matches the slug case-insensitively', async () => {
    const response = await login('SALIS-RIYADH')
    expect(response.statusCode, response.body).toBe(200)
    expect(response.json().user.orgId).toBe(SEED.orgId)
  })

  it('does not accept the organization id as the hint', async () => {
    expect((await login(SEED.orgId)).statusCode).toBe(401)
    expect((await login('salis-riyadh')).statusCode).toBe(200) // reset the throttle
  })

  it('refuses a slug that names no organization', async () => {
    expect((await login('no-such-org')).statusCode).toBe(401)
    expect((await login('neighbour')).statusCode).toBe(200) // reset the throttle
  })
})

describe('GET /organization is readable by every member (S0-T13)', () => {
  it('answers 200 with the caller’s own organization for every role in the matrix', async () => {
    for (const role of ROLE_IDS) {
      const response = await get('/organization', await token(role, `01JORGREAD${role.toUpperCase().padEnd(16, '0')}`.slice(0, 26)))
      expect(response.statusCode, `${role}: ${response.body}`).toBe(200)
      expect(response.json().name, role).toBe('SALIS AUTO Riyadh')
    }
  })

  it('stays inside the caller’s tenant', async () => {
    const response = await get('/organization', await token('owner', '01JORGREADNEIGHBOUR0000001', SEED.otherOrgId))
    expect(response.statusCode, response.body).toBe(200)
    expect(response.json().name).toBe('Neighbouring Garage')
  })
})

describe('GET /security/summary (S0-T13)', () => {
  const ownerId = () => userIds.get(OWNER_ACCOUNT) as string

  beforeAll(async () => {
    await signIn(OWNER_ACCOUNT)
    await signIn(OWNER_ACCOUNT)
  })

  it('answers every role with the same policy figures', async () => {
    let first: Record<string, unknown> | undefined
    for (const role of ROLE_IDS) {
      const response = await get('/security/summary', await token(role, ownerId()))
      expect(response.statusCode, `${role}: ${response.body}`).toBe(200)
      /* Three fields are excluded because three fields are *meant* to vary by
       * caller, and the rest is deployment configuration that cannot.
       * `activeSessions` is org-wide only for a role holding `settings:v`
       * (S0-T13); OC-06's two allowlist fields are narrowed by the same grant
       * for the same reason — which networks an organization trusts is not a
       * row for every role's settings page — and are null for everybody else.
       * Both audiences are pinned in `admin-ip-allowlist.test.ts`. */
      const {
        activeSessions: _count,
        adminIpAllowlistEnabled: _enabled,
        adminIpAllowlistRules: _rules,
        ...policy
      } = response.json() as Record<string, unknown>
      first ??= policy
      expect(policy, role).toEqual(first)
    }
  })

  it('counts the organization’s sessions for a role holding settings:v', async () => {
    const response = await get('/security/summary', await token('owner', '01JSECHARDENOWNERNOSESSN01'))
    expect(response.json().activeSessions).toBeGreaterThanOrEqual(2)
  })

  it('counts only the caller’s own sessions for an all-scope role without it', async () => {
    // callcenter is `all`-scope, so row-level security alone would show it the
    // whole organization's count.
    const stranger = await get('/security/summary', await token('callcenter', '01JSECHARDENCALLNOSESSN001'))
    expect(stranger.statusCode, stranger.body).toBe(200)
    expect(stranger.json().activeSessions).toBe(0)

    // The same role, as a user that does hold sessions, sees exactly those.
    const own = await get('/security/summary', await token('callcenter', ownerId()))
    const orgWide = await get('/security/summary', await token('owner', '01JSECHARDENOWNERNOSESSN02'))
    expect(own.json().activeSessions).toBeGreaterThanOrEqual(2)
    expect(own.json().activeSessions).toBeLessThan(orgWide.json().activeSessions)
  })
})
