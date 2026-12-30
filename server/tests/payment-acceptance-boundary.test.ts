/** MVP-18 — the payment-acceptance boundary, pinned for an operator run.
 *
 *  This suite is the fixture half of `docs/gov-access/payment-acceptance.md`.
 *  Every scenario an authorised operator is asked to perform against the live
 *  gateway is modelled here against a local HTTP mock of the provider, so the
 *  procedure is proved before any real money moves — and so the live run has
 *  something to compare against when it disagrees.
 *
 *  It pins only what the existing gateway suite (`payments-gateway.test.ts`)
 *  does not already pin:
 *
 *   1. with no gateway configured, the Phase-1 collection procedure still
 *      works — an invoice is settled by a counter payment and no gateway row
 *      is created — while the gateway itself keeps refusing explicitly;
 *   2. the `mock` transport is honest at every surface: responses carry
 *      `mock: true`, diagnostics report `configured: false`, and a webhook is
 *      refused rather than accepted;
 *   3. amount **and** currency are verified: a capture with the right amount
 *      in the wrong currency is `unapplied`, posted nowhere, and left visible
 *      for a person to refund;
 *   4. the reconciliation queries in §5 of the pack balance after a capture
 *      and a partial refund.
 *
 *  No test here reaches a provider: the only Moyasar endpoint is the local
 *  mock the suite starts on 127.0.0.1.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth'
import { buildApp } from '../src/app'
import { loadIntegrationConfig } from '../src/integrations/config'
import { startHarness, SEED, type Harness } from './harness'
import { cardConfig, connectWorkshop, useSealingKey } from './card-account-fixture'
import { startMoyasarMock, type MoyasarMock } from './provider-mocks'

const SECRET_KEY = 'sk_test_mvp18_fixture'
const PUBLISHABLE_KEY = 'pk_test_mvp18_fixture'
const WEBHOOK_SECRET = 'whsec_mvp18_fixture'

let harness: Harness
let moyasar: MoyasarMock
let live: FastifyInstance
let mock: FastifyInstance
let accountId = ''

beforeAll(async () => {
  useSealingKey()
  harness = await startHarness()
  moyasar = await startMoyasarMock(SECRET_KEY)
  live = await buildApp({ db: harness.handle.db, env: harness.env, integrationConfig: cardConfig(`${moyasar.url}/v1`) })
  await live.ready()
  accountId = await connectWorkshop(live, harness, {
    secretKey: SECRET_KEY,
    publishableKey: PUBLISHABLE_KEY,
    webhookSecret: WEBHOOK_SECRET,
  })
  mock = await buildApp({
    db: harness.handle.db,
    env: harness.env,
    integrationConfig: loadIntegrationConfig({ PAYMENT_GATEWAY: 'mock' }),
  })
  await mock.ready()
}, 120_000)

afterAll(async () => {
  await live?.close()
  await mock?.close()
  await moyasar?.close()
  await harness?.close()
})

function call(
  app: FastifyInstance,
  method: 'GET' | 'POST',
  url: string,
  bearer?: string,
  body?: unknown,
  key?: string,
) {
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

/** An issued invoice for 1,000.00 SAR net + 15% VAT = 1,150.00 SAR. */
async function issuedInvoice(app: FastifyInstance, bearer: string) {
  const created = await call(
    app,
    'POST',
    '/invoices',
    bearer,
    {
      customerName: 'Acceptance Payer',
      dueDate: '2031-12-31',
      lines: [{ description: 'Brake service', kind: 'labour', qty: 1, unitPriceHalalas: 100_000 }],
    },
    `inv-${Math.random().toString(36).slice(2)}`,
  )
  expect(created.statusCode, created.body).toBe(201)
  const invoice = created.json() as { _id: string; code: string; totalHalalas: number }
  const issued = await call(app, 'POST', `/invoices/${invoice._id}/issue`, bearer, {})
  expect(issued.statusCode, issued.body).toBe(200)
  return invoice
}

