/** Refunds (BLK-013 wave 2, pack AG — Refund-Management).
 *
 *  What is pinned: the refundable remainder is enforced by the server under a
 *  lock (two racing requests cannot over-refund a payment); the lifecycle is
 *  the contract's transition table; approval needs `payments:a`, the role's
 *  ceiling and a different person from the requester; `paid` posts a
 *  balanced reversing journal entry through `postJournalEntry`, and the trial
 *  balance's difference does not move; tenants are isolated (404) and a
 *  customer sees their own refunds only.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { customers, refunds, users } from '../src/db/schema'
import { withTenant, type Principal } from '../src/db/tenant'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let admin: DbHandle
const ahmed = { customerId: '', userId: '' }
const fatima = { customerId: '', userId: '' }

const REQUESTER = '01JREFUNDREQUESTER000001XX'.slice(0, 26)
const APPROVER = '01JREFUNDAPPROVER0000001XX'.slice(0, 26)

async function asPlatform<T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> {
  return withAuthPlane(admin.db, fn)
}

function call(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      'idempotency-key': ulid(),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

const requester = () => harness.token('accountant', { sub: REQUESTER, name: 'Requesting accountant' })
const approver = () => harness.token('owner', { sub: APPROVER, name: 'Approving owner' })

async function customerIdNamed(name: string): Promise<string> {
  const [row] = await asPlatform((tx) =>
    tx.select({ id: customers.id }).from(customers).where(and(eq(customers.orgId, SEED.orgId), eq(customers.name, name))).limit(1),
  )
  return row!.id
}

/** An issued invoice for SAR 1,000 + 15% VAT, paid in full; returns the payment. */
async function paidInvoice(customerId: string, customerName: string) {
  const accountant = await harness.token('accountant')
  const created = await call('POST', '/invoices', accountant, {
    customerId,
    customerName,
    dueDate: '2026-12-31',
    lines: [{ description: 'Repair', kind: 'labour', qty: 1, unitPriceHalalas: 100_000 }],
  })
  expect(created.statusCode, created.body).toBe(201)
  /* The invoice presenter's `id` is the business code; `_id` is the key. */
  const presented = created.json() as { _id: string; id: string; totalHalalas: number; taxHalalas: number }
  const invoice = { ...presented, code: presented.id }
  expect((await call('POST', `/invoices/${invoice._id}/issue`, accountant, {})).statusCode).toBe(200)
  const paid = await call('POST', `/invoices/${invoice._id}/payments`, accountant, { amountHalalas: invoice.totalHalalas, method: 'Mada' })
  expect(paid.statusCode, paid.body).toBe(201)
  const payment = (paid.json() as { payment: { _id: string } }).payment
  return { invoice, paymentId: payment._id }
}

async function balance(code: string): Promise<number> {
  const [row] = await asPlatform((tx) =>
    tx.execute(sql`select balance_halalas from chart_of_accounts where org_id = ${SEED.orgId} and code = ${code}`),
  ) as unknown as { balance_halalas: string }[]
  return Number(row?.balance_halalas ?? 0)
}

async function trialBalance() {
  const res = await call('GET', '/accounting/reports/trial-balance', await harness.token('accountant'))
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as { totals: { differenceHalalas: number }; journal: { postedDebitHalalas: number; postedCreditHalalas: number } }
}

let sale: Awaited<ReturnType<typeof paidInvoice>>

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  ahmed.customerId = await customerIdNamed('Ahmed Al-Rashid')
  fatima.customerId = await customerIdNamed('Fatima Al-Zahrani')
  const [login] = await asPlatform((tx) => tx.select({ id: users.id }).from(users).where(eq(users.email, 'ahmed@example.sa')).limit(1))
  ahmed.userId = login!.id
  fatima.userId = ulid()
  await asPlatform((tx) =>
    tx.insert(users).values({ id: fatima.userId, orgId: SEED.orgId, branchId: SEED.mainBranchId, email: 'fatima.refunds@example.sa', name: 'Fatima Al-Zahrani', role: 'customer', customerId: fatima.customerId }),
  )
  sale = await paidInvoice(ahmed.customerId, 'Ahmed Al-Rashid')
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

