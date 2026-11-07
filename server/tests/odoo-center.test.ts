/** The Odoo integration, end to end through the Integration Center routes —
 *  the first tenant-scoped adapter, so this file is also the first proof of
 *  the Center's own credential path being *used*: sealed on PUT, opened only
 *  for the adapter, and never echoed anywhere a person reads.
 *
 *  The "Odoo server" is a fake inside this file (the house rule: test servers
 *  exist only inside test files). It holds partners and account moves in
 *  arrays, so the sync's effect — and its idempotency — is asserted against
 *  what the ERP would actually hold, not against a mock's call log.
 */
import { randomBytes } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { integrations, invoiceLines, invoices } from '../src/db/schema'
import { startHarness, SEED, type Harness } from './harness'
import { asPlatform } from './workshop-ops-b-helpers'

const DATABASE = 'salis_erp'
const USERNAME = 'export-bot@example.sa'
const API_KEY = 'fixture-api-key-not-a-secret'

/* ------------------------------------------------------- the fake Odoo */

interface FakePartner {
  id: number
  name: string
  ref?: string
  phone?: string
  email?: string
}
interface FakeMove {
  id: number
  ref: string
  partner_id: number
  invoice_date: string
  narration: string
  lines: Array<{ name: string; quantity: number; price_unit: number }>
}

let odoo: Server
let odooUrl = ''
const partners: FakePartner[] = []
const moves: FakeMove[] = []
let nextOdooId = 100

function matches(record: Record<string, unknown>, clause: [string, string, unknown]): boolean {
  const [field, operator, value] = clause
  const held = record[field]
  if (operator === '=') return held === value
  if (operator === 'in') return Array.isArray(value) && value.includes(held)
  return false
}

function startFakeOdoo(): Promise<void> {
  odoo = createServer((req, res) => {
    let raw = ''
    req.on('data', (chunk) => (raw += chunk))
    req.on('end', () => {
      const rpc = JSON.parse(raw) as { id: number; params: { service: string; method: string; args: unknown[] } }
      const send = (payload: unknown) => {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify(payload))
      }
      const reply = (result: unknown) => send({ jsonrpc: '2.0', id: rpc.id, result })
      const fault = (message: string) =>
        send({ jsonrpc: '2.0', id: rpc.id, error: { message: 'Odoo Server Error', data: { message } } })
      const { service, method, args } = rpc.params
      if (service === 'common' && method === 'version') return reply({ server_version: '17.0' })
      if (service === 'common' && method === 'authenticate') {
        const [db, user, key] = args as string[]
        return reply(db === DATABASE && user === USERNAME && key === API_KEY ? 11 : false)
      }
      if (service === 'object' && method === 'execute_kw') {
        const [db, , key, model, modelMethod, callArgs] = args as [string, number, string, string, string, unknown[]]
        if (db !== DATABASE || key !== API_KEY) return fault('Access Denied')
        const domain = (callArgs[0] ?? []) as Array<[string, string, unknown]>
        if (model === 'res.partner' && modelMethod === 'search') {
          return reply(
            partners
              .filter((partner) => domain.every((clause) => matches(partner as unknown as Record<string, unknown>, clause)))
              .map((partner) => partner.id),
          )
        }
        if (model === 'res.partner' && modelMethod === 'create') {
          const payload = callArgs[0] as Omit<FakePartner, 'id'>
          const partner = { id: nextOdooId++, ...payload }
          partners.push(partner)
          return reply(partner.id)
        }
        if (model === 'account.move' && modelMethod === 'search_read') {
          return reply(
            moves
              .filter((move) => domain.every((clause) => matches(move as unknown as Record<string, unknown>, clause)))
              .map((move) => ({ id: move.id, ref: move.ref })),
          )
        }
        if (model === 'account.move' && modelMethod === 'create') {
          const payload = callArgs[0] as {
            ref: string
            partner_id: number
            invoice_date: string
            narration: string
            invoice_line_ids: Array<[number, number, { name: string; quantity: number; price_unit: number }]>
          }
          const move: FakeMove = {
            id: nextOdooId++,
            ref: payload.ref,
            partner_id: payload.partner_id,
            invoice_date: payload.invoice_date,
            narration: payload.narration,
            lines: payload.invoice_line_ids.map(([, , line]) => line),
          }
          moves.push(move)
          return reply(move.id)
        }
        return fault(`Object ${model} doesn't exist`)
      }
      return fault(`Unknown call ${service}.${method}`)
    })
  })
  return new Promise((resolve) => {
    odoo.listen(0, '127.0.0.1', () => {
      odooUrl = `http://127.0.0.1:${(odoo.address() as AddressInfo).port}`
      resolve()
    })
  })
}

/* ------------------------------------------------------------- the app */

let harness: Harness
let app: FastifyInstance
/** Set before the harness builds the app, removed after, so the suites that
 *  pin "no encryption key refuses to store a credential" are untouched. */
const ENCRYPTION_KEY = randomBytes(32).toString('hex')

