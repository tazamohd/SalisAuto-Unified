/** A customer's PIN and passkey as alternatives to a texted code (owner
 *  request 2026-12-05).
 *
 *  What this pins:
 *    - PIN: set only with a fresh code bound to the account, and never a
 *      trivial one; signs one estimate at the total and version the customer
 *      saw; a wrong PIN is 422; five wrong tries lock it for fifteen minutes
 *      across every device, tries while locked are counted and audited, and
 *      the third lock revokes every device until the PIN is set again with a
 *      code; PIN sign-in needs a device token as well as the PIN; changing
 *      the PIN revokes old devices; staff (the owner included) read no row.
 *    - Passkey: a customer enrols one only with a fresh code (a session alone
 *      cannot), signs in with it (the existing username-less
 *      `/auth/biometric/*`), and signs an estimate against a challenge bound
 *      to that estimate, its version and total — a challenge for another
 *      estimate, a replayed one, an edited estimate and another customer's
 *      challenge are all refused (the last without spending it); WebAuthn
 *      unconfigured is a 503, not a fake success.
 *    - Sign-up: `/public/customers/verify-otp` may set the PIN and open the
 *      session in the same answer; without those flags it answers as before.
 *    - The repair gate passes with a `pin` and a `passkey` signature.
 *    - An erased account opens by none of them: not the PIN, not a texted code,
 *      and a session token already held stops working.
 *    - Staff use neither: `/sign-with-pin` and `/passkey-sign` are 403 to them.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { randomBytes } from 'node:crypto'
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { issueChallenge, memoryTransport, type MemoryTransport } from '../src/auth/otp'
import { loadAuthConfig } from '../src/auth/config'
import { withAuthPlane } from '../src/auth/context'
import { withTenant } from '../src/db/tenant'
import { portalLoginEraser } from '../src/retention/erasers'
import { stageGateFacts } from '../src/modules/stage-gates/stage-gates.service'
import { resetDatabase, SEED } from './harness'
import {
  ORIGIN,
  RP_ID,
  SoftAuthenticator,
  asOrg,
  cloneEstimate,
  isolatedJobCard,
  one,
  signatureState,
  tokenFor,
} from './signing-fixtures'

const LIVE_ENV: Record<string, string> = {
  WEBAUTHN_RP_ID: RP_ID,
  WEBAUTHN_ORIGIN: ORIGIN,
  LOGIN_RATE_LIMIT_PER_MINUTE: '10000',
  AUTH_RATE_LIMIT_PER_MINUTE: '10000',
}
const saved: Record<string, string | undefined> = {}

let handle: DbHandle
let env: Env
let app: FastifyInstance
let codes: MemoryTransport
const ahmed = { userId: '', customerId: '', phone: '' }
let fatimaCustomerId = ''
/** A customer login for Fatima, made here: the seed gives only Ahmed one. */
const FATIMA_USER = '01JEPINFAT1MAUSER000000001'
const ADVISOR = '01JEPINADV1S0R0000000001XX'
const PIN = '4826'
let deviceToken = ''
let phoneSeq = 600

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'

function call(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, bearer?: string, body?: unknown, userAgent?: string) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
      ...(userAgent ? { 'user-agent': userAgent } : {}),
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { payload: JSON.stringify(body) } : {}),
  })
}
const ahmedToken = () => tokenFor(env, 'customer', { sub: ahmed.userId, customerId: ahmed.customerId })
const fatimaToken = () => tokenFor(env, 'customer', { sub: FATIMA_USER, customerId: fatimaCustomerId })

/** Ahmed's PIN row as the auth plane sees it (RLS hides it from staff). */
async function pinRow() {
  const [row] = (await withAuthPlane(handle.db, (tx) =>
    tx.execute(sql`select failed_attempts, lock_count, locked_attempts, reset_required, locked_until
                     from customer_pins where user_id = ${ahmed.userId}`),
  )) as unknown as { failed_attempts: number; lock_count: number; locked_attempts: number; reset_required: boolean; locked_until: string | null }[]
  return row
}

/** Moves the fifteen minutes along: the lock ends now. */
async function expireLock() {
  await withAuthPlane(handle.db, (tx) =>
    tx.execute(sql`update customer_pins set locked_until = now() - interval '1 second' where user_id = ${ahmed.userId}`),
  )
}

async function pinEvents(): Promise<string[]> {
  const rows = (await asOrg(handle, SEED.orgId, (tx) =>
    tx.execute(sql`select after->>'event' as event from audit_log where entity = 'customer_pin' and actor_id = ${ahmed.userId} order by id`),
  )) as unknown as { event: string }[]
  return rows.map((row) => row.event)
}
const advisorToken = () => tokenFor(env, 'advisor', { sub: ADVISOR })

/** A fresh sign-in number for Ahmed, so a code request is not held by the
 *  previous test's resend cooldown on the old one. Written to `users.phone`
 *  — the verified sign-in number the credential-change code goes to — on the
 *  auth plane, the way sign-up's activation writes it; `customers.phone` is
 *  the workshop's editable contact field and plays no part. */
async function freshPhone(): Promise<string> {
  phoneSeq += 1
  const phone = `+966500000${phoneSeq}`
  await withAuthPlane(handle.db, (tx) => tx.execute(sql`update users set phone = ${phone} where id = ${ahmed.userId}`))
  ahmed.phone = phone
  return phone
}

/** A PIN-change code, answered: `{ challengeId, code }`. */
async function pinCode(bearer: string): Promise<{ challengeId: string; code: string }> {
  const phone = await freshPhone()
  const requested = await call('POST', '/auth/customer/pin/request-otp', bearer)
  expect(requested.statusCode, requested.body).toBe(202)
  return { challengeId: (requested.json() as { challengeId: string }).challengeId, code: codes.codeFor(phone) as string }
}

beforeAll(async () => {
  for (const [key, value] of Object.entries(LIVE_ENV)) {
    saved[key] = process.env[key]
    process.env[key] = value
  }
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  codes = memoryTransport()
  app = await buildApp({ db: handle.db, env, otpTransport: codes })
  await app.ready()
  await asOrg(handle, SEED.orgId, async (tx) => {
    const a = await one<{ id: string }>(tx, sql`select id from customers where name = 'Ahmed Al-Rashid' limit 1`)
    const f = await one<{ id: string }>(tx, sql`select id from customers where name = 'Fatima Al-Zahrani' limit 1`)
    const user = await one<{ id: string }>(tx, sql`select id from users where email = 'ahmed@example.sa' limit 1`)
    ahmed.customerId = a.id
    ahmed.userId = user.id
    fatimaCustomerId = f.id
    await tx.execute(sql`
      insert into users (id, org_id, branch_id, email, name, role, customer_id)
      values (${FATIMA_USER}, ${SEED.orgId}, ${SEED.mainBranchId}, 'fatima.pin@fixture.test', 'Fatima Al-Zahrani', 'customer', ${f.id})
    `)
  })
}, 120_000)

