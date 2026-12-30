/** The operator account-creation script (`scripts/create-account.ts`).
 *
 *  Verifies:
 *    - owner creation: org, branch, user, services, audit rows, argon2id hash,
 *      login with mustChangePassword, --keep-password, --kind, --slug
 *    - staff creation: technician row, audit, login, branch/expiry/keep-password
 *    - refusals: duplicate email, taken slug, weak/missing password, bad roles,
 *      unknown org, foreign branch, past expiry
 *    - wrong-password 401
 *    - CLI arg parsing
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import * as s from '../src/db/schema'
import {
  AccountRefusal,
  createOwnerAccount,
  createStaffAccount,
  assertAccountPassword,
  parseCreateAccountArgs,
} from '../scripts/create-account'
import { SEED, startHarness, type Harness } from './harness'

const PASSWORD = `operator-${Date.now()}-first-login`
let harness: Harness

let ownerResult: { orgId: string; branchId: string; userId: string; slug?: string }

beforeAll(async () => {
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

function login(email: string, password = PASSWORD) {
  return harness.app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    headers: { 'content-type': 'application/json' },
    payload: JSON.stringify({ email, password }),
  })
}

/* ── owner creation ── */
describe('owner command', () => {
  it('creates org, branch, user, services and audit rows; login works with mustChangePassword', async () => {
    ownerResult = await createOwnerAccount(harness.handle.db, {
      name: 'Test Operator',
      email: 'operator-test@example.test',
      organizationName: 'CLI Workshop',
      kind: 'garage',
      password: PASSWORD,
    })

    expect(ownerResult.orgId).toMatch(/^[0-9A-Z]{26}$/)
    expect(ownerResult.branchId).toMatch(/^[0-9A-Z]{26}$/)
    expect(ownerResult.userId).toMatch(/^[0-9A-Z]{26}$/)

    const [org] = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(s.organizations).where(eq(s.organizations.id, ownerResult.orgId)),
    )
    expect(org).toBeDefined()
    expect(org!.name).toBe('CLI Workshop')
    expect(org!.kind).toBe('garage')
    expect(org!.plan).toBe('starter')
    expect(org!.status).toBe('active')

    const [branch] = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(s.branches).where(eq(s.branches.id, ownerResult.branchId)),
    )
    expect(branch).toBeDefined()
    expect(branch!.isMain).toBe(true)

    const [user] = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(s.users).where(eq(s.users.id, ownerResult.userId)),
    )
    expect(user).toBeDefined()
    expect(user!.role).toBe('owner')
    expect(user!.status).toBe('active')
    expect(user!.mustChangePassword).toBe(true)
    expect(user!.passwordHash).toMatch(/^\$argon2id\$/)

    const svcCount = await withAuthPlane(harness.handle.db, (tx) =>
      tx
        .select({ n: sql<number>`count(*)::int` })
        .from(s.services)
        .where(eq(s.services.orgId, ownerResult.orgId)),
    )
    expect(svcCount[0]!.n).toBeGreaterThan(0)

    const auditRows = await withAuthPlane(harness.handle.db, (tx) =>
      tx
        .select()
        .from(s.auditLog)
        .where(
          and(
            eq(s.auditLog.actorId, ownerResult.userId),
            eq(s.auditLog.entity, 'organization'),
          ),
        ),
    )
    expect(auditRows.length).toBeGreaterThanOrEqual(1)

    const res = await login('operator-test@example.test')
    expect(res.statusCode).toBe(200)
    const body = JSON.parse(res.body)
    expect(body.user.mustChangePassword).toBe(true)
  })

  it('writes nothing to the demo tenant', async () => {
    const [seedUserCount] = await withAuthPlane(harness.handle.db, (tx) =>
      tx
        .select({ n: sql<number>`count(*)::int` })
        .from(s.users)
        .where(
          and(
            eq(s.users.orgId, SEED.orgId),
            eq(s.users.email, 'operator-test@example.test'),
          ),
        ),
    )
    expect(seedUserCount!.n).toBe(0)
  })

  it('--keep-password sets mustChangePassword false', async () => {
    const r = await createOwnerAccount(harness.handle.db, {
      name: 'Keep Pass Owner',
      email: 'keeppass-owner@example.test',
      organizationName: 'Keep Workshop',
      kind: 'garage',
      keepPassword: true,
      password: PASSWORD,
    })
    const [user] = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(s.users).where(eq(s.users.id, r.userId)),
    )
    expect(user!.mustChangePassword).toBe(false)
  })

  it('--kind parts_store creates org with that kind', async () => {
    const r = await createOwnerAccount(harness.handle.db, {
      name: 'Parts Owner',
      email: 'parts-owner@example.test',
      organizationName: 'Parts Place',
      kind: 'parts_store',
      password: PASSWORD,
    })
    const [org] = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(s.organizations).where(eq(s.organizations.id, r.orgId)),
    )
    expect(org!.kind).toBe('parts_store')
  })

  it('--slug sets explicit slug', async () => {
    const r = await createOwnerAccount(harness.handle.db, {
      name: 'Slug Owner',
      email: 'slug-owner@example.test',
      organizationName: 'Slug Workshop',
      kind: 'garage',
      slug: 'explicit-test-slug',
      password: PASSWORD,
    })
    const [org] = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(s.organizations).where(eq(s.organizations.id, r.orgId)),
    )
    expect(org!.slug).toBe('explicit-test-slug')
  })

  it('refuses duplicate email including demo owner', async () => {
    await expect(
      createOwnerAccount(harness.handle.db, {
        name: 'Dup',
        email: 'owner@salisauto.sa',
        organizationName: 'Dup Org',
        kind: 'garage',
        password: PASSWORD,
      }),
    ).rejects.toThrow(AccountRefusal)
  })

  it('refuses a taken slug', async () => {
    await expect(
      createOwnerAccount(harness.handle.db, {
        name: 'Slug Clash',
        email: 'slug-clash@example.test',
        organizationName: 'Clash Workshop',
        kind: 'garage',
        slug: 'explicit-test-slug',
        password: PASSWORD,
      }),
    ).rejects.toThrow(AccountRefusal)
  })

  it('refuses a weak password', async () => {
    await expect(
      createOwnerAccount(harness.handle.db, {
        name: 'Weak',
        email: 'weak@example.test',
        organizationName: 'Weak Org',
        kind: 'garage',
        password: 'short',
      }),
    ).rejects.toThrow(AccountRefusal)
  })

  it('refuses when password is empty', async () => {
    expect(() => assertAccountPassword('')).toThrow(AccountRefusal)
  })
})

