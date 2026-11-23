/** The AI platform's governance gates (AI1): default OFF, consent before on,
 *  503 with no key, a token budget, versioned AR/EN templates, and every
 *  output stored with its template id and model and labelled AI-generated.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { unconfiguredModelClient } from '../src/ai/model-client'
import { MockModel, reply, testAiConfig } from './ai-mock-model'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
const model = new MockModel()
let owner: string
let advisor: string
let technician: string
let unconfigured: FastifyInstance

function call(app: FastifyInstance, method: string, url: string, bearer: string, body?: unknown) {
  return app.inject({
    method: method as 'GET',
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}
const api = (method: string, url: string, bearer: string, body?: unknown) => call(harness.app, method, url, bearer, body)

const CONSENT = { enabled: true, pdplOptIn: true, subProcessorAcknowledged: true }

async function thread(bearer = owner, locale: 'en' | 'ar' = 'en'): Promise<string> {
  return (await api('POST', '/ai/assistant/threads', bearer, { locale })).json().id as string
}

beforeAll(async () => {
  harness = await startHarness({ modelClient: model, aiConfig: testAiConfig })
  owner = await harness.token('owner', { sub: '01JAAAAAAAAAAAAAAAAAAAOWN1' })
  advisor = await harness.token('advisor', { sub: '01JAAAAAAAAAAAAAAAAAAAADV1' })
  technician = await harness.token('technician', { sub: SEED.techUserId })
  /* A second app over the same database with no provider key at all. */
  unconfigured = await buildApp({
    db: harness.handle.db,
    env: harness.env,
    modelClient: unconfiguredModelClient,
    aiConfig: { ...testAiConfig, apiKey: '', providerConfigured: false },
  })
  await unconfigured.ready()
})

afterAll(async () => {
  await unconfigured?.close()
  await harness?.close()
})

beforeEach(() => model.reset())

describe('default OFF and consent', () => {
  it('reads as off, with the configured sub-processor named, before anyone touches it', async () => {
    const response = await api('GET', '/ai/settings', owner)
    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      enabled: false,
      pdplOptIn: false,
      consentAt: null,
      subProcessor: 'Anthropic, PBC',
      subProcessorRegion: 'United States',
      model: 'claude-opus-5',
      automationEnabled: false,
      providerConfigured: true,
    })
  })

  it('refuses a model call while the org has AI off', async () => {
    const id = await thread()
    const response = await api('POST', `/ai/assistant/threads/${id}/messages`, owner, { content: 'hello' })
    expect(response.statusCode).toBe(422)
    expect(response.json().error.code).toBe('rule_violated')
    expect(model.requests).toHaveLength(0)
  })

  it('refuses to turn AI on without the PDPL opt-in and sub-processor acknowledgement', async () => {
    for (const body of [{ enabled: true }, { enabled: true, pdplOptIn: true }, { enabled: true, subProcessorAcknowledged: true }]) {
      expect((await api('PUT', '/ai/settings', owner, body)).statusCode).toBe(400)
    }
  })

  it('records who consented, when, and to which sub-processor', async () => {
    const response = await api('PUT', '/ai/settings', owner, CONSENT)
    expect(response.statusCode).toBe(200)
    const settings = response.json()
    expect(settings).toMatchObject({ enabled: true, pdplOptIn: true, consentBy: '01JAAAAAAAAAAAAAAAAAAAOWN1', subProcessor: 'Anthropic, PBC' })
    expect(settings.consentAt).toEqual(expect.any(String))
  })

  it('keeps the original consent record when an org that is already on saves again', async () => {
    const first = (await api('GET', '/ai/settings', owner)).json()
    const again = await api('PUT', '/ai/settings', owner, { ...CONSENT, monthlyTokenBudget: 300_000 })
    expect(again.json()).toMatchObject({ consentAt: first.consentAt, consentBy: first.consentBy, monthlyTokenBudget: 300_000 })
  })

  it('lets only aiadmin change the settings', async () => {
    expect((await api('PUT', '/ai/settings', advisor, CONSENT)).statusCode).toBe(403)
    expect((await api('GET', '/ai/settings', technician)).statusCode).toBe(403)
  })
})

describe('honest unavailability', () => {
  it('answers 503 on every model call when no key is configured, whatever the org says', async () => {
    const created = await call(unconfigured, 'POST', '/ai/assistant/threads', owner, { locale: 'en' })
    const id = created.json().id as string
    const message = await call(unconfigured, 'POST', `/ai/assistant/threads/${id}/messages`, owner, { content: 'hi' })
    expect(message.statusCode).toBe(503)
    expect(message.json().error.code).toBe('external_dependency_unavailable')
    const explain = await call(unconfigured, 'POST', '/ai/explain', owner, { kind: 'inventory', result: { rows: [] } })
    expect(explain.statusCode).toBe(503)
    const settings = await call(unconfigured, 'GET', '/ai/settings', owner)
    expect(settings.json().providerConfigured).toBe(false)
  })

  it('keeps the deterministic recommenders working with no key', async () => {
    const response = await call(unconfigured, 'GET', '/ai/predict/inventory', owner)
    expect(response.statusCode).toBe(200)
    expect(response.json().rows.length).toBeGreaterThan(0)
  })
})

