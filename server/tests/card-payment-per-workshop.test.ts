/** Each workshop takes card payments on its own Moyasar account. Two workshops,
 *  two fake accounts, one fake `fetch`: nothing leaves this machine. */
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import type { RoleId } from '@salis/contract'
import { withAuthPlane } from '../src/auth'
import { buildApp } from '../src/app'
import { runCardReconcileTick } from '../src/jobs/card-payments'
import { credentialSealer } from '../src/integrations/center/service'
import type { FetchLike } from '../src/integrations/http'
import { assertWorkshopOwner, keyProblem, workshopGateways } from '../src/modules/payments/card-account.service'
import { ledgerFor } from '../src/routes/payments'
import { cardConfig, connectWorkshop, keyValues, setVatNumber, useSealingKey, VAT_NUMBER } from './card-account-fixture'
import { SEED, startHarness, type Harness } from './harness'
import { startMoyasarMock, type MoyasarMock } from './provider-mocks'

const BASE = 'https://moyasar.fake/v1'
const A: { orgId: string; branchId: string } = { orgId: SEED.orgId, branchId: SEED.mainBranchId }
const B = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }
const keysOf = (name: string) => ({
  secretKey: `sk_test_${name}_secret`,
  publishableKey: `pk_test_${name}_publishable`,
  webhookSecret: `${name}-webhook-secret-value`,
})
const keysA = keysOf('workshop_a')
const keysB = keysOf('workshop_b')

let harness: Harness
let app: FastifyInstance
let accountA: MoyasarMock
let accountB: MoyasarMock
/** Which account each secret key opens; a key not listed is answered 401. */
const secrets = new Map<string, { mock: MoyasarMock; accepted: string }>()

const basic = (secret: string) => `Basic ${Buffer.from(`${secret}:`).toString('base64')}`
const fakeFetch: FetchLike = async (url, init) => {
  const headers = (init?.headers ?? {}) as Record<string, string>
  const found = [...secrets].find(([secret]) => headers.authorization === basic(secret))?.[1]
  if (!found) return new Response('{"type":"authentication_error"}', { status: 401 })
  return fetch(String(url).replace(BASE, `${found.mock.url}/v1`), {
    ...init,
    headers: { ...headers, authorization: basic(found.accepted) },
  })
}

/** Every response body this suite has seen, to be searched for key values. */
const seen: string[] = []

