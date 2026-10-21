/** OC-05: a forced password change after an administrative reset (T13), and the
 *  new-device sign-in alert (T22) — both against a real PostgreSQL and through
 *  HTTP, because both are properties of the endpoints rather than of a function.
 *
 *  What is worth pinning here, and why each assertion exists rather than being
 *  implied by the one before it:
 *
 *  - A reset makes login **succeed** and everything else fail. Either half
 *    alone is a bug: a refused login locks the account out for good, and an
 *    unrestricted session makes the flag decoration.
 *  - The way out works, and the flag does not come back on the next sign-in.
 *  - The alert fires once per device, not once per sign-in, and a changed
 *    browser on the same machine counts as a new device — that is the point of
 *    hashing the user-agent family into the fingerprint.
 *  - An unconfigured email provider still produces the audit row, with
 *    `emailed: false`. A row that claimed otherwise would be worse than none.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { memoryAlerts, unconfiguredAlerts, type MemoryAlerts } from '../src/auth/alerts'
import { withAuthPlane } from '../src/auth/context'
import { DEVICE_COOKIE, familyOf } from '../src/auth/devices'
import { createDb, type DbHandle } from '../src/db/client'
import { auditLog, userLoginDevices, users } from '../src/db/schema'
import { systemPrincipal, withTenant, type Principal } from '../src/db/tenant'
import type { Env } from '../src/env'
import { resetDatabase, SEED } from './harness'

const PASSWORD = 'correct-horse-battery-staple'
const NEXT_PASSWORD = 'a-second-perfectly-fine-password'

/** Two agent strings whose *families* differ, so they fingerprint apart, and a
 *  third that differs only in version, so it must fingerprint the same. */
const CHROME_ANDROID =
  'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'
const CHROME_ANDROID_NEWER =
  'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.81 Mobile Safari/537.36'
const FIREFOX_WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0'
const SAFARI_IOS =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'

const OWNER_EMAIL = 'owner@salisauto.sa'

let app: FastifyInstance
let handle: DbHandle
let env: Env
let alerts: MemoryAlerts
let ownerId: string
let staffId: string
let staffEmail: string

interface Call {
  token?: string
  userAgent?: string
  /** The `salis_did` value to present. Omitted: the request carries no cookie,
   *  exactly as a browser's first ever visit does. */
  deviceId?: string
}

function request(method: 'GET' | 'POST' | 'PATCH', url: string, body: unknown, call: Call = {}) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(call.token ? { authorization: `Bearer ${call.token}` } : {}),
      ...(call.userAgent ? { 'user-agent': call.userAgent } : {}),
      ...(call.deviceId ? { cookie: `${DEVICE_COOKIE}=${call.deviceId}` } : {}),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

const post = (url: string, body: unknown, call: Call = {}) => request('POST', url, body ?? {}, call)
const get = (url: string, call: Call = {}) => request('GET', url, undefined, call)
const patch = (url: string, body: unknown, call: Call = {}) => request('PATCH', url, body ?? {}, call)

function login(email: string, password: string, call: Call = {}) {
  return post('/auth/login', { email, password }, call)
}

/** The `salis_did` a response set, or undefined when it set none. */
function deviceCookieOf(response: Awaited<ReturnType<typeof login>>): string | undefined {
  const raw = response.headers['set-cookie']
  const all = Array.isArray(raw) ? raw : raw ? [String(raw)] : []
  const header = all.find((line) => line.startsWith(`${DEVICE_COOKIE}=`))
  return header?.slice(DEVICE_COOKIE.length + 1).split(';')[0]
}

async function newDeviceAuditRows(userId: string) {
  return withAuthPlane(handle.db, (tx) =>
    tx
      .select({ after: auditLog.after, actorId: auditLog.actorId })
      .from(auditLog)
      .where(
        and(
          eq(auditLog.entity, 'session'),
          eq(auditLog.actorId, userId),
          sql`${auditLog.after}->>'event' = 'new_device'`,
        ),
      ),
  )
}

/** The device rows of one account, read **as that account**.
 *
 *  `withAuthPlane` cannot see them and that is the design: `r_user`
 *  (`drizzle/0103`) applies to every scope including platform, and
 *  `app.user_id` is unset on the authentication plane, so the predicate
 *  matches nothing. The suite reads them the only way anything can — under the
 *  owning principal — which is itself the policy being exercised. */
