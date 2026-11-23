/** `GET /subscription` / `POST /subscription/requests` (BLK-013).
 *
 *  `subscription_requests` was a complete review-workflow table with zero
 *  routes before this — `Subscription.tsx` had been converted to an honest
 *  gap state naming it as its missing source. These prove the read is the
 *  org's own real plan and its own real request history (never another
 *  tenant's, never invented), the write actually persists a row with
 *  `fromPlan` read from the organization rather than trusted from the
 *  client, and the module gate matches the registry's own permissions for
 *  this screen (`owner:vcedax`, `manager:ve`, `superadmin:vcedax` — a
 *  manager may view but not file a request).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import type { DbHandle } from '../src/db/client'
import { createDb } from '../src/db/client'
import type { Env } from '../src/env'
import { resetDatabase, SEED } from './harness'
import { SignJWT } from 'jose'
import postgres from 'postgres'
import type { RoleId } from '@salis/contract'

let app: FastifyInstance
let handle: DbHandle
let env: Env

async function token(role: RoleId, sub: string, orgId: string = SEED.orgId): Promise<string> {
  const key = new TextEncoder().encode(env.JWT_SECRET as string)
  return new SignJWT({ role, org_id: orgId, branch_id: SEED.mainBranchId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(key)
}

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
    payload: body as object,
    headers: bearer ? { authorization: `Bearer ${bearer}` } : {},
  })
}

beforeAll(async () => {
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  app = await buildApp({ db: handle.db, env })
  await app.ready()
}, 120_000)

afterAll(async () => {
  await app?.close()
  await handle?.close()
})

describe('GET /subscription', () => {
  it("returns the seeded organization's real plan, not a fabricated one", async () => {
    const owner = await token('owner', '01JSUBREADOWNER000000001')
    const res = await get('/subscription', owner)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as { plan: string; requests: unknown[] }
    expect(body.plan).toBe('enterprise')
    expect(body.requests).toEqual([])
  })

  it("names the plan in both languages from the catalogue, so a screen never shows the bare code", async () => {
    const owner = await token('owner', '01JSUBREADOWNER000000001')
    const res = await get('/subscription', owner)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as { planName: string | null; planNameAr: string | null }
    expect(body.planName).toBe('Enterprise')
    expect(body.planNameAr).toBe('المؤسسات')
  })

  it("never returns another organization's plan or requests", async () => {
    const stranger = await token('owner', '01JSUBREADSTRANGER00001', SEED.otherOrgId)
    const res = await get('/subscription', stranger)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as { plan: string; planName: string | null }
    expect(body.plan).toBe('starter')
    expect(body.plan).not.toBe('enterprise')
    expect(body.planName).toBe('Starter')
  })

  it('leaves the names null for a plan code the catalogue does not list, rather than inventing one', async () => {
    const admin = postgres(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, { max: 1, onnotice: () => {} })
    try {
      await admin`update organizations set plan = 'legacy-gold' where id = ${SEED.otherOrgId}`
      const stranger = await token('owner', '01JSUBREADSTRANGER00001', SEED.otherOrgId)
      const res = await get('/subscription', stranger)
      expect(res.statusCode, res.body).toBe(200)
      expect(res.json()).toMatchObject({ plan: 'legacy-gold', planName: null, planNameAr: null })
    } finally {
      await admin`update organizations set plan = 'starter' where id = ${SEED.otherOrgId}`
      await admin.end({ timeout: 5 })
    }
  })

  it('401s with no token', async () => {
    const res = await get('/subscription')
    expect(res.statusCode).toBe(401)
  })
})

describe('POST /subscription/requests', () => {
  it('files a real request with fromPlan read from the organization, not trusted from the client', async () => {
    const owner = await token('owner', '01JSUBCREATEOWNER0000001')
    const res = await post(
      '/subscription/requests',
      { toPlan: 'pro-max', direction: 'downgrade', reason: 'Cost review' },
      owner,
    )
    expect(res.statusCode, res.body).toBe(201)
    const body = res.json() as {
      id: string
      fromPlan: string
      toPlan: string
      direction: string
      status: string
      reason: string | null
    }
    expect(body.fromPlan).toBe('enterprise')
    expect(body.toPlan).toBe('pro-max')
    expect(body.direction).toBe('downgrade')
    expect(body.status).toBe('pending')
    expect(body.reason).toBe('Cost review')

    const listed = await get('/subscription', owner)
    const requests = (listed.json() as { requests: { id: string }[] }).requests
    expect(requests.some((r) => r.id === body.id)).toBe(true)
  })

  it('a manager may view the subscription but not file a request', async () => {
    const manager = await token('manager', '01JSUBCREATEMANAGER0001')
    const read = await get('/subscription', manager)
    expect(read.statusCode, read.body).toBe(200)

    const write = await post('/subscription/requests', { toPlan: 'pro', direction: 'upgrade' }, manager)
    expect(write.statusCode, write.body).toBe(403)
  })

  it('rejects an empty target plan rather than filing a request with nothing to review', async () => {
    const owner = await token('owner', '01JSUBCREATEBADPLAN0001')
    const res = await post('/subscription/requests', { toPlan: '', direction: 'upgrade' }, owner)
    expect(res.statusCode, res.body).toBe(400)
  })

  it('a technician may not view or file a subscription request', async () => {
    const technician = await token('technician', '01JSUBCREATETECH000001')
    const read = await get('/subscription', technician)
    expect(read.statusCode).toBe(403)

    const write = await post('/subscription/requests', { toPlan: 'pro', direction: 'upgrade' }, technician)
    expect(write.statusCode).toBe(403)
  })
})
