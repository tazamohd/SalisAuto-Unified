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
import { cardConfig, connectWorkshop, RETURN_URL, useSealingKey, webhookUrl } from './card-account-fixture'
import { workshopGateways } from '../src/modules/payments/card-account.service'
import { credentialSealer } from '../src/integrations/center/service'
import { createDb } from '../src/db/client'
import { runCardReconcileTick } from '../src/jobs/card-payments'
import { ledgerFor } from '../src/routes/payments'
import { ceilingHalalas, SEED, startHarness, type Harness } from './harness'
import { givenIdFor } from '../src/integrations/payments'
import { lastRequest, startMoyasarMock, type ChargeFault, type MoyasarMock } from './provider-mocks'

const SECRET_KEY = 'sk_test_contract_suite'
const WEBHOOK_SECRET = 'whsec_contract_suite'

const KEYS = { secretKey: SECRET_KEY, publishableKey: 'pk_test_contract_suite', webhookSecret: WEBHOOK_SECRET }
let accountId = ''

let harness: Harness
let moyasar: MoyasarMock
let live: FastifyInstance

beforeAll(async () => {
  useSealingKey()
  harness = await startHarness()
  moyasar = await startMoyasarMock(SECRET_KEY)
  live = await buildApp({ db: harness.handle.db, env: harness.env, integrationConfig: cardConfig(`${moyasar.url}/v1`) })
  await live.ready()
  accountId = await connectWorkshop(live, harness, KEYS)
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

/** An issued invoice, by default for 1,000.00 SAR net + 15% VAT = 1,150.00 SAR. */
async function issuedInvoice(app: FastifyInstance, bearer: string, unitPriceHalalas = 100_000) {
  const created = await call(
    app,
    'POST',
    '/invoices',
    bearer,
    {
      customerName: 'Card Payer',
      dueDate: '2031-12-31',
      lines: [{ description: 'Brake service', kind: 'labour', qty: 1, unitPriceHalalas }],
    },
    `inv-${Math.random().toString(36).slice(2)}`,
  )
  expect(created.statusCode, created.body).toBe(201)
  const invoice = created.json() as { _id: string; code: string; totalHalalas: number; taxHalalas: number }
  const issued = await call(app, 'POST', `/invoices/${invoice._id}/issue`, bearer, {})
  expect(issued.statusCode, issued.body).toBe(200)
  return invoice
}

/** Moyasar echoes the webhook's secret in the body as `secret_token`. */
function signedWebhook(body: Record<string, unknown>, secret = WEBHOOK_SECRET) {
  return live.inject({
    method: 'POST',
    url: webhookUrl(SEED.orgId, accountId),
    headers: { 'content-type': 'application/json' },
    payload: JSON.stringify({ ...body, secret_token: secret }),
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
  it('refuses checkout with 503 and writes nothing', async () => {
    const accountant = await harness.token('accountant')
    const invoice = await issuedInvoice(harness.app, accountant)

    const config = await call(harness.app, 'GET', `/payments/gateway?invoiceId=${invoice._id}`, accountant)
    expect(config.statusCode).toBe(503)
    expect(config.json().error.code).toBe('external_dependency_unavailable')
    expect(config.json().error.message).not.toContain('MOYASAR')

    const checkout = await call(harness.app, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'hosted' })
    expect(checkout.statusCode).toBe(503)
    expect(checkout.body).not.toContain('redirectUrl')
    const written = await rows(sql`select id from gateway_payments where invoice_id = ${invoice._id}`)
    expect(written).toHaveLength(0)
  })

  it('refuses a webhook rather than accepting it', async () => {
    const response = await harness.app.inject({
      method: 'POST',
      url: webhookUrl(SEED.orgId, accountId),
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ id: 'evt', type: 'payment_paid', data: {}, secret_token: WEBHOOK_SECRET }),
    })
    expect(response.statusCode).toBe(401)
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

    const publicConfig = (await call(live, 'GET', `/payments/gateway?invoiceId=${invoice._id}`, accountant)).json()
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
    /* For an invoice `callback_url` would be a server notification. */
    expect(payload.success_url).toBe(RETURN_URL)
    expect(payload.back_url).toBe(RETURN_URL)
    expect(payload).not.toHaveProperty('callback_url')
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

  it('rejects a webhook with a missing or wrong secret, before touching anything', async () => {
    const event = paidEvent('evt_unsigned', { id: 'pay_x', status: 'paid', amount: 1, currency: 'SAR' })
    const unsigned = await live.inject({
      method: 'POST',
      url: webhookUrl(SEED.orgId, accountId),
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify(event),
    })
    expect(unsigned.statusCode).toBe(401)

    const wrong = await signedWebhook(paidEvent('evt_wrong_key', { id: 'pay_x' }), 'not-the-secret-at-all')
    expect(wrong.statusCode).toBe(401)

    const recorded = await rows(sql`select id from webhook_events where event_id like '%evt_unsigned' or event_id like '%evt_wrong_key'`)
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
    }, freshKey())
    expect(checkout.statusCode, checkout.body).toBe(201)
    expect(checkout.json().redirectUrl).toMatch(/^https:\/\/3ds\.moyasar\.test\//)
    const sent = JSON.parse(lastRequest(moyasar, (r) => r.path === '/v1/payments' && r.method === 'POST')?.body ?? '{}')
    expect(sent.source).toEqual({ type: 'token', token: 'token_from_moyasar_js_123' })
    expect(sent.amount).toBe(invoice.totalHalalas)

    const ref = [...moyasar.payments.values()].at(-1)?.id as string
    moyasar.pay(ref)
    const confirm = await call(live, 'POST', `/gateway-payments/${checkout.json().gatewayPayment._id}/confirm`, accountant)
    expect(confirm.json().outcome).toBe('captured')
    expect(confirm.json().invoice.status).toBe('paid')
    expect(confirm.json().invoice.balanceHalalas).toBe(0)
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

describe('a token charge carries one given_id for its whole life', () => {
  const UUID_V5 = /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

  /** One token checkout, with what was sent to and is held by the gateway. */
  async function charge(faults: ChargeFault[] = [], invoiceId?: string) {
    const accountant = await harness.token('accountant')
    const id = invoiceId ?? (await issuedInvoice(live, accountant))._id
    const [asked, held] = [moyasar.requests.length, moyasar.payments.size]
    moyasar.onNextCharges(...faults)
    const response = await call(
      live, 'POST', `/invoices/${id}/checkout`, accountant, { mode: 'token', token: 'token_given_id_suite' }, freshKey(),
    )
    const sent = moyasar.requests
      .slice(asked)
      .filter((r) => r.method === 'POST' && r.path === '/v1/payments')
      .map((r) => JSON.parse(r.body) as Record<string, unknown>)
    const attempts = await rows<{ id: string; status: string; provider_ref: string | null; failure_reason: string | null }>(
      sql`select id, status, provider_ref, failure_reason from gateway_payments where invoice_id = ${id} order by created_at, id`,
    )
    return { accountant, invoiceId: id, response, sent, attempts, row: attempts.at(-1)!, made: moyasar.payments.size - held }
  }

  it('derives the same UUID from the same attempt, for ever, and another from another', () => {
    expect(givenIdFor('01J0000000000000000000000X')).toBe('b4a15104-0eaf-5e39-aae5-62535c291830')
    const ids = Array.from({ length: 2_000 }, (_, i) => givenIdFor(`01J${String(i).padStart(23, '0')}`))
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.every((id) => UUID_V5.test(id))).toBe(true)
  })

  it('sends the id of the stored attempt, and the payment made has it', async () => {
    const { response, sent, row, made } = await charge()
    expect(response.statusCode, response.body).toBe(201)
    expect(sent.map((body) => body.given_id)).toEqual([givenIdFor(row.id)])
    expect(row.provider_ref).toBe(givenIdFor(row.id))
    expect(made).toBe(1)
  })

  it('does not send one when opening a hosted page, which is an invoice', async () => {
    const accountant = await harness.token('accountant')
    const invoice = await issuedInvoice(live, accountant)
    await call(live, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'hosted' }, freshKey())
    const sent = lastRequest(moyasar, (r) => r.method === 'POST' && r.path === '/v1/invoices')
    expect(JSON.parse(sent!.body)).not.toHaveProperty('given_id')
  })

  it.each(['charged_then_dropped', 'charged_then_500', 'not_charged_503'] as const)(
    'resends the same request after %s: one payment, captured once',
    async (fault) => {
      const { accountant, invoiceId, response, sent, attempts, row, made } = await charge([fault])
      expect(response.statusCode, response.body).toBe(201)
      expect(sent).toHaveLength(2)
      expect(sent[1]).toEqual(sent[0])
      expect(made).toBe(1)
      expect(attempts).toHaveLength(1)

      moyasar.pay(row.provider_ref!)
      const confirmed = await call(live, 'POST', `/gateway-payments/${row.id}/confirm`, accountant)
      expect(confirmed.json().outcome).toBe('captured')
      expect(await paymentsFor(invoiceId)).toHaveLength(1)
    },
  )

  it('continues with the payment on file when the resend is told the id is used', async () => {
    const { response, sent, row, made } = await charge(['charged_then_dropped', 'used_given_id'])
    expect(response.statusCode, response.body).toBe(201)
    expect(response.json().redirectUrl).toMatch(/^https:\/\/3ds\.moyasar\.test\//)
    expect(sent).toHaveLength(2)
    expect(row.provider_ref).toBe(givenIdFor(row.id))
    expect(made).toBe(1)
  })

  it.each([
    ['both answers are lost', ['charged_then_dropped', 'charged_then_500'], 2, 1],
    ['the resend is refused, which says nothing of the first send', ['charged_then_dropped', 'rate_limited'], 2, 1],
    ['the id is said to be used and no such payment is found', ['used_given_id'], 1, 0],
  ] as [string, ChargeFault[], number, number][])('stays unknown, blocking a second charge, when %s', async (_why, faults, sends, payments) => {
    const { invoiceId, response, sent, row, made } = await charge(faults)
    expect(response.statusCode).toBe(503)
    expect(sent).toHaveLength(sends)
    expect(made).toBe(payments)
    expect(row).toMatchObject({ status: 'initiated', provider_ref: null })
    expect(row.failure_reason).toMatch(/^outcome unknown/)

    const second = await charge([], invoiceId)
    expect(second.response.statusCode).toBe(409)
    expect(second.sent).toHaveLength(0)
  })

  describe('reconciliation asks the gateway about an attempt whose outcome is unknown', () => {
    /** The job's own instance of the live adapter, some minutes from now. */
    const jobTick = (minutesAhead: number, apiBase = `${moyasar.url}/v1`) =>
      runCardReconcileTick(
        {
          db: harness.handle.db,
          gateways: workshopGateways({
            db: harness.handle.db,
            config: cardConfig(apiBase),
            appEnv: harness.env.APP_ENV as string,
            sealer: credentialSealer(process.env.AUTH_ENCRYPTION_KEY as string, true),
          }),
          ledger: ledgerFor(null),
        },
        new Date(Date.now() + minutesAhead * 60_000),
      )
    const attempt = async (id: string) =>
      (
        await rows<{ status: string; provider_ref: string | null; failure_reason: string | null }>(
          sql`select status, provider_ref, failure_reason from gateway_payments where id = ${id}`,
        )
      )[0]!
    const asksFor = (givenId: string) =>
      moyasar.requests.filter((r) => r.method === 'GET' && r.path === `/v1/payments/${givenId}`).length

    it('finds the charge that was made, waits while it is undecided, and captures it once when paid', async () => {
      const { invoiceId, response, row, made } = await charge(['charged_then_dropped', 'charged_then_500'])
      expect(response.statusCode).toBe(503)
      expect(made).toBe(1)
      const givenId = givenIdFor(row.id)

      /* Not before the attempt has been left to the webhook for ten minutes. */
      await jobTick(5)
      expect(asksFor(givenId)).toBe(0)

      await jobTick(11)
      expect(await attempt(row.id)).toMatchObject({ status: 'initiated', provider_ref: givenId, failure_reason: null })
      expect(await paymentsFor(invoiceId)).toHaveLength(0)

      moyasar.pay(givenId)
      await jobTick(40)
      expect((await attempt(row.id)).status).toBe('paid')
      await jobTick(120)
      expect(await paymentsFor(invoiceId)).toHaveLength(1)
    })

    it('frees the invoice for a new charge when the gateway holds no payment under the id', async () => {
      const { invoiceId, response, row, made } = await charge(['used_given_id'])
      expect(response.statusCode).toBe(503)
      expect(made).toBe(0)

      await jobTick(11)
      const closed = await attempt(row.id)
      expect(closed.status).toBe('failed')
      expect(closed.failure_reason).toMatch(/holds no payment for this attempt/)

      const again = await charge([], invoiceId)
      expect(again.response.statusCode, again.response.body).toBe(201)
      expect(again.row.id).not.toBe(row.id)
    })

    it('leaves the attempt open, still blocking a second charge, when the gateway cannot be asked', async () => {
      const { invoiceId, row } = await charge(['charged_then_dropped', 'charged_then_500'])
      await jobTick(11, 'http://127.0.0.1:9/v1')
      expect(await attempt(row.id)).toMatchObject({ status: 'initiated', provider_ref: null })
      expect((await charge([], invoiceId)).response.statusCode).toBe(409)
    })

    it('does not adopt a payment that carries another attempt’s ids', async () => {
      const { invoiceId, row } = await charge(['charged_then_dropped', 'charged_then_500'])
      const givenId = givenIdFor(row.id)
      moyasar.payments.get(givenId)!.metadata = { gateway_payment_id: 'someone-else', org_id: 'someone-else' }
      moyasar.pay(givenId)
      await jobTick(11)
      expect(asksFor(givenId)).toBeGreaterThan(0)
      expect(await attempt(row.id)).toMatchObject({ status: 'initiated', provider_ref: null })
      expect(await paymentsFor(invoiceId)).toHaveLength(0)
    })

    it('still expires an attempt after a day when the gateway cannot be asked', async () => {
      const { row } = await charge(['charged_then_dropped', 'charged_then_500'])
      await jobTick(25 * 60, 'http://127.0.0.1:9/v1')
      expect(await attempt(row.id)).toMatchObject({ status: 'expired', provider_ref: null })
    })
  })

  it('does not resend a definite refusal', async () => {
    const { response, sent, row } = await charge(['rate_limited'])
    expect(response.statusCode).toBe(503)
    expect(sent).toHaveLength(1)
    expect(row.status).toBe('failed')
  })

  it('gives a second attempt on the same invoice an id of its own', async () => {
    const first = await charge()
    moyasar.pay(first.row.provider_ref!, { fail: true })
    await call(live, 'POST', `/gateway-payments/${first.row.id}/confirm`, first.accountant)
    const second = await charge([], first.invoiceId)
    expect(second.response.statusCode, second.response.body).toBe(201)
    expect(second.attempts).toHaveLength(2)
    expect(second.sent[0]!.given_id).toBe(givenIdFor(second.row.id))
    expect(second.sent[0]!.given_id).not.toBe(first.sent[0]!.given_id)
  })
})

describe('credit-note refunds to the card, through the gateway', () => {
  async function capturedPayment(bearer: string, unitPriceHalalas?: number) {
    const invoice = await issuedInvoice(live, bearer, unitPriceHalalas)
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

    /* A definite refusal. A 5xx is an unknown outcome and stays `processing`
     * (`customer-card-payments.test.ts`). */
    moyasar.failNextRefund(400)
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

  it('settles a refund whose reply was a 502 from the gateway record, booking it once', async () => {
    const accountant = await harness.token('accountant')
    const { invoice, gatewayPaymentId } = await capturedPayment(accountant)
    const cn = await issuedCreditNote(live, accountant, invoice._id)
    const cashBefore = await cardMoney()
    const key = `card-refund-${Math.random()}`
    const body = { gatewayPaymentId }

    moyasar.failNextRefund(502)
    await call(live, 'POST', `/credit-notes/${cn._id}/card-refund`, accountant, body, key)
    const [row] = await rows<{ id: string; status: string }>(sql`select id, status from gateway_refunds where idempotency_key = ${key}`)
    expect(row?.status).toBe('processing')

    /* The gateway's own record says the money did go back. */
    const [gp] = await rows<{ provider_payment_id: string }>(
      sql`select provider_payment_id from gateway_payments where id = ${gatewayPaymentId}`,
    )
    moyasar.payments.get(gp!.provider_payment_id)!.refunded = invoice.totalHalalas

    const resolved = await call(live, 'POST', `/gateway-refunds/${row!.id}/resolve`, accountant, {})
    expect(resolved.statusCode, resolved.body).toBe(200)
    expect(resolved.json().outcome).toBe('refunded')
    expect(await cardMoney()).toEqual(refundedSides(cashBefore, invoice.totalHalalas))

    const callsBefore = refundCalls()
    const retry = await call(live, 'POST', `/credit-notes/${cn._id}/card-refund`, accountant, body, key)
    expect(retry.statusCode, retry.body).toBe(201)
    expect(refundCalls()).toBe(callsBefore)
    expect(await rows(sql`select id from credit_note_refunds where credit_note_id = ${cn._id}`)).toHaveLength(1)
  })

  describe('a refund that left the card and is not in the books yet', () => {
    /* A second instance of the live adapter, for the job. */
    const jobTick = () =>
      runCardReconcileTick(
        {
          db: harness.handle.db,
          gateways: workshopGateways({
            db: harness.handle.db,
            config: cardConfig(`${moyasar.url}/v1`),
            appEnv: harness.env.APP_ENV as string,
            sealer: credentialSealer(process.env.AUTH_ENCRYPTION_KEY as string, true),
          }),
          ledger: ledgerFor(null),
        },
        new Date(Date.now() + 11 * 60_000),
      )
    const booked = (creditNoteId: string) =>
      rows<{ amount_halalas: string }>(sql`select amount_halalas from credit_note_refunds where credit_note_id = ${creditNoteId}`)

    /** A credit note with 46,000 left (the rest went back over the counter),
     *  whose card refund of that 46,000 lost its reply. */
    async function lostRefund() {
      const accountant = await harness.token('accountant')
      const { invoice, gatewayPaymentId } = await capturedPayment(accountant)
      const cn = await issuedCreditNote(live, accountant, invoice._id)
      const amount = 46_000
      const counter = await counterRefund(accountant, cn._id, cn.refundableHalalas - amount)
      expect(counter.statusCode, counter.body).toBe(201)
      const key = `card-refund-${Math.random()}`
      const body = { gatewayPaymentId, amountHalalas: amount }
      moyasar.failNextRefund(502)
      await cardRefund(accountant, cn._id, body, key)
      const [gp] = await rows<{ provider_payment_id: string }>(
        sql`select provider_payment_id from gateway_payments where id = ${gatewayPaymentId}`,
      )
      moyasar.payments.get(gp!.provider_payment_id)!.refunded = amount
      const [row] = await rows<{ id: string }>(sql`select id from gateway_refunds where idempotency_key = ${key}`)
      return { accountant, invoice, cn, key, body, amount, refundId: row!.id }
    }
    const counterRefund = (bearer: string, cn: string, amountHalalas: number) =>
      call(live, 'POST', `/credit-notes/${cn}/refund`, bearer, { amountHalalas, method: 'Cash' }, `counter-${Math.random()}`)
    const cardRefund = (bearer: string, cn: string, body: unknown, key = `card-refund-${Math.random()}`) =>
      call(live, 'POST', `/credit-notes/${cn}/card-refund`, bearer, body, key)

    async function expectNotPayableAgain(refund: Awaited<ReturnType<typeof lostRefund>>) {
      const sent = refundCalls()
      const card = await cardRefund(refund.accountant, refund.cn._id, refund.body)
      expect(card.statusCode, card.body).toBe(422)
      const cash = await counterRefund(refund.accountant, refund.cn._id, refund.amount)
      expect(cash.statusCode, cash.body).toBe(422)
      expect(refundCalls()).toBe(sent)
      expect(await booked(refund.cn._id)).toHaveLength(1)
    }

    it('cannot be paid again once the job has settled it, and is booked exactly once', async () => {
      const refund = await lostRefund()
      await jobTick()
      const listed = await call(live, 'GET', '/gateway-payments/attention', refund.accountant)
      expect(listed.json().refunds).toEqual(
        expect.arrayContaining([expect.objectContaining({ _id: refund.refundId, status: 'refunded' })]),
      )
      await expectNotPayableAgain(refund)

      const calls = await Promise.all(
        Array.from({ length: 8 }, (_, i) =>
          i % 2
            ? cardRefund(refund.accountant, refund.cn._id, refund.body, refund.key)
            : call(live, 'POST', `/gateway-refunds/${refund.refundId}/resolve`, refund.accountant, {}),
        ),
      )
      expect(calls.filter((r) => r.statusCode >= 500).map((r) => r.body)).toEqual([])
      expect((await booked(refund.cn._id)).map((r) => Number(r.amount_halalas)).sort()).toEqual([46_000, 69_000])
    })

    it('cannot be paid again when recording it failed after the gateway paid, and a retry books it', async () => {
      const refund = await lostRefund()
      await jobTick()
      const admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 1)
      try {
        await admin.db.execute(
          sql.raw(`CREATE OR REPLACE FUNCTION test_refuse_booking() RETURNS trigger LANGUAGE plpgsql AS $$
            BEGIN RAISE EXCEPTION 'injected: booking failed'; END $$`),
        )
        await admin.db.execute(
          sql.raw(`CREATE TRIGGER test_refuse_booking BEFORE INSERT ON credit_note_refunds FOR EACH ROW
            WHEN (NEW.amount_halalas = 46000) EXECUTE FUNCTION test_refuse_booking()`),
        )
        const failed = await cardRefund(refund.accountant, refund.cn._id, refund.body, refund.key)
        expect(failed.statusCode, failed.body).toBe(500)
        await expectNotPayableAgain(refund)
      } finally {
        await admin.db.execute(sql.raw('DROP TRIGGER IF EXISTS test_refuse_booking ON credit_note_refunds'))
        await admin.db.execute(sql.raw('DROP FUNCTION IF EXISTS test_refuse_booking()'))
        await admin.close()
      }
      const retry = await cardRefund(refund.accountant, refund.cn._id, refund.body, refund.key)
      expect(retry.statusCode, retry.body).toBe(201)
      expect(await booked(refund.cn._id)).toHaveLength(2)
    })

    it('is held to the approval limit of the person sending it to the card', async () => {
      const owner = await harness.token('owner')
      const accountant = await harness.token('accountant')
      const limit = ceilingHalalas('accountant')!
      const { gatewayPaymentId, invoice } = await capturedPayment(owner, 3_000_000)
      const cn = await issuedCreditNote(live, owner, invoice._id)
      const sent = refundCalls()

      const over = await cardRefund(accountant, cn._id, { gatewayPaymentId, amountHalalas: limit + 1 })
      expect(over.statusCode, over.body).toBe(403)
      expect(refundCalls()).toBe(sent)
      const within = await cardRefund(accountant, cn._id, { gatewayPaymentId, amountHalalas: limit })
      expect(within.statusCode, within.body).toBe(201)
    })

    it('counts towards the approval limit of the next counter refund', async () => {
      const owner = await harness.token('owner')
      const accountant = await harness.token('accountant')
      const limit = ceilingHalalas('accountant')!
      const { invoice, gatewayPaymentId } = await capturedPayment(owner, 3_000_000)
      const cn = await issuedCreditNote(live, owner, invoice._id)
      expect(invoice.totalHalalas).toBeGreaterThan(limit)

      const held = 2_000_000
      moyasar.failNextRefund(502)
      await cardRefund(owner, cn._id, { gatewayPaymentId, amountHalalas: held })

      const over = await counterRefund(accountant, cn._id, limit - held + 1)
      expect(over.statusCode, over.body).toBe(403)
      const within = await counterRefund(accountant, cn._id, limit - held)
      expect(within.statusCode, within.body).toBe(201)
    })

    it.each(['invoices', 'gateway_payments'] as const)(
      'waits for the %s row before locking anything behind it',
      async (table) => {
        const refund = await lostRefund()
        await jobTick()
        /* gp -> invoice -> credit note -> refund is the one order. While `table`
         * is held, a waiting request must hold nothing later in it. */
        const target = table === 'invoices' ? refund.invoice._id : refund.body.gatewayPaymentId
        const behind = table === 'invoices' ? ['gateway_refunds', refund.refundId] : ['invoices', refund.invoice._id]
        const admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 1)
        let waiting: ReturnType<typeof cardRefund> | undefined
        try {
          await admin.db.transaction(async (tx) => {
            await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
            await tx.execute(sql`select id from ${sql.identifier(table)} where id = ${target} for update`)
            waiting = Promise.resolve(
              table === 'invoices'
                ? call(live, 'POST', `/gateway-refunds/${refund.refundId}/resolve`, refund.accountant, {})
                : cardRefund(refund.accountant, refund.cn._id, refund.body),
            )
            await new Promise((resolve) => setTimeout(resolve, 700))
            await tx.execute(sql`select id from ${sql.identifier(behind[0]!)} where id = ${behind[1]} for update nowait`)
          })
        } finally {
          await waiting
          await admin.close()
        }
      },
    )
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
    /* Deployment-wide nothing is live: each workshop connects its own account. */
    expect(on.integrations.find((i: { id: string }) => i.id === 'payments')).toMatchObject({ configured: false, state: expect.stringMatching(/own/) })
  })
})
