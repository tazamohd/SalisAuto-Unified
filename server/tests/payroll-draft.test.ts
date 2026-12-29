/** The payroll draft: a draft run's lines are built from the roster.
 *
 *  Task 5.2.1 — "Draft payroll run adds one line per active employee from
 *  their salary" — and the tests for it (5.2.3).
 *
 *  The rule, read literally: a draft run carries exactly one line per
 *  **active** employee, and that line's amount is **that employee's salary**.
 *  Nothing else is invented — no allowance, no bonus, no overtime — so a
 *  drafted line's allowances and deductions are zero and its net is its gross.
 *  Whatever allowance or deduction the month really carries is set afterwards
 *  on the same lines, while the run is still a draft.
 *
 *  What this file proves:
 *
 *   - the roster: exactly the active employees, each with one line at their
 *     own salary, and nobody else — an employee on leave or terminated is not
 *     paid, and one who joins the roster is;
 *   - the totals: a draft run's stored columns stay at zero, a read shows the
 *     sums of its live lines instead (null for a role hidden from pay), and
 *     posting freezes the same figures onto the row;
 *   - the refusals: a posted run, a run that already carries lines, a role
 *     without the edit grant, and another tenant's run;
 *   - the boundary: the roster is read in the caller's tenant, so another
 *     organization's employee is never paid, and the draft is audited.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { withTenant, type Principal } from '../src/db/tenant'
import { draftPayrollRun, postPayrollRun } from '../src/modules/payroll/payroll.service'
import { SEED, startHarness, type Harness, type TokenOverrides } from './harness'
import { auditFor, client, expectStatus } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

const OTHER = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

interface EmployeeRow {
  _id: string
  name: string
  status: string
  /** Money in integer halalas. Null for a role the salary rule hides it from. */
  salaryHalalas: number | null
}

interface LineRow {
  _id: string
  payrollRunId: string
  employeeId: string
  employeeName: string
  grossPayHalalas: number | null
  allowancesHalalas: number | null
  deductionsHalalas: number | null
  netPayHalalas: number | null
}

interface RunRow {
  _id: string
  period: string
  status: string
  grossPayHalalas: number | null
  netPayHalalas: number | null
}

/** Every employee the tenant holds, with the status the roster is read from. */
async function employees(): Promise<EmployeeRow[]> {
  return expectStatus(
    await api('hr').get('/api/v1/employees', undefined, { query: { pageSize: 50 } }),
    200,
  ).rows as EmployeeRow[]
}

/** A fresh draft run for a period the seed does not use. */
async function draftRun(period: string): Promise<RunRow> {
  return expectStatus(await api('hr').post('/api/v1/payroll/runs', undefined, { period }), 201) as RunRow
}

/** The live lines of one run, as the caller sees them. */
async function linesOf(
  runId: string,
  role: Parameters<typeof api>[0] = 'hr',
  overrides: Partial<TokenOverrides> = {},
): Promise<LineRow[]> {
  return expectStatus(
    await api(role, overrides).get('/api/v1/payroll/lines', undefined, {
      query: { 'filter[payrollRunId]': runId, pageSize: 50 },
    }),
    200,
  ).rows as LineRow[]
}

