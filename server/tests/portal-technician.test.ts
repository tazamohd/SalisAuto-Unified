/** The technician portal's own data (BLK-013 wave 2, pack AE):
 *  `/portal/technician/{profile,timesheets,clock-in,clock-out,parts,documentation,software}`.
 *
 *  The decision this file holds the line on is recorded in the header of
 *  `app/src/data/generated/rbac.ts`: a technician is **not** granted `hr`. The
 *  time clock instead reads and writes only the technician's own timesheet
 *  rows, and it is `r_own` on `employees` / `timesheets`
 *  (`drizzle/0044_portal_scopes.sql`) that makes them the only ones — proven
 *  below with bare `select`s under the technician's principal, next to a second
 *  technician of the same workshop who must see none of them. Payroll and leave
 *  are denied to `own` outright; the test reads them and finds nothing.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { employees, estimateLines, estimates, jobCards, technicians, timesheets, users } from '../src/db/schema'
import { withTenant, type Principal } from '../src/db/tenant'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let app: FastifyInstance
let admin: DbHandle

const saeed = { userId: SEED.techUserId, employeeId: '', jobId: '' }
const second = { userId: ulid(), technicianId: ulid(), employeeId: ulid(), jobId: ulid(), timesheetId: ulid() }
const unlinkedUserId = ulid()

async function asPlatform<T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> {
  return withAuthPlane(admin.db, fn)
}

async function partLine(jobCardId: string, code: string, description: string) {
  const estimateId = ulid()
  await asPlatform(async (tx) => {
    await tx.insert(estimates).values({
      id: estimateId,
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      code,
      jobCardId,
      customerName: 'Portal Test',
      vehicleLabel: 'Portal Test',
      status: 'approved',
    })
    await tx.insert(estimateLines).values({
      id: ulid(),
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      estimateId,
      description,
      kind: 'part',
      qty: 2,
      unitPriceHalalas: 12345,
      partSku: `SKU-${code}`,
    })
  })
}

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)

  const [emp] = await asPlatform((tx) =>
    tx.select({ id: employees.id }).from(employees).where(eq(employees.userId, SEED.techUserId)).limit(1),
  )
  if (!emp) throw new Error('the seed links no employee record to the demo technician')
  saeed.employeeId = emp.id
  const [job] = await asPlatform((tx) =>
    tx.select({ id: jobCards.id }).from(jobCards).where(eq(jobCards.code, SEED.assignedJobCode)).limit(1),
  )
  saeed.jobId = job!.id

  /* A second technician of the same workshop, with a login, a roster entry,
   * an HR record, a job of their own and a timesheet of their own. */
  await asPlatform(async (tx) => {
    await tx.insert(users).values([
      { id: second.userId, orgId: SEED.orgId, branchId: SEED.mainBranchId, email: 'tech2.portal@salisauto.sa', name: 'Second Tech', role: 'technician' },
      { id: unlinkedUserId, orgId: SEED.orgId, branchId: SEED.mainBranchId, email: 'tech3.portal@salisauto.sa', name: 'Unlinked Tech', role: 'technician' },
    ])
    await tx.insert(technicians).values({
      id: second.technicianId, orgId: SEED.orgId, branchId: SEED.mainBranchId, name: 'Second Tech', userId: second.userId,
    })
    await tx.insert(employees).values({
      id: second.employeeId, orgId: SEED.orgId, branchId: SEED.mainBranchId, employeeNumber: 'EMP-T2', name: 'Second Tech',
      status: 'active', salaryHalalas: 500000, userId: second.userId,
    })
    await tx.insert(jobCards).values({
      id: second.jobId, orgId: SEED.orgId, branchId: SEED.mainBranchId, code: 'PORTAL-T2', customerName: 'Someone',
      vehicleLabel: 'Nissan Patrol 2021', service: 'repair', status: 'in_progress', stage: 'repair',
      assignedTechId: second.technicianId,
    })
    await tx.insert(timesheets).values({
      id: second.timesheetId, orgId: SEED.orgId, branchId: SEED.mainBranchId, employeeId: second.employeeId,
      employeeName: 'Second Tech', workDate: '2026-09-01', clockIn: '08:00', clockOut: '16:00', minutes: 480, status: 'approved',
    })
  })
  await partLine(saeed.jobId, 'PT-SAEED', 'Brake pads — front')
  await partLine(second.jobId, 'PT-SECOND', 'Spark plug set')
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