function principalFor(userId: string): Principal {
  return { userId, orgId: SEED.orgId, branchId: null, role: 'advisor', scope: 'own' }
}

async function deviceRowsOf(userId: string) {
  return withTenant(handle.db, principalFor(userId), (tx) =>
    tx
      .select({
        id: userLoginDevices.id,
        label: userLoginDevices.label,
        count: userLoginDevices.loginCount,
      })
      .from(userLoginDevices)
      .where(eq(userLoginDevices.userId, userId)),
  )
}

async function mustChangeFlagOf(userId: string): Promise<boolean> {
  const [row] = await withAuthPlane(handle.db, (tx) =>
    tx.select({ flag: users.mustChangePassword }).from(users).where(eq(users.id, userId)).limit(1),
  )
  return row?.flag === true
}

beforeAll(async () => {
  /* The per-route budgets have their own test in auth.test.ts; this suite signs
   * in dozens of times and would otherwise spend its run being rate limited. */
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  alerts = memoryAlerts()
  app = await buildApp({ db: handle.db, env, securityAlerts: alerts })
  await app.ready()

  /* By email and org, not by role: the seed carries a `system@salisauto.sa`
   * owner and a second organization with an owner of its own, so
   * `find(role === 'owner')` is not deterministic. */
  const rows = await withAuthPlane(handle.db, (tx) =>
    tx
      .select({ id: users.id, email: users.email, role: users.role })
      .from(users)
      .where(eq(users.orgId, SEED.orgId)),
  )
  ownerId = rows.find((row) => row.email === OWNER_EMAIL)?.id as string
  const staff = rows.find((row) => row.email === 'advisor@salisauto.sa')
  staffId = staff?.id as string
  staffEmail = staff?.email as string
  expect(ownerId).toBeTypeOf('string')
  expect(staffId).toBeTypeOf('string')

  /* The seed ships no password hashes — a seeded credential in a repository is
   * a credential in a repository. Both accounts get one the way administrative
   * provisioning does, which deliberately does *not* force a change. */
  const admin = systemPrincipal(SEED.orgId, SEED.systemUserId)
  await app.auth.service.setPassword(admin, { userId: ownerId }, PASSWORD, {})
  await app.auth.service.setPassword(admin, { userId: staffId }, PASSWORD, {})
})

afterAll(async () => {
  await app?.close()
  await handle?.close()
})

beforeEach(() => {
  alerts.clear()
})

async function ownerToken(): Promise<string> {
  const response = await login(OWNER_EMAIL, PASSWORD, { deviceId: 'owner-fixed-device-id-0001' })
  expect(response.statusCode, response.body).toBe(200)
  return response.json().accessToken as string
}

/** Puts the advisor back to a known password with the flag off, so each test
 *  below starts from the same place whatever the previous one did. */
async function resetStaffFixture(): Promise<void> {
  const admin = systemPrincipal(SEED.orgId, SEED.systemUserId)
  await app.auth.service.setPassword(admin, { userId: staffId }, PASSWORD, {})
}

