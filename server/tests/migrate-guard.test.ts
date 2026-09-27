/** `migrate --reset` drops the public schema. `npm run db:reset` runs it before
 *  the seed, so the seed's production refusal would fire only after every
 *  tenant's data was gone; the reset has to refuse on its own.
 *
 *  The environment points at an unresolvable host, so a missing guard fails
 *  this test by trying to connect rather than by dropping anything. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { runMigrations } from '../scripts/migrate'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('migrate --reset in production', () => {
  it('refuses before connecting', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('DATABASE_URL', 'postgresql://example.invalid/salis')
    vi.stubEnv('DATABASE_ADMIN_URL', 'postgresql://example.invalid/salis')
    vi.stubEnv('JWT_SECRET', 'p'.repeat(32))
    vi.stubEnv('PUBLIC_LEAD_ORG_ID', '01JZZZZZZZZZZZZZZZZZZZZZZ9')
    await expect(runMigrations({ reset: true })).rejects.toThrow(/refuses to run with NODE_ENV=production/)
  })
})
