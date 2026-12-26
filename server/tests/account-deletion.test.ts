/** Account deletion — `POST /auth/delete-account` (App Store 5.1.1(v), Google
 *  Play account-deletion policy).
 *
 *  What is proved: the password is re-checked; on success the account cannot
 *  sign in or refresh, its sessions, push devices and preferences are gone,
 *  its name and email are overwritten rather than flagged, the audit entry
 *  records the deletion without re-recording what was erased, the workshop's
 *  own customer record survives, and the last owner of an organization is
 *  refused rather than orphaning the tenant. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import { buildApp } from '../src/app'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { auditLog, customerPinDevices, customerPins, customers, userSessions, users } from '../src/db/schema'
import { systemPrincipal } from '../src/db/tenant'
import type { Env } from '../src/env'
import { createMockPushTransport } from '../src/notifications/push'
import { resetDatabase, SEED } from './harness'

const PASSWORD = 'correct-horse-battery-staple'

let app: FastifyInstance
let handle: DbHandle
let env: Env
const ids = new Map<RoleId, string>()
const emails = new Map<RoleId, string>()

function call(method: 'GET' | 'POST', url: string, body?: unknown, token?: string) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

async function signIn(role: RoleId) {
  const res = await call('POST', '/auth/login', { email: emails.get(role), password: PASSWORD })
  expect(res.statusCode).toBe(200)
  return res.json() as { accessToken: string; refreshToken: string }
}

async function userRow(id: string) {
  const [row] = await withAuthPlane(handle.db, (tx) => tx.select().from(users).where(eq(users.id, id)))
  return row
}

beforeAll(async () => {
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  app = await buildApp({ db: handle.db, env, pushTransport: createMockPushTransport() })
  await app.ready()

  const rows = await withAuthPlane(handle.db, (tx) =>
    tx
      .select({ id: users.id, email: users.email, role: users.role })
      .from(users)
      .where(eq(users.orgId, SEED.orgId)),
  )
  for (const row of rows) {
    ids.set(row.role as RoleId, row.id)
    emails.set(row.role as RoleId, row.email)
  }
  const admin = systemPrincipal(SEED.orgId, SEED.systemUserId)
  for (const role of ['owner', 'advisor', 'manager', 'customer'] as RoleId[]) {
    await app.auth.service.setPassword(admin, { userId: ids.get(role) as string }, PASSWORD, {})
  }
})

afterAll(async () => {
  await app?.close()
  await handle?.close()
})

describe('POST /auth/delete-account', () => {
  it('requires a signed-in caller', async () => {
    const res = await call('POST', '/auth/delete-account', { password: PASSWORD })
    expect(res.statusCode).toBe(401)
  })

  it('refuses a wrong password and leaves the account untouched', async () => {
    const { accessToken } = await signIn('manager')
    const res = await call('POST', '/auth/delete-account', { password: 'not-the-password' }, accessToken)
    expect(res.statusCode).toBe(400)
    expect(res.json().error).toMatchObject({ code: 'invalid_credentials', field: 'password' })
    expect((await userRow(ids.get('manager') as string))?.status).toBe('active')
    await signIn('manager')
  })

  it('deletes a staff account: no sign-in, no refresh, no devices, name and email overwritten', async () => {
    const advisor = ids.get('advisor') as string
    const { accessToken, refreshToken } = await signIn('advisor')
    const device = await call(
      'POST',
      '/devices/push-token',
      { platform: 'android', token: 'fcm-token-advisor-deletion-0000000' },
      accessToken,
    )
    expect(device.statusCode).toBe(201)

    const res = await call('POST', '/auth/delete-account', { password: PASSWORD }, accessToken)
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ deleted: true, devicesRemoved: 1 })
    expect(res.json().sessionsRevoked).toBeGreaterThanOrEqual(1)

    const login = await call('POST', '/auth/login', { email: emails.get('advisor'), password: PASSWORD })
    expect(login.statusCode).toBe(401)
    const refresh = await call('POST', '/auth/refresh', { refreshToken })
    expect(refresh.statusCode).toBe(401)
    /* The access token outlives the account by at most its own lifetime, and
     * even then `/auth/me` finds no one. */
    const me = await call('GET', '/auth/me', undefined, accessToken)
    expect(me.json().user).toBeNull()

    const row = await userRow(advisor)
    expect(row).toMatchObject({ status: 'deleted', name: 'Deleted user', passwordHash: null, nameAr: null })
    expect(row?.email).toBe(`deleted+${advisor.toLowerCase()}@deleted.invalid`)
    expect(row?.deletedAt).toBeInstanceOf(Date)

    /* r_user hides device rows from every application principal but their
     * owner, so look through the admin connection (the migration role), which
     * is the only honest vantage point for "none are left". */
    const admin = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 1)
    try {
      const left = await admin.db.execute(sql`select count(*)::int as n from device_tokens where user_id = ${advisor}`)
      expect((left as unknown as Array<{ n: number }>)[0]?.n).toBe(0)
    } finally {
      await admin.close()
    }
    const live = await withAuthPlane(handle.db, (tx) =>
      tx
        .select()
        .from(userSessions)
        .where(and(eq(userSessions.userId, advisor), sql`${userSessions.revokedAt} is null`)),
    )
    expect(live).toHaveLength(0)
  })

  it('audits the deletion without re-recording the erased name or email', async () => {
    const advisor = ids.get('advisor') as string
    const [entry] = await withAuthPlane(handle.db, (tx) =>
      tx
        .select()
        .from(auditLog)
        .where(and(eq(auditLog.entityId, advisor), eq(auditLog.action, 'delete'))),
    )
    expect(entry?.after).toMatchObject({ event: 'account_deleted', devicesRemoved: 1 })
    const wire = JSON.stringify(entry)
    expect(wire).not.toContain(emails.get('advisor') as string)
    expect(wire).not.toContain('Noura')
  })

  it('frees the address to register again', async () => {
    const row = await userRow(ids.get('advisor') as string)
    expect(row?.email).not.toBe(emails.get('advisor'))
  })

  it('refuses the only owner of an organization, and says what to do', async () => {
    /* The seed's system account is an owner too; demote it so the demo owner
     * really is the last one. */
    await withAuthPlane(handle.db, (tx) =>
      tx.update(users).set({ role: 'manager' }).where(eq(users.id, SEED.systemUserId)),
    )
    const { accessToken } = await signIn('owner')
    const res = await call('POST', '/auth/delete-account', { password: PASSWORD }, accessToken)
    expect(res.statusCode).toBe(409)
    expect(res.json().error.message).toMatch(/another user an owner/)
    expect((await userRow(ids.get('owner') as string))?.status).toBe('active')
  })

  it('allows an owner to leave once another owner exists', async () => {
    await withAuthPlane(handle.db, (tx) =>
      tx.update(users).set({ role: 'owner' }).where(eq(users.id, ids.get('manager') as string)),
    )
    const { accessToken } = await signIn('owner')
    const res = await call('POST', '/auth/delete-account', { password: PASSWORD }, accessToken)
    expect(res.statusCode).toBe(200)
  })

  it('deletes a customer portal account and keeps the workshop’s customer record', async () => {
    const id = ids.get('customer') as string
    const before = await userRow(id)
    const { accessToken } = await signIn('customer')
    const res = await call('POST', '/auth/delete-account', { password: PASSWORD }, accessToken)
    expect(res.statusCode).toBe(200)
    expect(res.json().deleted).toBe(true)

    const after = await userRow(id)
    expect(after).toMatchObject({ status: 'deleted', customerId: null })
    if (before?.customerId) {
      const [record] = await withAuthPlane(handle.db, (tx) =>
        tx.select().from(customers).where(eq(customers.id, before.customerId as string)),
      )
      expect(record).toBeDefined()
    }
  })

  it('erases a customer’s mobile number, PIN and trusted devices, and nobody else’s', async () => {
    const id = ids.get('customer') as string
    const other = ids.get('frontdesk') as string
    const phone = '+966500009911'
    const customerId = (
      await withAuthPlane(handle.db, (tx) => tx.select({ id: customers.id }).from(customers).where(eq(customers.orgId, SEED.orgId)).limit(1))
    )[0]?.id as string
    /* The previous test deleted this account; bring it back as a customer who
     * signs in with a PIN on two devices. A second account holds the same
     * kinds of row, to show the deletion stops at the caller's own. */
    await withAuthPlane(handle.db, async (tx) => {
      await tx
        .update(users)
        .set({ status: 'active', deletedAt: null, email: emails.get('customer') as string, customerId, phone })
        .where(eq(users.id, id))
      await tx.update(users).set({ phone: '+966500009922' }).where(eq(users.id, other))
      const base = { orgId: SEED.orgId }
      await tx.insert(customerPins).values([
        { ...base, id: ulid(), userId: id, customerId, pinHash: `$argon2id$${'a'.repeat(40)}` },
        { ...base, id: ulid(), userId: other, customerId, pinHash: `$argon2id$${'b'.repeat(40)}` },
      ])
      const expiresAt = new Date(Date.now() + 86_400_000)
      await tx.insert(customerPinDevices).values([
        { ...base, id: ulid(), userId: id, tokenHash: 'a'.repeat(64), expiresAt },
        { ...base, id: ulid(), userId: id, tokenHash: 'b'.repeat(64), expiresAt, revokedAt: new Date() },
        { ...base, id: ulid(), userId: other, tokenHash: 'c'.repeat(64), expiresAt },
      ])
    })
    await app.auth.service.setPassword(systemPrincipal(SEED.orgId, SEED.systemUserId), { userId: id }, PASSWORD, {})

    const { accessToken } = await signIn('customer')
    const refused = await call('POST', '/auth/delete-account', { password: 'not-the-password' }, accessToken)
    expect(refused.statusCode).toBe(400)
    expect((await userRow(id))?.phone).toBe(phone)

    const res = await call('POST', '/auth/delete-account', { password: PASSWORD }, accessToken)
    expect(res.statusCode).toBe(200)
    expect((await userRow(id))?.phone).toBeNull()
    expect((await userRow(other))?.phone).toBe('+966500009922')

    const admin = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 1)
    try {
      const count = async (table: 'customer_pins' | 'customer_pin_devices', userId: string) =>
        (
          (await admin.db.execute(
            sql`select count(*)::int as n from ${sql.identifier(table)} where user_id = ${userId}`,
          )) as unknown as Array<{ n: number }>
        )[0]?.n
      expect(await count('customer_pins', id)).toBe(0)
      expect(await count('customer_pin_devices', id)).toBe(0)
      expect(await count('customer_pins', other)).toBe(1)
      expect(await count('customer_pin_devices', other)).toBe(1)
    } finally {
      await admin.close()
    }

    const entries = await withAuthPlane(handle.db, (tx) =>
      tx.select().from(auditLog).where(and(eq(auditLog.entityId, id), eq(auditLog.action, 'delete'))),
    )
    expect(entries.length).toBeGreaterThan(0)
    expect(JSON.stringify(entries)).not.toContain(phone)

    /* The workshop's own record is the workshop's, number included. */
    const [record] = await withAuthPlane(handle.db, (tx) => tx.select().from(customers).where(eq(customers.id, customerId)))
    expect(record?.phone).toBeTruthy()
  })

  it('serialises two owners deleting at once: one goes, the other is refused as the last owner', async () => {
    /* Exactly two active owners. */
    const a = ids.get('qc') as string
    const b = ids.get('hr') as string
    await withAuthPlane(handle.db, async (tx) => {
      await tx
        .update(users)
        .set({ role: 'manager' })
        .where(and(eq(users.orgId, SEED.orgId), eq(users.role, 'owner'), eq(users.status, 'active')))
      await tx.update(users).set({ role: 'owner' }).where(sql`${users.id} in (${a}, ${b})`)
    })
    const admin = systemPrincipal(SEED.orgId, SEED.systemUserId)
    for (const id of [a, b]) await app.auth.service.setPassword(admin, { userId: id }, PASSWORD, {})
    const tokens = await Promise.all(
      (['qc', 'hr'] as RoleId[]).map(async (role) => {
        const res = await call('POST', '/auth/login', { email: emails.get(role), password: PASSWORD })
        expect(res.statusCode, res.body).toBe(200)
        return (res.json() as { accessToken: string }).accessToken
      }),
    )

    /* Hold `device_tokens` — the first write after the owner check — so both
     * deletions are parked *past* the check before either can commit. Without
     * serialisation both have already counted the other as active by then;
     * with it, the second is parked on the lock instead, before counting. */
    const holder = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 1)
    let release!: () => void
    const released = new Promise<void>((resolve) => (release = resolve))
    let locked!: () => void
    const isLocked = new Promise<void>((resolve) => (locked = resolve))
    const holding = holder.db.transaction(async (tx) => {
      await tx.execute(sql`lock table device_tokens in share mode`)
      locked()
      await released
    })
    try {
      await isLocked
      const both = Promise.all(tokens.map((token) => call('POST', '/auth/delete-account', { password: PASSWORD }, token)))
      /* Wait until both requests are blocked in PostgreSQL (one on the table,
       * the other on the table or the advisory lock). */
      const deadline = Date.now() + 15_000
      for (;;) {
        const [row] = (await handle.db.execute(
          sql`select count(*)::int as n from pg_stat_activity
              where datname = current_database() and wait_event_type = 'Lock' and pid <> pg_backend_pid()`,
        )) as unknown as Array<{ n: number }>
        if ((row?.n ?? 0) >= 2 || Date.now() > deadline) break
        await new Promise((resolve) => setTimeout(resolve, 25))
      }
      release()
      await holding
      const results = await both
      const codes = results.map((res) => res.statusCode).sort()
      expect(codes, results.map((res) => res.body).join(' | ')).toEqual([200, 409])
      const refused = results.find((res) => res.statusCode === 409)
      expect(refused?.json().error.message).toMatch(/another user an owner/)
    } finally {
      release()
      await holding.catch(() => undefined)
      await holder.close()
    }

    const owners = await withAuthPlane(handle.db, (tx) =>
      tx
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.orgId, SEED.orgId), eq(users.role, 'owner'), eq(users.status, 'active'))),
    )
    expect(owners).toHaveLength(1) // never zero
  })
})