describe('T13 — an administrative reset forces a password change', () => {
  beforeEach(resetStaffFixture)

  it('hands the administrator a one-time password and sets the flag', async () => {
    const response = await post(`/admin/staff/${staffId}/reset-password`, {}, { token: await ownerToken() })
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json()
    expect(body.temporaryPassword).toBeTypeOf('string')
    expect(body.temporaryPassword.length).toBeGreaterThanOrEqual(12)
    expect(body.mustChangePassword).toBe(true)
    expect(await mustChangeFlagOf(staffId)).toBe(true)
  })

  it('records the reset without putting the password in the audit payload', async () => {
    const reset = await post(`/admin/staff/${staffId}/reset-password`, {}, { token: await ownerToken() })
    const temporary = reset.json().temporaryPassword as string

    const rows = await withAuthPlane(handle.db, (tx) =>
      tx
        .select({ after: auditLog.after })
        .from(auditLog)
        .where(
          and(eq(auditLog.entity, 'user'), sql`${auditLog.after}->>'event' = 'password_reset_by_admin'`),
        ),
    )
    expect(rows.length).toBeGreaterThan(0)
    const payloads = JSON.stringify(rows.map((row) => row.after))
    expect(payloads).toContain('password_reset_by_admin')
    /* The one assertion this test exists for: the credential is in the HTTP
     * response and in no durable record. */
    expect(payloads).not.toContain(temporary)
  })

  it('lets the reset account sign in, and refuses every route but the way out', async () => {
    const reset = await post(`/admin/staff/${staffId}/reset-password`, {}, { token: await ownerToken() })
    const temporary = reset.json().temporaryPassword as string

    const signIn = await login(staffEmail, temporary, { deviceId: 'advisor-device-id-000001' })
    expect(signIn.statusCode, signIn.body).toBe(200)
    const token = signIn.json().accessToken as string
    /* The client is told, so it can land on the change-password screen rather
     * than discovering the flag by collecting a 403 from the first route it
     * tries. */
    expect(signIn.json().user.mustChangePassword).toBe(true)

    const refused = await get('/customers', { token })
    expect(refused.statusCode).toBe(403)
    expect(refused.json().error.code).toBe('password_change_required')

    /* A read is refused too: the credential is shared, and a shared credential
     * reading the customer list *is* the disclosure. */
    const refusedWrite = await post('/customers', { name: 'Should Not Exist' }, { token })
    expect(refusedWrite.statusCode).toBe(403)
    expect(refusedWrite.json().error.code).toBe('password_change_required')

    /* The two the flag must not close, or the account can never escape it. */
    expect((await get('/auth/me', { token })).statusCode).toBe(200)
    const out = await post(
      '/auth/change-password',
      { currentPassword: temporary, newPassword: NEXT_PASSWORD },
      { token },
    )
    expect(out.statusCode, out.body).toBe(200)
  })

  it('refuses to let such a session rename the account', async () => {
    const reset = await post(`/admin/staff/${staffId}/reset-password`, {}, { token: await ownerToken() })
    const temporary = reset.json().temporaryPassword as string
    const signIn = await login(staffEmail, temporary, { deviceId: 'advisor-device-id-000001' })
    const token = signIn.json().accessToken as string

    /* `/auth/me` is a GET that reads and a PATCH that renames, so the gate is
     * keyed on the method too: a credential two people hold may read who it is
     * and change nothing else. */
    expect((await get('/auth/me', { token })).statusCode).toBe(200)
    const renamed = await patch('/auth/me', { name: 'Someone Else Entirely' }, { token })
    expect(renamed.statusCode).toBe(403)
    expect(renamed.json().error.code).toBe('password_change_required')
  })

  it('clears the flag for good once the password is changed', async () => {
    const reset = await post(`/admin/staff/${staffId}/reset-password`, {}, { token: await ownerToken() })
    const temporary = reset.json().temporaryPassword as string
    const first = await login(staffEmail, temporary, { deviceId: 'advisor-device-id-000001' })
    await post(
      '/auth/change-password',
      { currentPassword: temporary, newPassword: NEXT_PASSWORD },
      { token: first.json().accessToken as string },
    )
    expect(await mustChangeFlagOf(staffId)).toBe(false)

    /* The second sign-in is an ordinary one: no flag on the user, and the
     * routes the first one could not reach are open. */
    const second = await login(staffEmail, NEXT_PASSWORD, { deviceId: 'advisor-device-id-000001' })
    expect(second.statusCode, second.body).toBe(200)
    expect(second.json().user.mustChangePassword).toBe(false)
    const allowed = await get('/customers', { token: second.json().accessToken as string })
    expect(allowed.statusCode, allowed.body).toBe(200)
  })

  it('kills the sessions the old password opened', async () => {
    const before = await login(staffEmail, PASSWORD, { deviceId: 'advisor-device-id-000001' })
    expect(before.statusCode).toBe(200)
    const refreshToken = before.json().refreshToken as string

    await post(`/admin/staff/${staffId}/reset-password`, {}, { token: await ownerToken() })

    /* The access token issued before the reset carries no flag and cannot be
     * revoked, which is why the *session* is: without this, its holder refreshes
     * it into a new unflagged token every fifteen minutes. */
    const refreshed = await post('/auth/refresh', { refreshToken })
    expect(refreshed.statusCode).toBe(401)
  })

  it('refuses to reset the caller’s own password, and says which state refused', async () => {
    const response = await post(`/admin/staff/${ownerId}/reset-password`, {}, { token: await ownerToken() })
    /* 409, not 403: the caller may reset passwords — the state of the world,
     * that this one is theirs, is what refuses. Their own password goes through
     * change-password, which proves the current one first. */
    expect(response.statusCode, response.body).toBe(409)
    expect(await mustChangeFlagOf(ownerId)).toBe(false)
  })

  it('answers 404 for a user this organization does not have', async () => {
    const response = await post('/admin/staff/01JZZZZZZZZZZZZZZZZZZZZZZZ/reset-password', {}, { token: await ownerToken() })
    expect(response.statusCode, response.body).toBe(404)
  })

  it('refuses a caller without the admin grant', async () => {
    await resetStaffFixture()
    const staff = await login(staffEmail, PASSWORD, { deviceId: 'advisor-device-id-000001' })
    const response = await post(
      `/admin/staff/${ownerId}/reset-password`,
      {},
      { token: staff.json().accessToken as string },
    )
    expect(response.statusCode, response.body).toBe(403)
    expect(response.json().error.code).toBe('forbidden')
    expect(await mustChangeFlagOf(ownerId)).toBe(false)
  })
})