/* ── staff creation ── */
describe('staff command', () => {
  it('creates a technician with technicians row, audit, and login with mustChangePassword', async () => {
    const r = await createStaffAccount(harness.handle.db, {
      org: ownerResult.orgId,
      name: 'Ali Tech',
      email: 'ali-tech@example.test',
      role: 'technician',
      password: PASSWORD,
    })
    expect(r.userId).toMatch(/^[0-9A-Z]{26}$/)

    const [user] = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(s.users).where(eq(s.users.id, r.userId)),
    )
    expect(user!.role).toBe('technician')
    expect(user!.mustChangePassword).toBe(true)
    expect(user!.status).toBe('active')

    const techRows = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(s.technicians).where(eq(s.technicians.userId, r.userId)),
    )
    expect(techRows).toHaveLength(1)

    const auditRows = await withAuthPlane(harness.handle.db, (tx) =>
      tx
        .select()
        .from(s.auditLog)
        .where(
          and(eq(s.auditLog.entityId, r.userId), eq(s.auditLog.entity, 'user')),
        ),
    )
    expect(auditRows.length).toBeGreaterThanOrEqual(1)

    const res = await login('ali-tech@example.test')
    expect(res.statusCode).toBe(200)
    const body = JSON.parse(res.body)
    expect(body.user.mustChangePassword).toBe(true)
  })

  it('supports org by id, branch, expiry and keep-password', async () => {
    const future = new Date(Date.now() + 90 * 86_400_000).toISOString()
    const r = await createStaffAccount(harness.handle.db, {
      org: ownerResult.orgId,
      name: 'Branch Staff',
      email: 'branch-staff@example.test',
      role: 'advisor',
      branch: ownerResult.branchId,
      expires: future,
      keepPassword: true,
      password: PASSWORD,
    })
    const [user] = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select().from(s.users).where(eq(s.users.id, r.userId)),
    )
    expect(user!.branchId).toBe(ownerResult.branchId)
    expect(user!.expiresAt).toBeTruthy()
    expect(user!.mustChangePassword).toBe(false)
  })

  it('refuses non-staff roles', async () => {
    for (const role of ['owner', 'superadmin', 'customer', 'supplier', 'test', 'janitor']) {
      await expect(
        createStaffAccount(harness.handle.db, {
          org: ownerResult.orgId,
          name: 'Bad Role',
          email: `bad-role-${role}@example.test`,
          role,
          password: PASSWORD,
        }),
      ).rejects.toThrow(AccountRefusal)
    }
  })

  it('refuses an unknown org', async () => {
    await expect(
      createStaffAccount(harness.handle.db, {
        org: 'nonexistent-org-slug-zzz',
        name: 'No Org',
        email: 'no-org@example.test',
        role: 'manager',
        password: PASSWORD,
      }),
    ).rejects.toThrow(AccountRefusal)
  })

  it('refuses a branch from another org', async () => {
    await expect(
      createStaffAccount(harness.handle.db, {
        org: ownerResult.orgId,
        name: 'Foreign Branch',
        email: 'foreign-branch@example.test',
        role: 'manager',
        branch: SEED.mainBranchId,
        password: PASSWORD,
      }),
    ).rejects.toThrow(AccountRefusal)
  })

  it('refuses a past expiry', async () => {
    await expect(
      createStaffAccount(harness.handle.db, {
        org: ownerResult.orgId,
        name: 'Past Expiry',
        email: 'past-expiry@example.test',
        role: 'manager',
        expires: '2020-01-01T00:00:00Z',
        password: PASSWORD,
      }),
    ).rejects.toThrow(AccountRefusal)
  })

  it('refuses duplicate email', async () => {
    await expect(
      createStaffAccount(harness.handle.db, {
        org: ownerResult.orgId,
        name: 'Dup Staff',
        email: 'ali-tech@example.test',
        role: 'manager',
        password: PASSWORD,
      }),
    ).rejects.toThrow(AccountRefusal)
  })
})

