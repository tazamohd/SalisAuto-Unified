/** The customer app's own endpoints (BLK-013, pack AH1): wallet payment
 *  tokens, the customer inbox, and the marketplace catalogue.
 *
 *  Run on the real database because every property worth pinning here is a
 *  policy: that a customer reaches only their own tokens and notifications,
 *  that staff reach no token reference at all (`r_holder_only`), that no
 *  card-number-shaped value can be stored whatever the route does (the CHECK),
 *  and that a hidden catalogue item is invisible to a customer (`r_self`).
 *
 *  Two customers of the same workshop are played off against each other —
 *  Ahmed (the demo login) and Fatima — because a different *tenant* is already
 *  covered by `isolation.test.ts`, and passing that says nothing about two
 *  customers of one shop.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql, type SQL } from 'drizzle-orm'
import { SignJWT } from 'jose'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import type { RoleId } from '@salis/contract'
import { buildApp } from '../src/app'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { customers, users } from '../src/db/schema'
import type { Env } from '../src/env'
import {
  mockPaymentTokeniser,
  unconfiguredPaymentTokeniser,
  type PaymentTokeniser,
  type TokeniseResult,
} from '../src/integrations/payments'
import { resetDatabase, SEED } from './harness'

let env: Env
let handle: DbHandle
let admin: DbHandle
/** The app under test, with the tokeniser swappable per case. */
let app: FastifyInstance
/** The same database behind the default (unconfigured) tokeniser, so the 503
 *  is exercised through `buildApp`'s own wiring rather than an override. */
let unconfiguredApp: FastifyInstance

/** What the swappable tokeniser answers with next. `null` = the mock. */
let nextResult: TokeniseResult | null = null
const swappable: PaymentTokeniser = {
  name: 'test',
  configured: false,
  async tokenise(request) {
    return nextResult ?? mockPaymentTokeniser.tokenise(request)
  },
  async detach(ref) {
    return mockPaymentTokeniser.detach(ref)
  },
}

const ahmed = { customerId: '', userId: '' }
const fatima = { customerId: '' }

async function token(
  role: RoleId,
  opts: { sub?: string; customerId?: string | null; orgId?: string } = {},
): Promise<string> {
  const key = new TextEncoder().encode(env.JWT_SECRET as string)
  const orgId = opts.orgId ?? SEED.orgId
  return new SignJWT({
    role,
    org_id: orgId,
    branch_id: orgId === SEED.orgId ? SEED.mainBranchId : SEED.otherBranchId,
    name: `${role} tester`,
    ...(opts.customerId ? { customer_id: opts.customerId } : {}),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(opts.sub ?? `01JCAPP${role.toUpperCase().padEnd(19, 'X').slice(0, 19)}`)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(key)
}

const ahmedToken = () => token('customer', { sub: ahmed.userId, customerId: ahmed.customerId })
const fatimaToken = () => token('customer', { sub: '01JCAPPFATIMA0000000000001', customerId: fatima.customerId })

function call(target: FastifyInstance, method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown) {
  return target.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: body as object }),
  })
}

async function idOfCustomer(name: string): Promise<string> {
  const [row] = await withAuthPlane(admin.db, (tx) =>
    tx.select({ id: customers.id }).from(customers).where(eq(customers.name, name)).limit(1),
  )
  if (!row) throw new Error(`the seed carries no customer named "${name}"`)
  return row.id
}

/** Rows as the database holds them, read on the auth plane (no RLS narrowing)
 *  — the only honest way to assert what was *stored*. */
async function storedTokens(): Promise<Record<string, unknown>[]> {
  return (await withAuthPlane(admin.db, (tx) =>
    tx.execute(sql`select * from payment_tokens order by created_at`),
  )) as unknown as Record<string, unknown>[]
}

/** A query as the application role — the one RLS applies to — under a chosen
 *  context. The admin connection may be a superuser, which bypasses every
 *  policy, so policy assertions must never run through it. */
async function asAppRole(
  context: { scope: string; customerId?: string },
  query: SQL,
): Promise<{ n?: number; id?: string }[]> {
  return handle.db.transaction(async (tx) => {
    await tx.execute(sql`
      select set_config('app.org_id', ${SEED.orgId}, true),
             set_config('app.branch_id', ${SEED.mainBranchId}, true),
             set_config('app.user_id', ${SEED.systemUserId}, true),
             set_config('app.scope', ${context.scope}, true),
             set_config('app.customer_id', ${context.customerId ?? ''}, true)
    `)
    return (await tx.execute(query)) as unknown as { n?: number; id?: string }[]
  })
}

