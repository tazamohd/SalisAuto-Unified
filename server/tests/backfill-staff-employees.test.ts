/** Audit task 5.1.2 — the staff-employee backfill.
 *
 *  It is a dry run by default: it reports the staff accounts that have no
 *  employee record and what it would create or link, and writes nothing. Only
 *  an explicit `--apply` writes; a second run then finds nothing to do.
 *  Customer portal logins are not staff and are left alone.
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
  customerId: string
  unlinkedEmployeeId: string
}

async function insertOrgFixtures(): Promise<Fixture> {
  const orgId = ulid()
  const ownerId = ulid()
  const advisorId = ulid()
  const techId = ulid()
  const customerId = ulid()
  const unlinkedEmployeeId = ulid()
  await admin.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    await tx.execute(sql`
      insert into organizations (id, name, slug, kind, plan, status)
      values (${orgId}, 'Backfill Staff Garage', ${'backfill-' + orgId.toLowerCase()}, 'garage', 'starter', 'active')
    `)
    const insertUser = async (id: string, name: string, role: string, email: string, ago: string) => {
      await tx.execute(sql`
        insert into users (id, org_id, branch_id, email, name, role, status, created_at)
        values (${id}, ${orgId}, null, ${email}, ${name}, ${role}, 'active', now() - (${ago}::text)::interval)
      `)
    }
    await insertUser(ownerId, 'Owner Backfill', 'owner', `owner-${orgId}@fixture.test`, '4 minutes')
    await insertUser(advisorId, 'Advisor Dry', 'advisor', `advisor-${orgId}@fixture.test`, '3 minutes')
    await insertUser(techId, 'Tech Link', 'technician', `tech-${orgId}@fixture.test`, '2 minutes')
    await insertUser(customerId, 'Portal Customer', 'customer', `customer-${orgId}@fixture.test`, '1 minute')
    await tx.execute(sql`
      insert into employees (id, org_id, branch_id, employee_number, name, status, salary_halalas)
      values (${unlinkedEmployeeId}, ${orgId}, null, 'EMP-0007', 'tech link', 'active', 0)
    `)
  })
  return { orgId, ownerId, advisorId, techId, customerId, unlinkedEmployeeId }
}

async function orgEmployees(orgId: string) {
  return admin.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true)`)
    return (await tx.execute(sql`
      select id, employee_number, name, user_id
        from employees
       where org_id = ${orgId} and deleted_at is null
       order by employee_number
    `)) as unknown as { id: string; employee_number: string; name: string; user_id: string | null }[]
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
    expect(before).toHaveLength(1)
    expect(before[0]).toMatchObject({ employee_number: 'EMP-0007', user_id: null })

    const lines: string[] = []
    const summary = await backfillStaffEmployees(admin.db, { log: (line) => lines.push(line) })
    expect(summary.apply).toBe(false)
    const line = summary.lines.find((entry) => entry.orgId === fx.orgId)
    expect(line).toMatchObject({ missing: 3, created: 2, linked: 1 })
    expect(line!.changes.map((change) => [change.name, change.action, change.employeeNumber])).toEqual([
      ['Owner Backfill', 'create', 'EMP-0008'],
      ['Advisor Dry', 'create', 'EMP-0009'],
      ['Tech Link', 'link', 'EMP-0007'],
    ])
    expect(summary.created).toBeGreaterThanOrEqual(2)
    expect(summary.linked).toBeGreaterThanOrEqual(1)
    expect(summary.failed).toBe(0)

    expect(lines).toContain(
      `org ${fx.orgId} Backfill Staff Garage: would create 2 employee record(s), link 1 (3 staff account(s) without one)`,
    )
    expect(lines).toContain('  would create EMP-0008 for Owner Backfill (owner)')
    expect(lines).toContain('  would link EMP-0007 to Tech Link (technician)')
    expect(lines.some((entry) => entry.startsWith('dry run: ') && entry.includes('nothing was written'))).toBe(true)
    // The customer portal login is not a staff account.
    expect(line!.changes.some((change) => change.userId === fx.customerId)).toBe(false)

    const after = await orgEmployees(fx.orgId)
    expect(after).toEqual(before)
  })

  it('--apply creates and links the records, and a second run changes nothing', async () => {
    const fx = await insertOrgFixtures()
    const lines: string[] = []
    const applied = await backfillStaffEmployees(admin.db, { apply: true, log: (line) => lines.push(line) })
    const line = applied.lines.find((entry) => entry.orgId === fx.orgId)
    expect(line).toMatchObject({ missing: 3, created: 2, linked: 1 })
    expect(applied.failed).toBe(0)
    expect(lines.some((entry) => entry.startsWith('applied: '))).toBe(true)

    const rows = await orgEmployees(fx.orgId)
    const byUser = new Map(rows.filter((row) => row.user_id).map((row) => [row.user_id!, row]))
    expect(byUser.get(fx.ownerId)).toMatchObject({ employee_number: 'EMP-0008', name: 'Owner Backfill' })
    expect(byUser.get(fx.advisorId)).toMatchObject({ employee_number: 'EMP-0009', name: 'Advisor Dry' })
    expect(byUser.get(fx.techId)).toMatchObject({ id: fx.unlinkedEmployeeId, employee_number: 'EMP-0007' })
    expect(byUser.has(fx.customerId)).toBe(false)
    expect(rows).toHaveLength(3)

    const repeatLines: string[] = []
    const repeat = await backfillStaffEmployees(admin.db, { apply: true, log: (entry) => repeatLines.push(entry) })
    const repeatLine = repeat.lines.find((entry) => entry.orgId === fx.orgId)
    expect(repeatLine).toMatchObject({ missing: 0, created: 0, linked: 0 })
    expect(repeat.created).toBe(0)
    expect(repeat.linked).toBe(0)
    expect(repeat.failed).toBe(0)
    expect(await orgEmployees(fx.orgId)).toEqual(rows)
  })
})
