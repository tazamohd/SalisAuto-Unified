/** A2 — a staff member's own phone sign-in number (`/auth/sign-in-number`).
 *
 *  What this pins:
 *    - add, change and remove, each proving the current password, and the
 *      number stored only after the code sent to it is answered;
 *    - signing in with a code works once a number is added, stops for the old
 *      number after a change, and stops altogether after a removal;
 *    - the code is bound to the account, the number and the purpose: it saves
 *      no other number, for nobody else, and is not a sign-in code — nor is a
 *      sign-in code a way to save a number;
 *    - refusals: wrong password (locked out after the shared budget), invalid,
 *      current and already-used numbers, wrong, expired and reused codes, the
 *      resend cooldown, a support session, a customer account;
 *    - with no SMS service nothing at all is written;
 *    - the audit line names the change and never the number or the code;
 *    - another organization's number is independent.
 *
 *  Every number here is invented. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth'
import { buildApp } from '../src/app'
import { loadAuthConfig } from '../src/auth/config'
import { issueChallenge, memoryTransport, unconfiguredTransport, type MemoryTransport } from '../src/auth/otp'
import { createDb, type DbHandle } from '../src/db/client'
import { systemPrincipal } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'

const PASSWORD = 'correct-horse-battery-staple-number'
const TEST_ENV: Record<string, string> = {
  LOGIN_RATE_LIMIT_PER_MINUTE: '10000',
  AUTH_RATE_LIMIT_PER_MINUTE: '10000',
}
const MANAGER = 'manager@salisauto.sa'
const FINANCE = 'finance@salisauto.sa'
const HR = 'hr@salisauto.sa'
const OPERATOR = 'admin@salisauto.com'

let harness: Harness
let admin: DbHandle
let app: FastifyInstance
/** The same database behind a deployment with no messaging provider. */
let noSms: FastifyInstance
let codes: MemoryTransport
const userIds = new Map<string, string>()
const bearers = new Map<string, string>()

let seq = 100
/** A number nobody has, so no test meets another's resend cooldown. */
function fakeNumber() {
  seq += 1
  return { typed: `0500000${seq}`, stored: `+966500000${seq}` }
}

function call(method: 'GET' | 'POST', url: string, bearer?: string, body?: unknown, target = app) {
  return target.inject({
    method,
    url: `/api/v1${url}`,
    headers: bearer ? { authorization: `Bearer ${bearer}` } : {},
    ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
  })
}

const rows = async <T>(query: ReturnType<typeof sql>) =>
  (await withAuthPlane(harness.handle.db, (tx) => tx.execute(query))) as unknown as T[]

async function storedNumber(email: string): Promise<string | null> {
  const [row] = await rows<{ phone: string | null }>(sql`select phone from users where id = ${userIds.get(email)}`)
  return row?.phone ?? null
}

async function auditEvents(email: string) {
  return rows<{ after: Record<string, unknown>; actor_id: string }>(
    sql`select after, actor_id from audit_log
         where entity = 'user' and entity_id = ${userIds.get(email)} and after->>'event' like 'sign_in_number_%'
         order by ts, id`,
  )
}

function requestCode(email: string, phone: string, currentPassword = PASSWORD, target = app) {
  return call('POST', '/auth/sign-in-number/request-code', bearers.get(email), { currentPassword, phone }, target)
}
function confirm(email: string, body: { challengeId: string; phone: string; code: string }) {
  return call('POST', '/auth/sign-in-number/confirm', bearers.get(email), body)
}

/** The whole flow, for the tests that start from an account with a number. */
async function giveNumber(email: string) {
  const number = fakeNumber()
  const sent = await requestCode(email, number.typed)
  expect(sent.statusCode, sent.body).toBe(202)
  const saved = await confirm(email, {
    challengeId: sent.json().challengeId,
    phone: number.typed,
    code: codes.codeFor(number.stored) as string,
  })
  expect(saved.statusCode, saved.body).toBe(200)
  return number
}

async function signInByCode(destination: string) {
  const issued = await call('POST', '/auth/request-otp', undefined, { channel: 'sms', destination, purpose: 'login' })
  expect(issued.statusCode, issued.body).toBe(202)
  return call('POST', '/auth/verify-otp', undefined, { destination, otp: codes.codeFor(destination), purpose: 'login' })
}

/** The resend cooldown is per number: moves its codes past it, so the same one
 *  can be texted again now. The application's role may not, so the test
 *  database's administrator does. */
async function endCooldown(destination: string) {
  await admin.db.execute(
    sql`update otp_challenges set created_at = created_at - interval '1 hour' where destination = ${destination}`,
  )
}

