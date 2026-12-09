/** Live audit — the HR/payroll row.
 *
 *  Three defects, each proven here against the real routes:
 *
 *  - A payroll period of `2026-13` used to pass the shape-only regex and become
 *    a run for a month that does not exist. `payrollPeriod` now holds the month
 *    to 01–12 and the create route answers 400.
 *  - Runs posted at 0.00 SAR while salaried staff were on file, because every
 *    line was typed by hand. `POST /payroll/runs/:id/generate-lines` lines up
 *    every active employee with their base salary as gross — idempotently, so
 *    a re-run skips the employees already on the run.
 *  - Technician clock-ins never reached HR's timesheet view.
 *    `GET /hr/reports/technician-clock` joins `time_clock_entries` to
 *    `employees` through the login both carry (`user_id`), and counts the
 *    punches it cannot attribute instead of dropping them.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { DbHandle } from '../src/db/client'
import { insertUser, SEED, startHarness, type Harness } from './harness'

let harness: Harness

type Tx = Parameters<Parameters<DbHandle['db']['transaction']>[0]>[0]

const json = (token: string, body?: unknown) => ({
  headers: {
    authorization: `Bearer ${token}`,
    ...(body === undefined ? {} : { 'content-type': 'application/json' }),
  },
  ...(body === undefined ? {} : { payload: body as object }),
})

async function asOrg<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    return fn(tx)
  })
}

async function rows<T>(query: ReturnType<typeof sql>): Promise<T[]> {
  return (await asOrg((tx) => tx.execute(query))) as unknown as T[]
}

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/* -------------------------------------------------- period month validation */

describe('a payroll period is a calendar month', () => {
  it('refuses 2026-13 and 2026-00, with the month message', async () => {
    const hr = await harness.token('hr')
    for (const period of ['2026-13', '2026-00']) {
      const res = await harness.app.inject({
        method: 'POST',
        url: '/api/v1/payroll/runs',
        ...json(hr, { period }),
      })
      expect(res.statusCode, res.body).toBe(400)
      expect(res.body).toContain('The month must be between 01 and 12.')
    }
  })

  it('accepts a real month', async () => {
    const hr = await harness.token('hr')
    const res = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/payroll/runs',
      ...json(hr, { period: '2027-01' }),
    })
    expect(res.statusCode, res.body).toBe(201)
    expect((res.json() as { period: string }).period).toBe('2027-01')
  })

  it('refuses an invalid month on the draft edit too', async () => {
    const hr = await harness.token('hr')
    const created = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/payroll/runs',
      ...json(hr, { period: '2027-02' }),
    })
    expect(created.statusCode, created.body).toBe(201)
    const id = (created.json() as { _id: string })._id
    const edit = await harness.app.inject({
      method: 'PATCH',
      url: `/api/v1/payroll/runs/${id}`,
      ...json(hr, { period: '2027-13' }),
    })
    expect(edit.statusCode, edit.body).toBe(400)
  })
})

/* ----------------------------------------------------------- generate-lines */

