/** Dev-only: takes the password away from every seeded demo account.
 *
 *  `set-demo-passwords.ts` is the script that gives the seeded accounts a
 *  credential; this is its undo. It exists because the client-side demo login
 *  path is gone — an account comes from `POST /auth/register` now — and that
 *  change cannot reach a database that was already seeded. A stack seeded
 *  before it still has `owner@salisauto.sa` and the rest answering 200 to
 *  `POST /auth/login` with the shared demo password, which is exactly what
 *  "stop using demo accounts" was meant to end.
 *
 *  It nulls `users.password_hash` rather than deleting the rows. The seed wires
 *  those users into its own fixtures — the technician row carries a user
 *  mapping to `SEED.techUserId`, and audit columns across the fixture point at
 *  seeded ids — so removing them would break the fixture rather than disarm
 *  it. A null hash is what a freshly seeded database has: the account exists,
 *  owns its seeded data, and no password signs in to it. `POST /auth/login`
 *  answers 401.
 *
 *  Nothing is changed without `--yes`; the default is a dry run that only says
 *  what it would do. It refuses outright against `NODE_ENV=production`, for the
 *  same reason `set-demo-passwords` does: this is a decision about a locally
 *  seeded database, never about a real tenant's accounts.
 *
 *      tsx scripts/revoke-demo-passwords.ts          # dry run: report only
 *      tsx scripts/revoke-demo-passwords.ts --yes    # actually revoke
 */
import { and, eq, isNotNull } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { createDb } from '../src/db/client'
import { users } from '../src/db/schema'
import { loadDotEnvFile, loadEnv } from '../src/env'
import { DEMO_USERS } from './seed'

type Finding = {
  email: string
  role: string
  /** 'armed' — the row exists and a password signs in to it; 'disarmed' — the
   *  row exists with no hash already; 'missing' — no such row (unseeded). */
  state: 'armed' | 'disarmed' | 'missing'
}

async function main(): Promise<void> {
  /* Before `loadEnv()`, whose own production checks would otherwise fail first
   * with a message that says nothing about why this script must not run here.
   * `loadDotEnvFile()` first, so a flag set only in `server/.env` is seen. */
  loadDotEnvFile()
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'revoke-demo-passwords refuses to run with NODE_ENV=production. It rewrites ' +
        'password hashes by email against whatever database it is pointed at — a dev-only ' +
        'action for a locally seeded stack. Set NODE_ENV=development (or leave it unset) ' +
        'against a database you seeded yourself.',
    )
  }
  const config = loadEnv()

  const apply = process.argv.slice(2).includes('--yes')

  const handle = createDb(config.DATABASE_ADMIN_URL ?? config.DATABASE_URL, 1)
  try {
    const findings: Finding[] = []
    await withAuthPlane(handle.db, async (tx) => {
      for (const demo of DEMO_USERS) {
        const [row] = await tx
          .select({ hash: users.passwordHash })
          .from(users)
          .where(eq(users.email, demo.email))
          .limit(1)
        if (!row) {
          findings.push({ email: demo.email, role: demo.role, state: 'missing' })
          continue
        }
        if (row.hash === null) {
          findings.push({ email: demo.email, role: demo.role, state: 'disarmed' })
          continue
        }
        findings.push({ email: demo.email, role: demo.role, state: 'armed' })
        if (apply) {
          /* `isNotNull` so a concurrent revoke is a no-op rather than a second
           * write, and so the count below reflects rows this run changed. */
          await tx
            .update(users)
            .set({ passwordHash: null })
            .where(and(eq(users.email, demo.email), isNotNull(users.passwordHash)))
        }
      }
    })

    const label: Record<Finding['state'], string> = {
      armed: apply ? 'revoked' : 'WOULD REVOKE',
      disarmed: 'already none',
      missing: 'not seeded ',
    }
    for (const found of findings) {
      process.stdout.write(`${label[found.state].padEnd(13)}  ${found.email}  (${found.role})\n`)
    }

    const armed = findings.filter((f) => f.state === 'armed').length
    process.stdout.write(
      apply
        ? `\n${armed} demo account(s) can no longer sign in. POST /auth/login answers 401 for ` +
            `every address above. Create a real account through the registration form.\n`
        : `\n${armed} demo account(s) can sign in right now. This was a dry run and nothing ` +
            `changed — re-run with --yes to revoke.\n`,
    )
  } finally {
    await handle.close()
  }
}

const isEntry = process.argv[1]?.endsWith('revoke-demo-passwords.ts')
if (isEntry) {
  main().catch((error: unknown) => {
    process.stderr.write(`${(error as Error).stack ?? String(error)}\n`)
    process.exit(1)
  })
}