const wrongFor = (code: string) => (code === '000000' ? '000001' : '000000')

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 1)
  const saved = Object.fromEntries(Object.keys(TEST_ENV).map((key) => [key, process.env[key]]))
  Object.assign(process.env, TEST_ENV)
  try {
    codes = memoryTransport()
    app = await buildApp({ db: harness.handle.db, env: harness.env, otpTransport: codes })
    noSms = await buildApp({ db: harness.handle.db, env: harness.env, otpTransport: unconfiguredTransport })
    await app.ready()
    await noSms.ready()
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
  for (const row of await rows<{ id: string; email: string }>(sql`select id, email from users`)) {
    userIds.set(row.email, row.id)
  }
  const provisioner = systemPrincipal(SEED.orgId, SEED.systemUserId)
  for (const email of [MANAGER, FINANCE, HR]) {
    await app.auth.service.setPassword(provisioner, { userId: userIds.get(email) as string }, PASSWORD, {})
    const signedIn = await call('POST', '/auth/login', undefined, { email, password: PASSWORD })
    expect(signedIn.statusCode, signedIn.body).toBe(200)
    bearers.set(email, signedIn.json().accessToken)
  }
}, 120_000)

afterAll(async () => {
  await app?.close()
  await noSms?.close()
  await admin?.close()
  await harness?.close()
})

describe('the holder sets their own number', () => {
  it('adds a number, and a code texted to it then signs them in', async () => {
    const number = fakeNumber()
    expect((await call('GET', '/auth/sign-in-number', bearers.get(MANAGER))).json()).toEqual({
      number: null,
      canSendCode: true,
    })

    const sent = await requestCode(MANAGER, number.typed)
    expect(sent.statusCode, sent.body).toBe(202)
    expect(sent.json().destination).toMatch(/^\*+\d{3}$/)
    expect(sent.body).not.toContain(number.stored)
    const code = codes.codeFor(number.stored) as string
    expect(sent.body).not.toContain(code)
    /* Asked for, not proven: nothing is stored yet. */
    expect(await storedNumber(MANAGER)).toBeNull()

    const saved = await confirm(MANAGER, { challengeId: sent.json().challengeId, phone: number.typed, code })
    expect(saved.statusCode, saved.body).toBe(200)
    expect(saved.json().number).toMatch(/^\*+\d{3}$/)
    expect(await storedNumber(MANAGER)).toBe(number.stored)

    await endCooldown(number.stored)
    const signedIn = await signInByCode(number.stored)
    expect(signedIn.statusCode, signedIn.body).toBe(200)
    expect(signedIn.json().accessToken).toBeTypeOf('string')
    expect(signedIn.json().user.email).toBe(MANAGER)
  })

  it('changes it: the new number signs in and the old one no longer does', async () => {
    const before = await storedNumber(MANAGER) as string
    const next = await giveNumber(MANAGER)
    expect(await storedNumber(MANAGER)).toBe(next.stored)

    await endCooldown(before)
    expect((await signInByCode(before)).statusCode).toBe(401)
    await endCooldown(next.stored)
    expect((await signInByCode(next.stored)).json().user.email).toBe(MANAGER)
  })

  it('removes it on the password alone, and phone sign-in stops', async () => {
    const number = await storedNumber(MANAGER) as string
    const remove = (currentPassword: string, target = app) =>
      call('POST', '/auth/sign-in-number/remove', bearers.get(MANAGER), { currentPassword }, target)

    const wrong = await remove('not-the-password')
    expect(wrong.statusCode).toBe(400)
    expect(wrong.json().error).toMatchObject({ code: 'invalid_credentials', field: 'currentPassword' })
    expect(await storedNumber(MANAGER)).toBe(number)

    /* Works with no SMS service too: it sends nothing. */
    expect((await remove(PASSWORD, noSms)).statusCode).toBe(204)
    expect(await storedNumber(MANAGER)).toBeNull()
    await endCooldown(number)
    expect((await signInByCode(number)).statusCode).toBe(401)
    expect((await remove(PASSWORD)).statusCode).toBe(404)
  })

  it('leaves one audit line per change, with neither the number nor the code in it', async () => {
    const events = await auditEvents(MANAGER)
    expect(events.map((row) => row.after.event)).toEqual([
      'sign_in_number_added',
      'sign_in_number_changed',
      'sign_in_number_removed',
    ])
    expect(events.every((row) => row.actor_id === userIds.get(MANAGER))).toBe(true)
    /* No run of digits long enough to be a number or a code. */
    expect(JSON.stringify(events.map((row) => row.after))).not.toMatch(/\d{4,}/)
  })

  it('works for a role that cannot see the other accounts, and still finds the number taken', async () => {
    const taken = await giveNumber(FINANCE)
    const technician = await harness.token('technician', { sub: SEED.techUserId })
    const provisioner = systemPrincipal(SEED.orgId, SEED.systemUserId)
    await app.auth.service.setPassword(provisioner, { userId: SEED.techUserId }, PASSWORD, {})
    const ask = (phone: string) =>
      call('POST', '/auth/sign-in-number/request-code', technician, { currentPassword: PASSWORD, phone })
    expect((await ask(taken.typed)).statusCode).toBe(409)

    const own = fakeNumber()
    const sent = await ask(own.typed)
    expect(sent.statusCode, sent.body).toBe(202)
    const saved = await call('POST', '/auth/sign-in-number/confirm', technician, {
      challengeId: sent.json().challengeId,
      phone: own.typed,
      code: codes.codeFor(own.stored),
    })
    expect(saved.statusCode, saved.body).toBe(200)
    const [row] = await rows<{ phone: string }>(sql`select phone from users where id = ${SEED.techUserId}`)
    expect(row?.phone).toBe(own.stored)
  })
})

