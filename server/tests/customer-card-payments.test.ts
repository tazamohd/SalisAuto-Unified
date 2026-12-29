/** A customer paying their own invoice by card (`routes/customer-payments.ts`):
 *  the money paths, against a gateway whose answers each test chooses. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { CustomerCardPayment, CustomerCardPaymentsResponse } from '@salis/contract'
import { ONLINE_PAYMENT_NOT_CONFIGURED_MESSAGE } from '@salis/contract'
import { buildApp } from '../src/app'
import { fixedGateways, givenIdFor } from '../src/integrations/payments'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { branches, customers, gatewayPayments, invoices } from '../src/db/schema'
import { withTenant, type Principal } from '../src/db/tenant'
import { mockGateway, unconfiguredGateway, type GatewayPaymentView, type PaymentGateway } from '../src/integrations/payments'
import { ProviderFailure } from '../src/integrations/http'
import { runCardReconcileTick } from '../src/jobs/card-payments'
import { ledgerFor } from '../src/routes/payments'
import { startHarness, SEED, type Harness } from './harness'

/** The mock gateway, except each checkout answers what the test last said —
 *  `pending` until told otherwise — and it takes webhooks, as `moyasar`. */
function fakeGateway() {
  const base = mockGateway()
  const state = new Map<string, Partial<GatewayPaymentView>>()
  const opened: { ref: string; amountHalalas: number }[] = []
  const refunds: { id: string; amountHalalas: number }[] = []
  const gateway: PaymentGateway = {
    ...base,
    name: 'moyasar',
    async createCheckout(request) {
      const made = await base.createCheckout(request)
      opened.push({ ref: made.providerRef, amountHalalas: request.amountHalalas })
      return { ...made, redirectUrl: `https://gateway.test/${made.providerRef}` }
    },
    async fetchCheckout(mode, ref) {
      return { ...(await base.fetchCheckout(mode, ref)), status: 'pending', ...state.get(ref) }
    },
    async refund(id, amountHalalas) {
      refunds.push({ id, amountHalalas })
      return base.refund(id, amountHalalas)
    },
    verifyWebhook: () => true,
    parseWebhook: (body) => body as ReturnType<PaymentGateway['parseWebhook']>,
  }
  return { gateway, state, opened, refunds, set: (url: string, view: Partial<GatewayPaymentView>) => state.set(url.split('/').pop()!, view) }
}

const fake = fakeGateway()
let harness: Harness
let admin: DbHandle
const who = { ahmed: '', fatima: '' }
let seq = 0

const plane = <T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> => withAuthPlane(admin.db, fn)

beforeAll(async () => {
  harness = await startHarness({ paymentGateway: fake.gateway })
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  for (const [key, name] of [['ahmed', 'Ahmed Al-Rashid'], ['fatima', 'Fatima Al-Zahrani']] as const) {
    const [row] = await plane((tx) => tx.select({ id: customers.id }).from(customers).where(eq(customers.name, name)).limit(1))
    who[key] = row!.id
  }
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

async function invoice(totalHalalas = 20_000, customerId = who.ahmed): Promise<string> {
  const id = ulid()
  await plane((tx) =>
    tx.insert(invoices).values({
      id,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      code: `CARD-${++seq}`,
      customerId,
      customerName: 'Test Customer',
      dueDate: new Date().toISOString().slice(0, 10),
      issuedAt: new Date(),
      status: 'unpaid',
      subtotalHalalas: totalHalalas,
      totalHalalas,
      paidHalalas: 0,
    }),
  )
  return id
}

const asAhmed = () => harness.token('customer', { customerId: who.ahmed })
const asFatima = () => harness.token('customer', { customerId: who.fatima })

async function call(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown, key?: string) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(key ? { 'idempotency-key': key } : {}) },
    ...(body === undefined ? {} : { payload: body as object }),
  })
}

async function start(invoiceId: string, bearer?: string) {
  const res = await call('POST', `/customer-app/invoices/${invoiceId}/card-payment`, bearer ?? (await asAhmed()))
  return { status: res.statusCode, ...(res.json() as { payment: CustomerCardPayment; redirectUrl: string | null }) }
}

async function confirm(id: string): Promise<CustomerCardPayment> {
  const res = await call('POST', `/customer-app/card-payments/${id}/confirm`, await asAhmed())
  expect(res.statusCode, res.body).toBe(200)
  return res.json().payment
}

async function webhook(paymentId: string, eventId = ulid()) {
  const [row] = await plane((tx) => tx.select().from(gatewayPayments).where(eq(gatewayPayments.id, paymentId)))
  return call('POST', `/webhooks/payments/moyasar/${SEED.orgId}/ACCOUNT`, '', {
    eventId,
    type: 'payment_paid',
    providerRef: row!.providerRef,
    providerInvoiceRef: null,
    metadata: { orgId: SEED.orgId, gatewayPaymentId: paymentId },
  })
}