describe('POST /payroll/runs/:id/generate-lines', () => {
  async function createRun(token: string, period: string): Promise<string> {
    const res = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/payroll/runs',
      ...json(token, { period }),
    })
    expect(res.statusCode, res.body).toBe(201)
    return (res.json() as { _id: string })._id
  }

  /** The roster the route lines up, read the same way it reads it. */
  async function activeEmployees(): Promise<{ id: string; salary: number }[]> {
    const found = await rows<{ id: string; salary: string }>(sql`
      select id, salary_halalas::text as salary from employees
      where org_id = ${SEED.orgId} and deleted_at is null and status = 'active'
    `)
    return found.map((r) => ({ id: r.id, salary: Number(r.salary) }))
  }

  it('creates one line per active employee with the base salary as gross, skipping those already lined up, and re-runs idempotently', async () => {
    const hr = await harness.token('hr')
    const runId = await createRun(hr, '2027-03')
    const roster = await activeEmployees()
    expect(roster.length).toBeGreaterThan(1)

    /* One employee is already on the run, typed by hand with a different
     * gross — generate must skip them, not overwrite or duplicate. */
    const typed = roster[0]!
    const manual = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/payroll/lines',
      ...json(hr, { payrollRunId: runId, employeeId: typed.id, grossHalalas: 123_400 }),
    })
    expect(manual.statusCode, manual.body).toBe(201)

    const generated = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/payroll/runs/${runId}/generate-lines`,
      ...json(hr, {}),
    })
    expect(generated.statusCode, generated.body).toBe(201)
    const body = generated.json() as {
      created: number
      skippedExisting: number
      lines: { employeeId: string; grossPayHalalas: number; netPayHalalas: number }[]
    }
    expect(body.created).toBe(roster.length - 1)
    expect(body.skippedExisting).toBe(1)
    expect(body.lines.map((l) => l.employeeId)).not.toContain(typed.id)
    /* Each generated line carries that employee's own base salary as gross,
     * and net ties to it (no allowances, no deductions yet). */
    const salaryOf = new Map(roster.map((e) => [e.id, e.salary]))
    for (const line of body.lines) {
      expect(line.grossPayHalalas).toBe(salaryOf.get(line.employeeId))
      expect(line.netPayHalalas).toBe(line.grossPayHalalas)
    }

    /* The typed line is untouched. */
    const listed = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/payroll/lines?filter[payrollRunId]=${runId}&pageSize=100`,
      ...json(hr),
    })
    const lines = (listed.json() as { rows: { employeeId: string; grossPayHalalas: number }[] }).rows
    expect(lines.length).toBe(roster.length)
    expect(lines.find((l) => l.employeeId === typed.id)?.grossPayHalalas).toBe(123_400)

    /* Idempotent: the second call lines up nobody and says so. */
    const again = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/payroll/runs/${runId}/generate-lines`,
      ...json(hr, {}),
    })
    expect(again.statusCode, again.body).toBe(200)
    const rerun = again.json() as { created: number; skippedExisting: number }
    expect(rerun.created).toBe(0)
    expect(rerun.skippedExisting).toBe(roster.length)
  })

  it('refuses a role without the hr create grant', async () => {
    const hr = await harness.token('hr')
    const runId = await createRun(hr, '2027-04')
    /* The manager holds `hr:vx` — view, no create. */
    const manager = await harness.token('manager')
    const refused = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/payroll/runs/${runId}/generate-lines`,
      ...json(manager, {}),
    })
    expect(refused.statusCode).toBe(403)
    /* The technician holds no `hr` at all. */
    const technician = await harness.token('technician')
    const none = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/payroll/runs/${runId}/generate-lines`,
      ...json(technician, {}),
    })
    expect(none.statusCode).toBe(403)
  })

  it('refuses a posted run (§5b) and 404s across the tenant boundary', async () => {
    const hr = await harness.token('hr')
    const runId = await createRun(hr, '2027-05')
    const generated = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/payroll/runs/${runId}/generate-lines`,
      ...json(hr, {}),
    })
    expect(generated.statusCode, generated.body).toBe(201)
    const posted = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/payroll/runs/${runId}/post`,
      ...json(hr, {}),
    })
    expect(posted.statusCode, posted.body).toBe(200)

    const late = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/payroll/runs/${runId}/generate-lines`,
      ...json(hr, {}),
    })
    expect(late.statusCode).toBe(409)

    /* A neighbour tenant's hr cannot even see the run — 404, never 403. */
    const neighbour = await harness.token('hr', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
    })
    const crossed = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/payroll/runs/${runId}/generate-lines`,
      ...json(neighbour, {}),
    })
    expect(crossed.statusCode).toBe(404)
  })
})

/* ----------------------------------------- technician clock → HR timesheets */

describe('GET /hr/reports/technician-clock', () => {
  /** A technician whose login is also an employee's login — the join under
   *  test — plus one whose login no employee carries. */
  async function punchers() {
    const linkedSub = ulid()
    const unlinkedSub = ulid()
    const employeeId = ulid()
    await asOrg(async (tx) => {
      await insertUser(tx, { id: linkedSub, role: 'technician', name: 'Linked Tech' })
      await insertUser(tx, { id: unlinkedSub, role: 'technician', name: 'Unlinked Tech' })
      await tx.execute(sql`
        insert into technicians (id, org_id, branch_id, name, user_id)
        values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Linked Tech', ${linkedSub}),
               (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Unlinked Tech', ${unlinkedSub})
      `)
      /* The staff-directory record this technician is, linked through the
       * login (`employees.user_id`), the way the staff modal now links one. */
      await tx.execute(sql`
        insert into employees (id, org_id, branch_id, employee_number, name, status, salary_halalas, user_id)
        values (${employeeId}, ${SEED.orgId}, ${SEED.mainBranchId}, 'EMP-9001', 'Linked Tech', 'active', 500000, ${linkedSub})
      `)
    })
    const linked = await harness.token('technician', { sub: linkedSub, branchId: SEED.mainBranchId })
    const unlinked = await harness.token('technician', { sub: unlinkedSub, branchId: SEED.mainBranchId })
    return { linked, unlinked, employeeId }
  }

  it('attributes a punch to the employee through user_id, and counts the punch it cannot attribute', async () => {
    const { linked, unlinked, employeeId } = await punchers()
    for (const token of [linked, unlinked]) {
      const punched = await harness.app.inject({
        method: 'POST',
        url: '/api/v1/time-clock/clock-in',
        ...json(token, {}),
      })
      expect(punched.statusCode, punched.body).toBe(201)
    }

    const hr = await harness.token('hr')
    const res = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/hr/reports/technician-clock',
      ...json(hr),
    })
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as {
      rows: { employeeId: string; employeeName: string; clockIn: string; clockOut: string | null; minutes: number; status: string }[]
      unlinkedEntries: number
      windowDays: number
    }
    const mine = body.rows.filter((r) => r.employeeId === employeeId)
    expect(mine.length).toBe(1)
    expect(mine[0]!.employeeName).toBe('Linked Tech')
    expect(mine[0]!.status).toBe('open')
    /* An open shift has no worked time yet — zero, not a running guess. */
    expect(mine[0]!.minutes).toBe(0)
    expect(mine[0]!.clockIn).toMatch(/^\d{2}:\d{2}$/)
    expect(mine[0]!.clockOut).toBeNull()
    /* The unlinked technician's punch is counted, not silently dropped. */
    expect(body.unlinkedEntries).toBeGreaterThanOrEqual(1)
    /* And no row of the report claims to be them. */
    expect(body.rows.some((r) => r.employeeName === 'Unlinked Tech')).toBe(false)
  })

  it('is gated on hr:v and sees nothing across the tenant boundary', async () => {
    const technician = await harness.token('technician')
    const refused = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/hr/reports/technician-clock',
      ...json(technician),
    })
    expect(refused.statusCode).toBe(403)

    const neighbour = await harness.token('hr', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
    })
    const empty = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/hr/reports/technician-clock',
      ...json(neighbour),
    })
    expect(empty.statusCode, empty.body).toBe(200)
    expect((empty.json() as { rows: unknown[] }).rows.length).toBe(0)
  })
})
