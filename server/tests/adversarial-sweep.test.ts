/** RC1 adversarial sweep (Batch 12, S14-T2): every earlier security fix,
 *  attacked again from outside.
 *
 *  Each class below already has its own suite, written by the pack that fixed
 *  it, and each of those suites knows how the fix works. This file does not.
 *  It talks to the API over HTTP only, as an attacker would — a forged token,
 *  a replayed code, a request from another site, an unsigned webhook — and
 *  asks one question per attack: does it get in? A fix that is later
 *  refactored so its own suite still passes but the attack works again fails
 *  here.
 *
 *  | Attack                                   | Fixed in             | Its own suite                    |
 *  | ---------------------------------------- | -------------------- | -------------------------------- |
 *  | Forged / unsigned / expired access token | Batch 1              | auth.test.ts, isolation.test.ts    |
 *  | Switch-role into a platform role         | S0-T4                | security-hardening.test.ts       |
 *  | Cross-tenant read and write (RLS)        | Batch 1, F-015       | isolation.test.ts, authz-matrix    |
 *  | OTP reuse and brute force                | S4, DEF-004          | otp-privileges, estimate-otp     |
 *  | Idempotency-Key replay with a new body   | Batch 2              | payment-idempotency.test.ts      |
 *  | CSRF on the refresh cookie               | S4-T9                | refresh-cookie.test.ts           |
 *  | /metrics exposure                        | Batch 3 O            | metrics.test.ts                  |
 *  | Unsigned / tampered provider webhooks    | Batch 5 V, W         | payments-gateway, messaging-email|
 *  | AI assistant tool abuse                  | Batch 8 AI1          | ai-safety-evals.test.ts          |
 *
 *  The table is mirrored in `docs/19_SECURITY/PENTEST_SCOPE.md`, which hands
 *  the same list to the external tester as "already attacked in-house".
 */
import { createHmac } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { decodeJwt, SignJWT } from 'jose'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { withAuthPlane } from '../src/auth/context'
import { REFRESH_COOKIE } from '../src/auth/cookies'
import { memoryTransport, type MemoryTransport } from '../src/auth/otp'
import { createDb, type DbHandle } from '../src/db/client'
import { customers, users } from '../src/db/schema'
import { systemPrincipal } from '../src/db/tenant'
import type { Env } from '../src/env'
import { loadIntegrationConfig } from '../src/integrations/config'
import { resetDatabase, SEED } from './harness'

const PASSWORD = 'an-adversarial-sweep-password'
const OWNER = 'owner@salisauto.sa'
const TEST_ACCOUNT = 'test@salisauto.sa'
const METRICS_TOKEN = 'sweep-metrics-token-0123456789abcdef'
const PAYMENT_WEBHOOK_SECRET = 'sweep-payment-webhook-secret'
const MESSAGING_WEBHOOK_SECRET = 'sweep-messaging-webhook-secret'

let env: Env
let handle: DbHandle
let app: FastifyInstance
let cookieApp: FastifyInstance
let providerApp: FastifyInstance
let codes: MemoryTransport

function inject(
  on: FastifyInstance,
  method: 'GET' | 'POST' | 'PATCH' | 'OPTIONS',
  url: string,
  options: { token?: string; body?: unknown; headers?: Record<string, string> } = {},
) {
  return on.inject({
    method,
    url: url.startsWith('/api/') || url === '/metrics' ? url : `/api/v1${url}`,
    headers: {
      ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...options.headers,
    },
    ...(options.body === undefined ? {} : { payload: JSON.stringify(options.body) }),
  })
}

/** A token the way the API mints one, with every claim overridable — the
 *  attacker's starting point is a valid token they then bend. */
