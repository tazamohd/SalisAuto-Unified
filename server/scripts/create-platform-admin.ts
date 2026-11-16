/** Creates the platform operator's account — the one `superadmin`.
 *
 *  Registration (`POST /auth/register`) makes the `owner` of a brand-new
 *  organization, and nothing else makes anybody. That is deliberate — a
 *  public endpoint that could mint a platform operator would be the authority
 *  model's back door — so the cross-tenant account has to be made out of
 *  band, which is this script.
 *
 *  `superadmin` is what the authority model calls the platform operator:
 *  `ROLE_META` gives it the `platform` data scope, and `security/platform.ts`
 *  admits `/platform/*` — the tenant directory, suspend and activate, the
 *  platform audit feed, the admin-IP break glass — on that scope plus the
 *  `superadmin` module grant. It also holds `admin` and `settings` in full
 *  (branches, users, integrations, templates, configuration) and `vcd` on
 *  `impersonation`. `owner` and `test` hold the module in the design matrix
 *  but are tenant-scoped, so they get 403 there; this role is the only one
 *  that does not.
 *
 *  **Every user row belongs to an organization** (`users.org_id` is NOT NULL
 *  and references `organizations`), so the operator's account needs one too.
 *  By default this creates a plain organization to hold it — no services and
 *  no chart of accounts, since a platform operator runs no workshop — and the
 *  tenant directory then lists it like any other, which is honest: it is a
 *  row in the same table. Pass `--org <id>` to attach the account to an
 *  organization that already exists instead. Either way the scope, not the
 *  org, is what `/platform/*` reads.
 *
 *  **The password.** `SALIS_ADMIN_PASSWORD` is used when it is set, and then
 *  nothing is written to stdout. Otherwise a temporary one is generated with
 *  `node:crypto` and printed to **stdout alone** — every status line goes to
 *  stderr — so it can be redirected to a file without the report around it:
 *
 *      SALIS_ADMIN_PASSWORD=... tsx scripts/create-platform-admin.ts \
 *        --email ops@example.com --name "Platform Operator"
 *
 *      tsx scripts/create-platform-admin.ts --email ops@example.com \
 *        --name "Platform Operator" > /secure/path/first-password.txt
 *
 *  A generated password is also marked `must_change_password`, the mechanism
 *  `drizzle/0103` added for exactly this: a credential somebody other than
 *  the account holder chose and still knows. Sign-in succeeds and every route
 *  but `POST /auth/change-password` and `GET /auth/me` is refused until it has
 *  been replaced. A password passed in through the environment is the holder's
 *  own, so that flag is not set.
 *
 *  Unlike the other dev scripts here this one is not refused in production: a
 *  real deployment needs its operator account too, and the account it creates
 *  carries no credential anybody else knows. It still refuses to create a
 *  second platform operator unless `--extra` says that is meant, and refuses
 *  an address that already has an account.
 */
