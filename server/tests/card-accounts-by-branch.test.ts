/** One workshop, several Moyasar accounts. The money of an invoice goes to the
 *  account of the invoice's own branch, and stays with that account for good.
 *
 *  Main and Second share account One, Third has account Two, Fourth has none.
 *  Two fake accounts, one fake `fetch`: nothing leaves this machine. */
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import type { CardAccountsSetup, RoleId } from '@salis/contract'
import { withAuthPlane } from '../src/auth'
import { buildApp } from '../src/app'
import type { FetchLike } from '../src/integrations/http'
import { cardConfig, connectWorkshop, keyValues, useSealingKey, webhookUrl } from './card-account-fixture'
import { principalId, SEED, startHarness, type Harness } from './harness'
import { startMoyasarMock, type MoyasarMock } from './provider-mocks'

const BASE = 'https://moyasar.fake/v1'
const MAIN = SEED.mainBranchId
const SECOND = SEED.secondBranchId
const THIRD = ulid()
const FOURTH = ulid()
const keysOf = (name: string) => ({
  secretKey: `sk_test_${name}_secret`,
  publishableKey: `pk_test_${name}`,
  webhookSecret: `${name}-webhook-secret-value`,
})
const keysOne = keysOf('account_one')
const keysTwo = keysOf('account_two')

let harness: Harness
let app: FastifyInstance
let one: MoyasarMock
let two: MoyasarMock
let idOne = ''
let idTwo = ''
const seen: string[] = []

const basic = (secret: string) => `Basic ${Buffer.from(`${secret}:`).toString('base64')}`
const fakeFetch: FetchLike = async (url, init) => {
  const { authorization } = (init?.headers ?? {}) as Record<string, string>
  const mock = authorization === basic(keysOne.secretKey) ? one : authorization === basic(keysTwo.secretKey) ? two : null
  if (!mock) return new Response('{"type":"authentication_error"}', { status: 401 })
  return fetch(String(url).replace(BASE, `${mock.url}/v1`), init)
}