async function issuedCreditNote(app: FastifyInstance, bearer: string, invoiceId: string) {
  const draft = await call(app, 'POST', `/invoices/${invoiceId}/credit-notes`, bearer, {
    reasonCode: 'cancellation',
    reason: 'Customer cancelled the job',
  })
  expect(draft.statusCode, draft.body).toBe(201)
  const issued = await call(app, 'POST', `/credit-notes/${draft.json()._id}/issue`, bearer, {})
  expect(issued.statusCode, issued.body).toBe(200)
  return issued.json() as { _id: string; code: string; refundableHalalas: number }
}

/* ------------------------------------------------------------------------- */

describe('Phase-1 collection with no gateway configured', () => {
  it('settles an invoice at the counter and writes no gateway row', async () => {
    const accountant = await harness.token('accountant')
    const invoice = await issuedInvoice(harness.app, accountant)

    /* The gateway is explicit about being unavailable — never a form that
     * cannot submit, never a checkout URL that goes nowhere. */
    const config = await call(harness.app, 'GET', `/payments/gateway?invoiceId=${invoice._id}`, accountant)
    expect(config.statusCode).toBe(503)
    expect(config.json().error.code).toBe('external_dependency_unavailable')
    expect(config.json().error.message).not.toContain('MOYASAR')

    const paid = await call(
      harness.app,
      'POST',
      `/invoices/${invoice._id}/payments`,
      accountant,
      { amountHalalas: invoice.totalHalalas, method: 'Cash' },
      `counter-${Math.random().toString(36).slice(2)}`,
    )
    expect(paid.statusCode, paid.body).toBe(201)
    expect(paid.json().invoice.status).toBe('paid')
    expect(paid.json().payment.amountHalalas).toBe(invoice.totalHalalas)

    const [recorded] = await rows<{ n: number }>(
      sql`select count(*)::int as n from payments where invoice_id = ${invoice._id}`,
    )
    expect(Number(recorded?.n)).toBe(1)
    const [gatewayRows] = await rows<{ n: number }>(
      sql`select count(*)::int as n from gateway_payments where invoice_id = ${invoice._id}`,
    )
    expect(Number(gatewayRows?.n), 'a counter payment must not invent a checkout').toBe(0)
  })
})

describe('the mock transport can never be presented as live', () => {
  it('flags every response mock, reports itself unconfigured, and refuses webhooks', async () => {
    const accountant = await harness.token('accountant')
    const manager = await harness.token('manager')
    const invoice = await issuedInvoice(mock, accountant)

    const publicConfig = (await call(mock, 'GET', `/payments/gateway?invoiceId=${invoice._id}`, accountant)).json()
    expect(publicConfig).toEqual({ provider: 'mock', publishableKey: null, currency: 'SAR', mock: true })

    const checkout = await call(mock, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'hosted' }, 'pab-mock-checkout-1')
    expect(checkout.statusCode, checkout.body).toBe(201)
    expect(checkout.json().mock).toBe(true)
    expect(checkout.json().gatewayPayment.status).toBe('initiated')
    expect(checkout.json().redirectUrl).toMatch(/^mock:\/\/checkout\//)

    const confirm = await call(mock, 'POST', `/gateway-payments/${checkout.json().gatewayPayment._id}/confirm`, accountant)
    expect(confirm.json().outcome, confirm.body).toBe('captured')
    expect(confirm.json().gatewayPayment.mock).toBe(true)
    const [payment] = await rows<{ method: string }>(
      sql`select method from payments where invoice_id = ${invoice._id}`,
    )
    expect(payment?.method).toBe('Card (mock gateway)')

    /* Diagnostics is the surface a screen would read: a mock is not a live
     * integration and must not be presented as one. */
    const diagnostics = (await call(mock, 'GET', '/diagnostics/integrations', manager)).json()
    const entry = diagnostics.integrations.find((i: { id: string }) => i.id === 'payments')
    expect(entry).toMatchObject({ configured: false })
    expect(entry.state).toMatch(/mock gateway/)

    const webhook = await mock.inject({
      method: 'POST',
      url: `/api/v1/webhooks/payments/moyasar/${SEED.orgId}/${accountId}`,
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ id: 'evt_mock', type: 'payment_paid', data: {} }),
    })
    expect(webhook.statusCode, webhook.body).toBe(401)
  })
})

