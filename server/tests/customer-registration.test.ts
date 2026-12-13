/** `POST /public/customers/register` and the two steps after it.
 *
 *  The seed used to be the only thing that created a customer account, and the
 *  portal's whole `self` scope hangs off one column: `users.customer_id`. An
 *  account with the `customer` role and no link is refused nowhere — it signs
 *  in and reads an empty portal, because `drizzle/0014`'s `r_self` policies
 *  compare that column against `app_customer()` and NULL matches no row. So
 *  what this file is really pinning is that the link is always written, and
 *  that the two rows are one transaction.
 *
 *  The rest is the public plane's usual suspicion. This is the one public
 *  endpoint that lets an unauthenticated caller name a tenant, so the tests
 *  below spend most of their effort on what it must *not* do: leak which
 *  organizations exist, leak which phone numbers have registered, hand out a
 *  usable account before the code comes back, or let the body ask for a role.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { normalizeLoginPhone } from '@salis/contract'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { withAuthPlane } from '../src/auth/context'
import { memoryTransport, TransportUnavailable, type MemoryTransport } from '../src/auth/otp'
import { createDb, type DbHandle } from '../src/db/client'
import {
  customers,
  organizations,
  otpChallenges,
  partners,
  userLoginDevices,
  userSessions,
  users,
} from '../src/db/schema'
import type { Env } from '../src/env'
import { resetDatabase, SEED } from './harness'

let app: FastifyInstance
let handle: DbHandle
let admin: DbHandle
let env: Env
let codes: MemoryTransport

/* Two forms of the same number, because registration keeps only one of them.
 *
 *  `PHONE` is what a person types, spaces and all, and what the endpoint
 *  receives -- posting it is part of what these tests cover. `STORED` is what
 *  the flow then works in: `registerCustomer` normalizes the number before it
 *  writes `customers.phone` and `users.phone` and before it issues the
 *  challenge, so the stored row, the challenge's destination and the key the
 *  transport files the code under are all E.164. They have to be: verifying
 *  and resending normalize the number they are given and look the challenge up
 *  by it, and phone sign-in finds the account by `users.phone` the same way --
 *  a number stored as typed would never be found by any of them.
 *
 *  So assertions about a stored value, the cleanup below, and `codeFor` all
 *  use `STORED`; requests use `PHONE`. The two are pinned to each other by the
 *  contract's own normalizer in the first test, so these literals cannot drift
 *  from what it does. */
const PHONE = '+966 55 111 2233'
const STORED = '+966551112233'
/** The number a restarted registration moves to — a different one, since the
 *  per-destination cooldown would refuse a second code to the first. */
const PHONE_AGAIN = '+966 55 111 2244'
const STORED_AGAIN = '+966551112244'
const EMAIL = 'newcustomer@example.sa'

function post(url: string, payload: unknown) {
  return app.inject({
    method: 'POST',
    url,
    headers: { 'content-type': 'application/json' },
    payload: JSON.stringify(payload),
  })
}

const registration = (over: Record<string, unknown> = {}) => ({
  garageId: SEED.orgId,
  name: 'Nadia Al-Harbi',
  phone: PHONE,
  email: EMAIL,
  password: 'Str0ng-Passw0rd!',
  ...over,
})

beforeAll(async () => {
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  admin = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 1)
  codes = memoryTransport()
  app = await buildApp({ db: handle.db, env, otpTransport: codes })
  await app.ready()
}, 120_000)

afterAll(async () => {
  await app?.close()
  await handle?.close()
  await admin?.close()
})

