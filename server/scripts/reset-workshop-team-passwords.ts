/** Gives the staff logins `add-workshop-team.ts` created new temporary passwords.
 *
 *  Does for each account exactly what `POST /admin/staff/:id/reset-password`
 *  does (`auth/service.ts` `resetStaffPassword`): a new argon2id-hashed
 *  temporary password with `must_change_password = true`, every open session
 *  for the account revoked, and a `password_reset_by_admin` audit row
 *  attributed to the workshop's owner.
 *
 *  Only the listed addresses, and only inside the named workshop. One
 *  transaction: if any of them is missing from that workshop, nothing is
 *  changed. The new passwords are printed once to stdout and stored only as
 *  hashes.
 *
 *  With `TEAM_TEMP_PASSWORD` set, every account gets that one password
 *  instead of its own random one. It must pass the app's password policy, is
 *  never printed, and still has to be changed at first sign-in.
 *
 *      tsx scripts/reset-workshop-team-passwords.ts --org monzermohd
 *      $env:TEAM_TEMP_PASSWORD='…'; tsx scripts/reset-workshop-team-passwords.ts --org monzermohd
 */
import { and, eq, ilike, inArray, isNull, or, sql } from 'drizzle-orm'
import { loadAuthConfig } from '../src/auth/config'
import { checkPasswordPolicy, generateTemporaryPassword, hashPassword } from '../src/auth/password'
import { revokeUserSessions } from '../src/auth/sessions'
import { writeAudit } from '../src/audit/audit'
import { createDb } from '../src/db/client'
import * as s from '../src/db/schema'
import { applyTenantContext, type Principal, type Tx } from '../src/db/tenant'
import { loadDotEnvFile, loadEnv } from '../src/env'

/** The addresses `add-workshop-team.ts` creates. */
const TEAM_EMAILS = [
  'monzer+reception@gmail.com',
  'monzer+callcenter@gmail.com',
  'monzer+advisor@gmail.com',
  'monzer+manager@gmail.com',
  'monzer+tech@gmail.com',
  'monzer+parts@gmail.com',
  'monzer+qc@gmail.com',
  'monzer+accountant@gmail.com',
  'monzer+purchasing@gmail.com',
  'monzer+hr@gmail.com',
] as const

function orgArg(argv: string[]): string {
  const i = argv.indexOf('--org')
  const value = i >= 0 ? argv[i + 1]?.trim() : undefined
  if (!value) throw new Error('Usage: tsx scripts/reset-workshop-team-passwords.ts --org <workshop slug or name>')
  return value
}

async function main(): Promise<void> {
  loadDotEnvFile()
  const needle = orgArg(process.argv.slice(2))
  const config = loadEnv()
  const authConfig = loadAuthConfig()
  const shared = process.env.TEAM_TEMP_PASSWORD
  if (shared !== undefined) {
    const refused = checkPasswordPolicy(shared)
    if (refused) throw new Error(`TEAM_TEMP_PASSWORD refused, nothing changed: ${refused.message}`)
  }
  const handle = createDb(config.DATABASE_ADMIN_URL ?? config.DATABASE_URL, 1)

  const fresh = new Map<string, { temporaryPassword: string; passwordHash: string }>()
  for (const email of TEAM_EMAILS) {
    const temporaryPassword = shared ?? generateTemporaryPassword()
    fresh.set(email, { temporaryPassword, passwordHash: await hashPassword(temporaryPassword, authConfig) })
  }

  try {
    const result = await handle.db.transaction(async (raw) => {
      const tx = raw as Tx
      await tx.execute(sql`select set_config('app.scope', 'platform', true)`)

      const orgs = await tx
        .select({ id: s.organizations.id, name: s.organizations.name, slug: s.organizations.slug })
        .from(s.organizations)
        .where(and(or(eq(s.organizations.slug, needle), ilike(s.organizations.name, needle)), isNull(s.organizations.deletedAt)))
      if (orgs.length !== 1) {
        throw new Error(`Expected exactly one workshop matching "${needle}", found ${orgs.length}: ${orgs.map((o) => `${o.name} (${o.slug})`).join(', ') || 'none'}.`)
      }
      const org = orgs[0]!

      const [owner] = await tx
        .select({ id: s.users.id })
        .from(s.users)
        .where(and(eq(s.users.orgId, org.id), eq(s.users.role, 'owner'), isNull(s.users.deletedAt)))
        .orderBy(s.users.createdAt)
        .limit(1)
      if (!owner) throw new Error(`Workshop "${org.name}" has no owner account to attribute the reset to.`)

      const accounts = await tx
        .select({ id: s.users.id, email: s.users.email, role: s.users.role })
        .from(s.users)
        .where(and(eq(s.users.orgId, org.id), inArray(s.users.email, [...TEAM_EMAILS]), isNull(s.users.deletedAt)))
      const found = new Set(accounts.map((a) => a.email))
      const missing = TEAM_EMAILS.filter((e) => !found.has(e))
      if (missing.length > 0) {
        throw new Error(`Not in "${org.name}", nothing changed: ${missing.join(', ')}`)
      }

      const principal: Principal = { userId: owner.id, orgId: org.id, branchId: null, role: 'owner', scope: 'all', name: 'reset-workshop-team-passwords' }
      await applyTenantContext(tx, principal)

      for (const account of accounts) {
        await tx
          .update(s.users)
          .set({ passwordHash: fresh.get(account.email)!.passwordHash, mustChangePassword: true, updatedBy: owner.id })
          .where(and(eq(s.users.id, account.id), eq(s.users.orgId, org.id)))
        const sessionsRevoked = await revokeUserSessions(tx, principal, account.id)
        await writeAudit(tx, {
          actor: principal,
          action: 'update',
          entity: 'user',
          entityId: account.id,
          after: { event: 'password_reset_by_admin', mustChangePassword: true, sessionsRevoked },
          source: 'seed',
        })
      }
      return { org, accounts }
    })

    console.log(`Reset ${result.accounts.length} passwords in "${result.org.name}" (${result.org.slug}).`)
    console.log(
      shared !== undefined
        ? 'Every account now has the TEAM_TEMP_PASSWORD you set (not printed); each must change it on first sign-in:'
        : 'New temporary passwords (shown once; each login must change it on first sign-in):',
    )
    for (const email of TEAM_EMAILS) {
      const role = result.accounts.find((a) => a.email === email)!.role
      const shown = shared !== undefined ? '' : ` ${fresh.get(email)!.temporaryPassword}`
      console.log(`  ${role.padEnd(12)} ${email.padEnd(32)}${shown}`)
    }
  } finally {
    await handle.close()
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
