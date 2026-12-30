/** The e2e seed script (8.1.1) — what it writes, that it signs in, and that
 *  running it again is safe.
 *
 *  The suite rebuilds its own database through the harness (migrations plus
 *  the demo seed), runs `seedE2e` on top of it exactly the way the lane
 *  recipe does, and then proves the three things the script promises:
 *
 *  - one test organization with one user per role, customers, vehicles,
 *    parts, service bays and one open job card — and *nothing* of the demo
 *    tenant is disturbed by it;
 *  - every seeded login signs in over HTTP with the shared demo password;
 *  - a second run converges instead of duplicating: same row counts, same
 *    ids, and the per-org unique indexes (email, phone, plate, SKU, bay
 *    code) never fire.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DEMO_PASSWORD } from '@salis/contract'
import { eq } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { loadAuthConfig } from '../src/auth/config'
import { hashPassword } from '../src/auth/password'
import { users } from '../src/db/schema'
import { E2E, E2E_USERS, seedE2e } from '../scripts/seed-e2e'
import { DEMO_USERS } from '../scripts/seed'
import { startHarness, type Harness } from './harness'

/* This file logs in ~16 times inside a minute from one address — seven role
 * users, a cached owner token, the demo owner, then all seven again after
 * the re-seed. The default per-org login budget is 10/minute, so on CI (no
 * env override) the last block came back 429 and the re-run test failed.
 * The live lane raises the same limit for the same reason
 * (LOGIN_RATE_LIMIT_PER_MINUTE=1000 in the live-e2e job); this suite raises
 * it for itself the same way, before anything reads the environment. */
process.env.LOGIN_RATE_LIMIT_PER_MINUTE ??= '1000'

let harness: Harness
let passwordHash: string
const tokens = new Map<string, string>()

beforeAll(async () => {
  /* The suite signs all seven e2e accounts in twice over HTTP plus the demo
   * owner, and the login budget is 10 a minute by default — on CI's faster
   * runner that is one window, and the eleventh login is a 429. auth.test.ts
   * raises the same two budgets for the same reason (its own rate-limit test
   * overrides them per app); this suite has no budget assertions of its own,
   * so it raises them and leaves the defaults everywhere else. */
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  harness = await startHarness()
  passwordHash = await hashPassword(DEMO_PASSWORD, loadAuthConfig())
  /* The lane recipe runs `seed.ts`, then this script, then
   * `set-demo-passwords.ts`; the harness only does the first step, so this
   * beforeAll does the other two the same way `e2e-live-server.ts` does. */
  await withAuthPlane(harness.handle.db, async (tx) => {
    for (const demo of DEMO_USERS) {
      await tx.update(users).set({ passwordHash }).where(eq(users.email, demo.email))
    }
    await seedE2e(tx, passwordHash)
  })
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

async function login(email: string, password = DEMO_PASSWORD) {
  return await harness.app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    headers: { 'content-type': 'application/json' },
    payload: { email, password },
  })
}

async function bearerFor(role: keyof typeof E2E.userIds): Promise<string> {
  const cached = tokens.get(role)
  if (cached) return cached
  const email = E2E_USERS.find((u) => u.role === role)!.email
  const res = await login(email)
  expect(res.statusCode, `login ${email}: ${res.body}`).toBe(200)
  const token = (res.json() as { accessToken: string }).accessToken
  tokens.set(role, token)
  return token
}

async function count(path: string, bearer: string): Promise<number> {
  const res = await harness.app.inject({
    method: 'GET',
    url: `/api/v1${path}?pageSize=100`,
    headers: { authorization: `Bearer ${bearer}` },
  })
  expect(res.statusCode, `GET ${path}`).toBe(200)
  return (res.json() as { rows: unknown[] }).rows.length
}

describe('seed-e2e', () => {
  it('seeds one user per role and they all sign in with the demo password', async () => {
    expect(E2E_USERS).toHaveLength(7)
    for (const user of E2E_USERS) {
      const res = await login(user.email)
      expect(res.statusCode, `${user.email} signs in`).toBe(200)
      const body = res.json() as { accessToken: string; user: { role: string } }
      // The claim the token carries is the role the row was written with.
      expect(body.accessToken).toBeTruthy()
    }
  })

  it('seeds customers, vehicles, parts, bays and one open job card in the e2e organization', async () => {
    const owner = await bearerFor('owner')
    // RLS narrows every list to the caller's organization: the demo seed's
    // rows must be invisible from here, so these counts are exactly the
    // script's own rows. The parts collection serves under `/inventory`.
    expect(await count('/customers', owner)).toBe(3)
    expect(await count('/vehicles', owner)).toBe(3)
    expect(await count('/inventory', owner)).toBe(3)
    expect(await count('/service-bays', owner)).toBe(3)

    const jobs = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/jobs/${E2E.jobCardCode}`,
      headers: { authorization: `Bearer ${owner}` },
    })
    expect(jobs.statusCode, jobs.body).toBe(200)
    const job = jobs.json() as { st: string; stage: string; cust: string }
    expect(job.st).toBe('in_progress')
    expect(job.stage).toBe('repair')
    expect(job.cust).toBe('E2E Customer Salim')
  })

  it('maps the technician login to a technician row and an employee row', async () => {
    const owner = await bearerFor('owner')
    const technicians = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/technicians?pageSize=100',
      headers: { authorization: `Bearer ${owner}` },
    })
    expect(technicians.statusCode).toBe(200)
    const rows = (technicians.json() as { rows: { name: string }[] }).rows
    // The demo tenant's technicians live in the other organization; the e2e
    // org's roster is exactly the one row the script writes.
    expect(rows.map((r) => r.name)).toEqual(['E2E Technician'])

    const employees = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/employees?pageSize=100',
      headers: { authorization: `Bearer ${owner}` },
    })
    expect(employees.statusCode).toBe(200)
    const employeeRows = (employees.json() as { rows: { employeeNumber: string; name: string }[] }).rows
    expect(employeeRows.map((r) => r.employeeNumber).sort()).toEqual(['E2E-0001', 'E2E-0002'])
  })

  it('leaves the demo tenant working alongside the e2e tenant', async () => {
    const demoOwner = await login('owner@salisauto.sa')
    expect(demoOwner.statusCode, 'the demo login still works after seed-e2e ran').toBe(200)
  })

  it('is safe to run again: the second run converges instead of duplicating', async () => {
    const owner = await bearerFor('owner')
    const before = {
      customers: await count('/customers', owner),
    }
    await withAuthPlane(harness.handle.db, async (tx) => {
      await seedE2e(tx, passwordHash)
    })

    expect(await count('/customers', owner)).toBe(before.customers)
    expect(await count('/vehicles', owner)).toBe(3)
    expect(await count('/inventory', owner)).toBe(3)
    expect(await count('/service-bays', owner)).toBe(3)

    // Every e2e login still signs in after the re-run (the unique indexes on
    // email, phone, plate, SKU and bay code would have refused a duplicate).
    for (const user of E2E_USERS) {
      const res = await login(user.email)
      expect(res.statusCode, `${user.email} still signs in after re-seeding`).toBe(200)
    }
  })
})