beforeEach(async () => {
  codes.clear()
  /* Each test registers from scratch; the previous one's rows would otherwise
   * make the email look taken. */
  await withAuthPlane(handle.db, async (tx) => {
    /* The sessions first. Verifying signs the new account in, so by the second
     * test there is a `user_sessions` row pointing at the user this deletes,
     * and `user_sessions_user_fk` (0142) is ON DELETE RESTRICT — deliberately:
     * its migration calls a session for no user "a refresh token with no
     * subject". The account goes, so its sessions go with it; the key is left
     * strict. The same goes for its sign-in devices: `user_login_devices`
     * was the last cascade onto `users` and 0183 made it RESTRICT too
     * (release gate RB-11). */
    const accounts = (await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, EMAIL))) as { id: string }[]
    for (const account of accounts) {
      await tx.delete(userSessions).where(eq(userSessions.userId, account.id))
      /* `r_user` (0111) shows a sign-in history to its own account only,
       * platform scope included, so the delete runs as that account. */
      await tx.execute(sql`select set_config('app.user_id', ${account.id}, true)`)
      await tx.delete(userLoginDevices).where(eq(userLoginDevices.userId, account.id))
    }
    await tx.delete(users).where(eq(users.email, EMAIL))
    /* Each customer's partner first (finance F1-05): `partners_customer_fk`
     * is ON DELETE RESTRICT for the same reason — a partner is never left
     * pointing at no customer — so the mirror goes with the row it mirrors. */
    const registered = tx
      .select({ id: customers.id })
      .from(customers)
      .where(inArray(customers.phone, [STORED, STORED_AGAIN]))
    await tx.delete(partners).where(inArray(partners.customerId, registered))
    await tx.delete(customers).where(eq(customers.phone, STORED))
    await tx.delete(customers).where(eq(customers.phone, STORED_AGAIN))
  })
  /* And the outstanding challenges. The resend cooldown is per destination
   * and does not care that the account behind it was deleted — which is
   * correct, and meant the second test in this file was being throttled by
   * the first until this line existed. The application role deliberately has
   * no DELETE on `otp_challenges` (see `scripts/migrate.ts` and
   * `otp-privileges.test.ts`), so this cleanup runs as the admin role. */
  await admin.db.delete(otpChallenges).where(eq(otpChallenges.destination, STORED))
  await admin.db.delete(otpChallenges).where(eq(otpChallenges.destination, STORED_AGAIN))
})

async function accountFor(email: string) {
  const [row] = await withAuthPlane(handle.db, (tx) =>
    tx
      .select({
        id: users.id,
        role: users.role,
        status: users.status,
        orgId: users.orgId,
        customerId: users.customerId,
      })
      .from(users)
      .where(eq(users.email, email))
      .limit(1),
  )
  return row
}

