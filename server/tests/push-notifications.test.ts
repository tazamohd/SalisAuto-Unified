/** Push notifications (MB2) — device tokens, per-user preference, and the
 *  event → inbox + push fan-out.
 *
 *  What is proved here:
 *    - `r_user` (`drizzle/0071`): a device token and a preference are visible
 *      to their own user and to **nobody else** — not another user, not an
 *      owner, not a platform-scoped connection.
 *    - the payload carries a category template and an opaque id, never the
 *      event's own title or message.
 *    - the counts are honest: an unconfigured transport writes the inbox row
 *      and reports the push as skipped, never delivered.
 *    - the live FCM v1 and APNs adapters speak each provider's protocol and
 *      map a dead token to `invalid-token`, against injected transports — no
 *      network. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { exportPKCS8, generateKeyPair, jwtVerify, decodeProtectedHeader, importSPKI, exportSPKI } from 'jose'
import { SignJWT } from 'jose'
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import type { RoleId } from '@salis/contract'
import { buildApp } from '../src/app'
import { createDb, type DbHandle } from '../src/db/client'
import { deviceTokens, users } from '../src/db/schema'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import type { Env } from '../src/env'
import { loadIntegrationConfig } from '../src/integrations/config'
import {
  createApnsProvider,
  createFcmProvider,
  createMockPushTransport,
  pushTransportFor,
  unconfiguredPushTransport,
  type FetchLike,
  type Http2Post,
  type MockPushTransport,
  type PushTransport,
} from '../src/notifications/push'
import { notify } from '../src/notifications/notify'
import { buildPushPayload, PUSH_TEMPLATES } from '../src/notifications/templates'
import { resetDatabase, SEED } from './harness'

let handle: DbHandle
let env: Env
let app: FastifyInstance
let bare: FastifyInstance
let mock: MockPushTransport

const ADVISOR_A = '01JPUSHADVISORA0000000001X'
const ADVISOR_B = '01JPUSHADVISORB0000000001X'
const OWNER = '01JPUSHOWNER0000000000001X'
const CUSTOMER = '01JPUSHCUSTOMER0000000001X'
const CUSTOMER_ROW = '01JPUSHCUSTROW00000000001X'
const OTHER_ORG = '01JPUSHOTHERORG0000000001X'
const SYSTEM = '01JPUSHSYSTEM000000000001X'

const SENSITIVE_TITLE = 'Ahmed Al-Rashid — Camry ABC 1234 ready'
const SENSITIVE_MESSAGE = 'Invoice INV-2026-0142 for SAR 1,840.00 is due, call 0551234567'

async function tokenFor(role: RoleId, sub: string, orgId: string = SEED.orgId): Promise<string> {
  const key = new TextEncoder().encode(env.JWT_SECRET as string)
  return new SignJWT({ role, org_id: orgId, branch_id: orgId === SEED.orgId ? SEED.mainBranchId : SEED.otherBranchId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(key)
}

function call(
  target: FastifyInstance,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  url: string,
  bearer: string,
  body?: unknown,
) {
  return target.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}
const req = (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, bearer: string, body?: unknown) =>
  call(app, method, url, bearer, body)

const TOKEN_A = 'fcm-token-advisor-a-0000000000000000000000'
const TOKEN_A_IOS = 'a'.repeat(64)

beforeAll(async () => {
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  mock = createMockPushTransport()
  app = await buildApp({ db: handle.db, env, pushTransport: mock })
  await app.ready()
  bare = await buildApp({ db: handle.db, env, pushTransport: unconfiguredPushTransport })
  await bare.ready()

  /* The recipients, created directly so the test does not depend on which
   * demo users the seed happens to carry. */
  const admin = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 1)
  try {
    await admin.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
      /* The customer the portal login *is*. `users.customer_id` is a
       * composite, tenant-scoped foreign key since 0138 — the identity the
       * `r_self` policy narrows on cannot name a customer that is not
       * there, which is what this fixture used to do. */
      await tx.execute(sql`
        insert into customers (id, org_id, branch_id, name, phone)
        values ('01JPUSHCUSTROW00000000001X', ${SEED.orgId}, ${SEED.mainBranchId},
                'Push C', '+966500000901')
        on conflict do nothing`)
      const base = { status: 'active', branchId: SEED.mainBranchId }
      /* The customer the portal user is. `users_customer_fk` (0142) is a
       * composite, tenant-scoped reference, so a `users` row claiming a
       * `customer_id` that is not in the same organization is refused — which
       * is the point of the key: the `r_self` policy narrows on this column. */
      await tx.execute(sql`
        insert into customers (id, org_id, name, phone)
        values (${CUSTOMER_ROW}, ${SEED.orgId}, 'Push C', '+966500000931')
        on conflict (id) do nothing`)
      await tx.insert(users).values([
        { ...base, id: ADVISOR_A, orgId: SEED.orgId, email: 'push-a@test.sa', name: 'Push A', role: 'advisor' },
        { ...base, id: ADVISOR_B, orgId: SEED.orgId, email: 'push-b@test.sa', name: 'Push B', role: 'advisor' },
        { ...base, id: OWNER, orgId: SEED.orgId, email: 'push-owner@test.sa', name: 'Push Owner', role: 'owner' },
        { ...base, id: CUSTOMER, orgId: SEED.orgId, email: 'push-c@test.sa', name: 'Push C', role: 'customer', customerId: CUSTOMER_ROW },
        { ...base, id: OTHER_ORG, orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, email: 'push-o@test.sa', name: 'Push O', role: 'advisor' },
      ] as never)
    })
  } finally {
    await admin.close()
  }
})

