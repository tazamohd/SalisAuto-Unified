/** Marketing automation (BLK-013 wave 2, pack AG): rules, the real audience a
 *  run resolves, dispatch through A1 messaging, and an append-only run log
 *  that never says "delivered". */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { asPlatform, call, dbFailure, insertCustomer, SEED, startKit, type Kit } from './crm-loyalty-kit'

let kit: Kit
let manager: string
let owner: string

beforeAll(async () => {
  kit = await startKit()
  manager = await kit.token('manager')
  owner = await kit.token('owner')
}, 120_000)

afterAll(async () => {
  await kit?.close()
})

async function createRule(body: Record<string, unknown>, bearer = owner) {
  return call(kit.app, 'POST', '/crm/automation/rules', bearer, {
    name: 'Win back',
    trigger: 'inactive_days',
    triggerDays: 400,
    channel: 'sms',
    template: 'Hi {name}, we miss you.',
    ...body,
  })
}

/** Records a marketing-consent grant for one customer, the way the customer's
 *  own portal toggle does (MM-08). Written as the evidence rows the consent
 *  endpoint writes — consent first, then the preference — because the database
 *  guard refuses to enable a marketing preference without the grant already in
 *  the same transaction. */
async function grantMarketingSms(kit: Kit, customerId: string) {
  await asPlatform(
    kit,
    sql`insert into marketing_consent_records (id, org_id, branch_id, customer_id, channel, decision, policy_version, locale, source)
        values (${ulid()}, ${SEED.orgId}, ${null}, ${customerId}, 'sms', 'granted', '2026-01', 'ar', 'portal_toggle')`,
  )
  await asPlatform(
    kit,
    sql`insert into customer_notification_preferences (id, org_id, branch_id, customer_id, channel, event, enabled)
        values (${ulid()}, ${SEED.orgId}, ${null}, ${customerId}, 'sms', 'marketing', true)`,
  )
}

describe('rules', () => {
  it('creates a rule and validates the trigger parameter', async () => {
    const ok = await createRule({})
    expect(ok.status, ok.raw).toBe(201)
    expect(ok.body.trigger).toBe('inactive_days')
    expect(ok.body.enabled).toBe(true)

    expect((await createRule({ triggerDays: undefined })).status).toBe(400)
    expect((await createRule({ trigger: 'birthday', triggerDays: 5 })).status).toBe(400)
    expect((await createRule({ channel: 'email' })).status).toBe(400)
    expect((await createRule({ template: '   ' })).status).toBe(400)
    expect((await createRule({ trigger: 'birthday', triggerDays: null })).status).toBe(201)
  })

  it('edits a rule but never its trigger', async () => {
    const rule = (await createRule({})).body
    const edited = await call(kit.app, 'PATCH', `/crm/automation/rules/${rule.id}`, owner, { enabled: false, triggerDays: 30 })
    expect(edited.status, edited.raw).toBe(200)
    expect(edited.body.enabled).toBe(false)
    expect(edited.body.triggerDays).toBe(30)
    const retrigger = await call(kit.app, 'PATCH', `/crm/automation/rules/${rule.id}`, owner, { trigger: 'birthday' })
    expect(retrigger.status).toBe(400)
  })

  it('refuses a role without crm, and hides one tenant’s rules from another', async () => {
    const tech = await kit.token('technician', { sub: SEED.techUserId })
    expect((await call(kit.app, 'GET', '/crm/automation/rules', tech)).status).toBe(403)
    const rule = (await createRule({})).body
    const foreign = await kit.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect((await call(kit.app, 'PATCH', `/crm/automation/rules/${rule.id}`, foreign, { enabled: false })).status).toBe(404)
    expect((await call(kit.mockApp, 'POST', `/crm/automation/rules/${rule.id}/run`, foreign)).status).toBe(404)
    const list = await call(kit.app, 'GET', '/crm/automation/rules', foreign)
    expect(list.body.rules.find((r: { id: string }) => r.id === rule.id)).toBeUndefined()
  })
})