beforeAll(async () => {
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  admin = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 2)
  app = await buildApp({ db: handle.db, env, paymentTokeniser: swappable })
  await app.ready()
  unconfiguredApp = await buildApp({ db: handle.db, env })
  await unconfiguredApp.ready()

  ahmed.customerId = await idOfCustomer('Ahmed Al-Rashid')
  fatima.customerId = await idOfCustomer('Fatima Al-Zahrani')
  const [row] = await withAuthPlane(admin.db, (tx) =>
    tx.select({ id: users.id }).from(users).where(eq(users.email, 'ahmed@example.sa')).limit(1),
  )
  if (!row) throw new Error('the seed carries no customer demo login')
  ahmed.userId = row.id
}, 120_000)

afterAll(async () => {
  await app?.close()
  await unconfiguredApp?.close()
  await handle?.close()
  await admin?.close()
})

/* ═══════════════════════════════════════════════════════════════ wallet */

describe('wallet: the tokeniser integration', () => {
  it('unconfigured by default: refuses to save a method with a 503 naming the missing settings', async () => {
    const res = await call(unconfiguredApp, 'POST', '/customer-app/wallet/tokens', await ahmedToken(), {
      sessionToken: 'sess_abc',
    })
    expect(res.statusCode, res.body).toBe(503)
    const body = res.json() as { error: { code: string; message: string } }
    expect(body.error.code).toBe('external_dependency_unavailable')
    expect(body.error.message).toContain('PAYMENT_TOKENISER_URL')
    expect(body.error.message).toContain('PAYMENT_TOKENISER_KEY')
  })

  it('reports the tokeniser as unconfigured and the balance as untracked, not zero', async () => {
    const res = await call(unconfiguredApp, 'GET', '/customer-app/wallet', await ahmedToken())
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as {
      tokeniser: { configured: boolean; transport: string; requires: string[] }
      balanceTracked: boolean
    }
    expect(body.tokeniser.configured).toBe(false)
    expect(body.tokeniser.transport).toBe('unconfigured')
    expect(body.tokeniser.requires).toEqual(['PAYMENT_TOKENISER_URL', 'PAYMENT_TOKENISER_KEY'])
    expect(body.balanceTracked).toBe(false)
    expect(res.body).not.toMatch(/"balance"\s*:/)
  })

  it('the unconfigured tokeniser refuses outright, and the mock flags every response', async () => {
    await expect(unconfiguredPaymentTokeniser.tokenise({ sessionToken: 's', customerId: 'c' })).rejects.toThrow(
      /not configured/,
    )
    const mocked = await mockPaymentTokeniser.tokenise({ sessionToken: 's', customerId: 'c' })
    expect(mocked.mock).toBe(true)
    /* The mock invents no card detail. */
    expect(mocked.brand).toBeNull()
    expect(mocked.last4).toBeNull()
    expect(mocked.tokenRef).not.toMatch(/[0-9]{4,}/)
  })
})

describe('wallet: a customer saves, lists and removes their own tokens', () => {
  it('saves the tokeniser reference with the brand and last four it reported, and serves no reference back', async () => {
    nextResult = { provider: 'testpay', tokenRef: 'tok_ahmed_visa_ref', brand: 'visa', last4: '4242', mock: false }
    const res = await call(app, 'POST', '/customer-app/wallet/tokens', await ahmedToken(), {
      sessionToken: 'sess_visa',
      label: 'Personal card',
    })
    nextResult = null
    expect(res.statusCode, res.body).toBe(201)
    const body = res.json() as { id: string; brand: string; last4: string; label: string; mock: boolean }
    expect(body.brand).toBe('visa')
    expect(body.last4).toBe('4242')
    expect(body.label).toBe('Personal card')
    expect(body.mock).toBe(false)
    /* The provider reference never reaches the device. */
    expect(res.body).not.toContain('tok_ahmed_visa_ref')

    const list = await call(app, 'GET', '/customer-app/wallet', await ahmedToken())
    expect(list.statusCode, list.body).toBe(200)
    expect((list.json() as { methods: { id: string }[] }).methods.map((m) => m.id)).toContain(body.id)
    expect(list.body).not.toContain('tok_ahmed_visa_ref')

    const stored = (await storedTokens()).find((row) => row.id === body.id)
    expect(stored?.customer_id).toBe(ahmed.customerId)
    expect(stored?.token_ref).toBe('tok_ahmed_visa_ref')
  })

  it('never writes the token reference into the audit log staff read', async () => {
    const rows = (await withAuthPlane(admin.db, (tx) =>
      tx.execute(sql`select after::text as after from audit_log where entity = 'payment_token'`),
    )) as unknown as { after: string }[]
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) expect(row.after).not.toContain('tok_ahmed_visa_ref')
  })

  it('a mock save is flagged mock on the row and on the wire, and is idempotent per session', async () => {
    const first = await call(app, 'POST', '/customer-app/wallet/tokens', await ahmedToken(), { sessionToken: 'sess_mock' })
    expect(first.statusCode, first.body).toBe(201)
    expect((first.json() as { mock: boolean }).mock).toBe(true)
    const again = await call(app, 'POST', '/customer-app/wallet/tokens', await ahmedToken(), { sessionToken: 'sess_mock' })
    expect(again.statusCode, again.body).toBe(200)
    expect((again.json() as { id: string }).id).toBe((first.json() as { id: string }).id)
  })

  it('another customer of the same shop cannot see or remove it — 404, not 403', async () => {
    const mine = await call(app, 'POST', '/customer-app/wallet/tokens', await ahmedToken(), { sessionToken: 'sess_private' })
    const id = (mine.json() as { id: string }).id

    const theirs = await call(app, 'GET', '/customer-app/wallet', await fatimaToken())
    expect(theirs.statusCode, theirs.body).toBe(200)
    expect((theirs.json() as { methods: { id: string }[] }).methods.map((m) => m.id)).not.toContain(id)

    const removal = await call(app, 'DELETE', `/customer-app/wallet/tokens/${id}`, await fatimaToken())
    expect(removal.statusCode).toBe(404)
  })

  it('the owner removes their own token; it leaves the list and is marked removed, not deleted', async () => {
    const saved = await call(app, 'POST', '/customer-app/wallet/tokens', await ahmedToken(), { sessionToken: 'sess_remove' })
    const id = (saved.json() as { id: string }).id
    const removed = await call(app, 'DELETE', `/customer-app/wallet/tokens/${id}`, await ahmedToken())
    expect(removed.statusCode, removed.body).toBe(200)
    expect((removed.json() as { status: string; providerDetached: boolean }).status).toBe('removed')
    expect((removed.json() as { providerDetached: boolean }).providerDetached).toBe(true)

    const list = await call(app, 'GET', '/customer-app/wallet', await ahmedToken())
    expect((list.json() as { methods: { id: string }[] }).methods.map((m) => m.id)).not.toContain(id)
    const stored = (await storedTokens()).find((row) => row.id === id)
    expect(stored?.status).toBe('removed')
    expect(stored?.removed_at).not.toBeNull()

    /* Removing it twice is a 404: there is no active token by that id. */
    expect((await call(app, 'DELETE', `/customer-app/wallet/tokens/${id}`, await ahmedToken())).statusCode).toBe(404)
  })
})