import { randomUUID } from 'node:crypto'
import { and, eq, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth/context'
import { loadAuthConfig } from '../src/auth/config'
import { checkPasswordPolicy, generateTemporaryPassword, hashPassword } from '../src/auth/password'
import { createDb } from '../src/db/client'
import { branches, organizations, users } from '../src/db/schema'
import { loadDotEnvFile, loadEnv } from '../src/env'

const ROLE = 'superadmin'

function arg(name: string): string | undefined {
  const flag = `--${name}`
  const at = process.argv.indexOf(flag)
  if (at < 0) return undefined
  const value = process.argv[at + 1]
  if (!value || value.startsWith('--')) throw new Error(`${flag} needs a value.`)
  return value
}

/** A URL-safe organization slug. `service.ts`'s `uniqueSlug` is internal to
 *  the registration path; this needs the same shape, not the same collision
 *  handling, so it ends in a short random suffix and cannot clash. */
function slugFor(name: string): string {
  const stem =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'platform'
  return `${stem}-${randomUUID().slice(0, 8)}`
}

async function main(): Promise<void> {
  loadDotEnvFile()
  const config = loadEnv()

  const email = arg('email')?.trim().toLowerCase()
  const name = arg('name')?.trim()
  if (!email || !name) {
    throw new Error(
      'Usage: tsx scripts/create-platform-admin.ts --email <address> --name <full name> ' +
        '[--org <organization id>] [--org-name <name>] [--extra]',
    )
  }
  const existingOrg = arg('org')
  const orgName = arg('org-name')?.trim() ?? 'SALIS AUTO Platform'
  const allowExtra = process.argv.includes('--extra')

  const supplied = process.env.SALIS_ADMIN_PASSWORD
  const password = supplied ?? generateTemporaryPassword()
  const policy = checkPasswordPolicy(password)
  if (policy) throw new Error(`SALIS_ADMIN_PASSWORD is refused: ${policy.message}`)
  const passwordHash = await hashPassword(password, loadAuthConfig())

  const handle = createDb(config.DATABASE_ADMIN_URL ?? config.DATABASE_URL, 1)
  try {
    const created = await withAuthPlane(handle.db, async (tx) => {
      const taken = await tx
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.email, email), isNull(users.deletedAt)))
        .limit(1)
      if (taken.length > 0) {
        throw new Error(
          `${email} already has an account. Pick another address, or reset its password.`,
        )
      }

      const operators = await tx
        .select({ email: users.email })
        .from(users)
        .where(and(eq(users.role, ROLE), isNull(users.deletedAt)))
      if (operators.length > 0 && !allowExtra) {
        throw new Error(
          `This database already has ${operators.length} platform operator(s): ` +
            `${operators.map((o) => o.email).join(', ')}. One is the intended number — ` +
            `pass --extra if a second is really meant.`,
        )
      }

      const userId = ulid()
      let orgId = existingOrg
      let branchId: string | null = null
      if (orgId) {
        const [org] = await tx
          .select({ id: organizations.id })
          .from(organizations)
          .where(eq(organizations.id, orgId))
          .limit(1)
        if (!org) throw new Error(`No organization has id ${orgId}.`)
      } else {
        orgId = ulid()
        branchId = ulid()
        await tx.insert(organizations).values({
          id: orgId,
          name: orgName,
          slug: slugFor(orgName),
          kind: 'garage',
          plan: 'starter',
          status: 'active',
        })
        /* One branch, because a user row's `branch_id` may be null but a
         * tenant with no branch at all is a shape nothing else here expects. */
        await tx.insert(branches).values({
          id: branchId,
          orgId,
          branchId,
          name: 'Main Branch',
          isMain: true,
          createdBy: userId,
          updatedBy: userId,
        })
      }

      const [row] = await tx
        .insert(users)
        .values({
          id: userId,
          orgId,
          branchId,
          email,
          name,
          role: ROLE,
          passwordHash,
          mustChangePassword: supplied === undefined,
          status: 'active',
          createdBy: userId,
          updatedBy: userId,
        })
        .returning({ id: users.id, orgId: users.orgId })
      return { user: row, orgId, createdOrg: !existingOrg }
    })

    process.stderr.write(
      `created  ${email}  role=${ROLE}  scope=platform\n` +
        `user     ${created.user.id}\n` +
        `org      ${created.orgId}${created.createdOrg ? ` (new, "${orgName}")` : ' (existing)'}\n` +
        (supplied === undefined
          ? `\nA temporary password was generated and written to stdout, nowhere else. It is\n` +
            `marked must-change: signing in with it allows POST /auth/change-password and\n` +
            `GET /auth/me, and nothing else, until it has been replaced.\n`
          : `\nThe password came from SALIS_ADMIN_PASSWORD, so nothing was written to stdout\n` +
            `and the account may use the whole API at once.\n`),
    )
    if (supplied === undefined) process.stdout.write(`${password}\n`)
  } finally {
    await handle.close()
  }
}

const isEntry = process.argv[1]?.endsWith('create-platform-admin.ts')
if (isEntry) {
  main().catch((error: unknown) => {
    process.stderr.write(`${(error as Error).message}\n`)
    process.exit(1)
  })
}
