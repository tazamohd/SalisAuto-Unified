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
    /* And for the same reason: production requires an approval-link base on a
     * public host over https, and the default is `http://localhost:5173/...`,
     * so `loadEnv()` would throw on that instead and this test would again be
     * passing on the wrong refusal. */
    vi.stubEnv('APPROVAL_LINK_URL_BASE', 'https://portal.example.sa/estimate-approval')
    vi.stubEnv('VEHICLE_HISTORY_URL_BASE', 'https://portal.example.sa/shared-vehicle-history')
    await expect(runMigrations({ reset: true })).rejects.toThrow(/refuses to run with NODE_ENV=production/)
  })
})
