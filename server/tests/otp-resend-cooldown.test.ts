/** The resend cooldown must never out-report the window it counts.
 *
 *  `otp_challenges.created_at` is the database's `now()` — the transaction
 *  timestamp — while the cooldown is measured against this process's clock. The
 *  two are not the same clock, and the row can sit a fraction of a millisecond
 *  *ahead* of the caller: the transaction that wrote it started just before the
 *  caller's clock was read. `Math.floor` of a negative fraction is -1, not 0, so
 *  that sub-millisecond skew was charged as a whole second and the answer came
 *  back one second longer than the window it counts — a 60-second cooldown told
 *  the caller to wait 61, and the server was over-reporting its own throttle.
 *
 *  `auth.test.ts` caught it in a full-suite run, once, because the skew only
 *  shows up when the two clocks happen to disagree. This file pins the
 *  behaviour instead of waiting for the coincidence: the row is written a
 *  fraction of a millisecond into the future on purpose.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { loadAuthConfig } from '../src/auth/config'
import { withAuthPlane } from '../src/auth/context'
import { resendCooldown } from '../src/auth/otp'
import { createDb, type DbHandle } from '../src/db/client'
import { resetDatabase } from './harness'

let app: DbHandle

/** The deployed configuration, from the schema's own defaults. */
const config = loadAuthConfig({})

beforeAll(async () => {
  const env = await resetDatabase()
  app = createDb(env.DATABASE_URL)
}, 120_000)

afterAll(async () => {
  if (app) await app.close()
})

/** A challenge for `destination`, written `offsetMs` from the database's now —
 *  negative for a row that is already that much in the past. */
async function aChallenge(destination: string, offsetMs: number): Promise<void> {
  await withAuthPlane(app.db, async (tx) => {
    await tx.execute(sql`
      insert into otp_challenges (id, channel, destination, code_hash, expires_at, created_at)
      values (
        ${ulid()},
        'sms',
        ${destination},
        ${'a'.repeat(64)},
        now() + interval '10 minutes',
        now() + (${offsetMs}::int * interval '1 millisecond')
      )
    `)
  })
}

/** The seconds still to wait, as the resend path would see them. */
async function cooldownOf(destination: string): Promise<number> {
  return withAuthPlane(app.db, (tx) => resendCooldown(tx, destination, config, new Date()))
}

describe('the resend cooldown', () => {
  it('counts the window it was configured with', () => {
    expect(config.OTP_RESEND_SECONDS).toBe(60)
  })

  it('never reports more than the window, even for a row that is not yet old', async () => {
    const destination = '+966550000997'
    /* Written four hundred milliseconds into the future: the case that used to
     * answer 61 for a 60-second window. */
    await aChallenge(destination, 400)
    const remaining = await cooldownOf(destination)
    expect(remaining).toBeLessThanOrEqual(config.OTP_RESEND_SECONDS)
    expect(remaining).toBe(config.OTP_RESEND_SECONDS)
  })

  it('counts the seconds that have actually passed', async () => {
    const destination = '+966550000998'
    await aChallenge(destination, -30_000)
    const remaining = await cooldownOf(destination)
    /* A second either way: the two clocks are not the same clock, and the
     * answer is a whole number of seconds. */
    expect(remaining).toBeGreaterThanOrEqual(config.OTP_RESEND_SECONDS - 31)
    expect(remaining).toBeLessThanOrEqual(config.OTP_RESEND_SECONDS - 29)
  })

  it('lets a destination be sent another code once the window has passed', async () => {
    const destination = '+966550000999'
    await aChallenge(destination, -90_000)
    expect(await cooldownOf(destination)).toBe(0)
  })
})
