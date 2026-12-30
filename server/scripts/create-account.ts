/** Operator script: creates the first owner account or a staff account.
 *
 *  A fresh production database has no organizations and no users, and the API
 *  refuses to boot without PUBLIC_LEAD_ORG_ID — which names the organization
 *  this script creates. So this is the bootstrap: run it once against the
 *  production database (or staging, or any host), hand the printed org id to
 *  the environment, and the API can start.
 *
 *  Deliberately NOT `loadEnv()`. In production that refuses to proceed without
 *  `PUBLIC_LEAD_ORG_ID`, `JWT_SECRET` ≥ 32 bytes, and other values that may
 *  not exist on a bare host. The only configuration this script truly needs is
 *  a database URL and the auth-config parameters for argon2, and those have
 *  safe defaults.
 *
 *  Usage:
 *
 *    SALIS_ACCOUNT_PASSWORD='<strong password>' \
 *      npm run accounts:create -- owner \
 *        --name 'First Admin' --email admin@example.com \
 *        --organization 'My Workshop'
 *
 *    SALIS_ACCOUNT_PASSWORD='<strong password>' \
 *      npm run accounts:create -- staff \
 *        --org my-workshop --name 'Jane Tech' \
 *        --email jane@example.com --role technician
 */
import { and, eq, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  defaultServicesFor,
  ORGANIZATION_KINDS,
  roleId,
  type OrganizationKind,
  type RoleId,
} from '@salis/contract'
import { checkPasswordPolicy, hashPassword, MIN_PASSWORD_LENGTH } from '../src/auth/password'
import { loadAuthConfig } from '../src/auth/config'
import { STAFF_ROLES, uniqueSlug } from '../src/auth/service'
import { withAuthPlane } from '../src/auth/context'
import {
  branches,
  organizations,
  services,
  technicians,
  users,
} from '../src/db/schema'
import { applyTenantContext, type Principal, type Tx } from '../src/db/tenant'
import { writeAudit } from '../src/audit/audit'
import { loadDotEnvFile } from '../src/env'
import { seedFinanceSetup } from '../src/accounting/templates/seed-finance-setup'
import { seedOrganizationDefaults } from '../src/modules/org-defaults/org-defaults.service'
import { createDb, type Database } from '../src/db/client'

// ── public constants ────────────────────────────────────────────────

export const PASSWORD_ENV = 'SALIS_ACCOUNT_PASSWORD'

const SLUG_SHAPE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

// ── error type ──────────────────────────────────────────────────────

export class AccountRefusal extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'AccountRefusal'
  }
}

// ── option types ────────────────────────────────────────────────────

export interface OwnerAccountOptions {
  name: string
  email: string
  organizationName: string
  organizationNameAr?: string
  kind?: OrganizationKind
  slug?: string
  keepPassword?: boolean
  password: string
}

export interface StaffAccountOptions {
  org: string
  name: string
  email: string
  role: string
  branch?: string
  expires?: string
  keepPassword?: boolean
  password: string
}

export interface CreatedAccount {
  userId: string
  orgId: string
  branchId: string
  role: string
  slug?: string
}

// ── shared helpers ──────────────────────────────────────────────────

export function assertAccountPassword(password: string): void {
  if (!password) {
    throw new AccountRefusal(
      'missing_password',
      `Set ${PASSWORD_ENV} in the environment (at least ${MIN_PASSWORD_LENGTH} characters).`,
    )
  }
  const policy = checkPasswordPolicy(password)
  if (policy) throw new AccountRefusal('weak_password', policy.message)
}

async function assertEmailFree(tx: Tx, email: string): Promise<void> {
  const [taken] = await tx
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.email, email), isNull(users.deletedAt)))
    .limit(1)
  if (taken) {
    throw new AccountRefusal('email_taken', `An account with email "${email}" already exists.`)
  }
}

// ── owner command ───────────────────────────────────────────────────

