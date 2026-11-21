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
 *   - a capture posts `Dr card clearing / Cr receivables` through `accounting/posting.ts`;
 *   - an issued credit note's refundable amount is paid back to the card
 *     through the gateway and recorded by the same function as a counter
 *     refund, with a refused refund left retryable under its key rather than
 *     lost, and a replayed key never reaching the gateway twice.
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
import { createDb } from '../src/db/client'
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

/* D-4: a checkout now requires an Idempotency-Key. One fresh key per opened
 * checkout; the replay semantics themselves are pinned in their own case. */
let checkoutKeySeq = 0
function freshKey(): string {
  return `chk-${process.pid}-${++checkoutKeySeq}-gateway-suite`
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}


async function balance(code: string): Promise<number> {
  const [row] = await rows<{ balance_halalas: string }>(sql`select balance_halalas from chart_of_accounts where code = ${code}`)
  return Number(row?.balance_halalas ?? 0)
}

/* Finance F1-03: card money moves in the MADA journal, not the cash box.
 * F1-07: through the journal's payment method lines, which name no account,
 * so a capture waits on outstanding receipts (template 1900, an asset) and a
 * card refund on outstanding payments (2900, a liability) until the bank
 * statement clears them. The card money in flight is the one less the other. */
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

/** A full credit note on the invoice, issued: on a paid invoice its whole
 *  total becomes refundable (`routes/invoices.ts`, drizzle/0032). */
async function issuedCreditNote(app: FastifyInstance, bearer: string, invoiceId: string) {
  const draft = await call(app, 'POST', `/invoices/${invoiceId}/credit-notes`, bearer, {
    reasonCode: 'cancellation',
    reason: 'Customer cancelled the job',
  })
  expect(draft.statusCode, draft.body).toBe(201)
  const issued = await call(app, 'POST', `/credit-notes/${draft.json()._id}/issue`, bearer, {})
  expect(issued.statusCode, issued.body).toBe(200)
  return issued.json() as { _id: string; code: string; totalHalalas: number; refundableHalalas: number }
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

  it('refuses a card refund with 503 and writes nothing, while counter refunds stay available', async () => {
    const accountant = await harness.token('accountant')
    const invoice = await issuedInvoice(harness.app, accountant)
    const cn = await issuedCreditNote(harness.app, accountant, invoice._id)

    const response = await call(
      harness.app,
      'POST',
      `/credit-notes/${cn._id}/card-refund`,
      accountant,
      { gatewayPaymentId: '01J0000000000000000000000X' },
      `card-refund-${Math.random()}`,
    )
    expect(response.statusCode, response.body).toBe(503)
    expect(response.json().error.code).toBe('external_dependency_unavailable')
    expect(await rows(sql`select id from gateway_refunds where credit_note_id = ${cn._id}`)).toHaveLength(0)
  })
})

describe('checkout requires an Idempotency-Key, and a replay never double-charges (D-4)', () => {
  it('refuses a keyless checkout, replays a keyed one, and 409s the same key with a different body', async () => {
    const accountant = await harness.token('accountant')
    const invoice = await issuedInvoice(live, accountant)

    /* No key, no charge: the refusal names the header, and nothing was opened
     * at the gateway or in the book. */
    const bare = await call(live, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'hosted' })
    expect(bare.statusCode, bare.body).toBe(400)
    expect(bare.json().error.field).toBe('Idempotency-Key')

    const gatewayInvoicesBefore = moyasar.invoices.size
    const key = freshKey()
    const first = await call(live, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'hosted' }, key)
    expect(first.statusCode, first.body).toBe(201)

    /* The retry that D-4 is about: the same request again — a network replay —
     * returns the original response and opens nothing new. */
    const replay = await call(live, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'hosted' }, key)
    expect(replay.statusCode, replay.body).toBe(201)
    expect(replay.json()).toEqual(first.json())

    /* Exactly one charge exists, on both sides of the wire: one
     * gateway_payments row, and one hosted invoice opened at Moyasar. */
    const opened = await rows<{ n: number }>(
      sql`select count(*)::int as n from gateway_payments
           where invoice_id = ${invoice._id} and deleted_at is null`,
    )
    expect(opened[0]?.n, 'a replayed checkout must not open a second charge').toBe(1)
    expect(moyasar.invoices.size - gatewayInvoicesBefore, 'the gateway saw exactly one checkout').toBe(1)

    /* The same key with a different body is a caller bug, refused — not
     * replayed, not charged. */
    const different = await call(
      live, 'POST', `/invoices/${invoice._id}/checkout`, accountant,
      { mode: 'hosted', amountHalalas: 1_000 }, key,
    )
    expect(different.statusCode, different.body).toBe(409)
    expect(moyasar.invoices.size - gatewayInvoicesBefore).toBe(1)
  })
})