function call(method: 'GET' | 'POST' | 'PATCH' | 'PUT', url: string, bearer: string, body?: unknown) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

const asSaeed = () => harness.token('technician', { sub: saeed.userId, name: 'Saeed Al-Zahrani' })
const asSecond = () => harness.token('technician', { sub: second.userId, name: 'Second Tech' })
const asUnlinked = () => harness.token('technician', { sub: unlinkedUserId })
const asNeighbour = () =>
  harness.token('technician', { sub: saeed.userId, orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })

function ownPrincipal(userId: string): Principal {
  return { userId, orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'technician', scope: 'own' }
}

async function countAs(userId: string, table: string): Promise<number> {
  const [row] = (await withTenant(harness.handle.db, ownPrincipal(userId), (tx) =>
    tx.execute(sql`select count(*)::int as n from ${sql.identifier(table)}`),
  )) as unknown as { n: number }[]
  return row!.n
}

const PATHS = [
  '/portal/technician/profile',
  '/portal/technician/timesheets',
  '/portal/technician/parts',
  '/portal/technician/documentation',
  '/portal/technician/software',
]

describe('who may call the technician portal', () => {
  it('refuses QC, which holds the portal module but is branch-scoped, and staff who preview it', async () => {
    for (const role of ['qc', 'owner', 'manager', 'advisor'] as const) {
      const bearer = await harness.token(role)
      for (const path of PATHS) expect((await call('GET', path, bearer)).statusCode, `${role} ${path}`).toBe(403)
      expect((await call('POST', '/portal/technician/clock-in', bearer)).statusCode, role).toBe(403)
    }
  })

  it('refuses staff-only roles and the other portals', async () => {
    for (const role of ['hr', 'accountant', 'parts', 'customer', 'supplier'] as const) {
      const bearer = await harness.token(role)
      for (const path of PATHS) expect((await call('GET', path, bearer)).statusCode, `${role} ${path}`).toBe(403)
    }
  })

  it('still grants the technician no hr: payroll and the timesheet collection stay 403', async () => {
    const bearer = await asSaeed()
    for (const path of ['/timesheets', '/employees', '/payroll/lines', '/leave-requests']) {
      expect((await call('GET', path, bearer)).statusCode, path).toBe(403)
    }
  })
})

describe('the database narrows a technician to their own HR rows', () => {
  it('shows each technician exactly one employee record — their own', async () => {
    expect(await countAs(saeed.userId, 'employees')).toBe(1)
    expect(await countAs(second.userId, 'employees')).toBe(1)
    expect(await countAs(unlinkedUserId, 'employees')).toBe(0)
  })

  it('shows no payroll and no leave under own scope, though the seed has both for Saeed', async () => {
    for (const table of ['payroll_runs', 'payroll_lines', 'leave_requests']) {
      expect(await countAs(saeed.userId, table), table).toBe(0)
    }
  })

  it('keeps one technician’s timesheets out of the other’s reach', async () => {
    const [row] = (await withTenant(harness.handle.db, ownPrincipal(saeed.userId), (tx) =>
      tx.execute(sql`select count(*)::int as n from timesheets where id = ${second.timesheetId}`),
    )) as unknown as { n: number }[]
    expect(row!.n).toBe(0)
  })

  it('refuses, at the database, a timesheet written against somebody else', async () => {
    await expect(
      withTenant(harness.handle.db, ownPrincipal(saeed.userId), (tx) =>
        tx.execute(sql`insert into timesheets (id, org_id, employee_id, employee_name, work_date, minutes, status)
                       values (${ulid()}, ${SEED.orgId}, ${second.employeeId}, 'x', '2026-09-02', 60, 'submitted')`),
      ),
    ).rejects.toThrow()
  })
})

