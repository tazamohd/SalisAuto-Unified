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
    /* OC-02: production also refuses to boot without a field-encryption key,
     * and `runMigrations` calls `loadEnv()` first — so without this the test
     * would pass on the wrong refusal and stop proving anything about
     * `--reset`. Nothing is sealed with it; the run never reaches a database. */
    vi.stubEnv('FIELD_ENCRYPTION_KEYS', `1:${'k'.repeat(43)}=`)
    /* MVP-20: the same reason, one guard further on. `loadEnv()` also refuses a
     * production deployment whose approval link is still the localhost
     * default, and the run never reaches a database, so nothing here is a
     * customer link — it exists to get past that guard and reach the one this
     * test is about. */
    vi.stubEnv('APPROVAL_LINK_URL_BASE', 'https://app.salisauto.app/estimate-approval')
    await expect(runMigrations({ reset: true })).rejects.toThrow(/refuses to run with NODE_ENV=production/)
  })
})