describe('the refundable remainder', () => {
  it('lists the payment with its whole amount refundable', async () => {
    const res = await call('GET', `/refunds/payments?search=${sale.invoice.code}`, await requester())
    expect(res.statusCode, res.body).toBe(200)
    const row = (res.json() as { rows: { paymentId: string; amountHalalas: number; remainingHalalas: number }[] }).rows.find((r) => r.paymentId === sale.paymentId)
    expect(row).toMatchObject({ amountHalalas: sale.invoice.totalHalalas, remainingHalalas: sale.invoice.totalHalalas })
  })

  it('refuses more than the payment', async () => {
    const res = await call('POST', '/refunds', await requester(), { paymentId: sale.paymentId, amountHalalas: sale.invoice.totalHalalas + 1, method: 'card', reason: 'Too much' })
    expect(res.statusCode).toBe(422)
  })

  it('holds a requested refund against the remainder, and two racing requests cannot both take the rest', async () => {
    const first = await call('POST', '/refunds', await requester(), { paymentId: sale.paymentId, amountHalalas: 60_000, method: 'card', reason: 'Part not fitted' })
    expect(first.statusCode, first.body).toBe(201)
    expect(first.json()).toMatchObject({ status: 'requested', amountHalalas: 60_000, customerId: ahmed.customerId, invoiceCode: sale.invoice.code })

    const rest = sale.invoice.totalHalalas - 60_000
    const body = { paymentId: sale.paymentId, amountHalalas: rest, method: 'card', reason: 'Race' }
    const [a, b] = await Promise.all([call('POST', '/refunds', await requester(), body), call('POST', '/refunds', await requester(), body)])
    expect([a.statusCode, b.statusCode].sort()).toEqual([201, 422])

    const [live] = await asPlatform((tx) =>
      tx.execute(sql`select coalesce(sum(amount_halalas),0)::bigint as total from refunds where payment_id = ${sale.paymentId} and status <> 'rejected'`),
    ) as unknown as { total: string }[]
    expect(Number(live!.total)).toBe(sale.invoice.totalHalalas)
  })

  it('a rejected refund frees its share again', async () => {
    const list = (await call('GET', '/refunds?status=requested', await requester())).json() as { rows: { id: string; amountHalalas: number }[] }
    const race = list.rows.find((r) => r.amountHalalas !== 60_000)!
    const noReason = await call('POST', `/refunds/${race.id}/transition`, await approver(), { to: 'rejected' })
    expect(noReason.statusCode).toBe(400)
    const rejected = await call('POST', `/refunds/${race.id}/transition`, await approver(), { to: 'rejected', reason: 'Duplicate request' })
    expect(rejected.statusCode, rejected.body).toBe(200)
    expect(rejected.json()).toMatchObject({ status: 'rejected', rejectionReason: 'Duplicate request' })
    const remaining = (await call('GET', `/refunds/payments?search=${sale.invoice.code}`, await requester())).json() as { rows: { paymentId: string; remainingHalalas: number }[] }
    expect(remaining.rows.find((r) => r.paymentId === sale.paymentId)?.remainingHalalas).toBe(sale.invoice.totalHalalas - 60_000)
  })
})