describe('the time clock', () => {
  it('refuses to punch until the workshop time zone is configured (D-051)', async () => {
    const response = await call('POST', '/portal/technician/clock-in', await asSaeed())
    expect(response.statusCode).toBe(422)
    expect(response.body).toContain('D-051')
    const body = (await call('GET', '/portal/technician/timesheets', await asSaeed())).json() as { timeZone: string | null; totals: unknown }
    expect(body.timeZone).toBeNull()
    expect(body.totals).toBeNull()
  })

  it('clocks in once, as the technician’s own open row', async () => {
    const hr = await harness.token('hr')
    expect((await call('PUT', '/org-decisions/hr.timeZone', hr, { value: 'Asia/Riyadh' })).statusCode).toBe(200)
    expect((await call('PUT', '/org-decisions/hr.timeZone', hr, { value: 'Mars/Olympus' })).statusCode).toBe(400)

    const response = await call('POST', '/portal/technician/clock-in', await asSaeed())
    expect(response.statusCode, response.body).toBe(201)
    const row = response.json() as { status: string; clockIn: string; clockInAt: string }
    expect(row.status).toBe('open')
    expect(row.clockIn).toMatch(/^\d{2}:\d{2}$/)
    expect(row.clockInAt).not.toBeNull()

    expect((await call('POST', '/portal/technician/clock-in', await asSaeed())).statusCode).toBe(409)
  })

  it('shows the open shift to its owner and not to the other technician', async () => {
    const mine = (await call('GET', '/portal/technician/timesheets', await asSaeed())).json() as {
      open: { id: string } | null
      rows: Array<{ id: string }>
      employeeLinked: boolean
    }
    expect(mine.employeeLinked).toBe(true)
    expect(mine.open).not.toBeNull()
    expect(mine.rows.map((r) => r.id)).not.toContain(second.timesheetId)

    const theirs = (await call('GET', '/portal/technician/timesheets', await asSecond())).json() as {
      open: unknown
      rows: Array<{ id: string }>
    }
    expect(theirs.open).toBeNull()
    expect(theirs.rows.map((r) => r.id)).toEqual([second.timesheetId])
  })

  it('does not let HR approve time nobody has clocked out of, nor create an open row', async () => {
    const hr = await harness.token('hr')
    const mine = (await call('GET', '/portal/technician/timesheets', await asSaeed())).json() as { open: { id: string } }
    const approve = await call('PATCH', `/timesheets/${mine.open.id}`, hr, { status: 'approved' })
    expect(approve.statusCode, approve.body).toBe(422)
    const created = await call('POST', '/timesheets', hr, {
      employeeId: saeed.employeeId, workDate: '2026-09-03', minutes: 0, status: 'open',
    })
    expect(created.statusCode).toBe(400)
  })

  it('clocks out to submitted, once, and approval stays with HR', async () => {
    const response = await call('POST', '/portal/technician/clock-out', await asSaeed())
    expect(response.statusCode, response.body).toBe(200)
    const row = response.json() as { id: string; status: string; minutes: number; clockOut: string }
    expect(row.status).toBe('submitted')
    expect(row.minutes).toBeGreaterThanOrEqual(0)
    expect(row.clockOut).toMatch(/^\d{2}:\d{2}$/)

    expect((await call('POST', '/portal/technician/clock-out', await asSaeed())).statusCode).toBe(409)

    /* The technician has no way to approve their own time. */
    expect((await call('PATCH', `/timesheets/${row.id}`, await asSaeed(), { status: 'approved' })).statusCode).toBe(403)
    const hr = await harness.token('hr')
    const approved = await call('PATCH', `/timesheets/${row.id}`, hr, { status: 'approved' })
    expect(approved.statusCode, approved.body).toBe(200)
  })

  it('reports overtime only once a standard day is configured (D-052)', async () => {
    const before = (await call('GET', '/portal/technician/timesheets', await asSaeed())).json() as {
      totals: { overtimeMinutesLast7Days: number | null }
    }
    expect(before.totals.overtimeMinutesLast7Days).toBeNull()
    const hr = await harness.token('hr')
    expect((await call('PUT', '/org-decisions/hr.standardDailyMinutes', hr, { value: 480 })).statusCode).toBe(200)
    const after = (await call('GET', '/portal/technician/timesheets', await asSaeed())).json() as {
      totals: { overtimeMinutesLast7Days: number | null }
      billableTracked: boolean
    }
    expect(after.totals.overtimeMinutesLast7Days).toBe(0)
    expect(after.billableTracked).toBe(false)
  })

  it('refuses a login with no employee record, and another organization', async () => {
    const unlinked = await call('POST', '/portal/technician/clock-in', await asUnlinked())
    expect(unlinked.statusCode).toBe(422)
    const body = (await call('GET', '/portal/technician/timesheets', await asUnlinked())).json() as { employeeLinked: boolean; rows: unknown[] }
    expect(body.employeeLinked).toBe(false)
    expect(body.rows).toHaveLength(0)

    const neighbour = (await call('GET', '/portal/technician/timesheets', await asNeighbour())).json() as { employeeLinked: boolean; rows: unknown[] }
    expect(neighbour.employeeLinked).toBe(false)
    expect(neighbour.rows).toHaveLength(0)
    expect((await call('POST', '/portal/technician/clock-in', await asNeighbour())).statusCode).toBe(422)
  })
})