async function call(
  role: RoleId,
  method: 'GET' | 'PUT' | 'POST' | 'DELETE',
  url: string,
  body?: unknown,
  workshop = A,
  key?: string,
) {
  const response = await app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${await harness.token(role, workshop)}`,
      ...(key ? { 'idempotency-key': key } : {}),
    },
    ...(body === undefined ? {} : { payload: body as object }),
  })
  seen.push(response.body)
  return response
}

const rows = <T>(statement: ReturnType<typeof sql>): Promise<T[]> =>
  withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])

const center = '/integration-center/card_gateway'
const setup = async (workshop = A, role: RoleId = 'owner') =>
  (await call(role, 'GET', `${center}/card-payments`, undefined, workshop)).json()
const turn = (enabled: boolean, workshop = A, role: RoleId = 'owner') =>
  call(role, 'PUT', `${center}/card-payments`, { enabled }, workshop)
const saveKeys = (keys: ReturnType<typeof keysOf>, workshop = A, role: RoleId = 'owner') =>
  call(role, 'PUT', `${center}/credentials`, { values: keyValues(keys) }, workshop)
const check = (workshop = A, role: RoleId = 'owner') => call(role, 'POST', `${center}/health-check`, {}, workshop)

let seq = 0
async function invoice(workshop = A) {
  const created = await call(
    'accountant',
    'POST',
    '/invoices',
    {
      customerName: 'Card Payer',
      dueDate: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
      lines: [{ description: 'Brake service', kind: 'labour', qty: 1, unitPriceHalalas: 100_000 }],
    },
    workshop,
    `pw-inv-${++seq}`,
  )
  expect(created.statusCode, created.body).toBe(201)
  const made = created.json() as { _id: string; totalHalalas: number }
  const issued = await call('accountant', 'POST', `/invoices/${made._id}/issue`, {}, workshop)
  expect(issued.statusCode, issued.body).toBe(200)
  return made
}

const checkout = (invoiceId: string, workshop = A, extra: Record<string, unknown> = {}) =>
  call('accountant', 'POST', `/invoices/${invoiceId}/checkout`, { mode: 'hosted', ...extra }, workshop, `pw-chk-${++seq}`)
const confirm = (id: string, workshop = A) => call('accountant', 'POST', `/gateway-payments/${id}/confirm`, {}, workshop)

/** Opens a checkout and returns it with the provider's own invoice record. */
async function opened(workshop = A, account = accountA) {
  const made = await invoice(workshop)
  const response = await checkout(made._id, workshop)
  expect(response.statusCode, response.body).toBe(201)
  const ref = [...account.invoices.keys()].at(-1) as string
  return { invoice: made, id: response.json().gatewayPayment._id as string, ref }
}
const attemptOn = (account: MoyasarMock, ref: string) =>
  (account.invoices.get(ref)?.payments as Record<string, unknown>[])[0] as Record<string, unknown>

async function webhook(orgId: string, secret: string, event: Record<string, unknown>) {
  const response = await app.inject({
    method: 'POST',
    url: `/api/v1/webhooks/payments/moyasar/${orgId}`,
    headers: { 'content-type': 'application/json' },
    payload: JSON.stringify({ ...event, secret_token: secret }),
  })
  seen.push(response.body)
  return response
}

const statusOf = async (id: string) =>
  (await rows<{ status: string }>(sql`select status from gateway_payments where id = ${id}`))[0]?.status

beforeAll(async () => {
  useSealingKey()
  harness = await startHarness()
  accountA = await startMoyasarMock(keysA.secretKey)
  accountB = await startMoyasarMock(keysB.secretKey)
  secrets.set(keysA.secretKey, { mock: accountA, accepted: keysA.secretKey })
  secrets.set(keysB.secretKey, { mock: accountB, accepted: keysB.secretKey })
  app = await buildApp({ db: harness.handle.db, env: harness.env, integrationConfig: cardConfig(BASE), paymentFetch: fakeFetch })
  await app.ready()
}, 120_000)

afterAll(async () => {
  await app?.close()
  await accountA?.close()
  await accountB?.close()
  await harness?.close()
})

describe('off until the owner has done every step', () => {
  it('offers nothing to a workshop with no keys', async () => {
    const made = await invoice()
    expect((await call('accountant', 'GET', '/payments/gateway')).statusCode).toBe(503)
    expect((await checkout(made._id)).statusCode).toBe(503)
    const state = await setup()
    expect(state).toMatchObject({ canManage: true, enabled: false, offered: false })
    expect(state.blockers.map((b: { code: string }) => b.code)).toContain('keys_missing')
    expect(state.webhookPath).toContain(SEED.orgId)
  })

  it('needs the keys checked, then a VAT number, then the switch', async () => {
    await setVatNumber(harness, A.orgId, null)
    expect((await saveKeys(keysA)).statusCode).toBe(200)
    expect((await turn(true)).statusCode).toBe(422)
    expect((await check()).statusCode).toBe(200)
    const noVat = await turn(true)
    expect(noVat.statusCode, noVat.body).toBe(422)
    await setVatNumber(harness, A.orgId, VAT_NUMBER)
    expect((await call('accountant', 'GET', '/payments/gateway')).statusCode).toBe(503)
    const on = await turn(true)
    expect(on.statusCode, on.body).toBe(200)
    expect(on.json()).toMatchObject({ enabled: true, offered: true, testMode: true })
    const publicConfig = await call('accountant', 'GET', '/payments/gateway')
    expect(publicConfig.json()).toMatchObject({ publishableKey: keysA.publishableKey, mock: false })
    expect((await call('accountant', 'GET', '/payments/gateway', undefined, B)).statusCode).toBe(503)
  })

  it('stops new checkouts when the VAT number goes', async () => {
    const made = await invoice()
    await setVatNumber(harness, A.orgId, '123')
    expect((await checkout(made._id)).statusCode).toBe(503)
    await setVatNumber(harness, A.orgId, VAT_NUMBER)
  })

  it('refuses test keys where customers are real, and a mismatched pair anywhere', () => {
    expect(keyProblem(keysA, 'production')).toBeTruthy()
    expect(keyProblem(keysA, 'delivery')).toBeTruthy()
    expect(keyProblem(keysA, 'stage')).toBeNull()
    expect(keyProblem({ ...keysA, publishableKey: 'pk_live_other' }, 'stage')).toBeTruthy()
  })
})

describe('the keys and the switch are the owner’s alone', () => {
  it.each(['manager', 'accountant', 'advisor', 'superadmin'] as const)('refuses %s every change', async (role) => {
    const attempts = [
      await saveKeys(keysA, A, role),
      await call(role, 'DELETE', `${center}/credentials`),
      await check(A, role),
      await turn(false, A, role),
    ]
    expect(attempts.map((r) => r.statusCode)).toEqual([403, 403, 403, 403])
    expect((await setup()).enabled).toBe(true)
  })

  it('refuses an owner acting across the platform or through impersonation', () => {
    const owner = { role: 'owner', scope: 'all', orgId: A.orgId, userId: 'u' }
    expect(() => assertWorkshopOwner(owner as never)).not.toThrow()
    expect(() => assertWorkshopOwner({ ...owner, scope: 'platform' } as never)).toThrow()
    expect(() => assertWorkshopOwner({ ...owner, impersonation: { id: 'i' } } as never)).toThrow()
  })

  it('shows a manager the status only', async () => {
    expect(await setup(A, 'manager')).toMatchObject({ canManage: false, offered: true, verificationCode: null })
  })
})

describe('two workshops, two accounts', () => {
  it('sends each checkout to its own account and hides it from the other', async () => {
    await connectWorkshop(app, harness, keysB, B)
    const before = [accountA.invoices.size, accountB.invoices.size]
    const mine = await opened(B, accountB)
    expect([accountA.invoices.size, accountB.invoices.size]).toEqual([before[0], before[1]! + 1])
    expect((await confirm(mine.id, A)).statusCode).toBe(404)
  })

  it('refuses the full balance being split', async () => {
    const made = await invoice()
    const part = await checkout(made._id, A, { amountHalalas: made.totalHalalas - 1 })
    expect(part.statusCode, part.body).toBe(422)
    expect(part.json().error.field).toBe('amountHalalas')
    const whole = await checkout(made._id, A, { amountHalalas: made.totalHalalas })
    expect(whole.statusCode, whole.body).toBe(201)
    /* What Moyasar is asked for is the invoice, with no fee on top. */
    expect([...accountA.invoices.values()].at(-1)?.amount).toBe(made.totalHalalas)
  })

  it('refuses an unknown workshop, a workshop with another’s secret and a wrong secret alike', async () => {
    const event = { id: 'evt_refused', type: 'payment_paid', data: { id: 'pay_x' } }
    const answers = [
      await webhook('01JZZZZZZZZZZZZZZZZZZZZZZZ', keysA.webhookSecret, event),
      await webhook(A.orgId, keysB.webhookSecret, event),
      await webhook(A.orgId, 'wrong-secret-entirely', event),
    ]
    expect(answers.map((r) => r.statusCode)).toEqual([401, 401, 401])
    expect(new Set(answers.map((r) => r.json().error.message)).size).toBe(1)
  })

  it('lets one workshop’s webhook neither settle nor shadow another’s payment', async () => {
    const theirs = await opened(A, accountA)
    accountA.pay(theirs.ref)
    const attempt = attemptOn(accountA, theirs.ref)
    const event = { id: 'evt_shared_id', type: 'payment_paid', data: attempt }

    /* B names A's payment, with A's metadata and with its own. */
    for (const [n, orgId] of [A.orgId, B.orgId].entries()) {
      const forged = await webhook(B.orgId, keysB.webhookSecret, {
        ...event,
        id: n === 0 ? 'evt_shared_id' : 'evt_second',
        data: { ...attempt, metadata: { org_id: orgId, gateway_payment_id: theirs.id } },
      })
      expect(forged.json()).toMatchObject({ outcome: 'ignored' })
    }
    expect(await statusOf(theirs.id)).toBe('initiated')

    /* The same event id B has already used still reaches A. */
    const real = await webhook(A.orgId, keysA.webhookSecret, event)
    expect(real.json(), real.body).toMatchObject({ duplicate: false, outcome: 'captured' })
    expect(await statusOf(theirs.id)).toBe('paid')
  })

  it('shows the owner the code Moyasar sends to verify the address', async () => {
    const response = await webhook(A.orgId, keysA.webhookSecret, {
      id: 'evt_verify',
      type: 'webhook_verification',
      data: { verification_code: '482913' },
    })
    expect(response.statusCode, response.body).toBe(200)
    expect((await setup()).verificationCode).toBe('482913')
    expect((await setup(A, 'manager')).verificationCode).toBeNull()
    expect((await setup(B)).verificationCode).toBeNull()
  })
})

describe('keys while money is in play', () => {
  const stranger = keysOf('another_account')
  const rotated = { ...keysA, secretKey: 'sk_test_workshop_a_rotated' }
  let accountC: MoyasarMock

  beforeAll(async () => {
    accountC = await startMoyasarMock(stranger.secretKey)
    secrets.set(stranger.secretKey, { mock: accountC, accepted: stranger.secretKey })
    secrets.set(rotated.secretKey, { mock: accountA, accepted: keysA.secretKey })
  })
  afterAll(() => accountC.close())

  it('refuses removal, another account and an unreadable key; accepts a rotation', async () => {
    const open = await opened()
    expect((await call('owner', 'DELETE', `${center}/credentials`)).statusCode).toBe(409)
    expect((await saveKeys(stranger)).statusCode).toBe(409)
    expect((await saveKeys({ ...keysA, secretKey: 'sk_test_revoked' })).statusCode).toBe(409)

    const rotation = await saveKeys(rotated)
    expect(rotation.statusCode, rotation.body).toBe(200)
    expect((await check()).statusCode).toBe(200)
    expect(await setup()).toMatchObject({ enabled: true, offered: true })
    accountA.pay(open.ref)
    expect((await confirm(open.id)).json().outcome).toBe('captured')
  })

  it('keeps open payments, webhooks and refunds working after the owner turns it off', async () => {
    const open = await opened()
    const later = await opened()
    expect((await turn(false)).statusCode).toBe(200)
    expect((await checkout((await invoice())._id)).statusCode).toBe(503)

    accountA.pay(open.ref)
    expect((await confirm(open.id)).json().outcome).toBe('captured')
    accountA.pay(later.ref)
    const event = { id: 'evt_after_off', type: 'payment_paid', data: attemptOn(accountA, later.ref) }
    expect((await webhook(A.orgId, keysA.webhookSecret, event)).json()).toMatchObject({ outcome: 'captured' })

    const draft = await call('accountant', 'POST', `/invoices/${open.invoice._id}/credit-notes`, {
      reasonCode: 'cancellation',
      reason: 'Customer cancelled',
    })
    await call('accountant', 'POST', `/credit-notes/${draft.json()._id}/issue`, {})
    const refund = await call(
      'accountant',
      'POST',
      `/credit-notes/${draft.json()._id}/card-refund`,
      { gatewayPaymentId: open.id },
      A,
      `pw-refund-${++seq}`,
    )
    expect(refund.statusCode, refund.body).toBe(201)
    expect((await turn(true)).statusCode).toBe(200)
  })

  it('reconciles each workshop on its own account, whatever another’s key does', async () => {
    const broken = await opened(A, accountA)
    const fine = await opened(B, accountB)
    accountB.pay(fine.ref)
    const held = secrets.get(rotated.secretKey)!
    secrets.delete(rotated.secretKey)
    try {
      await runCardReconcileTick(
        {
          db: harness.handle.db,
          gateways: workshopGateways({
            db: harness.handle.db,
            config: cardConfig(BASE),
            appEnv: 'test',
            sealer: credentialSealer(process.env.AUTH_ENCRYPTION_KEY as string, true),
            fetchImpl: fakeFetch,
          }),
          ledger: ledgerFor(null),
        },
        new Date(Date.now() + 11 * 60_000),
      )
    } finally {
      secrets.set(rotated.secretKey, held)
    }
    expect(await statusOf(fine.id)).toBe('paid')
    expect(await statusOf(broken.id)).toBe('initiated')
  })

  it('after a move to another account, turns off and never sends the old money’s refund there', async () => {
    const old = await opened(B, accountB)
    accountB.pay(old.ref)
    expect((await confirm(old.id, B)).json().outcome).toBe('captured')
    /* Nothing is in play once every open row of B is settled or closed. */
    await rows(sql`update gateway_payments set status = 'expired' where org_id = ${B.orgId} and status in ('initiated', 'unapplied', 'cancelled')`)
    const moved = await saveKeys(stranger, B)
    expect(moved.statusCode, moved.body).toBe(200)
    expect((await setup(B)).enabled).toBe(false)

    const draft = await call('accountant', 'POST', `/invoices/${old.invoice._id}/credit-notes`, { reasonCode: 'cancellation', reason: 'Cancelled' }, B)
    await call('accountant', 'POST', `/credit-notes/${draft.json()._id}/issue`, {}, B)
    const refund = await call('accountant', 'POST', `/credit-notes/${draft.json()._id}/card-refund`, { gatewayPaymentId: old.id }, B, `pw-refund-${++seq}`)
    expect(refund.statusCode, refund.body).toBe(409)
    expect(accountC.requests.filter((r) => r.path.endsWith('/refund'))).toHaveLength(0)
    expect(await rows(sql`select id from gateway_refunds where gateway_payment_id = ${old.id}`)).toHaveLength(0)
  })

  it('does not let an open payment of an unknown account hold the keys for ever', async () => {
    const older = await rows<{ id: string }>(sql`
      update gateway_payments set status = 'initiated', account_ref = null
      where id = (select id from gateway_payments where org_id = ${B.orgId} and status = 'expired' limit 1)
      returning id`)
    expect(older).toHaveLength(1)
    const removed = await call('owner', 'DELETE', `${center}/credentials`, undefined, B)
    expect(removed.statusCode, removed.body).toBeLessThan(300)
  })

  it('treats keys stored before accounts were recorded as missing until the owner enters them', async () => {
    const row = sql`org_id = ${B.orgId} and provider_key = 'card_gateway'`
    expect((await saveKeys(stranger, B)).statusCode).toBe(200)
    await rows(sql`update integrations set card_account_ref = null where ${row}`)
    await check(B)
    expect((await turn(true, B)).statusCode).toBe(422)
    const codes = (await setup(B)).blockers.map((b: { code: string }) => b.code)
    expect(codes).toContain('keys_missing')
    expect((await saveKeys(stranger, B)).statusCode).toBe(200)
    expect((await check(B)).statusCode).toBe(200)
    expect((await turn(true, B)).statusCode).toBe(200)
  })
})

describe('key values stay on the server', () => {
  it('appears in no response, audit row, integration event or stored column in clear', async () => {
    const stored = JSON.stringify([
      await rows(sql`select * from audit_log`),
      await rows(sql`select * from integration_events`),
      await rows(sql`select * from integrations`),
      await rows(sql`select * from gateway_payments`),
      await rows(sql`select * from idempotency_keys`),
    ])
    const everything = seen.join('\n') + stored
    for (const secret of [keysA, keysB].flatMap((k) => [k.secretKey, k.webhookSecret])) {
      expect(everything).not.toContain(secret)
    }
  })
})
