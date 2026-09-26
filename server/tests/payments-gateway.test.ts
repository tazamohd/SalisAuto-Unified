/** H.5 V — card payments through Moyasar, contract-tested against a local
 *  HTTP mock of Moyasar's API.
 *
 *  The claims, each pinned below:
 *
 *   - unconfigured refuses with 503 and writes nothing;
 *   - the live adapter speaks Moyasar's API (Basic auth with the secret key,
 *     halalas, our ids in metadata) and never sees a card number;
 *   - a webhook is accepted only with a valid HMAC over the raw body, is
 *     deduplicated by event id, and a capture happens exactly once however many
 *     webhooks and confirms race for it;
 *   - a capture posts `Dr cash / Cr receivables` through `accounting/posting.ts`;
 *   - a credit note reverses revenue and VAT and refunds the card through the
 *     gateway, with a failed refund left retryable rather than lost.
 *
 *  Ledger figures are read back out of PostgreSQL, not off the response.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth'
import { buildApp } from '../src/app'
import { hmacSha256Hex } from '../src/integrations/http'
import { loadIntegrationConfig } from '../src/integrations/config'
import { paymentGatewayFor } from '../src/integrations/payments'
import { SEED, startHarness, type Harness } from './harness'
import { lastRequest, startMoyasarMock, type MoyasarMock } from './provider-mocks'

const SECRET_KEY = 'sk_test_contract_suite'
const WEBHOOK_SECRET = 'whsec_contract_suite'

const LIVE_ENV: Record<string, string> = {
  PAYMENT_GATEWAY: 'moyasar',
  MOYASAR_SECRET_KEY: SECRET_KEY,
  MOYASAR_PUBLISHABLE_KEY: 'pk_test_contract_suite',
  MOYASAR_WEBHOOK_SECRET: WEBHOOK_SECRET,
  PAYMENT_CALLBACK_URL: 'https://app.example.sa/pay/return',
}

let harness: Harness
let moyasar: MoyasarMock
let live: FastifyInstance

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

function call(app: FastifyInstance, method: 'GET' | 'POST', url: string, bearer?: string, body?: unknown, key?: string) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
      ...(key ? { 'idempotency-key': key } : {}),
    },
    ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
  })
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

async function balance(code: string): Promise<number> {
  const [row] = await rows<{ balance_halalas: string }>(sql`select balance_halalas from chart_of_accounts where code = ${code}`)
  return Number(row?.balance_halalas ?? 0)
}

/** An issued invoice for 1,000.00 SAR net + 15% VAT = 1,150.00 SAR. */
async function issuedInvoice(app: FastifyInstance, bearer: string) {
  const created = await call(
    app,
    'POST',
    '/invoices',
    bearer,
    {
      customerName: 'Card Payer',
      dueDate: '2026-12-31',
      lines: [{ description: 'Brake service', kind: 'labour', qty: 1, unitPriceHalalas: 100_000 }],
    },
    `inv-${Math.random().toString(36).slice(2)}`,
  )
  expect(created.statusCode, created.body).toBe(201)
  const invoice = created.json() as { _id: string; code: string; totalHalalas: number; taxHalalas: number }
  const issued = await call(app, 'POST', `/invoices/${invoice._id}/issue`, bearer, {})
  expect(issued.statusCode, issued.body).toBe(200)
  return invoice
}

function signedWebhook(body: unknown, secret = WEBHOOK_SECRET) {
  const raw = JSON.stringify(body)
  return live.inject({
    method: 'POST',
    url: '/api/v1/webhooks/payments/moyasar',
    headers: { 'content-type': 'application/json', 'x-moyasar-signature': `sha256=${hmacSha256Hex(secret, raw)}` },
    payload: raw,
  })
}

function paidEvent(eventId: string, payment: Record<string, unknown>) {
  return { id: eventId, type: 'payment_paid', created_at: new Date().toISOString(), live: false, data: payment }
}