describe('drafting a payroll run', () => {
  it('adds one line per active employee, each from that employee\'s salary', async () => {
    const roster = (await employees()).filter((employee) => employee.status === 'active')
    expect(roster.length).toBeGreaterThan(0)

    const run = await draftRun('2022-01')
    expectStatus(await api('hr').post('/api/v1/payroll/runs/:id/draft', { id: run._id }), 200)

    const lines = await linesOf(run._id)
    /* Exactly one line per active employee — no employee twice, nobody
     * missing. */
    expect(lines.map((line) => line.employeeId).sort()).toEqual(roster.map((employee) => employee._id).sort())

    for (const line of lines) {
      const employee = roster.find((candidate) => candidate._id === line.employeeId)!
      expect(employee, `the line names an employee of this tenant: ${line.employeeId}`).toBeDefined()
      expect(line.employeeName).toBe(employee.name)
      /* The line's amount is that employee's salary, and nothing else: no
       * allowance, no deduction, no bonus. */
      expect(line.grossPayHalalas).toBe(employee.salaryHalalas)
      expect(line.allowancesHalalas).toBe(0)
      expect(line.deductionsHalalas).toBe(0)
      expect(line.netPayHalalas).toBe(employee.salaryHalalas)
    }
  })

  it('leaves an employee who is not active off the roster', async () => {
    const notActive = (await employees()).filter((employee) => employee.status !== 'active')
    expect(notActive.length).toBeGreaterThan(0)

    const run = await draftRun('2022-02')
    expectStatus(await api('hr').post('/api/v1/payroll/runs/:id/draft', { id: run._id }), 200)

    const drafted = (await linesOf(run._id)).map((line) => line.employeeId)
    for (const employee of notActive) {
      expect(drafted, `${employee.name} is not active and is not paid`).not.toContain(employee._id)
    }
  })

  it('pays an employee who joins the roster and drops one who leaves it', async () => {
    const hired = expectStatus(
      await api('hr').post('/api/v1/employees', undefined, {
        name: 'Draft Fixture Employee',
        salaryHalalas: 321_000,
      }),
      201,
    ) as { _id: string }

    const run = await draftRun('2022-03')
    expectStatus(await api('hr').post('/api/v1/payroll/runs/:id/draft', { id: run._id }), 200)
    const line = (await linesOf(run._id)).find((candidate) => candidate.employeeId === hired._id)
    expect(line, 'the new employee is drafted').toBeDefined()
    expect(line!.grossPayHalalas).toBe(321_000)
    expect(line!.netPayHalalas).toBe(321_000)

    /* Terminated is not active, so the next run does not pay them. */
    expectStatus(
      await api('hr').patch('/api/v1/employees/:id', { id: hired._id }, { status: 'terminated' }),
      200,
    )
    const next = await draftRun('2022-04')
    expectStatus(await api('hr').post('/api/v1/payroll/runs/:id/draft', { id: next._id }), 200)
    expect((await linesOf(next._id)).map((candidate) => candidate.employeeId)).not.toContain(hired._id)
  })

  it('keeps the stored totals at zero while draft, reads its lines\' sums, and freezes them on posting', async () => {
    const roster = (await employees()).filter((employee) => employee.status === 'active')
    const run = await draftRun('2022-05')
    expectStatus(await api('hr').post('/api/v1/payroll/runs/:id/draft', { id: run._id }), 200)

    const expected = roster.reduce((sum, employee) => sum + (employee.salaryHalalas ?? 0), 0)

    /* The draft writes lines, not totals: the stored columns stay zero until
     * posting writes the freeze. Read straight from the table. */
    const admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
    try {
      const [stored] = await admin<{ gross_halalas: string; net_halalas: string }[]>`
        select gross_halalas, net_halalas from payroll_runs where id = ${run._id}`
      expect(Number(stored!.gross_halalas)).toBe(0)
      expect(Number(stored!.net_halalas)).toBe(0)
    } finally {
      await admin.end()
    }

    /* Read through the API, a draft's totals are the sums of its live lines —
     * on the record and in the list of runs alike. */
    expect(expectStatus(await api('hr').get('/api/v1/payroll/runs/:id', { id: run._id }), 200)).toMatchObject({
      status: 'draft',
      grossPayHalalas: expected,
      allowancesHalalas: 0,
      deductionsHalalas: 0,
      netPayHalalas: expected,
    })
    const listed = expectStatus(
      await api('hr').get('/api/v1/payroll/runs', undefined, { query: { pageSize: 100 } }),
      200,
    ).rows as RunRow[]
    expect(listed.find((row) => row._id === run._id)).toMatchObject({
      status: 'draft',
      grossPayHalalas: expected,
      netPayHalalas: expected,
    })

    /* A role the salary rule hides pay from gets null for the summed totals,
     * never zero and never the figure. */
    expect(expectStatus(await api('manager').get('/api/v1/payroll/runs/:id', { id: run._id }), 200)).toMatchObject({
      status: 'draft',
      grossPay: null,
      grossPayHalalas: null,
      allowances: null,
      allowancesHalalas: null,
      deductions: null,
      deductionsHalalas: null,
      netPay: null,
      netPayHalalas: null,
    })

    /* Posting freezes the same totals onto the row. */
    expect(expectStatus(await api('owner').post('/api/v1/payroll/runs/:id/post', { id: run._id }), 200)).toMatchObject({
      status: 'posted',
      grossPayHalalas: expected,
      netPayHalalas: expected,
    })
  })

  it('refuses a posted run', async () => {
    const run = await draftRun('2022-06')
    expectStatus(await api('hr').post('/api/v1/payroll/runs/:id/draft', { id: run._id }), 200)
    expectStatus(await api('owner').post('/api/v1/payroll/runs/:id/post', { id: run._id }), 200)
    expectStatus(await api('hr').post('/api/v1/payroll/runs/:id/draft', { id: run._id }), 409)
  })

  it('refuses a run that already carries lines', async () => {
    const run = await draftRun('2022-07')
    expectStatus(await api('hr').post('/api/v1/payroll/runs/:id/draft', { id: run._id }), 200)
    expectStatus(await api('hr').post('/api/v1/payroll/runs/:id/draft', { id: run._id }), 409)

    /* The refusal leaves the run as it was: one line per employee, no second
     * line for anybody. */
    const lines = await linesOf(run._id)
    expect(new Set(lines.map((line) => line.employeeId)).size).toBe(lines.length)
  })

  it('refuses a role without the edit grant, and drafts nothing', async () => {
    const run = await draftRun('2022-08')
    expectStatus(await api('technician').post('/api/v1/payroll/runs/:id/draft', { id: run._id }), 403)
    expect(await linesOf(run._id)).toHaveLength(0)
  })

  it('answers 404 for another tenant\'s run, and that tenant sees no line', async () => {
    const run = await draftRun('2022-09')
    expectStatus(await api('hr').post('/api/v1/payroll/runs/:id/draft', { id: run._id }), 200)

    expectStatus(await api('owner', OTHER).post('/api/v1/payroll/runs/:id/draft', { id: run._id }), 404)
    expect(await linesOf(run._id, 'owner', OTHER)).toHaveLength(0)
  })

  it('audits the draft', async () => {
    const run = await draftRun('2022-10')
    expectStatus(await api('hr').post('/api/v1/payroll/runs/:id/draft', { id: run._id }), 200)

    const trail = await auditFor(api('owner'), run._id, 'draft')
    expect(trail).toHaveLength(1)
    expect(trail[0]).toMatchObject({ action: 'draft', entity: 'payroll_run' })
  })

  it("keeps each salary in its employee's own branch, drafted or added by hand", async () => {
    const admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
    const active = (await employees()).filter((employee) => employee.status === 'active')
    const moved = active[0]!
    const [was] = await admin<{ branch_id: string | null }[]>`select branch_id from employees where id = ${moved._id}`
    try {
      await admin`update employees set branch_id = ${SEED.secondBranchId} where id = ${moved._id}`

      /* HR signs in at the main branch, so the run itself belongs to it. */
      const drafted = await draftRun('2022-11')
      expectStatus(await api('hr').post('/api/v1/payroll/runs/:id/draft', { id: drafted._id }), 200)
      const manual = await draftRun('2022-12')
      expectStatus(
        await api('hr').post('/api/v1/payroll/lines', undefined, {
          payrollRunId: manual._id,
          employeeId: moved._id,
          grossHalalas: 500_000,
        }),
        201,
      )

      for (const run of [drafted, manual]) {
        const seenBy = async (branchId: string) =>
          (await linesOf(run._id, 'manager', { branchId })).map((line) => line.employeeId)
        expect(await seenBy(SEED.mainBranchId)).not.toContain(moved._id)
        expect(await seenBy(SEED.secondBranchId)).toContain(moved._id)
        /* HR pays everyone, so HR still reads the line. */
        expect((await linesOf(run._id)).map((line) => line.employeeId)).toContain(moved._id)
      }
    } finally {
      await admin`update employees set branch_id = ${was!.branch_id} where id = ${moved._id}`
      await admin.end()
    }
  })

  it('refuses a draft or a posting by an account that sees one branch only', async () => {
    const run = await draftRun('2023-01')
    const principal: Principal = {
      userId: 'branch-hr',
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      role: 'manager',
      scope: 'branch',
      name: 'Branch HR',
    }
    for (const act of [draftPayrollRun, postPayrollRun]) {
      await expect(
        withTenant(harness.handle.db, principal, (tx) => act(tx, principal, run._id)),
      ).rejects.toMatchObject({ code: 'forbidden' })
    }
    expect(await linesOf(run._id)).toHaveLength(0)
  })
})