afterAll(async () => {
  await app?.close()
  await bare?.close()
  await handle?.close()
})

describe('device tokens', () => {
  it('registers a device and never echoes the token back', async () => {
    const res = await req('POST', '/devices/push-token', await tokenFor('advisor', ADVISOR_A), {
      platform: 'android',
      token: TOKEN_A,
      locale: 'ar',
    })
    expect(res.statusCode).toBe(201)
    const body = res.json()
    expect(body).toMatchObject({ platform: 'android', provider: 'fcm', locale: 'ar' })
    expect(res.body).not.toContain(TOKEN_A)
  })

  it('re-registering the same token refreshes it rather than duplicating', async () => {
    const bearer = await tokenFor('advisor', ADVISOR_A)
    const res = await req('POST', '/devices/push-token', bearer, { platform: 'android', token: TOKEN_A, locale: 'en' })
    expect(res.statusCode).toBe(200)
    expect(res.json().locale).toBe('en')
    const list = await req('GET', '/devices/push-tokens', bearer)
    expect(list.json().rows).toHaveLength(1)
  })

  it('derives the provider from the platform: iOS is APNs', async () => {
    const res = await req('POST', '/devices/push-token', await tokenFor('advisor', ADVISOR_A), {
      platform: 'ios',
      token: TOKEN_A_IOS,
    })
    expect(res.statusCode).toBe(201)
    expect(res.json()).toMatchObject({ platform: 'ios', provider: 'apns', locale: 'ar' })
  })

  it('rejects an unknown platform', async () => {
    const res = await req('POST', '/devices/push-token', await tokenFor('advisor', ADVISOR_A), {
      platform: 'windows',
      token: TOKEN_A,
    })
    expect(res.statusCode).toBe(400)
  })

  it('another user of the same org sees none of them', async () => {
    const res = await req('GET', '/devices/push-tokens', await tokenFor('advisor', ADVISOR_B))
    expect(res.json().rows).toHaveLength(0)
  })

  it('an owner sees none of them either — r_user has no role exception', async () => {
    const res = await req('GET', '/devices/push-tokens', await tokenFor('owner', OWNER))
    expect(res.json().rows).toHaveLength(0)
  })

  it('a platform-scoped connection sees none of them', async () => {
    const rows = await withTenant(handle.db, { ...systemPrincipal(SEED.orgId, SEED.systemUserId), scope: 'platform' }, (tx) =>
      tx.select().from(deviceTokens),
    )
    expect(rows).toHaveLength(0)
  })

  it('cannot unregister someone else’s token', async () => {
    const res = await req('DELETE', '/devices/push-token', await tokenFor('advisor', ADVISOR_B), { token: TOKEN_A })
    expect(res.statusCode).toBe(200)
    expect(res.json().removed).toBe(0)
    const still = await req('GET', '/devices/push-tokens', await tokenFor('advisor', ADVISOR_A))
    expect(still.json().rows).toHaveLength(2)
  })

  it('cannot insert a row for another user even through the database', async () => {
    const attempt = withTenant(
      handle.db,
      { userId: ADVISOR_B, orgId: SEED.orgId, branchId: null, role: 'advisor', scope: 'own' },
      (tx) =>
        tx.insert(deviceTokens).values({
          id: '01JPUSHFORGED000000000001X',
          orgId: SEED.orgId,
          userId: ADVISOR_A,
          platform: 'android',
          provider: 'fcm',
          token: 'forged-token-000000000000',
        } as never),
    )
    const error = await attempt.then(
      () => null,
      (e: Error & { cause?: Error }) => e,
    )
    expect(error?.cause?.message ?? error?.message).toMatch(/row-level security/)
  })

  it('a customer portal account can register its own device', async () => {
    const bearer = await tokenFor('customer', CUSTOMER)
    const res = await req('POST', '/devices/push-token', bearer, { platform: 'android', token: 'fcm-token-customer-000000000000' })
    expect(res.statusCode).toBe(201)
  })
})

