/** The API the live Playwright suite (`app/playwright.live.config.ts`) runs
 *  against.
 *
 *  Every other Playwright spec runs against a build with no `VITE_API_URL`,
 *  which proves a screen renders and says honestly that it cannot save — and
 *  proves nothing about the save. A screen that writes needs a browser, a real
 *  API and a real PostgreSQL in the same run, or the write path is only ever
 *  exercised through `app.inject()`, which skips the HTTP client, the auth
 *  refresh, CORS and the screen's own error handling.
 *
 *  So this rebuilds a dedicated database (`E2E_DATABASE`, default
 *  `salis_auto_e2e`, never the unit suites' `salis_auto_test`, so the two can
 *  run side by side) from the committed migrations and seed, gives every demo
 *  account the shared demo password, and serves the API on `E2E_API_PORT`.
 *
 *  Refuses `NODE_ENV=production` for the same reason `set-demo-passwords.ts`
 *  does: it drops a database and sets a known password on every demo login.
 */
import { eq } from 'drizzle-orm'
import { DEMO_PASSWORD } from '@salis/contract'
import { buildApp } from '../src/app'
import { withAuthPlane } from '../src/auth/context'
import { loadAuthConfig } from '../src/auth/config'
import { hashPassword } from '../src/auth/password'
import { createDb } from '../src/db/client'
import { users } from '../src/db/schema'
import { loadDotEnvFile } from '../src/env'
import { DEMO_USERS } from './seed'

async function main(): Promise<void> {
  loadDotEnvFile()
  if (process.env.NODE_ENV === 'production') {
    throw new Error('e2e-live-server refuses to run with NODE_ENV=production: it drops a database.')
  }
  process.env.TEST_DATABASE = process.env.E2E_DATABASE ?? 'salis_auto_e2e'
  process.env.PORT = process.env.E2E_API_PORT ?? '4100'
  process.env.HOST = '127.0.0.1'
  process.env.CORS_ORIGINS = process.env.E2E_APP_ORIGIN ?? 'http://localhost:4174'
  /* The live suite signs in once per spec, from one IP, many times a run. */
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE ??= '1000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE ??= '1000'
  process.env.RATE_LIMIT_MAX ??= '100000'

  /* Imported after TEST_DATABASE is set: the harness reads it at module load. */
  const { resetDatabase } = await import('../tests/harness')
  const env = await resetDatabase()

  const passwordHash = await hashPassword(DEMO_PASSWORD, loadAuthConfig())
  const admin = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 1)
  try {
    await withAuthPlane(admin.db, async (tx) => {
      for (const demo of DEMO_USERS) {
        await tx.update(users).set({ passwordHash }).where(eq(users.email, demo.email))
      }
    })
  } finally {
    await admin.close()
  }

  const handle = createDb(env.DATABASE_URL, 5)
  const app = await buildApp({ db: handle.db, env })
  const shutdown = async () => {
    await app.close()
    await handle.close()
    process.exit(0)
  }
  process.on('SIGTERM', () => void shutdown())
  process.on('SIGINT', () => void shutdown())
  await app.listen({ port: env.PORT, host: env.HOST })
}

main().catch((error: unknown) => {
  process.stderr.write(`${(error as Error).stack ?? String(error)}\n`)
  process.exit(1)
})