/** What the books hold for an invoice: money rows and the balance. */
async function booked(invoiceId: string) {
  const [row] = await plane((tx) =>
    tx.execute(sql`select i.paid_halalas::int as paid, i.status,
      (select count(*)::int from payments p where p.invoice_id = i.id) as payments,
      (select count(*)::int from gateway_payments g where g.invoice_id = i.id) as checkouts
      from invoices i where i.id = ${invoiceId}`),
  ) as unknown as { paid: number; status: string; payments: number; checkouts: number }[]
  return row!
}

async function counterPays(invoiceId: string, amountHalalas: number) {
  const res = await call(
    'POST', `/invoices/${invoiceId}/payments`, await harness.token('accountant'),
    { amountHalalas, method: 'Cash' }, `counter-${ulid()}`,
  )
  expect(res.statusCode, res.body).toBe(201)
}

const paid = (amountHalalas = 20_000): Partial<GatewayPaymentView> => ({ status: 'paid', amountHalalas, currency: 'SAR' })

describe('opening a checkout', () => {
  it('charges the server balance after a partial counter payment, whatever the client sends', async () => {
    const id = await invoice()
    await counterPays(id, 5_000)
    const res = await call('POST', `/customer-app/invoices/${id}/card-payment`, await asAhmed(), { amountHalalas: 1 })
    expect(res.statusCode, res.body).toBe(201)
    expect(res.json().payment.amountHalalas).toBe(15_000)
    expect(fake.opened.at(-1)!.amountHalalas).toBe(15_000)
  })

  it('hands the same page back on a second click and after the first', async () => {
    const id = await invoice()
    const before = fake.opened.length
    const first = await start(id)
    const second = await start(id)
    expect([first.status, second.status]).toEqual([201, 200])
    expect(second.redirectUrl).toBe(first.redirectUrl)
    expect(fake.opened.length - before).toBe(1)
  })

  it('opens one checkout when two tabs race', async () => {
    const id = await invoice()
    const before = fake.opened.length
    const results = await Promise.all([start(id), start(id), start(id)])
    expect(results.filter((r) => r.status === 201)).toHaveLength(1)
    expect(results.every((r) => [200, 201, 409].includes(r.status))).toBe(true)
    expect(fake.opened.length - before).toBe(1)
    expect((await booked(id)).checkouts).toBe(1)
  })

  it('replaces the open checkout when the counter has since taken part of the balance', async () => {
    const id = await invoice()
    const first = await start(id)
    await counterPays(id, 5_000)
    const second = await start(id)
    expect(second.payment.amountHalalas).toBe(15_000)
    expect((await confirm(first.payment.id)).status).toBe('cancelled')
  })

  it.each([
    ['cancelled by the customer', 'cancelled'],
    ['declined at the gateway', 'failed'],
  ] as const)('frees the invoice once the first is %s', async (_name, status) => {
    const id = await invoice()
    const first = await start(id)
    if (status === 'failed') {
      fake.set(first.redirectUrl!, { status: 'failed', failureReason: 'declined' })
      expect((await confirm(first.payment.id)).status).toBe('failed')
    } else {
      const res = await call('POST', `/customer-app/card-payments/${first.payment.id}/cancel`, await asAhmed())
      expect(res.json().payment.status).toBe('cancelled')
    }
    const second = await start(id)
    expect(second.status).toBe(201)
    expect(second.payment.id).not.toBe(first.payment.id)
    expect((await booked(id)).payments).toBe(0)
  })

  it('records, rather than cancels, a checkout that was in fact paid', async () => {
    const id = await invoice()
    const first = await start(id)
    fake.set(first.redirectUrl!, paid())
    const res = await call('POST', `/customer-app/card-payments/${first.payment.id}/cancel`, await asAhmed())
    expect(res.json().payment.status).toBe('paid')
    expect(await booked(id)).toMatchObject({ paid: 20_000, payments: 1 })
  })
})