/* ── other ── */
describe('login and CLI parsing', () => {
  it('wrong password returns 401', async () => {
    const res = await login('operator-test@example.test', 'wrong-password-absolutely')
    expect(res.statusCode).toBe(401)
  })

  it('parseCreateAccountArgs handles valid and invalid inputs', () => {
    const owner = parseCreateAccountArgs([
      'node', 'create-account.ts',
      'owner',
      '--name', 'A',
      '--email', 'a@b.c',
      '--organization', 'O',
      '--kind', 'garage',
    ])
    expect(owner.command).toBe('owner')

    const staff = parseCreateAccountArgs([
      'node', 'create-account.ts',
      'staff',
      '--org', 'some-slug',
      '--name', 'B',
      '--email', 'b@c.d',
      '--role', 'technician',
    ])
    expect(staff.command).toBe('staff')

    const help = parseCreateAccountArgs(['node', 'create-account.ts', 'help'])
    expect(help.command).toBe('help')

    const empty = parseCreateAccountArgs(['node', 'create-account.ts'])
    expect(empty.command).toBe('help')

    expect(() =>
      parseCreateAccountArgs(['node', 'create-account.ts', 'owner', '--password', 'x']),
    ).toThrow(AccountRefusal)
    expect(() =>
      parseCreateAccountArgs(['node', 'create-account.ts', 'owner', '--unknown', 'x']),
    ).toThrow(AccountRefusal)
    expect(() =>
      parseCreateAccountArgs(['node', 'create-account.ts', 'destroy']),
    ).toThrow(AccountRefusal)
  })
})
