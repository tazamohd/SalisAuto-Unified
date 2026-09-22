/** Boot-time configuration (audit 2026-06 S1 / B8).
 *
 *  The legacy Express app honoured an `AUTH_BYPASS=true` variable in
 *  production. This server has no such knob: `env.ts` parses a closed schema,
 *  `security/principal.ts` verifies a signed token on every non-public request,
 *  and a production process without a `JWT_SECRET` refuses to start rather than
 *  running on a value an attacker could read. These tests pin that down so a
 *  bypass cannot be reintroduced quietly.
 */
import { describe, expect, it } from 'vitest'
import { loadEnv } from '../src/env'
import { buildApp } from '../src/app'
import type { Database } from '../src/db/client'

const base = {
  DATABASE_URL: 'postgresql://example.invalid/salis',
  JWT_SECRET: 'unit-test-secret',
}

describe('environment validation at boot', () => {
  it('refuses to start in production without JWT_SECRET', () => {
    expect(() => loadEnv({ ...base, JWT_SECRET: undefined, NODE_ENV: 'production' })).toThrow(
      /JWT_SECRET is required/,
    )
  })

  it('refuses a missing DATABASE_URL', () => {
    expect(() => loadEnv({ JWT_SECRET: 'x' })).toThrow(/DATABASE_URL/)
  })

  it('refuses an out-of-range value instead of silently defaulting it', () => {
    expect(() => loadEnv({ ...base, RATE_LIMIT_MAX: '0' })).toThrow(/RATE_LIMIT_MAX/)
    expect(() => loadEnv({ ...base, NODE_ENV: 'staging' })).toThrow(/NODE_ENV/)
  })

  it('has no AUTH_BYPASS knob: the variable is dropped, not honoured', () => {
    const parsed = loadEnv({ ...base, AUTH_BYPASS: 'true' })
    expect(parsed).not.toHaveProperty('AUTH_BYPASS')
    expect(Object.keys(parsed).some((key) => /bypass/i.test(key))).toBe(false)
  })

  it('will not build the app without a JWT secret, whatever NODE_ENV says', async () => {
    const env = loadEnv({ ...base, JWT_SECRET: undefined, NODE_ENV: 'development' })
    await expect(buildApp({ db: {} as Database, env })).rejects.toThrow(/JWT_SECRET is not set/)
  })
})
