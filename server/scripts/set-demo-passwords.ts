/** Dev-only: sets a real password hash on every seeded demo account.
 *
 *  `scripts/seed.ts` deliberately does not set one — "a seeded password hash
 *  in a repository is a credential in a repository" — so a freshly seeded
 *  database has no account anyone can sign in to over HTTP: every login
 *  attempt gets a 401, including the exact curl command
 *  `docs/developer/local-development.md` documents. This script is the manual
 *  step that closes that gap, kept out of `seed.ts` for the same reason the
 *  hash isn't already there: nothing here is committed, and running this
 *  script is a decision made against a real, running database rather than a
 *  value baked into source control.
 *
 *  It refuses outright against anything that looks like production —
 *  `NODE_ENV=production` — because a dev convenience password is not a
 *  password anyone should be able to set on a real tenant's accounts.
 *
 *      tsx scripts/set-demo-passwords.ts                    # DEMO_PASSWORD from @salis/contract, every demo account
 *      tsx scripts/set-demo-passwords.ts 'a-longer-password'
 */
import { eq } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { loadAuthConfig } from '../src/auth/config'
import { checkPasswordPolicy, hashPassword } from '../src/auth/password'
import { createDb } from '../src/db/client'
import { users } from '../src/db/schema'
import { loadDotEnvFile, loadEnv } from '../src/env'
import { DEMO_USERS } from './seed'
import { DEMO_PASSWORD } from '@salis/contract'

/** The shared demo password, defined once in `@salis/contract` so the login
 *  screen's role cards, this script and the docs cannot drift apart again. */
const DEFAULT_PASSWORD = DEMO_PASSWORD

async function main(): Promise<void> {
  /* Checked before `loadEnv()`, whose own production checks (JWT_SECRET
   * length, PUBLIC_LEAD_ORG_ID) would otherwise fail first with a message that
   * says nothing about why this script must not run here. `loadDotEnvFile()`
   * first, so a production flag set only in `server/.env` is still seen. */
  loadDotEnvFile()
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'set-demo-passwords refuses to run with NODE_ENV=production. This is a dev-only ' +
        'convenience for a locally seeded database, never for a real deployment — ' +
        'set NODE_ENV=development (or leave it unset) against a database you seeded yourself.',
    )
  }
  const config = loadEnv()

  const password = process.argv[2] ?? DEFAULT_PASSWORD
  const failure = checkPasswordPolicy(password)
  if (failure) {
    /* Loud, not silent (§ the same principle golden-paths.mjs and the OTP
     * transport both follow). The default clears the policy; this branch is
     * for an operator-supplied password that does not. Refusing would make the
     * chosen password unusable through this script; setting it silently would
     * hide that a real account could never register with it through
     * `POST /auth/register`, which does enforce the policy. Both facts are
     * true at once, so both are said. */
    process.stderr.write(
      `set-demo-passwords: warning — the chosen password fails this app's own password policy ` +
        `(${failure.message}). Setting it anyway; a real account could never register with it.

`,
    )
  }

  const authConfig = loadAuthConfig()
  const passwordHash = await hashPassword(password, authConfig)

  const handle = createDb(config.DATABASE_ADMIN_URL ?? config.DATABASE_URL, 1)
  try {
    const found = new Set<string>()
    await withAuthPlane(handle.db, async (tx) => {
      for (const demo of DEMO_USERS) {
        const result = await tx
          .update(users)
          .set({ passwordHash })
          .where(eq(users.email, demo.email))
          .returning({ email: users.email })
        if (result.length) found.add(demo.email)
      }
    })

    for (const demo of DEMO_USERS) {
      process.stdout.write(
        `${found.has(demo.email) ? 'set    ' : 'MISSING'}  ${demo.email}  (${demo.role})\n`,
      )
    }
    process.stdout.write(
      `\n${found.size}/${DEMO_USERS.length} demo account(s) can now sign in with that password. ` +
        (found.size < DEMO_USERS.length ? 'Run `tsx scripts/seed.ts` first for the rest.\n' : '\n'),
    )
  } finally {
    await handle.close()
  }
}

const isEntry = process.argv[1]?.endsWith('set-demo-passwords.ts')
if (isEntry) {
  main().catch((error: unknown) => {
    process.stderr.write(`${(error as Error).stack ?? String(error)}\n`)
    process.exit(1)
  })
}
