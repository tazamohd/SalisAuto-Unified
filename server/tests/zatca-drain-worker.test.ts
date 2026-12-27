/** WF13 (ZATCA-5): a document left unsent by a stopped API is sent by the next
 *  one, with no new invoice and nobody pressing anything.
 *
 *  Everything runs against PostgreSQL and the local Fatoora mock over HTTP. */
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { buildApp } from '../src/app'
import type { IntegrationConfig } from '../src/integrations/config'
import { loadIntegrationConfig } from '../src/integrations/config'
import { runZatcaDrainTick, startZatcaDrainScheduler } from '../src/jobs/zatca-drain'
import type { FatooraClient } from '../src/zatca/fatoora'
import { MockFatoora } from '../src/zatca/mock/fatoora'
import { ZatcaService } from '../src/zatca/service'
import { startHarness, type Harness } from './harness'
import { ORG_A, ORG_B, issueInvoice, mockConfig, onboard, queueRow, rows } from './zatca/onboarded'

let harness: Harness
let config: IntegrationConfig
let port = 0
const mock = new MockFatoora()
const FAST = { firstRunMs: 30, everyMs: 150 }

beforeAll(async () => {
  const base = await mock.start()
  port = Number(new URL(base).port)
  config = mockConfig(base)
  harness = await startHarness({ integrationConfig: config })
  await onboard(harness, ORG_A)
  await onboard(harness, ORG_B)
}, 120_000)

afterAll(async () => {
  await harness?.app.close()
  await harness?.close()
  await mock.stop()
})

/** The backoff has run out: due now, in place of waiting for it. */
const makeDue = (invoiceId: string) =>
  rows(harness, sql`update zatca_submissions set next_attempt_at = now() where document_id = ${invoiceId} and status = 'pending'`)

/** Issues an invoice while ZATCA's stand-in is down, so it is left pending. */
async function issueWhileDown(org: typeof ORG_A) {
  await mock.stop()
  const invoice = await issueInvoice(harness, org)
  await vi.waitFor(async () => expect(await queueRow(harness, invoice.id)).toMatchObject({ status: 'pending', attempts: 1 }), {
    timeout: 10_000,
  })
  /* The attempt is counted when the row is claimed; its answer follows. */
  await vi.waitFor(async () => {
    const [row] = await rows<{ last_error: string | null }>(
      harness,
      sql`select last_error from zatca_submissions where document_id = ${invoice.id}`,
    )
    expect(row!.last_error).toBeTruthy()
  })
  return invoice
}

const sentOk = async (invoiceId: string) => {
  const { zatca_uuid } = await queueRow(harness, invoiceId)
  return mock.submissions.filter((s) => s.uuid === zatca_uuid && s.httpStatus === 200).length
}

/** A second API process's service on the same database. */
const freshService = (client?: FatooraClient) => new ZatcaService(config, harness.handle.db, null, client)

describe('after a restart', () => {
  it('a fresh API sends what the stopped one left, once the authority answers again', async () => {
    const invoice = await issueWhileDown(ORG_A)
    /* The API stops: its in-memory retry timer goes with it. */
    await harness.app.close()

    const fresh = await buildApp({
      db: harness.handle.db,
      env: harness.env,
      integrationConfig: config,
      zatcaDrainTiming: FAST,
    })
    try {
      await fresh.ready()
      await makeDue(invoice.id)
      await vi.waitFor(async () => expect((await queueRow(harness, invoice.id)).attempts).toBeGreaterThanOrEqual(2), {
        timeout: 10_000,
      })
      expect((await queueRow(harness, invoice.id)).status).toBe('pending')

      await mock.start(port)
      await makeDue(invoice.id)
      await vi.waitFor(
        async () => expect(await queueRow(harness, invoice.id)).toMatchObject({ status: 'done', zatca_status: 'reported' }),
        { timeout: 10_000 },
      )
      expect(await sentOk(invoice.id)).toBe(1)
    } finally {
      await fresh.close()
    }

    /* The suite's own API, back for the tests below. */
    harness.app = await buildApp({
      db: harness.handle.db,
      env: harness.env,
      integrationConfig: config,
      zatcaDrainTiming: { firstRunMs: 86_400_000, everyMs: 86_400_000 },
    })
    await harness.app.ready()
  }, 60_000)
})

