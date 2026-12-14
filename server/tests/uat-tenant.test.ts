/** The UAT tenant generator (`scripts/uat-tenant.ts`, Batch 12 pack RC2).
 *
 *  What a pilot workshop is promised by the UAT pack, measured rather than
 *  asserted in the README:
 *
 *    - it creates exactly one new organization, and every row it writes
 *      carries that organization's id — read back on the auth plane, where RLS
 *      does not narrow, so a row that landed anywhere else would be seen;
 *    - it writes nothing into the demo tenants (SEED.orgId, SEED.otherOrgId);
 *    - every role login it creates signs in through the real
 *      `POST /api/v1/auth/login`, with the org slug and without it (the login
 *      screen sends none), and reads only its own tenant's data;
 *    - it refuses without UAT_PASSWORD, refuses a weak one, refuses a slug that
 *      exists, and never deletes anything to make room;
 *    - the same --seed yields the same names and the same row counts.
 *
 *  Runs against the harness database like every integration suite, so the
 *  generator sees a host that already has two tenants in it — the case that
 *  matters for "no leak". */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, inArray, sql } from 'drizzle-orm'
import type { PgTable } from 'drizzle-orm/pg-core'
import { withAuthPlane } from '../src/auth/context'
import * as s from '../src/db/schema'
import {
  DEFAULT_UAT_SLUG,
  UAT_CUSTOMER_COUNT,
  UAT_ROLES,
  UatRefusal,
  assertUatEnvironmentAllowed,
  generateUatTenant,
  parseUatArgs,
  planUatDataset,
  uatEmail,
  type UatTenantResult,
} from '../scripts/uat-tenant'
import { SEED, startHarness, type Harness } from './harness'

/* A policy-compliant password made at run time — never a committed literal
 * that could pass for a real credential. */
const PASSWORD = `uat-${Date.now().toString(36)}-synthetic-pass`
const SLUG_A = 'uat-test-a'
const SLUG_B = 'uat-test-b'
const SEED_VALUE = 42

let harness: Harness
let first: UatTenantResult

/** Every tenant table the generator writes, by the key it reports under. */
function tableFor(key: string): PgTable & { id: unknown; orgId?: unknown } {
  const table = (s as unknown as Record<string, PgTable>)[key]
  if (!table) throw new Error(`no schema export named ${key}`)
  return table as PgTable & { id: unknown; orgId?: unknown }
}

/** Rows per org for each table the generator touches, read on the auth plane. */
async function countsFor(orgId: string, keys: readonly string[]): Promise<Record<string, number>> {
  return withAuthPlane(harness.handle.db, async (tx) => {
    const out: Record<string, number> = {}
    for (const key of keys) {
      if (key === 'organizations') continue
      const table = tableFor(key) as unknown as typeof s.customers
      const [row] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(table)
        .where(eq(table.orgId, orgId))
      out[key] = row?.n ?? 0
    }
    return out
  })
}

function login(email: string, orgSlug?: string) {
  return harness.app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    headers: { 'content-type': 'application/json' },
    payload: JSON.stringify(orgSlug ? { email, password: PASSWORD, orgSlug } : { email, password: PASSWORD }),
  })
}

let seedBefore: Record<string, number>
let neighbourBefore: Record<string, number>

beforeAll(async () => {
  /* Thirteen logins twice over, from one address. */
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  harness = await startHarness()

  const plannedKeys = [
    'branches', 'users', 'services', 'chartOfAccounts', 'warehouseZones', 'parts', 'customers', 'vehicles',
    'technicians', 'jobCards', 'estimates', 'estimateLines', 'cannedJobs', 'cannedJobLines', 'appointments',
    'suppliers', 'requisitions', 'requisitionLines', 'purchaseOrders', 'purchaseOrderLines', 'leads', 'fleets',
    'insurancePolicies', 'departments', 'employees', 'trainingCourses', 'auditLog',
  ]
  seedBefore = await countsFor(SEED.orgId, plannedKeys)
  neighbourBefore = await countsFor(SEED.otherOrgId, plannedKeys)

  first = await generateUatTenant(harness.handle.db, { slug: SLUG_A, seed: SEED_VALUE, password: PASSWORD })
})

afterAll(async () => {
  await harness?.close()
})