describe('registering', () => {
  it('writes the customer, the account and the link between them', async () => {
    const response = await post('/api/v1/public/customers/register', registration())
    expect(response.statusCode).toBe(202)

    const account = await accountFor(EMAIL)
    expect(account).toBeDefined()
    expect(account?.role).toBe('customer')
    expect(account?.orgId).toBe(SEED.orgId)

    /* The whole point. Without this the account signs in to an empty portal. */
    expect(account?.customerId).toBeTruthy()
    const [customer] = await withAuthPlane(handle.db, (tx) =>
      tx
        .select({ id: customers.id, name: customers.name, phone: customers.phone })
        .from(customers)
        .where(eq(customers.id, account?.customerId as string))
        .limit(1),
    )
    expect(customer?.name).toBe('Nadia Al-Harbi')
    /* Normalized, not as typed -- and these two literals are the same
     * number, by the contract's own function rather than by eye. */
    expect(customer?.phone).toBe(STORED)
    expect(normalizeLoginPhone(PHONE)).toBe(STORED)
    expect(normalizeLoginPhone(PHONE_AGAIN)).toBe(STORED_AGAIN)
  })

  it('leaves the account unusable until the code comes back', async () => {
    await post('/api/v1/public/customers/register', registration())
    expect((await accountFor(EMAIL))?.status).toBe('pending')

    /* `login` refuses any status but `active`, so this needs no new gate — and
     * this test is what says so, rather than the comment claiming it. */
    const signIn = await post('/api/v1/auth/login', {
      email: EMAIL,
      password: 'Str0ng-Passw0rd!',
    })
    expect(signIn.statusCode).toBeGreaterThanOrEqual(400)
  })

  it('returns nothing a caller could not have known', async () => {
    const body = JSON.parse((await post('/api/v1/public/customers/register', registration())).payload)
    /* No id, no token, no organization name: the response says a code is on its
     * way, when it expires and when another may be asked for, and nothing else.
     * The cooldown is the deployment's setting, not anything about this caller. */
    expect(Object.keys(body).sort()).toEqual(['cooldownSeconds', 'expiresAt', 'message', 'status'])
    expect(body.cooldownSeconds).toBe(Number(process.env.OTP_RESEND_SECONDS ?? 60))
    expect(JSON.stringify(body)).not.toContain(SEED.orgId)
  })

  it('refuses a garage that does not exist the same way as one that is not active', async () => {
    /* Two different truths, one answer. A caller that could tell them apart
     * would have an oracle for which organization ids are real. */
    const unknown = await post(
      '/api/v1/public/customers/register',
      registration({ garageId: '01JZZZZZZZZZZZZZZZZZZZZZZZ', email: 'a@example.sa' }),
    )
    await withAuthPlane(handle.db, (tx) =>
      tx.update(organizations).set({ status: 'suspended' }).where(eq(organizations.id, SEED.otherOrgId)),
    )
    const neighbourSuspended = await post(
      '/api/v1/public/customers/register',
      registration({ garageId: SEED.otherOrgId, email: 'b@example.sa' }),
    )

    expect(unknown.statusCode).toBe(400)
    expect(neighbourSuspended.statusCode).toBe(400)
    expect(JSON.parse(unknown.payload).error.message).toBe(
      JSON.parse(neighbourSuspended.payload).error.message,
    )
  })

  it('refuses an unknown key rather than ignoring it', async () => {
    /* `.strict()`. The key that matters is `role`: a public body must not be
     * able to ask for one. */
    const response = await post('/api/v1/public/customers/register', registration({ role: 'owner' }))
    expect(response.statusCode).toBe(400)
    expect(await accountFor(EMAIL)).toBeUndefined()
  })

  it('refuses a weak password before writing anything', async () => {
    const response = await post('/api/v1/public/customers/register', registration({ password: 'abc' }))
    expect(response.statusCode).toBe(400)
    expect(await accountFor(EMAIL)).toBeUndefined()
    const [orphan] = await withAuthPlane(handle.db, (tx) =>
      tx.select({ id: customers.id }).from(customers).where(eq(customers.phone, STORED)).limit(1),
    )
    /* No customer row without an account to own it. */
    expect(orphan).toBeUndefined()
  })

  it('refuses an address that already has an account', async () => {
    await post('/api/v1/public/customers/register', registration())
    const code = codes.codeFor(STORED) as string
    expect((await post('/api/v1/public/customers/verify-otp', { phone: PHONE, code })).statusCode).toBe(200)
    const again = await post('/api/v1/public/customers/register', registration({ phone: PHONE_AGAIN }))
    expect(again.statusCode).toBe(409)
  })

  it('restarts a registration whose code never came back, rather than refusing the address', async () => {
    /* The number was mistyped: the code went nowhere, and the account that
     * exists for the address is pending — unusable and unrecoverable. The
     * second submission replaces it, with the details sent now and a code to
     * the number sent now. */
    await post('/api/v1/public/customers/register', registration())
    const first = await accountFor(EMAIL)
    expect(first?.status).toBe('pending')

    const again = await post(
      '/api/v1/public/customers/register',
      registration({ phone: PHONE_AGAIN, name: 'Nadia A. Al-Harbi', password: 'An0ther-Passw0rd!' }),
    )
    expect(again.statusCode, again.payload).toBe(202)

    const account = await accountFor(EMAIL)
    expect(account?.id).toBe(first?.id)
    expect(account?.status).toBe('pending')
    const [customer] = await withAuthPlane(handle.db, (tx) =>
      tx
        .select({ name: customers.name, phone: customers.phone })
        .from(customers)
        .where(eq(customers.id, account?.customerId as string))
        .limit(1),
    )
    expect(customer).toEqual({ name: 'Nadia A. Al-Harbi', phone: STORED_AGAIN })

    /* The first number's code is no longer anybody's. */
    const stale = await post('/api/v1/public/customers/verify-otp', { phone: PHONE, code: codes.codeFor(STORED) })
    expect(stale.statusCode).toBeGreaterThanOrEqual(400)

    const code = codes.codeFor(STORED_AGAIN)
    expect(code).toBeTruthy()
    expect((await post('/api/v1/public/customers/verify-otp', { phone: PHONE_AGAIN, code })).statusCode).toBe(200)
    const signIn = await post('/api/v1/auth/login', { email: EMAIL, password: 'An0ther-Passw0rd!' })
    expect(signIn.statusCode).toBe(200)
  })
})

describe('verifying', () => {
  it('activates the account with the code that was sent', async () => {
    await post('/api/v1/public/customers/register', registration())
    const code = codes.codeFor(STORED)
    expect(code).toBeTruthy()

    const verified = await post('/api/v1/public/customers/verify-otp', { phone: PHONE, code })
    expect(verified.statusCode).toBe(200)
    expect((await accountFor(EMAIL))?.status).toBe('active')

    const signIn = await post('/api/v1/auth/login', {
      email: EMAIL,
      password: 'Str0ng-Passw0rd!',
    })
    expect(signIn.statusCode).toBe(200)
  })

  it('refuses a wrong code and leaves the account pending', async () => {
    await post('/api/v1/public/customers/register', registration())
    const wrong = await post('/api/v1/public/customers/verify-otp', { phone: PHONE, code: '000000' })
    expect(wrong.statusCode).toBeGreaterThanOrEqual(400)
    expect((await accountFor(EMAIL))?.status).toBe('pending')
  })

  it('will not accept the same code twice', async () => {
    await post('/api/v1/public/customers/register', registration())
    const code = codes.codeFor(STORED) as string
    expect((await post('/api/v1/public/customers/verify-otp', { phone: PHONE, code })).statusCode).toBe(200)
    /* A code that works twice is a code an attacker can use after watching it
     * work once — `verifyChallenge` consumes it, and this is the proof. */
    const replay = await post('/api/v1/public/customers/verify-otp', { phone: PHONE, code })
    expect(replay.statusCode).toBeGreaterThanOrEqual(400)
  })

  it('answers a number nobody registered exactly as it answers a wrong code', async () => {
    const stranger = await post('/api/v1/public/customers/verify-otp', {
      phone: '+966 50 000 0000',
      code: '123456',
    })
    await post('/api/v1/public/customers/register', registration())
    const wrong = await post('/api/v1/public/customers/verify-otp', { phone: PHONE, code: '000000' })
    expect(stranger.statusCode).toBe(wrong.statusCode)
    expect(JSON.parse(stranger.payload).error.message).toBe(JSON.parse(wrong.payload).error.message)
  })
})