describe('notification preferences', () => {
  it('lists every category, defaulting to push on', async () => {
    const res = await req('GET', '/notification-preferences', await tokenFor('advisor', ADVISOR_A))
    expect(res.statusCode).toBe(200)
    expect(res.json().rows).toEqual([
      { category: 'job', push: true },
      { category: 'appointment', push: true },
      { category: 'invoice', push: true },
      { category: 'stock', push: true },
      { category: 'system', push: true },
    ])
  })

  it('rejects an unknown category', async () => {
    const res = await req('PUT', '/notification-preferences/marketing', await tokenFor('advisor', ADVISOR_A), { push: false })
    expect(res.statusCode).toBe(400)
  })

  it('stores an opt-out that only its owner sees', async () => {
    const a = await tokenFor('advisor', ADVISOR_A)
    const put = await req('PUT', '/notification-preferences/job', a, { push: false })
    expect(put.json()).toEqual({ category: 'job', push: false })
    const again = await req('PUT', '/notification-preferences/job', a, { push: false })
    expect(again.statusCode).toBe(200)
    const mine = await req('GET', '/notification-preferences', a)
    expect(mine.json().rows).toContainEqual({ category: 'job', push: false })
    const theirs = await req('GET', '/notification-preferences', await tokenFor('advisor', ADVISOR_B))
    expect(theirs.json().rows).toContainEqual({ category: 'job', push: true })
  })
})

/* RB-11 data-loss gate: 0071's device_tokens.user_id and
 * notification_preferences.user_id used to be ON DELETE cascade, so a hard
 * DELETE on `users` silently removed every push row for that user. 0077
 * replaces both FKs with ON DELETE restrict: the children survive and the
 * delete is refused, so the application has to clean the push tables
 * explicitly first. These tests pin that lifecycle so the cascade cannot
 * come back without this failing. */