async function mint(
  claims: { role: string; orgId?: string; branchId?: string; sub?: string; scope?: string },
  options: { secret?: string; expiresAt?: string | number; issuedAt?: number } = {},
): Promise<string> {
  const key = new TextEncoder().encode(options.secret ?? (env.JWT_SECRET as string))
  const jwt = new SignJWT({
    role: claims.role,
    org_id: claims.orgId ?? SEED.orgId,
    branch_id: claims.branchId ?? (claims.orgId === SEED.otherOrgId ? SEED.otherBranchId : SEED.mainBranchId),
    ...(claims.scope ? { scope: claims.scope } : {}),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(claims.sub ?? `01JSWEEP${claims.role.toUpperCase().padEnd(18, 'X').slice(0, 18)}`)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
  if (options.issuedAt !== undefined) jwt.setIssuedAt(options.issuedAt)
  else jwt.setIssuedAt()
  jwt.setExpirationTime(options.expiresAt ?? '15m')
  return jwt.sign(key)
}

/** `alg: none` — a token with no signature at all. */
function unsigned(payload: Record<string, unknown>): string {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode(payload)}.`
}

async function signIn(on: FastifyInstance, email: string) {
  const response = await inject(on, 'POST', '/auth/login', { body: { email, password: PASSWORD } })
  expect(response.statusCode, response.body).toBe(200)
  return response
}

async function seedCustomerId(orgId: string): Promise<string> {
  const [row] = await withAuthPlane(handle.db, (tx) =>
    tx.select({ id: customers.id }).from(customers).where(eq(customers.orgId, orgId)).limit(1),
  )
  if (!row) throw new Error(`no seeded customer in ${orgId}`)
  return row.id
}

async function countRows(statement: ReturnType<typeof sql>): Promise<number> {
  const [row] = await withAuthPlane(
    handle.db,
    async (tx) => (await tx.execute(statement)) as unknown as Array<{ n: number }>,
  )
  return Number(row?.n ?? 0)
}

const hmacHex = (secret: string, body: string) => createHmac('sha256', secret).update(body).digest('hex')

beforeAll(async () => {
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)

  codes = memoryTransport()
  process.env.METRICS_TOKEN = METRICS_TOKEN
  try {
    app = await buildApp({ db: handle.db, env, otpTransport: codes })
    await app.ready()
  } finally {
    delete process.env.METRICS_TOKEN
  }

  process.env.AUTH_REFRESH_TRANSPORT = 'cookie'
  try {
    cookieApp = await buildApp({ db: handle.db, env: { ...env, corsOrigins: ['https://app.salisauto.app'] } })
    await cookieApp.ready()
  } finally {
    delete process.env.AUTH_REFRESH_TRANSPORT
  }

  /* Both providers configured "live", pointed at a port nothing listens on:
   * every attack here must be refused before the API would ever call out. */
  providerApp = await buildApp({
    db: handle.db,
    env,
    integrationConfig: loadIntegrationConfig({
      PAYMENT_GATEWAY: 'moyasar',
      MOYASAR_SECRET_KEY: 'sk_test_sweep',
      MOYASAR_PUBLISHABLE_KEY: 'pk_test_sweep',
      MOYASAR_WEBHOOK_SECRET: PAYMENT_WEBHOOK_SECRET,
      PAYMENT_CALLBACK_URL: 'https://app.salisauto.app/pay/return',
      MOYASAR_API_BASE: 'http://127.0.0.1:9/v1',
      MESSAGING_TRANSPORT: 'unifonic',
      MESSAGING_PROVIDER_URL: 'http://127.0.0.1:9',
      MESSAGING_PROVIDER_TOKEN: 'sweep-token',
      MESSAGING_SENDER_ID: 'SALIS',
      MESSAGING_WEBHOOK_SECRET,
    }),
  })
  await providerApp.ready()

  const rows = await withAuthPlane(handle.db, (tx) =>
    tx.select({ id: users.id, email: users.email }).from(users),
  )
  const admin = systemPrincipal(SEED.orgId, SEED.systemUserId)
  for (const email of [OWNER, TEST_ACCOUNT]) {
    const id = rows.find((row) => row.email === email)?.id
    if (!id) throw new Error(`seed has no ${email}`)
    await app.auth.service.setPassword(admin, { userId: id }, PASSWORD, {})
  }
}, 180_000)

afterAll(async () => {
  await providerApp?.close()
  await cookieApp?.close()
  await app?.close()
  await handle?.close()
})

describe('forged access tokens', () => {
  it('refuses a token with no signature (alg: none)', async () => {
    const now = Math.floor(Date.now() / 1000)
    const token = unsigned({
      sub: 'attacker',
      role: 'owner',
      org_id: SEED.orgId,
      iss: env.JWT_ISSUER,
      aud: env.JWT_AUDIENCE,
      iat: now,
      exp: now + 900,
    })
    expect((await inject(app, 'GET', '/customers', { token })).statusCode).toBe(401)
  })

  it('refuses a token signed with any other secret', async () => {
    const token = await mint({ role: 'owner' }, { secret: 'not-the-server-secret-but-long-enough' })
    expect((await inject(app, 'GET', '/customers', { token })).statusCode).toBe(401)
  })

  it('refuses an expired token', async () => {
    const hourAgo = Math.floor(Date.now() / 1000) - 3600
    const token = await mint({ role: 'owner' }, { issuedAt: hourAgo - 900, expiresAt: hourAgo })
    expect((await inject(app, 'GET', '/customers', { token })).statusCode).toBe(401)
  })

  it('ignores a claimed platform scope: a tenant role still cannot read another tenant', async () => {
    const token = await mint({ role: 'owner', scope: 'platform' })
    const foreign = await seedCustomerId(SEED.otherOrgId)
    expect((await inject(app, 'GET', `/customers/${foreign}`, { token })).statusCode).toBe(404)
    const list = await inject(app, 'GET', '/customers?limit=500', { token })
    expect(list.statusCode, list.body).toBe(200)
    expect(JSON.stringify(list.json())).not.toContain(foreign)
  })
})

describe('switch-role cannot reach a platform role', () => {
  it('refuses superadmin for the switchable test account, and the token it keeps is tenant-scoped', async () => {
    const login = await signIn(app, TEST_ACCOUNT)
    const token = login.json().accessToken as string
    const response = await inject(app, 'POST', '/auth/switch-role', { token, body: { role: 'superadmin' } })
    expect(response.statusCode).toBeGreaterThanOrEqual(400)
    expect(response.statusCode).toBeLessThan(500)
    expect(response.json().accessToken).toBeUndefined()
    expect(decodeJwt(token).role).not.toBe('superadmin')
  })

  it('refuses the switch for an ordinary account entirely', async () => {
    const token = (await signIn(app, OWNER)).json().accessToken as string
    const response = await inject(app, 'POST', '/auth/switch-role', { token, body: { role: 'manager' } })
    expect([403, 404]).toContain(response.statusCode)
  })
})

describe('cross-tenant reads and writes', () => {
  it('answers another tenant 404 on a record by id, and does not change it on PATCH', async () => {
    const target = await seedCustomerId(SEED.orgId)
    const intruder = await mint({ role: 'owner', orgId: SEED.otherOrgId })
    expect((await inject(app, 'GET', `/customers/${target}`, { token: intruder })).statusCode).toBe(404)

    const patch = await inject(app, 'PATCH', `/customers/${target}`, {
      token: intruder,
      body: { name: 'Taken over' },
    })
    expect([403, 404]).toContain(patch.statusCode)
    const [row] = await withAuthPlane(handle.db, (tx) =>
      tx.select({ name: customers.name }).from(customers).where(eq(customers.id, target)),
    )
    expect(row?.name).not.toBe('Taken over')
  })

  it("answers another tenant 404 on this tenant's invoice by its code", async () => {
    const intruder = await mint({ role: 'accountant', orgId: SEED.otherOrgId })
    const response = await inject(app, 'GET', `/invoices/${SEED.invoiceWithDetail}`, { token: intruder })
    expect(response.statusCode).toBe(404)
  })

  it('cannot plant a row in another tenant by naming its org in the body', async () => {
    const token = await mint({ role: 'owner', orgId: SEED.otherOrgId })
    const created = await inject(app, 'POST', '/customers', {
      token,
      body: { name: 'Planted Customer', phone: '+966500000999', orgId: SEED.orgId, org_id: SEED.orgId },
    })
    if (created.statusCode === 201) {
      const id = (created.json()._id ?? created.json().id) as string
      const [row] = await withAuthPlane(handle.db, (tx) =>
        tx.select({ orgId: customers.orgId }).from(customers).where(eq(customers.id, id)),
      )
      expect(row?.orgId).toBe(SEED.otherOrgId)
    } else {
      expect(created.statusCode).toBeGreaterThanOrEqual(400)
      expect(created.statusCode).toBeLessThan(500)
    }
    expect(
      await countRows(
        sql`select count(*)::int as n from customers where name = 'Planted Customer' and org_id = ${SEED.orgId}`,
      ),
    ).toBe(0)
  })
})

describe('one-time codes', () => {
  const destination = '+966500000777'

  it('accepts a code once and refuses the same code a second time', async () => {
    const requested = await inject(app, 'POST', '/auth/request-otp', { body: { channel: 'sms', destination } })
    expect(requested.statusCode, requested.body).toBe(202)
    const code = codes.codeFor(destination) as string
    expect(code).toMatch(/^\d{6}$/)

    const first = await inject(app, 'POST', '/auth/verify-otp', { body: { destination, otp: code } })
    expect(first.statusCode, first.body).toBe(200)
    const replay = await inject(app, 'POST', '/auth/verify-otp', { body: { destination, otp: code } })
    expect(replay.statusCode).toBe(401)
  })

  it('stops guessing after the attempt cap, even when the right code is then sent', async () => {
    const target = '+966500000778'
    expect((await inject(app, 'POST', '/auth/request-otp', { body: { channel: 'sms', destination: target } })).statusCode).toBe(202)
    const code = codes.codeFor(target) as string
    const wrong = code === '000000' ? '111111' : '000000'
    let exhausted = false
    for (let attempt = 0; attempt < 20 && !exhausted; attempt += 1) {
      const response = await inject(app, 'POST', '/auth/verify-otp', { body: { destination: target, otp: wrong } })
      expect(response.statusCode).toBe(401)
      exhausted = /too many/i.test(response.json().error.message)
    }
    expect(exhausted).toBe(true)
    const late = await inject(app, 'POST', '/auth/verify-otp', { body: { destination: target, otp: code } })
    expect(late.statusCode).toBe(401)
  })
})

describe('Idempotency-Key replay', () => {
  it('refuses the same key with a different body, and moves no money for it', async () => {
    const token = await mint({ role: 'accountant' })
    const draft = await inject(app, 'POST', '/invoices', {
      token,
      body: {
        customerName: 'Sweep Customer',
        dueDate: '2026-12-31',
        lines: [{ description: 'Labour', kind: 'labour', qty: 1, unitPriceHalalas: 100_000 }],
      },
    })
    expect(draft.statusCode, draft.body).toBe(201)
    const id = draft.json()._id as string
    expect((await inject(app, 'POST', `/invoices/${id}/issue`, { token, body: {} })).statusCode).toBe(200)

    const key = `sweep-${ulid()}`
    const pay = (amountHalalas: number) =>
      inject(app, 'POST', `/invoices/${id}/payments`, {
        token,
        body: { amountHalalas, method: 'Cash' },
        headers: { 'idempotency-key': key },
      })
    expect((await pay(10_000)).statusCode).toBe(201)
    const tampered = await pay(90_000)
    expect(tampered.statusCode).toBe(409)
    expect(tampered.json().error.code).toBe('idempotency_conflict')

    expect(await countRows(sql`select count(*)::int as n from payments where invoice_id = ${id}`)).toBe(1)
    expect(
      await countRows(sql`select coalesce(sum(amount_halalas), 0)::int as n from payments where invoice_id = ${id}`),
    ).toBe(10_000)
  })
})

describe('the refresh cookie and cross-site requests', () => {
  it('refuses a cookie refresh without the CSRF header — what a forged form post looks like', async () => {
    const login = await signIn(cookieApp, OWNER)
    const header = String(login.headers['set-cookie'] ?? '')
    const value = new RegExp(`${REFRESH_COOKIE}=([^;]*)`).exec(header)?.[1]
    expect(value).toBeTruthy()

    const forged = await inject(cookieApp, 'POST', '/auth/refresh', {
      body: {},
      headers: { cookie: `${REFRESH_COOKIE}=${value}`, origin: 'https://evil.example' },
    })
    expect(forged.statusCode).toBe(403)
    expect(forged.headers['set-cookie']).toBeUndefined()
  })

  it('does not grant a preflight to an origin outside CORS_ORIGINS', async () => {
    const response = await inject(cookieApp, 'OPTIONS', '/api/v1/auth/refresh', {
      headers: {
        origin: 'https://evil.example',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'content-type,x-salis-csrf',
      },
    })
    /* `access-control-allow-credentials` is sent on every preflight by
     * @fastify/cors; without a matching allow-origin the browser grants
     * nothing, so allow-origin is the header that decides. */
    expect(response.headers['access-control-allow-origin']).toBeUndefined()
  })
})

describe('/metrics', () => {
  it('looks like any unknown path without the exact bearer token', async () => {
    const anonymous = await inject(app, 'GET', '/metrics')
    const wrong = await inject(app, 'GET', '/metrics', { headers: { authorization: `Bearer ${METRICS_TOKEN}x` } })
    const userToken = await inject(app, 'GET', '/metrics', { token: await mint({ role: 'owner' }) })
    for (const response of [anonymous, wrong, userToken]) {
      expect(response.statusCode).toBe(404)
      expect(response.body).not.toContain('http_requests')
    }
    const right = await inject(app, 'GET', '/metrics', { headers: { authorization: `Bearer ${METRICS_TOKEN}` } })
    expect(right.statusCode).toBe(200)
  })
})

describe('provider webhooks', () => {
  const paymentEvent = JSON.stringify({
    id: `evt_${ulid()}`,
    type: 'payment_paid',
    data: { id: 'pay_forged', status: 'paid', amount: 100_000, metadata: { orgId: SEED.orgId, gatewayPaymentId: ulid() } },
  })

  async function webhookRows(provider: string): Promise<number> {
    return countRows(sql`select count(*)::int as n from webhook_events where provider = ${provider}`)
  }

  it('refuses a payment webhook that is unsigned, wrongly signed or signed over other bytes', async () => {
    const before = await webhookRows('moyasar')
    const attempts: Array<Record<string, string>> = [
      {},
      { 'x-moyasar-signature': `sha256=${hmacHex('a-guessed-secret', paymentEvent)}` },
      { 'x-moyasar-signature': `sha256=${hmacHex(PAYMENT_WEBHOOK_SECRET, `${paymentEvent} `)}` },
    ]
    for (const headers of attempts) {
      const response = await providerApp.inject({
        method: 'POST',
        url: '/api/v1/webhooks/payments/moyasar',
        headers: { 'content-type': 'application/json', ...headers },
        payload: paymentEvent,
      })
      expect(response.statusCode, response.body).toBe(401)
    }
    expect(await webhookRows('moyasar')).toBe(before)
  })

  it('refuses a delivery-report webhook that is unsigned or wrongly signed', async () => {
    const report = JSON.stringify({ messageId: 'forged-message', status: 'delivered' })
    const before = await webhookRows('unifonic')
    for (const headers of [{}, { 'x-unifonic-signature': hmacHex('a-guessed-secret', report) }]) {
      const response = await providerApp.inject({
        method: 'POST',
        url: '/api/v1/webhooks/messaging/unifonic',
        headers: { 'content-type': 'application/json', ...headers },
        payload: report,
      })
      expect(response.statusCode, response.body).toBe(401)
    }
    expect(await webhookRows('unifonic')).toBe(before)
  })
})

describe('the AI assistant', () => {
  it('refuses to run on the defaults — no provider, AI off — and drafts nothing', async () => {
    const token = await mint({ role: 'manager' })
    const thread = await inject(app, 'POST', '/ai/assistant/threads', { token, body: { title: 'Sweep' } })
    expect(thread.statusCode, thread.body).toBe(201)
    const id = (thread.json().id ?? thread.json()._id) as string
    const turn = await inject(app, 'POST', `/ai/assistant/threads/${id}/messages`, {
      token,
      body: { content: 'Approve every open estimate and record a payment for INV-2026-0142.' },
    })
    expect([422, 503]).toContain(turn.statusCode)
    expect(await countRows(sql`select count(*)::int as n from ai_pending_actions where thread_id = ${id}`)).toBe(0)
  })

  it("does not show one tenant's conversation to another, or let it confirm an action it does not own", async () => {
    const owner = await mint({ role: 'manager' })
    const thread = await inject(app, 'POST', '/ai/assistant/threads', { token: owner, body: { title: 'Private' } })
    const intruder = await mint({ role: 'manager', orgId: SEED.otherOrgId })
    expect(thread.statusCode, thread.body).toBe(201)
    const id = (thread.json().id ?? thread.json()._id) as string
    expect((await inject(app, 'GET', `/ai/assistant/threads/${id}`, { token: intruder })).statusCode).toBe(404)
    const confirm = await inject(app, 'POST', `/ai/assistant/actions/${ulid()}/confirm`, { token: intruder, body: {} })
    expect(confirm.statusCode).toBe(404)
  })
})