export async function createOwnerAccount(
  db: Database,
  opts: OwnerAccountOptions,
): Promise<CreatedAccount> {
  assertAccountPassword(opts.password)

  const name = opts.name.trim()
  const email = opts.email.trim().toLowerCase()
  const orgName = opts.organizationName.trim()
  const kind: OrganizationKind = opts.kind ?? 'garage'
  if (!name) throw new AccountRefusal('missing_name', '--name is required.')
  if (!email) throw new AccountRefusal('missing_email', '--email is required.')
  if (!orgName) throw new AccountRefusal('missing_organization', '--organization is required.')
  if (!(ORGANIZATION_KINDS as readonly string[]).includes(kind)) {
    throw new AccountRefusal('invalid_kind', `"${kind}" is not a valid organization kind. Use one of: ${ORGANIZATION_KINDS.join(', ')}`)
  }
  if (opts.slug && !SLUG_SHAPE.test(opts.slug)) {
    throw new AccountRefusal('invalid_slug', `"${opts.slug}" is not a valid slug (lowercase letters, digits, hyphens).`)
  }

  const authConfig = loadAuthConfig()
  const passwordHash = await hashPassword(opts.password, authConfig)
  const orgId = ulid()
  const branchId = ulid()
  const userId = ulid()
  const defaultServices = defaultServicesFor(kind)

  let slug: string | undefined

  await withAuthPlane(db, async (tx) => {
    await assertEmailFree(tx, email)

    if (opts.slug) {
      const [clash] = await tx
        .select({ id: organizations.id })
        .from(organizations)
        .where(eq(organizations.slug, opts.slug))
        .limit(1)
      if (clash) {
        throw new AccountRefusal('slug_taken', `The slug "${opts.slug}" is already taken.`)
      }
      slug = opts.slug
    } else {
      slug = await uniqueSlug(tx, orgName, email)
    }

    await tx.insert(organizations).values({
      id: orgId,
      name: orgName,
      ...(opts.organizationNameAr ? { nameAr: opts.organizationNameAr } : {}),
      slug,
      kind,
      plan: 'starter',
      status: 'active',
    })
    await tx.insert(branches).values({
      id: branchId,
      orgId,
      branchId,
      name: 'Main Branch',
      isMain: true,
      createdBy: userId,
      updatedBy: userId,
    })
    await tx
      .insert(users)
      .values({
        id: userId,
        orgId,
        branchId,
        email,
        name,
        role: 'owner',
        passwordHash,
        mustChangePassword: !opts.keepPassword,
        status: 'active',
        createdBy: userId,
        updatedBy: userId,
      })
    if (defaultServices.length > 0) {
      await tx.insert(services).values(
        defaultServices.map((svc) => ({
          id: ulid(),
          orgId,
          branchId: null,
          icon: svc.icon,
          label: svc.label,
          createdBy: userId,
          updatedBy: userId,
        })),
      )
    }
    await seedFinanceSetup(tx, { orgId, userId })
    await seedOrganizationDefaults(tx, { orgId, branchId, actorId: userId })
  })

  const principal: Principal = {
    userId,
    orgId,
    branchId: null,
    role: 'owner',
    scope: 'all',
    name,
  }
  await db.transaction(async (raw) => {
    const tx = raw as Tx
    await applyTenantContext(tx, principal)
    await writeAudit(tx, {
      actor: principal,
      action: 'create',
      entity: 'organization',
      entityId: orgId,
      after: {
        event: 'created_by_operator',
        name: orgName,
        kind,
        branchId,
        defaultServices: defaultServices.length,
        script: 'server/scripts/create-account.ts',
      },
      source: 'seed',
    })
    await writeAudit(tx, {
      actor: principal,
      action: 'create',
      entity: 'user',
      entityId: userId,
      after: {
        event: 'created_by_operator',
        email,
        role: 'owner',
        mustChangePassword: !opts.keepPassword,
      },
      source: 'seed',
    })
  })

  return { userId, orgId, branchId, role: 'owner', slug }
}

// ── staff command ───────────────────────────────────────────────────

