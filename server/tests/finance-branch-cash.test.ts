/** Collected cash belongs to the branch of the invoice it settles, not to the
 *  branch of whoever took it (`drizzle/0216`).
 *
 *  Branch A is the main branch and B the second. Every payment here is taken by
 *  the organization-wide accountant, whose home branch is A: a branch-scoped
 *  cashier cannot open another branch's invoice at all. The months are this
 *  suite's own (2009), where the seed holds nothing.
 */
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { RoleId } from '@salis/contract'
import { workshopToday } from '@salis/contract/rules'
import { withTenant, type Principal, type Tx } from '../src/db/tenant'
import { customerCash, customerCashForBranch } from '../src/modules/finance/finance-reports.repository'
import { buildApp } from '../src/app'
import { cardConfig, connectWorkshop, useSealingKey } from './card-account-fixture'
import { SEED, startHarness, type Harness } from './harness'
import { startMoyasarMock } from './provider-mocks'

let harness: Harness
const A = SEED.mainBranchId
const B = SEED.secondBranchId
/** SAR 100 + 15% VAT. */
const TOTAL = 11_500

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

async function send(role: RoleId, branchId: string | null, method: 'GET' | 'POST', url: string, body?: object) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${await harness.token(role, { branchId })}`,
      ...(body ? { 'content-type': 'application/json', 'idempotency-key': crypto.randomUUID() } : {}),
    },
    ...(body ? { payload: body } : {}),
  })
}

/** As the organization-wide accountant at home in `branchId`. */
async function post<T>(branchId: string | null, url: string, status: number, body: object = {}): Promise<T> {
  const res = await send('accountant', branchId, 'POST', url, body)
  expect(res.statusCode, `${url}: ${res.body}`).toBe(status)
  return res.json() as T
}

let phoneSeq = 0
async function customer(): Promise<{ id: string; partnerId: string }> {
  phoneSeq += 1
  const res = await send('owner', B, 'POST', '/customers', { name: 'Branch Cash', phone: `+966 55 730 ${6000 + phoneSeq}` })
  expect(res.statusCode, res.body).toBe(201)
  const row = res.json() as { _id: string; partnerId: string }
  return { id: row._id, partnerId: row.partnerId }
}

async function issued(branchId: string, customerId?: string): Promise<string> {
  const made = await post<{ _id: string }>(branchId, '/invoices', 201, {
    customerId: customerId ?? (await customer()).id,
    customerName: 'Branch Cash',
    dueDate: '2099-12-31',
    lines: [{ description: 'Service', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
  })
  await post(branchId, `/invoices/${made._id}/issue`, 200)
  return made._id
}

type Cash = [received: number, refunded: number]

async function cashOf(role: RoleId, branchId: string, from: string, to: string): Promise<Cash> {
  const res = await send(role, branchId, 'GET', `/invoices/summary?from=${from}&to=${to}`)
  expect(res.statusCode, res.body).toBe(200)
  const { period } = res.json() as { period: Record<string, number> }
  expect(period.collectedHalalas).toBe(period.receivedHalalas! - period.refundedHalalas!)
  const bi = await send(role, branchId, 'GET', `/bi/reports/overview?from=${from}&to=${to}`)
  if (bi.statusCode === 200) {
    const { invoices } = bi.json() as { invoices: Record<string, number> }
    expect(invoices.collectedHalalas).toBe(period.collectedHalalas)
  }
  return [period.receivedHalalas!, period.refundedHalalas!]
}

/** What A's manager, B's manager and the whole organization are shown. */
async function shown(from: string, to = from): Promise<{ a: Cash; b: Cash; org: Cash }> {
  return {
    a: await cashOf('manager', A, from, to),
    b: await cashOf('manager', B, from, to),
    org: await cashOf('accountant', A, from, to),
  }
}

const minus = (after: Cash, before: Cash): Cash => [after[0] - before[0], after[1] - before[1]]

describe('collected cash by the branch of the invoice', () => {
  it('counts a payment taken in A on a B invoice for B, and its refund too', async () => {
    const invoice = await issued(B)
    const today = workshopToday()
    const before = await shown(today)
    await post(A, `/invoices/${invoice}/payments`, 201, { amountHalalas: TOTAL, method: 'Cash', paidOn: '2009-01-10' })
    expect(await shown('2009-01-10')).toEqual({ a: [0, 0], b: [TOTAL, 0], org: [TOTAL, 0] })

    const lines = (await send('accountant', A, 'GET', `/invoices/${invoice}/lines`)).json() as { rows: { _id: string }[] }
    const note = await post<{ _id: string }>(A, `/invoices/${invoice}/credit-notes`, 201, {
      reasonCode: 'cancellation',
      reason: 'Work not carried out',
      lines: [{ invoiceLineId: lines.rows[0]!._id, qty: 1 }],
    })
    await post(A, `/credit-notes/${note._id}/issue`, 200)
    await post(A, `/credit-notes/${note._id}/refund`, 201, { amountHalalas: TOTAL, method: 'Cash' })
    const after = await shown(today)
    expect(minus(after.a, before.a)).toEqual([0, 0])
    expect(minus(after.b, before.b)).toEqual([0, TOTAL])
    expect(minus(after.org, before.org)).toEqual([0, TOTAL])
    expect(await shown('2009-01-10')).toEqual({ a: [0, 0], b: [TOTAL, 0], org: [TOTAL, 0] })
  })

  it('counts a card payment confirmed in A on a B invoice for B, and its card refund too', async () => {
    useSealingKey()
    const secretKey = 'sk_test_branch_cash'
    const moyasar = await startMoyasarMock(secretKey)
    const live = await buildApp({
      db: harness.handle.db,
      env: harness.env,
      integrationConfig: cardConfig(`${moyasar.url}/v1`),
    })
    try {
      await live.ready()
      await connectWorkshop(live, harness, {
        secretKey,
        publishableKey: 'pk_test_branch_cash',
        webhookSecret: 'whsec_branch_cash',
      }, { orgId: SEED.orgId, branchId: B })
      const card = async <T>(url: string, body: object = {}): Promise<T> => {
        const res = await live.inject({
          method: 'POST',
          url: `/api/v1${url}`,
          headers: {
            authorization: `Bearer ${await harness.token('accountant', { branchId: A })}`,
            'idempotency-key': crypto.randomUUID(),
          },
          payload: body,
        })
        expect(res.statusCode, `${url}: ${res.body}`).toBeLessThan(300)
        return res.json() as T
      }

      const invoice = await issued(B)
      const today = workshopToday()
      const before = await shown(today)
      const { gatewayPayment } = await card<{ gatewayPayment: { _id: string } }>(`/invoices/${invoice}/checkout`, { mode: 'hosted' })
      moyasar.pay([...moyasar.invoices.values()].at(-1)?.id as string)
      expect(await card(`/gateway-payments/${gatewayPayment._id}/confirm`)).toMatchObject({ outcome: 'captured' })
      const paid = await shown(today)
      expect(minus(paid.a, before.a)).toEqual([0, 0])
      expect(minus(paid.b, before.b)).toEqual([TOTAL, 0])
      expect(minus(paid.org, before.org)).toEqual([TOTAL, 0])

      const note = await card<{ _id: string }>(`/invoices/${invoice}/credit-notes`, { reasonCode: 'cancellation', reason: 'Work not carried out' })
      await card(`/credit-notes/${note._id}/issue`)
      await card(`/credit-notes/${note._id}/card-refund`, { gatewayPaymentId: gatewayPayment._id, amountHalalas: 2_300 })
      const refunded = await shown(today)
      expect(minus(refunded.a, before.a)).toEqual([0, 0])
      expect(minus(refunded.b, before.b)).toEqual([TOTAL, 2_300])
      expect(minus(refunded.org, before.org)).toEqual([TOTAL, 2_300])
    } finally {
      await live.close()
      await moyasar.close()
    }
  })

  it('counts a payment taken by someone with no home branch once, for the invoice', async () => {
    const invoice = await issued(B)
    await post(null, `/invoices/${invoice}/payments`, 201, { amountHalalas: TOTAL, method: 'Cash', paidOn: '2009-02-10' })
    expect(await shown('2009-02-01', '2009-02-28')).toEqual({ a: [0, 0], b: [TOTAL, 0], org: [TOTAL, 0] })
  })

  it('splits one payment over the branches of the invoices it settles, and its reversal the same way', async () => {
    const who = await customer()
    const invoiceIds = [await issued(A, who.id), await issued(B, who.id)]
    const today = workshopToday()
    const before = await shown(today)
    /* The whole of one invoice and part of the other. */
    const amountHalalas = TOTAL + 3_333
    const payment = await post<{ _id: string }>(A, '/accounting/payments', 201, {
      paymentType: 'inbound',
      invoiceIds,
      amountHalalas,
      method: 'Cash',
      paymentDate: '2009-03-10',
    })
    const paid = await shown('2009-03-10')
    expect([paid.a[0], paid.b[0]].sort((x, y) => x - y)).toEqual([3_333, TOTAL])
    expect(paid.org).toEqual([amountHalalas, 0])

    await post(A, `/accounting/payments/${payment._id}/cancel`, 200)
    /* The closed month does not move, and today gives back exactly its split. */
    expect(await shown('2009-03-10')).toEqual(paid)
    const after = await shown(today)
    expect(minus(after.a, before.a)).toEqual([0, paid.a[0]])
    expect(minus(after.b, before.b)).toEqual([0, paid.b[0]])
    expect(minus(after.org, before.org)).toEqual([0, amountHalalas])
  })

  it('counts a registered payment of a B invoice for B alone', async () => {
    const who = await customer()
    await post(A, '/accounting/payments', 201, {
      paymentType: 'inbound',
      invoiceIds: [await issued(B, who.id)],
      method: 'Cash',
      paymentDate: '2009-04-10',
    })
    expect(await shown('2009-04-10')).toEqual({ a: [0, 0], b: [TOTAL, 0], org: [TOTAL, 0] })
  })

  it('follows a debit note, and the refund of its reversal, to the invoice', async () => {
    const invoice = await issued(B)
    const today = workshopToday()
    const before = await shown(today)
    const note = await post<{ _id: string }>(A, `/invoices/${invoice}/debit-notes`, 201, {
      reasonCode: 'additional_supply',
      reason: 'Extra labour',
      lines: [{ description: 'Labour', kind: 'labour', qty: 1, unitPriceHalalas: 2_000 }],
    })
    await post(A, `/debit-notes/${note._id}/issue`, 200)
    await post(A, `/debit-notes/${note._id}/payments`, 201, { amountHalalas: 2_300, method: 'Cash', paidOn: '2009-06-10' })
    expect(await shown('2009-06-10')).toEqual({ a: [0, 0], b: [2_300, 0], org: [2_300, 0] })

    const reversal = await post<{ _id: string }>(A, `/debit-notes/${note._id}/credit-notes`, 201, {
      reasonCode: 'cancellation',
      reason: 'Labour was not done',
    })
    await post(A, `/credit-notes/${reversal._id}/issue`, 200)
    await post(A, `/credit-notes/${reversal._id}/refund`, 201, { amountHalalas: 2_300, method: 'Cash' })
    const after = await shown(today)
    expect(minus(after.a, before.a)).toEqual([0, 0])
    expect(minus(after.b, before.b)).toEqual([0, 2_300])
    expect(minus(after.org, before.org)).toEqual([0, 2_300])
  })

  it('keeps money on account with the branch that took it, before and after it is cancelled', async () => {
    const { partnerId } = await customer()
    const today = workshopToday()
    const before = await shown(today)
    const payment = await post<{ _id: string }>(A, '/accounting/payments', 201, {
      paymentType: 'inbound',
      partnerId,
      amountHalalas: 5_000,
      method: 'Cash',
      paymentDate: '2009-05-10',
    })
    expect(await shown('2009-05-10')).toEqual({ a: [5_000, 0], b: [0, 0], org: [5_000, 0] })
    await post(A, `/accounting/payments/${payment._id}/cancel`, 200)
    expect(await shown('2009-05-10')).toEqual({ a: [5_000, 0], b: [0, 0], org: [5_000, 0] })
    const after = await shown(today)
    expect(minus(after.a, before.a)).toEqual([0, 5_000])
    expect(minus(after.b, before.b)).toEqual([0, 0])
  })

  it('adds up to the organization over the whole year', async () => {
    const { a, b, org } = await shown('2009-01-01', '2009-12-31')
    expect([a[0] + b[0], a[1] + b[1]]).toEqual(org)
  })
})

const principal = (over: Partial<Principal>): Principal => ({
  userId: SEED.systemUserId,
  orgId: SEED.orgId,
  branchId: B,
  role: 'manager',
  scope: 'branch',
  name: 'branch cash',
  ...over,
})

describe('the two readings of the same money', () => {
  /* Every branch, plus what belongs to no branch once, is the organization:
   * over closed and open-ended ranges, seeded history included. */
  it.each([
    [null, null],
    ['2009-03-01', null],
    [null, '2009-04-30'],
    ['2009-01-01', '2009-12-31'],
  ])('agree from %s to %s', async (from, to) => {
    const range = { from, to }
    const pair = (row?: { received: number; refunded: number }) => [Number(row?.received), Number(row?.refunded)] as Cash
    const org = await withTenant(harness.handle.db, principal({ role: 'owner', scope: 'all' }), async (tx: Tx) => ({
      cash: pair(await customerCash(tx, range)),
      branches: (await tx.execute(sql`select id from branches`)) as unknown as { id: string }[],
    }))
    const of = (branchId: string | null) =>
      withTenant(harness.handle.db, principal({ branchId }), async (tx: Tx) => pair(await customerCashForBranch(tx, range)))
    const none = await of(null)
    const sum: Cash = [...none]
    for (const { id } of org.branches) {
      const own = minus(await of(id), none)
      sum[0] += own[0]
      sum[1] += own[1]
    }
    expect(org.cash[0]).toBeGreaterThan(0)
    expect(sum).toEqual(org.cash)
  })
})

describe('what the function gives away', () => {
  const read = async (over: Partial<Principal>) =>
    withTenant(harness.handle.db, principal(over), async (tx: Tx) => {
      const [row] = (await tx.execute(
        sql`select * from customer_cash_for_branch('2009-01-01', '2009-12-31')`,
      )) as unknown as Record<string, unknown>[]
      const [scope] = (await tx.execute(sql`select app_scope() as scope`)) as unknown as { scope: string }[]
      expect(scope!.scope, 'the raised scope ends with the function').toBe(over.scope ?? 'branch')
      return Object.fromEntries(Object.entries(row!).map(([k, v]) => [k, Number(v)]))
    })

  it('is two totals, and the payments themselves stay hidden', async () => {
    const totals = await read({})
    expect(Object.keys(totals).sort()).toEqual(['received', 'refunded'])
    expect(totals.received).toBeGreaterThan(0)
    const seen = await withTenant(harness.handle.db, principal({}), (tx: Tx) =>
      tx.execute(sql`select id from payments where paid_on between '2009-01-01' and '2009-12-31' and branch_id = ${A}`),
    )
    expect(seen).toHaveLength(0)
  })

  it('is nothing for another organization, a customer or an external party', async () => {
    const nothing = { received: 0, refunded: 0 }
    expect(await read({ orgId: '01JORGNOBODYXXXXXXXXXXXXXX' })).toEqual(nothing)
    expect(await read({ scope: 'self' })).toEqual(nothing)
    expect(await read({ scope: 'external' })).toEqual(nothing)
  })

  it('does not let the application call the inner half and claim a scope', async () => {
    const refused = await withTenant(harness.handle.db, principal({}), (tx: Tx) =>
      tx.execute(sql`select * from customer_cash_for_branch_rows('branch', null, null)`),
    ).then(
      () => null,
      (e: { code?: string; cause?: { code?: string } }) => e.code ?? e.cause?.code,
    )
    expect(refused).toBe('42501')
  })
})