async function paymentsFor(invoiceId: string) {
  return rows<{ id: string; amount_halalas: string; reference: string }>(
    sql`select id, amount_halalas, reference from payments where invoice_id = ${invoiceId}`,
  )
}

describe('unconfigured (the default)', () => {
  it('refuses checkout with 503 naming the missing keys, and writes nothing', async () => {
    const accountant = await harness.token('accountant')
    const invoice = await issuedInvoice(harness.app, accountant)

    const config = await call(harness.app, 'GET', '/payments/gateway', accountant)
    expect(config.statusCode).toBe(503)
    expect(config.json().error.code).toBe('external_dependency_unavailable')
    expect(config.json().error.message).toContain('MOYASAR_SECRET_KEY')

    const checkout = await call(harness.app, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'hosted' })
    expect(checkout.statusCode).toBe(503)
    expect(checkout.body).not.toContain('redirectUrl')
    const written = await rows(sql`select id from gateway_payments where invoice_id = ${invoice._id}`)
    expect(written).toHaveLength(0)
  })

  it('refuses a webhook with 503 rather than accepting it', async () => {
    const response = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/webhooks/payments/moyasar',
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ id: 'evt', type: 'payment_paid', data: {} }),
    })
    expect(response.statusCode).toBe(503)
  })

  it('stays unconfigured when moyasar is selected with a credential missing, naming only what is missing', () => {
    const config = loadIntegrationConfig({ PAYMENT_GATEWAY: 'moyasar', MOYASAR_SECRET_KEY: 'sk', MOYASAR_PUBLISHABLE_KEY: 'pk' })
    expect(config.paymentsConfigured).toBe(false)
    const gateway = paymentGatewayFor(config)
    expect(gateway.name).toBe('unconfigured')
    expect(() => gateway.publicConfig()).toThrow(/MOYASAR_WEBHOOK_SECRET, PAYMENT_CALLBACK_URL/)
    expect(() => gateway.publicConfig()).not.toThrow(/MOYASAR_SECRET_KEY/)
  })

  it('still raises a credit note that needs no gateway, reversing revenue and VAT', async () => {
    const accountant = await harness.token('accountant')
    const invoice = await issuedInvoice(harness.app, accountant)
    const before = { ar: await balance('1100'), revenue: await balance('4000'), vat: await balance('2100') }

    const response = await call(harness.app, 'POST', `/invoices/${invoice._id}/credit-notes`, accountant, {
      amountHalalas: invoice.totalHalalas,
      reason: 'Goodwill — job redone',
    })
    expect(response.statusCode, response.body).toBe(201)
    const body = response.json()
    expect(body.creditNote.refundStatus).toBe('none')
    expect(body.creditNote.taxHalalas).toBe(invoice.taxHalalas)
    expect(body.invoice.status).toBe('credited')
    expect(body.invoice.balanceHalalas).toBe(0)

    expect(await balance('1100')).toBe(before.ar - invoice.totalHalalas)
    expect(await balance('4000')).toBe(before.revenue - (invoice.totalHalalas - invoice.taxHalalas))
    expect(await balance('2100')).toBe(before.vat - invoice.taxHalalas)
  })
})

