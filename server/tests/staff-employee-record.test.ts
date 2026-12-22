/** Audit task 5.1.1 — creating a staff account (POST /admin/staff) also
 *  creates or links its employee record, in the same database transaction.
 *
 *  - direct and invite accounts both get a linked `employees` row;
 *  - an existing unlinked employee record of the organization with the same
 *    name is linked instead of duplicated;
 *  - when the employee step fails, the login (and its technician row, for a
 *    technician) is rolled back with it — no account is left behind.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import postgres from 'postgres'
import { withAuthPlane } from '../src/auth/context'
import { memoryTransport } from '../src/auth/otp'
import { SEED, startHarness, type Harness } from './harness'

let h: Harness
let admin: ReturnType<typeof postgres>

interface EmployeeRow {
  id: string
  org_id: string
  branch_id: string | null
  employee_number: string
  name: string
  status: string
  user_id: string | null
}

async function employeesOfUser(userId: string): Promise<EmployeeRow[]> {
  return (await withAuthPlane(h.handle.db, async (tx) =>
    (await tx.execute(sql`
      select id, org_id, branch_id, employee_number, name, status, user_id
        from employees
       where user_id = ${userId} and deleted_at is null
    `)) as unknown as EmployeeRow[],
  )) as EmployeeRow[]
}

async function employeesNamed(name: string): Promise<EmployeeRow[]> {
  return (await withAuthPlane(h.handle.db, async (tx) =>
    (await tx.execute(sql`
      select id, org_id, branch_id, employee_number, name, status, user_id
        from employees
       where lower(btrim(name)) = lower(btrim(${name}))
       order by employee_number
    `)) as unknown as EmployeeRow[],
  )) as EmployeeRow[]
}

async function userByEmail(email: string): Promise<{ id: string; status: string; role: string } | null> {
  const rows = (await withAuthPlane(h.handle.db, async (tx) =>
    (await tx.execute(sql`select id, status, role from users where lower(email) = lower(${email})`)) as unknown as {
      id: string
      status: string
      role: string
    }[],
  )) as { id: string; status: string; role: string }[]
  return rows[0] ?? null
}

async function createStaff(body: { name: string; email: string; role: string; mode: 'direct' | 'invite' }) {
  const owner = await h.token('owner')
  return h.app.inject({
    method: 'POST',
    url: '/api/v1/admin/staff',
    headers: { authorization: `Bearer ${owner}`, 'content-type': 'application/json' },
    payload: JSON.stringify(body),
  })
}

function numberValue(number: string): number {
  const match = /^EMP-(\d+)$/.exec(number)
  expect(match, number).not.toBeNull()
  return Number(match![1])
}

beforeAll(async () => {
  h = await startHarness({ otpTransport: memoryTransport() })
  admin = postgres(h.env.DATABASE_ADMIN_URL ?? h.env.DATABASE_URL, { max: 1, onnotice: () => {} })
}, 120_000)

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await h?.close()
})

describe('POST /admin/staff creates the employee record in the same transaction', () => {
  it('direct mode: the active account has a linked employee record with the next EMP number', async () => {
    const email = `direct-${ulid()}@salisauto.test`
    const response = await createStaff({ name: 'Noura Direct', email, role: 'advisor', mode: 'direct' })
    expect(response.statusCode, response.body).toBe(201)
    const body = response.json() as { mode: string; user: { id: string; name: string } }
    expect(body.mode).toBe('direct')

    const linked = await employeesOfUser(body.user.id)
    expect(linked).toHaveLength(1)
    expect(linked[0]).toMatchObject({
      org_id: SEED.orgId,
      branch_id: SEED.mainBranchId,
      name: 'Noura Direct',
      status: 'active',
      user_id: body.user.id,
    })
    expect(linked[0]!.employee_number).toMatch(/^EMP-\d+$/)

    const secondEmail = `direct2-${ulid()}@salisauto.test`
    const second = await createStaff({ name: 'Noura Second', email: secondEmail, role: 'advisor', mode: 'direct' })
    expect(second.statusCode, second.body).toBe(201)
    const secondUser = (second.json() as { user: { id: string } }).user
    const secondLinked = await employeesOfUser(secondUser.id)
    expect(secondLinked).toHaveLength(1)
    expect(numberValue(secondLinked[0]!.employee_number)).toBe(numberValue(linked[0]!.employee_number) + 1)
  })

  it('invite mode: the pending account also has a linked employee record', async () => {
    const email = `invite-${ulid()}@salisauto.test`
    const response = await createStaff({ name: 'Huda Invited', email, role: 'advisor', mode: 'invite' })
    expect(response.statusCode, response.body).toBe(201)
    const body = response.json() as { mode: string; user: { id: string } }
    expect(body.mode).toBe('invite')

    const user = await userByEmail(email)
    expect(user).toMatchObject({ id: body.user.id, status: 'pending', role: 'advisor' })
    const linked = await employeesOfUser(body.user.id)
    expect(linked).toHaveLength(1)
    expect(linked[0]).toMatchObject({ name: 'Huda Invited', status: 'active', user_id: body.user.id })
  })

  it('links an existing unlinked employee record with the same name instead of creating a duplicate', async () => {
    const existingId = ulid()
    const existingNumber = 'EMP-8071'
    await withAuthPlane(h.handle.db, async (tx) => {
      await tx.execute(sql`
        insert into employees (id, org_id, branch_id, employee_number, name, status, salary_halalas)
        values (${existingId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${existingNumber}, 'Kareem Existing', 'active', 0)
      `)
    })

    const email = `link-${ulid()}@salisauto.test`
    const response = await createStaff({ name: '  kareem existing ', email, role: 'advisor', mode: 'direct' })
    expect(response.statusCode, response.body).toBe(201)
    const userId = (response.json() as { user: { id: string } }).user.id

    const linked = await employeesOfUser(userId)
    expect(linked).toHaveLength(1)
    expect(linked[0]!.id).toBe(existingId)
    expect(linked[0]!.employee_number).toBe(existingNumber)
    const named = (await employeesNamed('Kareem Existing')).filter((row) => row.employee_number === existingNumber)
    expect(named).toHaveLength(1)
    expect(named[0]!.user_id).toBe(userId)
  })

  it('rolls the whole account back when the employee step fails (direct and invite)', async () => {
    await admin.unsafe(`
      alter table employees add constraint test_staff_employee_record_fail
      check (name <> 'Rollback Probe')
    `)
    try {
      const directEmail = `rollback-direct-${ulid()}@salisauto.test`
      const direct = await createStaff({ name: 'Rollback Probe', email: directEmail, role: 'technician', mode: 'direct' })
      expect(direct.statusCode).toBeGreaterThanOrEqual(400)
      expect(await userByEmail(directEmail)).toBeNull()
      const techRows = (await withAuthPlane(h.handle.db, async (tx) =>
        (await tx.execute(sql`select id from technicians where name = 'Rollback Probe'`)) as unknown as { id: string }[],
      )) as { id: string }[]
      expect(techRows).toHaveLength(0)
      expect(await employeesNamed('Rollback Probe')).toHaveLength(0)

      const inviteEmail = `rollback-invite-${ulid()}@salisauto.test`
      const invite = await createStaff({ name: 'Rollback Probe', email: inviteEmail, role: 'advisor', mode: 'invite' })
      expect(invite.statusCode).toBeGreaterThanOrEqual(400)
      expect(await userByEmail(inviteEmail)).toBeNull()
    } finally {
      await admin.unsafe('alter table employees drop constraint if exists test_staff_employee_record_fail')
    }
  })
})