describe('what is refused before a code goes out', () => {
  it('a wrong password, and then every attempt once the shared budget is spent', async () => {
    const number = fakeNumber()
    const wrong = await requestCode(HR, number.typed, 'not-the-password')
    expect(wrong.statusCode).toBe(400)
    expect(wrong.json().error).toMatchObject({ code: 'invalid_credentials', field: 'currentPassword' })
    expect(wrong.json().error.messages.ar).toBeTypeOf('string')
    expect(codes.codeFor(number.stored)).toBeUndefined()

    const max = loadAuthConfig().LOGIN_MAX_ATTEMPTS
    for (let attempt = 1; attempt < max; attempt += 1) await requestCode(HR, number.typed, 'not-the-password')
    const locked = await requestCode(HR, number.typed)
    expect(locked.statusCode, locked.body).toBe(429)
    expect(Number(locked.headers['retry-after'])).toBeGreaterThan(0)
    expect(codes.codeFor(number.stored)).toBeUndefined()
    /* Its own budget: signing in with the password is not locked by it. */
    expect((await call('POST', '/auth/login', undefined, { email: HR, password: PASSWORD })).statusCode).toBe(200)
    await rows(sql`delete from login_throttle`)
  })

  it('a number that is not one, the current one, and one already used — without saying whose', async () => {
    const invalid = await requestCode(HR, '12')
    expect(invalid.statusCode).toBe(400)
    expect(invalid.json().error.field).toBe('phone')

    const mine = await giveNumber(HR)
    expect((await requestCode(HR, mine.stored)).statusCode).toBe(409)

    const taken = await storedNumber(FINANCE) as string
    const refused = await requestCode(HR, taken)
    expect(refused.statusCode).toBe(409)
    expect(refused.json().error).toMatchObject({ code: 'conflict', field: 'phone' })
    const [holder] = await rows<{ name: string }>(sql`select name from users where id = ${userIds.get(FINANCE)}`)
    for (const secret of [holder?.name as string, FINANCE, userIds.get(FINANCE) as string, taken]) {
      expect(refused.body).not.toContain(secret)
    }
    expect(await storedNumber(HR)).toBe(mine.stored)
  })

  it('a second code to the same number inside the resend cooldown', async () => {
    const number = fakeNumber()
    expect((await requestCode(HR, number.typed)).statusCode).toBe(202)
    const again = await requestCode(HR, number.typed)
    expect(again.statusCode).toBe(429)
    expect(Number(again.headers['retry-after'])).toBeGreaterThan(0)
  })

  it('everything, with no SMS service: it says so and nothing is written', async () => {
    const count = async () =>
      (
        await rows<{ challenges: number; throttled: number; audits: number }>(
          sql`select (select count(*)::int from otp_challenges) as challenges,
                     (select count(*)::int from login_throttle) as throttled,
                     (select count(*)::int from audit_log) as audits`,
        )
      )[0]
    const before = { counts: await count(), number: await storedNumber(HR) }
    const status = await call('GET', '/auth/sign-in-number', bearers.get(HR), undefined, noSms)
    expect(status.json().canSendCode).toBe(false)
    for (const password of [PASSWORD, 'not-the-password']) {
      const refused = await requestCode(HR, fakeNumber().typed, password, noSms)
      expect(refused.statusCode).toBe(503)
      expect(refused.json().error.code).toBe('external_dependency_unavailable')
    }
    expect({ counts: await count(), number: await storedNumber(HR) }).toEqual(before)
  })
})