describe('Moyasar hosted checkout → webhook capture', () => {
  it('opens a hosted page through the Moyasar API with halalas and our ids in metadata', async () => {
    const accountant = await harness.token('accountant')
    const invoice = await issuedInvoice(live, accountant)

    const publicConfig = (await call(live, 'GET', '/payments/gateway', accountant)).json()
    expect(publicConfig).toEqual({ provider: 'moyasar', publishableKey: 'pk_test_contract_suite', currency: 'SAR', mock: false })
    expect(JSON.stringify(publicConfig)).not.toContain(SECRET_KEY)

    const checkout = await call(live, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'hosted' })
    expect(checkout.statusCode, checkout.body).toBe(201)
    const body = checkout.json()
    expect(body.redirectUrl).toMatch(/^https:\/\/checkout\.moyasar\.test\//)
    expect(body.gatewayPayment.status).toBe('initiated')
    expect(body.gatewayPayment.amountHalalas).toBe(invoice.totalHalalas)
    expect(body.mock).toBe(false)

    const sent = lastRequest(moyasar, (r) => r.method === 'POST' && r.path === '/v1/invoices')
    expect(sent?.headers.authorization).toBe(`Basic ${Buffer.from(`${SECRET_KEY}:`).toString('base64')}`)
    const payload = JSON.parse(sent?.body ?? '{}')
    expect(payload.amount).toBe(invoice.totalHalalas)
    expect(payload.currency).toBe('SAR')
    expect(payload.callback_url).toBe(LIVE_ENV.PAYMENT_CALLBACK_URL)
    expect(payload.metadata).toEqual({ gateway_payment_id: body.gatewayPayment._id, org_id: expect.any(String) })
  })

  it('captures once on a signed webhook, posts Dr cash / Cr receivables, and ignores redelivery', async () => {
    const accountant = await harness.token('accountant')
    const invoice = await issuedInvoice(live, accountant)
    const checkout = (await call(live, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'hosted' })).json()
    const ref = [...moyasar.invoices.values()].at(-1)?.id as string

    /* Before the customer pays, a confirm finds nothing to capture. */
    const early = await call(live, 'POST', `/gateway-payments/${checkout.gatewayPayment._id}/confirm`, accountant)
    expect(early.json().outcome).toBe('pending')

    moyasar.pay(ref)
    const payment = (moyasar.invoices.get(ref)?.payments as Record<string, unknown>[])[0] as Record<string, unknown>
    const before = { cash: await balance('1000'), ar: await balance('1100'), revenue: await balance('4000') }

    const first = await signedWebhook(paidEvent('evt_hosted_1', payment))
    expect(first.statusCode, first.body).toBe(200)
    expect(first.json()).toMatchObject({ received: true, duplicate: false, outcome: 'captured' })

    const recorded = await paymentsFor(invoice._id)
    expect(recorded).toHaveLength(1)
    expect(Number(recorded[0]?.amount_halalas)).toBe(invoice.totalHalalas)
    expect(recorded[0]?.reference).toBe(payment.id)

    const [entry] = await rows<{ id: string }>(sql`select id from journal_entries where source = 'payment' and source_id = ${recorded[0]?.id}`)
    expect(entry, 'a capture must post through accounting/posting.ts').toBeTruthy()
    expect(await balance('1000')).toBe(before.cash + invoice.totalHalalas)
    expect(await balance('1100')).toBe(before.ar - invoice.totalHalalas)
    expect(await balance('4000')).toBe(before.revenue)

    /* The same event again, a different event for the same payment, and the
     * browser's confirm: none of them records money a second time. */
    const again = await signedWebhook(paidEvent('evt_hosted_1', payment))
    expect(again.json()).toMatchObject({ duplicate: true })
    const other = await signedWebhook(paidEvent('evt_hosted_2', payment))
    expect(other.json()).toMatchObject({ duplicate: false, outcome: 'already' })
    const confirm = await call(live, 'POST', `/gateway-payments/${checkout.gatewayPayment._id}/confirm`, accountant)
    expect(confirm.json().outcome).toBe('already')

    expect(await paymentsFor(invoice._id)).toHaveLength(1)
    expect(await balance('1000')).toBe(before.cash + invoice.totalHalalas)
    const [row] = await rows<{ status: string; paid_halalas: string }>(sql`select status, paid_halalas from invoices where id = ${invoice._id}`)
    expect(row?.status).toBe('paid')
  })

  it('re-reads the gateway: a webhook claiming "paid" for an unpaid checkout captures nothing', async () => {
    const accountant = await harness.token('accountant')
    const invoice = await issuedInvoice(live, accountant)
    const checkout = (await call(live, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'hosted' })).json()
    const ref = [...moyasar.invoices.values()].at(-1)?.id as string

    const forged = await signedWebhook(
      paidEvent('evt_forged_status', {
        id: 'pay_does_not_matter',
        status: 'paid',
        amount: invoice.totalHalalas,
        currency: 'SAR',
        invoice_id: ref,
        metadata: { gateway_payment_id: checkout.gatewayPayment._id, org_id: SEED.orgId },
      }),
    )
    expect(forged.statusCode).toBe(200)
    expect(forged.json().outcome).toBe('pending')
    expect(await paymentsFor(invoice._id)).toHaveLength(0)
  })

  it('rejects a webhook with a missing or wrong signature, before touching anything', async () => {
    const body = JSON.stringify(paidEvent('evt_unsigned', { id: 'pay_x', status: 'paid', amount: 1, currency: 'SAR' }))
    const unsigned = await live.inject({
      method: 'POST',
      url: '/api/v1/webhooks/payments/moyasar',
      headers: { 'content-type': 'application/json' },
      payload: body,
    })
    expect(unsigned.statusCode).toBe(401)

    const wrong = await signedWebhook(paidEvent('evt_wrong_key', { id: 'pay_x' }), 'not-the-secret')
    expect(wrong.statusCode).toBe(401)

    /* A signature over different bytes: re-serialising the JSON with a
     * changed amount must not verify under the original digest. */
    const tampered = await live.inject({
      method: 'POST',
      url: '/api/v1/webhooks/payments/moyasar',
      headers: {
        'content-type': 'application/json',
        'x-moyasar-signature': hmacSha256Hex(WEBHOOK_SECRET, body),
      },
      payload: body.replace('"amount":1', '"amount":2'),
    })
    expect(tampered.statusCode).toBe(401)

    const recorded = await rows(sql`select id from webhook_events where event_id in ('evt_unsigned','evt_wrong_key')`)
    expect(recorded).toHaveLength(0)
  })

  it('captures exactly once when confirms race each other', async () => {
    const accountant = await harness.token('accountant')
    const invoice = await issuedInvoice(live, accountant)
    const checkout = (await call(live, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'hosted' })).json()
    moyasar.pay([...moyasar.invoices.values()].at(-1)?.id as string)

    const results = await Promise.all(
      Array.from({ length: 4 }, () => call(live, 'POST', `/gateway-payments/${checkout.gatewayPayment._id}/confirm`, accountant)),
    )
    const outcomes = results.map((r) => r.json().outcome).sort()
    expect(outcomes.filter((o) => o === 'captured')).toHaveLength(1)
    expect(outcomes.filter((o) => o === 'already')).toHaveLength(3)
    expect(await paymentsFor(invoice._id)).toHaveLength(1)
  })
})

