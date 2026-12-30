/** Phone sign-in for a number that holds accounts in several organizations
 *  (`src/auth/phone-accounts.ts`), over HTTP against a real PostgreSQL.
 *
 *  Such a person used to be refused with "That phone number or code is not
 *  correct" whatever they typed. They are now asked which organization they
 *  mean, and these tests hold what must stay true around that question: no
 *  session before the answer, no organization named without the code, and a
 *  ticket that opens one session at most. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { withAuthPlane } from '../src/auth/context'
import { memoryTransport, type MemoryTransport } from '../src/auth/otp'
import { createDb, type DbHandle } from '../src/db/client'
import { organizations, userMfa, users } from '../src/db/schema'
import { resetDatabase } from './harness'

let app: FastifyInstance
let handle: DbHandle
let codes: MemoryTransport
let serial = 0

function post(url: string, body: unknown) {
  return app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: { 'content-type': 'application/json' },
    payload: JSON.stringify(body),
  })
}

/** A new organization with one owner holding `phone`. */
async function workshop(phone: string, name: string) {
  serial += 1
  const answer = await post('/auth/register', {
    name: `Owner ${serial}`,
    email: `phone-orgs-${serial}@example.sa`,
    password: 'correct-horse-battery-staple',
    phone,
    organizationName: name,
  })
  expect(answer.statusCode, answer.body).toBe(201)
  const { id, orgId } = answer.json().user as { id: string; orgId: string }
  return { id, orgId, name }
}

const newPhone = () => `+9665500${String(10_000 + (serial += 1)).padStart(5, '0')}`

async function signInWithCode(phone: string) {
  const issued = await post('/auth/request-otp', { channel: 'sms', destination: phone, purpose: 'login' })
  expect(issued.statusCode, issued.body).toBe(202)
  return post('/auth/verify-otp', { destination: phone, otp: codes.codeFor(phone), purpose: 'login' })
}

const choose = (choiceToken: string, orgId: string) => post('/auth/verify-otp/organization', { choiceToken, orgId })

const plane = <T>(fn: Parameters<typeof withAuthPlane<T>>[1]) => withAuthPlane(handle.db, fn)

beforeAll(async () => {
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  const env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  codes = memoryTransport()
  app = await buildApp({ db: handle.db, env, otpTransport: codes })
  await app.ready()
})

afterAll(async () => {
  await app?.close()
  await handle?.close()
})