beforeAll(async () => {
  process.env.AUTH_ENCRYPTION_KEY = ENCRYPTION_KEY
  /* The fake Odoo listens on loopback, which the client's URL guard exists to
   * refuse — the same explicit, non-production exception the guard's own
   * tests use. Removed in afterAll so no later suite inherits it. */
  process.env.ODOO_ALLOW_PRIVATE_URLS = 'true'
  await startFakeOdoo()
  harness = await startHarness()
  app = harness.app
}, 180_000)

afterAll(async () => {
  delete process.env.AUTH_ENCRYPTION_KEY
  delete process.env.ODOO_ALLOW_PRIVATE_URLS
  await harness?.close()
  await new Promise((resolve) => odoo.close(resolve))
})

function api() {
  const send = (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, bearer: string, body?: unknown) =>
    app.inject({
      method,
      url: `/api/v1${url}`,
      headers: {
        authorization: `Bearer ${bearer}`,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
    })
  return {
    get: (url: string, bearer: string) => send('GET', url, bearer),
    post: (url: string, bearer: string, body: unknown = {}) => send('POST', url, bearer, body),
    put: (url: string, bearer: string, body: unknown) => send('PUT', url, bearer, body),
  }
}

/** One issued invoice with two lines, written the way fixtures for rows no
 *  route creates are written here. */
async function issueInvoice(code: string): Promise<string> {
  return asPlatform(harness, async (tx) => {
    const invoiceId = ulid()
    await tx.insert(invoices).values({
      id: invoiceId,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      code,
      customerName: 'عميل التصدير',
      dueDate: '2026-11-15',
      status: 'unpaid',
      subtotalHalalas: 35_000,
      taxHalalas: 5_250,
      discountHalalas: 0,
      totalHalalas: 40_250,
      paidHalalas: 0,
      issuedAt: new Date('2026-10-30T09:15:00Z'),
      createdBy: SEED.systemUserId,
      updatedBy: SEED.systemUserId,
    })
    await tx.insert(invoiceLines).values([
      {
        id: ulid(),
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        invoiceId,
        description: 'Labour',
        descriptionAr: 'أجرة عمل',
        kind: 'labour',
        qty: 1.5,
        unitPriceHalalas: 20_000,
        sort: 0,
        createdBy: SEED.systemUserId,
        updatedBy: SEED.systemUserId,
      },
      {
        id: ulid(),
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        invoiceId,
        description: 'Oil filter',
        descriptionAr: 'فلتر زيت',
        kind: 'part',
        qty: 2,
        unitPriceHalalas: 2_500,
        sort: 1,
        createdBy: SEED.systemUserId,
        updatedBy: SEED.systemUserId,
      },
    ])
    return invoiceId
  })
}

describe('the Odoo integration, end to end', () => {
  it('is in the catalog with an adapter and the four declared fields', async () => {
    const token = await harness.token('owner')
    const res = await api().get('/integration-center/odoo', token)
    expect(res.statusCode, res.body).toBe(200)
    const row = res.json()
    expect(row.hasAdapter).toBe(true)
    expect(row.scope).toBe('tenant')
    expect(row.status).toBe('not_connected')
    expect(row.credentialKeys).toEqual(['base_url', 'database', 'username', 'api_key'])
  })

  it('seals the credential set: stored ciphertext, named fields, no echo', async () => {
    const token = await harness.token('owner')
    const res = await api().put('/integration-center/odoo/credentials', token, {
      values: { base_url: odooUrl, database: DATABASE, username: USERNAME, api_key: API_KEY },
    })
    expect(res.statusCode, res.body).toBe(200)
    const { integration } = res.json()
    expect(integration.status).toBe('needs_credentials')
    expect(integration.credentialsPresent).toBe(true)
    expect(res.body).not.toContain(API_KEY)

    const stored = await asPlatform(harness, async (tx) => {
      const [row] = await tx
        .select({ sealed: integrations.credentialsSealed, keys: integrations.credentialKeys })
        .from(integrations)
        .where(and(eq(integrations.orgId, SEED.orgId), eq(integrations.providerKey, 'odoo')))
        .limit(1)
      return row
    })
    expect(stored?.sealed).toBeTruthy()
    expect(stored?.sealed).not.toContain(API_KEY)
    expect(stored?.keys).toEqual(['api_key', 'base_url', 'database', 'username'])
  })

  it('health check really connects and logs in, and the row goes live', async () => {
    const token = await harness.token('owner')
    const res = await api().post('/integration-center/odoo/health-check', token)
    expect(res.statusCode, res.body).toBe(200)
    const { integration, event } = res.json()
    expect(integration.status).toBe('live')
    expect(integration.health.ok).toBe(true)
    expect(integration.health.mode).toBe('live')
    expect(integration.health.detail.en).toContain('17.0')
    expect(integration.health.detail.ar.length).toBeGreaterThan(0)
    expect(event.kind).toBe('health_check')
    expect(event.outcome).toBe('ok')
    expect(res.body).not.toContain(API_KEY)
  })

  it('sync exports issued invoices as drafts into Odoo, idempotently', async () => {
    const token = await harness.token('owner')
    await issueInvoice('INV-ODOO-001')

    const enable = await api().put('/integration-center/odoo/sync', token, { enabled: true })
    expect(enable.statusCode, enable.body).toBe(200)

    const run = await api().post('/integration-center/odoo/sync', token)
    expect(run.statusCode, run.body).toBe(200)
    const { event } = run.json()
    expect(event.kind).toBe('sync_run')
    expect(event.outcome).toBe('ok')
    expect(event.detail.en).toMatch(/Exported \d+ invoice/)
    expect(event.detail.ar.length).toBeGreaterThan(0)

    const exported = moves.find((move) => move.ref === 'SALIS INV-ODOO-001')
    expect(exported, JSON.stringify(moves)).toBeTruthy()
    expect(exported?.invoice_date).toBe('2026-10-30')
    /* Lines in sort order, halalas turned into SAR, bilingual names. */
    expect(exported?.lines).toEqual([
      { name: 'Labour / أجرة عمل', quantity: 1.5, price_unit: 200 },
      { name: 'Oil filter / فلتر زيت', quantity: 2, price_unit: 25 },
    ])
    /* The narration carries SALIS's own totals for reconciliation. */
    expect(exported?.narration).toContain('402.50')
    /* A partner was minted for the walk-in name (the fixture has no
     * customer id, so it is found or created by exact name). */
    const partner = partners.find((candidate) => candidate.id === exported?.partner_id)
    expect(partner?.name).toBe('عميل التصدير')

    /* Run it again: Odoo already holds the ref, so nothing is double-booked. */
    const before = moves.length
    const again = await api().post('/integration-center/odoo/sync', token)
    expect(again.statusCode, again.body).toBe(200)
    expect(again.json().event.outcome).toBe('ok')
    expect(again.json().event.detail.en).toContain('already there')
    expect(moves.length).toBe(before)
  })

  it('a backlog larger than one batch drains across runs instead of pinning to the first page', async () => {
    const token = await harness.token('owner')
    /* 30 fresh issued invoices on top of whatever earlier tests exported. */
    const codes = Array.from({ length: 30 }, (_, i) => `INV-ODOO-PG-${String(i + 1).padStart(3, '0')}`)
    for (const code of codes) await issueInvoice(code)

    const inOdoo = () => new Set(moves.map((move) => move.ref))

    const first = await api().post('/integration-center/odoo/sync', token)
    expect(first.statusCode, first.body).toBe(200)
    expect(first.json().event.outcome).toBe('ok')
    /* The creation cap held, and the run says the backlog is not drained. */
    expect(first.json().event.detail.en).toContain('Exported 25 invoice(s)')
    expect(first.json().event.detail.en).toContain('More remain')

    const second = await api().post('/integration-center/odoo/sync', token)
    expect(second.statusCode, second.body).toBe(200)
    expect(second.json().event.outcome).toBe('ok')
    /* The second run paged past the 25 it already holds and finished the rest
     * — the exact behaviour a first-page-only batch would fail. */
    const held = inOdoo()
    for (const code of codes) {
      expect(held.has(`SALIS ${code}`), code).toBe(true)
    }
    expect(second.json().event.detail.en).not.toContain('More remain')
  })

  it('a wrong credential fails the check and takes the status with it', async () => {
    const token = await harness.token('owner')
    const saved = await api().put('/integration-center/odoo/credentials', token, {
      values: { base_url: odooUrl, database: DATABASE, username: USERNAME, api_key: 'not-the-key' },
    })
    expect(saved.statusCode, saved.body).toBe(200)
    const res = await api().post('/integration-center/odoo/health-check', token)
    expect(res.statusCode, res.body).toBe(200)
    const { integration, event } = res.json()
    expect(integration.status).toBe('needs_credentials')
    expect(integration.health.ok).toBe(false)
    expect(integration.health.detail.en).toContain('refused the login')
    expect(integration.health.detail.ar.length).toBeGreaterThan(0)
    expect(event.outcome).toBe('failed')
    /* And a sync against a not-connected integration is a written refusal. */
    const run = await api().post('/integration-center/odoo/sync', token)
    expect(run.statusCode, run.body).toBe(200)
    expect(run.json().event.outcome).toBe('refused')
  })

  it('an unreachable server is a failed check with the reason, nothing invented', async () => {
    const token = await harness.token('owner')
    const saved = await api().put('/integration-center/odoo/credentials', token, {
      values: { base_url: 'http://127.0.0.1:9', database: DATABASE, username: USERNAME, api_key: API_KEY },
    })
    expect(saved.statusCode, saved.body).toBe(200)
    const res = await api().post('/integration-center/odoo/health-check', token)
    expect(res.statusCode, res.body).toBe(200)
    const { integration } = res.json()
    expect(integration.status).toBe('needs_credentials')
    expect(integration.health.ok).toBe(false)
    expect(integration.health.detail.en).toContain('could not be reached')
  })
})