describe('outputs, labels and templates', () => {
  it('stores each reply with its template id, model and an AI-generated label', async () => {
    model.queue(reply('Your busiest bay is Bay 2.'))
    const id = await thread()
    const response = await api('POST', `/ai/assistant/threads/${id}/messages`, owner, { content: 'Which bay is busiest?' })
    expect(response.statusCode).toBe(200)
    const outputs = (await api('GET', '/ai/outputs', owner)).json().data
    expect(outputs[0]).toMatchObject({
      surface: 'assistant',
      subjectRef: id,
      templateId: 'builtin/assistant.system/en/v1',
      model: 'claude-opus-5',
      locale: 'en',
      content: 'Your busiest bay is Bay 2.',
      aiGenerated: true,
      inputTokens: 100,
      outputTokens: 50,
    })
  })

  it('uses the Arabic template for an Arabic conversation', async () => {
    model.queue(reply('مرحباً'))
    const id = await thread(owner, 'ar')
    await api('POST', `/ai/assistant/threads/${id}/messages`, owner, { content: 'مرحبا' })
    expect(model.requests[0]?.system).toMatch(/أنت مساعد ورشة/)
    const detail = (await api('GET', `/ai/assistant/threads/${id}`, owner)).json()
    expect(detail.messages[1].templateId).toBe('builtin/assistant.system/ar/v1')
  })

  it('versions org templates instead of editing them, and flags the active one', async () => {
    const first = await api('POST', '/ai/templates', owner, {
      templateKey: 'explain.recommendation',
      locale: 'ar',
      title: 'شرح مختصر',
      body: 'اشرح النتيجة في جملتين.',
    })
    const second = await api('POST', '/ai/templates', owner, {
      templateKey: 'explain.recommendation',
      locale: 'ar',
      title: 'شرح أقصر',
      body: 'اشرح النتيجة في جملة واحدة.',
    })
    expect(first.json()).toMatchObject({ version: 2, builtin: false })
    expect(second.json()).toMatchObject({ version: 3, active: true })
    const all = (await api('GET', '/ai/templates', owner)).json().data as { id: string; active: boolean; templateKey: string; locale: string }[]
    const slot = all.filter((t) => t.templateKey === 'explain.recommendation' && t.locale === 'ar')
    expect(slot.filter((t) => t.active).map((t) => t.id)).toEqual([second.json().id])
    expect(all.filter((t) => t.templateKey === 'explain.recommendation' && t.locale === 'en' && t.active)).toHaveLength(1)
  })

  it('explains a computed result without tools, and stores the explanation labelled', async () => {
    model.queue(reply('Brake pads are short because usage outpaced stock.'))
    const response = await api('POST', '/ai/explain', owner, {
      kind: 'inventory',
      locale: 'en',
      result: { rows: [{ sku: 'BP-01', daysOfCover: 2 }] },
    })
    expect(response.statusCode).toBe(201)
    expect(response.json()).toMatchObject({ surface: 'explain', templateId: 'builtin/explain.recommendation/en/v1', aiGenerated: true })
    expect(model.requests[0]?.tools).toBeUndefined()
    expect(model.requests[0]?.messages[0]?.content).toMatch(/BP-01/)
  })
})

describe('token budget', () => {
  it('refuses once the monthly budget is spent', async () => {
    const used = (await api('GET', '/ai/settings', owner)).json().tokensUsedThisMonth as number
    await api('PUT', '/ai/settings', owner, { ...CONSENT, monthlyTokenBudget: used + 100 })
    model.queue(reply('ok', { input: 90, output: 60 }))
    const id = await thread()
    expect((await api('POST', `/ai/assistant/threads/${id}/messages`, owner, { content: 'one' })).statusCode).toBe(200)
    const refused = await api('POST', `/ai/assistant/threads/${id}/messages`, owner, { content: 'two' })
    expect(refused.statusCode).toBe(429)
    expect(model.requests).toHaveLength(1)
    await api('PUT', '/ai/settings', owner, { ...CONSENT, monthlyTokenBudget: 10_000_000 })
  })
})

