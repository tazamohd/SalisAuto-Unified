/** Login lockout, shared through PostgreSQL (S4-T6).
 *
 *  The lockout used to be a Map inside one process keyed on `email|ip`. The
 *  properties that change with the move are the ones checked here, all against
 *  a real database and through HTTP:
 *
 *  - two API instances sharing one database share one count;
 *  - rotating the source IP does not reset an account's count;
 *  - the per-IP budget is independent of the per-account one;
 *  - an unknown address locks exactly like a known one (no enumeration);
 *  - locks expire, success resets the account counter, increments are atomic;
 *  - a parallel burst is bounded: attempts are reserved before the password is
 *    verified, so at most LOGIN_MAX_ATTEMPTS guesses are ever evaluated;
 *  - the table is invisible to anything but the auth plane, and holds digests
 *    rather than addresses.
 *
 *  `loadAuthConfig` reads `process.env` when an app is built, so each test sets
 *  the knobs it needs, builds its own app(s), and restores the environment in
 *  `finally`.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { withAuthPlane } from '../src/auth/context'
import { memoryTransport } from '../src/auth/otp'
import { createDb, type DbHandle } from '../src/db/client'
import { users } from '../src/db/schema'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import type { Env } from '../src/env'
import { resetDatabase, SEED } from './harness'

const PASSWORD = 'correct-horse-battery-staple'
const OWNER = 'owner@salisauto.sa'

let env: Env
let handle: DbHandle
const opened: FastifyInstance[] = []
const extraDbs: DbHandle[] = []

async function appWith(knobs: Record<string, string>, db: DbHandle = handle): Promise<FastifyInstance> {
  const saved = new Map<string, string | undefined>()
  for (const [key, value] of Object.entries(knobs)) {
    saved.set(key, process.env[key])
    process.env[key] = value
  }
  try {
    const app = await buildApp({ db: db.db, env, otpTransport: memoryTransport() })
    await app.ready()
    opened.push(app)
    return app
  } finally {
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
}

function attempt(app: FastifyInstance, email: string, password: string, remoteAddress = '127.0.0.1') {
  return app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    remoteAddress,
    headers: { 'content-type': 'application/json' },
    payload: JSON.stringify({ email, password }),
  })
}

async function throttleRows() {
  return (await withAuthPlane(handle.db, (tx) =>
    tx.execute(sql`select kind, subject_hash, failures, window_started_at, locked_until from login_throttle`),
  )) as unknown as {
    kind: string
    subject_hash: string
    failures: number
    window_started_at: Date | string
    locked_until: Date | string | null
  }[]
}

beforeAll(async () => {
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)
  const setup = await appWith({})
  const [owner] = await withAuthPlane(handle.db, (tx) =>
    tx.select({ id: users.id }).from(users).where(sql`${users.email} = ${OWNER}`),
  )
  await setup.auth.service.setPassword(
    systemPrincipal(SEED.orgId, SEED.systemUserId),
    { userId: owner!.id },
    PASSWORD,
    {},
  )
})

beforeEach(async () => {
  await withAuthPlane(handle.db, (tx) => tx.execute(sql`delete from login_throttle`))
})

afterAll(async () => {
  for (const app of opened) await app.close()
  for (const db of extraDbs) await db.close()
  await handle?.close()
})

describe('login lockout — shared across instances', () => {
  it('two app instances on one database share a single count', async () => {
    // A second connection pool, as a second API process would have.
    const second = createDb(env.DATABASE_URL, 2)
    extraDbs.push(second)
    const a = await appWith({ LOGIN_MAX_ATTEMPTS: '3' })
    const b = await appWith({ LOGIN_MAX_ATTEMPTS: '3' }, second)

    expect((await attempt(a, OWNER, 'wrong')).statusCode).toBe(401)
    expect((await attempt(a, OWNER, 'wrong')).statusCode).toBe(401)
    expect((await attempt(b, OWNER, 'wrong')).statusCode).toBe(401)

    const locked = await attempt(b, OWNER, 'wrong')
    expect(locked.statusCode).toBe(429)
    expect(Number(locked.headers['retry-after'])).toBeGreaterThan(0)
    // The lock holds on the other instance too, even for the right password.
    expect((await attempt(a, OWNER, PASSWORD)).statusCode).toBe(429)
  })

  it('rotating the source IP does not bypass the account lock', async () => {
    const app = await appWith({ LOGIN_MAX_ATTEMPTS: '3' })
    for (let n = 1; n <= 3; n++) {
      expect((await attempt(app, OWNER, 'wrong', `10.0.0.${n}`)).statusCode).toBe(401)
    }
    expect((await attempt(app, OWNER, 'wrong', '10.0.0.4')).statusCode).toBe(429)
    expect((await attempt(app, OWNER, PASSWORD, '10.0.0.5')).statusCode).toBe(429)
  })

  it('throttles one IP across many emails, independently of the account lock', async () => {
    const app = await appWith({ LOGIN_MAX_ATTEMPTS: '3', LOGIN_IP_MAX_ATTEMPTS: '5' })
    for (let n = 1; n <= 5; n++) {
      expect((await attempt(app, `spray-${n}@nowhere.invalid`, 'wrong', '10.9.9.9')).statusCode).toBe(401)
    }
    // A sixth, never-tried address from the same IP: the IP is locked.
    expect((await attempt(app, 'spray-6@nowhere.invalid', 'wrong', '10.9.9.9')).statusCode).toBe(429)
    // The same address from another IP is judged on its own merits.
    expect((await attempt(app, 'spray-6@nowhere.invalid', 'wrong', '10.9.9.10')).statusCode).toBe(401)
  })

  it('locks an unknown address exactly like a known one', async () => {
    const app = await appWith({ LOGIN_MAX_ATTEMPTS: '3' })
    const sequence = async (email: string, ip: string) => {
      const out: { status: number; code: string }[] = []
      for (let n = 0; n < 4; n++) {
        const response = await attempt(app, email, 'wrong', ip)
        out.push({ status: response.statusCode, code: response.json().error?.code })
      }
      return out
    }
    const known = await sequence(OWNER, '10.1.1.1')
    const unknown = await sequence('nobody-at-all@nowhere.invalid', '10.1.1.2')
    expect(unknown).toEqual(known)
    expect(known.map((step) => step.status)).toEqual([401, 401, 401, 429])
  })

  it('expires: once the lock has passed, the right password signs in and the row is gone', async () => {
    const app = await appWith({ LOGIN_MAX_ATTEMPTS: '3' })
    for (let n = 0; n < 3; n++) await attempt(app, OWNER, 'wrong', '10.2.2.2')
    expect((await attempt(app, OWNER, PASSWORD, '10.2.2.2')).statusCode).toBe(429)

    await withAuthPlane(handle.db, (tx) =>
      tx.execute(sql`
        update login_throttle
           set locked_until = now() - interval '1 second',
               window_started_at = now() - interval '1 hour'`),
    )
    const response = await attempt(app, OWNER, PASSWORD, '10.2.2.2')
    expect(response.statusCode, response.body).toBe(200)
    const kinds = (await throttleRows()).map((row) => row.kind)
    expect(kinds).not.toContain('account')
  })

  it('a successful sign-in resets the account counter', async () => {
    const app = await appWith({ LOGIN_MAX_ATTEMPTS: '3' })
    expect((await attempt(app, OWNER, 'wrong', '10.3.3.3')).statusCode).toBe(401)
    expect((await attempt(app, OWNER, 'wrong', '10.3.3.3')).statusCode).toBe(401)
    expect((await attempt(app, OWNER, PASSWORD, '10.3.3.3')).statusCode).toBe(200)
    expect((await attempt(app, OWNER, 'wrong', '10.3.3.3')).statusCode).toBe(401)
    expect((await attempt(app, OWNER, 'wrong', '10.3.3.3')).statusCode).toBe(401)
    // …but never the IP counter: an attacker's own valid account must not
    // launder their IP between guesses at other people's.
    const ip = (await throttleRows()).find((row) => row.kind === 'ip')
    expect(ip?.failures).toBe(4)
  })

  it('a parallel burst gets at most LOGIN_MAX_ATTEMPTS guesses, not one per request', async () => {
    /* The attempt is reserved before the password is verified. Were it merely
     * checked first and counted after argon2 (as the first cut did), every
     * request already queued on the threadpool when the count crossed the
     * limit would still have its guess evaluated — here, all 12. */
    const app = await appWith({ LOGIN_MAX_ATTEMPTS: '3' })
    const email = 'concurrent-probe@nowhere.invalid'
    const results = await Promise.all(
      Array.from({ length: 12 }, (_, n) => attempt(app, email, 'wrong', `10.4.4.${n + 1}`)),
    )
    const statuses = results.map((response) => response.statusCode)
    // 401 means the guess reached verifyPassword; 429 means it never did.
    expect(statuses.filter((status) => status === 401)).toHaveLength(3)
    expect(statuses.filter((status) => status === 429)).toHaveLength(9)
    const account = (await throttleRows()).find((row) => row.kind === 'account')
    // Refusals roll back: the stored count is the budget, never budget + 1.
    expect(account?.failures).toBe(3)
    expect(account?.locked_until).not.toBeNull()
    expect((await attempt(app, email, PASSWORD, '10.4.5.1')).statusCode).toBe(429)
  })

  it('the bound holds for a burst split across two instances', async () => {
    const second = createDb(env.DATABASE_URL, 4)
    extraDbs.push(second)
    const a = await appWith({ LOGIN_MAX_ATTEMPTS: '4' })
    const b = await appWith({ LOGIN_MAX_ATTEMPTS: '4' }, second)
    const results = await Promise.all(
      Array.from({ length: 16 }, (_, n) =>
        attempt(n % 2 === 0 ? a : b, OWNER, 'wrong', `10.7.${n}.1`),
      ),
    )
    const statuses = results.map((response) => response.statusCode)
    expect(statuses.filter((status) => status === 401)).toHaveLength(4)
    expect(statuses.filter((status) => status === 429)).toHaveLength(12)
  })

  it('a success refunds only its own IP reservation, and lifts a lock it set', async () => {
    /* The IP budget is 3: two failures, then the right password as the third
     * attempt. Its reservation reached the budget and set the IP lock; the
     * refund must take the count back to 2 and lift that lock, or a legitimate
     * sign-in would lock its own workshop's address. */
    const app = await appWith({ LOGIN_MAX_ATTEMPTS: '5', LOGIN_IP_MAX_ATTEMPTS: '3' })
    expect((await attempt(app, 'other-a@nowhere.invalid', 'wrong', '10.8.8.8')).statusCode).toBe(401)
    expect((await attempt(app, 'other-b@nowhere.invalid', 'wrong', '10.8.8.8')).statusCode).toBe(401)
    expect((await attempt(app, OWNER, PASSWORD, '10.8.8.8')).statusCode).toBe(200)
    const ip = (await throttleRows()).find((row) => row.kind === 'ip')
    expect(ip?.failures).toBe(2)
    expect(ip?.locked_until).toBeNull()
    // The third failure is still the last one the IP gets.
    expect((await attempt(app, 'other-c@nowhere.invalid', 'wrong', '10.8.8.8')).statusCode).toBe(401)
    expect((await attempt(app, 'other-d@nowhere.invalid', 'wrong', '10.8.8.8')).statusCode).toBe(429)
  })

  it('a refusal on one key does not spend the other key’s budget', async () => {
    const app = await appWith({ LOGIN_MAX_ATTEMPTS: '3', LOGIN_IP_MAX_ATTEMPTS: '3' })
    for (let n = 1; n <= 3; n++) {
      expect((await attempt(app, `ip-burner-${n}@nowhere.invalid`, 'wrong', '10.9.1.1')).statusCode).toBe(401)
    }
    // The IP is locked; this request is refused on it and must not count
    // against the victim's account.
    expect((await attempt(app, OWNER, 'wrong', '10.9.1.1')).statusCode).toBe(429)
    const rows = await throttleRows()
    const accounts = rows.filter((row) => row.kind === 'account')
    expect(accounts).toHaveLength(3)
    expect((await attempt(app, OWNER, PASSWORD, '10.9.1.2')).statusCode).toBe(200)
  })
})