describe('T22 — a sign-in from an unknown device alerts the account holder', () => {
  beforeEach(resetStaffFixture)

  it('sets a device correlator on the first sign-in and alerts once', async () => {
    const before = (await newDeviceAuditRows(staffId)).length
    /* An agent family no other test in this file uses, so the row this
     * assertion is about is the only one it can match. */
    const first = await login(staffEmail, PASSWORD, { userAgent: SAFARI_IOS })
    expect(first.statusCode, first.body).toBe(200)
    expect(deviceCookieOf(first)).toBeTypeOf('string')

    expect(alerts.sent).toHaveLength(1)
    expect(alerts.sent[0]?.email).toBe(staffEmail)
    expect(alerts.sent[0]?.deviceLabel).toBe('Safari on iOS')

    const rows = await newDeviceAuditRows(staffId)
    expect(rows.length).toBe(before + 1)
    const row = rows.find((r) => (r.after as { device?: string })?.device === 'Safari on iOS')
    expect(row?.after).toMatchObject({ event: 'new_device', emailed: true, device: 'Safari on iOS' })
  })

  it('stays quiet for a device it has already seen', async () => {
    const first = await login(staffEmail, PASSWORD, { userAgent: CHROME_ANDROID })
    const deviceId = deviceCookieOf(first) as string
    alerts.clear()

    const second = await login(staffEmail, PASSWORD, { userAgent: CHROME_ANDROID, deviceId })
    expect(second.statusCode).toBe(200)
    /* Already held, so nothing is re-issued — a cookie reset on every sign-in
     * would make every sign-in look new. */
    expect(deviceCookieOf(second)).toBeUndefined()
    expect(alerts.sent).toHaveLength(0)

    const rows = await deviceRowsOf(staffId)
    const row = rows.find((r) => r.label === 'Chrome on Android')
    /* One row, two sign-ins: the upsert counted the second rather than
     * inserting a duplicate that would have alerted again. */
    expect(row?.count).toBe(2)
  })

  it('does not alert again when only the browser version moved', async () => {
    const first = await login(staffEmail, PASSWORD, { userAgent: CHROME_ANDROID })
    const deviceId = deviceCookieOf(first) as string
    alerts.clear()

    /* An auto-update must not read as a new laptop, or the alert becomes noise
     * and noise is ignored. The family is what is hashed, not the version. */
    const second = await login(staffEmail, PASSWORD, { userAgent: CHROME_ANDROID_NEWER, deviceId })
    expect(second.statusCode).toBe(200)
    expect(alerts.sent).toHaveLength(0)
  })

  it('alerts when the same correlator arrives from a different browser family', async () => {
    const first = await login(staffEmail, PASSWORD, { userAgent: CHROME_ANDROID })
    const deviceId = deviceCookieOf(first) as string
    alerts.clear()

    const second = await login(staffEmail, PASSWORD, { userAgent: FIREFOX_WINDOWS, deviceId })
    expect(second.statusCode).toBe(200)
    expect(alerts.sent).toHaveLength(1)
    expect(alerts.sent[0]?.deviceLabel).toBe('Firefox on Windows')
  })

  it('keeps one account’s devices out of another’s', async () => {
    const shared = 'a-device-two-people-share-01'
    const staff = await login(staffEmail, PASSWORD, { userAgent: CHROME_ANDROID, deviceId: shared })
    expect(staff.statusCode).toBe(200)
    alerts.clear()

    /* The same physical machine, a different account: the owner has never
     * signed in from it, so the owner is alerted. The row is per (user,
     * device), not per device. */
    const owner = await login(OWNER_EMAIL, PASSWORD, { userAgent: CHROME_ANDROID, deviceId: shared })
    expect(owner.statusCode).toBe(200)
    expect(alerts.sent).toHaveLength(1)
    expect(alerts.sent[0]?.email).toBe(OWNER_EMAIL)
  })

  it('never lets the alert refuse a sign-in, and records that nobody was mailed', async () => {
    /* A second app on the same database, with the refusing sink an unconfigured
     * deployment gets. The sign-in must still succeed. */
    const bare = await buildApp({ db: handle.db, env, securityAlerts: unconfiguredAlerts })
    await bare.ready()
    try {
      const response = await bare.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        headers: { 'content-type': 'application/json', 'user-agent': FIREFOX_WINDOWS },
        payload: JSON.stringify({ email: staffEmail, password: PASSWORD }),
      })
      expect(response.statusCode, response.body).toBe(200)

      const rows = await newDeviceAuditRows(staffId)
      const unalerted = rows.filter((row) => (row.after as { emailed?: boolean })?.emailed === false)
      expect(unalerted.length).toBeGreaterThan(0)
      /* The reason is on the row, so "why did nobody get an email" is
       * answerable from the log rather than from guessing at the deployment. */
      expect(String((unalerted[0]?.after as { reason?: string })?.reason)).toContain('EMAIL_TRANSPORT')
    } finally {
      await bare.close()
    }
  })

  it('records nothing for a caller that carries no cookies', async () => {
    const before = await deviceRowsOf(staffId)
    /* A sign-in whose reply sets a correlator *is* recorded, so the only way to
     * have none is a client that discards it — which the service sees as
     * `deviceId` absent. Called below through the service to make that the
     * case the test is actually about. */
    const result = await app.auth.service.login(
      { email: staffEmail, password: PASSWORD },
      { userAgent: CHROME_ANDROID },
    )
    expect('tokens' in result).toBe(true)
    const after = await deviceRowsOf(staffId)
    /* Fingerprinting on the user agent alone would put every cookie-less
     * caller on one "device" and silence the alert for all of them. */
    expect(after.length).toBe(before.length)
    expect(alerts.sent).toHaveLength(0)
  })

  it('records nothing and alerts nobody for a sign-in that failed', async () => {
    const before = await deviceRowsOf(staffId)
    const refused = await login(staffEmail, 'not-the-right-password-at-all', {
      userAgent: FIREFOX_WINDOWS,
      deviceId: 'an-attackers-own-device-01',
    })
    expect(refused.statusCode).toBe(401)
    /* The device is recorded from `startSession`, which a failed sign-in never
     * reaches. It matters: otherwise anyone who knows an address could mail its
     * owner an alert per guess, from a fresh correlator each time, and the
     * throttle — which counts the guesses, not the alerts — would not stop it. */
    expect(alerts.sent).toHaveLength(0)
    expect(await deviceRowsOf(staffId)).toHaveLength(before.length)
  })

  it('keeps a sign-in history readable only by its own account', async () => {
    await login(staffEmail, PASSWORD, { userAgent: CHROME_ANDROID, deviceId: 'advisor-device-id-000001' })
    expect((await deviceRowsOf(staffId)).length).toBeGreaterThan(0)

    /* The owner is the widest tenant principal there is and still sees only
     * its own rows: `r_user` is RESTRICTIVE over every scope, not just the
     * narrow ones. An owner investigating an account reads the audit log,
     * which is the record built for being read by somebody else. */
    const asOwner = await withTenant(
      handle.db,
      { userId: ownerId, orgId: SEED.orgId, branchId: null, role: 'owner', scope: 'all' },
      (tx) => tx.select({ id: userLoginDevices.id, userId: userLoginDevices.userId }).from(userLoginDevices),
    )
    expect(asOwner.length).toBeGreaterThan(0)
    expect(asOwner.every((row) => row.userId === ownerId)).toBe(true)

    /* And the authentication plane, which can see every tenant, sees none
     * either — `app.user_id` is unset there, and NULL matches no row. */
    const onAuthPlane = await withAuthPlane(handle.db, (tx) =>
      tx.select({ id: userLoginDevices.id }).from(userLoginDevices),
    )
    expect(onAuthPlane).toHaveLength(0)
  })
})