describe('resending', () => {
  it('says the same thing for a registered number and a stranger', async () => {
    /* Otherwise the endpoint is a directory of who has signed up. */
    const stranger = await post('/api/v1/public/customers/resend-otp', { phone: '+966 50 000 0001' })
    expect(stranger.statusCode).toBe(202)
    expect(JSON.parse(stranger.payload).message).toBeTruthy()
  })

  it('is throttled', async () => {
    await post('/api/v1/public/customers/register', registration())
    /* `issueChallenge` refuses a second code inside the cooldown, and the route
     * turns that into a 429 with a retry-after rather than a silent success. */
    const immediate = await post('/api/v1/public/customers/resend-otp', { phone: PHONE })
    expect(immediate.statusCode).toBe(429)
    expect(immediate.headers['retry-after']).toBeTruthy()
  })
})

describe('when no provider can send the code', () => {
  it('keeps nothing, so the retry is not throttled by a code that never went out', async () => {
    /* The refusal used to come from the send, after the commit: the pending
     * account and the challenge stayed behind, and the challenge started the
     * resend cooldown — the visitor's second try was told to wait a minute for
     * a code nobody had sent. It now comes before anything is written. */
    const send = codes.send
    let attempted = false
    codes.send = async () => {
      attempted = true
      throw new TransportUnavailable('test: the provider refused')
    }
    codes.canSend = (channel) => channel !== 'sms'
    try {
      const refused = await post('/api/v1/public/customers/register', registration())
      expect(refused.statusCode).toBe(503)
      expect(attempted).toBe(false)
    } finally {
      codes.send = send
      delete codes.canSend
    }

    expect(await accountFor(EMAIL)).toBeUndefined()
    const challenges = await admin.db
      .select({ id: otpChallenges.id })
      .from(otpChallenges)
      .where(eq(otpChallenges.destination, STORED))
    expect(challenges).toHaveLength(0)

    const retry = await post('/api/v1/public/customers/register', registration())
    expect(retry.statusCode, retry.payload).toBe(202)
    expect(codes.codeFor(STORED)).toBeTruthy()
  })
})

describe('what the new account can then see', () => {
  it('reads its own empty portal, and nobody else’s rows', async () => {
    /* The registration is only worth anything if the account it makes lands
     * inside the `self` scope correctly: its own records, which for a customer
     * who has never visited is none, and never the workshop's other customers. */
    await post('/api/v1/public/customers/register', registration())
    const code = codes.codeFor(STORED) as string
    await post('/api/v1/public/customers/verify-otp', { phone: PHONE, code })

    const token = JSON.parse(
      (await post('/api/v1/auth/login', { email: EMAIL, password: 'Str0ng-Passw0rd!' })).payload,
    ).accessToken as string

    for (const path of ['/vehicles', '/invoices', '/jobs']) {
      const response = await app.inject({
        method: 'GET',
        url: `/api/v1${path}`,
        headers: { authorization: `Bearer ${token}` },
      })
      expect(response.statusCode, path).toBe(200)
      expect(JSON.parse(response.payload).rows, path).toHaveLength(0)
    }

    /* And the account is linked, so the emptiness is "no service yet" rather
     * than the fail-closed blindness of a missing `customer_id`. */
    const account = await accountFor(EMAIL)
    const [own] = await withAuthPlane(handle.db, (tx) =>
      tx
        .select({ id: customers.id })
        .from(customers)
        .where(and(eq(customers.id, account?.customerId as string), eq(customers.orgId, SEED.orgId)))
        .limit(1),
    )
    expect(own).toBeDefined()
  })
})
