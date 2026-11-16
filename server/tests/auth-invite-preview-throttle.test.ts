/** `GET /auth/invite/:token` counts wrong guesses (S-02).
 *
 *  A recovery token is `<challengeId>.<code>`: a ULID nobody can guess, and
 *  six digits anybody can. Every *consuming* path through that code —
 *  `acceptInvite`, `resetPassword` — settles it through `otp.ts`, which
 *  increments `otp_challenges.attempts` under `SELECT … FOR UPDATE` and
 *  declares the row exhausted at `OTP_MAX_ATTEMPTS`. That half of the finding
 *  was already closed before this work.
 *
 *  `peekRecoveryToken` is the exception, and deliberately so: opening the
 *  acceptance screen must not burn a live invite. But it is reached from a
 *  public route that answers 200-with-a-name on a correct code and 404 on a
 *  wrong one, and counted nothing — a free oracle over the six digits. Guess
 *  here where it is free, then spend the single hit at `/accept` with all of
 *  `OTP_MAX_ATTEMPTS` still unused. The only brake was the per-minute route
 *  limiter, which resets every minute.
 *
 *  So the guesses are counted where the challenge row will not count them: on
 *  `LoginThrottle`, the same cross-instance `login_throttle` lockout sign-in
 *  uses, keyed on the challenge id. What that buys and what it costs are both
 *  asserted here, because the costs are the reason this could have been done
 *  wrong:
 *
 *  - a wrong guess counts, and the budget runs out (429, with a retry hint);
 *  - a *correct* code settles the reservation, so opening one's own invite
 *    link repeatedly costs nothing — otherwise the feature would lock
 *    invitees out of their own link by being used normally;
 *  - a token naming no challenge at all is not counted, or a caller could burn
 *    an id's budget without ever naming that id;
 *  - `/accept` keeps its own counter, so a preview lockout never shuts the
 *    invitee out of the thing the link is actually for.
 *
 *  `LOGIN_MAX_ATTEMPTS` is turned down and the route limiter turned up, so
 *  what refuses these requests is the lockout under test and not the rate
 *  limiter sitting in front of it. `loadAuthConfig` reads `process.env` when an
 *  app is built, so the knobs are set around `buildApp`.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { SignJWT } from 'jose'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { withAuthPlane } from '../src/auth/context'
import { memoryTransport, splitRecoveryToken, type MemoryTransport } from '../src/auth/otp'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { principalId, resetDatabase, SEED } from './harness'

/** Low enough to exhaust in a test, high enough to leave room for a success. */
const MAX_ATTEMPTS = 3

let env: Env
let handle: DbHandle
let app: FastifyInstance
let codes: MemoryTransport

async function ownerToken(): Promise<string> {
  return new SignJWT({ role: 'owner', org_id: SEED.orgId, branch_id: SEED.mainBranchId, name: 'owner tester' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(principalId('owner'))
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(new TextEncoder().encode(env.JWT_SECRET as string))
}

/** Invites a new member of staff and returns the `<id>.<code>` link token. */
async function inviteStaff(email: string): Promise<string> {
  const created = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/staff',
    headers: { authorization: `Bearer ${await ownerToken()}`, 'content-type': 'application/json' },
    payload: JSON.stringify({ name: 'Throttle Hire', email, role: 'advisor', mode: 'invite' }),
  })
  expect(created.statusCode, created.body).toBe(201)
  const token = codes.codeFor(email)
  expect(token).toBeTypeOf('string')
  return token as string
}

function preview(token: string, remoteAddress = '127.0.0.1') {
  return app.inject({ method: 'GET', url: `/api/v1/auth/invite/${token}`, remoteAddress })
}

/** The same challenge id, with a six-digit code that is not the real one. */
function wrongGuess(token: string): string {
  const parts = splitRecoveryToken(token)
  if (!parts) throw new Error('fixture token is not a recovery token')
  /* Derived from the real code so it can never collide with it. */
  const wrong = String((Number(parts.code) + 1) % 1_000_000).padStart(6, '0')
  expect(wrong).not.toBe(parts.code)
  return `${parts.id}.${wrong}`
}

async function throttleCount(): Promise<number> {
  const rows = (await withAuthPlane(handle.db, (tx) =>
    tx.execute(sql`select count(*)::int as n from login_throttle`),
  )) as unknown as { n: number }[]
  return rows[0]!.n
}

beforeAll(async () => {
  /* The route limiter is a separate, coarser defence. Turned up so that every
   * 429 in this file comes from the lockout. */
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.LOGIN_MAX_ATTEMPTS = String(MAX_ATTEMPTS)
  /* A large per-IP budget, so the *account* counter — the challenge id — is
   * what exhausts, and the assertions are about the key under test. */
  process.env.LOGIN_IP_MAX_ATTEMPTS = '10000'

  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  codes = memoryTransport()
  app = await buildApp({ db: handle.db, env, otpTransport: codes })
  await app.ready()
}, 180_000)