describe('parts, documentation and software on the technician’s own jobs', () => {
  it('lists part lines from the technician’s own jobs only, and no prices', async () => {
    const mine = (await call('GET', '/portal/technician/parts', await asSaeed())).json() as { lines: Array<Record<string, unknown>> }
    const theirs = (await call('GET', '/portal/technician/parts', await asSecond())).json() as { lines: Array<Record<string, unknown>> }
    expect(mine.lines.map((l) => l.documentCode)).toContain('PT-SAEED')
    expect(mine.lines.map((l) => l.documentCode)).not.toContain('PT-SECOND')
    expect(theirs.lines.map((l) => l.documentCode)).toEqual(['PT-SECOND'])
    for (const line of mine.lines) {
      expect(Object.keys(line).some((k) => /price|halalas|cost/i.test(k))).toBe(false)
    }
    const neighbour = (await call('GET', '/portal/technician/parts', await asNeighbour())).json() as { lines: unknown[] }
    expect(neighbour.lines).toHaveLength(0)
  })

  it('matches knowledge-base procedures to the vehicles on the technician’s own jobs', async () => {
    const mine = (await call('GET', '/portal/technician/documentation', await asSaeed())).json() as {
      jobs: Array<{ code: string; procedures: Array<{ code: string }> }>
    }
    const camry = mine.jobs.find((j) => j.code === SEED.assignedJobCode)!
    expect(camry.procedures.map((p) => p.code)).toContain('TSB-2411')
    expect(mine.jobs.map((j) => j.code)).not.toContain('PORTAL-T2')

    const theirs = (await call('GET', '/portal/technician/documentation', await asSecond())).json() as {
      jobs: Array<{ code: string; procedures: Array<{ code: string }> }>
    }
    expect(theirs.jobs.map((j) => j.code)).toEqual(['PORTAL-T2'])
    expect(theirs.jobs[0]!.procedures.map((p) => p.code)).toContain('PRC-0812')
    expect(theirs.jobs[0]!.procedures.map((p) => p.code)).not.toContain('TSB-2411')
  })

  it('flags the OEM tools that cover the technician’s own jobs', async () => {
    const mine = (await call('GET', '/portal/technician/software', await asSaeed())).json() as {
      tools: Array<{ brand: string; forMyJobs: string[] }>
    }
    expect(mine.tools.length).toBeGreaterThan(0)
    const toyota = mine.tools.find((t) => t.brand.toLowerCase().includes('toyota'))!
    expect(toyota.forMyJobs).toContain(SEED.assignedJobCode)
    const theirs = (await call('GET', '/portal/technician/software', await asSecond())).json() as {
      tools: Array<{ brand: string; forMyJobs: string[] }>
    }
    expect(theirs.tools.find((t) => t.brand.toLowerCase().includes('toyota'))!.forMyJobs).toEqual([])
    const neighbour = (await call('GET', '/portal/technician/software', await asNeighbour())).json() as { tools: unknown[] }
    expect(neighbour.tools).toHaveLength(0)
  })
})

describe('profile', () => {
  it('reads the technician’s own HR record without its salary', async () => {
    const body = (await call('GET', '/portal/technician/profile', await asSaeed())).json() as {
      technician: { name: string }
      employee: Record<string, unknown>
    }
    expect(body.technician.name).toBe('Saeed Al-Zahrani')
    expect(body.employee.employeeNumber).toBeDefined()
    expect(JSON.stringify(body)).not.toMatch(/salary/i)
  })

  it('writes the technician’s own preferences, which the other technician cannot see', async () => {
    const response = await call('PATCH', '/portal/technician/profile', await asSaeed(), {
      phone: '+966 55 000 1111',
      preferredLanguage: 'en',
      notifySms: true,
    })
    expect(response.statusCode, response.body).toBe(200)
    expect((response.json() as { prefs: { phone: string } }).prefs.phone).toBe('+966 55 000 1111')

    expect(await countAs(saeed.userId, 'portal_contact_prefs')).toBe(1)
    expect(await countAs(second.userId, 'portal_contact_prefs')).toBe(0)
    const theirs = (await call('GET', '/portal/technician/profile', await asSecond())).json() as { prefs: { phone: string | null } }
    expect(theirs.prefs.phone).toBeNull()
  })
})