describe('the tenant it creates', () => {
  it('is exactly one new organization, under the requested slug', async () => {
    const orgs = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(s.organizations).where(eq(s.organizations.slug, SLUG_A)),
    )
    expect(orgs).toHaveLength(1)
    expect(orgs[0]!.id).toBe(first.orgId)
    expect(orgs[0]!.status).toBe('active')
    expect(orgs[0]!.id).not.toBe(SEED.orgId)
    expect(orgs[0]!.id).not.toBe(SEED.otherOrgId)
  })

  it('carries the new org_id on every row it wrote, and on nothing else', async () => {
    const keys = Object.keys(first.created).filter((key) => key !== 'organizations')
    expect(keys.length).toBeGreaterThan(15)
    await withAuthPlane(harness.handle.db, async (tx) => {
      for (const key of keys) {
        const ids = first.created[key]!
        /* Typed as one concrete tenant table: every table here spreads the
         * same `tenant` columns, so `id` and `orgId` exist on each of them. */
        const table = tableFor(key) as unknown as typeof s.customers
        const rows = (await tx
          .select({ id: table.id, orgId: table.orgId })
          .from(table)
          .where(inArray(table.id, ids))) as { id: string; orgId: string }[]
        expect(rows, `${key}: every reported id exists`).toHaveLength(ids.length)
        expect(new Set(rows.map((r) => r.orgId)), `${key}: org_id`).toEqual(new Set([first.orgId]))
      }
    })
    /* And the organization holds exactly what was reported — no unreported row
     * slipped in under it either. */
    const actual = await countsFor(first.orgId, keys)
    for (const key of keys) expect(actual[key], key).toBe(first.counts[key])
  })

  it('wrote nothing into the demo tenants', async () => {
    const keys = Object.keys(seedBefore)
    expect(await countsFor(SEED.orgId, keys)).toEqual(seedBefore)
    expect(await countsFor(SEED.otherOrgId, keys)).toEqual(neighbourBefore)
  })

  it('stores only synthetic people: fake-range phones, UAT plates, fictitious family names', async () => {
    const [customers, vehicles] = await withAuthPlane(harness.handle.db, async (tx) => [
      await tx.select().from(s.customers).where(eq(s.customers.orgId, first.orgId)),
      await tx.select().from(s.vehicles).where(eq(s.vehicles.orgId, first.orgId)),
    ] as const)
    expect(customers).toHaveLength(UAT_CUSTOMER_COUNT)
    for (const c of customers) {
      /* Stored in E.164 since drizzle/0181; still the fake 050 000 0xxx range. */
      expect(c.phone).toMatch(/^\+966500000\d{3}$/)
      expect(c.name).toMatch(/ Al-(Tajribi|Ikhtibari|Namoothaji|Wahmi)$/)
      expect(c.email ?? '').toMatch(/@example\.test$/)
    }
    for (const v of vehicles) expect(v.plate).toMatch(/^UAT \d{4}$/)
  })

  it('reports the records the scripts start from, with the default seed’s document codes', () => {
    expect(first.keyRecords.jobs.map((j) => j.stage)).toEqual(['repair', 'qc', 'estimate', 'checkin', 'inspection', 'delivery'])
    expect(first.keyRecords.estimates).toEqual([
      { code: 'EST-0001', status: 'draft', jobCode: first.keyRecords.jobs[2]!.code },
      { code: 'EST-0002', status: 'approved', jobCode: first.keyRecords.jobs[0]!.code },
    ])
    expect(first.keyRecords.purchaseOrder).toBe('PO-0001')
    expect(first.keyRecords.requisition).toBe('REQ-0001')
    expect(first.keyRecords.jobs.map((j) => j.code)).toEqual(planUatDataset(SEED_VALUE).jobCodes)
  })

  it('never stores the password, only an argon2id hash', async () => {
    const users = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(s.users).where(eq(s.users.orgId, first.orgId)),
    )
    expect(users).toHaveLength(UAT_ROLES.length)
    for (const u of users) {
      expect(u.passwordHash).toMatch(/^\$argon2id\$/)
      expect(u.passwordHash).not.toContain(PASSWORD)
    }
  })
})

describe('its logins', () => {
  it('sign in for every role, with and without the org slug', async () => {
    for (const u of first.users) {
      const withSlug = await login(u.email, SLUG_A)
      expect(withSlug.statusCode, `${u.email}: ${withSlug.body}`).toBe(200)
      const body = withSlug.json() as { user: { email: string; role: string; orgId: string } }
      expect(body.user.orgId).toBe(first.orgId)
      expect(body.user.role).toBe(u.role)

      /* The login screen sends no org hint, so the address alone must resolve. */
      const bare = await login(u.email)
      expect(bare.statusCode, `${u.email} without slug: ${bare.body}`).toBe(200)
    }
  })

  it('use the documented address shape', () => {
    expect(uatEmail('owner', DEFAULT_UAT_SLUG)).toBe('owner@uat.salisauto.test')
    expect(first.users.find((u) => u.role === 'owner')!.email).toBe(`owner@${SLUG_A}.uat.salisauto.test`)
  })

  it('read their own tenant and nothing of the demo tenant', async () => {
    const owner = first.users.find((u) => u.role === 'owner')!
    const token = ((await login(owner.email)).json() as { accessToken: string }).accessToken
    const list = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/customers?pageSize=200',
      headers: { authorization: `Bearer ${token}` },
    })
    expect(list.statusCode, list.body).toBe(200)
    const rows = (list.json() as { rows: { name: string }[] }).rows
    expect(rows).toHaveLength(UAT_CUSTOMER_COUNT)
    expect(rows.map((r) => r.name)).not.toContain('Ahmed Al-Rashid')
  })

  it('give the technician its own assigned jobs and the portal customer its own record', async () => {
    const tech = first.users.find((u) => u.role === 'technician')!
    const techToken = ((await login(tech.email)).json() as { accessToken: string }).accessToken
    const jobs = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/jobs',
      headers: { authorization: `Bearer ${techToken}` },
    })
    expect(jobs.statusCode, jobs.body).toBe(200)
    expect((jobs.json() as { rows: unknown[] }).rows).toHaveLength(3)

    const customer = first.users.find((u) => u.role === 'customer')!
    const customerToken = ((await login(customer.email)).json() as { accessToken: string }).accessToken
    /* `customer` holds no `customers` grant; its own vehicle, read through
     * the `self` scope, is what proves the portal link landed. */
    const own = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/vehicles',
      headers: { authorization: `Bearer ${customerToken}` },
    })
    expect(own.statusCode, own.body).toBe(200)
    expect((own.json() as { rows: unknown[] }).rows).toHaveLength(1)
  })
})