describe('the device correlator and the refresh cookie coexist', () => {
  it('sets both on a first sign-in under the cookie refresh transport', async () => {
    /* Both are written with `reply.header('set-cookie', …)`, which Fastify
     * collects into an array rather than overwriting — but the two writers sit
     * in different functions, and a regression here would silently drop the
     * refresh cookie and end every session at the first refresh. */
    const previous = process.env.AUTH_REFRESH_TRANSPORT
    process.env.AUTH_REFRESH_TRANSPORT = 'cookie'
    try {
      const cookieApp = await buildApp({ db: handle.db, env, securityAlerts: memoryAlerts() })
      await cookieApp.ready()
      try {
        const response = await cookieApp.inject({
          method: 'POST',
          url: '/api/v1/auth/login',
          headers: { 'content-type': 'application/json', 'user-agent': SAFARI_IOS },
          payload: JSON.stringify({ email: staffEmail, password: PASSWORD }),
        })
        expect(response.statusCode, response.body).toBe(200)
        const raw = response.headers['set-cookie']
        const all = Array.isArray(raw) ? raw : [String(raw)]
        expect(all.some((line) => line.startsWith(`${DEVICE_COOKIE}=`))).toBe(true)
        expect(all.some((line) => line.startsWith('salis_rt='))).toBe(true)
        /* The correlator is not a credential, so it is not scoped to the auth
         * path the way the refresh token is — it has to be present wherever a
         * sign-in is attempted from. */
        const device = all.find((line) => line.startsWith(`${DEVICE_COOKIE}=`)) as string
        expect(device).toContain('Path=/;')
        expect(device).toContain('HttpOnly')
        expect(device).toContain('SameSite=Lax')
      } finally {
        await cookieApp.close()
      }
    } finally {
      if (previous === undefined) delete process.env.AUTH_REFRESH_TRANSPORT
      else process.env.AUTH_REFRESH_TRANSPORT = previous
    }
  })
})