describe('the return and the webhook', () => {
  it('stays pending, posting nothing, while the gateway has not decided', async () => {
    const id = await invoice()
    const first = await start(id)
    expect((await confirm(first.payment.id)).status).toBe('initiated')
    expect((await booked(id)).payments).toBe(0)
  })

  it.each([
    ['webhook first', ['webhook', 'return', 'webhook']],
    ['return first', ['return', 'webhook', 'return']],
  ])('books the money once, with a receipt: %s', async (_name, order) => {
    const id = await invoice()
    const first = await start(id)
    fake.set(first.redirectUrl!, paid())
    const eventId = ulid()
    for (const step of order) {
      if (step === 'webhook') expect((await webhook(first.payment.id, eventId)).statusCode).toBe(200)
      else await confirm(first.payment.id)
    }
    expect(await booked(id)).toMatchObject({ paid: 20_000, status: 'paid', payments: 1 })
    expect((await confirm(first.payment.id)).receiptCode).toMatch(/^RCP/)
  })

  it('applies money that arrives after the customer cancelled', async () => {
    const id = await invoice()
    const first = await start(id)
    await call('POST', `/customer-app/card-payments/${first.payment.id}/cancel`, await asAhmed())
    fake.set(first.redirectUrl!, paid())
    await webhook(first.payment.id)
    expect((await confirm(first.payment.id)).status).toBe('paid')
    expect((await booked(id)).paid).toBe(20_000)
  })

  it.each([
    ['the gateway reports another amount', async () => {}, paid(19_000), 19_000],
    ['the counter took the money first', (id: string) => counterPays(id, 20_000), paid(), 20_000],
  ])('leaves it unapplied and unposted when %s, and refunds exactly what was taken once', async (_name, meanwhile, view, taken) => {
    const id = await invoice()
    const first = await start(id)
    await meanwhile(id)
    const before = await booked(id)
    fake.set(first.redirectUrl!, view)
    expect((await confirm(first.payment.id)).status).toBe('unapplied')
    expect((await booked(id)).payments).toBe(before.payments)

    const url = `/gateway-payments/${first.payment.id}/refund-unapplied`
    expect((await call('POST', url, await asAhmed(), {}, 'refund-as-customer')).statusCode).toBe(403)
    const accountant = await harness.token('accountant')
    const sent = fake.refunds.length
    const key = `unapplied-${first.payment.id}`
    const refund = await call('POST', url, accountant, {}, key)
    expect(refund.statusCode, refund.body).toBe(201)
    expect(refund.json().gatewayRefund).toMatchObject({ amountHalalas: taken, status: 'refunded', creditNoteId: null })
    expect((await call('POST', url, accountant, {}, key)).statusCode).toBe(200)
    expect((await call('POST', url, accountant, {}, `${key}-again`)).statusCode).toBe(422)
    expect(fake.refunds.slice(sent)).toEqual([expect.objectContaining({ amountHalalas: taken })])
    expect((await confirm(first.payment.id)).status).toBe('refunded')
    expect(await booked(id)).toEqual(before)
  })

  it('refuses to refund applied money through the unapplied route', async () => {
    const id = await invoice()
    const first = await start(id)
    fake.set(first.redirectUrl!, paid())
    await confirm(first.payment.id)
    const res = await call(
      'POST', `/gateway-payments/${first.payment.id}/refund-unapplied`,
      await harness.token('accountant'), {}, `applied-${first.payment.id}`,
    )
    expect(res.statusCode).toBe(422)
  })
})

describe('reconciliation', () => {
  const later = (ms: number) => new Date(Date.now() + ms)
  const tick = (now: Date) =>
    runCardReconcileTick({ db: harness.handle.db, gateways: fixedGateways(fake.gateway), ledger: ledgerFor(null) }, now)

  it('records a paid checkout nobody came back from, and expires an unpaid old one', async () => {
    const [paidId, openId] = [await invoice(), await invoice()]
    const settled = await start(paidId)
    const open = await start(openId)
    fake.set(settled.redirectUrl!, paid())

    await tick(later(11 * 60_000))
    expect(await booked(paidId)).toMatchObject({ paid: 20_000, payments: 1 })
    expect((await confirm(open.payment.id)).status).toBe('initiated')

    await tick(later(25 * 60 * 60_000))
    expect((await confirm(open.payment.id)).status).toBe('expired')
    expect((await start(openId)).status).toBe(201)
  })
})

