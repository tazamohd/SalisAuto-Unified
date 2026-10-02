/** A job card's `assignedTechId` must name a technician in the caller's own
 *  organization, whichever route writes it.
 *
 *  `POST /jobs/:id/assign` always checked this; the generic create and
 *  `PATCH /jobs/:id` did not, and `assigned_tech_id` has no foreign key, so a
 *  PATCH could store another organization's technician id. RLS then hid the
 *  dangling reference on read, which is why nothing surfaced it. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { createDb } from '../src/db/client'
import { technicians } from '../src/db/schema'
import { startHarness, SEED, type Harness } from './harness'

let h: Harness
let foreignTechId: string
let ownTechId: string
let jobId: string

function call(method: 'GET' | 'POST' | 'PATCH', url: string, bearer: string, body?: unknown) {
  return h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}` },
    ...(body === undefined ? {} : { payload: body as object }),
  })
}

beforeAll(async () => {
  h = await startHarness()
  foreignTechId = ulid()
  const admin = createDb(h.env.DATABASE_ADMIN_URL ?? h.env.DATABASE_URL, 1)
  try {
    await admin.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
      await tx.insert(technicians).values({ id: foreignTechId, orgId: SEED.otherOrgId, name: 'Other-org technician' } as never)
    })
  } finally {
    await admin.close()
  }
  const owner = await h.token('owner')
  const techs = (await call('GET', '/technicians?pageSize=1', owner)).json() as { rows: Array<{ _id: string }> }
  ownTechId = techs.rows[0]!._id
  const jobs = (await call('GET', '/jobs?pageSize=1', owner)).json() as { rows: Array<{ _id: string }> }
  jobId = jobs.rows[0]!._id
})

afterAll(async () => {
  await h?.close()
})

describe('job card technician assignment stays inside the tenant', () => {
  it("refuses a PATCH naming another organization's technician", async () => {
    const res = await call('PATCH', `/jobs/${jobId}`, await h.token('owner'), { assignedTechId: foreignTechId })
    expect(res.statusCode).toBe(400)
    expect(res.json()).toMatchObject({ error: { field: 'assignedTechId' } })
  })

  it("accepts the organization's own technician", async () => {
    const res = await call('PATCH', `/jobs/${jobId}`, await h.token('owner'), { assignedTechId: ownTechId })
    expect(res.statusCode).toBe(200)
  })

  it('refuses the same foreign id through the dedicated assign route', async () => {
    const res = await call('POST', `/jobs/${jobId}/assign`, await h.token('owner'), { techId: foreignTechId })
    expect(res.statusCode).toBe(404)
  })
})