describe('approval and payment', () => {
  let refundId = ''

  it('the requester may not approve their own refund; an advisor may not approve at all', async () => {
    const list = (await call('GET', '/refunds?status=requested', await requester())).json() as { rows: { id: string }[] }
    refundId = list.rows[0]!.id
    const self = await harness.token('accountant', { sub: REQUESTER })
    const own = await call('POST', `/refunds/${refundId}/transition`, self, { to: 'approved' })
    expect(own.statusCode).toBe(403)
    const advisor = await call('POST', `/refunds/${refundId}/transition`, await harness.token('advisor'), { to: 'approved' })
    expect(advisor.statusCode).toBe(403)
  })

  it('cannot be paid before it is approved', async () => {
    const res = await call('POST', `/refunds/${refundId}/transition`, await harness.token('accountant', { sub: APPROVER }), { to: 'paid' })
    expect(res.statusCode).toBe(422)
  })

  it('a different person with authority approves; the server stamps who and when', async () => {
    const res = await call('POST', `/refunds/${refundId}/transition`, await approver(), { to: 'approved' })
    expect(res.statusCode, res.body).toBe(200)
    const row = res.json() as { status: string; approvedBy: string; approvedAt: string; requestedBy: string }
    expect(row.status).toBe('approved')
    expect(row.approvedBy).toBe(APPROVER)
    expect(row.requestedBy).toBe(REQUESTER)
    expect(row.approvedAt).toBeTruthy()
  })

  it('paying posts a balanced reversing entry and the trial balance still balances as before', async () => {
    const before = { cash: await balance('1000'), revenue: await balance('4000'), vat: await balance('2100'), tb: await trialBalance() }
    /* a manager holds payments `vcax` — no `e`, so cannot disburse */
    expect((await call('POST', `/refunds/${refundId}/transition`, await harness.token('manager'), { to: 'paid' })).statusCode).toBe(403)
    const res = await call('POST', `/refunds/${refundId}/transition`, await harness.token('accountant', { sub: APPROVER }), { to: 'paid' })
    expect(res.statusCode, res.body).toBe(200)
    const row = res.json() as { status: string; journalEntryId: string; journalCode: string; paidAt: string }
    expect(row.status).toBe('paid')
    expect(row.journalEntryId).toBeTruthy()
    expect(row.journalCode).toMatch(/^JE-/)

    const tax = Math.floor((60_000 * sale.invoice.taxHalalas) / sale.invoice.totalHalalas)
    const lines = await asPlatform((tx) =>
      tx.execute(sql`select account_code, debit_halalas, credit_halalas from journal_lines where journal_entry_id = ${row.journalEntryId} order by sort`),
    ) as unknown as { account_code: string; debit_halalas: string; credit_halalas: string }[]
    const by = new Map(lines.map((l) => [l.account_code, { dr: Number(l.debit_halalas), cr: Number(l.credit_halalas) }]))
    expect(by.get('4000')).toEqual({ dr: 60_000 - tax, cr: 0 })
    expect(by.get('2100')).toEqual({ dr: tax, cr: 0 })
    expect(by.get('1000')).toEqual({ dr: 0, cr: 60_000 })
    const debits = lines.reduce((s, l) => s + Number(l.debit_halalas), 0)
    const credits = lines.reduce((s, l) => s + Number(l.credit_halalas), 0)
    expect(debits).toBe(credits)

    expect(await balance('1000')).toBe(before.cash - 60_000)
    expect(await balance('4000')).toBe(before.revenue - (60_000 - tax))
    expect(await balance('2100')).toBe(before.vat - tax)

    const after = await trialBalance()
    /* A balanced entry moves both sides equally, so the difference the seed
     * carries (its unclosed net income) is exactly what it was. */
    expect(after.totals.differenceHalalas).toBe(before.tb.totals.differenceHalalas)
    expect(after.journal.postedDebitHalalas - before.tb.journal.postedDebitHalalas).toBe(60_000)
    expect(after.journal.postedCreditHalalas - before.tb.journal.postedCreditHalalas).toBe(60_000)
  })

  it('paid is terminal, and the DB refuses a self-approved row whatever a writer does', async () => {
    expect((await call('POST', `/refunds/${refundId}/transition`, await approver(), { to: 'rejected', reason: 'late' })).statusCode).toBe(422)
    await expect(
      asPlatform((tx) => tx.execute(sql`update refunds set approved_by = requested_by where id = ${refundId}`)),
    ).rejects.toThrow()
  })

  it('reports totals by status from the server', async () => {
    const res = (await call('GET', '/refunds', await harness.token('manager'))).json() as { totals: { status: string; count: number; amountHalalas: number }[] }
    expect(res.totals.find((t) => t.status === 'paid')).toEqual({ status: 'paid', count: 1, amountHalalas: 60_000 })
    expect(res.totals.find((t) => t.status === 'rejected')?.count).toBe(1)
  })
})

describe('isolation and grants', () => {
  it('refuses roles without payments, and 404s the neighbouring organization', async () => {
    for (const role of ['technician', 'hr', 'callcenter', 'customer'] as const) {
      expect((await call('GET', '/refunds', await harness.token(role))).statusCode, role).toBe(403)
    }
    const neighbour = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const list = (await call('GET', '/refunds', neighbour)).json() as { rows: unknown[] }
    expect(list.rows).toHaveLength(0)
    const [any] = await asPlatform((tx) => tx.select({ id: refunds.id }).from(refunds).limit(1))
    expect((await call('POST', `/refunds/${any!.id}/transition`, neighbour, { to: 'rejected', reason: 'x' })).statusCode).toBe(404)
    expect((await call('POST', '/refunds', neighbour, { paymentId: sale.paymentId, amountHalalas: 1, method: 'cash', reason: 'x' })).statusCode).toBe(404)
  })

  it('a customer sees their own refunds in the wallet, never a neighbour’s', async () => {
    const mine = await call('GET', '/portal/customer/wallet', await harness.token('customer', { customerId: ahmed.customerId, sub: ahmed.userId }))
    expect(mine.statusCode, mine.body).toBe(200)
    const body = mine.json() as { money: { refundedHalalas: number }; refunds: { status: string }[] }
    expect(body.money.refundedHalalas).toBe(60_000)
    expect(body.refunds.some((r) => r.status === 'paid')).toBe(true)

    const hers = (await call('GET', '/portal/customer/wallet', await harness.token('customer', { customerId: fatima.customerId, sub: fatima.userId }))).json() as { money: { refundedHalalas: number }; refunds: unknown[] }
    expect(hers.money.refundedHalalas).toBe(0)
    expect(hers.refunds).toHaveLength(0)

    const principal: Principal = { userId: fatima.userId, orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'customer', scope: 'self', customerId: fatima.customerId }
    const seen = await withTenant(harness.handle.db, principal, (tx) => tx.select({ id: refunds.id }).from(refunds))
    expect(seen).toHaveLength(0)
  })
})