describe('a deleted account leaves no sign-in history behind', () => {
  it('deletes the device rows with the account', async () => {
    /* A fresh account, because this one is about to be unusable. Created
     * directly so the suite's two fixtures survive. */
    const created = await post(
      '/admin/staff',
      { name: 'Temporary Hire', email: `devices-${Date.now()}@salisauto.sa`, role: 'parts', mode: 'direct' },
      { token: await ownerToken() },
    )
    expect(created.statusCode, created.body).toBe(201)
    const email = created.json().user.email as string
    const userId = created.json().user.id as string
    const temporary = created.json().temporaryPassword as string

    /* A temporary password an administrator issued carries the same flag an
     * explicit reset does, so the way out is the first thing this account does. */
    const first = await login(email, temporary, { userAgent: CHROME_ANDROID, deviceId: 'a-leaving-employee-01' })
    expect(first.json().user.mustChangePassword).toBe(true)
    await post(
      '/auth/change-password',
      { currentPassword: temporary, newPassword: NEXT_PASSWORD },
      { token: first.json().accessToken as string },
    )

    const second = await login(email, NEXT_PASSWORD, { userAgent: CHROME_ANDROID, deviceId: 'a-leaving-employee-01' })
    expect(second.statusCode, second.body).toBe(200)
    expect(await deviceRowsOf(userId)).not.toHaveLength(0)

    const deleted = await post(
      '/auth/delete-account',
      { password: NEXT_PASSWORD },
      { token: second.json().accessToken as string },
    )
    expect(deleted.statusCode, deleted.body).toBe(200)
    /* An account whose name and email have just been overwritten must not leave
     * behind a list of the devices the person used. */
    expect(await deviceRowsOf(userId)).toHaveLength(0)
  })
})

describe('familyOf — what counts as the same device', () => {
  it('names the browser and the platform, and drops every version', () => {
    expect(familyOf(CHROME_ANDROID)).toBe('Chrome on Android')
    expect(familyOf(CHROME_ANDROID_NEWER)).toBe('Chrome on Android')
    expect(familyOf(FIREFOX_WINDOWS)).toBe('Firefox on Windows')
  })

  it('prefers the most specific name, since Edge and Opera both claim Chrome', () => {
    expect(
      familyOf(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0',
      ),
    ).toBe('Edge on Windows')
    expect(
      familyOf(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36 OPR/105.0.0.0',
      ),
    ).toBe('Opera on macOS')
    expect(
      familyOf('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Safari/604.1'),
    ).toBe('Safari on iOS')
  })

  it('says so rather than guessing when it does not recognise the agent', () => {
    expect(familyOf('curl/8.5.0')).toBe('Unknown browser')
    expect(familyOf(null)).toBe('Unknown device')
    expect(familyOf('   ')).toBe('Unknown device')
  })
})
