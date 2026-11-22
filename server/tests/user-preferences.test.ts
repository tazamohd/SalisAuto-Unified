/** `/user-preferences` — the signed-in user's own language and theme
 *  (F-226 User Settings), plus the account section the same screen shows.
 *
 *  Three things this file exists to pin:
 *
 *  1. **The row is its user's own, staff included.** `r_owner` (0168) is an
 *     unconditional `user_id = app_user()`, so the bare select a route runs
 *     returns exactly one row for whoever calls — the proof that a manager
 *     with scope `all` reaches their own row and nobody else's, the same way
 *     `tests/portal-*.test.ts` prove `r_self` with a bare select under each
 *     principal.
 *  2. **Name and email come from the account record**, and the route writes
 *     neither — the display name keeps exactly one writer (`PATCH /auth/me`).
 *  3. **The choices follow the account**: an explicit PATCH upserts one row
 *     (never a second), and a second login reads their own row, not the first
 *     user's choice.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { users, userPrefs } from '../src/db/schema'
import { withTenant, type Principal } from '../src/db/tenant'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance
let admin: DbHandle

let ownerUserId = ''
let managerUserId = ''

async function asPlatform<T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> {
  return withAuthPlane(admin.db, fn)
}

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)

  const seeded = await asPlatform((tx) =>
    tx.select({ id: users.id, email: users.email }).from(users).where(eq(users.orgId, SEED.orgId)),
  )
  for (const email of ['owner@salisauto.sa', 'manager@salisauto.sa']) {
    const row = seeded.find((u) => u.email === email)
    if (!row) throw new Error(`no seeded user ${email}`)
    if (email === 'owner@salisauto.sa') ownerUserId = row.id
    else managerUserId = row.id
  }
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

function call(method: 'GET' | 'POST' | 'PATCH', url: string, bearer: string, body?: unknown) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

const asOwner = () => harness.token('owner', { sub: ownerUserId })
const asManager = () => harness.token('manager', { sub: managerUserId })

function staffPrincipal(userId: string, role: 'owner' | 'manager'): Principal {
  return { userId, orgId: SEED.orgId, branchId: SEED.mainBranchId, role, scope: 'all' }
}

describe('who may call it', () => {
  it('refuses a customer-role login: the portal never opens this route', async () => {
    const bearer = await harness.token('customer')
    expect((await call('GET', '/user-preferences', bearer)).statusCode).toBe(403)
    expect((await call('PATCH', '/user-preferences', bearer, { theme: 'dark' })).statusCode).toBe(403)
  })

  it('refuses an unauthenticated call', async () => {
    expect((await call('GET', '/user-preferences', 'not-a-token')).statusCode).toBe(401)
  })
})

describe('the account section', () => {
  it('reads name and email from the signed-in account record, and preferences unset until first save', async () => {
    const body = (await call('GET', '/user-preferences', await asOwner())).json()
    expect(body).toMatchObject({
      name: 'Abdullah Al-Salis',
      email: 'owner@salisauto.sa',
      language: null,
      theme: null,
    })
  })
})

describe('saving language and theme', () => {
  it('upserts one row and follows the account', async () => {
    const first = await call('PATCH', '/user-preferences', await asOwner(), { theme: 'dark' })
    expect(first.statusCode, first.body).toBe(200)
    expect(first.json()).toMatchObject({ name: 'Abdullah Al-Salis', theme: 'dark', language: null })

    const second = await call('PATCH', '/user-preferences', await asOwner(), { language: 'ar' })
    expect(second.statusCode, second.body).toBe(200)
    expect(second.json()).toMatchObject({ language: 'ar', theme: 'dark' })

    const rows = await asPlatform((tx) =>
      tx.select().from(userPrefs).where(and(eq(userPrefs.orgId, SEED.orgId), eq(userPrefs.userId, ownerUserId))),
    )
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ language: 'ar', theme: 'dark' })
  })

  it('omitted fields stay as they were, and an explicit choice replaces one', async () => {
    const patch = await call('PATCH', '/user-preferences', await asOwner(), { theme: 'light' })
    expect(patch.json()).toMatchObject({ language: 'ar', theme: 'light' })
  })
})

describe('the row is its user own, staff included', () => {
  it("a manager reads their own row, never the owner's choice", async () => {
    const body = (await call('GET', '/user-preferences', await asManager())).json()
    expect(body).toMatchObject({ name: 'Branch Manager', language: null, theme: null })
  })

  it("a bare select under the manager's principal returns exactly one row — r_owner, not a route predicate", async () => {
    /* The manager saves first: an empty result would prove nothing, since a
     * user with no row sees none whether or not the policy narrows. */
    const saved = await call('PATCH', '/user-preferences', await asManager(), { theme: 'dark', language: 'en' })
    expect(saved.statusCode, saved.body).toBe(200)
    const visible = await withTenant(harness.handle.db, staffPrincipal(managerUserId, 'manager'), async (tx) =>
      tx.select().from(userPrefs).where(eq(userPrefs.orgId, SEED.orgId)),
    )
    expect(visible).toHaveLength(1)
    expect(visible[0].userId).toBe(managerUserId)
  })

  it("the same bare select under the owner's principal returns the owner's row, and a second user's is invisible", async () => {
    const visible = await withTenant(harness.handle.db, staffPrincipal(ownerUserId, 'owner'), async (tx) =>
      tx.select().from(userPrefs).where(eq(userPrefs.orgId, SEED.orgId)),
    )
    expect(visible).toHaveLength(1)
    expect(visible[0].userId).toBe(ownerUserId)
    expect(visible[0].theme).toBe('light')
  })
})

describe('the body is a whitelist', () => {
  it('refuses a theme nothing applies, a non-language and an unknown key', async () => {
    const bearer = await asOwner()
    expect((await call('PATCH', '/user-preferences', bearer, { theme: 'system' })).statusCode).toBe(400)
    expect((await call('PATCH', '/user-preferences', bearer, { language: 'fr' })).statusCode).toBe(400)
    expect((await call('PATCH', '/user-preferences', bearer, { name: 'Someone Else' })).statusCode).toBe(400)
    expect((await call('PATCH', '/user-preferences', bearer, {})).statusCode).toBe(400)
  })
})