describe('RB-11: hard-deleting a user does not cascade-destroy push rows', () => {
  const DELETE_USER = '01JPUSHDELETEUSER0000001X'
  const DELETE_TOKEN = 'fcm-token-delete-user-00000000000000000000'

  it('refuses the hard delete and leaves device_tokens / notification_preferences intact', async () => {
    const admin = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 1)
    try {
      /* Seed one user with a device token and a preference, through the
       * same platform-scoped path the beforeAll uses. */
      await admin.db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
        await tx.insert(users).values({
          id: DELETE_USER,
          orgId: SEED.orgId,
          branchId: SEED.mainBranchId,
          email: 'push-delete@test.sa',
          name: 'Push Delete',
          role: 'advisor',
          status: 'active',
        } as never)
      })

      /* Register the token through the API so it goes through r_user and
       * `platform` is derived server-side -- the same path a real device
       * takes. */
      const bearer = await tokenFor('advisor', DELETE_USER)
      const reg = await req('POST', '/devices/push-token', bearer, {
        platform: 'android',
        token: DELETE_TOKEN,
        locale: 'ar',
      })
      expect(reg.statusCode).toBe(201)
      const pref = await req('PUT', '/notification-preferences/invoice', bearer, { push: false })
      expect(pref.statusCode).toBe(200)

      /* The hard delete must be refused: ON DELETE restrict is a real
       * foreign-key violation, not a soft block the application layer
       * can mask. */
      const attempt = admin.db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
        await tx.execute(sql`delete from users where id = ${DELETE_USER}`)
      })
      const err = await attempt.then(
        () => null,
        (e: Error & { cause?: Error }) => e,
      )
      expect(err).not.toBeNull()
      expect(err?.cause?.message ?? err?.message ?? '').toMatch(
        /foreign key|violates foreign key constraint|still referenced/i,
      )

      /* The rows that would have been cascaded away are still there.
       * `r_user` is restrictive even for platform-scoped reads, so the
       * verification runs as the row's owner -- which is exactly who can
       * see them under RLS. If the cascade had fired the delete would be
       * through regardless of scope, so this read is honest. */
      const asRows = (res: unknown): unknown[] =>
        Array.isArray(res) ? res : ((res as { rows?: unknown[] }).rows ?? [])
      const ownerPrincipal = {
        userId: DELETE_USER,
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        role: 'advisor' as RoleId,
        scope: 'own' as const,
      }
      const tokenRows = await withTenant(handle.db, ownerPrincipal, (tx) =>
        tx.execute(sql`select token from device_tokens where user_id = ${DELETE_USER}`),
      )
      const prefRows = await withTenant(handle.db, ownerPrincipal, (tx) =>
        tx.execute(sql`select category from notification_preferences where user_id = ${DELETE_USER}`),
      )
      expect(asRows(tokenRows)).toHaveLength(1)
      expect(asRows(prefRows)).toHaveLength(1)

      /* The user row itself must still be there too -- a restrict FK
       * rejects the whole statement, so the hard delete did nothing at
       * all. The app has to remove the push rows on purpose before it
       * can remove the user. */
      const userRows = await admin.db.execute(
        sql`select id from users where id = ${DELETE_USER}`,
      )
      expect(asRows(userRows)).toHaveLength(1)
    } finally {
      /* Clean up by removing the children first, then the user. This IS the
       * explicit lifecycle the restrict FK forces on the application. */
      await admin.db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
        await tx.execute(sql`delete from device_tokens where user_id = ${DELETE_USER}`)
        await tx.execute(sql`delete from notification_preferences where user_id = ${DELETE_USER}`)
        await tx.execute(sql`delete from users where id = ${DELETE_USER}`)
      })
      await admin.close()
    }
  })
})

