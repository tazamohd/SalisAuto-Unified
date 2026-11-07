/** S2-T7 — money in is taken once, and a receipt is money in.
 *
 *  `POST /invoices/:id/payments` said it required an `Idempotency-Key` and did
 *  not: `once()` ran the payment without one, so a retried request after a
 *  timeout took the money twice. And `POST /receipts` wrote a *pending* receipt
 *  from an unvalidated body, posted nothing and settled nothing. These cases
 *  pin the fixes:
 *
 *  - both routes refuse a missing or malformed key with 400
 *    (`field: 'Idempotency-Key'`) before anything is written;
 *  - a key is bound to the invoice it was used on, not only to the body — the
 *    same key and body against a second invoice is a 409, not a replay of the
 *    first invoice's payment dressed as a 201;
 *  - a receipt settles the balance through the payment path: one payment row,
 *    paid/status moved, a *cleared* receipt, and Dr cash / Cr receivables
 *    posted once in the same transaction.
 *
 *  Every ledger and payment figure is read back out of PostgreSQL on the auth
 *  plane, not from the response — the claim is that the rows moved (or did
 *  not), not that a handler returned a number.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const freshKey = (prefix: string) => `${prefix}-${crypto.randomUUID()}`

function post(url: string, bearer: string, body: unknown, key?: string) {
  return harness.app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      'content-type': 'application/json',
      ...(key === undefined ? {} : { 'idempotency-key': key }),
    },
    payload: body as Record<string, unknown>,
  })
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

async function accountBalance(code: string): Promise<number> {
  const [row] = await rows<{ balance_halalas: string }>(
    sql`select balance_halalas from chart_of_accounts where code = ${code} and org_id = ${SEED.orgId}`,
  )
  return Number(row?.balance_halalas ?? 0)
}

async function paymentCount(invoiceId: string): Promise<number> {
  const [row] = await rows<{ n: number }>(
    sql`select count(*)::int as n from payments where invoice_id = ${invoiceId}`,
  )
  return Number(row?.n ?? 0)
}

/** Journal entries a payment on this invoice posted (source 'payment' is keyed
 *  on the payment id, so it is joined through payments). */
async function paymentEntries(invoiceId: string): Promise<number> {
  const [row] = await rows<{ n: number }>(
    sql`select count(*)::int as n
          from journal_entries je
         where je.source = 'payment'
           and je.source_id in (select id from payments where invoice_id = ${invoiceId})`,
  )
  return Number(row?.n ?? 0)
}

/** Payment entries whose ref is this invoice's code, whether or not a payment
 *  row backs them — catches a posting that escaped without its payment. */
async function paymentEntriesByRef(code: string): Promise<number> {
  const [row] = await rows<{ n: number }>(
    sql`select count(*)::int as n from journal_entries where source = 'payment' and ref = ${code}`,
  )
  return Number(row?.n ?? 0)
}

interface Invoice {
  _id: string
  id: string
  code?: string
  status: string
  totalHalalas: number
  paidHalalas: number
}

async function draftInvoice(token: string): Promise<Invoice> {
  const res = await post('/invoices', token, {
    customerName: 'Idempotency Customer',
    dueDate: '2026-12-31',
    lines: [{ description: 'Labour', kind: 'labour', qty: 1, unitPriceHalalas: 100_000 }],
  })
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as Invoice
}

async function issuedInvoice(token: string): Promise<Invoice> {
  const invoice = await draftInvoice(token)
  const res = await post(`/invoices/${invoice._id}/issue`, token, {})
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as Invoice
}

async function readInvoice(token: string, ref: string): Promise<Invoice & { balance?: number }> {
  const res = await harness.app.inject({
    method: 'GET',
    url: `/api/v1/invoices/${ref}`,
    headers: { authorization: `Bearer ${token}` },
  })
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as Invoice
}

/** The invoice's display code (`INV-YYYY-NNNN`) as stored. */
async function codeOf(invoiceId: string): Promise<string> {
  const [row] = await rows<{ code: string }>(sql`select code from invoices where id = ${invoiceId}`)
  return row!.code
}