describe('amount and currency are both verified at capture', () => {
  it('leaves a same-amount wrong-currency capture unapplied, posted nowhere', async () => {
    const accountant = await harness.token('accountant')
    const invoice = await issuedInvoice(live, accountant)
    const cashBefore = await balance('1000')

    const checkout = (
      await call(live, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'hosted' }, 'pab-live-checkout-1')
    ).json()
    const ref = [...moyasar.invoices.values()].at(-1)?.id as string
    /* The gateway reports the right amount in the wrong currency. */
    const hosted = moyasar.invoices.get(ref) as Record<string, unknown>
    hosted.currency = 'USD'
    moyasar.pay(ref)
    const payment = (hosted.payments as Record<string, unknown>[])[0] as Record<string, unknown>
    expect(payment.currency).toBe('USD')
    expect(payment.amount).toBe(invoice.totalHalalas)

    const confirm = await call(live, 'POST', `/gateway-payments/${checkout.gatewayPayment._id}/confirm`, accountant)
    expect(confirm.json().outcome, confirm.body).toBe('unapplied')
    expect(confirm.json().gatewayPayment.failureReason).toMatch(/USD.*SAR|against a checkout/)
    expect(confirm.json().invoice).toBeNull()

    expect(await balance('1000')).toBe(cashBefore)
    const [recorded] = await rows<{ n: number }>(
      sql`select count(*)::int as n from payments where invoice_id = ${invoice._id}`,
    )
    expect(Number(recorded?.n)).toBe(0)

    /* Visible to the operator as money that moved at the gateway and needs a
     * person: the row, its provider payment id, and the reason. */
    const listed = (await call(live, 'GET', `/invoices/${invoice._id}/gateway-payments`, accountant)).json()
    expect(listed.rows).toHaveLength(1)
    expect(listed.rows[0]).toMatchObject({ status: 'unapplied', amountHalalas: invoice.totalHalalas, mock: false })
    const [row] = await rows<{ provider_payment_id: string | null; failure_reason: string | null }>(
      sql`select provider_payment_id, failure_reason from gateway_payments where id = ${checkout.gatewayPayment._id}`,
    )
    expect(row?.provider_payment_id).toBe(payment.id)
    expect(row?.failure_reason).toMatch(/USD/)
  })
})

/* --------------------------------------------------------- reconciliation */

/**
 * The five queries of §5 in `docs/gov-access/payment-acceptance.md`. Each must
 * return zero after a clean run; each returns rows when there is money to
 * chase. They are run here verbatim, so the procedure the operator is given is
 * one that has been executed, not one that has been written down.
 *
 * They are scoped to the pilot organisation and to the acceptance run's own
 * time window on purpose: the fixture database, like a live tenant, carries
 * earlier money, and a query that mixed it in would report last month's
 * anomalies against this month's run.
 */
