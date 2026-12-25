/** Audit task 5.1.1 — creating a staff account (POST /admin/staff) also
 *  creates or links its employee record, in the same database transaction.
 *
 *  - direct and invite accounts both get a linked `employees` row;
 *  - an existing unlinked employee record of the organization with the same
 *    name is linked instead of duplicated — but only when it is the only one
 *    with that name; two or more mean a new record, and a result that says so;
 *  - an invited account that is still pending gets a pending employee record;
 *  - accepting the invitation activates that record, and only a pending one;
 *  - every link and every create writes an audit row;
 *  - when the employee step fails, the login (and its technician row, for a
 *    technician) is rolled back with it — no account is left behind.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import postgres from 'postgres'
import { withAuthPlane } from '../src/auth/context'
import { memoryTransport } from '../src/auth/otp'
import { withTenant } from '../src/db/tenant'
import { ensureEmployeeRecordForStaff } from '../src/modules/staff-records/staff-records.service'
import { SEED, startHarness, type Harness } from './harness'

const codes = memoryTransport()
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

interface EmployeeRecordWire {
  action: 'created' | 'linked' | 'already_linked'
  employeeId: string
  employeeNumber: string
  nameMatches: number
  createdReason: 'no_match' | 'ambiguous_name' | null
  note: string | null
}

interface StaffCreated {
  mode: string
  user: { id: string; name: string }
  employeeRecord: EmployeeRecordWire
}

interface AuditRow {
  action: string
  entity: string
  entity_id: string | null
  actor_id: string | null
  actor_role: string | null
  source: string
  after: Record<string, unknown> | null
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

async function auditRowsFor(employeeId: string): Promise<AuditRow[]> {
  return (await withAuthPlane(h.handle.db, async (tx) =>
    (await tx.execute(sql`
      select action, entity, entity_id, actor_id, actor_role, source, after
        from audit_log
       where entity = 'employee' and entity_id = ${employeeId}
       order by ts
    `)) as unknown as AuditRow[],
  )) as AuditRow[]
}

/** An employee record of the seeded organization with no login behind it. */
async function insertUnlinkedEmployee(employeeNumber: string, name: string): Promise<string> {
  const id = ulid()
  await withAuthPlane(h.handle.db, async (tx) => {
    await tx.execute(sql`
      insert into employees (id, org_id, branch_id, employee_number, name, status, salary_halalas)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${employeeNumber}, ${name}, 'active', 0)
    `)
  })
  return id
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

/** Follows the emailed invitation link and sets a password. */
async function acceptInvite(email: string) {
  const token = codes.codeFor(email.toLowerCase())
  expect(token).toBeTypeOf('string')
  const accepted = await h.app.inject({
    method: 'POST',
    url: `/api/v1/auth/invite/${encodeURIComponent(token as string)}/accept`,
    headers: { 'content-type': 'application/json' },
    payload: JSON.stringify({ password: 'Accept-Invite-2026!' }),
  })
  expect(accepted.statusCode, accepted.body).toBe(200)
}

function numberValue(number: string): number {
  const match = /^EMP-(\d+)$/.exec(number)
  expect(match, number).not.toBeNull()
  return Number(match![1])
}

beforeAll(async () => {
  h = await startHarness({ otpTransport: codes })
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
    const body = response.json() as StaffCreated
    expect(body.mode).toBe('direct')
    expect(body.employeeRecord).toMatchObject({
      action: 'created',
      nameMatches: 0,
      createdReason: 'no_match',
      note: null,
    })

    const linked = await employeesOfUser(body.user.id)
    expect(linked).toHaveLength(1)
    expect(linked[0]).toMatchObject({
      org_id: SEED.orgId,
      branch_id: SEED.mainBranchId,
      name: 'Noura Direct',
      status: 'active',
      user_id: body.user.id,
    })
    expect(linked[0]!.employee_number).toBe(body.employeeRecord.employeeNumber)
    expect(linked[0]!.employee_number).toMatch(/^EMP-\d+$/)

    const secondEmail = `direct2-${ulid()}@salisauto.test`
    const second = await createStaff({ name: 'Noura Second', email: secondEmail, role: 'advisor', mode: 'direct' })
    expect(second.statusCode, second.body).toBe(201)
    const secondUser = (second.json() as StaffCreated).user
    const secondLinked = await employeesOfUser(secondUser.id)
    expect(secondLinked).toHaveLength(1)
    expect(numberValue(secondLinked[0]!.employee_number)).toBe(numberValue(linked[0]!.employee_number) + 1)
  })

  it('invite mode: the pending account gets a pending employee record, not an active one', async () => {
    const email = `invite-${ulid()}@salisauto.test`
    const response = await createStaff({ name: 'Huda Invited', email, role: 'advisor', mode: 'invite' })
    expect(response.statusCode, response.body).toBe(201)
    const body = response.json() as StaffCreated
    expect(body.mode).toBe('invite')
    expect(body.employeeRecord.action).toBe('created')

    const user = await userByEmail(email)
    expect(user).toMatchObject({ id: body.user.id, status: 'pending', role: 'advisor' })
    const linked = await employeesOfUser(body.user.id)
    expect(linked).toHaveLength(1)
    expect(linked[0]).toMatchObject({ name: 'Huda Invited', status: 'pending', user_id: body.user.id })
  })

  it('accepting the invitation activates the pending record, in the audit log too', async () => {
    const email = `accept-${ulid()}@salisauto.test`
    const response = await createStaff({ name: 'Reem Accepts', email, role: 'technician', mode: 'invite' })
    expect(response.statusCode, response.body).toBe(201)
    const body = response.json() as StaffCreated
    expect((await employeesOfUser(body.user.id))[0]).toMatchObject({ status: 'pending' })

    await acceptInvite(email)
    expect(await userByEmail(email)).toMatchObject({ status: 'active' })
    expect((await employeesOfUser(body.user.id))[0]).toMatchObject({
      id: body.employeeRecord.employeeId,
      status: 'active',
    })
    const rows = await auditRowsFor(body.employeeRecord.employeeId)
    expect(rows.map((row) => row.after?.event)).toEqual(['staff_employee_created', 'staff_employee_activated'])
    expect(rows[1]).toMatchObject({ action: 'update', actor_id: body.user.id, source: 'api' })
  })

  it('accepting the invitation leaves a linked employee who is on leave on leave', async () => {
    const existingId = await insertUnlinkedEmployee('EMP-8061', 'Lina Leave')
    await withAuthPlane(h.handle.db, async (tx) => {
      await tx.execute(sql`update employees set status = 'on_leave' where id = ${existingId}`)
    })
    const email = `leave-${ulid()}@salisauto.test`
    const response = await createStaff({ name: 'Lina Leave', email, role: 'advisor', mode: 'invite' })
    expect(response.statusCode, response.body).toBe(201)
    const body = response.json() as StaffCreated
    expect(body.employeeRecord).toMatchObject({ action: 'linked', employeeId: existingId })

    await acceptInvite(email)
    expect((await employeesOfUser(body.user.id))[0]).toMatchObject({ id: existingId, status: 'on_leave' })
  })

  it('HR can activate a pending record by hand, and nothing moves back to pending', async () => {
    const email = `byhand-${ulid()}@salisauto.test`
    const created = await createStaff({ name: 'Maha Byhand', email, role: 'advisor', mode: 'invite' })
    expect(created.statusCode, created.body).toBe(201)
    const { employeeId } = (created.json() as StaffCreated).employeeRecord
    const owner = await h.token('owner')
    const patch = async (status: string) => {
      const url = `/api/v1/employees/${employeeId}`
      const current = await h.app.inject({ method: 'GET', url, headers: { authorization: `Bearer ${owner}` } })
      expect(current.statusCode, current.body).toBe(200)
      return h.app.inject({
        method: 'PATCH',
        url,
        headers: {
          authorization: `Bearer ${owner}`,
          'content-type': 'application/json',
          'if-match': String(current.headers.etag ?? ''),
        },
        payload: JSON.stringify({ status }),
      })
    }
    const activated = await patch('active')
    expect(activated.statusCode, activated.body).toBe(200)
    const back = await patch('pending')
    expect(back.statusCode, back.body).toBe(422)
  })

  it('links an existing unlinked employee record with the same name instead of creating a duplicate', async () => {
    const existingNumber = 'EMP-8071'
    const existingId = await insertUnlinkedEmployee(existingNumber, 'Kareem Existing')

    const email = `link-${ulid()}@salisauto.test`
    const response = await createStaff({ name: '  kareem existing ', email, role: 'advisor', mode: 'direct' })
    expect(response.statusCode, response.body).toBe(201)
    const body = response.json() as StaffCreated
    const userId = body.user.id
    expect(body.employeeRecord).toMatchObject({
      action: 'linked',
      employeeId: existingId,
      employeeNumber: existingNumber,
      nameMatches: 1,
      createdReason: null,
      note: null,
    })

    const linked = await employeesOfUser(userId)
    expect(linked).toHaveLength(1)
    expect(linked[0]!.id).toBe(existingId)
    expect(linked[0]!.employee_number).toBe(existingNumber)
    const named = (await employeesNamed('Kareem Existing')).filter((row) => row.employee_number === existingNumber)
    expect(named).toHaveLength(1)
    expect(named[0]!.user_id).toBe(userId)
  })

  it('creates a new record when two unlinked employees share the name, and says so in the result', async () => {
    const firstId = await insertUnlinkedEmployee('EMP-8081', 'Sami Twin')
    const secondId = await insertUnlinkedEmployee('EMP-8082', '  sami twin ')

    const email = `duplicate-${ulid()}@salisauto.test`
    const response = await createStaff({ name: 'Sami Twin', email, role: 'advisor', mode: 'direct' })
    expect(response.statusCode, response.body).toBe(201)
    const body = response.json() as StaffCreated
    expect(body.employeeRecord).toMatchObject({ action: 'created', nameMatches: 2, createdReason: 'ambiguous_name' })
    expect(body.employeeRecord.note).toContain('Sami Twin')
    expect(body.employeeRecord.note).toContain('ambiguous')

    /* The new record is a third one — neither of the two existing records was
     *  guessed at, so payroll cannot land on the wrong person. */
    const linked = await employeesOfUser(body.user.id)
    expect(linked).toHaveLength(1)
    expect(linked[0]).toMatchObject({ name: 'Sami Twin', status: 'active', user_id: body.user.id })
    expect(linked[0]!.id).not.toBe(firstId)
    expect(linked[0]!.id).not.toBe(secondId)
    expect(linked[0]!.employee_number).toBe(body.employeeRecord.employeeNumber)
    expect(linked[0]!.employee_number).not.toBe('EMP-8081')
    expect(linked[0]!.employee_number).not.toBe('EMP-8082')

    const named = await employeesNamed('Sami Twin')
    expect(named).toHaveLength(3)
    const untouched = named.filter((row) => row.id === firstId || row.id === secondId)
    expect(untouched).toHaveLength(2)
    expect(untouched.every((row) => row.user_id === null)).toBe(true)
  })

  it('writes an audit row for a create and for a link', async () => {
    const created = await createStaff({
      name: 'Audit Created',
      email: `audit-create-${ulid()}@salisauto.test`,
      role: 'advisor',
      mode: 'direct',
    })
    expect(created.statusCode, created.body).toBe(201)
    const createdBody = created.json() as StaffCreated
    const createRows = await auditRowsFor(createdBody.employeeRecord.employeeId)
    expect(createRows).toHaveLength(1)
    expect(createRows[0]).toMatchObject({
      action: 'create',
      entity: 'employee',
      entity_id: createdBody.employeeRecord.employeeId,
      actor_role: 'owner',
      source: 'api',
    })
    expect(createRows[0]!.after).toMatchObject({
      event: 'staff_employee_created',
      userId: createdBody.user.id,
      employeeNumber: createdBody.employeeRecord.employeeNumber,
      status: 'active',
      createdReason: 'no_match',
    })

    const existingId = await insertUnlinkedEmployee('EMP-8091', 'Audit Linked')
    const linked = await createStaff({
      name: 'Audit Linked',
      email: `audit-link-${ulid()}@salisauto.test`,
      role: 'advisor',
      mode: 'direct',
    })
    expect(linked.statusCode, linked.body).toBe(201)
    const linkedBody = linked.json() as StaffCreated
    expect(linkedBody.employeeRecord).toMatchObject({ action: 'linked', employeeId: existingId })
    const linkRows = await auditRowsFor(existingId)
    expect(linkRows).toHaveLength(1)
    expect(linkRows[0]).toMatchObject({
      action: 'update',
      entity: 'employee',
      entity_id: existingId,
      actor_role: 'owner',
      source: 'api',
    })
    expect(linkRows[0]!.after).toMatchObject({
      event: 'staff_employee_linked',
      userId: linkedBody.user.id,
      employeeNumber: 'EMP-8091',
    })
  })

  it('a branch-scoped manager gets a number no other branch holds, and still sees only their branch', async () => {
    const orgId = ulid()
    const [branchA, branchB, userId] = [ulid(), ulid(), ulid()]
    await withAuthPlane(h.handle.db, async (tx) => {
      await tx.execute(sql`insert into organizations (id, name, slug) values (${orgId}, 'Two Branch Garage', ${'two-branch-' + orgId.toLowerCase()})`)
      await tx.execute(sql`
        insert into employees (id, org_id, branch_id, employee_number, name, status, salary_halalas)
        values (${ulid()}, ${orgId}, ${branchA}, 'EMP-0001', 'Other Branch', 'active', 0)
      `)
      await tx.execute(sql`
        insert into users (id, org_id, branch_id, email, name, role, status)
        values (${userId}, ${orgId}, ${branchB}, ${`branch-b-${orgId}@fixture.test`}, 'New In Branch B', 'advisor', 'active')
      `)
    })
    const manager = {
      userId: ulid(),
      orgId,
      branchId: branchB,
      role: 'manager' as const,
      scope: 'branch' as const,
      name: 'Branch Manager',
    }
    const { outcome, visible } = await withTenant(h.handle.db, manager, async (tx) => ({
      outcome: await ensureEmployeeRecordForStaff(tx, {
        orgId,
        userId,
        name: 'New In Branch B',
        branchId: branchB,
        accountStatus: 'active',
        actor: manager,
      }),
      visible: (await tx.execute(sql`select name from employees`)) as unknown as { name: string }[],
    }))
    expect(outcome).toMatchObject({ action: 'created', employeeNumber: 'EMP-0002' })
    expect(visible.map((row) => row.name)).toEqual(['New In Branch B'])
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