describe('wallet: card data is never accepted or stored', () => {
  it.each([
    [{ sessionToken: 'sess', cardNumber: '4111111111111111' }, 'cardNumber'],
    [{ sessionToken: 'sess', pan: '4111111111111111' }, 'pan'],
    [{ sessionToken: 'sess', cvv: '123' }, 'cvv'],
    [{ sessionToken: 'sess', expiry: '12/29' }, 'expiry'],
    [{ sessionToken: 'sess', card_holder_name: 'AHMED' }, 'card_holder_name'],
    [{ sessionToken: 'sess', exp_month: 12, exp_year: 2029 }, 'exp_month'],
  ])('refuses a body carrying %o by naming the card field', async (body, field) => {
    const before = (await storedTokens()).length
    const res = await call(app, 'POST', '/customer-app/wallet/tokens', await ahmedToken(), body)
    expect(res.statusCode, res.body).toBe(400)
    expect(res.body).toContain('Card data is never accepted')
    expect(res.body).toContain(field)
    /* The value itself is never echoed back. */
    expect(res.body).not.toContain('4111111111111111')
    expect((await storedTokens()).length).toBe(before)
  })

  it.each(['4111111111111111', '4111 1111 1111 1111', 'tok-4111-1111-1111-1111'])(
    'refuses a card number smuggled in the session token (%s)',
    async (sessionToken) => {
      const res = await call(app, 'POST', '/customer-app/wallet/tokens', await ahmedToken(), { sessionToken })
      expect(res.statusCode, res.body).toBe(400)
    },
  )

  it('refuses a card number in the label', async () => {
    const res = await call(app, 'POST', '/customer-app/wallet/tokens', await ahmedToken(), {
      sessionToken: 'sess_label',
      label: 'my card 5500 0000 0000 0004',
    })
    expect(res.statusCode, res.body).toBe(400)
  })

  it('refuses a tokeniser answer that looks like card data, and stores nothing', async () => {
    const before = (await storedTokens()).length
    for (const bad of [
      { provider: 'testpay', tokenRef: '4111111111111111', brand: 'visa', last4: '1111', mock: false },
      { provider: 'testpay', tokenRef: 'tok_ok_ref', brand: 'visa', last4: '41111', mock: false },
    ] satisfies TokeniseResult[]) {
      nextResult = bad
      const res = await call(app, 'POST', '/customer-app/wallet/tokens', await ahmedToken(), { sessionToken: 'sess_bad' })
      expect(res.statusCode, res.body).toBe(503)
    }
    nextResult = null
    expect((await storedTokens()).length).toBe(before)
  })

  it('the database itself refuses a PAN-like digit run in any free-text column', async () => {
    for (const [column, value] of [
      ['token_ref', '5500000000000004'],
      ['token_ref', 'ref 5500-0000-0000-0004'],
      ['label', '4111 1111 1111 1111'],
      ['brand', '4111111111111111'],
    ] as const) {
      const attempt = withAuthPlane(admin.db, async (tx) => {
        await tx.execute(sql`select set_config('app.scope', 'self', true), set_config('app.org_id', ${SEED.orgId}, true), set_config('app.customer_id', ${ahmed.customerId}, true)`)
        await tx.execute(sql`
          insert into payment_tokens (id, org_id, customer_id, provider, token_ref, brand, label)
          values (${ulid()}, ${SEED.orgId}, ${ahmed.customerId}, 'testpay',
                  ${column === 'token_ref' ? value : 'tok_fine'},
                  ${column === 'brand' ? value : null},
                  ${column === 'label' ? value : null})
        `)
      })
      await expect(attempt, `${column}=${value}`).rejects.toThrow()
    }
    /* A last-four that is not four digits is refused too. */
    const badLast4 = withAuthPlane(admin.db, async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'self', true), set_config('app.org_id', ${SEED.orgId}, true), set_config('app.customer_id', ${ahmed.customerId}, true)`)
      await tx.execute(sql`
        insert into payment_tokens (id, org_id, customer_id, provider, token_ref, last4)
        values (${ulid()}, ${SEED.orgId}, ${ahmed.customerId}, 'testpay', 'tok_fine_2', '12345')
      `)
    })
    await expect(badLast4).rejects.toThrow()
  })

  it('no stored row anywhere carries a PAN-like digit run', async () => {
    for (const row of await storedTokens()) {
      for (const column of ['token_ref', 'brand', 'label', 'provider']) {
        expect(String(row[column] ?? ''), column).not.toMatch(/(?:[0-9][ -]?){12,}/)
      }
    }
  })
})

describe('wallet: staff never reach a token reference', () => {
  it.each(['owner', 'manager', 'advisor', 'frontdesk', 'callcenter', 'superadmin'] as RoleId[])(
    '%s (holding portalcustomer:v) is refused with 403',
    async (role) => {
      const bearer = await token(role)
      expect((await call(app, 'GET', '/customer-app/wallet', bearer)).statusCode).toBe(403)
      expect(
        (await call(app, 'POST', '/customer-app/wallet/tokens', bearer, { sessionToken: 'sess_staff' })).statusCode,
      ).toBe(403)
    },
  )

  it('a role with no customer-portal grant is refused too', async () => {
    expect((await call(app, 'GET', '/customer-app/wallet', await token('technician'))).statusCode).toBe(403)
  })

  it('and even a staff-scoped database session reads no row (r_holder_only)', async () => {
    /* Through the application role, which RLS applies to — the admin
     * connection may be a superuser that bypasses policies entirely. */
    expect((await storedTokens()).length).toBeGreaterThan(0)
    for (const scope of ['all', 'platform', 'branch']) {
      const seen = await asAppRole({ scope }, sql`select count(*)::int as n from payment_tokens`)
      expect(seen[0]?.n, scope).toBe(0)
    }
    /* Whereas the customer's own session does see their rows. */
    const own = await asAppRole(
      { scope: 'self', customerId: ahmed.customerId },
      sql`select count(*)::int as n from payment_tokens`,
    )
    expect(own[0]?.n).toBeGreaterThan(0)
    const neighbour = await asAppRole(
      { scope: 'self', customerId: fatima.customerId },
      sql`select count(*)::int as n from payment_tokens where customer_id = ${ahmed.customerId}`,
    )
    expect(neighbour[0]?.n).toBe(0)
  })

  it('an unlinked customer account can save nothing', async () => {
    const bearer = await token('customer', { sub: '01JCAPPUNLINKED00000000001', customerId: null })
    const res = await call(app, 'POST', '/customer-app/wallet/tokens', bearer, { sessionToken: 'sess_unlinked' })
    expect(res.statusCode).toBe(403)
    const list = await call(app, 'GET', '/customer-app/wallet', bearer)
    expect(list.statusCode).toBe(200)
    expect((list.json() as { methods: unknown[] }).methods).toHaveLength(0)
  })
})

/* ════════════════════════════════════════════════════════════════ inbox */

describe('customer inbox', () => {
  async function file(customerId: string, title: string, role: RoleId = 'advisor') {
    return call(app, 'POST', '/customer-app/notifications', await token(role), {
      customerId,
      category: 'service',
      title,
      body: 'Your car is ready for collection.',
    })
  }

  it('staff with crm:c file a notification into one customer inbox', async () => {
    const res = await file(ahmed.customerId, 'Ready for collection')
    expect(res.statusCode, res.body).toBe(201)
    expect((res.json() as { read: boolean }).read).toBe(false)
  })

  it('refuses a role without crm:c, an unknown or foreign customer, and a bad body', async () => {
    expect((await file(ahmed.customerId, 'x', 'technician')).statusCode).toBe(403)
    expect((await file(ahmed.customerId, 'x', 'customer')).statusCode).toBe(403)
    expect((await file('01JZZZZZZZZZZZZZZZZZZZZZZZ', 'x')).statusCode).toBe(404)
    /* A customer of another tenant reads as absent. */
    const foreign = await withAuthPlane(admin.db, (tx) =>
      tx.execute(sql`select id from customers where org_id = ${SEED.otherOrgId} limit 1`),
    )
    const foreignId = (foreign as unknown as { id: string }[])[0]?.id
    expect(foreignId).toBeTruthy()
    expect((await file(foreignId!, 'x')).statusCode).toBe(404)
    const bad = await call(app, 'POST', '/customer-app/notifications', await token('advisor'), {
      customerId: ahmed.customerId,
      title: '',
      body: 'b',
    })
    expect(bad.statusCode).toBe(400)
  })

  it('a customer reads only their own inbox, counted by the server', async () => {
    const marker = `for fatima ${ulid()}`
    await file(fatima.customerId, marker)
    const mine = await call(app, 'GET', '/customer-app/notifications', await ahmedToken())
    expect(mine.statusCode, mine.body).toBe(200)
    const body = mine.json() as { notifications: { title: string }[]; total: number; unread: number; pushDelivery: boolean }
    expect(body.notifications.map((n) => n.title)).toContain('Ready for collection')
    expect(mine.body).not.toContain(marker)
    expect(body.total).toBe(body.notifications.length)
    expect(body.unread).toBeGreaterThan(0)
    /* No push transport exists; the response says so rather than implying one. */
    expect(body.pushDelivery).toBe(false)
  })

  it('marks one read (idempotently), refuses another customer\'s with 404, then marks all read', async () => {
    const extra = await file(ahmed.customerId, `second ${ulid()}`)
    const extraId = (extra.json() as { id: string }).id
    const fatimaNote = await file(fatima.customerId, `fatima ${ulid()}`)
    const fatimaId = (fatimaNote.json() as { id: string }).id

    const read = await call(app, 'POST', `/customer-app/notifications/${extraId}/read`, await ahmedToken())
    expect(read.statusCode, read.body).toBe(200)
    const readAt = (read.json() as { readAt: string }).readAt
    expect(readAt).toBeTruthy()
    const again = await call(app, 'POST', `/customer-app/notifications/${extraId}/read`, await ahmedToken())
    expect((again.json() as { readAt: string }).readAt).toBe(readAt)

    expect((await call(app, 'POST', `/customer-app/notifications/${fatimaId}/read`, await ahmedToken())).statusCode).toBe(404)

    const all = await call(app, 'POST', '/customer-app/notifications/read-all', await ahmedToken())
    expect(all.statusCode, all.body).toBe(200)
    const after = (await call(app, 'GET', '/customer-app/notifications', await ahmedToken())).json() as { unread: number }
    expect(after.unread).toBe(0)
    /* Fatima's stays unread — read-all is narrowed to the caller's own rows. */
    const hers = (await call(app, 'GET', '/customer-app/notifications', await fatimaToken())).json() as { unread: number }
    expect(hers.unread).toBeGreaterThan(0)
  })

  it('staff cannot read the inbox route (it would span every customer)', async () => {
    for (const role of ['owner', 'advisor', 'callcenter'] as RoleId[]) {
      expect((await call(app, 'GET', '/customer-app/notifications', await token(role))).statusCode, role).toBe(403)
    }
  })

  it('the staff notification feed never shows a customer notification', async () => {
    const marker = `inbox-only ${ulid()}`
    await file(ahmed.customerId, marker)
    const feed = await call(app, 'GET', '/notifications?pageSize=200', await token('owner'))
    expect(feed.statusCode, feed.body).toBe(200)
    expect(feed.body).not.toContain(marker)
  })
})

/* ══════════════════════════════════════════════════════════ marketplace */

describe('marketplace', () => {
  let partId = ''
  let packageId = ''

  beforeAll(async () => {
    const rows = (await withAuthPlane(admin.db, (tx) =>
      tx.execute(sql`select id from parts where org_id = ${SEED.orgId} order by sku limit 1`),
    )) as unknown as { id: string }[]
    partId = rows[0]!.id
    packageId = ulid()
    await withAuthPlane(admin.db, async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'all', true), set_config('app.org_id', ${SEED.orgId}, true)`)
      await tx.execute(sql`
        insert into canned_jobs (id, org_id, name, category, description, active, price_halalas, line_count)
        values (${packageId}, ${SEED.orgId}, 'Summer AC service', 'AC', 'Regas and filter', true, 45000, 0)
      `)
    })
  })

  it('shows the real service list and hides every part and package until staff switch it on', async () => {
    const res = await call(app, 'GET', '/customer-app/marketplace', await ahmedToken())
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as { items: { id: string; kind: string; priceHalalas: number | null }[]; checkout: boolean }
    expect(body.items.some((i) => i.kind === 'service')).toBe(true)
    /* `services` has no price column: null, never a zero that reads as free. */
    for (const item of body.items.filter((i) => i.kind === 'service')) expect(item.priceHalalas).toBeNull()
    expect(body.items.map((i) => i.id)).not.toContain(partId)
    expect(body.items.map((i) => i.id)).not.toContain(packageId)
    expect(body.checkout).toBe(false)
  })

  it('a part and a package become visible once flagged, without cost or stock counts', async () => {
    const part = await call(app, 'PATCH', `/customer-app/catalogue/parts/${partId}`, await token('parts'), { customerVisible: true })
    expect(part.statusCode, part.body).toBe(200)
    const pkg = await call(app, 'PATCH', `/customer-app/catalogue/canned-jobs/${packageId}`, await token('manager'), {
      customerVisible: true,
    })
    expect(pkg.statusCode, pkg.body).toBe(200)

    const res = await call(app, 'GET', '/customer-app/marketplace', await ahmedToken())
    const items = (res.json() as { items: { id: string; kind: string; priceHalalas: number; inStock: boolean | null }[] }).items
    const shownPart = items.find((i) => i.id === partId)
    const shownPackage = items.find((i) => i.id === packageId)
    expect(shownPart?.kind).toBe('part')
    expect(typeof shownPart?.inStock).toBe('boolean')
    expect(shownPackage?.priceHalalas).toBe(45000)
    for (const leaked of ['costHalalas', 'onHand', 'reserved', 'cost_halalas']) expect(res.body).not.toContain(leaked)
  })

  it('RLS alone hides an unflagged part from a customer session', async () => {
    await call(app, 'PATCH', `/customer-app/catalogue/parts/${partId}`, await token('parts'), { customerVisible: false })
    const self = { scope: 'self', customerId: ahmed.customerId }
    const hidden = await asAppRole(self, sql`select count(*)::int as n from parts where customer_visible = false`)
    expect(hidden[0]?.n).toBe(0)
    const packages = await asAppRole(self, sql`select count(*)::int as n from canned_jobs where customer_visible = false`)
    expect(packages[0]?.n).toBe(0)
    /* Staff still see the whole catalogue: the narrowing is the customer's. */
    const staff = await asAppRole({ scope: 'all' }, sql`select count(*)::int as n from parts where customer_visible = false`)
    expect(staff[0]?.n).toBeGreaterThan(0)
    /* And a customer session can never write a part, visible or not. */
    await expect(
      asAppRole(self, sql`update parts set price_halalas = 1 where id = ${partId} returning id`).then((rows) => {
        if (rows.length === 0) throw new Error('no row updated')
      }),
    ).rejects.toThrow()
  })

  it('the visibility switch is gated on the item\'s own module, and a foreign id is 404', async () => {
    expect(
      (await call(app, 'PATCH', `/customer-app/catalogue/parts/${partId}`, await ahmedToken(), { customerVisible: true })).statusCode,
    ).toBe(403)
    expect(
      (await call(app, 'PATCH', `/customer-app/catalogue/parts/${partId}`, await token('advisor'), { customerVisible: true })).statusCode,
    ).toBe(403)
    expect(
      (await call(app, 'PATCH', `/customer-app/catalogue/parts/${partId}`, await token('owner'), { customerVisible: 'yes' })).statusCode,
    ).toBe(400)
    const foreignId = ulid()
    await withAuthPlane(admin.db, (tx) =>
      tx.execute(sql`
        insert into parts (id, org_id, name, sku, price_halalas, cost_halalas)
        values (${foreignId}, ${SEED.otherOrgId}, 'Foreign filter', ${`FOREIGN-${foreignId}`}, 100, 80)
      `),
    )
    expect(
      (await call(app, 'PATCH', `/customer-app/catalogue/parts/${foreignId}`, await token('owner'), { customerVisible: true }))
        .statusCode,
    ).toBe(404)
  })

  it('is refused to a role without the customer-portal grant', async () => {
    expect((await call(app, 'GET', '/customer-app/marketplace', await token('technician'))).statusCode).toBe(403)
  })
})