describe('whose invoice', () => {
  it('is 404 to another customer and another organization, for the invoice and the payment', async () => {
    const id = await invoice()
    const first = await start(id)
    const other = await harness.token('customer', { customerId: who.ahmed, orgId: ulid() })
    for (const bearer of [await asFatima(), other]) {
      expect((await start(id, bearer)).status).toBe(404)
      expect((await call('POST', `/customer-app/card-payments/${first.payment.id}/confirm`, bearer)).statusCode).toBe(404)
      expect((await call('POST', `/customer-app/card-payments/${first.payment.id}/cancel`, bearer)).statusCode).toBe(404)
      const list = (await call('GET', '/customer-app/card-payments', bearer)).json() as CustomerCardPaymentsResponse
      expect(list.rows.map((r) => r.id)).not.toContain(first.payment.id)
    }
  })

  it('lets the database show a customer their own payment rows and change none', async () => {
    const id = await invoice()
    const first = await start(id)
    const self = (customerId: string): Principal => ({
      userId: ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'customer', scope: 'self', customerId, name: 'c',
    })
    const seen = (customerId: string) =>
      withTenant(harness.handle.db, self(customerId), (tx) =>
        tx.select({ id: gatewayPayments.id }).from(gatewayPayments).where(eq(gatewayPayments.id, first.payment.id)),
      )
    expect(await seen(who.ahmed)).toHaveLength(1)
    expect(await seen(who.fatima)).toHaveLength(0)
    const changed = await withTenant(harness.handle.db, self(who.ahmed), (tx) =>
      tx.update(gatewayPayments).set({ status: 'paid' }).where(eq(gatewayPayments.id, first.payment.id)).returning(),
    )
    expect(changed).toHaveLength(0)
  })

  it('refuses staff with 403', async () => {
    const res = await call('POST', `/customer-app/invoices/${await invoice()}/card-payment`, await harness.token('owner'))
    expect(res.statusCode).toBe(403)
  })
})

/* ------------------------------------------------ review findings, 26 Dec */

const accountantToken = () => harness.token('accountant')

/** Every row a settlement writes, so "nothing was written" can be said. */
async function ledgerRows(invoiceId: string) {
  const [row] = await plane((tx) =>
    tx.execute(sql`select i.status, i.paid_halalas::int as paid,
      (select count(*)::int from payments p where p.invoice_id = i.id) as payments,
      (select count(*)::int from receipts r where r.invoice_code = i.code) as receipts,
      (select count(*)::int from account_payments) as account_payments
      from invoices i where i.id = ${invoiceId}`),
  ) as unknown as Record<string, unknown>[]
  return row!
}

const tokenCheckout = async (invoiceId: string) =>
  call('POST', `/invoices/${invoiceId}/checkout`, await accountantToken(), { mode: 'token', token: 'tok_testtesttest' }, ulid())

/** An invoice whose card money came in short, so it is held `unapplied`. */
async function unapplied(taken = 19_000) {
  const id = await invoice()
  const first = await start(id)
  fake.set(first.redirectUrl!, paid(taken))
  expect((await confirm(first.payment.id)).status).toBe('unapplied')
  return { id, paymentId: first.payment.id }
}

const tick = (ms: number, gateway: PaymentGateway = fake.gateway) =>
  runCardReconcileTick({ db: harness.handle.db, gateways: fixedGateways(gateway), ledger: ledgerFor(null) }, new Date(Date.now() + ms))

async function swap<K extends 'refund' | 'createCheckout'>(
  name: K,
  replacement: PaymentGateway[K],
  run: () => Promise<void>,
) {
  const original = fake.gateway[name]
  fake.gateway[name] = replacement
  try {
    await run()
  } finally {
    fake.gateway[name] = original
  }
}

describe('money the books cannot take', () => {
  it('writes no payment, receipt or account payment when posting refuses a locked month', async () => {
    const id = await invoice()
    const first = await start(id)
    fake.set(first.redirectUrl!, paid())
    const before = await ledgerRows(id)
    const period = ulid()
    await plane((tx) =>
      tx.execute(sql`insert into fiscal_periods(id, org_id, period, status, locked_at, locked_by)
        values (${period}, ${SEED.orgId}, ${new Date().toISOString().slice(0, 7)}, 'locked', now(), ${ulid()})`),
    )
    try {
      expect((await confirm(first.payment.id)).status).toBe('unapplied')
      expect(await ledgerRows(id)).toEqual(before)
    } finally {
      await plane((tx) => tx.execute(sql`delete from fiscal_periods where id = ${period}`))
    }
  })
})