export async function createStaffAccount(
  db: Database,
  opts: StaffAccountOptions,
): Promise<CreatedAccount> {
  assertAccountPassword(opts.password)

  const name = opts.name.trim()
  const email = opts.email.trim().toLowerCase()
  if (!name) throw new AccountRefusal('missing_name', '--name is required.')
  if (!email) throw new AccountRefusal('missing_email', '--email is required.')
  if (!opts.org) throw new AccountRefusal('missing_org', '--org is required.')
  if (!opts.role) throw new AccountRefusal('missing_role', '--role is required.')

  const parsedRole = roleId.safeParse(opts.role)
  if (!parsedRole.success || !STAFF_ROLES.includes(parsedRole.data)) {
    throw new AccountRefusal(
      'invalid_role',
      `"${opts.role}" is not a staff role this script may create. Use one of: ${STAFF_ROLES.join(', ')}`,
    )
  }
  const role: RoleId = parsedRole.data

  let expiresAt: Date | null = null
  if (opts.expires) {
    const parsed = new Date(opts.expires)
    if (Number.isNaN(parsed.getTime())) {
      throw new AccountRefusal('invalid_expiry', `"${opts.expires}" is not a valid date.`)
    }
    if (parsed.getTime() <= Date.now()) {
      throw new AccountRefusal('past_expiry', 'That end date has already passed.')
    }
    expiresAt = parsed
  }

  const isUlid = /^[0-9A-Z]{26}$/.test(opts.org)
  const authConfig = loadAuthConfig()
  const passwordHash = await hashPassword(opts.password, authConfig)
  const userId = ulid()

  let orgId: string
  let mainBranchId: string
  let resolvedBranchId: string

  await withAuthPlane(db, async (tx) => {
    const orgRows = isUlid
      ? await tx
          .select({ id: organizations.id, status: organizations.status })
          .from(organizations)
          .where(and(eq(organizations.id, opts.org), isNull(organizations.deletedAt)))
          .limit(1)
      : await tx
          .select({ id: organizations.id, status: organizations.status })
          .from(organizations)
          .where(and(eq(organizations.slug, opts.org), isNull(organizations.deletedAt)))
          .limit(1)

    if (orgRows.length === 0) {
      throw new AccountRefusal('unknown_org', `No organization found for "${opts.org}".`)
    }
    const org = orgRows[0]
    if (org.status !== 'active') {
      throw new AccountRefusal('inactive_org', `Organization "${opts.org}" is not active (status: ${org.status}).`)
    }
    orgId = org.id

    const [main] = await tx
      .select({ id: branches.id })
      .from(branches)
      .where(and(eq(branches.orgId, orgId), eq(branches.isMain, true), isNull(branches.deletedAt)))
      .limit(1)
    if (!main) {
      throw new AccountRefusal('no_main_branch', 'The organization has no main branch.')
    }
    mainBranchId = main.id

    if (opts.branch) {
      if (!/^[0-9A-Z]{26}$/.test(opts.branch)) {
        throw new AccountRefusal('invalid_branch', `"${opts.branch}" is not a valid branch id (26-character ULID).`)
      }
      const [br] = await tx
        .select({ id: branches.id })
        .from(branches)
        .where(and(eq(branches.id, opts.branch), eq(branches.orgId, orgId!), isNull(branches.deletedAt)))
        .limit(1)
      if (!br) {
        throw new AccountRefusal('foreign_branch', `Branch "${opts.branch}" does not belong to this organization.`)
      }
      resolvedBranchId = br.id
    } else {
      resolvedBranchId = mainBranchId
    }

    await assertEmailFree(tx, email)
  })

  const principal: Principal = {
    userId,
    orgId: orgId!,
    branchId: resolvedBranchId!,
    role,
    scope: 'all',
    name,
  }

  await db.transaction(async (raw) => {
    const tx = raw as Tx
    await applyTenantContext(tx, principal)
    await tx
      .insert(users)
      .values({
        id: userId,
        orgId: orgId!,
        branchId: resolvedBranchId!,
        email,
        name,
        role,
        passwordHash,
        mustChangePassword: !opts.keepPassword,
        status: 'active',
        expiresAt,
        createdBy: userId,
        updatedBy: userId,
      })
    if (role === 'technician') {
      await tx.insert(technicians).values({
        id: ulid(),
        orgId: orgId!,
        branchId: resolvedBranchId!,
        name,
        userId,
        createdBy: userId,
        updatedBy: userId,
      })
    }
    await writeAudit(tx, {
      actor: principal,
      action: 'create',
      entity: 'user',
      entityId: userId,
      after: {
        event: 'staff_created_by_operator',
        email,
        role,
        mustChangePassword: !opts.keepPassword,
        expiresAt: expiresAt?.toISOString() ?? null,
        script: 'server/scripts/create-account.ts',
      },
      source: 'seed',
    })
  })

  return { userId, orgId: orgId!, branchId: resolvedBranchId!, role }
}

// ── CLI ─────────────────────────────────────────────────────────────

export const USAGE = `
Usage:
  npm run accounts:create -- owner [options]
  npm run accounts:create -- staff [options]
  npm run accounts:create -- help

Owner options:
  --name <name>              Full name of the owner (required)
  --email <email>            Login email (required)
  --organization <name>      Organization name (required)
  --organization-ar <name>   Arabic organization name (optional)
  --kind <kind>              Organization kind (default: garage)
                             Values: ${ORGANIZATION_KINDS.join(', ')}
  --slug <slug>              Explicit URL slug (optional, auto-derived)
  --keep-password            Do not force a password change on first login

Staff options:
  --org <slug-or-id>         Organization slug or ULID id (required)
  --name <name>              Full name (required)
  --email <email>            Login email (required)
  --role <role>              Staff role (required)
                             Values: ${STAFF_ROLES.join(', ')}
  --branch <ulid>            Branch id (optional, defaults to main)
  --expires <iso-date>       Account end date (optional)
  --keep-password            Do not force a password change on first login

Password:
  Set ${PASSWORD_ENV} in the environment. The --password flag is refused.
`.trim()

export interface ParsedArgs {
  command: 'owner' | 'staff' | 'help'
  flags: Record<string, string | true>
}