let seq = 0
async function call(
  role: RoleId,
  method: 'GET' | 'PUT' | 'POST' | 'PATCH' | 'DELETE',
  url: string,
  body?: object,
  branchId: string | null = MAIN,
) {
  const response = await app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${await harness.token(role, { branchId })}`,
      ...(method === 'POST' ? { 'idempotency-key': `by-branch-${++seq}` } : {}),
    },
    ...(body ? { payload: body } : {}),
  })
  seen.push(response.body)
  return response
}
async function ok<T>(...args: Parameters<typeof call>): Promise<T> {
  const response = await call(...args)
  expect(response.statusCode, `${args[2]}: ${response.body}`).toBeLessThan(300)
  return response.json() as T
}
const rows = <T>(statement: ReturnType<typeof sql>): Promise<T[]> =>
  withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])

const link = (branchId: string, accountId: string | null) =>
  ok<CardAccountsSetup>('owner', 'PUT', `/card-accounts/branches/${branchId}`, { accountId })
const accounts = () => ok<CardAccountsSetup>('owner', 'GET', '/card-accounts')

interface Made { _id: string; totalHalalas: number }
/** An issued invoice, typed in by an accountant of `staffBranch`. */
async function invoice(staffBranch: string | null, extra: object = {}): Promise<Made> {
  const made = await ok<Made>('accountant', 'POST', '/invoices', {
    customerName: 'Card Payer',
    dueDate: '2099-12-31',
    lines: [{ description: 'Brake service', kind: 'labour', qty: 1, unitPriceHalalas: 100_000 }],
    ...extra,
  }, staffBranch)
  await ok('accountant', 'POST', `/invoices/${made._id}/issue`, {}, staffBranch)
  return made
}
async function jobIn(branchId: string | null): Promise<string> {
  const id = ulid()
  await rows(sql`
    insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage)
    values (${id}, ${SEED.orgId}, ${branchId}, ${`BB${String(++seq).padStart(6, '0')}`}, 'Card Payer', 'Nissan Patrol',
            'general', 'in_progress', 'delivery')`)
  return id
}
const branchOf = async (table: 'invoices' | 'payments' | 'gateway_payments', column: string, id: string) =>
  (await rows<{ branch_id: string | null }>(
    sql`select branch_id from ${sql.identifier(table)} where ${sql.identifier(column)} = ${id}`,
  )).map((row) => row.branch_id)

const checkout = (invoiceId: string, staffBranch: string | null = MAIN) =>
  call('accountant', 'POST', `/invoices/${invoiceId}/checkout`, { mode: 'hosted' }, staffBranch)

/** Opens a page and says which Moyasar account it was opened on. */
async function opened(invoiceId: string, staffBranch: string | null = MAIN) {
  const before = { one: one.invoices.size, two: two.invoices.size }
  const response = await checkout(invoiceId, staffBranch)
  expect(response.statusCode, response.body).toBe(201)
  const on = [
    ...(one.invoices.size > before.one ? [one] : []),
    ...(two.invoices.size > before.two ? [two] : []),
  ]
  expect(on).toHaveLength(1)
  const id = response.json().gatewayPayment._id as string
  return { id, account: on[0]!, ref: [...on[0]!.invoices.keys()].at(-1) as string }
}
const attemptOf = (account: MoyasarMock, ref: string) =>
  (account.invoices.get(ref)?.payments as Record<string, unknown>[])[0] as Record<string, unknown>

async function notice(accountId: string, secret: string, paid: Awaited<ReturnType<typeof opened>>) {
  const attempt = attemptOf(paid.account, paid.ref)
  const response = await app.inject({
    method: 'POST',
    url: webhookUrl(SEED.orgId, accountId),
    headers: { 'content-type': 'application/json' },
    payload: JSON.stringify({
      id: ulid(),
      type: 'payment_paid',
      created_at: new Date().toISOString(),
      live: false,
      data: { ...attempt, invoice_id: paid.ref, metadata: { gateway_payment_id: paid.id, org_id: SEED.orgId } },
      secret_token: secret,
    }),
  })
  seen.push(response.body)
  return response
}
const stored = async (id: string) =>
  (await rows<{ status: string; account_ref: string; confirmed_by: string | null }>(
    sql`select status, account_ref, confirmed_by from gateway_payments where id = ${id}`,
  ))[0]!

/** A full credit note, sent back to the card. */
async function refund(invoiceId: string, paymentId: string, amountHalalas: number) {
  const note = await ok<Made>('accountant', 'POST', `/invoices/${invoiceId}/credit-notes`, {
    reasonCode: 'cancellation',
    reason: 'Customer cancelled the job',
  })
  await ok('accountant', 'POST', `/credit-notes/${note._id}/issue`, {})
  return call('accountant', 'POST', `/credit-notes/${note._id}/card-refund`, { gatewayPaymentId: paymentId, amountHalalas })
}
const refundsSentTo = (mock: MoyasarMock) => mock.requests.filter((request) => request.path.endsWith('/refund')).length

beforeAll(async () => {
  useSealingKey()
  harness = await startHarness()
  one = await startMoyasarMock(keysOne.secretKey)
  two = await startMoyasarMock(keysTwo.secretKey)
  app = await buildApp({ db: harness.handle.db, env: harness.env, integrationConfig: cardConfig(BASE), paymentFetch: fakeFetch })
  await app.ready()
  await rows(sql`insert into branches (id, org_id, name) values
    (${THIRD}, ${SEED.orgId}, 'Third Branch'), (${FOURTH}, ${SEED.orgId}, 'Fourth Branch')`)
  idOne = await connectWorkshop(app, harness, keysOne, undefined, [MAIN, SECOND])
  idTwo = await connectWorkshop(app, harness, keysTwo, undefined, [THIRD])
}, 120_000)

afterAll(async () => {
  await app?.close()
  await one?.close()
  await two?.close()
  await harness?.close()
})

describe('the account comes from the invoice’s branch', () => {
  it('sends two branches to the account they share and a third to its own, whoever asks', async () => {
    for (const [branch, account, accountId] of [
      [MAIN, one, idOne],
      [SECOND, one, idOne],
      [THIRD, two, idTwo],
    ] as const) {
      const made = await invoice(branch)
      /* Staff of another branch, and of none. */
      const page = await opened(made._id, branch === MAIN ? THIRD : null)
      expect(page.account).toBe(account)
      expect((await stored(page.id)).account_ref).toBe(accountId)
      expect(await branchOf('gateway_payments', 'id', page.id)).toEqual([branch])
    }
  })

  it('takes no card payment for a branch with no link, and falls back to no other account', async () => {
    const made = await invoice(FOURTH)
    const before = one.requests.length + two.requests.length
    expect((await checkout(made._id, MAIN)).statusCode).toBe(503)
    expect((await call('accountant', 'GET', `/payments/gateway?invoiceId=${made._id}`)).statusCode).toBe(503)
    expect(one.requests.length + two.requests.length).toBe(before)
    expect(await branchOf('gateway_payments', 'invoice_id', made._id)).toEqual([])
    expect((await accounts()).branches.find((branch) => branch.id === FOURTH)).toMatchObject({ accountId: null, takesCards: false })
  })

  it('takes none while the branch’s account is off, though another account is ready', async () => {
    const made = await invoice(THIRD)
    await ok('owner', 'PUT', `/card-accounts/${idTwo}/enabled`, { enabled: false })
    try {
      expect((await checkout(made._id)).statusCode).toBe(503)
    } finally {
      await ok('owner', 'PUT', `/card-accounts/${idTwo}/enabled`, { enabled: true })
    }
    expect((await opened(made._id)).account).toBe(two)
  })

  it('refuses an invoice with no branch, and one filed under another branch than its job', async () => {
    const none = await invoice(null)
    expect(await branchOf('invoices', 'id', none._id)).toEqual([null])
    const wrong = await invoice(MAIN, { jobCardId: await jobIn(THIRD) })
    await rows(sql`update invoices set branch_id = ${MAIN} where id = ${wrong._id}`)
    for (const made of [none, wrong]) {
      const refused = await checkout(made._id)
      expect(refused.statusCode, refused.body).toBe(422)
      expect(refused.json().error.field).toBe('branchId')
    }
  })
})

describe('the branch an invoice is filed under', () => {
  it('is the job card’s when head office types it in', async () => {
    const made = await invoice(MAIN, { jobCardId: await jobIn(THIRD) })
    expect(await branchOf('invoices', 'id', made._id)).toEqual([THIRD])
    expect((await opened(made._id)).account).toBe(two)
  })

  it('is the writer’s when the job card has none, and it can then be paid by card', async () => {
    const made = await invoice(THIRD, { jobCardId: await jobIn(null) })
    expect(await branchOf('invoices', 'id', made._id)).toEqual([THIRD])
    expect((await opened(made._id)).account).toBe(two)
  })

  it('is the estimate’s when it is made from one', async () => {
    const estimate = await ok<{ _id: string }>('advisor', 'POST', '/estimates', {
      customerName: 'Card Payer',
      vehicleLabel: 'Nissan Patrol 2022',
      lines: [{ description: 'Brake service', kind: 'labour', qty: 1, unitPriceHalalas: 40_000 }],
    }, THIRD)
    await ok('advisor', 'PATCH', `/estimates/${estimate._id}`, { status: 'sent' }, THIRD)
    await ok('owner', 'POST', `/estimates/${estimate._id}/approve`, {})
    await ok('accountant', 'POST', `/estimates/${estimate._id}/invoice`, { dueDate: '2099-12-31' }, MAIN)
    expect(await branchOf('invoices', 'estimate_id', estimate._id)).toEqual([THIRD])
  })

  it('is the job card’s when the estimate it bills has one', async () => {
    const jobCardId = await jobIn(SECOND)
    const estimate = await ok<{ _id: string }>('advisor', 'POST', '/estimates', {
      jobCardId,
      customerName: 'Card Payer',
      vehicleLabel: 'Nissan Patrol 2022',
      lines: [{ description: 'Brake service', kind: 'labour', qty: 1, unitPriceHalalas: 40_000 }],
    }, SECOND)
    await ok('advisor', 'PATCH', `/estimates/${estimate._id}`, { status: 'sent' }, SECOND)
    await ok('owner', 'POST', `/estimates/${estimate._id}/approve`, {})
    await ok('accountant', 'POST', `/estimates/${estimate._id}/invoice`, { dueDate: '2099-12-31' }, THIRD)
    expect(await branchOf('invoices', 'estimate_id', estimate._id)).toEqual([SECOND])
  })
})

describe('a payment confirmed by staff', () => {
  it('is filed with its receipt under the invoice’s branch, and names who confirmed it', async () => {
    const made = await invoice(THIRD)
    const page = await opened(made._id)
    two.pay(page.ref)
    const done = await ok<{ outcome: string }>('accountant', 'POST', `/gateway-payments/${page.id}/confirm`, {}, MAIN)
    expect(done.outcome).toBe('captured')
    expect(await branchOf('payments', 'invoice_id', made._id)).toEqual([THIRD])
    const receipts = await rows<{ branch_id: string | null }>(sql`
      select r.branch_id from receipts r join invoices i on i.code = r.invoice_code and i.org_id = r.org_id where i.id = ${made._id}`)
    expect(receipts).toEqual([{ branch_id: THIRD }])
    expect((await stored(page.id)).confirmed_by).toBe(principalId('accountant'))
  })

  it('names nobody when Moyasar’s notice settled it', async () => {
    const made = await invoice(MAIN)
    const page = await opened(made._id)
    one.pay(page.ref)
    const heard = await notice(idOne, keysOne.webhookSecret, page)
    expect(heard.json().outcome, heard.body).toBe('captured')
    expect(await branchOf('payments', 'invoice_id', made._id)).toEqual([MAIN])
    expect((await stored(page.id)).confirmed_by).toBeNull()
  })
})

describe('a branch that moves while a payment is open', () => {
  it('leaves the payment, its late notice and its refund with the account it was opened on', async () => {
    const made = await invoice(SECOND)
    const page = await opened(made._id)
    expect(page.account).toBe(one)
    await link(SECOND, idTwo)
    try {
      /* Asking again gives the open page back, not a second one elsewhere. */
      const pagesOnTwo = two.invoices.size
      const again = await checkout(made._id)
      expect(again.json().gatewayPayment._id, again.body).toBe(page.id)
      expect(two.invoices.size).toBe(pagesOnTwo)

      one.pay(page.ref)
      const late = await notice(idOne, keysOne.webhookSecret, page)
      expect(late.json().outcome, late.body).toBe('captured')
      expect((await stored(page.id)).account_ref).toBe(idOne)

      const sent = { one: refundsSentTo(one), two: refundsSentTo(two) }
      const back = await refund(made._id, page.id, made.totalHalalas)
      expect(back.statusCode, back.body).toBe(201)
      expect({ one: refundsSentTo(one), two: refundsSentTo(two) }).toEqual({ one: sent.one + 1, two: sent.two })
      /* Booked where the money came in, whoever's branch refunded it. */
      const booked = await rows<{ paid: string; posted: string }>(sql`
        select p.branch_id as paid, j.branch_id as posted
          from credit_note_refunds r
          join account_payments p on p.source = 'credit_note_refund' and p.source_id = r.id
          join journal_entries j on j.source = 'credit_note_refund' and j.source_id = r.id
         where r.invoice_id = ${made._id}`)
      expect(booked).toEqual([{ paid: SECOND, posted: SECOND }])

      /* A new invoice of the branch goes to the new account. */
      expect((await opened((await invoice(SECOND))._id)).account).toBe(two)
    } finally {
      await link(SECOND, idOne)
    }
  })

  it('refuses one account’s notice at another account’s address, with either secret', async () => {
    const made = await invoice(MAIN)
    const page = await opened(made._id)
    one.pay(page.ref)
    expect((await notice(idTwo, keysOne.webhookSecret, page)).statusCode).toBe(401)
    await notice(idTwo, keysTwo.webhookSecret, page)
    expect((await stored(page.id)).status).toBe('initiated')
    expect(await branchOf('payments', 'invoice_id', made._id)).toEqual([])
    expect((await notice(idOne, keysOne.webhookSecret, page)).json().outcome).toBe('captured')
  })
})

describe('a closed account', () => {
  it('takes no new payment, cannot be linked or removed, and still settles and refunds', async () => {
    const made = await invoice(THIRD)
    const waiting = await invoice(THIRD)
    const page = await opened(made._id)
    await ok('owner', 'PUT', `/card-accounts/${idTwo}/closed`, { closed: true })
    try {
      expect((await checkout(waiting._id)).statusCode).toBe(503)
      expect((await call('owner', 'PUT', `/card-accounts/${idTwo}/enabled`, { enabled: true })).statusCode).toBe(422)
      expect((await call('owner', 'PUT', `/card-accounts/branches/${FOURTH}`, { accountId: idTwo })).statusCode).toBe(422)
      expect((await call('owner', 'DELETE', `/card-accounts/${idTwo}`)).statusCode).toBe(409)
      two.pay(page.ref)
      expect((await notice(idTwo, keysTwo.webhookSecret, page)).json().outcome).toBe('captured')
      const back = await refund(made._id, page.id, made.totalHalalas)
      expect(back.statusCode, back.body).toBe(201)
    } finally {
      await ok('owner', 'PUT', `/card-accounts/${idTwo}/closed`, { closed: false })
      await ok('owner', 'PUT', `/card-accounts/${idTwo}/enabled`, { enabled: true })
      await link(THIRD, idTwo)
    }
  })
})

describe('setting accounts up', () => {
  it('refuses the same Moyasar account twice, a name in use, and another workshop’s branch or account', async () => {
    const same = await call('owner', 'POST', '/card-accounts', { name: 'Again', keys: keyValues(keysOne) })
    expect(same.statusCode, same.body).toBe(409)
    const taken = await call('owner', 'PATCH', `/card-accounts/${idTwo}`, { name: keysOne.publishableKey.toUpperCase() })
    expect(taken.statusCode, taken.body).toBe(409)
    expect((await call('owner', 'PUT', `/card-accounts/branches/${SEED.otherBranchId}`, { accountId: idOne })).statusCode).toBe(404)
    const theirs = ulid()
    await rows(sql`insert into card_accounts (id, org_id, name) values (${theirs}, ${SEED.otherOrgId}, 'Theirs')`)
    for (const accountId of [theirs, ulid()]) {
      expect((await call('owner', 'PUT', `/card-accounts/branches/${FOURTH}`, { accountId })).statusCode).toBe(404)
    }
    const stranger = await app.inject({
      method: 'POST',
      url: `/api/v1/card-accounts/${idOne}/check`,
      headers: { authorization: `Bearer ${await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })}` },
      payload: {},
    })
    expect(stranger.statusCode, stranger.body).toBe(404)
  })

  it('shows a branch manager their own branch, not a wrong answer for the others', async () => {
    const setup = await ok<CardAccountsSetup>('manager', 'GET', '/card-accounts', undefined, THIRD)
    expect(setup.canManage).toBe(false)
    expect(setup.branches.map(({ id, accountId, takesCards }) => ({ id, accountId, takesCards }))).toEqual([
      { id: THIRD, accountId: idTwo, takesCards: true },
    ])
  })

  it('logs every change under the owner’s name, and no key value anywhere', async () => {
    const trail = await rows<{ action: string; actor: string }>(sql`
      select action, actor_id as actor from audit_log where org_id = ${SEED.orgId} and entity = 'card_account'`)
    /* Two set up in five and four steps, then the changes the cases above made. */
    expect(trail.length).toBeGreaterThanOrEqual(15)
    expect(new Set(trail.map((row) => row.actor))).toEqual(new Set([principalId('owner')]))
    const everything = JSON.stringify([
      seen,
      await rows(sql`select * from audit_log where org_id = ${SEED.orgId}`),
      await rows(sql`select * from card_accounts`),
    ])
    for (const { secretKey, webhookSecret } of [keysOne, keysTwo]) {
      expect(everything).not.toContain(secretKey)
      expect(everything).not.toContain(webhookSecret)
    }
  })
})
