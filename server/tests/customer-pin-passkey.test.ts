/** A customer's PIN and passkey as alternatives to a texted code (owner
 *  request 2026-12-05).
 *
 *  What this pins:
 *    - PIN: set only with a fresh code bound to the account; signs one
 *      estimate at the total the customer saw; five wrong tries lock it for
 *      fifteen minutes and every failure is audited; PIN sign-in needs a
 *      device token as well as the PIN; changing the PIN revokes old devices.
 *    - Passkey: a customer enrols one and signs in with it (the existing
 *      username-less `/auth/biometric/*`), and signs an estimate against a
 *      challenge bound to that estimate, its version and total — a challenge
 *      for another estimate, a replayed one and an edited estimate are all
 *      refused; WebAuthn unconfigured is a 503, not a fake success.
 *    - Sign-up: `/public/customers/verify-otp` may set the PIN and open the
 *      session in the same answer; without those flags it answers as before.
 *    - The repair gate passes with a `pin` and a `passkey` signature.
 *    - Staff use neither: `/sign-with-pin` and `/passkey-sign` are 403 to them.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { randomBytes } from 'node:crypto'
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { memoryTransport, type MemoryTransport } from '../src/auth/otp'
import { withAuthPlane } from '../src/auth/context'
import { stageGateFacts } from '../src/routes/stage-gates'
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
const ADVISOR = '01JEPINADV1S0R0000000001XX'
const PIN = '4826'
let deviceToken = ''
let phoneSeq = 600

function call(method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, bearer?: string, body?: unknown) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { payload: JSON.stringify(body) } : {}),
  })
}
const ahmedToken = () => tokenFor(env, 'customer', { sub: ahmed.userId, customerId: ahmed.customerId })
const advisorToken = () => tokenFor(env, 'advisor', { sub: ADVISOR })

/** A fresh number for Ahmed, so a code request is not held by the previous
 *  test's resend cooldown on the old one. */
async function freshPhone(): Promise<string> {
  phoneSeq += 1
  const phone = `+966500000${phoneSeq}`
  await asOrg(handle, SEED.orgId, (tx) => tx.execute(sql`update customers set phone = ${phone} where id = ${ahmed.customerId}`))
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
    expect((await call('GET', '/auth/customer/pin', bearer)).json()).toEqual({ hasPin: true, lockedUntil: null, trustedDevices: 1 })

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
  it('signs at the total the customer saw — channel pin, no challenge, status untouched', async () => {
    const jobId = await isolatedJobCard(handle)
    const estimate = await cloneEstimate(handle, ahmed.customerId, { jobCardId: jobId })
    const signed = await call('POST', `/estimates/${estimate.id}/sign-with-pin`, await ahmedToken(), { pin: PIN, totalHalalas: estimate.totalHalalas })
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

  it('refuses a total that moved (409), another customer’s estimate (404), a signed one (409) and staff (403)', async () => {
    const bearer = await ahmedToken()
    const estimate = await cloneEstimate(handle, ahmed.customerId)
    const moved = await call('POST', `/estimates/${estimate.id}/sign-with-pin`, bearer, { pin: PIN, totalHalalas: estimate.totalHalalas + 100 })
    expect(moved.statusCode).toBe(409)
    expect((await signatureState(handle, estimate.id)).customer_signed_at).toBeNull()

    const theirs = await cloneEstimate(handle, fatimaCustomerId)
    expect((await call('POST', `/estimates/${theirs.id}/sign-with-pin`, bearer, { pin: PIN, totalHalalas: theirs.totalHalalas })).statusCode).toBe(404)

    expect((await call('POST', `/estimates/${estimate.id}/sign-with-pin`, bearer, { pin: PIN, totalHalalas: estimate.totalHalalas })).statusCode).toBe(200)
    expect((await call('POST', `/estimates/${estimate.id}/sign-with-pin`, bearer, { pin: PIN, totalHalalas: estimate.totalHalalas })).statusCode).toBe(409)

    const other = await cloneEstimate(handle, ahmed.customerId)
    expect((await call('POST', `/estimates/${other.id}/sign-with-pin`, await advisorToken(), { pin: PIN, totalHalalas: other.totalHalalas })).statusCode).toBe(403)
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

describe('the PIN lockout', () => {
  it('locks after five wrong tries for fifteen minutes, refuses the right PIN while locked, and audits each failure', async () => {
    const bearer = await ahmedToken()
    const estimate = await cloneEstimate(handle, ahmed.customerId)
    const tryPin = (pin: string) =>
      call('POST', `/estimates/${estimate.id}/sign-with-pin`, bearer, { pin, totalHalalas: estimate.totalHalalas })

    for (const left of [4, 3, 2, 1]) {
      const wrong = await tryPin('0000')
      expect(wrong.statusCode).toBe(401)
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
})

/* -------------------------------------------------------------- passkey */

describe('a customer passkey', () => {
  const authenticator = new SoftAuthenticator()

  async function options(estimateId: string, bearer: string) {
    const response = await call('POST', `/estimates/${estimateId}/passkey-sign/options`, bearer, {})
    expect(response.statusCode, response.body).toBe(200)
    return response.json() as { challengeId: string; options: { challenge: string; allowCredentials: unknown[]; userVerification: string } }
  }

  it('is enrolled by the signed-in customer and signs them in, username-less', async () => {
    const bearer = await ahmedToken()
    const enrol = await call('POST', '/auth/biometric/enrol', bearer, {})
    expect(enrol.statusCode, enrol.body).toBe(200)
    const { challengeId, options: creation } = enrol.json() as { challengeId: string; options: { challenge: string } }
    const registered = await call('POST', '/auth/biometric/enrol/verify', bearer, {
      challengeId,
      response: authenticator.register(creation.challenge),
      name: 'Ahmed phone',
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
    const opts = await options(estimate.id, bearer)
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
    const opts = await options(first.id, bearer)
    const assertion = authenticator.assert(opts.options.challenge)
    const crossed = await call('POST', `/estimates/${second.id}/passkey-sign`, bearer, { challengeId: opts.challengeId, response: assertion })
    expect(crossed.statusCode).toBe(400)
    expect((await signatureState(handle, second.id)).customer_signed_at).toBeNull()
    const spent = await call('POST', `/estimates/${first.id}/passkey-sign`, bearer, { challengeId: opts.challengeId, response: assertion })
    expect(spent.statusCode).toBe(400)
    expect((await signatureState(handle, first.id)).customer_signed_at).toBeNull()
  })

  it('refuses a replayed assertion', async () => {
    const bearer = await ahmedToken()
    const estimate = await cloneEstimate(handle, ahmed.customerId)
    const opts = await options(estimate.id, bearer)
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
    const opts = await options(estimate.id, bearer)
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
    expect((await call('POST', `/estimates/${estimate.id}/passkey-sign/options`, await advisorToken(), {})).statusCode).toBe(403)
    const theirs = await cloneEstimate(handle, fatimaCustomerId)
    expect((await call('POST', `/estimates/${theirs.id}/passkey-sign/options`, await ahmedToken(), {})).statusCode).toBe(404)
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
        payload: '{}',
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

  it('stores no PIN when the code is wrong', async () => {
    const phone = '+966557770404'
    await register(phone, 'layla.wrong@example.sa')
    const refused = await call('POST', '/public/customers/verify-otp', undefined, { phone, code: '000000', pin: '2468' })
    expect(refused.statusCode).toBe(401)
    expect(refused.body).not.toContain('accessToken')
  })
})