beforeEach(async () => {
  await withAuthPlane(handle.db, (tx) => tx.execute(sql`delete from login_throttle`))
  codes.clear()
})

afterAll(async () => {
  await app?.close()
  await handle?.close()
  delete process.env.LOGIN_MAX_ATTEMPTS
  delete process.env.LOGIN_IP_MAX_ATTEMPTS
})

describe('invite preview — wrong guesses are counted', () => {
  it('answers 404 for a wrong code and records the attempt', async () => {
    const token = await inviteStaff(`throttle-one-${Date.now()}@salisauto.sa`)
    expect(await throttleCount()).toBe(0)

    const response = await preview(wrongGuess(token))

    expect(response.statusCode).toBe(404)
    /* The oracle still answers, but it is no longer free. */
    expect(await throttleCount()).toBeGreaterThan(0)
  })

  it('exhausts the budget and then refuses with 429 and a retry hint', async () => {
    const token = await inviteStaff(`throttle-two-${Date.now()}@salisauto.sa`)
    const guess = wrongGuess(token)

    /* The budget: every attempt up to and including the last is admitted, and
     * answers the ordinary 404. */
    for (let i = 0; i < MAX_ATTEMPTS; i += 1) {
      expect(await preview(guess).then((r) => r.statusCode)).toBe(404)
    }

    const refused = await preview(guess)
    expect(refused.statusCode).toBe(429)
    expect(refused.json()).toMatchObject({ error: { code: 'rate_limited' } })
    /* A retry hint, so a client can behave rather than spin. */
    const retryAfter = Number(refused.headers['retry-after'])
    expect(Number.isFinite(retryAfter)).toBe(true)
    expect(retryAfter).toBeGreaterThan(0)
  })

  it('refuses the *correct* token too once the budget is spent', async () => {
    /* The lockout is on the challenge, not on the answer: once spent, the
     * right code is refused as well, which is what makes the oracle useless.
     * A guesser cannot tell "locked" from "wrong" by trying a candidate. */
    const token = await inviteStaff(`throttle-three-${Date.now()}@salisauto.sa`)
    const guess = wrongGuess(token)
    for (let i = 0; i <= MAX_ATTEMPTS; i += 1) await preview(guess)

    expect(await preview(token).then((r) => r.statusCode)).toBe(429)
  })

  it('does not count a token that names no challenge', async () => {
    /* No `.` at all names no challenge id, so counting it would let a caller
     * spend an id's budget without ever naming that id. */
    expect(await preview('not-a-recovery-token').then((r) => r.statusCode)).toBe(404)
    expect(await throttleCount()).toBe(0)
  })
})

describe('invite preview — a correct code costs nothing', () => {
  it('previews repeatedly without ever locking the invitee out', async () => {
    const email = `throttle-good-${Date.now()}@salisauto.sa`
    const token = await inviteStaff(email)

    /* Comfortably more than the budget. Each one settles its own reservation,
     * so the account counter never accumulates — if `succeed` were not called,
     * the acceptance screen would lock itself out by being opened. */
    for (let i = 0; i < MAX_ATTEMPTS * 3; i += 1) {
      const response = await preview(token)
      expect(response.statusCode, `preview ${i} of ${MAX_ATTEMPTS * 3}`).toBe(200)
      expect(response.json()).toMatchObject({ email, name: 'Throttle Hire' })
    }
  })

  it('forgives the wrong guesses that came before it', async () => {
    const token = await inviteStaff(`throttle-mixed-${Date.now()}@salisauto.sa`)
    const guess = wrongGuess(token)

    /* One short of the budget, then the real thing. */
    for (let i = 0; i < MAX_ATTEMPTS - 1; i += 1) {
      expect(await preview(guess).then((r) => r.statusCode)).toBe(404)
    }
    expect(await preview(token).then((r) => r.statusCode)).toBe(200)

    /* The account row is cleared by the success, so the full budget is
     * available again — a genuine invitee who mistyped the link once is not
     * one attempt away from being locked out for the rest of the window. */
    for (let i = 0; i < MAX_ATTEMPTS; i += 1) {
      expect(await preview(guess).then((r) => r.statusCode), `post-success guess ${i}`).toBe(404)
    }
  })

  it('leaves the acceptance path working after a preview lockout', async () => {
    /* The accepted consequence, pinned so it stays accepted. Preview and
     * accept count on different mechanisms — `login_throttle` and
     * `otp_challenges.attempts` — so burning the preview budget for an invite
     * must not shut the invitee out of the link's actual purpose. */
    const email = `throttle-accept-${Date.now()}@salisauto.sa`
    const token = await inviteStaff(email)
    const guess = wrongGuess(token)
    for (let i = 0; i <= MAX_ATTEMPTS; i += 1) await preview(guess)
    expect(await preview(token).then((r) => r.statusCode)).toBe(429)

    const accepted = await app.inject({
      method: 'POST',
      url: `/api/v1/auth/invite/${token}/accept`,
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ password: 'a-long-and-entirely-adequate-password' }),
    })
    expect(accepted.statusCode, accepted.body).toBe(200)
  })
})
