/** V15 coverage — the two gateway read-backs:
 *
 *    GET /invoices/:id/gateway-payments    every card checkout on an invoice
 *    GET /gateway-payments/:id/refunds     every card refund on a checkout
 *
 *  Both are gated on `payments:v` (accountant `vcedax`, owner `vcedax`,
 *  manager `vcax`, advisor/frontdesk `vc`; callcenter and technician nothing)
 *  and resolve their parent under RLS, so another tenant's id is a 404.
 *
 *  The rows they read are produced by the real flow, not inserted: the
 *  default harness is unconfigured (checkout is an honest 503 and the list
 *  stays empty), and a second app built against the local Moyasar mock opens
 *  a hosted checkout, captures it and refunds part of it to the card. The
 *  capture and the refund post to the ledger, and those journal effects are
 *  asserted here from PostgreSQL — the read-backs must agree with the books.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import type { RoleId } from '@salis/contract'
import { buildApp } from '../src/app'
import { SEED, startHarness, type Harness, type TokenOverrides } from './harness'
import { expectStatus, fill, idemKey, type Reply } from './route-client'
import { startMoyasarMock, type MoyasarMock } from './provider-mocks'

const SECRET_KEY = 'sk_test_coverage_reads'
const LIVE_ENV: Record<string, string> = {
  PAYMENT_GATEWAY: 'moyasar',
  MOYASAR_SECRET_KEY: SECRET_KEY,
  MOYASAR_PUBLISHABLE_KEY: 'pk_test_coverage_reads',
  MOYASAR_WEBHOOK_SECRET: 'whsec_coverage_reads',
  PAYMENT_CALLBACK_URL: 'https://app.example.sa/pay/return',
}

let harness: Harness
let moyasar: MoyasarMock
let live: FastifyInstance

const OTHER = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }

beforeAll(async () => {
  harness = await startHarness()
  moyasar = await startMoyasarMock(SECRET_KEY)
  Object.assign(process.env, LIVE_ENV, { MOYASAR_API_BASE: `${moyasar.url}/v1` })
  try {
    live = await buildApp({ db: harness.handle.db, env: harness.env })
    await live.ready()
  } finally {
    for (const key of [...Object.keys(LIVE_ENV), 'MOYASAR_API_BASE']) delete process.env[key]
  }
}, 120_000)

afterAll(async () => {
  await live?.close()
  await moyasar?.close()
  await harness?.close()
})

/** A request helper bound to one app (the unconfigured harness or the live
 *  Moyasar-backed one), addressed by route pattern like `route-client.ts`. */
function on(app: () => FastifyInstance) {
  return (role: RoleId, overrides: Partial<TokenOverrides> = {}) => {
    async function send(method: 'GET' | 'POST', pattern: string, params?: Record<string, string>, body?: unknown, key?: string) {
      const token = await harness.token(role, overrides)
      const response = await app().inject({
        method,
        url: fill(pattern, params),
        headers: {
          authorization: `Bearer ${token}`,
          ...(key ? { 'idempotency-key': key } : {}),
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        ...(body === undefined ? {} : { payload: body as object }),
      })
      let parsed: unknown
      try {
        parsed = response.json()
      } catch {
        parsed = undefined
      }
      return { status: response.statusCode, body: parsed, text: response.body, headers: response.headers } as Reply
    }
    return {
      get: (pattern: string, params?: Record<string, string>) => send('GET', pattern, params),
      post: (pattern: string, params: Record<string, string> | undefined, body: unknown = {}, key?: string) =>
        send('POST', pattern, params, body, key),
    }
  }
}

const offline = on(() => harness.app)
const online = on(() => live)

async function asOrg<T>(text: ReturnType<typeof sql>): Promise<T[]> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return (await tx.execute(text)) as unknown as T[]
  })
}

async function balance(code: string): Promise<number> {
  const [row] = await asOrg<{ balance_halalas: string }>(
    sql`select balance_halalas from chart_of_accounts where code = ${code} and org_id = ${SEED.orgId}`,
  )
  return Number(row?.balance_halalas ?? 0)
}

/* F1-07: card money in flight — a capture waits on outstanding receipts
 * (template 1900, an asset), a card refund on outstanding payments (2900, a
 * liability), until the bank statement clears them. */
async function cardMoney(): Promise<{ receipts: number; payments: number }> {
  return { receipts: await balance('1900'), payments: await balance('2900') }
}

/** Each side on its own (finance F1-09): a capture debits outstanding receipts
 *  and leaves outstanding payments alone; a refund credits outstanding
 *  payments and leaves outstanding receipts alone. Netting the two would let a
 *  posting to the wrong side pass. */