describe('unapplied money, for staff', () => {
  const attention = async (bearer: string) => call('GET', '/gateway-payments/attention', bearer)

  it('lists it with what the gateway took, and not to the customer', async () => {
    const { paymentId } = await unapplied()
    expect((await attention(await asAhmed())).statusCode).toBe(403)
    const res = await attention(await accountantToken())
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json().payments).toEqual(
      expect.arrayContaining([expect.objectContaining({ _id: paymentId, capturedHalalas: 19_000, refund: null })]),
    )
  })

  it('applies the captured amount once, linked to a payment, and then refuses a refund', async () => {
    const { id, paymentId } = await unapplied()
    const apply = async () => call('POST', `/gateway-payments/${paymentId}/apply`, await accountantToken(), {})
    const res = await apply()
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json().gatewayPayment).toMatchObject({ status: 'paid', capturedHalalas: 19_000 })
    expect(res.json().gatewayPayment.paymentId).toBeTruthy()
    expect(await booked(id)).toMatchObject({ paid: 19_000, payments: 1 })
    expect((await apply()).statusCode).toBe(422)
    const refund = await call('POST', `/gateway-payments/${paymentId}/refund-unapplied`, await accountantToken(), {}, `ap-${paymentId}`)
    expect(refund.statusCode).toBe(422)
    expect((await booked(id)).payments).toBe(1)
  })

  it('refuses to apply more than is owed, or money already refunded', async () => {
    const over = await unapplied()
    await counterPays(over.id, 5_000)
    const apply = async (paymentId: string) =>
      call('POST', `/gateway-payments/${paymentId}/apply`, await accountantToken(), {})
    expect((await apply(over.paymentId)).statusCode).toBe(422)
    const refunded = await unapplied()
    await call('POST', `/gateway-payments/${refunded.paymentId}/refund-unapplied`, await accountantToken(), {}, `rf-${refunded.paymentId}`)
    expect((await apply(refunded.paymentId)).statusCode).toBe(422)
    expect((await booked(refunded.id)).payments).toBe(0)
  })

  it('opens no further checkout on the invoice while it is held', async () => {
    const { id } = await unapplied()
    expect((await start(id)).status).toBe(409)
    expect((await tokenCheckout(id)).statusCode).toBe(409)
  })

  it('refuses a refund through a gateway the money did not come from, writing nothing', async () => {
    const { paymentId } = await unapplied()
    await plane((tx) => tx.execute(sql`update gateway_payments set provider = 'other' where id = ${paymentId}`))
    const sent = fake.refunds.length
    const res = await call('POST', `/gateway-payments/${paymentId}/refund-unapplied`, await accountantToken(), {}, `ot-${paymentId}`)
    expect(res.statusCode).toBe(409)
    expect(fake.refunds.length).toBe(sent)
    const rows = await plane((tx) => tx.execute(sql`select id from gateway_refunds where gateway_payment_id = ${paymentId}`))
    expect(rows).toHaveLength(0)
  })
})

describe('a refund whose outcome is unknown', () => {
  const refundRow = async (paymentId: string) =>
    ((await plane((tx) =>
      tx.execute(sql`select id, status from gateway_refunds where gateway_payment_id = ${paymentId}`),
    )) as unknown as { id: string; status: string }[])[0]!
  const refundOnce = async (paymentId: string) =>
    call('POST', `/gateway-payments/${paymentId}/refund-unapplied`, await accountantToken(), {}, `un-${paymentId}`)
  const resolve = async (refundId: string) =>
    call('POST', `/gateway-refunds/${refundId}/resolve`, await accountantToken(), {})

  it.each([
    ['a dropped reply', new Error('the reply never arrived')],
    ['a gateway 502', new ProviderFailure('Moyasar', 'bad gateway', 502)],
  ])('stays processing after %s and is never sent twice', async (_name, failure) => {
    const { paymentId } = await unapplied()
    let calls = 0
    await swap('refund', async () => { calls += 1; throw failure }, async () => {
      await refundOnce(paymentId)
      expect((await refundOnce(paymentId)).statusCode).toBe(409)
    })
    expect(calls).toBe(1)
    expect((await refundRow(paymentId)).status).toBe('processing')
  })

  it('may be retried after a definite refusal', async () => {
    const { paymentId } = await unapplied()
    await swap('refund', async () => { throw new ProviderFailure('Moyasar', 'refused', 400) }, async () => {
      await refundOnce(paymentId)
    })
    expect((await refundRow(paymentId)).status).toBe('failed')
    expect((await refundOnce(paymentId)).statusCode).toBe(201)
  })

  it('is settled by staff from the gateway record when the money did go back', async () => {
    const { paymentId } = await unapplied()
    const real = fake.gateway.refund
    await swap('refund', async (id, amount) => { await real(id, amount); throw new Error('lost reply') }, async () => {
      await refundOnce(paymentId)
    })
    const res = await resolve((await refundRow(paymentId)).id)
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json().outcome).toBe('refunded')
    expect((await confirm(paymentId)).status).toBe('refunded')
  })

  it('is closed as failed by the job once the gateway still shows no refund', async () => {
    const { paymentId } = await unapplied()
    await swap('refund', async () => { throw new Error('never sent') }, async () => {
      await refundOnce(paymentId)
    })
    expect((await resolve((await refundRow(paymentId)).id)).json().outcome).toBe('unknown')
    await tick(11 * 60_000)
    expect((await refundRow(paymentId)).status).toBe('failed')
  })
})

