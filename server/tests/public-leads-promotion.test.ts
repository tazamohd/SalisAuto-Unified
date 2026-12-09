/** CAP-WEBSITE (Area 4): the public intake is readable, and a triaged lead is
 *  promoted into the CRM pipeline exactly once.
 *
 *  Before this slice, nothing read `public_leads`: a lead captured on the
 *  marketing site landed in a table no route, no collection and no screen
 *  could reach, so it never reached the CRM pipeline and never reached a
 *  person. This file proves the half that now exists — the read path behind
 *  the right permission, and the promotion — and, just as importantly, the
 *  refusals around it:
 *
 *  - a submission without consent is refused, and a submission with it
 *    records the agreement on the row;
 *  - a role that may not work the CRM is refused the read, and a role that
 *    may read but not create is refused the promotion;
 *  - another tenant's intake is **404**, never 403;
 *  - a promotion is idempotent: the replay returns the same lead and creates
 *    no second one;
 *  - an intake with no recorded consent is not promoted at all;
 *  - the promotion is in the audit log, under the organization that owns the
 *    intake.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import { auditLog, leads, publicLeads } from '../src/db/schema'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

const auth = (token: string) => ({ authorization: `Bearer ${token}` })

/** Every intake row, read as the platform — the test's own window onto the
 *  table, not the route's answer. */
async function intakeRows() {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    return tx.select().from(publicLeads)
  })
}

async function crmLeadRows(name: string) {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    return tx.select().from(leads).where(eq(leads.name, name))
  })
}

/** Submits a lead through the public endpoint and returns the row it wrote. */
async function submitLead(name: string, extra: Record<string, unknown> = {}) {
  const response = await harness.app.inject({
    method: 'POST',
    url: '/api/v1/public/leads',
    headers: { 'content-type': 'application/json' },
    payload: { name, email: `${name.toLowerCase().replace(/\W+/g, '.')}@example.com`, consent: true, ...extra },
  })
  expect(response.statusCode, response.body).toBe(202)
  const row = (await intakeRows()).find((r) => r.name === name)
  expect(row, `the intake "${name}" was not written`).toBeTruthy()
  return row!
}

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('CAP-WEBSITE: consent on the public intake', () => {
  it('refuses a submission that never gave consent', async () => {
    const response = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/public/leads',
      headers: { 'content-type': 'application/json' },
      payload: { name: 'No Consent Probe', email: 'noconsent@example.com' },
    })
    expect(response.statusCode, response.body).toBe(400)
    const body = response.json() as { error: { code: string; field?: string } }
    expect(body.error.code).toBe('bad_request')
    expect(body.error.field).toBe('consent')
    // Nothing was written.
    expect((await intakeRows()).some((r) => r.name === 'No Consent Probe')).toBe(false)
  })

  it('records the agreement on the row when consent is given', async () => {
    const row = await submitLead('Consent Recorded Probe')
    expect(row.consentGiven).toBe(true)
    expect(row.consentAt).not.toBeNull()
    expect(row.consentPolicy).toBe('privacy-policy')
    expect(row.status).toBe('new')
  })
})

