/** Audit task 5.1.2 — the staff-employee backfill.
 *
 *  It is a dry run by default: it reports the staff accounts that have no
 *  employee record and what it would create or link, and writes nothing. Only
 *  an explicit `--apply` writes; a second run then finds nothing to do.
 *  Customer and supplier portal logins, platform `superadmin` accounts and `test` accounts
 *  are not staff and are left alone. A name shared by more than one unlinked
 *  employee record is never linked, and a pending login gets a pending record.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  backfillStaffEmployees,
  parseBackfillArgs,
} from '../scripts/backfill-staff-employees'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { resetDatabase } from './harness'

let env: Env
let admin: DbHandle

interface Fixture {
  orgId: string
  ownerId: string
  advisorId: string
  techId: string
  pendingId: string
  twinId: string
  customerId: string
  supplierId: string
  superadminId: string
  testId: string
  unlinkedEmployeeId: string
  twinEmployeeIds: string[]
}

async function insertOrgFixtures(): Promise<Fixture> {
  const orgId = ulid()
  const ownerId = ulid()
  const advisorId = ulid()
  const techId = ulid()
  const pendingId = ulid()
  const twinId = ulid()
  const customerId = ulid()
  const supplierId = ulid()
  const superadminId = ulid()
  const testId = ulid()
  const unlinkedEmployeeId = ulid()
  const twinEmployeeIds = [ulid(), ulid()]
  await admin.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    await tx.execute(sql`
      insert into organizations (id, name, slug, kind, plan, status)
      values (${orgId}, 'Backfill Staff Garage', ${'backfill-' + orgId.toLowerCase()}, 'garage', 'starter', 'active')
    `)
    const insertUser = async (
      id: string,
      name: string,
      role: string,
      email: string,
      ago: string,
      status = 'active',
    ) => {
      await tx.execute(sql`
        insert into users (id, org_id, branch_id, email, name, role, status, created_at)
        values (${id}, ${orgId}, null, ${email}, ${name}, ${role}, ${status}, now() - (${ago}::text)::interval)
      `)
    }
    /* Staff, oldest first — the plan and the apply both walk them in this
     *  order, so the numbers below are the order they are handed out in. */
    await insertUser(ownerId, 'Owner Backfill', 'owner', `owner-${orgId}@fixture.test`, '8 minutes')
    await insertUser(advisorId, 'Advisor Dry', 'advisor', `advisor-${orgId}@fixture.test`, '7 minutes')
    await insertUser(techId, 'Tech Link', 'technician', `tech-${orgId}@fixture.test`, '6 minutes')
    await insertUser(pendingId, 'Pending Hire', 'advisor', `pending-${orgId}@fixture.test`, '5 minutes', 'pending')
    await insertUser(twinId, 'Twin Name', 'advisor', `twin-${orgId}@fixture.test`, '4 minutes')
    /* Not staff: none of these may appear in the plan or get a record. */
    await insertUser(customerId, 'Portal Customer', 'customer', `customer-${orgId}@fixture.test`, '3 minutes')
    await insertUser(supplierId, 'Portal Supplier', 'supplier', `supplier-${orgId}@fixture.test`, '3 minutes')
    await insertUser(superadminId, 'Platform Admin', 'superadmin', `superadmin-${orgId}@fixture.test`, '2 minutes')
    await insertUser(testId, 'Test Account', 'test', `test-${orgId}@fixture.test`, '1 minute')
    await tx.execute(sql`
      insert into employees (id, org_id, branch_id, employee_number, name, status, salary_halalas)
      values
        (${unlinkedEmployeeId}, ${orgId}, null, 'EMP-0007', 'tech link', 'active', 0),
        (${twinEmployeeIds[0]}, ${orgId}, null, 'EMP-0010', 'Twin Name', 'active', 0),
        (${twinEmployeeIds[1]}, ${orgId}, null, 'EMP-0011', ' twin name ', 'active', 0)
    `)
  })
  return { orgId, ownerId, advisorId, techId, pendingId, twinId, customerId, supplierId, superadminId, testId, unlinkedEmployeeId, twinEmployeeIds }
}