describe('a token charge whose reply is lost', () => {
  async function lostReply() {
    const id = await invoice()
    const real = fake.gateway.createCheckout
    let ref = ''
    let paymentId = ''
    await swap('createCheckout', async (request) => {
      ref = (await real(request)).providerRef
      paymentId = request.gatewayPaymentId
      throw new Error('timeout after the charge')
    }, async () => {
      await tokenCheckout(id)
    })
    fake.state.set(ref, paid())
    return { id, ref, paymentId }
  }
  const paidWebhook = (ref: string, paymentId: string) =>
    call('POST', `/webhooks/payments/moyasar/${SEED.orgId}/ACCOUNT`, '', {
      eventId: ulid(),
      type: 'payment_paid',
      providerRef: ref,
      providerInvoiceRef: null,
      metadata: { orgId: SEED.orgId, gatewayPaymentId: paymentId },
    })

  it('is not recorded as failed, blocks a second charge, and is applied by the webhook', async () => {
    const { id, ref, paymentId } = await lostReply()
    expect((await start(id)).status).toBe(409)
    expect((await paidWebhook(ref, paymentId)).json().outcome).toBe('captured')
    expect(await booked(id)).toMatchObject({ paid: 20_000, payments: 1 })
  })

  it('has its attempt, and so its given_id, committed before the gateway is called', async () => {
    const id = await invoice()
    const real = fake.gateway.createCheckout
    let stored: { id: string; status: string; amountHalalas: number }[] = []
    let sent = { gatewayPaymentId: '', givenId: '' }
    await swap('createCheckout', async (request) => {
      sent = request
      /* Another connection: it sees only what is committed. */
      stored = await plane((tx) => tx.select().from(gatewayPayments).where(eq(gatewayPayments.invoiceId, id)))
      return real(request)
    }, async () => {
      expect((await tokenCheckout(id)).statusCode).toBe(201)
    })
    expect(stored).toHaveLength(1)
    expect(stored[0]).toMatchObject({ id: sent.gatewayPaymentId, status: 'initiated', amountHalalas: 20_000 })
    expect(sent.givenId).toBe(givenIdFor(stored[0]!.id))
  })

  it('is one charge at the mock gateway however often it is sent, and never another amount', async () => {
    const gateway = mockGateway()
    const gatewayPaymentId = ulid()
    const request = {
      gatewayPaymentId, givenId: givenIdFor(gatewayPaymentId), orgId: SEED.orgId, mode: 'token' as const,
      amountHalalas: 20_000, currency: 'SAR', description: 'test', token: 'tok_testtesttest',
    }
    const first = await gateway.createCheckout(request)
    expect((await gateway.createCheckout(request)).providerRef).toBe(first.providerRef)
    await expect(gateway.createCheckout({ ...request, amountHalalas: 1 })).rejects.toMatchObject({ upstreamStatus: 400 })
  })

  it('ignores a webhook naming a charge whose metadata is another row', async () => {
    const [mine, other] = [await lostReply(), await lostReply()]
    await paidWebhook(other.ref, mine.paymentId)
    expect((await booked(mine.id)).payments).toBe(0)
  })
})

describe('open checkouts staff and customer share', () => {
  it('lets a staff token payment supersede an abandoned hosted page', async () => {
    const id = await invoice()
    const page = await start(id)
    expect((await tokenCheckout(id)).statusCode).toBe(201)
    expect((await confirm(page.payment.id)).status).toBe('cancelled')
  })

  it('refuses a customer cancelling a staff token charge, and lets staff cancel it', async () => {
    const id = await invoice()
    const paymentId = (await tokenCheckout(id)).json().gatewayPayment._id as string
    const mine = await call('POST', `/customer-app/card-payments/${paymentId}/cancel`, await asAhmed())
    expect(mine.statusCode).toBe(409)
    const staff = await call('POST', `/gateway-payments/${paymentId}/cancel`, await accountantToken(), {})
    expect(staff.statusCode, staff.body).toBe(200)
    expect(staff.json().gatewayPayment.status).toBe('cancelled')
  })
})

describe('the job', () => {
  it('re-reads a failed checkout that the gateway later reports paid', async () => {
    const id = await invoice()
    const first = await start(id)
    fake.set(first.redirectUrl!, { status: 'failed' })
    await confirm(first.payment.id)
    fake.set(first.redirectUrl!, paid())
    await tick(11 * 60_000)
    expect(await booked(id)).toMatchObject({ paid: 20_000, payments: 1 })
  })

  it('never settles anything from the mock gateway', async () => {
    const id = await invoice()
    await start(id)
    expect(await tick(11 * 60_000, { ...fake.gateway, name: 'mock' })).toMatchObject({ checked: 0 })
  })

  it('backs off a checkout it has just asked about', async () => {
    const id = await invoice()
    const first = await start(id)
    await tick(2 * 60 * 60_000)
    fake.set(first.redirectUrl!, paid())
    await tick(2 * 60 * 60_000 + 60_000)
    expect((await booked(id)).payments).toBe(0)
    await tick(3 * 60 * 60_000)
    expect((await booked(id)).payments).toBe(1)
  })
})