describe('POST /notifications/events', () => {
  const event = (overrides: Record<string, unknown> = {}) => ({
    category: 'invoice',
    severity: 'warning',
    title: SENSITIVE_TITLE,
    message: SENSITIVE_MESSAGE,
    recipientUserIds: [ADVISOR_A, ADVISOR_B, CUSTOMER, OTHER_ORG, '01JPUSHNOSUCHUSER0000001X'],
    ...overrides,
  })

  it('is system-only: an advisor cannot file one', async () => {
    const res = await req('POST', '/notifications/events', await tokenFor('advisor', ADVISOR_A), event())
    expect(res.statusCode).toBe(403)
  })

  it('writes the inbox row and pushes each device of each opted-in staff recipient', async () => {
    mock.outbox.length = 0
    const res = await req('POST', '/notifications/events', await tokenFor('test', SYSTEM), event())
    expect(res.statusCode).toBe(201)
    const body = res.json()
    expect(body.notification).toMatchObject({ category: 'invoice', title: SENSITIVE_TITLE, read: false })
    expect(body.push).toMatchObject({
      transport: 'mock',
      mock: true,
      recipients: 2,
      /* The customer (no access to the staff feed), the other org's user
       * (invisible under RLS) and the id that matches no one. */
      unknownRecipients: 3,
      optedOut: 0,
      noDevice: 1,
      delivered: 2,
      failed: 0,
      skippedUnconfigured: 0,
    })
    expect(mock.outbox.map((m) => m.platform).sort()).toEqual(['android', 'ios'])

    const inbox = await req('GET', `/notifications/${body.notification._id}`, await tokenFor('advisor', ADVISOR_B))
    expect(inbox.statusCode).toBe(200)
  })

  it('puts no personal data in the payload — only a template and an opaque id', async () => {
    mock.outbox.length = 0
    const res = await req('POST', '/notifications/events', await tokenFor('test', SYSTEM), event())
    const id = res.json().notification._id
    expect(mock.outbox.length).toBeGreaterThan(0)
    for (const message of mock.outbox) {
      const wire = JSON.stringify(message)
      for (const fragment of ['Ahmed', 'Camry', 'ABC 1234', 'INV-2026', '1,840', '0551234567', 'push-a@test.sa']) {
        expect(wire).not.toContain(fragment)
      }
      expect(message.data).toEqual({ notificationId: id, category: 'invoice' })
      expect([PUSH_TEMPLATES.invoice.ar.title, PUSH_TEMPLATES.invoice.en.title]).toContain(message.title)
    }
  })

  it('sends in the device’s own language', async () => {
    mock.outbox.length = 0
    await req('POST', '/notifications/events', await tokenFor('test', SYSTEM), event({ recipientUserIds: [ADVISOR_A] }))
    const android = mock.outbox.find((m) => m.platform === 'android')
    const ios = mock.outbox.find((m) => m.platform === 'ios')
    expect(android?.title).toBe(PUSH_TEMPLATES.invoice.en.title)
    expect(ios?.title).toBe(PUSH_TEMPLATES.invoice.ar.title)
  })

  it('honours the recipient’s opt-out for the category — the inbox row is still written', async () => {
    mock.outbox.length = 0
    const res = await req(
      'POST',
      '/notifications/events',
      await tokenFor('test', SYSTEM),
      event({ category: 'job', recipientUserIds: [ADVISOR_A] }),
    )
    expect(res.statusCode).toBe(201)
    expect(res.json().push).toMatchObject({ recipients: 1, optedOut: 1, delivered: 0 })
    expect(mock.outbox).toHaveLength(0)
  })

  it('without an explicit list, reaches the org’s staff and never a customer', async () => {
    mock.outbox.length = 0
    const res = await req('POST', '/notifications/events', await tokenFor('test', SYSTEM), event({ recipientUserIds: undefined }))
    const push = res.json().push
    expect(push.unknownRecipients).toBe(0)
    expect(push.recipients).toBeGreaterThanOrEqual(3)
    /* Advisor A's two devices; the customer's registered device is not reached. */
    expect(push.delivered).toBe(2)
    expect(mock.outbox.every((m) => m.token !== 'fcm-token-customer-000000000000')).toBe(true)
  })

  it('removes a token the provider reports dead', async () => {
    const a = await tokenFor('advisor', ADVISOR_A)
    await req('POST', '/devices/push-token', a, { platform: 'android', token: 'invalid-token-000000000000' })
    expect((await req('GET', '/devices/push-tokens', a)).json().rows).toHaveLength(3)
    const res = await req('POST', '/notifications/events', await tokenFor('test', SYSTEM), event({ recipientUserIds: [ADVISOR_A] }))
    expect(res.json().push).toMatchObject({ delivered: 2, invalidTokensRemoved: 1 })
    expect((await req('GET', '/devices/push-tokens', a)).json().rows).toHaveLength(2)
  })

  it('unconfigured: the inbox row is written and every push is reported skipped, never delivered', async () => {
    const res = await call(bare, 'POST', '/notifications/events', await tokenFor('test', SYSTEM), event({ recipientUserIds: [ADVISOR_A] }))
    expect(res.statusCode).toBe(201)
    const push = res.json().push
    expect(push).toMatchObject({ transport: 'unconfigured', mock: false, delivered: 0, skippedUnconfigured: 2 })
    expect(push.requires).toEqual(expect.arrayContaining(['FCM_PROJECT_ID', 'APNS_KEY_ID']))
    const inbox = await req('GET', `/notifications/${res.json().notification._id}`, await tokenFor('advisor', ADVISOR_A))
    expect(inbox.statusCode).toBe(200)
  })

  it('a push-phase fault after the inbox row commits still returns the row, so a producer does not file it twice', async () => {
    const broken: PushTransport = {
      name: 'live',
      forPlatform() {
        throw new Error('push provider lookup failed')
      },
    }
    const result = await notify({ db: handle.db, push: broken }, systemPrincipal(SEED.orgId, SYSTEM), {
      category: 'invoice',
      severity: 'warning',
      title: 'Push-phase fault',
      message: 'PUSH-FAULT-1',
      recipientUserIds: [ADVISOR_A],
    })
    expect(result.notification.id).toBeTruthy()
    expect(result.push).toMatchObject({ recipients: 1, delivered: 0, failed: 1 })
    const inbox = await req('GET', `/notifications/${result.notification.id}`, await tokenFor('advisor', ADVISOR_A))
    expect(inbox.statusCode).toBe(200)
  })

  it('unregistering on sign-out stops the pushes', async () => {
    const a = await tokenFor('advisor', ADVISOR_A)
    const del = await req('DELETE', '/devices/push-token', a, { token: TOKEN_A })
    expect(del.json().removed).toBe(1)
    mock.outbox.length = 0
    await req('POST', '/notifications/events', await tokenFor('test', SYSTEM), event({ recipientUserIds: [ADVISOR_A] }))
    expect(mock.outbox.map((m) => m.platform)).toEqual(['ios'])
  })
})