function capturedSides(before: { receipts: number; payments: number }, amount: number) {
  return { receipts: before.receipts + amount, payments: before.payments }
}
function refundedSides(before: { receipts: number; payments: number }, amount: number) {
  return { receipts: before.receipts, payments: before.payments + amount }
}

/** An issued invoice: 1,000.00 SAR net + 15% VAT = 1,150.00 SAR. */
async function issuedInvoice(client: ReturnType<typeof online>) {
  const created = expectStatus(
    await client.post(
      '/api/v1/invoices',
      undefined,
      {
        customerName: 'Coverage Card Payer',
        dueDate: '2026-12-31',
        lines: [{ description: 'Brake service', kind: 'labour', qty: 1, unitPriceHalalas: 100_000 }],
      },
      idemKey('cov-inv'),
    ),
    201,
  ) as { _id: string; totalHalalas: number }
  expectStatus(await client.post('/api/v1/invoices/:id/issue', { id: created._id }, {}), 200)
  return created
}

interface GatewayPayment {
  _id: string
  invoiceId: string
  provider: string
  mode: string
  status: string
  amountHalalas: number
  refundedHalalas: number
  currency: string
  redirectUrl: string | null
  paymentId: string | null
  capturedAt: string | null
}

/* ------------------------------------------------- unconfigured: honest 503 */

describe('GET /invoices/:id/gateway-payments — with no gateway configured', () => {
  it('checkout is an honest 503, and the read-back lists nothing', async () => {
    const invoice = await issuedInvoice(offline('accountant'))
    const checkout = await offline('accountant').post('/api/v1/invoices/:id/checkout', { id: invoice._id }, { mode: 'hosted' })
    expect(checkout.status, checkout.text).toBe(503)
    expect(checkout.body.error.code).toBe('external_dependency_unavailable')

    const listed = expectStatus(
      await offline('accountant').get('/api/v1/invoices/:id/gateway-payments', { id: invoice._id }),
      200,
    ) as { rows: GatewayPayment[] }
    expect(listed.rows).toEqual([])
  })
})

/* -------------------------------------------- live: checkout → capture → refund */

let invoice: { _id: string; totalHalalas: number }
let gatewayPaymentId = ''

describe('GET /invoices/:id/gateway-payments — against the Moyasar mock', () => {
  it('lists an opened checkout as initiated, with its redirect, in halalas', async () => {
    invoice = await issuedInvoice(online('accountant'))
    expect(invoice.totalHalalas).toBe(115_000)
    const opened = expectStatus(
      await online('accountant').post(
        '/api/v1/invoices/:id/checkout',
        { id: invoice._id },
        { mode: 'hosted' },
        idemKey('cov-checkout'),
      ),
      201,
    ) as { gatewayPayment: GatewayPayment; redirectUrl: string }
    gatewayPaymentId = opened.gatewayPayment._id

    const listed = expectStatus(
      await online('advisor').get('/api/v1/invoices/:id/gateway-payments', { id: invoice._id }),
      200,
    ) as { rows: GatewayPayment[] }
    expect(listed.rows).toHaveLength(1)
    expect(listed.rows[0]).toMatchObject({
      _id: gatewayPaymentId,
      invoiceId: invoice._id,
      provider: 'moyasar',
      mode: 'hosted',
      status: 'initiated',
      amountHalalas: 115_000,
      refundedHalalas: 0,
      currency: 'SAR',
      redirectUrl: opened.redirectUrl,
      capturedAt: null,
    })
  })

  /* Finance F1-03: a card capture posts in the MADA journal, not the cash box;
   * F1-07: to outstanding receipts (1900) through the journal's method line. */
  it('after capture, lists the checkout as paid with the redirect withheld — and the books moved Dr card clearing / Cr receivables', async () => {
    const before = { cash: await cardMoney(), ar: await balance('1100') }
    moyasar.pay([...moyasar.invoices.values()].at(-1)?.id as string)
    const confirmed = expectStatus(
      await online('accountant').post('/api/v1/gateway-payments/:id/confirm', { id: gatewayPaymentId }, {}),
      200,
    ) as { outcome: string }
    expect(confirmed.outcome).toBe('captured')

    /* Addressed by the invoice's business code this time: `loadInvoice`
     * resolves either. */
    const [coded] = await asOrg<{ code: string }>(sql`select code from invoices where id = ${invoice._id}`)
    expect(coded!.code).toBeTruthy()
    const listed = expectStatus(
      await online('accountant').get('/api/v1/invoices/:id/gateway-payments', { id: coded!.code }),
      200,
    ) as { rows: GatewayPayment[] }
    const [row] = listed.rows
    expect(row).toMatchObject({ _id: gatewayPaymentId, status: 'paid', redirectUrl: null })
    expect(typeof row!.capturedAt).toBe('string')
    expect(row!.paymentId).toBeTruthy()

    /* The ledger agrees with the read-back: one payment entry for exactly the
     * captured amount. */
    const entries = await asOrg<{ id: string }>(
      sql`select id from journal_entries where source = 'payment' and source_id = ${row!.paymentId}`,
    )
    expect(entries).toHaveLength(1)
    expect(await cardMoney()).toEqual(capturedSides(before.cash, 115_000))
    expect(await balance('1100')).toBe(before.ar - 115_000)
  })

  it('403s a role without payments:v; 404s another tenant and an unknown invoice', async () => {
    expectStatus(await online('callcenter').get('/api/v1/invoices/:id/gateway-payments', { id: invoice._id }), 403)
    expectStatus(await online('technician').get('/api/v1/invoices/:id/gateway-payments', { id: invoice._id }), 403)
    expectStatus(await online('accountant', OTHER).get('/api/v1/invoices/:id/gateway-payments', { id: invoice._id }), 404)
    expectStatus(await online('accountant').get('/api/v1/invoices/:id/gateway-payments', { id: ulid() }), 404)
  })
})