describe('scope of the settings and the budget', () => {
  it('never lets a platform-scoped superadmin read or change another tenant’s AI settings', async () => {
    const neighbour = await harness.token('owner', { sub: '01JBBBBBBBBBBBBBBBBBBBOWN2', orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect((await api('PUT', '/ai/settings', neighbour, { ...CONSENT, monthlyTokenBudget: 777_777 })).statusCode).toBe(200)
    const superadmin = await harness.token('superadmin', { sub: '01JAAAAAAAAAAAAAAAAAAASUP1' })
    const seen = (await api('GET', '/ai/settings', superadmin)).json()
    expect(seen.monthlyTokenBudget).not.toBe(777_777)
    expect(seen.consentBy).not.toBe('01JBBBBBBBBBBBBBBBBBBBOWN2')
    await api('PUT', '/ai/settings', superadmin, { enabled: false })
    const theirs = (await api('GET', '/ai/settings', neighbour)).json()
    expect(theirs).toMatchObject({ enabled: true, monthlyTokenBudget: 777_777, consentBy: '01JBBBBBBBBBBBBBBBBBBBOWN2' })
    /* Put this org back on for the tests that follow. */
    await api('PUT', '/ai/settings', owner, CONSENT)
  })

  it('counts the whole organization’s spend against the budget, whichever branch spent it', async () => {
    const used = (await api('GET', '/ai/settings', owner)).json().tokensUsedThisMonth as number
    await api('PUT', '/ai/settings', owner, { ...CONSENT, monthlyTokenBudget: used + 200 })
    const otherBranch = await harness.token('advisor', { sub: '01JAAAAAAAAAAAAAAAAAAAADV2', branchId: SEED.secondBranchId })
    const mainBranch = await harness.token('advisor', { sub: '01JAAAAAAAAAAAAAAAAAAAADV3', branchId: SEED.mainBranchId })
    model.queue(reply('spent in branch two', { input: 150, output: 100 }))
    const id = await thread(otherBranch)
    expect((await api('POST', `/ai/assistant/threads/${id}/messages`, otherBranch, { content: 'x' })).statusCode).toBe(200)
    /* A main-branch user sees the other branch's spend and is refused. */
    expect((await api('GET', '/ai/settings', mainBranch)).json().tokensUsedThisMonth).toBe(used + 250)
    const refused = await api('POST', '/ai/explain', mainBranch, { kind: 'inventory', result: { rows: [] } })
    expect(refused.statusCode).toBe(429)
    await api('PUT', '/ai/settings', owner, { ...CONSENT, monthlyTokenBudget: 10_000_000 })
  })
})

describe('who may use it', () => {
  it('lets an advisor (ai:v) converse, and keeps each conversation private to its author', async () => {
    model.queue(reply('Hello advisor.'))
    const id = await thread(advisor)
    expect((await api('POST', `/ai/assistant/threads/${id}/messages`, advisor, { content: 'hi' })).statusCode).toBe(200)
    /* The owner of the same org still cannot read another person's thread. */
    expect((await api('GET', `/ai/assistant/threads/${id}`, owner)).statusCode).toBe(404)
  })

  it('lets an advisor read the prompt catalogue but not the prompt bodies, and not author one', async () => {
    const listed = await api('GET', '/ai/templates', advisor)
    expect(listed.statusCode).toBe(200)
    /* L5 (P0-4): the catalogue — keys, titles, versions, badges — is readable
     *  by every role that may use AI; the prompt BODY reaches only a role
     *  holding `aiadmin:v`. The row without it must be complete otherwise. */
    const rows = (listed.json() as { data: { body?: string; title?: string; version?: number }[] }).data
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      expect(row.body, 'no prompt body for a non-aiadmin role').toBeUndefined()
      expect(row.title).toBeTruthy()
      expect(typeof row.version).toBe('number')
    }
    /* The owner, who holds aiadmin:v, still reads the full text. */
    const ownerRows = ((await api('GET', '/ai/templates', owner)).json() as { data: { body?: string }[] }).data
    expect(ownerRows.length).toBeGreaterThan(0)
    for (const row of ownerRows) expect(typeof row.body).toBe('string')
    const created = await api('POST', '/ai/templates', advisor, {
      templateKey: 'assistant.system',
      locale: 'en',
      title: 'Mine',
      body: 'Be brief.',
    })
    expect(created.statusCode).toBe(403)
    expect((await api('GET', '/ai/outputs', advisor)).statusCode).toBe(403)
  })

  it('refuses a technician, who holds no ai grant', async () => {
    expect((await api('POST', '/ai/assistant/threads', technician, { locale: 'en' })).statusCode).toBe(403)
  })

  it('withdraws consent when AI is turned off', async () => {
    const off = await api('PUT', '/ai/settings', owner, { enabled: false })
    expect(off.json()).toMatchObject({ enabled: false, pdplOptIn: false, consentAt: null })
    const id = await thread()
    expect((await api('POST', `/ai/assistant/threads/${id}/messages`, owner, { content: 'hi' })).statusCode).toBe(422)
  })
})