describe('running a rule', () => {
  it('unconfigured: refuses with 503 naming the settings, and still logs the refusal', async () => {
    /* Consented first, so the refusal below is about the missing provider and
     * not about the marketing consent gate (MM-08): the point of this case is
     * that an unconfigured deployment refuses rather than pretending to send. */
    const customer = await insertCustomer(kit, { lastVisitDaysAgo: 900 })
    await grantMarketingSms(kit, customer)
    const rule = (await createRule({ triggerDays: 800 })).body
    const refused = await call(kit.app, 'POST', `/crm/automation/rules/${rule.id}/run`, manager)
    expect(refused.status).toBe(503)
    expect(refused.body.error.code).toBe('external_dependency_unavailable')
    expect(refused.body.error.message).toContain('MESSAGING_PROVIDER_URL')

    const runs = await call(kit.app, 'GET', `/crm/automation/runs?ruleId=${rule.id}`, manager)
    expect(runs.body.rows).toHaveLength(1)
    expect(runs.body.rows[0].status).toBe('refused_unconfigured')
    expect(runs.body.rows[0].dispatched).toBe(0)
    expect(runs.body.rows[0].matched).toBeGreaterThanOrEqual(1)
  })

  it('mock: dispatches one message per matched customer and flags the run mock', async () => {
    /* A window only these two customers can fall into. Marketing is consent
     * only (MM-08), so both are given it first — without that the run would
     * correctly message nobody, which is the subject of the suite in
     * `customer-notification-preferences.test.ts`. */
    const first = await insertCustomer(kit, { lastVisitDaysAgo: 3001 })
    const second = await insertCustomer(kit, { lastVisitDaysAgo: 3002 })
    await insertCustomer(kit, { lastVisitDaysAgo: null })
    await grantMarketingSms(kit, first)
    await grantMarketingSms(kit, second)
    const rule = (await createRule({ triggerDays: 3000 })).body
    const run = await call(kit.mockApp, 'POST', `/crm/automation/rules/${rule.id}/run`, manager)
    expect(run.status, run.raw).toBe(200)
    expect(run.body.status).toBe('sent_mock')
    expect(run.body.mock).toBe(true)
    /* A customer with no recorded visit is in nobody's inactive audience. */
    expect(run.body.matched).toBe(2)
    expect(run.body.dispatched).toBe(2)
    expect(run.raw).not.toMatch(/deliver(ed)?"/)

    const rules = await call(kit.mockApp, 'GET', '/crm/automation/rules', manager)
    const listed = rules.body.rules.find((r: { id: string }) => r.id === rule.id)
    expect(listed.lastRunStatus).toBe('sent_mock')
    expect(listed.runs).toBe(1)
    expect(rules.body.messaging.mock).toBe(true)
    expect(rules.body.scheduler).toBe(false)
  })

  it('resolves after_visit to the exact day, and service_due through vehicles', async () => {
    const visited = await insertCustomer(kit, { lastVisitDaysAgo: 2500 })
    const after = (await createRule({ trigger: 'after_visit', triggerDays: 2500 })).body
    const run = await call(kit.mockApp, 'POST', `/crm/automation/rules/${after.id}/run`, manager)
    expect(run.body.matched).toBe(1)

    await asPlatform(
      kit,
      sql`insert into vehicles (id, org_id, branch_id, plate, make_model, customer_id, last_service_at)
          values ('01JZZZZZZZZZZZZZZZZZZZZVH1', ${SEED.orgId}, ${SEED.mainBranchId}, 'TST 9001', 'Test Car', ${visited},
                  now() - interval '3600 days')`,
    )
    const due = (await createRule({ trigger: 'service_due', triggerDays: 3500 })).body
    const serviced = await call(kit.mockApp, 'POST', `/crm/automation/rules/${due.id}/run`, manager)
    expect(serviced.body.matched).toBe(1)
  })

  it('logs a birthday rule as unsupported and answers 422 — no date of birth is recorded', async () => {
    const rule = (await createRule({ trigger: 'birthday', triggerDays: null })).body
    const run = await call(kit.mockApp, 'POST', `/crm/automation/rules/${rule.id}/run`, manager)
    expect(run.status).toBe(422)
    expect(run.body.error.message).toMatch(/date of birth/)
    const runs = await call(kit.mockApp, 'GET', `/crm/automation/runs?ruleId=${rule.id}`, manager)
    expect(runs.body.rows[0].status).toBe('unsupported_trigger')
  })

  it('logs an empty audience as such, and refuses to run a disabled rule', async () => {
    const empty = (await createRule({ triggerDays: 3650, trigger: 'after_visit' })).body
    const run = await call(kit.mockApp, 'POST', `/crm/automation/rules/${empty.id}/run`, manager)
    expect(run.status).toBe(200)
    expect(run.body.status).toBe('no_audience')

    const off = (await createRule({ enabled: false })).body
    expect((await call(kit.mockApp, 'POST', `/crm/automation/rules/${off.id}/run`, manager)).status).toBe(409)
  })

  it('needs crm:e to run — an advisor may, a front-desk role holding no crm may not', async () => {
    const rule = (await createRule({ triggerDays: 3650 })).body
    const frontdesk = await kit.token('frontdesk')
    expect((await call(kit.mockApp, 'POST', `/crm/automation/rules/${rule.id}/run`, frontdesk)).status).toBe(403)
    const advisor = await kit.token('advisor')
    expect((await call(kit.mockApp, 'POST', `/crm/automation/rules/${rule.id}/run`, advisor)).status).toBe(200)
  })

  it('keeps the run log append-only in the database', async () => {
    expect(await dbFailure(asPlatform(kit, sql`update marketing_automation_runs set status = 'accepted'`))).toMatch(/append-only/)
    expect(await dbFailure(asPlatform(kit, sql`delete from marketing_automation_runs`))).toMatch(/append-only/)
  })
})
