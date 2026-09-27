/** The AI platform (BLK-013 wave 2, pack AI).
 *
 *  What is worth proving:
 *    - the provider seam refuses honestly: with no provider, every route that
 *      needs a model answers 503 `external_dependency_unavailable` and records
 *      nothing; the mock labels every response as a mock;
 *    - model settings are `aiadmin`: a Branch Manager (who may *use* the
 *      assistant) is refused them, and the API key is never returned, never
 *      audited and never stored in plain text;
 *    - the prompt library's lifecycle and versioning are the server's;
 *    - the automation engine: definitions are validated against the trigger
 *      catalog, enabled rules fire on the real write paths and record their
 *      runs, a failing rule never fails the write that triggered it;
 *    - the rule-based review flags exactly what the recorded data shows, and
 *      a thresholded check does nothing until its threshold is configured;
 *    - another organization's records are 404, never 403.
 */
import { randomBytes } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  AI_PROMPT_TRANSITIONS,
  AUTOMATION_RULE_EDITABLE,
  AUTOMATION_RULE_TRANSITIONS,
  AUTOMATION_TRIGGERS,
  aiPromptCategory,
  evaluateAutomationConditions,
  opsForFieldType,
  renderAutomationTemplate,
  type AutomationCondition,
  type RoleId,
} from '@salis/contract'
import * as APP from '../../app/src/data/ai-types'
import { buildApp } from '../src/app'
import { aiModelSettings, automationRules, conversations, crmTasks, invoices, notifications, payments } from '../src/db/schema'
import { withTenant, type Principal } from '../src/db/tenant'
import { MOCK_LABEL, mockAiProvider } from '../src/integrations/ai'
import { openSecret, secretsKeyFrom } from '../src/integrations/ai-secrets'
import { startHarness, SEED, type Harness, type TokenOverrides } from './harness'

let h: Harness
let mockApp: FastifyInstance
const SECRETS_KEY = randomBytes(32).toString('base64')

type Json = Record<string, unknown>

const OWNER: Principal = {
  userId: SEED.systemUserId,
  orgId: SEED.orgId,
  branchId: SEED.mainBranchId,
  role: 'owner',
  scope: 'all',
}

async function tok(role: RoleId, overrides: Partial<TokenOverrides> = {}) {
  return h.token(role, overrides)
}

async function otherOrgOwner() {
  return h.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
}