describe('Moyasar tokenised card', () => {
  it('charges the browser token, returns the 3-D Secure URL, and never sends a card number', async () => {
    const accountant = await harness.token('accountant')
    const invoice = await issuedInvoice(live, accountant)

    const missing = await call(live, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'token' })
    expect(missing.statusCode).toBe(400)

    const checkout = await call(live, 'POST', `/invoices/${invoice._id}/checkout`, accountant, {
      mode: 'token',
      token: 'token_from_moyasar_js_123',
      amountHalalas: 50_000,
    })
    expect(checkout.statusCode, checkout.body).toBe(201)
    expect(checkout.json().redirectUrl).toMatch(/^https:\/\/3ds\.moyasar\.test\//)
    const sent = JSON.parse(lastRequest(moyasar, (r) => r.path === '/v1/payments' && r.method === 'POST')?.body ?? '{}')
    expect(sent.source).toEqual({ type: 'token', token: 'token_from_moyasar_js_123' })
    expect(sent.amount).toBe(50_000)

    const ref = [...moyasar.payments.values()].at(-1)?.id as string
    moyasar.pay(ref)
    const confirm = await call(live, 'POST', `/gateway-payments/${checkout.json().gatewayPayment._id}/confirm`, accountant)
    expect(confirm.json().outcome).toBe('captured')
    expect(confirm.json().invoice.status).toBe('partial')
    expect(confirm.json().invoice.balanceHalalas).toBe(invoice.totalHalalas - 50_000)
  })

  it('records a declined card as failed and an amount mismatch as unapplied, posting neither', async () => {
    const accountant = await harness.token('accountant')
    const invoice = await issuedInvoice(live, accountant)
    const cashBefore = await balance('1000')

    const declined = (
      await call(live, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'token', token: 'token_declined_1' })
    ).json()
    moyasar.pay([...moyasar.payments.values()].at(-1)?.id as string, { fail: true })
    const failed = await call(live, 'POST', `/gateway-payments/${declined.gatewayPayment._id}/confirm`, accountant)
    expect(failed.json().outcome).toBe('failed')
    expect(failed.json().gatewayPayment.failureReason).toBe('INSUFFICIENT_FUNDS')

    const short = (
      await call(live, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'token', token: 'token_short_1' })
    ).json()
    moyasar.pay([...moyasar.payments.values()].at(-1)?.id as string, { amount: 100 })
    const unapplied = await call(live, 'POST', `/gateway-payments/${short.gatewayPayment._id}/confirm`, accountant)
    expect(unapplied.json().outcome).toBe('unapplied')

    expect(await paymentsFor(invoice._id)).toHaveLength(0)
    expect(await balance('1000')).toBe(cashBefore)
  })
})