describe('limits', () => {
  it('asks about at most fifty checkouts of an organization in one tick', async () => {
    for (let i = 0; i < 51; i += 1) {
      const invoiceId = await invoice()
      await plane((tx) =>
        tx.insert(gatewayPayments).values({
          id: ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId, invoiceId,
          provider: 'moyasar', mode: 'hosted', providerRef: `batch_${i}`, amountHalalas: 20_000,
          currency: 'SAR', createdAt: new Date(Date.now() - 60 * 60_000),
        }),
      )
    }
    expect((await tick(0)).checked).toBe(50)
  })

  it('cannot hold a negative captured amount', async () => {
    const id = await invoice()
    const first = await start(id)
    const write = plane((tx) =>
      tx.execute(sql`update gateway_payments set captured_halalas = -1 where id = ${first.payment.id}`),
    )
    await expect(write).rejects.toMatchObject({ cause: { constraint_name: 'gateway_payments_captured_not_negative' } })
  })
})

describe('the mock gateway in a deployment with real customers', () => {
  it.each(['production', 'delivery'] as const)('refuses to boot with APP_ENV=%s', async (APP_ENV) => {
    await expect(
      buildApp({ db: harness.handle.db, env: { ...harness.env, APP_ENV }, paymentGateway: mockGateway() }),
    ).rejects.toThrow(/mock payment gateway/i)
  })
})

describe('what staff are told, and what the job leaves alone', () => {
  const staffAttention = async () => (await call('GET', '/gateway-payments/attention', await accountantToken())).json()
  const gatewayRow = async (id: string) =>
    (await plane((tx) => tx.select().from(gatewayPayments).where(eq(gatewayPayments.id, id))))[0]!

  it('keeps a token charge of unknown outcome on the list after it expires', async () => {
    const id = await invoice()
    let paymentId = ''
    await swap('createCheckout', async (request) => {
      paymentId = request.gatewayPaymentId
      throw new Error('timeout after the charge')
    }, async () => {
      await tokenCheckout(id)
    })
    await tick(25 * 60 * 60_000)
    expect(await gatewayRow(paymentId)).toMatchObject({ status: 'expired' })
    expect((await gatewayRow(paymentId)).failureReason).toMatch(/outcome unknown/)
    expect((await staffAttention()).unconfirmed).toEqual(
      expect.arrayContaining([expect.objectContaining({ _id: paymentId, amountHalalas: 20_000 })]),
    )
  })

  it('re-reads the amount taken before moving money a row does not record', async () => {
    const { id, paymentId } = await unapplied()
    const forget = () => plane((tx) => tx.execute(sql`update gateway_payments set captured_halalas = null where id = ${paymentId}`))
    const ref = (await gatewayRow(paymentId)).providerRef!
    await forget()
    fake.state.delete(ref)
    const sent = fake.refunds.length
    const bearer = await accountantToken()
    expect((await call('POST', `/gateway-payments/${paymentId}/apply`, bearer, {})).statusCode).toBe(422)
    const refused = await call('POST', `/gateway-payments/${paymentId}/refund-unapplied`, bearer, {}, `nl-${paymentId}`)
    expect(refused.statusCode, refused.body).toBe(422)
    expect(fake.refunds.length).toBe(sent)

    fake.state.set(ref, paid(19_000))
    const applied = await call('POST', `/gateway-payments/${paymentId}/apply`, bearer, {})
    expect(applied.statusCode, applied.body).toBe(200)
    expect(await booked(id)).toMatchObject({ paid: 19_000 })
  })

  it.each(['pending_clearance', 'rejected'])('refuses a staff checkout on a %s invoice before charging', async (status) => {
    const id = await invoice()
    await plane((tx) => tx.execute(sql`update invoices set status = ${status} where id = ${id}`))
    const opened = fake.opened.length
    expect((await tokenCheckout(id)).statusCode).toBe(422)
    expect(fake.opened.length).toBe(opened)
  })

  it('files the checkout under the invoice’s branch', async () => {
    const id = await invoice()
    await plane((tx) => tx.execute(sql`update invoices set branch_id = ${SEED.secondBranchId} where id = ${id}`))
    const paymentId = (await tokenCheckout(id)).json().gatewayPayment._id as string
    expect((await gatewayRow(paymentId)).branchId).toBe(SEED.secondBranchId)
  })

  it('leaves another provider’s rows to staff', async () => {
    const id = await invoice()
    const first = await start(id)
    await plane((tx) => tx.execute(sql`update gateway_payments set provider = 'other' where id = ${first.payment.id}`))
    await tick(25 * 60 * 60_000)
    expect(await gatewayRow(first.payment.id)).toMatchObject({ status: 'initiated', checkedAt: null })
  })

  it('asks about unanswered refunds in bounded batches, and backs off', async () => {
    const { paymentId } = await unapplied()
    await plane((tx) =>
      tx.execute(sql`insert into gateway_refunds (id, org_id, branch_id, gateway_payment_id, idempotency_key, amount_halalas, created_at, sent_at)
        select 'BATCH' || lpad(n::text, 21, '0'), org_id, branch_id, id, 'batch-refund-' || n, 1,
               now() - interval '1 hour', now() - interval '1 hour'
          from gateway_payments, generate_series(1, 51) n where id = ${paymentId}`),
    )
    let asked = 0
    const gateway: PaymentGateway = { ...fake.gateway, fetchRefundedHalalas: async () => { asked += 1; return null } }
    await tick(0, gateway)
    expect(asked).toBe(50)
    await tick(60_000, gateway)
    expect(asked).toBe(51)
    await plane((tx) => tx.execute(sql`delete from gateway_refunds where gateway_payment_id = ${paymentId}`))
  })

  it('cannot hold a status nothing knows', async () => {
    const id = await invoice()
    const first = await start(id)
    const write = plane((tx) => tx.execute(sql`update gateway_payments set status = 'maybe' where id = ${first.payment.id}`))
    await expect(write).rejects.toMatchObject({ cause: { constraint_name: 'gateway_payments_status_known' } })
  })
})