describe('the code', () => {
  it('is refused when wrong, and dies after too many wrong tries', async () => {
    const before = await storedNumber(HR)
    const number = fakeNumber()
    const { challengeId } = (await requestCode(HR, number.typed)).json()
    const code = codes.codeFor(number.stored) as string
    const attempt = (value: string) => confirm(HR, { challengeId, phone: number.typed, code: value })

    const wrong = await attempt(wrongFor(code))
    expect(wrong.statusCode).toBe(400)
    expect(wrong.json().error).toMatchObject({ code: 'invalid_credentials', field: 'code' })
    for (let tries = 1; tries < loadAuthConfig().OTP_MAX_ATTEMPTS; tries += 1) await attempt(wrongFor(code))
    const right = await attempt(code)
    expect(right.statusCode).toBe(400)
    expect(right.json().error.message).toMatch(/Too many/)
    expect(await storedNumber(HR)).toBe(before)
  })

  it('is refused when it has expired', async () => {
    const before = await storedNumber(HR)
    const number = fakeNumber()
    const anHourAgo = new Date(Date.now() - 60 * 60_000)
    const old = await withAuthPlane(harness.handle.db, (tx) =>
      issueChallenge(
        tx,
        {
          channel: 'approval',
          destination: number.stored,
          binding: { purpose: 'sign_in_number', subjectId: userIds.get(HR) as string },
        },
        loadAuthConfig(),
        anHourAgo,
      ),
    )
    const refused = await confirm(HR, { challengeId: old.id, phone: number.typed, code: old.code })
    expect(refused.statusCode).toBe(400)
    expect(refused.json().error.message).toMatch(/expired/)
    expect(await storedNumber(HR)).toBe(before)
  })

  it('works once', async () => {
    const number = fakeNumber()
    const { challengeId } = (await requestCode(HR, number.typed)).json()
    const body = { challengeId, phone: number.typed, code: codes.codeFor(number.stored) as string }
    expect((await confirm(HR, body)).statusCode).toBe(200)
    expect((await confirm(HR, body)).statusCode).toBe(400)
  })

  it('is bound to the number and the account it was asked for', async () => {
    const before = { hr: await storedNumber(HR), finance: await storedNumber(FINANCE) }
    const number = fakeNumber()
    const { challengeId } = (await requestCode(HR, number.typed)).json()
    const code = codes.codeFor(number.stored) as string
    /* Another number, the same person. */
    expect((await confirm(HR, { challengeId, phone: fakeNumber().typed, code })).statusCode).toBe(400)
    /* The same number, another person. */
    expect((await confirm(FINANCE, { challengeId, phone: number.typed, code })).statusCode).toBe(400)
    expect({ hr: await storedNumber(HR), finance: await storedNumber(FINANCE) }).toEqual(before)
    /* Neither mismatch spent it. */
    expect((await confirm(HR, { challengeId, phone: number.typed, code })).statusCode).toBe(200)
  })

  it('is bound to its purpose: not a sign-in code, and a sign-in code is not one of these', async () => {
    const mine = await storedNumber(HR) as string
    await endCooldown(mine)
    const number = fakeNumber()
    const sent = (await requestCode(HR, number.typed)).json()
    const code = codes.codeFor(number.stored) as string
    for (const purpose of [undefined, 'login']) {
      const spent = await call('POST', '/auth/verify-otp', undefined, { destination: number.stored, otp: code, purpose })
      expect(spent.statusCode).toBe(401)
    }

    const other = fakeNumber()
    await call('POST', '/auth/request-otp', undefined, { channel: 'sms', destination: other.stored, purpose: 'login' })
    const [login] = await rows<{ id: string }>(sql`select id from otp_challenges where destination = ${other.stored}`)
    const crossed = await confirm(HR, {
      challengeId: login?.id as string,
      phone: other.typed,
      code: codes.codeFor(other.stored) as string,
    })
    expect(crossed.statusCode).toBe(400)
    expect(await storedNumber(HR)).toBe(mine)
    expect((await confirm(HR, { challengeId: sent.challengeId, phone: number.typed, code })).statusCode).toBe(200)
  })

  it('does not take a number somebody else in the organization stored first', async () => {
    const number = fakeNumber()
    const before = await storedNumber(FINANCE)
    const hr = (await requestCode(HR, number.typed)).json()
    const hrCode = codes.codeFor(number.stored) as string
    const finance = await withAuthPlane(harness.handle.db, (tx) =>
      issueChallenge(
        tx,
        {
          channel: 'approval',
          destination: number.stored,
          binding: { purpose: 'sign_in_number', subjectId: userIds.get(FINANCE) as string },
        },
        { ...loadAuthConfig(), OTP_RESEND_SECONDS: 0 },
      ),
    )
    expect((await confirm(HR, { challengeId: hr.challengeId, phone: number.typed, code: hrCode })).statusCode).toBe(200)
    const late = await confirm(FINANCE, { challengeId: finance.id, phone: number.typed, code: finance.code })
    expect(late.statusCode, late.body).toBe(409)
    expect(late.json().error.field).toBe('phone')
    expect(await storedNumber(FINANCE)).toBe(before)
  })
})