describe('CAP-WEBSITE: reading the intake', () => {
  it('lets a role that may work the CRM read it, and refuses a role that may not', async () => {
    const callcenter = await harness.token('callcenter')

    const list = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/crm/public-leads',
      headers: auth(callcenter),
    })
    expect(list.statusCode, list.body).toBe(200)
    const body = list.json() as { rows: { name: string; consent: boolean }[]; page: { total: number } }
    expect(body.rows.some((r) => r.name === 'Consent Recorded Probe')).toBe(true)
    const row = body.rows.find((r) => r.name === 'Consent Recorded Probe')!
    expect(row.consent).toBe(true)

    /* A technician holds nothing on `crm`, so the intake is not theirs. */
    const technician = await harness.token('technician')
    const refused = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/crm/public-leads',
      headers: auth(technician),
    })
    expect(refused.statusCode).toBe(403)

    /* And no token at all is no read. */
    const anonymous = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/crm/public-leads',
    })
    expect(anonymous.statusCode).toBe(401)

    /* Soft-deleted rows are for whoever may delete: an advisor may view the
     * intake but holds no delete letter on crm, so asking for the deleted
     * rows is refused. */
    const advisor = await harness.token('advisor')
    const deleted = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/crm/public-leads?includeDeleted=true',
      headers: auth(advisor),
    })
    expect(deleted.statusCode).toBe(403)
  })

  it('keeps an intake of another tenant invisible (404, not 403)', async () => {
    const row = await intakeRows().then((rows) => rows.find((r) => r.name === 'Consent Recorded Probe')!)
    const neighbour = await harness.token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
    })

    const read = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/crm/public-leads/${row.id}`,
      headers: auth(neighbour),
    })
    expect(read.statusCode).toBe(404)

    const list = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/crm/public-leads',
      headers: auth(neighbour),
    })
    expect(list.statusCode).toBe(200)
    expect((list.json() as { rows: unknown[] }).rows).toHaveLength(0)
  })
})

describe('CAP-WEBSITE: promoting an intake into the CRM pipeline', () => {
  it('creates the CRM lead once and returns the same one on a replay', async () => {
    const intake = await intakeRows().then((rows) => rows.find((r) => r.name === 'Consent Recorded Probe')!)
    const callcenter = await harness.token('callcenter')

    const first = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/crm/public-leads/${intake.id}/promote`,
      headers: auth(callcenter),
    })
    expect(first.statusCode, first.body).toBe(201)
    const created = first.json() as { lead: { _id: string; name: string; stage: string }; alreadyPromoted: boolean }
    expect(created.alreadyPromoted).toBe(false)
    expect(created.lead.name).toBe('Consent Recorded Probe')
    expect(created.lead.stage).toBe('new')

    /* The intake now points at the CRM lead it became. */
    const after = (await intakeRows()).find((r) => r.id === intake.id)!
    expect(after.status).toBe('promoted')
    expect(after.promotedLeadId).toBe(created.lead._id)
    expect(after.promotedAt).not.toBeNull()

    /* The replay is a no-op: the same lead, and no second pipeline row. */
    const replay = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/crm/public-leads/${intake.id}/promote`,
      headers: auth(callcenter),
    })
    expect(replay.statusCode, replay.body).toBe(200)
    const again = replay.json() as { lead: { _id: string }; alreadyPromoted: boolean }
    expect(again.alreadyPromoted).toBe(true)
    expect(again.lead._id).toBe(created.lead._id)
    expect(await crmLeadRows('Consent Recorded Probe')).toHaveLength(1)
  })

  it('refuses a promotion from a role that may not create CRM leads, and writes no lead', async () => {
    const intake = await intakeRows().then((rows) => rows.find((r) => r.name === 'Consent Recorded Probe')!)
    /* The super admin holds `v` on `crm` and nothing else: it may read the
     * pipeline, not write to it. */
    const platform = await harness.token('superadmin')

    const refused = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/crm/public-leads/${intake.id}/promote`,
      headers: auth(platform),
    })
    expect(refused.statusCode).toBe(403)
    expect(await crmLeadRows('Consent Recorded Probe')).toHaveLength(1)
  })

  it('refuses to promote an intake with no recorded consent', async () => {
    /* A row from before consent was captured — the agreement is not on the
     * record, so the pipeline may not work it. */
    const id = '01JPUBLICLEADNOCONSENT1'
    await harness.handle.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
      await tx.insert(publicLeads).values({
        id,
        orgId: harness.env.PUBLIC_LEAD_ORG_ID,
        branchId: null,
        name: 'Legacy No Consent Probe',
        email: 'legacy@example.com',
        source: 'Website',
        status: 'new',
        consentGiven: false,
        createdBy: null,
        updatedBy: null,
      })
    })

    const callcenter = await harness.token('callcenter')
    const refused = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/crm/public-leads/${id}/promote`,
      headers: auth(callcenter),
    })
    expect(refused.statusCode, refused.body).toBe(422)
    const body = refused.json() as { error: { code: string } }
    expect(body.error.code).toBe('rule_violated')
    expect(await crmLeadRows('Legacy No Consent Probe')).toHaveLength(0)
    const untouched = (await intakeRows()).find((r) => r.id === id)!
    expect(untouched.status).toBe('new')
    expect(untouched.promotedLeadId).toBeNull()
  })

  it('answers 404 for an intake that does not exist', async () => {
    const callcenter = await harness.token('callcenter')
    const missing = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/crm/public-leads/01JPUBLICLEADDOESNOTEXIST/promote',
      headers: auth(callcenter),
    })
    expect(missing.statusCode).toBe(404)
  })

  it('records the promotion in the audit log, under the organization that owns the intake', async () => {
    const intake = await intakeRows().then((rows) => rows.find((r) => r.name === 'Consent Recorded Probe')!)
    const [audit] = await harness.handle.db.transaction(async (tx) => {
      await tx.execute(
        sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true)`,
      )
      return tx
        .select()
        .from(auditLog)
        .where(
          and(
            eq(auditLog.entity, 'public_lead'),
            eq(auditLog.entityId, intake.id),
            /* The intake also has its own 'create' row from the public
             * submission; the promotion is the 'transition' one. */
            eq(auditLog.action, 'transition'),
          ),
        )
    })
    expect(audit?.action).toBe('transition')
    const after = audit?.after as { promotedLeadId?: string; status?: string } | null
    expect(after?.status).toBe('promoted')
    expect(after?.promotedLeadId).toBeTruthy()
    expect(audit?.orgId).toBe(harness.env.PUBLIC_LEAD_ORG_ID)
  })
})