describe('POST /invoices/:id/payments · the Idempotency-Key is required', () => {
  it('refuses a payment with no key, and writes nothing', async () => {
    const token = await harness.token('accountant')
    const invoice = await issuedInvoice(token)

    const res = await post(`/invoices/${invoice._id}/payments`, token, { amountHalalas: 10_000, method: 'Cash' })
    expect(res.statusCode, res.body).toBe(400)
    expect(res.json().error.code).toBe('bad_request')
    expect(res.json().error.field).toBe('Idempotency-Key')

    expect(await paymentCount(invoice._id)).toBe(0)
    expect((await readInvoice(token, invoice._id)).paidHalalas).toBe(0)
    expect(await paymentEntries(invoice._id)).toBe(0)
    expect(await paymentEntriesByRef(await codeOf(invoice._id))).toBe(0)
  })

  it('refuses a key shorter than 8 characters', async () => {
    const token = await harness.token('accountant')
    const invoice = await issuedInvoice(token)
    const res = await post(`/invoices/${invoice._id}/payments`, token, { amountHalalas: 10_000, method: 'Cash' }, 'short')
    expect(res.statusCode, res.body).toBe(400)
    expect(res.json().error.field).toBe('Idempotency-Key')
    expect(await paymentCount(invoice._id)).toBe(0)
  })

  it('binds a key to its invoice: the same key and body on another invoice is a 409, not a replay', async () => {
    const token = await harness.token('accountant')
    const a = await issuedInvoice(token)
    const b = await issuedInvoice(token)
    const key = freshKey('pay-bound')
    const body = { amountHalalas: 20_000, method: 'Mada', reference: 'SAME-BODY' }

    const first = await post(`/invoices/${a._id}/payments`, token, body, key)
    expect(first.statusCode, first.body).toBe(201)

    const second = await post(`/invoices/${b._id}/payments`, token, body, key)
    expect(second.statusCode, second.body).toBe(409)
    expect(second.json().error.code).toBe('idempotency_conflict')

    expect((await readInvoice(token, b._id)).paidHalalas).toBe(0)
    expect(await paymentCount(b._id)).toBe(0)
    expect((await readInvoice(token, a._id)).paidHalalas).toBe(20_000)
  })

  it('replays the stored response and posts exactly one entry', async () => {
    const token = await harness.token('accountant')
    const invoice = await issuedInvoice(token)
    const key = freshKey('pay-replay')
    const body = { amountHalalas: 30_000, method: 'Cash' }

    const first = await post(`/invoices/${invoice._id}/payments`, token, body, key)
    const replay = await post(`/invoices/${invoice._id}/payments`, token, body, key)
    expect(first.statusCode, first.body).toBe(201)
    expect(replay.statusCode, replay.body).toBe(201)
    expect(replay.json()).toEqual(first.json())

    expect(await paymentCount(invoice._id)).toBe(1)
    expect(await paymentEntries(invoice._id)).toBe(1)
    expect(await paymentEntriesByRef(await codeOf(invoice._id))).toBe(1)
    expect((await readInvoice(token, invoice._id)).paidHalalas).toBe(30_000)
  })
})

