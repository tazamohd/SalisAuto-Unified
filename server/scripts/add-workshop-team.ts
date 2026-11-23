/** Adds a team of staff logins to one existing workshop.
 *
 *  Writes exactly what `POST /admin/staff` with `mode: 'direct'` writes
 *  (`auth/service.ts` `createStaffUser`): an active `users` row on the
 *  workshop's main branch with a one-time temporary password and
 *  `must_change_password = true`, a `technicians` row for a technician, and a
 *  `staff_created` audit row attributed to the workshop's owner.
 *
 *  One transaction: if any address is already taken anywhere on the host, or
 *  the workshop cannot be found, nothing is written. Temporary passwords are
 *  printed once to stdout and stored only as argon2id hashes.
 *
 *      tsx scripts/add-workshop-team.ts --org monzermohd
 */
import { and, eq, ilike, inArray, isNull, or, sql } from 'drizzle-orm'
import { monotonicFactory } from 'ulid'
import { loadAuthConfig } from '../src/auth/config'
import { generateTemporaryPassword, hashPassword } from '../src/auth/password'
import { writeAudit } from '../src/audit/audit'
import { createDb } from '../src/db/client'
import * as s from '../src/db/schema'
import { applyTenantContext, type Principal, type Tx } from '../src/db/tenant'
import { loadDotEnvFile, loadEnv } from '../src/env'

const ulid = monotonicFactory()

/** From monzermohd.xlsx. Role ids are the `RBAC.md` ones the Arabic labels name. */
const TEAM = [
  { name: 'AUDIT-TEST Reception', email: 'monzer+reception@gmail.com', role: 'frontdesk', roleAr: 'الاستقبال' },
  { name: 'AUDIT-TEST Call Center', email: 'monzer+callcenter@gmail.com', role: 'callcenter', roleAr: 'مركز الاتصال' },
  { name: 'AUDIT-TEST Advisor', email: 'monzer+advisor@gmail.com', role: 'advisor', roleAr: 'مستشار الخدمة' },
  { name: 'AUDIT-TEST Manager', email: 'monzer+manager@gmail.com', role: 'manager', roleAr: 'المدير' },
  { name: 'AUDIT-TEST Technician', email: 'monzer+tech@gmail.com', role: 'technician', roleAr: 'فني' },
  { name: 'AUDIT-TEST Parts', email: 'monzer+parts@gmail.com', role: 'parts', roleAr: 'قطع غيار' },
  { name: 'AUDIT-TEST QC', email: 'monzer+qc@gmail.com', role: 'qc', roleAr: 'مراقبة الجودة' },
  { name: 'AUDIT-TEST Accountant', email: 'monzer+accountant@gmail.com', role: 'accountant', roleAr: 'محاسب' },
  { name: 'AUDIT-TEST Purchasing', email: 'monzer+purchasing@gmail.com', role: 'procurement', roleAr: 'المشتريات' },
  { name: 'AUDIT-TEST HR', email: 'monzer+hr@gmail.com', role: 'hr', roleAr: 'الموارد البشرية' },
] as const

function orgArg(argv: string[]): string {
  const i = argv.indexOf('--org')
  const value = i >= 0 ? argv[i + 1]?.trim() : undefined
  if (!value) throw new Error('Usage: tsx scripts/add-workshop-team.ts --org <workshop slug or name>')
  return value
}

async function main(): Promise<void> {
  loadDotEnvFile()
  const needle = orgArg(process.argv.slice(2))
  const config = loadEnv()
  const authConfig = loadAuthConfig()
  const handle = createDb(config.DATABASE_ADMIN_URL ?? config.DATABASE_URL, 1)

  const team = await Promise.all(
    TEAM.map(async (m) => {
      const temporaryPassword = generateTemporaryPassword()
      return { ...m, id: ulid(), email: m.email.toLowerCase(), temporaryPassword, passwordHash: await hashPassword(temporaryPassword, authConfig) }
    }),
  )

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
        .select({ id: s.users.id, name: s.users.name })
        .from(s.users)
        .where(and(eq(s.users.orgId, org.id), eq(s.users.role, 'owner'), isNull(s.users.deletedAt)))
        .orderBy(s.users.createdAt)
        .limit(1)
      if (!owner) throw new Error(`Workshop "${org.name}" has no owner account to attribute the new staff to.`)

      const [branch] = await tx
        .select({ id: s.branches.id, name: s.branches.name })
        .from(s.branches)
        .where(and(eq(s.branches.orgId, org.id), isNull(s.branches.deletedAt)))
        .orderBy(sql`${s.branches.isMain} desc`, s.branches.createdAt)
        .limit(1)

      /* Host-wide, not per org: the login screen sends no organization hint,
       * so an address in two tenants could not sign in at all. */
      const clashes = await tx
        .select({ email: s.users.email })
        .from(s.users)
        .where(and(inArray(s.users.email, team.map((m) => m.email)), isNull(s.users.deletedAt)))
      if (clashes.length > 0) {
        throw new Error(`Already in use, nothing written: ${clashes.map((c) => c.email).join(', ')}`)
      }

      const principal: Principal = { userId: owner.id, orgId: org.id, branchId: null, role: 'owner', scope: 'all', name: 'add-workshop-team' }
      await applyTenantContext(tx, principal)
      const branchId = branch?.id ?? null

      for (const m of team) {
        await tx.insert(s.users).values({
          id: m.id,
          orgId: org.id,
          branchId,
          email: m.email,
          name: m.name,
          nameAr: `${m.roleAr} - AUDIT-TEST`,
          role: m.role,
          passwordHash: m.passwordHash,
          mustChangePassword: true,
          status: 'active',
          createdBy: owner.id,
          updatedBy: owner.id,
        })
        if (m.role === 'technician') {
          await tx.insert(s.technicians).values({ id: ulid(), orgId: org.id, branchId, name: m.name, userId: m.id, createdBy: owner.id, updatedBy: owner.id })
        }
        await writeAudit(tx, {
          actor: principal,
          action: 'create',
          entity: 'user',
          entityId: m.id,
          after: { event: 'staff_created', email: m.email, role: m.role, mode: 'direct', expiresAt: null, mustChangePassword: true },
          source: 'seed',
        })
      }
      return { org, branch }
    })

    console.log(`Added ${team.length} staff to "${result.org.name}" (${result.org.slug}), branch: ${result.branch?.name ?? 'none'}`)
    console.log('Temporary passwords (shown once; each login must change it on first sign-in):')
    for (const m of team) console.log(`  ${m.role.padEnd(12)} ${m.email.padEnd(32)} ${m.temporaryPassword}`)
  } finally {
    await handle.close()
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