function call(
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  url: string,
  bearer: string,
  body?: unknown,
  app: FastifyInstance = h.app,
) {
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

async function ok(res: Awaited<ReturnType<typeof call>>, status = 200): Promise<Json> {
  expect(res.statusCode, res.body).toBe(status)
  return res.json() as Json
}

function errorCode(res: Awaited<ReturnType<typeof call>>): string {
  return (res.json() as { error: { code: string } }).error.code
}

async function conversationCount(): Promise<number> {
  const [row] = await withTenant(h.handle.db, OWNER, (tx) =>
    tx.select({ n: sql<number>`count(*)::int` }).from(conversations),
  )
  return Number(row?.n ?? 0)
}

beforeAll(async () => {
  h = await startHarness()
  mockApp = await buildApp({ db: h.handle.db, env: h.env, aiProvider: mockAiProvider, aiSecretsKey: SECRETS_KEY })
  await mockApp.ready()
}, 120_000)

afterAll(async () => {
  await mockApp?.close()
  await h?.close()
})

/* ============================================================ provider seam */

describe('the AI provider seam', () => {
  it('reports itself unconfigured, and names what is missing', async () => {
    const body = await ok(await call('GET', '/ai/status', await tok('advisor')))
    const provider = body.provider as Json
    expect(provider.configured).toBe(false)
    expect(provider.transport).toBe('unconfigured')
    expect(provider.requires).toContain('AI_TRANSPORT')
    expect((body.secretStorage as Json).configured).toBe(false)
  })

  it('refuses a chat message with 503 and records nothing', async () => {
    const before = await conversationCount()
    const res = await call('POST', '/ai/chat', await tok('manager'), { channel: 'assistant', content: 'Which parts need reordering?' })
    expect(res.statusCode, res.body).toBe(503)
    expect(errorCode(res)).toBe('external_dependency_unavailable')
    expect((res.json() as { error: { message: string } }).error.message).toMatch(/No AI provider is configured/)
    expect(await conversationCount()).toBe(before)
  })

  it('refuses the service-advisor recommendation and the damage assessment with 503', async () => {
    const owner = await tok('owner')
    const vehicles = await ok(await call('GET', '/vehicles?pageSize=1', owner))
    const vehicleId = ((vehicles.rows as Json[])[0] as Json)._id
    const rec = await call('POST', `/ai/service-advisor/vehicles/${String(vehicleId)}/recommend`, owner)
    expect(rec.statusCode, rec.body).toBe(503)

    const jobs = await ok(await call('GET', '/jobs?pageSize=1', owner))
    const jobId = ((jobs.rows as Json[])[0] as Json)._id
    const assess = await call('POST', `/ai/damage/jobs/${String(jobId)}/assess`, owner)
    expect(assess.statusCode, assess.body).toBe(503)
    expect((assess.json() as { error: { message: string } }).error.message).toMatch(/vision model/)
  })

  it('with the mock, records the exchange and labels the reply a mock in its flag and its text', async () => {
    const manager = await tok('manager')
    const first = await ok(
      await call('POST', '/ai/chat', manager, { channel: 'assistant', content: 'Summarise today' }, mockApp),
      201,
    )
    expect(first.mock).toBe(true)
    const messages = first.messages as Json[]
    expect(messages.map((m) => m.role)).toEqual(['user', 'assistant'])
    expect(messages[1]!.mock).toBe(true)
    expect(String(messages[1]!.content).startsWith(MOCK_LABEL)).toBe(true)
    const conversation = first.conversation as Json
    expect(conversation.msgs).toBe(2)
    expect(conversation.channel).toBe('assistant')

    const second = await ok(
      await call('POST', '/ai/chat', manager, { channel: 'assistant', content: 'And tomorrow?', conversationId: conversation._id }, mockApp),
      201,
    )
    expect((second.conversation as Json).msgs).toBe(4)

    const transcript = await ok(await call('GET', `/ai/conversations/${String(conversation._id)}/messages`, await tok('advisor')))
    expect((transcript.messages as Json[]).length).toBe(4)
    expect(transcript.transcriptRecorded).toBe(true)

    /* A conversation belongs to one assistant. */
    const wrong = await call(
      'POST',
      '/ai/chat',
      manager,
      { channel: 'chatbot_preview', content: 'hi', conversationId: conversation._id },
      mockApp,
    )
    expect(wrong.statusCode).toBe(422)
  })

  it('says when a conversation predates the transcript table rather than inventing one', async () => {
    const list = await ok(await call('GET', '/ai/conversations?pageSize=1&sort=createdAt:asc', await tok('owner')))
    const seeded = (list.rows as Json[])[0]!
    const body = await ok(await call('GET', `/ai/conversations/${String(seeded._id)}/messages`, await tok('owner')))
    expect(body.messages).toEqual([])
    expect(body.transcriptRecorded).toBe(false)
  })

  it('gates sending on ai:c — an advisor may read conversations but not start one', async () => {
    const res = await call('POST', '/ai/chat', await tok('advisor'), { channel: 'assistant', content: 'hello' }, mockApp)
    expect(res.statusCode).toBe(403)
    expect((await call('GET', '/ai/status', await tok('technician'))).statusCode).toBe(403)
  })

  it('keeps another organization’s conversations out: 404, not 403', async () => {
    const created = await ok(
      await call('POST', '/ai/chat', await tok('owner'), { channel: 'chatbot_assistant', content: 'private' }, mockApp),
      201,
    )
    const id = (created.conversation as Json)._id
    const res = await call('GET', `/ai/conversations/${String(id)}/messages`, await otherOrgOwner())
    expect(res.statusCode).toBe(404)
    const cont = await call(
      'POST',
      '/ai/chat',
      await otherOrgOwner(),
      { channel: 'chatbot_assistant', content: 'x', conversationId: id },
      mockApp,
    )
    expect(cont.statusCode).toBe(404)
  })
})

/* ============================================================ model settings */

describe('model settings', () => {
  it('is aiadmin: a Branch Manager, an advisor and an accountant are refused', async () => {
    for (const role of ['manager', 'advisor', 'accountant'] as RoleId[]) {
      const bearer = await tok(role)
      expect((await call('GET', '/ai/model-settings', bearer)).statusCode, role).toBe(403)
      expect((await call('PUT', '/ai/model-settings', bearer, { modelName: 'x' })).statusCode, role).toBe(403)
    }
  })

  it('starts unconfigured, with no default filled in', async () => {
    const body = await ok(await call('GET', '/ai/model-settings', await tok('owner')))
    expect(body.configured).toBe(false)
    expect(body.modelName).toBeNull()
    expect(body.temperatureHundredths).toBeNull()
    expect(body.apiKeySet).toBe(false)
  })

  it('refuses to store an API key when secret storage is not configured', async () => {
    const res = await call('PUT', '/ai/model-settings', await tok('owner'), { modelName: 'm-1', apiKey: 'sk-test-0000000000' })
    expect(res.statusCode, res.body).toBe(503)
    expect(res.body).toMatch(/AI_SECRETS_KEY/)
    const body = await ok(await call('GET', '/ai/model-settings', await tok('owner')))
    expect(body.configured).toBe(false)
  })

  it('saves settings, and rejects an unknown field and a non-https endpoint', async () => {
    const owner = await tok('owner')
    expect((await call('PUT', '/ai/model-settings', owner, { model: 'typo' })).statusCode).toBe(400)
    expect((await call('PUT', '/ai/model-settings', owner, { endpointUrl: 'http://example.com' })).statusCode).toBe(400)
    const saved = await ok(
      await call('PUT', '/ai/model-settings', owner, {
        providerName: 'Provider A',
        modelName: 'model-large',
        temperatureHundredths: 70,
        maxOutputTokens: 1024,
        systemPrompt: 'Answer about this workshop only.',
      }),
    )
    expect(saved.configured).toBe(true)
    expect(saved.temperatureHundredths).toBe(70)
    expect(saved.apiKeySet).toBe(false)
  })

  it('encrypts the API key at rest and never returns or audits it', async () => {
    const owner = await tok('owner')
    const secret = `sk-live-${randomBytes(12).toString('hex')}`
    const res = await call('PUT', '/ai/model-settings', owner, { apiKey: secret }, mockApp)
    const body = await ok(res)
    expect(body.apiKeySet).toBe(true)
    expect(res.body).not.toContain(secret)
    expect(JSON.stringify(body)).not.toMatch(/ciphertext/i)

    const read = await call('GET', '/ai/model-settings', owner, undefined, mockApp)
    expect(read.body).not.toContain(secret)
    expect((read.json() as Json).modelName).toBe('model-large')

    const [row] = await withTenant(h.handle.db, OWNER, (tx) =>
      tx.select({ c: aiModelSettings.apiKeyCiphertext }).from(aiModelSettings).limit(1),
    )
    expect(row?.c).toBeTruthy()
    expect(row?.c).not.toContain(secret)
    expect(openSecret(secretsKeyFrom(SECRETS_KEY), String(row?.c))).toBe(secret)

    const audit = (await withTenant(h.handle.db, OWNER, (tx) =>
      tx.execute(sql`select after::text as after from audit_log where entity = 'ai_model_settings'`),
    )) as unknown as { after: string }[]
    expect(audit.length).toBeGreaterThan(0)
    for (const entry of audit) {
      expect(entry.after).not.toContain(secret)
      expect(entry.after).not.toContain(String(row?.c))
    }

    const cleared = await ok(await call('PUT', '/ai/model-settings', owner, { clearApiKey: true }, mockApp))
    expect(cleared.apiKeySet).toBe(false)
  })

  it('is per organization', async () => {
    const other = await ok(await call('GET', '/ai/model-settings', await otherOrgOwner()))
    expect(other.configured).toBe(false)
  })
})

/* ============================================================ prompt library */

describe('prompt library', () => {
  const PATH = '/ai/prompts'

  it('versions a prompt: draft → published, a new version, publishing it archives the old one', async () => {
    const manager = await tok('manager')
    const v1 = await ok(
      await call('POST', PATH, manager, { title: 'Low stock check', body: 'List parts at or below reorder level.', status: 'published' }),
      201,
    )
    expect(v1.status).toBe('draft')
    expect(v1.versionNo).toBe(1)
    expect(String(v1.code)).toMatch(/^PRM-[0-9A-Z]{6}$/)
    expect(v1.publishedAt).toBeNull()

    const published = await ok(await call('PATCH', `${PATH}/${String(v1._id)}`, manager, { status: 'published' }))
    expect(published.status).toBe('published')
    expect(typeof published.publishedAt).toBe('string')

    const edit = await call('PATCH', `${PATH}/${String(v1._id)}`, manager, { body: 'changed' })
    expect(edit.statusCode).toBe(422)

    const v2 = await ok(
      await call('POST', PATH, manager, { title: 'Low stock check', body: 'List parts below reorder level, by supplier.', basedOn: v1._id }),
      201,
    )
    expect(v2.code).toBe(v1.code)
    expect(v2.versionNo).toBe(2)
    expect(v2.status).toBe('draft')

    await ok(await call('PATCH', `${PATH}/${String(v2._id)}`, manager, { status: 'published' }))
    const old = await ok(await call('GET', `${PATH}/${String(v1._id)}`, manager))
    expect(old.status).toBe('archived')
    expect(typeof old.archivedAt).toBe('string')

    const revive = await call('PATCH', `${PATH}/${String(v1._id)}`, manager, { status: 'published' })
    expect(revive.statusCode).toBe(422)
    expect(errorCode(revive)).toBe('rule_violated')
  })

  it('runs only a published prompt', async () => {
    const owner = await tok('owner')
    const draft = await ok(await call('POST', PATH, owner, { title: 'Draft', body: 'x' }), 201)
    const res = await call('POST', '/ai/chat', owner, { channel: 'assistant', content: 'go', promptId: draft._id }, mockApp)
    expect(res.statusCode).toBe(422)
  })

  it('lets an advisor read the library but not write it; keeps other organizations out', async () => {
    const advisor = await tok('advisor')
    expect((await call('GET', PATH, advisor)).statusCode).toBe(200)
    expect((await call('POST', PATH, advisor, { title: 'x', body: 'y' })).statusCode).toBe(403)
    const mine = await ok(await call('POST', PATH, await tok('owner'), { title: 'Mine', body: 'z' }), 201)
    expect((await call('GET', `${PATH}/${String(mine._id)}`, await otherOrgOwner())).statusCode).toBe(404)
    const otherList = await ok(await call('GET', PATH, await otherOrgOwner()))
    expect((otherList.rows as Json[]).length).toBe(0)
  })
})

/* ========================================================= automation rules */

describe('the automation engine', () => {
  const PATH = '/ai/automation/rules'

  it('evaluates conditions and renders templates as pure functions', () => {
    const conditions: AutomationCondition[] = [
      { field: 'priority', op: 'in', value: ['high', 'urgent'] },
      { field: 'customerName', op: 'contains', value: 'ahmed' },
    ]
    expect(evaluateAutomationConditions(conditions, { priority: 'HIGH', customerName: 'Ahmed Ali' })).toBe(true)
    expect(evaluateAutomationConditions(conditions, { priority: 'low', customerName: 'Ahmed Ali' })).toBe(false)
    expect(evaluateAutomationConditions([{ field: 'totalHalalas', op: 'gt', value: 100 }], { totalHalalas: 101 })).toBe(true)
    expect(evaluateAutomationConditions([{ field: 'totalHalalas', op: 'gt', value: 100 }], { totalHalalas: 100 })).toBe(false)
    expect(evaluateAutomationConditions([], { anything: 1 })).toBe(true)
    expect(evaluateAutomationConditions([{ field: 'code', op: 'eq', value: 'x' }], {})).toBe(false)
    expect(renderAutomationTemplate('Call {{customerName}} about {{code}}{{missing}}', { customerName: 'Sara', code: 'JC-1' })).toBe(
      'Call Sara about JC-1',
    )
  })

  it('is aiadmin: a Branch Manager cannot read or write rules', async () => {
    const manager = await tok('manager')
    expect((await call('GET', PATH, manager)).statusCode).toBe(403)
    expect((await call('GET', '/ai/automation/runs', manager)).statusCode).toBe(403)
  })

  it('validates the definition against the trigger catalog', async () => {
    const owner = await tok('owner')
    const unknownField = await call('POST', PATH, owner, {
      name: 'Bad field',
      trigger: 'job.created',
      conditions: [{ field: 'plate', op: 'eq', value: 'x' }],
      actions: [{ type: 'create_notification', title: 't', message: 'm', severity: 'info', category: 'job' }],
    })
    expect(unknownField.statusCode).toBe(400)
    const badOp = await call('POST', PATH, owner, {
      name: 'Bad op',
      trigger: 'invoice.issued',
      conditions: [{ field: 'totalHalalas', op: 'contains', value: '1' }],
      actions: [{ type: 'create_notification', title: 't', message: 'm', severity: 'info', category: 'invoice' }],
    })
    expect(badOp.statusCode).toBe(400)
    const badTemplate = await call('POST', PATH, owner, {
      name: 'Bad template',
      trigger: 'customer.created',
      actions: [{ type: 'create_crm_task', title: 'Call {{plate}}', priority: 'low' }],
    })
    expect(badTemplate.statusCode).toBe(400)
    const unknownAction = await call('POST', PATH, owner, {
      name: 'Bad action',
      trigger: 'customer.created',
      actions: [{ type: 'send_sms', text: 'hi' }],
    })
    expect(unknownAction.statusCode).toBe(400)
    const noActions = await call('POST', PATH, owner, { name: 'Nothing', trigger: 'customer.created', actions: [] })
    expect(noActions.statusCode).toBe(400)
  })

  it('fires an enabled rule on the real write path and records the run; a draft does not fire', async () => {
    const owner = await tok('owner')
    const rule = await ok(
      await call('POST', PATH, owner, {
        name: 'Urgent job follow-up',
        trigger: 'job.created',
        conditions: [{ field: 'priority', op: 'eq', value: 'urgent' }],
        actions: [
          { type: 'create_crm_task', title: 'Call {{customerName}} about {{code}}', priority: 'high', dueInDays: 1 },
          { type: 'create_notification', title: 'Urgent job {{code}}', message: '{{vehicleLabel}} needs {{service}}', severity: 'warning', category: 'job' },
        ],
        status: 'enabled',
      }),
      201,
    )
    expect(rule.status).toBe('draft')
    expect(String(rule.code)).toMatch(/^AUT-/)

    const manager = await tok('manager')
    const newJob = (priority: string) => ({
      customerName: 'Automation Customer',
      vehicleLabel: 'Toyota Camry 2021',
      service: 'maintenance',
      priority,
    })

    /* Draft: nothing fires. */
    await ok(await call('POST', '/jobs', manager, newJob('urgent')), 201)
    let runs = await ok(await call('GET', `/ai/automation/runs?filter[ruleId]=${String(rule._id)}`, owner))
    expect((runs.rows as Json[]).length).toBe(0)

    await ok(await call('PATCH', `${PATH}/${String(rule._id)}`, owner, { status: 'enabled' }))

    /* Enabled, not matching: nothing. */
    await ok(await call('POST', '/jobs', manager, newJob('low')), 201)
    runs = await ok(await call('GET', `/ai/automation/runs?filter[ruleId]=${String(rule._id)}`, owner))
    expect((runs.rows as Json[]).length).toBe(0)

    /* Enabled and matching: one run, both actions performed. */
    const job = await ok(await call('POST', '/jobs', manager, newJob('urgent')), 201)
    runs = await ok(await call('GET', `/ai/automation/runs?filter[ruleId]=${String(rule._id)}`, owner))
    const [run] = runs.rows as Json[]
    expect(run?.status).toBe('succeeded')
    expect(run?.eventRef).toBe(job.id)
    const results = run?.results as { type: string; recordId: string }[]
    expect(results.map((r) => r.type)).toEqual(['create_crm_task', 'create_notification'])

    const [task] = await withTenant(h.handle.db, OWNER, (tx) =>
      tx.select().from(crmTasks).where(eq(crmTasks.id, results[0]!.recordId)),
    )
    expect(task?.title).toBe(`Call Automation Customer about ${String(job.id)}`)
    expect(task?.type).toBe('automation')
    expect(task?.dueDate).toBeTruthy()
    const [note] = await withTenant(h.handle.db, OWNER, (tx) =>
      tx.select().from(notifications).where(eq(notifications.id, results[1]!.recordId)),
    )
    expect(note?.message).toBe('Toyota Camry 2021 needs maintenance')
    expect(note?.link).toBe(job.id)

    /* The definition cannot change while the rule is enabled. */
    const edit = await call('PATCH', `${PATH}/${String(rule._id)}`, owner, { conditions: [] })
    expect(edit.statusCode).toBe(422)
    /* Nor can it be archived straight from enabled. */
    expect((await call('PATCH', `${PATH}/${String(rule._id)}`, owner, { status: 'archived' })).statusCode).toBe(422)
    await ok(await call('PATCH', `${PATH}/${String(rule._id)}`, owner, { status: 'disabled' }))
    await ok(await call('PATCH', `${PATH}/${String(rule._id)}`, owner, { conditions: [] }))
  })

  it('fires on a job stage change with the from/to stages as fields', async () => {
    const owner = await tok('owner')
    const rule = await ok(
      await call('POST', PATH, owner, {
        name: 'Inspection started',
        trigger: 'job.stage_changed',
        conditions: [{ field: 'to', op: 'eq', value: 'inspection' }],
        actions: [{ type: 'create_notification', title: '{{code}}: {{from}} → {{to}}', message: 'Moved', severity: 'info', category: 'job' }],
      }),
      201,
    )
    await ok(await call('PATCH', `${PATH}/${String(rule._id)}`, owner, { status: 'enabled' }))
    const job = await ok(
      await call('POST', '/jobs', owner, { customerName: 'Stage Customer', vehicleLabel: 'Kia K5', service: 'repair' }),
      201,
    )
    await ok(await call('POST', `/jobs/${String(job._id)}/transition`, owner, { to: 'inspection' }))
    const runs = await ok(await call('GET', `/ai/automation/runs?filter[ruleId]=${String(rule._id)}`, owner))
    const [run] = runs.rows as Json[]
    expect(run?.status).toBe('succeeded')
    expect((run?.eventFields as Json).from).toBe('checkin')
    expect((run?.eventFields as Json).to).toBe('inspection')
  })

  it('records a failed run and never fails the triggering write', async () => {
    const owner = await tok('owner')
    const rule = await ok(
      await call('POST', PATH, owner, {
        name: 'Will be corrupted',
        trigger: 'customer.created',
        actions: [{ type: 'create_crm_task', title: 'Welcome {{name}}', priority: 'low' }],
      }),
      201,
    )
    await ok(await call('PATCH', `${PATH}/${String(rule._id)}`, owner, { status: 'enabled' }))
    /* A definition that no longer fits the catalog — written behind the
     * writer's back — must fail visibly rather than half-run. */
    await withTenant(h.handle.db, OWNER, (tx) =>
      tx
        .update(automationRules)
        .set({ actions: [{ type: 'create_crm_task', title: 'Hi {{plate}}', priority: 'low' }] })
        .where(eq(automationRules.id, String(rule._id))),
    )
    const customer = await call('POST', '/customers', owner, { name: 'Engine Failure Customer', phone: '+966 55 999 0001' })
    expect(customer.statusCode, customer.body).toBe(201)
    const runs = await ok(await call('GET', `/ai/automation/runs?filter[ruleId]=${String(rule._id)}`, owner))
    const [run] = runs.rows as Json[]
    expect(run?.status).toBe('failed')
    expect(String(run?.error)).toMatch(/plate/)
    expect(run?.results).toEqual([])
  })

  it('keeps rules per organization: another org’s events do not fire them, and their rules are 404', async () => {
    const owner = await tok('owner')
    const rule = await ok(
      await call('POST', PATH, owner, {
        name: 'Org A only',
        trigger: 'customer.created',
        actions: [{ type: 'create_notification', title: 'New {{name}}', message: 'x', severity: 'info', category: 'system' }],
      }),
      201,
    )
    await ok(await call('PATCH', `${PATH}/${String(rule._id)}`, owner, { status: 'enabled' }))
    const other = await otherOrgOwner()
    expect((await call('GET', `${PATH}/${String(rule._id)}`, other)).statusCode).toBe(404)
    expect((await call('PATCH', `${PATH}/${String(rule._id)}`, other, { status: 'disabled' })).statusCode).toBe(404)
    await ok(await call('POST', '/customers', other, { name: 'Other Org Customer', phone: '+966 55 999 0002' }), 201)
    const runs = await ok(await call('GET', `/ai/automation/runs?filter[ruleId]=${String(rule._id)}`, owner))
    expect((runs.rows as Json[]).length).toBe(0)
  })

  it('serves the overview to ai:v holders, with counts and the recent runs', async () => {
    const body = await ok(await call('GET', '/ai/automation/summary', await tok('manager')))
    const rules = body.rules as Json
    expect(Number(rules.total)).toBeGreaterThanOrEqual(4)
    expect(Number(rules.enabled)).toBeGreaterThanOrEqual(1)
    const runs = body.runs as Json
    expect(Number(runs.failed)).toBeGreaterThanOrEqual(1)
    expect(Array.isArray(body.recent)).toBe(true)
    expect((await call('GET', '/ai/automation/summary', await tok('technician'))).statusCode).toBe(403)
  })
})

/* ============================================================ rule-based review */

describe('rule-based transaction review', () => {
  const invoiceId = ulid()
  const cancelledId = ulid()

  beforeAll(async () => {
    await withTenant(h.handle.db, OWNER, async (tx) => {
      await tx.insert(invoices).values([
        {
          id: invoiceId,
          orgId: SEED.orgId,
          branchId: SEED.mainBranchId,
          code: 'INV-AI-0001',
          customerName: 'Review Customer',
          dueDate: '2026-09-30',
          status: 'paid',
          subtotalHalalas: 100_000,
          discountHalalas: 30_000,
          taxHalalas: 10_500,
          totalHalalas: 80_500,
          paidHalalas: 90_000,
        },
        {
          id: cancelledId,
          orgId: SEED.orgId,
          branchId: SEED.mainBranchId,
          code: 'INV-AI-0002',
          customerName: 'Review Customer',
          dueDate: '2026-09-30',
          status: 'cancelled',
          subtotalHalalas: 10_000,
          totalHalalas: 11_500,
        },
      ])
      await tx.insert(payments).values([
        { id: ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId, invoiceId, paidOn: '2026-09-01', method: 'Cash', reference: 'DUP-REF-9', amountHalalas: 60_000 },
        { id: ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId, invoiceId, paidOn: '2026-09-02', method: 'Mada', reference: ' dup-ref-9 ', amountHalalas: 30_000 },
        { id: ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId, invoiceId: cancelledId, paidOn: '2026-09-03', method: 'Visa', reference: 'UNIQ-1', amountHalalas: 5_000 },
      ])
    })
  })

  it('flags what the recorded data shows, labelled rule-based, not ML', async () => {
    const body = await ok(await call('GET', '/ai/fraud/review', await tok('accountant')))
    expect(body.method).toBe('rule_based')
    expect(body.machineLearning).toBe(false)
    const checks = Object.fromEntries((body.checks as Json[]).map((c) => [c.id, c]))

    const dup = (checks.duplicate_payment_reference!.flags as Json[]).find((f) => String(f.reference).toLowerCase() === 'dup-ref-9')
    expect(dup?.payments).toBe(2)
    expect(dup?.amountHalalas).toBe(90_000)

    const over = (checks.payments_exceed_invoice!.flags as Json[]).find((f) => f.invoiceCode === 'INV-AI-0001')
    expect(over?.excessHalalas).toBe(9_500)

    const cancelled = (checks.payment_on_cancelled_invoice!.flags as Json[]).find((f) => f.invoiceCode === 'INV-AI-0002')
    expect(cancelled?.paidHalalas).toBe(5_000)

    /* Unconfigured thresholds: no check runs, no flag appears. */
    expect(checks.discount_above_threshold!.configured).toBe(false)
    expect(checks.discount_above_threshold!.flags).toEqual([])
    expect(checks.discount_above_threshold!.decision).toBe('D-180')
    expect(checks.cash_payment_above_threshold!.configured).toBe(false)
    expect((body.notCheckable as Json[]).map((n) => n.id)).toContain('refund_above_invoice')
  })

  it('runs the thresholded checks once configured', async () => {
    const owner = await tok('owner')
    await ok(await call('PUT', '/org-decisions/fraud.discountReviewBps', owner, { value: 2500 }))
    await ok(await call('PUT', '/org-decisions/fraud.cashPaymentReviewHalalas', owner, { value: 50_000 }))
    const body = await ok(await call('GET', '/ai/fraud/review', owner))
    const checks = Object.fromEntries((body.checks as Json[]).map((c) => [c.id, c]))
    const discount = (checks.discount_above_threshold!.flags as Json[]).find((f) => f.invoiceCode === 'INV-AI-0001')
    expect(discount?.discountHalalas).toBe(30_000)
    expect(checks.discount_above_threshold!.thresholdBps).toBe(2500)
    const cash = (checks.cash_payment_above_threshold!.flags as Json[]).find((f) => f.invoiceCode === 'INV-AI-0001')
    expect(cash?.amountHalalas).toBe(60_000)
  })

  it('is refused to a role without invoice and payment view, and a Branch Manager cannot set the thresholds', async () => {
    expect((await call('GET', '/ai/fraud/review', await tok('technician'))).statusCode).toBe(403)
    const set = await call('PUT', '/org-decisions/fraud.discountReviewBps', await tok('manager'), { value: 1000 })
    expect(set.statusCode).toBe(403)
  })

  it('shows another organization none of these flags', async () => {
    const body = await ok(await call('GET', '/ai/fraud/review', await otherOrgOwner()))
    const checks = body.checks as Json[]
    for (const check of checks) {
      expect(JSON.stringify(check.flags)).not.toContain('INV-AI-000')
    }
  })
})

/* ============================================= service advisor and damage */

describe('recorded context, separate from any AI output', () => {
  it('serves a vehicle’s recorded history and says service due is unconfigured until D-050 is set', async () => {
    const owner = await tok('owner')
    const vehicles = await ok(await call('GET', '/vehicles?pageSize=1', owner))
    const vehicle = (vehicles.rows as Json[])[0]!
    const body = await ok(await call('GET', `/ai/service-advisor/vehicles/${String(vehicle._id)}`, await tok('advisor')))
    expect((body.vehicle as Json).plate).toBe(vehicle.plate)
    expect(Array.isArray(body.jobs)).toBe(true)
    const due = body.serviceDue as Json
    expect(due.decision).toBe('D-050')
    if (!due.intervalConfigured) expect(due.dueDate).toBeNull()

    expect((await call('GET', `/ai/service-advisor/vehicles/${String(vehicle._id)}`, await otherOrgOwner())).statusCode).toBe(404)
  })

  it('serves a job’s recorded findings; the mock assessment is labelled', async () => {
    const owner = await tok('owner')
    const jobs = await ok(await call('GET', '/jobs?pageSize=1', owner))
    const job = (jobs.rows as Json[])[0]!
    const context = await ok(await call('GET', `/ai/damage/jobs/${String(job._id)}`, owner))
    expect((context.job as Json).code).toBe(job.id)
    expect(Array.isArray(context.findings)).toBe(true)

    const mock = await ok(await call('POST', `/ai/damage/jobs/${String(job._id)}/assess`, owner, undefined, mockApp))
    expect(mock.mock).toBe(true)
    expect(String(mock.assessment).startsWith(MOCK_LABEL)).toBe(true)

    expect((await call('GET', `/ai/damage/jobs/${String(job._id)}`, await otherOrgOwner())).statusCode).toBe(404)
    expect((await call('GET', `/ai/damage/jobs/${String(job._id)}`, await tok('hr'))).statusCode).toBe(403)
  })
})

/* ===================================================== app transcription */

describe('the app’s transcribed catalogs match the contract', () => {
  it('trigger catalog, operators and both transition tables', () => {
    expect(APP.AUTOMATION_TRIGGERS).toEqual(AUTOMATION_TRIGGERS)
    expect(APP.AUTOMATION_RULE_TRANSITIONS).toEqual(AUTOMATION_RULE_TRANSITIONS)
    expect(APP.AI_PROMPT_TRANSITIONS).toEqual(AI_PROMPT_TRANSITIONS)
    expect(APP.AUTOMATION_RULE_EDITABLE).toEqual(AUTOMATION_RULE_EDITABLE)
    expect(APP.OPS_BY_TYPE.string).toEqual(opsForFieldType('string'))
    expect(APP.OPS_BY_TYPE.number).toEqual(opsForFieldType('number'))
    expect([...APP.AI_PROMPT_CATEGORIES]).toEqual(aiPromptCategory.options)
  })
})

/* ============================================================= RLS fences */

describe('the new tables are fenced for the portal personas', () => {
  it('carries r_self and r_external on every new table', async () => {
    const found = (await withTenant(h.handle.db, OWNER, (tx) =>
      tx.execute(sql`
        select c.relname as t, array_agg(p.polname order by p.polname) as policies
        from pg_class c join pg_policy p on p.polrelid = c.oid
        where c.relname in ('ai_prompts','automation_rules','automation_runs','ai_model_settings','ai_messages')
        group by c.relname`),
    )) as unknown as { t: string; policies: string[] }[]
    expect(found).toHaveLength(5)
    for (const row of found) {
      expect(row.policies, row.t).toEqual(expect.arrayContaining(['p_tenant', 'r_branch', 'r_external', 'r_self']))
    }
  })

  it('refuses a portal customer every AI route', async () => {
    const customer = await tok('customer')
    for (const url of ['/ai/status', '/ai/prompts', '/ai/automation/summary', '/ai/model-settings']) {
      expect((await call('GET', url, customer)).statusCode, url).toBe(403)
    }
  })
})