describe('credit notes refund through the gateway', () => {
  async function capturedPayment(bearer: string) {
    const invoice = await issuedInvoice(live, bearer)
    const checkout = (await call(live, 'POST', `/invoices/${invoice._id}/checkout`, bearer, { mode: 'hosted' })).json()
    moyasar.pay([...moyasar.invoices.values()].at(-1)?.id as string)
    const confirm = await call(live, 'POST', `/gateway-payments/${checkout.gatewayPayment._id}/confirm`, bearer)
    expect(confirm.json().outcome).toBe('captured')
    return { invoice, gatewayPaymentId: checkout.gatewayPayment._id as string }
  }

  it('calls the gateway refund, then posts the credit note and the refund', async () => {
    const accountant = await harness.token('accountant')
    const { invoice, gatewayPaymentId } = await capturedPayment(accountant)
    const before = {
      cash: await balance('1000'),
      ar: await balance('1100'),
      revenue: await balance('4000'),
      vat: await balance('2100'),
    }
    const refund = 23_000 // 230.00 SAR gross, of which 30.00 is VAT

    const response = await call(live, 'POST', `/invoices/${invoice._id}/credit-notes`, accountant, {
      amountHalalas: refund,
      reason: 'Part not fitted',
      refundGatewayPaymentId: gatewayPaymentId,
    }, `cn-${Math.random()}`)
    expect(response.statusCode, response.body).toBe(201)
    const body = response.json()
    expect(body.creditNote.refundStatus).toBe('refunded')
    expect(body.creditNote.taxHalalas).toBe(3_000)
    expect(body.invoice.paidHalalas).toBe(invoice.totalHalalas - refund)
    expect(body.invoice.creditedHalalas).toBe(refund)
    expect(body.invoice.balanceHalalas).toBe(0)
    expect(body.invoice.status).toBe('paid')

    const refundCall = lastRequest(moyasar, (r) => r.path.endsWith('/refund'))
    expect(JSON.parse(refundCall?.body ?? '{}')).toEqual({ amount: refund })

    expect(await balance('1000')).toBe(before.cash - refund)
    expect(await balance('1100')).toBe(before.ar) // credited, then paid back out: nets to zero
    expect(await balance('4000')).toBe(before.revenue - 20_000)
    expect(await balance('2100')).toBe(before.vat - 3_000)

    const [gp] = await rows<{ status: string; refunded_halalas: string }>(
      sql`select status, refunded_halalas from gateway_payments where id = ${gatewayPaymentId}`,
    )
    expect(gp?.status).toBe('partially_refunded')
    expect(Number(gp?.refunded_halalas)).toBe(refund)

    const tooMuch = await call(live, 'POST', `/invoices/${invoice._id}/credit-notes`, accountant, {
      amountHalalas: invoice.totalHalalas,
      reason: 'More than is left',
      refundGatewayPaymentId: gatewayPaymentId,
    })
    expect(tooMuch.statusCode).toBe(422)
  })

  it('leaves a refused refund retryable, and the retry completes it', async () => {
    const accountant = await harness.token('accountant')
    const { invoice, gatewayPaymentId } = await capturedPayment(accountant)
    const cashBefore = await balance('1000')

    moyasar.failNextRefund(502)
    const response = await call(live, 'POST', `/invoices/${invoice._id}/credit-notes`, accountant, {
      amountHalalas: invoice.totalHalalas,
      reason: 'Customer cancelled',
      refundGatewayPaymentId: gatewayPaymentId,
    })
    expect(response.statusCode, response.body).toBe(201)
    expect(response.json().creditNote.refundStatus).toBe('failed')
    expect(response.json().refundError).toMatch(/Moyasar refused/)
    expect(await balance('1000')).toBe(cashBefore) // no refund posted for money that did not move

    const retry = await call(live, 'POST', `/credit-notes/${response.json().creditNote._id}/refund`, accountant)
    expect(retry.statusCode, retry.body).toBe(200)
    expect(retry.json().creditNote.refundStatus).toBe('refunded')
    expect(retry.json().invoice.status).toBe('credited')
    expect(await balance('1000')).toBe(cashBefore - invoice.totalHalalas)

    const twice = await call(live, 'POST', `/credit-notes/${response.json().creditNote._id}/refund`, accountant)
    expect(twice.statusCode).toBe(409)
  })

  it('never calls the gateway twice for a replayed Idempotency-Key', async () => {
    const accountant = await harness.token('accountant')
    const { invoice, gatewayPaymentId } = await capturedPayment(accountant)
    const key = `cn-replay-${Math.random()}`
    const body = { amountHalalas: 1_000, reason: 'Rounding', refundGatewayPaymentId: gatewayPaymentId }
    const refundsBefore = moyasar.requests.filter((r) => r.path.endsWith('/refund')).length

    const first = await call(live, 'POST', `/invoices/${invoice._id}/credit-notes`, accountant, body, key)
    const second = await call(live, 'POST', `/invoices/${invoice._id}/credit-notes`, accountant, body, key)
    expect(first.statusCode).toBe(201)
    expect(second.statusCode).toBe(201)
    expect(moyasar.requests.filter((r) => r.path.endsWith('/refund')).length).toBe(refundsBefore + 1)
    const notes = await rows(sql`select id from credit_notes where invoice_id = ${invoice._id}`)
    expect(notes).toHaveLength(1)
  })

  it('is refused to a role that cannot edit invoices', async () => {
    const advisor = await harness.token('advisor')
    const accountant = await harness.token('accountant')
    const invoice = await issuedInvoice(live, accountant)
    const response = await call(live, 'POST', `/invoices/${invoice._id}/credit-notes`, advisor, {
      amountHalalas: 100,
      reason: 'Not allowed',
    })
    expect(response.statusCode).toBe(403)
  })
})

describe('diagnostics', () => {
  it('reports the payment gateway beside the other integrations', async () => {
    const manager = await harness.token('manager')
    const off = (await call(harness.app, 'GET', '/diagnostics/integrations', manager)).json()
    expect(off.integrations.find((i: { id: string }) => i.id === 'payments')).toMatchObject({ configured: false })
    const on = (await call(live, 'GET', '/diagnostics/integrations', manager)).json()
    expect(on.integrations.find((i: { id: string }) => i.id === 'payments')).toMatchObject({ configured: true })
  })
})