describe('login_throttle — storage and row-level security', () => {
  it('is invisible to, and unwritable by, a tenant context', async () => {
    const app = await appWith({ LOGIN_MAX_ATTEMPTS: '3' })
    await attempt(app, 'rls-probe@nowhere.invalid', 'wrong', '10.5.5.5')
    expect((await throttleRows()).length).toBeGreaterThan(0)

    const principal = systemPrincipal(SEED.orgId, SEED.systemUserId)
    const seen = (await withTenant(handle.db, principal, (tx) =>
      tx.execute(sql`select count(*)::int as n from login_throttle`),
    )) as unknown as { n: number }[]
    expect(seen[0]?.n).toBe(0)

    // Nor can a tenant route clear a lockout: the delete matches nothing.
    await withTenant(handle.db, principal, (tx) => tx.execute(sql`delete from login_throttle`))
    expect((await throttleRows()).length).toBeGreaterThan(0)

    const insert = withTenant(handle.db, principal, (tx) =>
      tx.execute(sql`insert into login_throttle (kind, subject_hash) values ('account', ${'0'.repeat(64)})`),
    )
    const error = await insert.then(
      () => null,
      (caught: unknown) => caught as { code?: string; cause?: { code?: string } },
    )
    expect(error).not.toBeNull()
    expect(error?.code ?? error?.cause?.code).toBe('42501')
  })

  it('stores digests, never the address or the IP', async () => {
    const app = await appWith({ LOGIN_MAX_ATTEMPTS: '3' })
    await attempt(app, OWNER, 'wrong', '10.6.6.6')
    const rows = await throttleRows()
    expect(rows.map((row) => row.kind).sort()).toEqual(['account', 'ip'])
    for (const row of rows) {
      expect(row.subject_hash).toMatch(/^[0-9a-f]{64}$/)
      expect(row.subject_hash).not.toContain(OWNER)
      expect(row.subject_hash).not.toContain('10.6.6.6')
    }
  })
})