async function orgEmployees(orgId: string) {
  return admin.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true)`)
    return (await tx.execute(sql`
      select id, employee_number, name, status, user_id
        from employees
       where org_id = ${orgId} and deleted_at is null
       order by employee_number
    `)) as unknown as { id: string; employee_number: string; name: string; status: string; user_id: string | null }[]
  })
}

async function employeeAuditRows(orgId: string) {
  return admin.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    return (await tx.execute(sql`
      select action, actor_role, source
        from audit_log
       where org_id = ${orgId} and entity = 'employee'
       order by ts
    `)) as unknown as { action: string; actor_role: string | null; source: string }[]
  })
}

beforeAll(async () => {
  env = await resetDatabase()
  admin = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 2)
}, 120_000)

afterAll(async () => {
  await admin?.close()
})

describe('parseBackfillArgs', () => {
  it('is a dry run by default and writes only with --apply', () => {
    expect(parseBackfillArgs([])).toEqual({ apply: false })
    expect(parseBackfillArgs(['--apply'])).toEqual({ apply: true })
    expect(() => parseBackfillArgs(['--aply'])).toThrow(/unknown argument/)
  })
})

describe('backfillStaffEmployees', () => {
  it('dry run by default: reports what it would change and writes nothing', async () => {
    const fx = await insertOrgFixtures()
    const before = await orgEmployees(fx.orgId)
    expect(before).toHaveLength(3)
    expect(before[0]).toMatchObject({ employee_number: 'EMP-0007', user_id: null })

    const lines: string[] = []
    const summary = await backfillStaffEmployees(admin.db, { log: (line) => lines.push(line) })
    expect(summary.apply).toBe(false)
    const line = summary.lines.find((entry) => entry.orgId === fx.orgId)
    expect(line).toMatchObject({ missing: 5, created: 4, linked: 1 })
    expect(line!.changes.map((change) => [change.name, change.action, change.employeeNumber])).toEqual([
      ['Owner Backfill', 'create', 'EMP-0012'],
      ['Advisor Dry', 'create', 'EMP-0013'],
      ['Tech Link', 'link', 'EMP-0007'],
      ['Pending Hire', 'create', 'EMP-0014'],
      ['Twin Name', 'create', 'EMP-0015'],
    ])
    expect(summary.created).toBeGreaterThanOrEqual(4)
    expect(summary.linked).toBeGreaterThanOrEqual(1)
    expect(summary.failed).toBe(0)

    expect(lines).toContain(
      `org ${fx.orgId} Backfill Staff Garage: would create 4 employee record(s), link 1 (5 staff account(s) without one)`,
    )
    expect(lines).toContain('  would create EMP-0012 for Owner Backfill (owner)')
    expect(lines).toContain('  would link EMP-0007 to Tech Link (technician)')
    expect(lines).toContain('  would create EMP-0015 for Twin Name (advisor)')
    expect(lines).toContain(
      '    2 unlinked employee records share the name "Twin Name", so the name is ambiguous and no existing record is linked.',
    )
    expect(lines.some((entry) => entry.startsWith('dry run: ') && entry.includes('nothing was written'))).toBe(true)

    /* Two unlinked records share the twin's name, so neither is claimed. */
    const twin = line!.changes.find((change) => change.userId === fx.twinId)
    expect(twin).toMatchObject({ action: 'create', nameMatches: 2, createdReason: 'ambiguous_name' })
    expect(line!.changes.filter((change) => change.action === 'link').map((change) => change.nameMatches)).toEqual([1])
    expect(twin!.note).toContain('ambiguous')

    /* Not staff: a customer or supplier portal login, a platform administrator and the
     *  all-access test account. */
    for (const id of [fx.customerId, fx.supplierId, fx.superadminId, fx.testId]) {
      expect(line!.changes.some((change) => change.userId === id)).toBe(false)
    }

    const after = await orgEmployees(fx.orgId)
    expect(after).toEqual(before)
    expect(await employeeAuditRows(fx.orgId)).toEqual([])
  })

  it('--apply creates and links the records, and a second run changes nothing', async () => {
    const fx = await insertOrgFixtures()
    const lines: string[] = []
    const applied = await backfillStaffEmployees(admin.db, { apply: true, log: (line) => lines.push(line) })
    const line = applied.lines.find((entry) => entry.orgId === fx.orgId)
    expect(line).toMatchObject({ missing: 5, created: 4, linked: 1 })
    expect(applied.failed).toBe(0)
    expect(lines.some((entry) => entry.startsWith('applied: '))).toBe(true)

    const rows = await orgEmployees(fx.orgId)
    const byUser = new Map(rows.filter((row) => row.user_id).map((row) => [row.user_id!, row]))
    expect(byUser.get(fx.ownerId)).toMatchObject({ employee_number: 'EMP-0012', name: 'Owner Backfill', status: 'active' })
    expect(byUser.get(fx.advisorId)).toMatchObject({ employee_number: 'EMP-0013', status: 'active' })
    expect(byUser.get(fx.techId)).toMatchObject({ id: fx.unlinkedEmployeeId, employee_number: 'EMP-0007' })
    /* The invited login has not accepted yet: its record is pending too. */
    expect(byUser.get(fx.pendingId)).toMatchObject({ employee_number: 'EMP-0014', status: 'pending' })
    expect(byUser.get(fx.twinId)).toMatchObject({ employee_number: 'EMP-0015', status: 'active' })
    for (const id of [fx.customerId, fx.supplierId, fx.superadminId, fx.testId]) {
      expect(byUser.has(id)).toBe(false)
    }
    /* The two records sharing the twin's name were left exactly as they were. */
    const twins = rows.filter((row) => fx.twinEmployeeIds.includes(row.id))
    expect(twins).toHaveLength(2)
    expect(twins.every((row) => row.user_id === null)).toBe(true)
    /* Three records existed; four were created and one of the three was
     *  linked rather than created. */
    expect(rows).toHaveLength(7)

    /* One audit row per link and per create, filed as the job it is. */
    const audit = await employeeAuditRows(fx.orgId)
    expect(audit).toHaveLength(5)
    expect(audit.filter((row) => row.action === 'update')).toHaveLength(1)
    expect(audit.filter((row) => row.action === 'create')).toHaveLength(4)
    expect(audit.every((row) => row.source === 'job' && row.actor_role === 'owner')).toBe(true)

    const repeatLines: string[] = []
    const repeat = await backfillStaffEmployees(admin.db, { apply: true, log: (entry) => repeatLines.push(entry) })
    const repeatLine = repeat.lines.find((entry) => entry.orgId === fx.orgId)
    expect(repeatLine).toMatchObject({ missing: 0, created: 0, linked: 0 })
    expect(repeat.created).toBe(0)
    expect(repeat.linked).toBe(0)
    expect(repeat.failed).toBe(0)
    expect(await orgEmployees(fx.orgId)).toEqual(rows)
  })

  it("links the owner's own unlinked record", async () => {
    const orgId = ulid()
    const ownerId = ulid()
    const recordId = ulid()
    await admin.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
      await tx.execute(sql`
        insert into organizations (id, name, slug, kind, plan, status)
        values (${orgId}, 'Owner Link Garage', ${'owner-link-' + orgId.toLowerCase()}, 'garage', 'starter', 'active')
      `)
      await tx.execute(sql`
        insert into users (id, org_id, email, name, role, status)
        values (${ownerId}, ${orgId}, ${`owner-${orgId}@fixture.test`}, 'Owner Linked', 'owner', 'active')
      `)
      await tx.execute(sql`
        insert into employees (id, org_id, employee_number, name, status, salary_halalas)
        values (${recordId}, ${orgId}, 'EMP-0001', 'Owner Linked', 'active', 0)
      `)
    })
    const applied = await backfillStaffEmployees(admin.db, { apply: true })
    expect(applied.failed).toBe(0)
    expect(await orgEmployees(orgId)).toMatchObject([{ id: recordId, user_id: ownerId }])
  })

  it('gives an active record to a login that accepts its invitation while the backfill runs', async () => {
    const orgId = ulid()
    const userId = ulid()
    await admin.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
      await tx.execute(sql`
        insert into organizations (id, name, slug, kind, plan, status)
        values (${orgId}, 'Race Garage', ${'race-' + orgId.toLowerCase()}, 'garage', 'starter', 'active')
      `)
      await tx.execute(sql`
        insert into users (id, org_id, email, name, role, status)
        values (${userId}, ${orgId}, ${`race-${orgId}@fixture.test`}, 'Race Hire', 'advisor', 'pending')
      `)
    })

    let running: ReturnType<typeof backfillStaffEmployees> | undefined
    const acceptance = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 1)
    try {
      await acceptance.db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
        await tx.execute(sql`update users set status = 'active' where id = ${userId}`)
        running = backfillStaffEmployees(admin.db, { apply: true })
        /* The backfill has listed the login as pending and now waits for it. */
        await expect
          .poll(
            async () =>
              ((await admin.db.execute(sql`
                select count(*)::int as n from pg_stat_activity
                 where datname = current_database() and wait_event_type = 'Lock'
              `)) as unknown as { n: number }[])[0]!.n,
            { timeout: 15_000 },
          )
          .toBe(1)
      })
      expect((await running!).failed).toBe(0)
    } finally {
      await acceptance.close()
    }
    expect(await orgEmployees(orgId)).toMatchObject([{ user_id: userId, status: 'active' }])
  })
})