describe('who may not', () => {
  it('a support session acting as someone else changes nothing, and may still look', async () => {
    const before = await storedNumber(HR)
    const operator = await harness.token('superadmin', { sub: userIds.get(OPERATOR) })
    const started = await call('POST', '/platform/impersonation', operator, {
      userId: userIds.get(HR),
      reason: 'Test: cannot sign in by phone',
      minutes: 15,
    })
    expect(started.statusCode, started.body).toBe(201)
    const support = started.json().accessToken
    const number = fakeNumber()
    for (const [url, body] of [
      ['/auth/sign-in-number/request-code', { currentPassword: PASSWORD, phone: number.typed }],
      ['/auth/sign-in-number/confirm', { challengeId: '01J0000000', phone: number.typed, code: '000000' }],
      ['/auth/sign-in-number/remove', { currentPassword: PASSWORD }],
    ] as const) {
      const refused = await call('POST', url, support, body)
      expect(refused.statusCode, refused.body).toBe(403)
      expect(refused.json().error.code).toBe('impersonation_blocked')
    }
    expect(codes.codeFor(number.stored)).toBeUndefined()
    expect(await storedNumber(HR)).toBe(before)
    expect((await call('GET', '/auth/sign-in-number', support)).statusCode).toBe(200)
  })

  it('a customer account, whose number its PIN and passkey changes rely on', async () => {
    const [customer] = await rows<{ id: string; customer_id: string }>(
      sql`select id, customer_id from users where email = 'ahmed@example.sa'`,
    )
    const bearer = await harness.token('customer', { sub: customer?.id, customerId: customer?.customer_id })
    expect((await call('GET', '/auth/sign-in-number', bearer)).statusCode).toBe(403)
    const refused = await call('POST', '/auth/sign-in-number/request-code', bearer, {
      currentPassword: PASSWORD,
      phone: fakeNumber().typed,
    })
    expect(refused.statusCode).toBe(403)
  })

  it('anyone not signed in', async () => {
    expect((await call('GET', '/auth/sign-in-number')).statusCode).toBe(401)
    expect((await call('POST', '/auth/sign-in-number/remove', undefined, { currentPassword: 'x' })).statusCode).toBe(401)
  })
})

describe('another organization', () => {
  it('keeps its own numbers: the same one can be added there, and changing it moves nobody else', async () => {
    const shared = await giveNumber(FINANCE)
    const email = 'owner@other-workshop.test'
    const registered = await call('POST', '/auth/register', undefined, {
      name: 'Other Owner',
      email,
      password: PASSWORD,
      organizationName: 'Another workshop',
    })
    expect(registered.statusCode, registered.body).toBe(201)
    bearers.set(email, registered.json().accessToken)
    userIds.set(email, registered.json().user.id)

    await endCooldown(shared.stored)
    const sent = await requestCode(email, shared.typed)
    /* Not "already used": that would tell one workshop about another. */
    expect(sent.statusCode, sent.body).toBe(202)
    const saved = await confirm(email, {
      challengeId: sent.json().challengeId,
      phone: shared.typed,
      code: codes.codeFor(shared.stored) as string,
    })
    expect(saved.statusCode, saved.body).toBe(200)
    expect(await storedNumber(FINANCE)).toBe(shared.stored)

    const removed = await call('POST', '/auth/sign-in-number/remove', bearers.get(email), { currentPassword: PASSWORD })
    expect(removed.statusCode).toBe(204)
    expect(await storedNumber(FINANCE)).toBe(shared.stored)
    await endCooldown(shared.stored)
    expect((await signInByCode(shared.stored)).json().user.email).toBe(FINANCE)
  })
})