async function reconciliation(scope: { orgId: string; since: string }) {
  const { orgId, since } = scope
  const [notRecorded] = await rows<{ n: number }>(sql`
    select count(*)::int as n
    from gateway_payments gp
    where gp.org_id = ${orgId}
      and gp.created_at >= ${since}::timestamptz
      and gp.deleted_at is null
      and gp.status = 'paid'
      and (gp.payment_id is null or not exists (select 1 from payments p where p.id = gp.payment_id))
  `)
  const [amountDrift] = await rows<{ n: number }>(sql`
    select count(*)::int as n
    from gateway_payments gp
    join payments p on p.id = gp.payment_id
    where gp.org_id = ${orgId}
      and gp.created_at >= ${since}::timestamptz
      and gp.deleted_at is null
      and gp.status = 'paid'
      and p.amount_halalas <> gp.amount_halalas
  `)
  const [refundDrift] = await rows<{ n: number }>(sql`
    select count(*)::int as n
    from gateway_payments gp
    where gp.org_id = ${orgId}
      and gp.created_at >= ${since}::timestamptz
      and gp.deleted_at is null
      and gp.refunded_halalas <> coalesce((
        select sum(r.amount_halalas)
        from gateway_refunds r
        where r.gateway_payment_id = gp.id and r.status = 'refunded' and r.deleted_at is null
      ), 0)
  `)
  const [waiting] = await rows<{ n: number }>(sql`
    select count(*)::int as n
    from gateway_refunds
    where org_id = ${orgId} and created_at >= ${since}::timestamptz and deleted_at is null and status <> 'refunded'
  `)
  const [unapplied] = await rows<{ n: number; halalas: string }>(sql`
    select count(*)::int as n, coalesce(sum(amount_halalas), 0)::bigint as halalas
    from gateway_payments
    where org_id = ${orgId} and created_at >= ${since}::timestamptz and deleted_at is null and status = 'unapplied'
  `)
  return {
    notRecorded: Number(notRecorded?.n ?? -1),
    amountDrift: Number(amountDrift?.n ?? -1),
    refundDrift: Number(refundDrift?.n ?? -1),
    waiting: Number(waiting?.n ?? -1),
    unapplied: Number(unapplied?.n ?? -1),
  }
}

describe('the reconciliation procedure in the pack balances', () => {
  it('shows no drift after a capture and a partial card refund', async () => {
    const accountant = await harness.token('accountant')
    const since = new Date().toISOString()
    const invoice = await issuedInvoice(live, accountant)
    const checkout = (
      await call(live, 'POST', `/invoices/${invoice._id}/checkout`, accountant, { mode: 'hosted' }, 'pab-live-checkout-2')
    ).json()
    moyasar.pay([...moyasar.invoices.values()].at(-1)?.id as string)
    const captured = await call(live, 'POST', `/gateway-payments/${checkout.gatewayPayment._id}/confirm`, accountant)
    expect(captured.json().outcome).toBe('captured')

    const cn = await issuedCreditNote(live, accountant, invoice._id)
    const refund = 23_000
    const refunded = await call(
      live,
      'POST',
      `/credit-notes/${cn._id}/card-refund`,
      accountant,
      { gatewayPaymentId: checkout.gatewayPayment._id, amountHalalas: refund },
      `card-refund-${Math.random().toString(36).slice(2)}`,
    )
    expect(refunded.statusCode, refunded.body).toBe(201)
    expect(refunded.json().gatewayRefund.status).toBe('refunded')

    const result = await reconciliation({ orgId: SEED.orgId, since })
    expect(result).toEqual({ notRecorded: 0, amountDrift: 0, refundDrift: 0, waiting: 0, unapplied: 0 })

    /* The other half of reconciliation: the money is where the ledger says it
     * is. One payment of the invoice total in, one refund out. */
    const [recorded] = await rows<{ n: number; halalas: string }>(sql`
      select count(*)::int as n, coalesce(sum(amount_halalas), 0)::bigint as halalas
      from payments where invoice_id = ${invoice._id} and deleted_at is null
    `)
    expect(Number(recorded?.n)).toBe(1)
    expect(Number(recorded?.halalas)).toBe(invoice.totalHalalas)
    const [refunds] = await rows<{ n: number; halalas: string }>(sql`
      select count(*)::int as n, coalesce(sum(amount_halalas), 0)::bigint as halalas
      from gateway_refunds where gateway_payment_id = ${checkout.gatewayPayment._id} and status = 'refunded'
    `)
    expect(Number(refunds?.n)).toBe(1)
    expect(Number(refunds?.halalas)).toBe(refund)
  })
})

async function balance(code: string): Promise<number> {
  const [row] = await rows<{ balance_halalas: string }>(
    sql`select balance_halalas from chart_of_accounts where code = ${code}`,
  )
  return Number(row?.balance_halalas ?? 0)
}