/* ═══════════════════════════════════════════════════════════ insurance */

describe('insurance: the customer sees only their own cover, claims and incidents', () => {
  interface Overview {
    policies: { policyNumber: string; insurer: string; status: string }[]
    claims: { claimNumber: string; status: string; incidentType: string }[]
    incidents: { incidentNumber: string; incidentType: string; faultStatus: string }[]
    canFileClaim: boolean
  }

  it("Ahmed's overview carries his seeded policy, claim and incident, and never offers filing", async () => {
    const res = await call(app, 'GET', '/customer-app/insurance', await ahmedToken())
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as Overview
    expect(body.policies.map((p) => p.policyNumber)).toEqual(['INS-POL-0001'])
    expect(body.policies[0]?.insurer).toBe('Tawuniya')
    expect(body.policies[0]?.status).toBe('active')
    expect(body.claims.map((c) => c.claimNumber)).toEqual(['INS-CLM-0001'])
    expect(body.claims[0]?.status).toBe('submitted')
    expect(body.claims[0]?.incidentType).toBe('collision')
    expect(body.incidents.map((i) => i.incidentNumber)).toEqual(['INS-INC-0001'])
    expect(body.incidents[0]?.faultStatus).toBe('own_fault')
    /* The customer role holds no `insurance:c` (F-034): filing is a workshop
     * act, and the overview says so rather than offering a control that 403s. */
    expect(body.canFileClaim).toBe(false)
  })

  it("Fatima's overview carries her own policy and claim, and none of Ahmed's", async () => {
    const res = await call(app, 'GET', '/customer-app/insurance', await fatimaToken())
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as Overview
    expect(body.policies.map((p) => p.policyNumber)).toEqual(['INS-POL-0002'])
    expect(body.claims.map((c) => c.claimNumber)).toEqual(['INS-CLM-0002'])
    expect(body.claims[0]?.status).toBe('approved')
    /* Ahmed's incident is his alone; Fatima's claim has no incident link. */
    expect(body.incidents).toEqual([])
    expect(res.body).not.toContain('INS-POL-0001')
    expect(res.body).not.toContain('INS-CLM-0001')
    expect(res.body).not.toContain('INS-INC-0001')
  })

  it('is refused to staff holding portalcustomer:v without a self scope', async () => {
    /* Owner, manager and the demo test account all hold portalcustomer grants;
     * none of them is a self-scoped customer account, so none may read this. */
    for (const role of ['owner', 'manager', 'test'] as const) {
      const res = await call(app, 'GET', '/customer-app/insurance', await token(role))
      expect(res.statusCode, `${role}: ${res.body}`).toBe(403)
    }
  })

  it('is refused to a customer account with no customer-record link', async () => {
    const res = await call(app, 'GET', '/customer-app/insurance', await token('customer'))
    expect(res.statusCode, res.body).toBe(403)
    const body = res.json() as { error: { message: string } }
    expect(body.error.message).toMatch(/not linked to a customer record/i)
  })

  it('is refused to a role without the customer-portal grant at all', async () => {
    expect((await call(app, 'GET', '/customer-app/insurance', await token('technician'))).statusCode).toBe(403)
  })
})