afterAll(async () => {
  await app?.close()
  await handle?.close()
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

/* ------------------------------------------------------------------ PIN */

describe('setting a PIN', () => {
  it('is for customers only', async () => {
    expect((await call('GET', '/auth/customer/pin', await advisorToken())).statusCode).toBe(403)
    expect((await call('POST', '/auth/customer/pin/request-otp', await advisorToken())).statusCode).toBe(403)
  })

  it('needs the fresh code: a wrong code and a missing challenge are refused, the right one sets it', async () => {
    const bearer = await ahmedToken()
    const { challengeId, code } = await pinCode(bearer)
    expect((await call('PUT', '/auth/customer/pin', bearer, { pin: PIN, code })).statusCode).toBe(400)
    const wrong = await call('PUT', '/auth/customer/pin', bearer, { pin: PIN, challengeId, code: code === '000000' ? '111111' : '000000' })
    expect(wrong.statusCode).toBe(401)
    expect((await call('GET', '/auth/customer/pin', bearer)).json()).toMatchObject({ hasPin: false })

    const set = await call('PUT', '/auth/customer/pin', bearer, { pin: PIN, challengeId, code })
    expect(set.statusCode, set.body).toBe(200)
    const device = set.json() as { deviceToken: string; deviceExpiresAt: string }
    expect(device.deviceToken.length).toBeGreaterThanOrEqual(40)
    deviceToken = device.deviceToken
    expect((await call('GET', '/auth/customer/pin', bearer)).json()).toEqual({
      hasPin: true,
      lockedUntil: null,
      resetRequired: false,
      trustedDevices: 1,
    })

    /* Stored as argon2id, never the digits — read on the auth plane, the
     * only context besides the account itself that RLS lets see the row. */
    const [stored] = (await withAuthPlane(handle.db, (tx) =>
      tx.execute(sql`select pin_hash from customer_pins where user_id = ${ahmed.userId}`),
    )) as unknown as { pin_hash: string }[]
    expect(stored?.pin_hash.startsWith('$argon2id$')).toBe(true)
    expect(stored?.pin_hash).not.toContain(PIN)
    /* An org-wide staff scope sees no row at all. */
    const asStaff = (await asOrg(handle, SEED.orgId, (tx) =>
      tx.execute(sql`select id from customer_pins where user_id = ${ahmed.userId}`),
    )) as unknown as unknown[]
    expect(asStaff).toHaveLength(0)
  })

  it('is invisible to staff — the owner included — in both tables', async () => {
    const staff = [
      { role: 'owner', scope: 'all' },
      { role: 'manager', scope: 'branch' },
      { role: 'advisor', scope: 'branch' },
    ] as const
    for (const { role, scope } of staff) {
      const principal = { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: SEED.mainBranchId, role, scope, customerId: null }
      const counts = await withTenant(handle.db, principal, async (tx) => {
        const pins = (await tx.execute(sql`select count(*)::int as n from customer_pins`)) as unknown as { n: number }[]
        const devices = (await tx.execute(sql`select count(*)::int as n from customer_pin_devices`)) as unknown as { n: number }[]
        return { pins: pins[0]?.n, devices: devices[0]?.n }
      })
      expect(counts, role).toEqual({ pins: 0, devices: 0 })
    }
    /* …while the rows do exist. */
    expect(await pinRow()).toBeDefined()
  })

  it('refuses a trivial PIN — one digit repeated or a plain run — before the code is spent', async () => {
    const bearer = await ahmedToken()
    const { challengeId, code } = await pinCode(bearer)
    for (const pin of ['1111', '000000', '1234', '4321', '123456', '987654', '0123']) {
      const refused = await call('PUT', '/auth/customer/pin', bearer, { pin, challengeId, code })
      expect(refused.statusCode, pin).toBe(400)
    }
    /* The code was not spent on a refused body: it still sets a real PIN. */
    const set = await call('PUT', '/auth/customer/pin', bearer, { pin: PIN, challengeId, code })
    expect(set.statusCode, set.body).toBe(200)
    deviceToken = (set.json() as { deviceToken: string }).deviceToken
  })

  it('refuses a PIN that is not 4–6 digits', async () => {
    const bearer = await ahmedToken()
    for (const pin of ['123', '1234567', 'abcd', '12 34']) {
      expect((await call('PUT', '/auth/customer/pin', bearer, { pin, challengeId: '01JE0000000000000000000000', code: '123456' })).statusCode).toBe(400)
    }
  })

  it('a PIN-change code cannot sign an estimate (the bindings differ)', async () => {
    const bearer = await ahmedToken()
    const { challengeId, code } = await pinCode(bearer)
    const estimate = await cloneEstimate(handle, ahmed.customerId)
    const signed = await call('POST', `/estimates/${estimate.id}/verify-approval-otp`, bearer, { challengeId, code })
    expect(signed.statusCode).toBe(410)
    expect((await signatureState(handle, estimate.id)).customer_signed_at).toBeNull()
  })
})

describe('signing an estimate with the PIN', () => {
  it('signs with the `_version` and `totalHalalas` the customer’s own estimate read returns', async () => {
    const bearer = await ahmedToken()
    const estimate = await cloneEstimate(handle, ahmed.customerId)
    const read = await call('GET', `/estimates/${estimate.code}`, bearer)
    expect(read.statusCode, read.body).toBe(200)
    const row = read.json() as { _version: number; totalHalalas: number; version?: unknown }
    /* The row metadata is underscore-prefixed (`present.ts` `meta`); there is no bare `version`. */
    expect(row._version).toBe(estimate.version)
    expect(row).not.toHaveProperty('version')
    const signed = await call('POST', `/estimates/${estimate.id}/sign-with-pin`, bearer, {
      pin: PIN,
      totalHalalas: row.totalHalalas,
      version: row._version,
    })
    expect(signed.statusCode, signed.body).toBe(200)
  })

  it('signs at the total the customer saw — channel pin, no challenge, status untouched', async () => {
    const jobId = await isolatedJobCard(handle)
    const estimate = await cloneEstimate(handle, ahmed.customerId, { jobCardId: jobId })
    const signed = await call('POST', `/estimates/${estimate.id}/sign-with-pin`, await ahmedToken(), { pin: PIN, totalHalalas: estimate.totalHalalas, version: estimate.version })
    expect(signed.statusCode, signed.body).toBe(200)
    expect(signed.json()).toMatchObject({ signed: true, channel: 'pin', challengeId: null, estimateStatus: 'sent' })
    const state = await signatureState(handle, estimate.id)
    expect(state.customer_signature_channel).toBe('pin')
    expect(state.customer_signature_challenge_id).toBeNull()
    expect(state.status).toBe('sent')
    expect(state.approved_by).toBeNull()

    await asOrg(handle, SEED.orgId, (tx) => tx.execute(sql`update estimates set status = 'approved' where id = ${estimate.id}`))
    expect((await asOrg(handle, SEED.orgId, (tx) => stageGateFacts(tx, jobId, 'estimate', 'repair'))).approvedAndSigned).toBe(true)
  })

  it('refuses a total or version that moved (409), no version (400), another customer’s estimate (404), a signed one (409) and staff (403)', async () => {
    const bearer = await ahmedToken()
    const estimate = await cloneEstimate(handle, ahmed.customerId)
    const moved = await call('POST', `/estimates/${estimate.id}/sign-with-pin`, bearer, { pin: PIN, totalHalalas: estimate.totalHalalas + 100, version: estimate.version })
    expect(moved.statusCode).toBe(409)
    const revised = await call('POST', `/estimates/${estimate.id}/sign-with-pin`, bearer, {
      pin: PIN,
      totalHalalas: estimate.totalHalalas,
      version: estimate.version + 1,
    })
    expect(revised.statusCode).toBe(409)
    expect((await call('POST', `/estimates/${estimate.id}/sign-with-pin`, bearer, { pin: PIN, totalHalalas: estimate.totalHalalas })).statusCode).toBe(400)
    expect((await signatureState(handle, estimate.id)).customer_signed_at).toBeNull()

    const theirs = await cloneEstimate(handle, fatimaCustomerId)
    expect((await call('POST', `/estimates/${theirs.id}/sign-with-pin`, bearer, { pin: PIN, totalHalalas: theirs.totalHalalas, version: theirs.version })).statusCode).toBe(404)

    expect((await call('POST', `/estimates/${estimate.id}/sign-with-pin`, bearer, { pin: PIN, totalHalalas: estimate.totalHalalas, version: estimate.version })).statusCode).toBe(200)
    expect((await call('POST', `/estimates/${estimate.id}/sign-with-pin`, bearer, { pin: PIN, totalHalalas: estimate.totalHalalas, version: estimate.version })).statusCode).toBe(409)

    const other = await cloneEstimate(handle, ahmed.customerId)
    expect((await call('POST', `/estimates/${other.id}/sign-with-pin`, await advisorToken(), { pin: PIN, totalHalalas: other.totalHalalas, version: other.version })).statusCode).toBe(403)
  })
})

describe('PIN sign-in', () => {
  it('needs the device token and the PIN together', async () => {
    const signedIn = await call('POST', '/auth/customer/pin/sign-in', undefined, { deviceToken, pin: PIN })
    expect(signedIn.statusCode, signedIn.body).toBe(200)
    const body = signedIn.json() as { accessToken: string; user: { role: string } }
    expect(body.accessToken).toBeTruthy()
    expect(body.user.role).toBe('customer')

    expect((await call('POST', '/auth/customer/pin/sign-in', undefined, { pin: PIN })).statusCode).toBe(400)
    const stranger = randomBytes(32).toString('base64url')
    expect((await call('POST', '/auth/customer/pin/sign-in', undefined, { deviceToken: stranger, pin: PIN })).statusCode).toBe(401)
    expect((await call('POST', '/auth/customer/pin/sign-in', undefined, { deviceToken, pin: '9999' })).statusCode).toBe(401)
    /* That wrong try counted; a right one resets the count. */
    expect((await call('POST', '/auth/customer/pin/sign-in', undefined, { deviceToken, pin: PIN })).statusCode).toBe(200)
  })

  it('trusts another device only with a fresh code', async () => {
    const bearer = await ahmedToken()
    const { challengeId, code } = await pinCode(bearer)
    const trusted = await call('POST', '/auth/customer/pin/devices', bearer, { challengeId, code })
    expect(trusted.statusCode, trusted.body).toBe(201)
    const second = (trusted.json() as { deviceToken: string }).deviceToken
    expect((await call('POST', '/auth/customer/pin/sign-in', undefined, { deviceToken: second, pin: PIN })).statusCode).toBe(200)
  })

  it('changing the PIN revokes every old device and trusts the one that changed it', async () => {
    const bearer = await ahmedToken()
    const { challengeId, code } = await pinCode(bearer)
    const changed = await call('PUT', '/auth/customer/pin', bearer, { pin: '135790', challengeId, code })
    expect(changed.statusCode, changed.body).toBe(200)
    const fresh = (changed.json() as { deviceToken: string }).deviceToken
    expect((await call('POST', '/auth/customer/pin/sign-in', undefined, { deviceToken, pin: '135790' })).statusCode).toBe(401)
    expect((await call('POST', '/auth/customer/pin/sign-in', undefined, { deviceToken: fresh, pin: PIN })).statusCode).toBe(401)
    expect((await call('POST', '/auth/customer/pin/sign-in', undefined, { deviceToken: fresh, pin: '135790' })).statusCode).toBe(200)
    deviceToken = fresh
  })
})

describe('the trusted-device list', () => {
  type Listed = { id: string; label: string; createdAt: string; lastUsedAt: string | null; expiresAt: string }
  const list = async (bearer: string) => {
    const response = await call('GET', '/auth/customer/pin/devices', bearer)
    expect(response.statusCode, response.body).toBe(200)
    return (response.json() as { devices: Listed[] }).devices
  }

  it('lists the caller’s own active devices — label, dates — and never the token or its digest', async () => {
    const bearer = await ahmedToken()
    const { challengeId, code } = await pinCode(bearer)
    const trusted = await call('POST', '/auth/customer/pin/devices', bearer, { challengeId, code }, IPHONE_SAFARI)
    expect(trusted.statusCode, trusted.body).toBe(201)
    const token = (trusted.json() as { deviceToken: string }).deviceToken
    expect((await call('POST', '/auth/customer/pin/sign-in', undefined, { deviceToken: token, pin: '135790' })).statusCode).toBe(200)

    const response = await call('GET', '/auth/customer/pin/devices', bearer)
    const devices = (response.json() as { devices: Listed[] }).devices
    expect(devices.length).toBeGreaterThanOrEqual(2)
    const newest = devices[0] as Listed
    expect(Object.keys(newest).sort()).toEqual(['createdAt', 'expiresAt', 'id', 'label', 'lastUsedAt'])
    expect(newest.label).toBe('Safari on iOS')
    expect(newest.lastUsedAt).not.toBeNull()
    expect(response.body).not.toContain(token)
    expect(response.body).not.toMatch(/[0-9a-f]{64}/)
  })

  it('revokes one of the caller’s own devices; that token then signs in to nothing', async () => {
    const bearer = await ahmedToken()
    const { challengeId, code } = await pinCode(bearer)
    const token = ((await call('POST', '/auth/customer/pin/devices', bearer, { challengeId, code })).json() as { deviceToken: string }).deviceToken
    const target = (await list(bearer))[0] as Listed

    expect((await call('DELETE', `/auth/customer/pin/devices/${target.id}`, bearer)).statusCode).toBe(204)
    expect((await list(bearer)).map((d) => d.id)).not.toContain(target.id)
    expect((await call('POST', '/auth/customer/pin/sign-in', undefined, { deviceToken: token, pin: '135790' })).statusCode).toBe(401)
    expect((await call('DELETE', `/auth/customer/pin/devices/${target.id}`, bearer)).statusCode).toBe(404)
    /* The current device is untouched. */
    expect((await call('POST', '/auth/customer/pin/sign-in', undefined, { deviceToken, pin: '135790' })).statusCode).toBe(200)
  })

  it('is the account’s own: another customer sees none and cannot revoke one (404); staff get 403', async () => {
    const mine = (await list(await ahmedToken()))[0] as Listed
    expect(await list(await fatimaToken())).toEqual([])
    expect((await call('DELETE', `/auth/customer/pin/devices/${mine.id}`, await fatimaToken())).statusCode).toBe(404)
    expect((await list(await ahmedToken())).map((d) => d.id)).toContain(mine.id)
    expect((await call('DELETE', '/auth/customer/pin/devices/not-a-ulid', await ahmedToken())).statusCode).toBe(404)
    expect((await call('GET', '/auth/customer/pin/devices', await advisorToken())).statusCode).toBe(403)
    expect((await call('DELETE', `/auth/customer/pin/devices/${mine.id}`, await advisorToken())).statusCode).toBe(403)
  })
})

describe('the PIN lockout', () => {
  it('locks after five wrong tries for fifteen minutes, refuses the right PIN while locked, and audits each failure', async () => {
    const bearer = await ahmedToken()
    const estimate = await cloneEstimate(handle, ahmed.customerId)
    const tryPin = (pin: string) =>
      call('POST', `/estimates/${estimate.id}/sign-with-pin`, bearer, { pin, totalHalalas: estimate.totalHalalas, version: estimate.version })

    for (const left of [4, 3, 2, 1]) {
      const wrong = await tryPin('0000')
      /* 422, not 401: the session is fine and must not be signed out. */
      expect(wrong.statusCode).toBe(422)
      expect(wrong.json()).toEqual({ signed: false, reason: 'wrong_pin', attemptsLeft: left })
    }
    const fifth = await tryPin('0000')
    expect(fifth.statusCode).toBe(429)
    expect(fifth.json()).toMatchObject({ signed: false, reason: 'locked' })
    expect(Number(fifth.headers['retry-after'])).toBeGreaterThan(14 * 60)

    const locked = await tryPin('135790')
    expect(locked.statusCode).toBe(429)
    expect((await signatureState(handle, estimate.id)).customer_signed_at).toBeNull()
    /* Sign-in is locked too: the count is the account's, not the route's. */
    expect((await call('POST', '/auth/customer/pin/sign-in', undefined, { deviceToken, pin: '135790' })).statusCode).toBe(429)

    const audit = (await asOrg(handle, SEED.orgId, (tx) =>
      tx.execute(sql`select after->>'event' as event from audit_log where entity = 'customer_pin' and actor_id = ${ahmed.userId}`),
    )) as unknown as { event: string }[]
    const events = audit.map((row) => row.event)
    expect(events.filter((e) => e === 'pin_failed').length).toBeGreaterThanOrEqual(4)
    expect(events).toContain('pin_locked')
  })

  it('holds across every device token, and counts and audits each try made while locked', async () => {
    const bearer = await ahmedToken()
    const before = (await pinRow())?.locked_attempts ?? 0
    /* A second device trusted with a fresh code is locked out all the same. */
    const { challengeId, code } = await pinCode(bearer)
    const trusted = await call('POST', '/auth/customer/pin/devices', bearer, { challengeId, code })
    expect(trusted.statusCode, trusted.body).toBe(201)
    const second = (trusted.json() as { deviceToken: string }).deviceToken
    expect((await call('POST', '/auth/customer/pin/sign-in', undefined, { deviceToken: second, pin: '135790' })).statusCode).toBe(429)
    expect((await call('POST', '/auth/customer/pin/sign-in', undefined, { deviceToken, pin: '135790' })).statusCode).toBe(429)

    const row = await pinRow()
    expect(row?.locked_attempts).toBe(before + 2)
    expect(row?.lock_count).toBe(1)
    expect((await pinEvents()).filter((e) => e === 'pin_attempt_while_locked').length).toBeGreaterThanOrEqual(2)
  })

  it('after the lock runs out: the right PIN works, and a wrong one starts a fresh count of five', async () => {
    await expireLock()
    const estimate = await cloneEstimate(handle, ahmed.customerId)
    const bearer = await ahmedToken()
    const wrong = await call('POST', `/estimates/${estimate.id}/sign-with-pin`, bearer, {
      pin: '0000',
      totalHalalas: estimate.totalHalalas,
      version: estimate.version,
    })
    expect(wrong.statusCode).toBe(422)
    expect(wrong.json()).toMatchObject({ reason: 'wrong_pin', attemptsLeft: 4 })
    expect((await call('POST', '/auth/customer/pin/sign-in', undefined, { deviceToken, pin: '135790' })).statusCode).toBe(200)
    expect((await pinRow())?.failed_attempts).toBe(0)
  })

  it('the third lock ends the PIN: devices revoked, every use refused, until it is set again with a code', async () => {
    const bearer = await ahmedToken()
    const estimate = await cloneEstimate(handle, ahmed.customerId)
    const tryPin = (pin: string) =>
      call('POST', `/estimates/${estimate.id}/sign-with-pin`, bearer, { pin, totalHalalas: estimate.totalHalalas, version: estimate.version })

    /* Second lock. */
    for (let i = 0; i < 4; i += 1) expect((await tryPin('0000')).statusCode).toBe(422)
    expect((await tryPin('0000')).statusCode).toBe(429)
    expect((await pinRow())?.lock_count).toBe(2)
    await expireLock()

    /* Third: the fifth wrong PIN answers reset_required, not a timed lock. */
    for (let i = 0; i < 4; i += 1) expect((await tryPin('0000')).statusCode).toBe(422)
    const third = await tryPin('0000')
    expect(third.statusCode).toBe(409)
    expect(third.json()).toEqual({ signed: false, reason: 'reset_required' })
    const row = await pinRow()
    expect(row).toMatchObject({ lock_count: 3, reset_required: true, locked_until: null })

    /* The right PIN does nothing now, on any path, and no time unlocks it. */
    expect((await tryPin('135790')).json()).toEqual({ signed: false, reason: 'reset_required' })
    expect((await call('POST', '/auth/customer/pin/sign-in', undefined, { deviceToken, pin: '135790' })).statusCode).toBe(401)
    const status = (await call('GET', '/auth/customer/pin', bearer)).json() as { resetRequired: boolean; trustedDevices: number }
    expect(status).toMatchObject({ resetRequired: true, trustedDevices: 0 })
    const trust = await pinCode(bearer)
    expect((await call('POST', '/auth/customer/pin/devices', bearer, trust)).statusCode).toBe(409)
    expect((await signatureState(handle, estimate.id)).customer_signed_at).toBeNull()
    expect(await pinEvents()).toEqual(expect.arrayContaining(['pin_reset_required', 'pin_attempt_reset_required']))

    /* Setting it again with a fresh code clears the escalation. */
    const reset = await pinCode(bearer)
    const set = await call('PUT', '/auth/customer/pin', bearer, { pin: '135790', ...reset })
    expect(set.statusCode, set.body).toBe(200)
    deviceToken = (set.json() as { deviceToken: string }).deviceToken
    expect(await pinRow()).toMatchObject({ lock_count: 0, locked_attempts: 0, reset_required: false, failed_attempts: 0 })
    expect((await tryPin('135790')).statusCode).toBe(200)
  })

  /* Last in this block: it leaves Ahmed without a PIN. */
  it('is removed by its owner alone, and takes every trusted device and signature with it', async () => {
    const bearer = await ahmedToken()
    expect((await call('DELETE', '/auth/customer/pin', await advisorToken())).statusCode).toBe(403)
    /* Fatima has none to remove, and Ahmed's is untouched by her asking. */
    expect((await call('DELETE', '/auth/customer/pin', await fatimaToken())).statusCode).toBe(404)
    expect((await call('POST', '/auth/customer/pin/sign-in', undefined, { deviceToken, pin: '135790' })).statusCode).toBe(200)

    expect((await call('DELETE', '/auth/customer/pin', bearer)).statusCode).toBe(204)
    expect((await call('GET', '/auth/customer/pin', bearer)).json()).toMatchObject({ hasPin: false, trustedDevices: 0 })
    expect((await call('POST', '/auth/customer/pin/sign-in', undefined, { deviceToken, pin: '135790' })).statusCode).toBe(401)

    const estimate = await cloneEstimate(handle, ahmed.customerId)
    const signed = await call('POST', `/estimates/${estimate.id}/sign-with-pin`, bearer, {
      pin: '135790',
      totalHalalas: estimate.totalHalalas,
      version: estimate.version,
    })
    expect(signed.statusCode, signed.body).toBe(409)
    expect(signed.json()).toEqual({ signed: false, reason: 'no_pin' })
    expect((await signatureState(handle, estimate.id)).customer_signed_at).toBeNull()

    expect((await call('DELETE', '/auth/customer/pin', bearer)).statusCode).toBe(404)
    expect((await pinEvents()).filter((event) => event === 'pin_removed')).toHaveLength(1)
  })
})

/* -------------------------------------------------------------- passkey */

describe('a customer passkey', () => {
  const authenticator = new SoftAuthenticator()

  /** What the customer was shown: the estimate's version and total. */
  type Shown = { id: string; version: number; totalHalalas: number }
  const shown = (estimate: Shown) => ({ version: estimate.version, totalHalalas: estimate.totalHalalas })

  async function options(estimate: Shown, bearer: string) {
    const response = await call('POST', `/estimates/${estimate.id}/passkey-sign/options`, bearer, shown(estimate))
    expect(response.statusCode, response.body).toBe(200)
    return response.json() as { challengeId: string; options: { challenge: string; allowCredentials: unknown[]; userVerification: string } }
  }

  async function enrolOptions(bearer: string) {
    const enrol = await call('POST', '/auth/biometric/enrol', bearer, {})
    expect(enrol.statusCode, enrol.body).toBe(200)
    return enrol.json() as { challengeId: string; options: { challenge: string } }
  }

  it('cannot be enrolled from a session alone — so a stolen session cannot passkey-sign', async () => {
    const bearer = await ahmedToken()
    const thief = new SoftAuthenticator()
    const bare = await enrolOptions(bearer)
    const noCode = await call('POST', '/auth/biometric/enrol/verify', bearer, {
      challengeId: bare.challengeId,
      response: thief.register(bare.options.challenge),
    })
    expect(noCode.statusCode).toBe(401)

    const { challengeId: otpChallengeId, code } = await pinCode(bearer)
    const guessed = await enrolOptions(bearer)
    const wrongCode = await call('POST', '/auth/biometric/enrol/verify', bearer, {
      challengeId: guessed.challengeId,
      response: thief.register(guessed.options.challenge),
      otpChallengeId,
      otpCode: code === '000000' ? '111111' : '000000',
    })
    expect(wrongCode.statusCode).toBe(401)

    const [stored] = (await withAuthPlane(handle.db, (tx) =>
      tx.execute(sql`select count(*)::int as n from webauthn_credentials where user_id = ${ahmed.userId} and deleted_at is null`),
    )) as unknown as { n: number }[]
    expect(stored?.n).toBe(0)
    /* With no passkey, there is nothing to sign with. */
    const estimate = await cloneEstimate(handle, ahmed.customerId)
    expect((await call('POST', `/estimates/${estimate.id}/passkey-sign/options`, bearer, shown(estimate))).statusCode).toBe(400)
    expect((await signatureState(handle, estimate.id)).customer_signed_at).toBeNull()
  })

  it('is enrolled by the signed-in customer with a fresh code, and signs them in, username-less', async () => {
    const bearer = await ahmedToken()
    const { challengeId, options: creation } = await enrolOptions(bearer)
    const otp = await pinCode(bearer)
    const registered = await call('POST', '/auth/biometric/enrol/verify', bearer, {
      challengeId,
      response: authenticator.register(creation.challenge),
      name: 'Ahmed phone',
      otpChallengeId: otp.challengeId,
      otpCode: otp.code,
    })
    expect(registered.statusCode, registered.body).toBe(201)

    const login = (await call('POST', '/auth/biometric/challenge', undefined, {})).json() as { challengeId: string; options: { challenge: string } }
    const signedIn = await call('POST', '/auth/biometric/verify', undefined, {
      challengeId: login.challengeId,
      response: authenticator.assert(login.options.challenge),
    })
    expect(signedIn.statusCode, signedIn.body).toBe(200)
    expect((signedIn.json() as { user: { role: string } }).user.role).toBe('customer')
  })

  it('signs an estimate against a challenge bound to it — channel passkey, challenge recorded', async () => {
    const bearer = await ahmedToken()
    const jobId = await isolatedJobCard(handle)
    const estimate = await cloneEstimate(handle, ahmed.customerId, { jobCardId: jobId })
    const opts = await options(estimate,bearer)
    expect(opts.options.userVerification).toBe('required')
    expect(opts.options.allowCredentials).toHaveLength(1)

    const signed = await call('POST', `/estimates/${estimate.id}/passkey-sign`, bearer, {
      challengeId: opts.challengeId,
      response: authenticator.assert(opts.options.challenge),
    })
    expect(signed.statusCode, signed.body).toBe(200)
    expect(signed.json()).toMatchObject({ signed: true, channel: 'passkey', challengeId: opts.challengeId })
    const state = await signatureState(handle, estimate.id)
    expect(state.customer_signature_channel).toBe('passkey')
    expect(state.customer_signature_challenge_id).toBe(opts.challengeId)
    expect(state.status).toBe('sent')

    await asOrg(handle, SEED.orgId, (tx) => tx.execute(sql`update estimates set status = 'approved' where id = ${estimate.id}`))
    expect((await asOrg(handle, SEED.orgId, (tx) => stageGateFacts(tx, jobId, 'estimate', 'repair'))).approvedAndSigned).toBe(true)
  })

  it('refuses a challenge issued for another estimate, and that challenge is spent', async () => {
    const bearer = await ahmedToken()
    const first = await cloneEstimate(handle, ahmed.customerId)
    const second = await cloneEstimate(handle, ahmed.customerId)
    const opts = await options(first, bearer)
    const assertion = authenticator.assert(opts.options.challenge)
    const crossed = await call('POST', `/estimates/${second.id}/passkey-sign`, bearer, { challengeId: opts.challengeId, response: assertion })
    expect(crossed.statusCode).toBe(400)
    expect((await signatureState(handle, second.id)).customer_signed_at).toBeNull()
    const spent = await call('POST', `/estimates/${first.id}/passkey-sign`, bearer, { challengeId: opts.challengeId, response: assertion })
    expect(spent.statusCode).toBe(400)
    expect((await signatureState(handle, first.id)).customer_signed_at).toBeNull()
  })

  it('refuses another customer’s challenge without spending it', async () => {
    const estimate = await cloneEstimate(handle, ahmed.customerId)
    const opts = await options(estimate,await ahmedToken())
    const assertion = authenticator.assert(opts.options.challenge)
    const hers = await cloneEstimate(handle, fatimaCustomerId)
    const crossed = await call('POST', `/estimates/${hers.id}/passkey-sign`, await fatimaToken(), { challengeId: opts.challengeId, response: assertion })
    expect(crossed.statusCode).toBe(400)
    expect((await signatureState(handle, hers.id)).customer_signed_at).toBeNull()
    /* Still Ahmed's to use: the lookup is by user, so Fatima never touched it. */
    const signed = await call('POST', `/estimates/${estimate.id}/passkey-sign`, await ahmedToken(), { challengeId: opts.challengeId, response: assertion })
    expect(signed.statusCode, signed.body).toBe(200)
  })

  it('refuses a replayed assertion', async () => {
    const bearer = await ahmedToken()
    const estimate = await cloneEstimate(handle, ahmed.customerId)
    const opts = await options(estimate,bearer)
    const body = { challengeId: opts.challengeId, response: authenticator.assert(opts.options.challenge) }
    expect((await call('POST', `/estimates/${estimate.id}/passkey-sign`, bearer, body)).statusCode).toBe(200)
    /* Clear the signature so only the spent challenge stands in the way. */
    await asOrg(handle, SEED.orgId, (tx) =>
      tx.execute(sql`update estimates set customer_signed_at = null, customer_signature_channel = null, customer_signature_challenge_id = null where id = ${estimate.id}`),
    )
    expect((await call('POST', `/estimates/${estimate.id}/passkey-sign`, bearer, body)).statusCode).toBe(400)
    expect((await signatureState(handle, estimate.id)).customer_signed_at).toBeNull()
  })

  it('refuses when the estimate changed after the challenge was issued (409)', async () => {
    const bearer = await ahmedToken()
    const estimate = await cloneEstimate(handle, ahmed.customerId)
    const opts = await options(estimate,bearer)
    await asOrg(handle, SEED.orgId, (tx) =>
      tx.execute(sql`update estimates set total_halalas = total_halalas + 500 where id = ${estimate.id}`),
    )
    const signed = await call('POST', `/estimates/${estimate.id}/passkey-sign`, bearer, {
      challengeId: opts.challengeId,
      response: authenticator.assert(opts.options.challenge),
    })
    expect(signed.statusCode).toBe(409)
    expect((await signatureState(handle, estimate.id)).customer_signed_at).toBeNull()
  })

  it('is the customer’s own: staff get 403, another customer’s estimate 404', async () => {
    const estimate = await cloneEstimate(handle, ahmed.customerId)
    expect((await call('POST', `/estimates/${estimate.id}/passkey-sign/options`, await advisorToken(), shown(estimate))).statusCode).toBe(403)
    const theirs = await cloneEstimate(handle, fatimaCustomerId)
    expect((await call('POST', `/estimates/${theirs.id}/passkey-sign/options`, await ahmedToken(), shown(theirs))).statusCode).toBe(404)
  })

  it('binds the challenge to the version and total the customer was shown: a mismatch is 409, a missing one 400', async () => {
    const bearer = await ahmedToken()
    const estimate = await cloneEstimate(handle, ahmed.customerId)
    const url = `/estimates/${estimate.id}/passkey-sign/options`
    const total = await call('POST', url, bearer, { ...shown(estimate), totalHalalas: estimate.totalHalalas + 100 })
    expect(total.statusCode).toBe(409)
    const revision = await call('POST', url, bearer, { ...shown(estimate), version: estimate.version + 1 })
    expect(revision.statusCode).toBe(409)
    expect((await call('POST', url, bearer, {})).statusCode).toBe(400)
    expect((await call('POST', url, bearer, { version: estimate.version })).statusCode).toBe(400)
    expect((await signatureState(handle, estimate.id)).customer_signed_at).toBeNull()
  })

  it('an edit between the customer’s read and “Sign with passkey” is refused before any challenge is issued', async () => {
    const bearer = await ahmedToken()
    const estimate = await cloneEstimate(handle, ahmed.customerId)
    /* The customer reads the estimate… */
    const read = await call('GET', `/estimates/${estimate.code}`, bearer)
    expect(read.statusCode, read.body).toBe(200)
    const seen = read.json() as { _version: number; totalHalalas: number }
    /* …the advisor revises it… */
    await asOrg(handle, SEED.orgId, (tx) =>
      tx.execute(sql`update estimates set total_halalas = total_halalas + 500, version = version + 1 where id = ${estimate.id}`),
    )
    /* …and the customer's tap carries what they saw, so no challenge is bound to the new figure. */
    const refused = await call('POST', `/estimates/${estimate.id}/passkey-sign/options`, bearer, {
      version: seen._version,
      totalHalalas: seen.totalHalalas,
    })
    expect(refused.statusCode).toBe(409)
    expect((refused.json() as { error: { code: string } }).error.code).toBe('version_conflict')
    expect((await signatureState(handle, estimate.id)).customer_signed_at).toBeNull()
    /* Reloaded, the customer can sign what they now see. */
    const again = (await call('GET', `/estimates/${estimate.code}`, bearer)).json() as { _version: number; totalHalalas: number }
    const opts = await options({ id: estimate.id, version: again._version, totalHalalas: again.totalHalalas }, bearer)
    const signed = await call('POST', `/estimates/${estimate.id}/passkey-sign`, bearer, {
      challengeId: opts.challengeId,
      response: authenticator.assert(opts.options.challenge),
    })
    expect(signed.statusCode, signed.body).toBe(200)
  })

  it('answers 503 naming WebAuthn when it is not configured, and writes nothing', async () => {
    const rp = process.env.WEBAUTHN_RP_ID
    const origin = process.env.WEBAUTHN_ORIGIN
    delete process.env.WEBAUTHN_RP_ID
    delete process.env.WEBAUTHN_ORIGIN
    const bare = await buildApp({ db: handle.db, env, otpTransport: memoryTransport() })
    process.env.WEBAUTHN_RP_ID = rp
    process.env.WEBAUTHN_ORIGIN = origin
    try {
      await bare.ready()
      const estimate = await cloneEstimate(handle, ahmed.customerId)
      const refused = await bare.inject({
        method: 'POST',
        url: `/api/v1/estimates/${estimate.id}/passkey-sign/options`,
        headers: { authorization: `Bearer ${await ahmedToken()}`, 'content-type': 'application/json' },
        payload: JSON.stringify(shown(estimate)),
      })
      expect(refused.statusCode).toBe(503)
      expect(refused.body).toMatch(/WEBAUTHN_RP_ID/)
      expect((refused.json() as { error: { code: string } }).error.code).toBe('external_dependency_unavailable')
      expect((await signatureState(handle, estimate.id)).customer_signed_at).toBeNull()
    } finally {
      await bare.close()
    }
  })
})

/* -------------------------------------------------------------- sign-up */

describe('sign-up', () => {
  async function register(phone: string, email: string) {
    const registered = await call('POST', '/public/customers/register', undefined, {
      garageId: SEED.orgId,
      name: 'Layla Al-Qahtani',
      phone,
      email,
      password: 'Str0ng-Passw0rd!',
    })
    expect(registered.statusCode, registered.body).toBe(202)
    return codes.codeFor(phone) as string
  }

  it('sets the PIN beside the code, opens the session, and the PIN signs in on that device', async () => {
    const phone = '+966557770101'
    const code = await register(phone, 'layla.pin@example.sa')
    const verified = await call('POST', '/public/customers/verify-otp', undefined, { phone, code, pin: '2468' })
    expect(verified.statusCode, verified.body).toBe(200)
    const body = verified.json() as { verified: boolean; accessToken: string; pinDevice: { deviceToken: string } }
    expect(body.verified).toBe(true)
    expect(body.accessToken).toBeTruthy()
    const pinIn = await call('POST', '/auth/customer/pin/sign-in', undefined, { deviceToken: body.pinDevice.deviceToken, pin: '2468' })
    expect(pinIn.statusCode, pinIn.body).toBe(200)
  })

  it('opens the session on request, without a PIN', async () => {
    const phone = '+966557770202'
    const code = await register(phone, 'layla.session@example.sa')
    const verified = await call('POST', '/public/customers/verify-otp', undefined, { phone, code, signIn: true })
    expect(verified.statusCode, verified.body).toBe(200)
    const body = verified.json() as Record<string, unknown>
    expect(body.accessToken).toBeTruthy()
    expect(body).not.toHaveProperty('pinDevice')
  })

  it('answers exactly as before without either flag', async () => {
    const phone = '+966557770303'
    const code = await register(phone, 'layla.plain@example.sa')
    const verified = await call('POST', '/public/customers/verify-otp', undefined, { phone, code })
    expect(verified.statusCode).toBe(200)
    expect(verified.json()).toEqual({ verified: true })
  })

  it('refuses a trivial PIN at sign-up before the code is checked', async () => {
    const phone = '+966557770505'
    const code = await register(phone, 'layla.trivial@example.sa')
    expect((await call('POST', '/public/customers/verify-otp', undefined, { phone, code, pin: '1111' })).statusCode).toBe(400)
    expect((await call('POST', '/public/customers/verify-otp', undefined, { phone, code, pin: '1234' })).statusCode).toBe(400)
  })

  it('stores no PIN when the code is wrong', async () => {
    const phone = '+966557770404'
    await register(phone, 'layla.wrong@example.sa')
    const refused = await call('POST', '/public/customers/verify-otp', undefined, { phone, code: '000000', pin: '2468' })
    expect(refused.statusCode).toBe(401)
    expect(refused.body).not.toContain('accessToken')
  })

  /* Vercel Security Review #20: `customers.phone` is the workshop's editable
   * contact field (`customers:e`, held by frontdesk and callcenter). A staff
   * member who re-points a pending customer's contact phone to their own
   * must not get that customer's code — and so their session. */
  it("never sends or accepts the code on a staff-edited contact phone instead of the account's own", async () => {
    const phone = '+966557770606'
    const staffPhone = '+966557770707'
    await register(phone, 'layla.hijack@example.sa')
    const [account] = (await withAuthPlane(handle.db, (tx) =>
      tx.execute(sql`select customer_id from users where phone = ${phone} and deleted_at is null`),
    )) as unknown as { customer_id: string }[]
    await asOrg(handle, SEED.orgId, (tx) =>
      tx.execute(sql`update customers set phone = ${staffPhone} where id = ${account!.customer_id}`),
    )

    const resent = await call('POST', '/public/customers/resend-otp', undefined, { phone: staffPhone })
    expect(resent.statusCode).toBeLessThan(300)
    expect(codes.codeFor(staffPhone)).toBeUndefined()

    /* Even a valid code for that number (here issued directly) opens
     * nothing: the account is matched on its own sign-in phone. */
    const issued = await withAuthPlane(handle.db, (tx) =>
      issueChallenge(tx, { channel: 'sms', destination: staffPhone }, loadAuthConfig()),
    )
    const verified = await call('POST', '/public/customers/verify-otp', undefined, {
      phone: staffPhone,
      code: issued.code,
      signIn: true,
    })
    expect(verified.statusCode).toBe(401)
    expect(verified.body).not.toContain('accessToken')
    const [victim] = (await withAuthPlane(handle.db, (tx) =>
      tx.execute(sql`select status from users where phone = ${phone} and deleted_at is null`),
    )) as unknown as { status: string }[]
    expect(victim!.status).toBe('pending')
  })
})

/* ------------------------------------------------- where the code goes */

describe('the credential-change code', () => {
  /** The `customers.phone` the session itself can rewrite. */
  const SESSION_PICKED = '+966511119901'

  it('goes to the verified sign-in number, not the profile number the session just changed', async () => {
    const bearer = await ahmedToken()
    const signInPhone = await freshPhone()
    /* What a stolen session can do with nothing but the session: point the
     * profile number at its own phone. */
    const patched = await call('PATCH', '/portal/customer/profile', bearer, { phone: SESSION_PICKED })
    expect(patched.statusCode, patched.body).toBe(200)
    const [contact] = (await asOrg(handle, SEED.orgId, (tx) =>
      tx.execute(sql`select phone from customers where id = ${ahmed.customerId}`),
    )) as unknown as { phone: string }[]
    expect(contact?.phone).toBe(SESSION_PICKED)

    const requested = await call('POST', '/auth/customer/pin/request-otp', bearer)
    expect(requested.statusCode, requested.body).toBe(202)
    const answer = requested.json() as { challengeId: string; destination: string }
    expect(answer.destination.endsWith(signInPhone.slice(-3))).toBe(true)
    expect(codes.codeFor(SESSION_PICKED)).toBeUndefined()
    const code = codes.codeFor(signInPhone)
    expect(code).toBeTruthy()

    /* And the code verifies against that number: it sets the PIN. */
    const set = await call('PUT', '/auth/customer/pin', bearer, { pin: '592817', challengeId: answer.challengeId, code })
    expect(set.statusCode, set.body).toBe(200)
  })

  it('is refused with no_phone to an account that has no sign-in number, for a PIN and for a passkey', async () => {
    const bearer = await fatimaToken()
    const [login] = (await withAuthPlane(handle.db, (tx) =>
      tx.execute(sql`select phone from users where id = ${FATIMA_USER}`),
    )) as unknown as { phone: string | null }[]
    expect(login?.phone).toBeNull()
    /* A contact number on the customer record does not stand in for it. */
    const [contact] = (await asOrg(handle, SEED.orgId, (tx) =>
      tx.execute(sql`select phone from customers where id = ${fatimaCustomerId}`),
    )) as unknown as { phone: string }[]
    expect(contact?.phone).toBeTruthy()

    const requested = await call('POST', '/auth/customer/pin/request-otp', bearer)
    expect(requested.statusCode).toBe(400)
    expect((requested.json() as { error: { message: string } }).error.message).toMatch(/no verified sign-in phone/)
    expect(codes.codeFor(contact!.phone)).toBeUndefined()

    const enrol = await call('POST', '/auth/biometric/enrol', bearer, {})
    expect(enrol.statusCode, enrol.body).toBe(200)
    const options = enrol.json() as { challengeId: string; options: { challenge: string } }
    const verify = await call('POST', '/auth/biometric/enrol/verify', bearer, {
      challengeId: options.challengeId,
      response: new SoftAuthenticator().register(options.options.challenge),
      otpChallengeId: '01JEPINNOPHONECHALLENGE001',
      otpCode: '123456',
    })
    expect(verify.statusCode).toBe(400)
    expect((verify.json() as { error: { message: string } }).error.message).toMatch(/no verified sign-in phone/)
  })
})

/* Last: it erases Ahmed's account. */
describe('an erased customer account', () => {
  it('can no longer be signed in to with the PIN, a texted code or a token already held', async () => {
    const bearer = await ahmedToken()
    const { challengeId, code } = await pinCode(bearer)
    const set = await call('PUT', '/auth/customer/pin', bearer, { pin: PIN, challengeId, code })
    expect(set.statusCode, set.body).toBe(200)
    const device = (set.json() as { deviceToken: string }).deviceToken
    const withPin = () => call('POST', '/auth/customer/pin/sign-in', undefined, { deviceToken: device, pin: PIN })
    const before = await withPin()
    expect(before.statusCode, before.body).toBe(200)
    const held = (before.json() as { accessToken: string }).accessToken
    expect((await call('GET', '/auth/me', held)).statusCode).toBe(200)
    const phone = await freshPhone()

    await asOrg(handle, SEED.orgId, async (tx) => {
      const plan = await portalLoginEraser.plan(tx, { subjectIds: [ahmed.customerId] })
      expect(plan.sourceIds).toContain(ahmed.userId)
      await portalLoginEraser.apply(tx, plan, 'anonymise', { kind: 'erasure_request', requestId: '01JEPINERASEREQUEST0000001' })
    })

    for (const answer of [await withPin(), await call('GET', '/auth/me', held)]) {
      expect([401, 403], answer.body).toContain(answer.statusCode)
      expect(answer.json()).not.toHaveProperty('accessToken')
    }
    const asked = await call('POST', '/auth/request-otp', undefined, { channel: 'sms', destination: phone, purpose: 'login' })
    expect(asked.statusCode, 'asking says nothing about the account').toBe(202)
    const texted = await call('POST', '/auth/verify-otp', undefined, { destination: phone, otp: codes.codeFor(phone) ?? '000000', purpose: 'login' })
    expect(texted.statusCode, texted.body).toBe(401)
  })
})