describe('a phone that changes hands without signing out', () => {
  const SHARED = 'fcm-token-shared-counter-tablet-000000000'

  it('is claimed by the new user, and the previous user’s pushes stop reaching it', async () => {
    const a = await tokenFor('advisor', ADVISOR_A)
    const b = await tokenFor('advisor', ADVISOR_B)
    expect((await req('POST', '/devices/push-token', a, { platform: 'android', token: SHARED })).statusCode).toBe(201)
    const before = (await req('GET', '/devices/push-tokens', a)).json().rows.length

    /* A never signed out. B signs in on the same tablet. */
    const claim = await req('POST', '/devices/push-token', b, { platform: 'android', token: SHARED })
    expect(claim.statusCode).toBe(200)
    expect(claim.body).not.toContain(SHARED)

    expect((await req('GET', '/devices/push-tokens', a)).json().rows).toHaveLength(before - 1)
    /* The claim exposed nothing else of A's: B sees only the one device. */
    expect((await req('GET', '/devices/push-tokens', b)).json().rows).toHaveLength(1)

    mock.outbox.length = 0
    await req('POST', '/notifications/events', await tokenFor('test', SYSTEM), {
      category: 'stock',
      title: 'x',
      message: 'y',
      recipientUserIds: [ADVISOR_A],
    })
    expect(mock.outbox.some((m) => m.token === SHARED)).toBe(false)

    mock.outbox.length = 0
    await req('POST', '/notifications/events', await tokenFor('test', SYSTEM), {
      category: 'stock',
      title: 'x',
      message: 'y',
      recipientUserIds: [ADVISOR_B],
    })
    expect(mock.outbox.map((m) => m.token)).toEqual([SHARED])
  })

  it('holding the token lets a user claim the row only for themselves, never hand it to someone else', async () => {
    const attempt = withTenant(
      handle.db,
      { userId: ADVISOR_A, orgId: SEED.orgId, branchId: null, role: 'advisor', scope: 'own' },
      async (tx) => {
        await tx.execute(sql`select set_config('app.device_token', ${SHARED}, true)`)
        await tx
          .update(deviceTokens)
          .set({ userId: OWNER })
          .where(sql`${deviceTokens.token} = ${SHARED}`)
      },
    )
    const error = await attempt.then(
      () => null,
      (e: Error & { cause?: Error }) => e,
    )
    expect(error?.cause?.message ?? error?.message).toMatch(/row-level security/)
  })
})

describe('integration status', () => {
  it('reports push honestly on /diagnostics/integrations', async () => {
    const res = await call(bare, 'GET', '/diagnostics/integrations', await tokenFor('advisor', ADVISOR_A))
    const push = res.json().integrations.find((i: { id: string }) => i.id === 'push')
    expect(push).toMatchObject({ id: 'push', configured: false })
    expect(push.requires).toEqual(expect.arrayContaining(['FCM_PRIVATE_KEY', 'APNS_PRIVATE_KEY']))
  })

  it('live without a platform’s credentials leaves that platform unconfigured, not mocked', async () => {
    const config = loadIntegrationConfig({ PUSH_TRANSPORT: 'live', FCM_PROJECT_ID: 'p' })
    expect(config.fcmConfigured).toBe(false)
    expect(config.apnsConfigured).toBe(false)
    const transport = pushTransportFor(config)
    expect(transport.forPlatform('android').name).toBe('unconfigured')
    expect(transport.forPlatform('ios').name).toBe('unconfigured')
  })
})