/* ═══════════════════════════════════════════════════════════════ loans */

describe('loans: the borrower sees only their own contracts', () => {
  interface Loans {
    contracts: {
      id: string
      contractNumber: string
      status: string
      principalHalalas: number
      rateBps: number
      termMonths: number
      startDate: string
      monthlyInstalmentHalalas: number
    }[]
  }

  it("Ahmed reads his seeded contract with the server's own amortised instalment, and not Omar's", async () => {
    const res = await call(app, 'GET', '/customer-app/loans', await ahmedToken())
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as Loans
    expect(body.contracts.map((c) => c.contractNumber)).toEqual(['LN-2026-0001'])
    const [contract] = body.contracts
    expect(contract).toMatchObject({
      status: 'active',
      principalHalalas: 6_000_000,
      rateBps: 600,
      termMonths: 12,
      startDate: '2026-01-01',
    })
    /* The instalment is the stored figure the server amortised at origination,
     * read back here rather than recomputed by the test. */
    const stored = await withAuthPlane(admin.db, (tx) =>
      tx.execute(sql`select monthly_instalment_halalas from loan_contracts where contract_number = 'LN-2026-0001'`),
    )
    const instalment = Number((stored as unknown as { monthly_instalment_halalas: string }[])[0]?.monthly_instalment_halalas)
    expect(instalment).toBeGreaterThan(0)
    expect(contract?.monthlyInstalmentHalalas).toBe(instalment)
    expect(res.body).not.toContain('LN-2026-0002')
    expect(res.body).not.toContain('Omar')
  })

  it('a customer with no contract reads an empty list, not an error', async () => {
    const res = await call(app, 'GET', '/customer-app/loans', await fatimaToken())
    expect(res.statusCode, res.body).toBe(200)
    expect((res.json() as Loans).contracts).toEqual([])
  })

  it('is refused to staff holding portalcustomer:v without a self scope', async () => {
    for (const role of ['owner', 'manager', 'test'] as const) {
      const res = await call(app, 'GET', '/customer-app/loans', await token(role))
      expect(res.statusCode, `${role}: ${res.body}`).toBe(403)
    }
  })

  it('is refused to a customer account with no customer-record link, and to a role without the portal grant', async () => {
    const unlinked = await call(app, 'GET', '/customer-app/loans', await token('customer'))
    expect(unlinked.statusCode, unlinked.body).toBe(403)
    expect((unlinked.json() as { error: { message: string } }).error.message).toMatch(/not linked to a customer record/i)
    expect((await call(app, 'GET', '/customer-app/loans', await token('technician'))).statusCode).toBe(403)
  })
})