describe('a number with accounts in two organizations', () => {
  it('names both once the code is right, and opens no session yet', async () => {
    const phone = newPhone()
    const b = await workshop(phone, 'Beta Workshop')
    const a = await workshop(phone, 'Alpha Workshop')
    const answer = await signInWithCode(phone)
    expect(answer.statusCode, answer.body).toBe(200)
    const body = answer.json()
    expect(Object.keys(body).sort()).toEqual(['choiceToken', 'orgChoiceRequired', 'organizations'])
    expect(body.orgChoiceRequired).toBe(true)
    expect(body.organizations).toEqual([
      { orgId: a.orgId, name: 'Alpha Workshop', nameAr: null, role: 'owner' },
      { orgId: b.orgId, name: 'Beta Workshop', nameAr: null, role: 'owner' },
    ])
    expect(answer.headers['set-cookie'] ?? '').not.toMatch(/refresh/i)
  })

  it('opens the chosen account, and only once', async () => {
    const phone = newPhone()
    const a = await workshop(phone, 'Choice A')
    const b = await workshop(phone, 'Choice B')
    const { choiceToken } = (await signInWithCode(phone)).json()
    const opened = await choose(choiceToken, b.orgId)
    expect(opened.statusCode, opened.body).toBe(200)
    expect(opened.json().user).toMatchObject({ id: b.id, orgId: b.orgId })
    const me = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { authorization: `Bearer ${opened.json().accessToken}` },
    })
    expect(me.json().user.orgId).toBe(b.orgId)

    for (const again of [a.orgId, b.orgId]) {
      const replay = await choose(choiceToken, again)
      expect(replay.statusCode).toBe(401)
      expect(replay.json()).not.toHaveProperty('accessToken')
    }
  })

  it('lets one of two simultaneous choices through', async () => {
    const phone = newPhone()
    const a = await workshop(phone, 'Race A')
    const b = await workshop(phone, 'Race B')
    const { choiceToken } = (await signInWithCode(phone)).json()
    const answers = await Promise.all([a, b, a, b].map((org) => choose(choiceToken, org.orgId)))
    expect(answers.map((answer) => answer.statusCode).sort()).toEqual([200, 401, 401, 401])
  })

  it('names nothing to a wrong code', async () => {
    const phone = newPhone()
    await workshop(phone, 'Secret A')
    await workshop(phone, 'Secret B')
    await post('/auth/request-otp', { channel: 'sms', destination: phone, purpose: 'login' })
    const wrong = codes.codeFor(phone) === '111111' ? '222222' : '111111'
    const answer = await post('/auth/verify-otp', { destination: phone, otp: wrong, purpose: 'login' })
    expect(answer.statusCode).toBe(401)
    expect(answer.body).not.toMatch(/Secret/)
  })

  it('refuses an organization the number holds nothing in, and leaves the ticket good', async () => {
    const phone = newPhone()
    const a = await workshop(phone, 'Own A')
    await workshop(phone, 'Own B')
    const stranger = await workshop(newPhone(), 'Not Theirs')
    const { choiceToken } = (await signInWithCode(phone)).json()
    const refused = await choose(choiceToken, stranger.orgId)
    expect(refused.statusCode).toBe(401)
    /* The same words as an organization that does not exist. */
    const missing = await choose(choiceToken, ulid())
    expect(missing.json().error.message).toBe(refused.json().error.message)
    expect((await choose(choiceToken, a.orgId)).statusCode).toBe(200)
  })

  it('refuses a forged ticket and any other token in its place', async () => {
    const phone = newPhone()
    const a = await workshop(phone, 'Forged A')
    const mfaToken = await app.auth.signer.signMfaTicket({ userId: a.id, orgId: a.orgId })
    for (const token of ['x'.repeat(60), mfaToken]) {
      expect((await choose(token, a.orgId)).statusCode).toBe(401)
    }
    const choice = await app.auth.signer.signOrgChoiceTicket({ challengeId: ulid(), phone, attempts: 1 })
    /* Signed by us but naming no verified code. */
    expect((await choose(choice, a.orgId)).statusCode).toBe(401)
    expect(await app.auth.signer.verifyMfaTicket(choice)).toBeNull()
  })

  it('refuses an account disabled, or whose number moved, after the list was shown', async () => {
    const phone = newPhone()
    const a = await workshop(phone, 'Moved A')
    const b = await workshop(phone, 'Disabled B')
    const c = await workshop(phone, 'Still C')
    const { choiceToken } = (await signInWithCode(phone)).json()
    await plane(async (tx) => {
      await tx.update(users).set({ phone: newPhone() }).where(eq(users.id, a.id))
      await tx.update(users).set({ status: 'suspended' }).where(eq(users.id, b.id))
    })
    expect((await choose(choiceToken, a.orgId)).statusCode).toBe(401)
    expect((await choose(choiceToken, b.orgId)).statusCode).toBe(401)
    expect((await choose(choiceToken, c.orgId)).statusCode).toBe(200)
  })

  it('still asks the chosen account for its authenticator', async () => {
    const phone = newPhone()
    const a = await workshop(phone, 'Two Step A')
    const b = await workshop(phone, 'Two Step B')
    await plane((tx) =>
      tx.insert(userMfa).values({
        id: ulid(),
        orgId: a.orgId,
        branchId: null,
        userId: a.id,
        totpSecretSealed: 'sealed',
        totpConfirmedAt: new Date(),
        createdBy: a.id,
        updatedBy: a.id,
      }),
    )
    const first = (await signInWithCode(phone)).json()
    expect(first.organizations).toHaveLength(2)
    const owed = await choose(first.choiceToken, a.orgId)
    expect(owed.statusCode, owed.body).toBe(200)
    expect(owed.json()).toMatchObject({ mfaRequired: true })
    expect(owed.json()).not.toHaveProperty('accessToken')
    expect((await choose(first.choiceToken, b.orgId)).statusCode).toBe(401)
  })
})

describe('accounts that cannot be opened', () => {
  it.each([
    ['disabled account', (org: { id: string; orgId: string }) =>
      plane((tx) => tx.update(users).set({ status: 'suspended' }).where(eq(users.id, org.id)))],
    ['expired account', (org: { id: string; orgId: string }) =>
      plane((tx) => tx.update(users).set({ expiresAt: new Date(Date.now() - 60_000) }).where(eq(users.id, org.id)))],
    ['suspended organization', (org: { id: string; orgId: string }) =>
      plane((tx) => tx.update(organizations).set({ status: 'suspended' }).where(eq(organizations.id, org.orgId)))],
  ])('are not offered: a %s leaves one, which opens without a question', async (_name, close) => {
    const phone = newPhone()
    const closed = await workshop(phone, 'Closed')
    const open = await workshop(phone, 'Open')
    await close(closed)
    const answer = await signInWithCode(phone)
    expect(answer.statusCode, answer.body).toBe(200)
    expect(answer.json().user).toMatchObject({ orgId: open.orgId })
  })

  it('are refused when there is nothing else', async () => {
    const phone = newPhone()
    const orgs = [await workshop(phone, 'Gone A'), await workshop(phone, 'Gone B')]
    for (const org of orgs) {
      await plane((tx) => tx.update(users).set({ status: 'suspended' }).where(eq(users.id, org.id)))
    }
    const answer = await signInWithCode(phone)
    expect(answer.statusCode).toBe(401)
    expect(answer.json().error.message).toBe('This account is not active.')
  })
})