describe('live adapters (no network)', () => {
  const payload = buildPushPayload('job', 'ar', '01JPUSHNOTIFICATION00001X')

  it('FCM v1: mints an OAuth token from the service account and posts to messages:send', async () => {
    const { privateKey, publicKey } = await generateKeyPair('RS256', { extractable: true })
    const pemKey = (await exportPKCS8(privateKey)).replace(/\n/g, '\\n')
    const calls: Array<{ url: string; body: string; headers: Record<string, string> }> = []
    const fetchImpl: FetchLike = async (url, init) => {
      calls.push({ url, body: init.body, headers: init.headers })
      if (url.includes('oauth2')) {
        return { status: 200, text: async () => JSON.stringify({ access_token: 'ya29.test', expires_in: 3600 }) }
      }
      return init.body.includes('dead-token')
        ? { status: 404, text: async () => '{"error":{"status":"NOT_FOUND","details":[{"errorCode":"UNREGISTERED"}]}}' }
        : { status: 200, text: async () => '{"name":"projects/p/messages/1"}' }
    }
    const fcm = createFcmProvider({ projectId: 'salis-test', clientEmail: 'push@salis-test.iam.gserviceaccount.com', privateKey: pemKey }, fetchImpl)

    const ok = await fcm.send({ token: 'good-token', locale: 'ar', ...payload })
    expect(ok).toEqual({ outcome: 'delivered', mock: false })

    const assertion = new URLSearchParams(calls[0]!.body).get('assertion')!
    const verified = await jwtVerify(assertion, await importSPKI(await exportSPKI(publicKey), 'RS256'))
    expect(verified.payload).toMatchObject({
      iss: 'push@salis-test.iam.gserviceaccount.com',
      aud: 'https://oauth2.googleapis.com/token',
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
    })
    expect(calls[1]!.url).toBe('https://fcm.googleapis.com/v1/projects/salis-test/messages:send')
    expect(calls[1]!.headers.authorization).toBe('Bearer ya29.test')
    expect(JSON.parse(calls[1]!.body)).toEqual({
      message: {
        token: 'good-token',
        notification: { title: payload.title, body: payload.body },
        data: payload.data,
        android: { priority: 'high' },
      },
    })

    const dead = await fcm.send({ token: 'dead-token', locale: 'ar', ...payload })
    expect(dead.outcome).toBe('invalid-token')
    /* The access token was cached: one auth call for two sends. */
    expect(calls.filter((c) => c.url.includes('oauth2'))).toHaveLength(1)
  })

  it('APNs: signs an ES256 provider token and posts over HTTP/2 with the bundle as topic', async () => {
    const { privateKey } = await generateKeyPair('ES256', { extractable: true })
    const pemKey = await exportPKCS8(privateKey)
    const posts: Array<{ origin: string; path: string; headers: Record<string, string>; body: string }> = []
    const post: Http2Post = async (origin, path, headers, body) => {
      posts.push({ origin, path, headers, body })
      if (path.includes('dead')) return { status: 410, body: '{"reason":"Unregistered"}' }
      if (path.includes('bad')) return { status: 400, body: '{"reason":"BadDeviceToken"}' }
      if (path.includes('busy')) return { status: 429, body: '{"reason":"TooManyRequests"}' }
      return { status: 200, body: '' }
    }
    const apns = createApnsProvider(
      { keyId: 'ABC123DEFG', teamId: 'TEAM123456', privateKey: pemKey, bundleId: 'com.salisauto.app', environment: 'sandbox' },
      post,
    )

    expect(await apns.send({ token: 'good', locale: 'ar', ...payload })).toEqual({ outcome: 'delivered', mock: false })
    const first = posts[0]!
    expect(first.origin).toBe('https://api.sandbox.push.apple.com')
    expect(first.path).toBe('/3/device/good')
    expect(first.headers).toMatchObject({ 'apns-topic': 'com.salisauto.app', 'apns-push-type': 'alert', 'apns-priority': '10' })
    const jwt = first.headers.authorization!.replace('bearer ', '')
    expect(decodeProtectedHeader(jwt)).toMatchObject({ alg: 'ES256', kid: 'ABC123DEFG' })
    expect(JSON.parse(first.body)).toEqual({
      aps: { alert: { title: payload.title, body: payload.body }, sound: 'default' },
      ...payload.data,
    })

    expect((await apns.send({ token: 'dead', locale: 'ar', ...payload })).outcome).toBe('invalid-token')
    expect((await apns.send({ token: 'bad', locale: 'ar', ...payload })).outcome).toBe('invalid-token')
    expect((await apns.send({ token: 'busy', locale: 'ar', ...payload })).outcome).toBe('failed')
  })
})