export function parseCreateAccountArgs(argv: string[]): ParsedArgs {
  const args = argv.slice(2)
  const command = args[0]
  if (!command || command === 'help' || command === '--help') {
    return { command: 'help', flags: {} }
  }
  if (command !== 'owner' && command !== 'staff') {
    throw new AccountRefusal('unknown_command', `Unknown command "${command}". Use owner, staff or help.`)
  }
  const flags: Record<string, string | true> = {}
  for (let i = 1; i < args.length; i++) {
    const arg = args[i]
    if (!arg.startsWith('--')) {
      throw new AccountRefusal('unexpected_arg', `Unexpected argument "${arg}".`)
    }
    const key = arg.slice(2)
    if (key === 'password') {
      throw new AccountRefusal(
        'password_on_argv',
        `Never pass the password on the command line — it leaks into shell history and process lists. Set ${PASSWORD_ENV} in the environment instead.`,
      )
    }
    if (key in flags) {
      throw new AccountRefusal('duplicate_flag', `"--${key}" was given more than once.`)
    }
    if (key === 'keep-password') {
      flags[key] = true
      continue
    }
    const value = args[++i]
    if (value === undefined || value.startsWith('--')) {
      throw new AccountRefusal('missing_value', `"--${key}" needs a value.`)
    }
    flags[key] = value
  }

  const ownerRequired = ['name', 'email', 'organization']
  const ownerKnown = new Set([...ownerRequired, 'organization-ar', 'kind', 'slug', 'keep-password'])
  const staffRequired = ['org', 'name', 'email', 'role']
  const staffKnown = new Set([...staffRequired, 'branch', 'expires', 'keep-password'])

  const known = command === 'owner' ? ownerKnown : staffKnown
  const required = command === 'owner' ? ownerRequired : staffRequired

  for (const key of Object.keys(flags)) {
    if (!known.has(key)) {
      throw new AccountRefusal('unknown_flag', `Unknown flag "--${key}" for the ${command} command.`)
    }
  }
  for (const key of required) {
    if (!(key in flags)) {
      throw new AccountRefusal('missing_flag', `"--${key}" is required for the ${command} command.`)
    }
  }
  return { command, flags }
}

async function main(): Promise<void> {
  loadDotEnvFile()

  const parsed = parseCreateAccountArgs(process.argv)
  if (parsed.command === 'help') {
    process.stdout.write(USAGE + '\n')
    return
  }

  const dbUrl = process.env.DATABASE_ADMIN_URL || process.env.DATABASE_URL
  if (!dbUrl) {
    throw new AccountRefusal(
      'no_database',
      'Set DATABASE_ADMIN_URL or DATABASE_URL in the environment.',
    )
  }

  const password = process.env[PASSWORD_ENV] ?? ''
  const handle = createDb(dbUrl, 2)

  try {
    if (parsed.command === 'owner') {
      const result = await createOwnerAccount(handle.db, {
        name: parsed.flags.name as string,
        email: parsed.flags.email as string,
        organizationName: parsed.flags.organization as string,
        organizationNameAr: parsed.flags['organization-ar'] as string | undefined,
        kind: (parsed.flags.kind as OrganizationKind | undefined),
        slug: parsed.flags.slug as string | undefined,
        keepPassword: parsed.flags['keep-password'] === true,
        password,
      })
      process.stdout.write(
        `\nOwner account created.\n` +
          `  Organization : ${result.orgId}\n` +
          `  Branch       : ${result.branchId}\n` +
          `  User         : ${result.userId}\n` +
          `  Slug         : ${result.slug}\n` +
          `  Role         : ${result.role}\n\n` +
          `Next: set PUBLIC_LEAD_ORG_ID=${result.orgId} and restart the API.\n`,
      )
    } else {
      const result = await createStaffAccount(handle.db, {
        org: parsed.flags.org as string,
        name: parsed.flags.name as string,
        email: parsed.flags.email as string,
        role: parsed.flags.role as string,
        branch: parsed.flags.branch as string | undefined,
        expires: parsed.flags.expires as string | undefined,
        keepPassword: parsed.flags['keep-password'] === true,
        password,
      })
      process.stdout.write(
        `\nStaff account created.\n` +
          `  Organization : ${result.orgId}\n` +
          `  Branch       : ${result.branchId}\n` +
          `  User         : ${result.userId}\n` +
          `  Role         : ${result.role}\n`,
      )
    }
  } finally {
    await handle.close()
  }
}

if (process.argv[1]?.endsWith('create-account.ts')) {
  main().catch((err) => {
    if (err instanceof AccountRefusal) {
      process.stderr.write(`Refused: ${err.message}\n`)
      process.exit(1)
    }
    throw err
  })
}
