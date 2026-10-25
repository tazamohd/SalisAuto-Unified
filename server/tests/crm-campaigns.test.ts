/** CRM messaging dispatch — build-order item 7.
 *
 *  `campaigns` had a real DB table and a real read, but no writer registered
 *  (`writable` was missing from its collection definition), so the
 *  create/edit/delete UI that already existed called an endpoint that was
 *  never wired up. This suite proves the writes now work, and that
 *  `POST /crm/campaigns/:id/send` follows the same EXTERNAL_DEPENDENCY idiom
 *  as the OBD bridge and the OTP transport: refuses honestly by default,
 *  dispatches through an explicit mock in tests, and never invents a reach or
 *  delivery count nothing produced.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SignJWT } from 'jose'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { CAMPAIGN_SEND_RECIPIENTS_MAX, type RoleId } from '@salis/contract'
import { buildApp } from '../src/app'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { mockMessagingTransport, unconfiguredMessagingTransport } from '../src/integrations/messaging'
import { resetDatabase, SEED } from './harness'

let handle: DbHandle
let env: Env
/** The default (unconfigured) app, to prove the refusal, and a mock-wired one
 *  to prove the dispatch contract. */
let liveApp: FastifyInstance
let mockApp: FastifyInstance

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

function req(app: FastifyInstance, method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

const MANAGER = '01JCAMPMANAGER0000000001X'
const TECH = '01JCAMPTECH000000000001X'

beforeAll(async () => {
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  liveApp = await buildApp({ db: handle.db, env })
  mockApp = await buildApp({ db: handle.db, env, messagingTransport: mockMessagingTransport })
  await liveApp.ready()
  await mockApp.ready()
})

afterAll(async () => {
  await liveApp?.close()
  await mockApp?.close()
  await handle?.close()
})

describe('campaign CRUD — the write route the generic router was missing', () => {
  it('creates a campaign through the generic collection route', async () => {
    const manager = await tokenFor('manager', MANAGER)
    const created = await req(liveApp, 'POST', '/crm/campaigns', manager, {
      name: 'Autumn Service Drive',
      type: 'email',
      budgetHalalas: 500_000,
    })
    expect(created.statusCode, created.body).toBe(201)
    const row = created.json() as { _id: string; name: string; type: string; status: string; budget: string }
    expect(row.name).toBe('Autumn Service Drive')
    expect(row.status).toBe('draft')
    expect(row.budget).toContain('5,000')
  })

  it('updates a field without touching the others', async () => {
    const manager = await tokenFor('manager', MANAGER)
    const created = await req(liveApp, 'POST', '/crm/campaigns', manager, { name: 'Winter Tyres', type: 'sms' })
    const id = (created.json() as { _id: string })._id

    const updated = await req(liveApp, 'PATCH', `/crm/campaigns/${id}`, manager, { status: 'scheduled' })
    expect(updated.statusCode, updated.body).toBe(200)
    const row = updated.json() as { name: string; status: string }
    expect(row.name).toBe('Winter Tyres')
    expect(row.status).toBe('scheduled')
  })

  it('deletes a campaign', async () => {
    const manager = await tokenFor('manager', MANAGER)
    const created = await req(liveApp, 'POST', '/crm/campaigns', manager, { name: 'Discontinued', type: 'social' })
    const id = (created.json() as { _id: string })._id

    const deleted = await req(liveApp, 'DELETE', `/crm/campaigns/${id}`, manager)
    expect(deleted.statusCode).toBe(204)
    const gone = await req(liveApp, 'GET', `/crm/campaigns/${id}`, manager)
    expect(gone.statusCode).toBe(404)
  })

  it('refuses an empty name', async () => {
    const manager = await tokenFor('manager', MANAGER)
    const response = await req(liveApp, 'POST', '/crm/campaigns', manager, { name: '' })
    expect(response.statusCode).toBe(400)
  })

  it('refuses a role with no crm grant', async () => {
    const tech = await tokenFor('technician', TECH)
    const response = await req(liveApp, 'POST', '/crm/campaigns', tech, { name: 'Should Not Exist', type: 'email' })
    expect(response.statusCode).toBe(403)
  })
})

describe('POST /crm/campaigns/:id/send — messaging as EXTERNAL_DEPENDENCY', () => {
  it('the default transport refuses with a 503 naming the missing config', async () => {
    expect(unconfiguredMessagingTransport.configured).toBe(false)
    const manager = await tokenFor('manager', MANAGER)
    const created = await req(liveApp, 'POST', '/crm/campaigns', manager, { name: 'SMS Blast', type: 'sms' })
    const id = (created.json() as { _id: string })._id

    const sent = await req(liveApp, 'POST', `/crm/campaigns/${id}/send`, manager)
    expect(sent.statusCode).toBe(503)
    const body = sent.json() as { error: { code: string; message: string } }
    expect(body.error.code).toBe('external_dependency_unavailable')
    expect(body.error.message).toContain('MESSAGING_PROVIDER_URL')

    // Refusing to dispatch leaves the campaign exactly as it was.
    const after = await req(liveApp, 'GET', `/crm/campaigns/${id}`, manager)
    expect((after.json() as { status: string }).status).toBe('draft')
  })

  it('the mock transport dispatches, flips draft to running, and flags the response mock', async () => {
    const manager = await tokenFor('manager', MANAGER)
    const created = await req(mockApp, 'POST', '/crm/campaigns', manager, { name: 'WhatsApp Reminder', type: 'whatsapp' })
    const id = (created.json() as { _id: string })._id
    const before = created.json() as { reach: number; opens: number }

    const sent = await req(mockApp, 'POST', `/crm/campaigns/${id}/send`, manager)
    expect(sent.statusCode, sent.body).toBe(200)
    const row = sent.json() as { status: string; reach: number; opens: number }
    expect(row.status).toBe('running')
    /* Never a fabricated reach/open count: this deployment resolves no
     * audience for a campaign, so a dispatch leaves them exactly as they
     * were rather than inventing a plausible number. */
    expect(row.reach).toBe(before.reach)
    expect(row.opens).toBe(before.opens)
  })

  it('refuses an email campaign — there is no email provider to dispatch to here', async () => {
    const manager = await tokenFor('manager', MANAGER)
    const created = await req(mockApp, 'POST', '/crm/campaigns', manager, { name: 'Newsletter', type: 'email' })
    const id = (created.json() as { _id: string })._id

    const sent = await req(mockApp, 'POST', `/crm/campaigns/${id}/send`, manager)
    expect(sent.statusCode).toBe(400)
    expect((sent.json() as { error: { field: string } }).error.field).toBe('type')
  })

  it('refuses to re-send a completed campaign', async () => {
    const manager = await tokenFor('manager', MANAGER)
    const created = await req(mockApp, 'POST', '/crm/campaigns', manager, { name: 'Already Done', type: 'sms', status: 'completed' })
    const id = (created.json() as { _id: string })._id

    const sent = await req(mockApp, 'POST', `/crm/campaigns/${id}/send`, manager)
    expect(sent.statusCode).toBe(400)
    expect((sent.json() as { error: { field: string } }).error.field).toBe('status')
  })

  it('refuses a role with no crm edit grant', async () => {
    const manager = await tokenFor('manager', MANAGER)
    const created = await req(mockApp, 'POST', '/crm/campaigns', manager, { name: 'Gated', type: 'sms' })
    const id = (created.json() as { _id: string })._id

    const tech = await tokenFor('technician', TECH)
    const sent = await req(mockApp, 'POST', `/crm/campaigns/${id}/send`, tech)
    expect(sent.statusCode).toBe(403)
  })
})

describe('GET /diagnostics/integrations — messaging reported honestly', () => {
  it('lists the messaging transport alongside OBD and OTP, unconfigured by default', async () => {
    const manager = await tokenFor('manager', MANAGER)
    const status = (await req(liveApp, 'GET', '/diagnostics/integrations', manager)).json() as {
      integrations: { id: string; configured: boolean; dependency: string }[]
    }
    const messaging = status.integrations.find((i) => i.id === 'messaging')
    expect(messaging?.configured).toBe(false)
    expect(messaging?.dependency).toContain('provider')
  })
})

/** Recipients from a saved segment (V5-SEG → campaign wiring).
 *
 *  `segmentId` on the send body resolves the segment's consent-filtered
 *  audience for the campaign's channel inside the request, through the one
 *  consent rule in `crm/segments.ts`. Pinned here: only consented customers'
 *  phones reach the transport; the response and the audit carry counts and
 *  never an address; recipients and segmentId are mutually exclusive; a
 *  legacy typed-rule segment, an empty audience and an audience over the
 *  per-send cap refuse rather than truncate; another tenant's segment is a
 *  404. Customers use the 9.1M spend band so no other suite's rows match. */
describe('POST /crm/campaigns/:id/send — recipients from a saved segment', () => {
  let recordingApp: FastifyInstance
  const dispatches: Array<{ recipients?: string[]; channel: string }> = []

  beforeAll(async () => {
    recordingApp = await buildApp({
      db: handle.db,
      env,
      messagingTransport: {
        name: 'recording-mock',
        configured: true,
        async dispatch(message) {
          const campaignDispatch = message as { recipients?: string[]; channel: string }
          dispatches.push({ recipients: campaignDispatch.recipients, channel: campaignDispatch.channel })
          return { dispatchedAt: new Date().toISOString(), mock: true, accepted: campaignDispatch.recipients?.length ?? 0, refused: 0 }
        },
      },
    })
    await recordingApp.ready()
  })

  afterAll(async () => {
    await recordingApp?.close()
  })

  const exec = (statement: ReturnType<typeof sql>) =>
    withAuthPlane(handle.db, async (tx) => (await tx.execute(statement)) as unknown as Array<Record<string, unknown>>)

  let seq = 0
  async function customerWithPhone(spend: number, opts: { orgId?: string; branchId?: string } = {}) {
    seq += 1
    const id = ulid()
    const phone = `+96655${String(9_000 + seq).padStart(4, '0')}${String(seq).padStart(3, '0')}`
    await exec(
      sql`insert into customers (id, org_id, branch_id, name, phone, type, vehicle_count, total_spent_halalas)
          values (${id}, ${opts.orgId ?? SEED.orgId}, ${opts.branchId ?? SEED.mainBranchId}, ${`CampSeg ${seq}`}, ${phone}, 'individual', 0, ${spend})`,
    )
    return { id, phone }
  }

  async function consent(customerId: string, channel: 'sms' | 'whatsapp', decision: 'granted' | 'withdrawn', secondsAgo: number) {
    await exec(
      sql`insert into marketing_consent_records (id, org_id, branch_id, customer_id, channel, decision, policy_version, locale, created_at)
          values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${customerId}, ${channel}, ${decision}, '2026-01', 'en',
                  ${new Date(Date.now() - secondsAgo * 1000).toISOString()})`,
    )
  }

  async function segmentFor(bearer: string, name: string, minSpend: number): Promise<string> {
    const created = await req(recordingApp, 'POST', '/crm/customer-segments', bearer, {
      name,
      criteria: { minTotalSpentHalalas: minSpend, maxTotalSpentHalalas: minSpend + 999 },
    })
    expect(created.statusCode, created.body).toBe(201)
    return (created.json() as { id: string }).id
  }

  async function smsCampaign(bearer: string, name: string): Promise<string> {
    const created = await req(recordingApp, 'POST', '/crm/campaigns', bearer, { name, type: 'sms' })
    expect(created.statusCode, created.body).toBe(201)
    return (created.json() as { _id: string })._id
  }

  it('dispatches to the consented subset only, and reports the arithmetic without addresses', async () => {
    const manager = await tokenFor('manager', MANAGER)
    const band = 9_100_000
    const consented = await customerWithPhone(band)
    const withdrawn = await customerWithPhone(band + 1)
    const silent = await customerWithPhone(band + 2)
    await consent(consented.id, 'sms', 'granted', 600)
    await consent(withdrawn.id, 'sms', 'granted', 600)
    await consent(withdrawn.id, 'sms', 'withdrawn', 60)
    const segmentId = await segmentFor(manager, 'Camp band one', band)
    const campaignId = await smsCampaign(manager, 'Segment Drive')

    dispatches.length = 0
    const sent = await req(recordingApp, 'POST', `/crm/campaigns/${campaignId}/send`, manager, { segmentId, message: 'Hello' })
    expect(sent.statusCode, sent.body).toBe(200)

    expect(dispatches).toHaveLength(1)
    expect(dispatches[0]?.channel).toBe('sms')
    expect(dispatches[0]?.recipients).toEqual([consented.phone])
    expect(dispatches[0]?.recipients).not.toContain(withdrawn.phone)
    expect(dispatches[0]?.recipients).not.toContain(silent.phone)

    const body = sent.json() as { segment: { segmentId: string; channel: string; matched: number; consented: number; dispatched: number }; dispatch: { accepted: number } }
    expect(body.segment).toEqual({ segmentId, channel: 'sms', matched: 3, consented: 1, dispatched: 1 })
    expect(body.dispatch.accepted).toBe(1)
    expect(sent.body).not.toContain(consented.phone)

    const audits = await exec(
      sql`select after from audit_log where entity = 'campaign' and entity_id = ${campaignId} order by id desc limit 1`,
    )
    const after = audits[0]?.after as Record<string, unknown>
    expect(after.segmentId).toBe(segmentId)
    expect(after.matched).toBe(3)
    expect(after.consented).toBe(1)
    expect(after.dispatched).toBe(1)
    expect(JSON.stringify(after)).not.toContain(consented.phone)
  })

  it('refuses recipients and a segment together', async () => {
    const manager = await tokenFor('manager', MANAGER)
    const campaignId = await smsCampaign(manager, 'Both Named')
    const sent = await req(recordingApp, 'POST', `/crm/campaigns/${campaignId}/send`, manager, {
      segmentId: '01JSEGDOESNOTMATTER000000X',
      recipients: ['+966550000001'],
    })
    expect(sent.statusCode).toBe(400)
    expect((sent.json() as { error: { field: string } }).error.field).toBe('segmentId')
  })

  it('refuses a legacy typed-rule segment that has no criteria', async () => {
    const manager = await tokenFor('manager', MANAGER)
    const legacyId = ulid()
    await exec(
      sql`insert into segments (id, org_id, branch_id, name, member_count, rules)
          values (${legacyId}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Legacy camp rule', 12, 'last_visit > 6 months')`,
    )
    const campaignId = await smsCampaign(manager, 'Legacy Target')
    const sent = await req(recordingApp, 'POST', `/crm/campaigns/${campaignId}/send`, manager, { segmentId: legacyId })
    expect(sent.statusCode, sent.body).toBe(422)
    expect(sent.body).toContain('no criteria')
  })

  it('refuses an audience with nobody consented rather than sending to members', async () => {
    const manager = await tokenFor('manager', MANAGER)
    const band = 9_102_000
    await customerWithPhone(band)
    await customerWithPhone(band + 1)
    const segmentId = await segmentFor(manager, 'Camp band silent', band)
    const campaignId = await smsCampaign(manager, 'Nobody Consented')

    dispatches.length = 0
    const sent = await req(recordingApp, 'POST', `/crm/campaigns/${campaignId}/send`, manager, { segmentId })
    expect(sent.statusCode, sent.body).toBe(422)
    expect(dispatches).toHaveLength(0)
  })

  it('refuses an audience over the per-send cap rather than truncating it', async () => {
    const manager = await tokenFor('manager', MANAGER)
    const band = 9_103_000
    for (let i = 0; i < CAMPAIGN_SEND_RECIPIENTS_MAX + 1; i += 1) {
      const row = await customerWithPhone(band + (i % 999))
      await consent(row.id, 'sms', 'granted', 600)
    }
    const segmentId = await segmentFor(manager, 'Camp band large', band)
    const campaignId = await smsCampaign(manager, 'Too Wide')

    dispatches.length = 0
    const sent = await req(recordingApp, 'POST', `/crm/campaigns/${campaignId}/send`, manager, { segmentId })
    expect(sent.statusCode, sent.body).toBe(422)
    expect(sent.body).toContain(String(CAMPAIGN_SEND_RECIPIENTS_MAX))
    expect(dispatches).toHaveLength(0)
  })

  it("another tenant's segment is a 404, not an audience", async () => {
    const manager = await tokenFor('manager', MANAGER)
    const foreignId = ulid()
    await exec(
      sql`insert into segments (id, org_id, branch_id, name, member_count, criteria)
          values (${foreignId}, ${SEED.otherOrgId}, ${SEED.otherBranchId}, 'Foreign segment', 0, ${JSON.stringify({ minTotalSpentHalalas: 1 })}::jsonb)`,
    )
    const campaignId = await smsCampaign(manager, 'Cross Tenant')
    const sent = await req(recordingApp, 'POST', `/crm/campaigns/${campaignId}/send`, manager, { segmentId: foreignId })
    expect(sent.statusCode, sent.body).toBe(404)
  })
})