/* ══════════════════════════════════════════════ insurance incident filing */

describe('insurance incidents: the customer records what happened on their own account', () => {
  interface CreatedIncident {
    id: string
    incidentNumber: string
    occurredAt: string
    location: string | null
    city: string | null
    description: string
    incidentType: string
    faultStatus: string
    reportSource: string
    reportReference: string | null
  }

  const body = {
    occurredAt: '2026-09-01T10:15:00.000Z',
    location: 'Parking garage, King Fahd Road',
    city: 'Riyadh',
    description: 'Rear bumper scrape while reversing out of a bay.',
    incidentType: 'collision' as const,
  }

  async function storedIncidents(): Promise<Record<string, unknown>[]> {
    return (await withAuthPlane(admin.db, (tx) =>
      tx.execute(sql`select * from insurance_incidents order by created_at`),
    )) as unknown as Record<string, unknown>[]
  }

  async function storedEvents(): Promise<Record<string, unknown>[]> {
    return (await withAuthPlane(admin.db, (tx) =>
      tx.execute(sql`select * from insurance_case_events order by created_at`),
    )) as unknown as Record<string, unknown>[]
  }

  it("Ahmed records an incident: 201, an INS-INC number, his customer id stamped, and a customer case event", async () => {
    const res = await call(app, 'POST', '/customer-app/insurance/incidents', await ahmedToken(), body)
    expect(res.statusCode, res.body).toBe(201)
    const created = res.json() as CreatedIncident
    expect(created.incidentNumber).toMatch(/^INS-INC-\d{4}$/)
    expect(created.incidentNumber).not.toBe('INS-INC-0001')
    expect(created.description).toBe(body.description)
    expect(created.incidentType).toBe('collision')
    /* Fault defaults to `unknown`: the customer reports the event, not an
     * adjudication. Report source defaults to `manual`. */
    expect(created.faultStatus).toBe('unknown')
    expect(created.reportSource).toBe('manual')

    const rows = await storedIncidents()
    const stored = rows.find((r) => r.id === created.id)
    expect(stored?.customer_id).toBe(ahmed.customerId)
    expect(stored?.incident_number).toBe(created.incidentNumber)

    const events = await storedEvents()
    const event = events.find((r) => r.incident_id === created.id)
    expect(event?.event_type).toBe('incident_recorded')
    expect(event?.source).toBe('customer')

    /* The overview now shows it to Ahmed and to nobody else. */
    const overview = await call(app, 'GET', '/customer-app/insurance', await ahmedToken())
    const overviewBody = overview.json() as { incidents: { incidentNumber: string }[] }
    expect(overviewBody.incidents.map((i) => i.incidentNumber)).toContain(created.incidentNumber)

    const fatima = await call(app, 'GET', '/customer-app/insurance', await fatimaToken())
    expect(fatima.body).not.toContain(created.incidentNumber)
  })

  it('ignores a customerId in the body — the schema is strict and the session stamps the owner', async () => {
    const res = await call(app, 'POST', '/customer-app/insurance/incidents', await ahmedToken(), {
      ...body,
      customerId: fatima.customerId,
    })
    /* `.strict()`: an unknown key is refused outright rather than silently
     * trusted. The stricter answer, and the one that cannot be talked into
     * writing another customer's row. */
    expect(res.statusCode, res.body).toBe(400)
  })

  it('refuses staff holding portalcustomer:v without a self scope', async () => {
    for (const role of ['owner', 'manager', 'test'] as const) {
      const res = await call(app, 'POST', '/customer-app/insurance/incidents', await token(role), body)
      expect(res.statusCode, `${role}: ${res.body}`).toBe(403)
    }
  })

  it('refuses a customer account with no customer-record link', async () => {
    const res = await call(app, 'POST', '/customer-app/insurance/incidents', await token('customer'), body)
    expect(res.statusCode, res.body).toBe(403)
    const parsed = res.json() as { error: { message: string } }
    expect(parsed.error.message).toMatch(/not linked to a customer record/i)
  })

  it('refuses a role without the customer-portal grant', async () => {
    const res = await call(app, 'POST', '/customer-app/insurance/incidents', await token('technician'), body)
    expect(res.statusCode).toBe(403)
  })

  it('refuses an empty description and a missing occurredAt', async () => {
    const noDescription = await call(app, 'POST', '/customer-app/insurance/incidents', await ahmedToken(), {
      ...body,
      description: '   ',
    })
    expect(noDescription.statusCode).toBe(400)

    const noWhen = await call(app, 'POST', '/customer-app/insurance/incidents', await ahmedToken(), {
      description: 'Something happened.',
    })
    expect(noWhen.statusCode).toBe(400)
  })
})