describe('one pass', () => {
  it('two workers at once send a document once', async () => {
    const invoice = await issueWhileDown(ORG_A)
    await mock.start(port)
    await makeDue(invoice.id)
    const [one, two] = [freshService(), freshService()]
    const results = await Promise.all([
      runZatcaDrainTick({ db: harness.handle.db, zatca: one }),
      runZatcaDrainTick({ db: harness.handle.db, zatca: two }),
    ])
    expect(results[0].settled + results[1].settled).toBe(1)
    expect(results[0].failures + results[1].failures).toBe(0)
    expect(await queueRow(harness, invoice.id)).toMatchObject({ status: 'done', attempts: 2 })
    expect(await sentOk(invoice.id)).toBe(1)
  }, 30_000)

  it('holds no transaction open while it waits for the authority', async () => {
    const invoice = await issueWhileDown(ORG_A)
    await makeDue(invoice.id)
    const open: number[] = []
    const answer = async () => {
      const [row] = await rows<{ n: number }>(
        harness,
        sql`select count(*)::int as n from pg_stat_activity
             where datname = current_database() and state like 'idle in transaction%'`,
      )
      open.push(row!.n)
      return { outcome: 'accepted' as const, httpStatus: 200, status: 'REPORTED', warnings: [], errors: [], clearedXml: null }
    }
    const client = { reporting: answer, clearance: answer } as unknown as FatooraClient
    const result = await runZatcaDrainTick({ db: harness.handle.db, zatca: freshService(client) })
    expect(result).toMatchObject({ settled: 1, failures: 0 })
    expect(open).toEqual([0])
    await mock.start(port)
  }, 30_000)

  it('an organization that fails does not stop the next', async () => {
    const broken = await issueWhileDown(ORG_A)
    const healthy = await issueWhileDown(ORG_B)
    await mock.start(port)
    await makeDue(broken.id)
    await makeDue(healthy.id)
    /* A sealed secret this deployment's key no longer opens. The broken one
     * is the more urgent, so it is met first. */
    const [unit] = await rows<{ id: string; sealed: string }>(
      harness,
      sql`select id, production_secret_sealed as sealed from zatca_egs_units where org_id = ${ORG_A.orgId} and status = 'active'`,
    )
    await rows(harness, sql`update zatca_egs_units set production_secret_sealed = 'v1:broken' where id = ${unit!.id}`)
    await rows(harness, sql`update zatca_submissions set deadline_at = deadline_at - interval '1 hour' where document_id = ${broken.id}`)
    try {
      const error = vi.fn()
      const result = await runZatcaDrainTick({ db: harness.handle.db, zatca: freshService(), log: { error, info: vi.fn() } })
      expect(result).toEqual({ tenants: 2, settled: 1, retried: 0, failures: 1 })
      expect(error).toHaveBeenCalledWith(expect.objectContaining({ orgId: ORG_A.orgId }), expect.any(String))
      expect(await queueRow(harness, broken.id)).toMatchObject({ status: 'pending' })
      expect(await queueRow(harness, healthy.id)).toMatchObject({ status: 'done', zatca_status: 'reported' })
    } finally {
      await rows(harness, sql`update zatca_egs_units set production_secret_sealed = ${unit!.sealed} where id = ${unit!.id}`)
    }
    await runZatcaDrainTick({ db: harness.handle.db, zatca: freshService() })
    expect(await queueRow(harness, broken.id)).toMatchObject({ status: 'done' })
  }, 30_000)
})

describe('when it does not run', () => {
  it('starts nothing while the mode is off, whatever is waiting', async () => {
    const invoice = await issueWhileDown(ORG_A)
    await mock.start(port)
    await makeDue(invoice.id)
    const off = loadIntegrationConfig({ ...process.env, ZATCA_MODE: 'off' })
    const service = new ZatcaService(off, harness.handle.db, null)
    expect(startZatcaDrainScheduler({ db: harness.handle.db, zatca: service }, FAST)).toBeNull()

    const app = await buildApp({ db: harness.handle.db, env: harness.env, integrationConfig: off, zatcaDrainTiming: FAST })
    try {
      await app.ready()
      await new Promise((resolve) => setTimeout(resolve, 600))
      expect(await queueRow(harness, invoice.id)).toMatchObject({ status: 'pending', attempts: 1 })
    } finally {
      await app.close()
    }
  }, 30_000)

  it('starts nothing without the key, and says which setting is missing', () => {
    const keyless = loadIntegrationConfig({ ...process.env, ZATCA_MODE: 'mock', ZATCA_API_BASE: 'http://127.0.0.1:9', ZATCA_KEY_ENCRYPTION_KEY: '' })
    const error = vi.fn()
    const zatca = new ZatcaService(keyless, harness.handle.db, null)
    expect(startZatcaDrainScheduler({ db: harness.handle.db, zatca, log: { error, info: vi.fn() } }, FAST)).toBeNull()
    expect(error).toHaveBeenCalledWith({ mode: 'mock', missing: ['ZATCA_KEY_ENCRYPTION_KEY'] }, expect.any(String))
  })

  it('stops with the API: a pass in flight finishes, and no other begins', async () => {
    let calls = 0
    let release = (): void => undefined
    const drain = vi.fn(async () => {
      calls += 1
      await new Promise<void>((resolve) => {
        release = resolve
      })
      return []
    })
    const worker = startZatcaDrainScheduler(
      { db: harness.handle.db, zatca: { configured: true, drain } as unknown as ZatcaService },
      { firstRunMs: 5, everyMs: 20 },
    )!
    /* The invoice of the test above is still due. */
    await vi.waitFor(() => expect(calls).toBe(1))
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(calls).toBe(1)

    let stopped = false
    const stopping = worker.stop().then(() => {
      stopped = true
    })
    await new Promise((resolve) => setTimeout(resolve, 30))
    expect(stopped).toBe(false)
    release()
    await stopping
    await new Promise((resolve) => setTimeout(resolve, 80))
    expect(calls).toBe(1)
  })
})