describe('what it refuses', () => {
  it('refuses without UAT_PASSWORD, and writes nothing', async () => {
    await expect(
      generateUatTenant(harness.handle.db, { slug: 'uat-no-password', seed: 1, password: undefined }),
    ).rejects.toThrow(UatRefusal)
    await expect(
      generateUatTenant(harness.handle.db, { slug: 'uat-no-password', seed: 1, password: '' }),
    ).rejects.toThrow(/UAT_PASSWORD is not set/)
    const orgs = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(s.organizations).where(eq(s.organizations.slug, 'uat-no-password')),
    )
    expect(orgs).toHaveLength(0)
  })

  it('refuses a password the app’s own policy would refuse', async () => {
    await expect(
      generateUatTenant(harness.handle.db, { slug: 'uat-weak', seed: 1, password: 'short' }),
    ).rejects.toThrow(/password policy/)
  })

  it('refuses an existing slug — its own, or a demo tenant’s — and deletes nothing', async () => {
    const before = await countsFor(first.orgId, Object.keys(first.counts))
    await expect(
      generateUatTenant(harness.handle.db, { slug: SLUG_A, seed: SEED_VALUE, password: PASSWORD }),
    ).rejects.toThrow(/already exists.*--slug uat-test-a-2/s)
    await expect(
      generateUatTenant(harness.handle.db, { slug: 'salis-riyadh', seed: 1, password: PASSWORD }),
    ).rejects.toThrow(UatRefusal)
    expect(await countsFor(first.orgId, Object.keys(first.counts))).toEqual(before)
    const orgs = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(s.organizations).where(eq(s.organizations.slug, SLUG_A)),
    )
    expect(orgs).toHaveLength(1)
  })

  it('refuses a --replace flag outright rather than deleting a tenant', () => {
    expect(() => parseUatArgs(['--replace'])).toThrow(/never deletes/)
    expect(() => parseUatArgs(['--slg', 'typo'])).toThrow(/Unknown argument/)
    expect(parseUatArgs(['--slug', 'uat-x', '--seed=9'])).toEqual({ slug: 'uat-x', seed: 9 })
  })

  it('refuses NODE_ENV=production unless both switches are on', () => {
    expect(() => assertUatEnvironmentAllowed({ NODE_ENV: 'production' }, [])).toThrow(UatRefusal)
    expect(() => assertUatEnvironmentAllowed({ NODE_ENV: 'production' }, ['--allow-production'])).toThrow(UatRefusal)
    expect(() => assertUatEnvironmentAllowed({ NODE_ENV: 'production', UAT_ALLOW_PRODUCTION: 'yes' }, [])).toThrow(UatRefusal)
    expect(() =>
      assertUatEnvironmentAllowed({ NODE_ENV: 'production', UAT_ALLOW_PRODUCTION: 'yes' }, ['--allow-production']),
    ).not.toThrow()
    expect(() => assertUatEnvironmentAllowed({ NODE_ENV: 'test' }, [])).not.toThrow()
  })
})

describe('determinism', () => {
  it('plans the same names, phones, plates and job codes for the same seed', () => {
    expect(planUatDataset(SEED_VALUE)).toEqual(planUatDataset(SEED_VALUE))
    expect(planUatDataset(SEED_VALUE + 1)).not.toEqual(planUatDataset(SEED_VALUE))
    expect(() => planUatDataset(-1)).toThrow(UatRefusal)
  })

  it('writes the same row counts and the same people for the same seed, in a second tenant', async () => {
    const second = await generateUatTenant(harness.handle.db, { slug: SLUG_B, seed: SEED_VALUE, password: PASSWORD })
    expect(second.orgId).not.toBe(first.orgId)
    expect(second.counts).toEqual(first.counts)
    const names = async (orgId: string) =>
      (
        await withAuthPlane(harness.handle.db, (tx) =>
          tx.select({ name: s.customers.name, phone: s.customers.phone }).from(s.customers).where(eq(s.customers.orgId, orgId)),
        )
      )
        .map((r) => `${r.name}|${r.phone}`)
        .sort()
    expect(await names(second.orgId)).toEqual(await names(first.orgId))
    /* Different slug, so different addresses: both tenants' logins still work. */
    const owner = second.users.find((u) => u.role === 'owner')!
    expect((await login(owner.email)).statusCode).toBe(200)
  })
})