describe('POST /receipts · validated, keyed, and posted like a payment', () => {
  it('refuses a missing key, an unknown method and a missing invoice', async () => {
    const token = await harness.token('accountant')
    const invoice = await issuedInvoice(token)

    const noKey = await post('/receipts', token, { invoiceId: invoice._id, method: 'Cash' })
    expect(noKey.statusCode, noKey.body).toBe(400)
    expect(noKey.json().error.code).toBe('bad_request')
    expect(noKey.json().error.field).toBe('Idempotency-Key')

    for (const method of ['Bitcoin', 'cash']) {
      const bad = await post('/receipts', token, { invoiceId: invoice._id, method }, freshKey('rcp'))
      expect(bad.statusCode, `${method}: ${bad.body}`).toBe(400)
      expect(bad.json().error.field).toBe('method')
    }
    /* No default method any more: omitting it is a 400, not a silent 'Cash'. */
    const noMethod = await post('/receipts', token, { invoiceId: invoice._id }, freshKey('rcp'))
    expect(noMethod.statusCode, noMethod.body).toBe(400)
    expect(noMethod.json().error.field).toBe('method')

    const noInvoice = await post('/receipts', token, { method: 'Cash' }, freshKey('rcp'))
    expect(noInvoice.statusCode, noInvoice.body).toBe(400)
    expect(noInvoice.json().error.field).toBe('invoiceId')

    expect(await paymentCount(invoice._id)).toBe(0)
    expect((await readInvoice(token, invoice._id)).paidHalalas).toBe(0)
  })

  it('refuses a receipt against a draft invoice', async () => {
    const token = await harness.token('accountant')
    const invoice = await draftInvoice(token)
    const res = await post('/receipts', token, { invoiceId: invoice._id, method: 'Cash' }, freshKey('rcp'))
    expect(res.statusCode, res.body).toBe(422)
    expect(res.json().error.code).toBe('rule_violated')
    expect(await paymentCount(invoice._id)).toBe(0)
  })

  /* Finance F1-03: a Mada receipt posts in the MADA journal; F1-07: through
   * its payment method line, to outstanding receipts (template 1900) until the
   * bank statement clears it. */
  it('settles the balance by invoice code, clears the receipt and posts Dr card clearing / Cr receivables once', async () => {
    const token = await harness.token('accountant')
    const invoice = await issuedInvoice(token)
    const code = await codeOf(invoice._id)
    expect(invoice.totalHalalas).toBe(115_000)

    const before = {
      cash: await accountBalance('1900'),
      receivable: await accountBalance('1100'),
      revenue: await accountBalance('4000'),
    }

    const key = freshKey('rcp-happy')
    const res = await post('/receipts', token, { invoiceId: code, method: 'Mada' }, key)
    expect(res.statusCode, res.body).toBe(201)
    const receipt = res.json() as { id: string; status: string; amountHalalas: number; invoice: string }
    expect(receipt.status).toBe('cleared')
    expect(receipt.amountHalalas).toBe(invoice.totalHalalas)
    expect(receipt.id).toMatch(/^RCP-/)

    const after = await readInvoice(token, invoice._id)
    expect(after.status).toBe('paid')
    expect(after.paidHalalas).toBe(after.totalHalalas)
    expect(await paymentCount(invoice._id)).toBe(1)
    expect(await paymentEntries(invoice._id)).toBe(1)

    expect(await accountBalance('1900')).toBe(before.cash + invoice.totalHalalas)
    expect(await accountBalance('1100')).toBe(before.receivable - invoice.totalHalalas)
    /* Revenue was recognised at issue; collection never touches it. */
    expect(await accountBalance('4000')).toBe(before.revenue)

    /* Replay: the same receipt, no second payment or entry. */
    const replay = await post('/receipts', token, { invoiceId: code, method: 'Mada' }, key)
    expect(replay.statusCode, replay.body).toBe(201)
    expect((replay.json() as { id: string }).id).toBe(receipt.id)
    expect(await paymentCount(invoice._id)).toBe(1)
    expect(await paymentEntries(invoice._id)).toBe(1)
    expect(await accountBalance('1900')).toBe(before.cash + invoice.totalHalalas)

    /* A new key on the now-settled invoice is a new receipt for nothing. */
    const again = await post('/receipts', token, { invoiceId: code, method: 'Mada' }, freshKey('rcp-again'))
    expect(again.statusCode, again.body).toBe(422)
    expect(again.json().error.code).toBe('rule_violated')
    expect(await paymentCount(invoice._id)).toBe(1)
  })

  it('lets only one of two concurrent receipts with different keys take the balance', async () => {
    const token = await harness.token('accountant')
    const invoice = await issuedInvoice(token)
    const attempt = () => post('/receipts', token, { invoiceId: invoice._id, method: 'Cash' }, freshKey('rcp-race'))
    const [first, second] = await Promise.all([attempt(), attempt()])
    expect([first.statusCode, second.statusCode].sort()).toEqual([201, 422])

    const after = await readInvoice(token, invoice._id)
    expect(after.paidHalalas).toBe(after.totalHalalas)
    expect(await paymentCount(invoice._id)).toBe(1)
    expect(await paymentEntries(invoice._id)).toBe(1)
  })

  it("is 404 on another tenant's invoice and 403 without the payments grant", async () => {
    const token = await harness.token('accountant')
    const [theirs] = await rows<{ id: string }>(
      sql`select id from invoices where org_id = ${SEED.otherOrgId} limit 1`,
    )
    expect(theirs, 'the neighbour org is seeded with an invoice').toBeTruthy()

    const crossTenant = await post('/receipts', token, { invoiceId: theirs!.id, method: 'Cash' }, freshKey('rcp-x'))
    expect(crossTenant.statusCode, crossTenant.body).toBe(404)
    expect(await paymentCount(theirs!.id)).toBe(0)

    const technician = await harness.token('technician')
    const mine = await issuedInvoice(token)
    const refused = await post('/receipts', technician, { invoiceId: mine._id, method: 'Cash' }, freshKey('rcp-t'))
    expect(refused.statusCode, refused.body).toBe(403)
  })
})