describe('Moyasar hosted checkout → webhook capture', () => {
  it('opens a hosted page through the Moyasar API with halalas and our ids in metadata', async () => {
    const accountant = await harness.token('accountant')
    const invoice = await issuedInvoice(live, accountant)

    const publicConfig = (await call(live, 'GET', '/payments/gateway', accountant)).json()
    expect(publicConfig).toEqual({ provider: 'moyasar', publishableKey: 'pk_test_contract_suite', currency: 'SAR', mock: false })
    expect(JSON.stringify(publicConfig)).not.toContain(SECRET_KEY)

    const checkout = await call(live, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'hosted' }, freshKey())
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

  it('captures once on a signed webhook, posts Dr card clearing / Cr receivables, and ignores redelivery', async () => {
    const accountant = await harness.token('accountant')
    const invoice = await issuedInvoice(live, accountant)
    const checkout = (await call(live, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'hosted' }, freshKey())).json()
    const ref = [...moyasar.invoices.values()].at(-1)?.id as string

    /* Before the customer pays, a confirm finds nothing to capture. */
    const early = await call(live, 'POST', `/gateway-payments/${checkout.gatewayPayment._id}/confirm`, accountant)
    expect(early.json().outcome).toBe('pending')

    moyasar.pay(ref)
    const payment = (moyasar.invoices.get(ref)?.payments as Record<string, unknown>[])[0] as Record<string, unknown>
    const before = { cash: await cardMoney(), ar: await balance('1100'), revenue: await balance('4000') }

    const first = await signedWebhook(paidEvent('evt_hosted_1', payment))
    expect(first.statusCode, first.body).toBe(200)
    expect(first.json()).toMatchObject({ received: true, duplicate: false, outcome: 'captured' })

    const recorded = await paymentsFor(invoice._id)
    expect(recorded).toHaveLength(1)
    expect(Number(recorded[0]?.amount_halalas)).toBe(invoice.totalHalalas)
    expect(recorded[0]?.reference).toBe(payment.id)

    const [entry] = await rows<{ id: string }>(sql`select id from journal_entries where source = 'payment' and source_id = ${recorded[0]?.id}`)
    expect(entry, 'a capture must post through accounting/posting.ts').toBeTruthy()
    expect(await cardMoney()).toEqual(capturedSides(before.cash, invoice.totalHalalas))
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
    expect(await cardMoney()).toEqual(capturedSides(before.cash, invoice.totalHalalas))
    const [row] = await rows<{ status: string; paid_halalas: string }>(sql`select status, paid_halalas from invoices where id = ${invoice._id}`)
    expect(row?.status).toBe('paid')
  })

  it('re-reads the gateway: a webhook claiming "paid" for an unpaid checkout captures nothing', async () => {
    const accountant = await harness.token('accountant')
    const invoice = await issuedInvoice(live, accountant)
    const checkout = (await call(live, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'hosted' }, freshKey())).json()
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
    const checkout = (await call(live, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'hosted' }, freshKey())).json()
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
    }, freshKey())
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
    const cashBefore = await cardMoney()

    const declined = (
      await call(live, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'token', token: 'token_declined_1' }, freshKey())
    ).json()
    moyasar.pay([...moyasar.payments.values()].at(-1)?.id as string, { fail: true })
    const failed = await call(live, 'POST', `/gateway-payments/${declined.gatewayPayment._id}/confirm`, accountant)
    expect(failed.json().outcome).toBe('failed')
    expect(failed.json().gatewayPayment.failureReason).toBe('INSUFFICIENT_FUNDS')

    const short = (
      await call(live, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'token', token: 'token_short_1' }, freshKey())
    ).json()
    moyasar.pay([...moyasar.payments.values()].at(-1)?.id as string, { amount: 100 })
    const unapplied = await call(live, 'POST', `/gateway-payments/${short.gatewayPayment._id}/confirm`, accountant)
    expect(unapplied.json().outcome).toBe('unapplied')

    expect(await paymentsFor(invoice._id)).toHaveLength(0)
    expect(await cardMoney()).toEqual(cashBefore)
  })
})

