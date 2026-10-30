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
    /* Likewise production refuses the localhost approval-link default
     * (email-delivery-boundary.test.ts pins that rule), which would otherwise
     * be the refusal this test sees. A public https base; the run never reaches a network. */
    vi.stubEnv('APPROVAL_LINK_URL_BASE', 'https://app.salisauto.app/estimate-approval')
    await expect(runMigrations({ reset: true })).rejects.toThrow(/refuses to run with NODE_ENV=production/)
  })
})