describe('GET /gateway-payments/:id/refunds', () => {
  it('is empty before any refund', async () => {
    const listed = expectStatus(
      await online('accountant').get('/api/v1/gateway-payments/:id/refunds', { id: gatewayPaymentId }),
      200,
    ) as { rows: unknown[] }
    expect(listed.rows).toEqual([])
  })

  it('lists a card refund once made, linked to its credit-note refund — and the books moved Dr 2300 / Cr card clearing', async () => {
    const draft = expectStatus(
      await online('accountant').post('/api/v1/invoices/:id/credit-notes', { id: invoice._id }, {
        reasonCode: 'cancellation',
        reason: 'Customer cancelled the job',
      }),
      201,
    ) as { _id: string }
    expectStatus(await online('accountant').post('/api/v1/credit-notes/:id/issue', { id: draft._id }, {}), 200)

    const before = { cash: await cardMoney(), payable: await balance('2300') }
    const refunded = expectStatus(
      await online('accountant').post(
        '/api/v1/credit-notes/:id/card-refund',
        { id: draft._id },
        { gatewayPaymentId, amountHalalas: 23_050 },
        idemKey('cov-refund'),
      ),
      201,
    ) as { gatewayRefund: { _id: string }; refund: { _id: string } }

    const listed = expectStatus(
      await online('manager').get('/api/v1/gateway-payments/:id/refunds', { id: gatewayPaymentId }),
      200,
    ) as { rows: Record<string, unknown>[] }
    expect(listed.rows).toHaveLength(1)
    expect(listed.rows[0]).toMatchObject({
      _id: refunded.gatewayRefund._id,
      gatewayPaymentId,
      creditNoteId: draft._id,
      creditNoteRefundId: refunded.refund._id,
      amountHalalas: 23_050,
      status: 'refunded',
      failureReason: null,
      mock: false,
    })

    expect(await cardMoney()).toEqual(refundedSides(before.cash, 23_050))
    expect(await balance('2300')).toBe(before.payable - 23_050)

    /* The checkout read-back reflects the partial refund too. */
    const payments = expectStatus(
      await online('accountant').get('/api/v1/invoices/:id/gateway-payments', { id: invoice._id }),
      200,
    ) as { rows: GatewayPayment[] }
    expect(payments.rows[0]).toMatchObject({ status: 'partially_refunded', refundedHalalas: 23_050 })
  })

  it('403s a role without payments:v; 404s another tenant and an unknown checkout', async () => {
    expectStatus(await online('callcenter').get('/api/v1/gateway-payments/:id/refunds', { id: gatewayPaymentId }), 403)
    expectStatus(await online('hr').get('/api/v1/gateway-payments/:id/refunds', { id: gatewayPaymentId }), 403)
    expectStatus(await online('accountant', OTHER).get('/api/v1/gateway-payments/:id/refunds', { id: gatewayPaymentId }), 404)
    expectStatus(await online('accountant').get('/api/v1/gateway-payments/:id/refunds', { id: ulid() }), 404)
    /* The unconfigured app reads the same rows: a read never needs the gateway. */
    const offlineRead = expectStatus(
      await offline('accountant').get('/api/v1/gateway-payments/:id/refunds', { id: gatewayPaymentId }),
      200,
    ) as { rows: unknown[] }
    expect(offlineRead.rows).toHaveLength(1)
  })
})