describe('an invoice of another branch than the one in the login (0217)', () => {
  const elsewhere = ulid()
  beforeAll(() => plane((tx) => tx.insert(branches).values({ id: elsewhere, orgId: SEED.orgId, name: 'Olaya Branch' })))
  const awayInvoice = async () => {
    const id = await invoice()
    await plane((tx) => tx.update(invoices).set({ branchId: elsewhere }).where(eq(invoices.id, id)))
    return id
  }

  it('is paid, listed and confirmed by its customer, and closed to another', async () => {
    const id = await awayInvoice()
    const first = await start(id)
    expect(first.status).toBe(201)
    const listed = async (bearer: string) =>
      ((await call('GET', '/customer-app/card-payments', bearer)).json() as CustomerCardPaymentsResponse).rows.some((row) => row.id === first.payment.id)
    expect(await listed(await asAhmed())).toBe(true)
    expect(await listed(await asFatima())).toBe(false)
    for (const action of ['confirm', 'cancel']) {
      expect((await call('POST', `/customer-app/card-payments/${first.payment.id}/${action}`, await asFatima())).statusCode).toBe(404)
    }
    fake.set(first.redirectUrl!, paid())
    expect(await confirm(first.payment.id)).toMatchObject({ status: 'paid' })
    expect(await booked(id)).toMatchObject({ paid: 20_000, status: 'paid', payments: 1 })
  })

  it('has its checkout cancelled by its customer', async () => {
    const first = await start(await awayInvoice())
    const res = await call('POST', `/customer-app/card-payments/${first.payment.id}/cancel`, await asAhmed())
    expect(res.statusCode, res.body).toBe(200)
  })
})

describe('with no gateway configured', () => {
  it('says online payment is not available, in both languages, and writes nothing', async () => {
    const bare = await startHarness({ paymentGateway: unconfiguredGateway() })
    try {
      /* `startHarness` resets the database, so this runs last and re-reads nothing. */
      const [customer] = await plane((tx) => tx.select({ id: customers.id }).from(customers).where(eq(customers.name, 'Ahmed Al-Rashid')))
      who.ahmed = customer!.id
      const fresh = await invoice()
      const bearer = await bare.token('customer', { customerId: who.ahmed })
      const inject = (method: 'GET' | 'POST', url: string) =>
        bare.app.inject({ method, url: `/api/v1${url}`, headers: { authorization: `Bearer ${bearer}` } })
      const res = await inject('POST', `/customer-app/invoices/${fresh}/card-payment`)
      expect(res.statusCode, res.body).toBe(503)
      expect(res.json().error.messages).toEqual(ONLINE_PAYMENT_NOT_CONFIGURED_MESSAGE)
      expect((await booked(fresh)).checkouts).toBe(0)
      expect((await inject('GET', '/customer-app/card-payments')).json().online.available).toBe(false)
    } finally {
      await bare.close()
    }
  })
})