describe('credit-note refunds to the card, through the gateway', () => {
  async function capturedPayment(bearer: string) {
    const invoice = await issuedInvoice(live, bearer)
    const checkout = (await call(live, 'POST', `/invoices/${invoice._id}/checkout`, bearer, { mode: 'hosted' }, freshKey())).json()
    moyasar.pay([...moyasar.invoices.values()].at(-1)?.id as string)
    const confirm = await call(live, 'POST', `/gateway-payments/${checkout.gatewayPayment._id}/confirm`, bearer)
    expect(confirm.json().outcome).toBe('captured')
    return { invoice, gatewayPaymentId: checkout.gatewayPayment._id as string }
  }
  const refundCalls = () => moyasar.requests.filter((r) => r.path.endsWith('/refund')).length

  it('refunds the card, then records the credit-note refund and posts Dr 2300 / Cr outstanding payments', async () => {
    const accountant = await harness.token('accountant')
    const { invoice, gatewayPaymentId } = await capturedPayment(accountant)
    const cn = await issuedCreditNote(live, accountant, invoice._id)
    expect(cn.refundableHalalas).toBe(invoice.totalHalalas)
    const before = { cash: await cardMoney(), refunds: await balance('2300') }
    const refund = 23_000

    const response = await call(
      live,
      'POST',
      `/credit-notes/${cn._id}/card-refund`,
      accountant,
      { gatewayPaymentId, amountHalalas: refund },
      `card-refund-${Math.random()}`,
    )
    expect(response.statusCode, response.body).toBe(201)
    const body = response.json()
    expect(body.gatewayRefund.status).toBe('refunded')
    expect(body.gatewayRefund.creditNoteRefundId).toBe(body.refund._id)
    expect(body.refund.amountHalalas).toBe(refund)
    expect(body.refund.method).toBe('Card (moyasar)')
    expect(body.creditNote.refundedHalalas).toBe(refund)

    const refundCall = lastRequest(moyasar, (r) => r.path.endsWith('/refund'))
    expect(JSON.parse(refundCall?.body ?? '{}')).toEqual({ amount: refund })

    expect(await cardMoney()).toEqual(refundedSides(before.cash, refund))
    expect(await balance('2300')).toBe(before.refunds - refund) // the payable owed to the customer, drawn down

    const [gp] = await rows<{ status: string; refunded_halalas: string }>(
      sql`select status, refunded_halalas from gateway_payments where id = ${gatewayPaymentId}`,
    )
    expect(gp?.status).toBe('partially_refunded')
    expect(Number(gp?.refunded_halalas)).toBe(refund)

    const tooMuch = await call(
      live,
      'POST',
      `/credit-notes/${cn._id}/card-refund`,
      accountant,
      { gatewayPaymentId, amountHalalas: invoice.totalHalalas },
      `card-refund-${Math.random()}`,
    )
    expect(tooMuch.statusCode, tooMuch.body).toBe(422)
  })

  it('leaves a refused refund retryable under the same key, and never pays it twice', async () => {
    const accountant = await harness.token('accountant')
    const { invoice, gatewayPaymentId } = await capturedPayment(accountant)
    const cn = await issuedCreditNote(live, accountant, invoice._id)
    const cashBefore = await cardMoney()
    const key = `card-refund-${Math.random()}`
    const body = { gatewayPaymentId }

    moyasar.failNextRefund(502)
    const refused = await call(live, 'POST', `/credit-notes/${cn._id}/card-refund`, accountant, body, key)
    expect(refused.statusCode, refused.body).toBe(503)
    expect(refused.json().error.message).toMatch(/Moyasar/)
    expect(await cardMoney()).toEqual(cashBefore) // nothing posted for money that did not move
    const [failed] = await rows<{ status: string }>(sql`select status from gateway_refunds where idempotency_key = ${key}`)
    expect(failed?.status).toBe('failed')

    const retry = await call(live, 'POST', `/credit-notes/${cn._id}/card-refund`, accountant, body, key)
    expect(retry.statusCode, retry.body).toBe(201)
    expect(retry.json().refund.amountHalalas).toBe(invoice.totalHalalas)
    expect(await cardMoney()).toEqual(refundedSides(cashBefore, invoice.totalHalalas))

    const callsAfterRetry = refundCalls()
    const replay = await call(live, 'POST', `/credit-notes/${cn._id}/card-refund`, accountant, body, key)
    expect(replay.statusCode).toBe(201)
    expect(replay.json()).toEqual(retry.json())
    expect(refundCalls()).toBe(callsAfterRetry)
    expect(await rows(sql`select id from credit_note_refunds where credit_note_id = ${cn._id}`)).toHaveLength(1)

    const fresh = await call(live, 'POST', `/credit-notes/${cn._id}/card-refund`, accountant, body, `card-refund-${Math.random()}`)
    expect(fresh.statusCode, fresh.body).toBe(422) // nothing left to refund
  })

  it('keeps a refund the gateway paid but the books could not record out of the retryable state', async () => {
    /* The database refuses step B's `refunded` write for this one key, after
     * the gateway has already paid — the window the shared catch used to mark
     * `failed`, which a retry then sent to the gateway a second time. A
     * trigger through the admin (migration) role is the failure injection. */
    const accountant = await harness.token('accountant')
    const { invoice, gatewayPaymentId } = await capturedPayment(accountant)
    const cn = await issuedCreditNote(live, accountant, invoice._id)
    const cashBefore = await cardMoney()
    const key = `boom-card-refund-${Math.random()}`
    const body = { gatewayPaymentId }
    const admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 1)
    try {
      await admin.db.execute(
        sql.raw(`CREATE OR REPLACE FUNCTION test_refuse_refunded() RETURNS trigger LANGUAGE plpgsql AS $$
          BEGIN RAISE EXCEPTION 'injected: recording the refund failed'; END $$`),
      )
      await admin.db.execute(sql.raw('DROP TRIGGER IF EXISTS test_refuse_refunded ON gateway_refunds'))
      await admin.db.execute(
        sql.raw(`CREATE TRIGGER test_refuse_refunded BEFORE UPDATE ON gateway_refunds FOR EACH ROW
          WHEN (NEW.status = 'refunded' AND NEW.idempotency_key LIKE 'boom-%')
          EXECUTE FUNCTION test_refuse_refunded()`),
      )
      const callsBefore = refundCalls()
      const first = await call(live, 'POST', `/credit-notes/${cn._id}/card-refund`, accountant, body, key)
      expect(first.statusCode, first.body).toBe(500)
      expect(refundCalls()).toBe(callsBefore + 1) // the gateway did pay

      const [row] = await rows<{ status: string; provider_refund_ref: string | null; failure_reason: string | null }>(
        sql`select status, provider_refund_ref, failure_reason from gateway_refunds where idempotency_key = ${key}`,
      )
      expect(row?.status).toBe('processing') // never `failed`: money left the account
      expect(row?.provider_refund_ref).toBeTruthy() // kept for reconciliation
      expect(row?.failure_reason).toMatch(/Refunded at the gateway/)

      const retry = await call(live, 'POST', `/credit-notes/${cn._id}/card-refund`, accountant, body, key)
      expect(retry.statusCode, retry.body).toBe(409)
      expect(retry.json().error.message).toMatch(/already refunded this .* Reconcile/)
      expect(refundCalls()).toBe(callsBefore + 1) // and never a second time
      expect(await cardMoney()).toEqual(cashBefore) // nothing posted twice, or at all, yet

      /* The amount stays reserved against the card payment and the note, so
       * a fresh key cannot refund it again either. */
      const fresh = await call(live, 'POST', `/credit-notes/${cn._id}/card-refund`, accountant, body, `card-refund-${Math.random()}`)
      expect(fresh.statusCode, fresh.body).toBe(422)
      expect(refundCalls()).toBe(callsBefore + 1)
    } finally {
      await admin.db.execute(sql.raw('DROP TRIGGER IF EXISTS test_refuse_refunded ON gateway_refunds'))
      await admin.db.execute(sql.raw('DROP FUNCTION IF EXISTS test_refuse_refunded()'))
      await admin.close()
    }
  })

  it('requires an Idempotency-Key, and refuses a payment from another invoice', async () => {
    const accountant = await harness.token('accountant')
    const { invoice } = await capturedPayment(accountant)
    const other = await capturedPayment(accountant)
    const cn = await issuedCreditNote(live, accountant, invoice._id)

    const noKey = await call(live, 'POST', `/credit-notes/${cn._id}/card-refund`, accountant, {
      gatewayPaymentId: other.gatewayPaymentId,
    })
    expect(noKey.statusCode).toBe(400)

    const wrong = await call(
      live,
      'POST',
      `/credit-notes/${cn._id}/card-refund`,
      accountant,
      { gatewayPaymentId: other.gatewayPaymentId },
      `card-refund-${Math.random()}`,
    )
    expect(wrong.statusCode, wrong.body).toBe(400)
  })

  it('is refused to a role that cannot pay money out', async () => {
    const advisor = await harness.token('advisor')
    const accountant = await harness.token('accountant')
    const { invoice, gatewayPaymentId } = await capturedPayment(accountant)
    const cn = await issuedCreditNote(live, accountant, invoice._id)
    const response = await call(
      live,
      'POST',
      `/credit-notes/${cn._id}/card-refund`,
      advisor,
      { gatewayPaymentId },
      `card-refund-${Math.random()}`,
    )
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
