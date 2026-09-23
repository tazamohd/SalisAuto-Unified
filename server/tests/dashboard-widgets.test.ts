/** Dashboard widget preferences (BLK-004) — which widgets an org has turned
 *  off and in what order. `PUT /dashboard-widgets/:widgetKey`
 *  (`routes/dashboard-widgets.ts`) is a create-or-update: the first toggle
 *  of a widget an org has never touched has no row yet. Gated on
 *  `dashboard:e`, not the generic collection's `c`/`e` pair — `dashboard`
 *  withholds `c` from every operating role but `test` so `notifications`
 *  (same module) can only be filed by the system, and this route must not
 *  reopen that door.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SignJWT } from 'jose'
import type { FastifyInstance } from 'fastify'
import type { RoleId } from '@salis/contract'
import { buildApp } from '../src/app'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { resetDatabase, SEED } from './harness'

let handle: DbHandle
let env: Env
let app: FastifyInstance

async function tokenFor(role: RoleId, sub: string): Promise<string> {
  const key = new TextEncoder().encode(env.JWT_SECRET as string)
  return new SignJWT({ role, org_id: SEED.orgId, branch_id: SEED.mainBranchId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(key)
}

function req(method: 'GET' | 'PUT', url: string, bearer: string, body?: unknown) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

const OWNER = '01JWIDGETOWNER00000000001X'
const ADVISOR = '01JWIDGETADVISOR000000001X'
const CUSTOMER = '01JWIDGETCUSTOMER00000001X'

beforeAll(async () => {
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  app = await buildApp({ db: handle.db, env })
  await app.ready()
})

afterAll(async () => {
  await app?.close()
  await handle?.close()
})

describe('dashboard widget preferences', () => {
  it('starts with no rows — a widget with none shows the catalog default, not a fabricated one', async () => {
    const advisor = await tokenFor('advisor', ADVISOR)
    const response = await req('GET', '/dashboard-widgets', advisor)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as { rows: unknown[] }
    expect(body.rows).toEqual([])
  })

  it('creates a row the first time a widget is toggled, with no prior row to update', async () => {
    const advisor = await tokenFor('advisor', ADVISOR)
    const response = await req('PUT', '/dashboard-widgets/customer-satisfaction', advisor, {
      enabled: true,
      position: 6,
    })
    expect(response.statusCode, response.body).toBe(201)
    const row = response.json() as { widgetKey: string; enabled: boolean; position: number }
    expect(row.widgetKey).toBe('customer-satisfaction')
    expect(row.enabled).toBe(true)
    expect(row.position).toBe(6)
  })

  it('updates the same row on a second toggle rather than creating a duplicate', async () => {
    const advisor = await tokenFor('advisor', ADVISOR)
    const first = await req('PUT', '/dashboard-widgets/invoice-aging', advisor, { enabled: false, position: 7 })
    expect(first.statusCode, first.body).toBe(201)

    const second = await req('PUT', '/dashboard-widgets/invoice-aging', advisor, { enabled: true, position: 2 })
    expect(second.statusCode, second.body).toBe(200)
    const row = second.json() as { enabled: boolean; position: number }
    expect(row.enabled).toBe(true)
    expect(row.position).toBe(2)

    const listed = await req('GET', '/dashboard-widgets', advisor)
    const rows = (listed.json() as { rows: Array<{ widgetKey: string }> }).rows
    expect(rows.filter((r) => r.widgetKey === 'invoice-aging').length).toBe(1)
  })

  it('an owner may customize the layout too — dashboard:e is broad, not accounting-gated', async () => {
    const owner = await tokenFor('owner', OWNER)
    const response = await req('PUT', '/dashboard-widgets/active-jobs', owner, { enabled: false, position: 2 })
    expect(response.statusCode, response.body).toBe(201)
  })

  it('refuses a role with no dashboard grant at all', async () => {
    const customer = await tokenFor('customer', CUSTOMER)
    const response = await req('PUT', '/dashboard-widgets/system-status', customer, { enabled: false, position: 9 })
    expect(response.statusCode).toBe(403)
  })

  it('refuses a malformed body — position must be a non-negative integer', async () => {
    const advisor = await tokenFor('advisor', ADVISOR)
    const response = await req('PUT', '/dashboard-widgets/parts-low-stock', advisor, { enabled: true, position: -1 })
    expect(response.statusCode).toBe(400)
  })
})
