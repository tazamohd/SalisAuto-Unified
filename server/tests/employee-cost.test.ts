/** HR: employee cost breakdown (`drizzle/0182`, `routes/employee-cost.ts`).
 *
 *  Proves, over HTTP against PostgreSQL: the standard template saved for an
 *  employee on the sheet's salary comes back with the sheet's total worked out
 *  by the server; a save replaces the lines and bumps the version; a stale
 *  version is refused; the read-only HR roles read and cannot save; a role
 *  that may not see salaries but was granted hr:v gets every pay figure,
 *  line amounts included, as zero or null; a role
 *  without `hr` is refused; bad input is a 400; the summary lists the
 *  employee; and another tenant's employee is a 404 with none of our rows
 *  visible to it.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { STANDARD_COST_PROFILE, STANDARD_COST_TEMPLATE } from '@salis/contract/rules'
import type { EmployeeCostBreakdownRow, EmployeeCostSummary } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { employeeCostLines, employees, rbacMatrix } from '../src/db/schema'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import { invalidatePermissionMatrix } from '../src/security/permission-matrix'
import { insertUser, principalId, SEED, startHarness, type Harness } from './harness'

let harness: Harness
let employeeId: string

const json = (token: string, body?: unknown) => ({
  headers: {
    authorization: `Bearer ${token}`,
    ...(body === undefined ? {} : { 'content-type': 'application/json' }),
  },
  ...(body === undefined ? {} : { payload: body as object }),
})

/** Runs a statement under the seeded tenant's own scope. */
async function asTenant<T>(work: (tx: Parameters<Parameters<Harness['handle']['db']['transaction']>[0]>[0]) => Promise<T>) {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true)`,
    )
    return work(tx)
  })
}

const SHEET_SALARY = 200_000
/** Two years' service: under five, so 21 days' leave and EOS at wage / 24. */
const hireDate = `${new Date().getUTCFullYear() - 2}-01-01`

const save = (version: number, lines = STANDARD_COST_TEMPLATE, profile = STANDARD_COST_PROFILE) => ({
  version,
  profile: { ...profile, notes: null },
  lines,
})

beforeAll(async () => {
  harness = await startHarness()
  await withAuthPlane(harness.handle.db, (tx) => insertUser(tx, { id: principalId('hr'), role: 'hr', name: 'HR Tester' }))
  const [row] = await asTenant((tx) =>
    tx
      .select({ id: employees.id })
      .from(employees)
      .where(and(eq(employees.orgId, SEED.orgId), isNull(employees.deletedAt)))
      .orderBy(employees.employeeNumber)
      .limit(1),
  )
  employeeId = row!.id
  await asTenant((tx) =>
    tx.update(employees).set({ salaryHalalas: SHEET_SALARY, hireDate }).where(eq(employees.id, employeeId)),
  )
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const url = () => `/api/v1/employees/${employeeId}/cost-breakdown`

describe('the employee cost breakdown', () => {
  it('starts unsaved, with the standard profile and no lines', async () => {
    const hr = await harness.token('hr')
    const res = await harness.app.inject({ method: 'GET', url: url(), ...json(hr) })
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as EmployeeCostBreakdownRow
    expect(body.saved).toBe(false)
    expect(body.version).toBe(0)
    expect(body.lines).toEqual([])
    expect(body.basicSalaryHalalas).toBe(SHEET_SALARY)
    expect(body.totalMonthlyCostHalalas).toBe(SHEET_SALARY)
  })

  it('saves the standard template and works out the sheet total on the server', async () => {
    const hr = await harness.token('hr')
    const res = await harness.app.inject({ method: 'PUT', url: url(), ...json(hr, save(0)) })
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as EmployeeCostBreakdownRow
    expect(body.saved).toBe(true)
    expect(body.version).toBe(1)
    expect(body.lines).toHaveLength(STANDARD_COST_TEMPLATE.length)
    expect(body.leaveDaysPerYear).toBe(21)
    expect(body.lines.find((line) => line.code === 'LEAVE_SALARY')?.monthlyHalalas).toBe(11_667)
    expect(body.lines.find((line) => line.code === 'END_OF_SERVICE')?.monthlyHalalas).toBe(8_333)
    /* SAR 4,052.16 — the sheet's 4,052.17 less one halala of per-line rounding. */
    expect(body.totalMonthlyCostHalalas).toBe(405_216)
    expect(body.totalMonthlyBillingHalalas).toBe(405_216)
  })

  it('replaces the lines on the next save, adds overhead and markup, and bumps the version', async () => {
    const hr = await harness.token('hr')
    const lines = STANDARD_COST_TEMPLATE.filter((line) => line.code !== 'FOOD')
    const res = await harness.app.inject({
      method: 'PUT',
      url: url(),
      ...json(hr, save(1, lines, { ...STANDARD_COST_PROFILE, overheadHalalas: 50_000, markupBasisPoints: 1_000 })),
    })
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as EmployeeCostBreakdownRow
    expect(body.version).toBe(2)
    expect(body.lines.some((line) => line.code === 'FOOD')).toBe(false)
    expect(body.totalMonthlyCostHalalas).toBe(405_216 - 20_000)
    expect(body.overheadHalalas).toBe(50_000)
    expect(body.markupHalalas).toBe(38_522)
    expect(body.totalMonthlyBillingHalalas).toBe(385_216 + 50_000 + 38_522)

    /* The replaced set is soft-deleted, not destroyed. */
    const all = await asTenant((tx) =>
      tx.select().from(employeeCostLines).where(eq(employeeCostLines.employeeId, employeeId)),
    )
    expect(all.filter((line) => line.deletedAt === null)).toHaveLength(lines.length)
    expect(all.filter((line) => line.deletedAt !== null)).toHaveLength(STANDARD_COST_TEMPLATE.length)
  })

  it('refuses a save made against an old version', async () => {
    const hr = await harness.token('hr')
    const res = await harness.app.inject({ method: 'PUT', url: url(), ...json(hr, save(1)) })
    expect(res.statusCode, res.body).toBe(409)
  })

  it('refuses a breakdown that breaks the line rules with a 400', async () => {
    const hr = await harness.token('hr')
    const bad = [{ ...STANDARD_COST_TEMPLATE[0]!, basis: 'amortised' as const, periodMonths: null }]
    const res = await harness.app.inject({ method: 'PUT', url: url(), ...json(hr, save(2, bad)) })
    expect(res.statusCode, res.body).toBe(400)
  })

  it('lets the read-only HR roles read but not save', async () => {
    for (const role of ['manager', 'accountant'] as const) {
      const token = await harness.token(role)
      const read = await harness.app.inject({ method: 'GET', url: url(), ...json(token) })
      expect(read.statusCode, `${role} read`).toBe(200)
      const write = await harness.app.inject({ method: 'PUT', url: url(), ...json(token, save(2)) })
      expect(write.statusCode, `${role} save`).toBe(403)
    }
  })

  it('refuses a role without the hr grant', async () => {
    const technician = await harness.token('technician')
    for (const path of [url(), '/api/v1/employee-cost-breakdowns']) {
      const res = await harness.app.inject({ method: 'GET', url: path, ...json(technician) })
      expect(res.statusCode, path).toBe(403)
    }
  })

  it('hides every pay figure, line amounts and profile overhead included, from a salary-hidden role granted hr:v', async () => {
    const cellId = '01JRBACHRCOSTADVI000000000'
    const asSystem = <T,>(work: Parameters<typeof withTenant<T>>[2]) =>
      withTenant(harness.handle.db, systemPrincipal(SEED.orgId, principalId('hr')), work)
    await asSystem((tx) =>
      tx.insert(rbacMatrix).values({
        id: cellId,
        orgId: SEED.orgId,
        branchId: null,
        module: 'hr',
        role: 'advisor',
        actions: 'v',
        updatedBy: principalId('hr'),
      }),
    )
    invalidatePermissionMatrix(SEED.orgId)
    try {
      const hr = await harness.token('hr')
      const seen = await harness.app.inject({ method: 'GET', url: url(), ...json(hr) })
      expect((seen.json() as EmployeeCostBreakdownRow).profile.overheadHalalas).toBe(50_000)

      const advisor = await harness.token('advisor')
      const res = await harness.app.inject({ method: 'GET', url: url(), ...json(advisor) })
      expect(res.statusCode).toBe(200)
      const body = res.json() as EmployeeCostBreakdownRow
      expect(body.saved).toBe(true)
      expect(body.lines.length).toBeGreaterThan(0)
      for (const line of body.lines) {
        expect(line.amountHalalas, line.code).toBeNull()
        expect(line.monthlyHalalas, line.code).toBeNull()
      }
      expect(body.basicSalaryHalalas ?? null).toBeNull()
      expect(body.totalMonthlyCostHalalas ?? null).toBeNull()
      expect(body.overheadHalalas ?? null).toBeNull()
      expect(body.profile.overheadHalalas).toBeNull()
    } finally {
      await asSystem((tx) => tx.delete(rbacMatrix).where(eq(rbacMatrix.id, cellId)))
      invalidatePermissionMatrix(SEED.orgId)
    }
  })

  it('refuses every save from a salary-hidden role granted hr:ve, whatever the amounts, so the outcome reveals no salary', async () => {
    const cellId = '01JRBACHRCOSTADVE000000000'
    const asSystem = <T,>(work: Parameters<typeof withTenant<T>>[2]) =>
      withTenant(harness.handle.db, systemPrincipal(SEED.orgId, principalId('hr')), work)
    await asSystem((tx) =>
      tx.insert(rbacMatrix).values({
        id: cellId,
        orgId: SEED.orgId,
        branchId: null,
        module: 'hr',
        role: 'advisor',
        actions: 've',
        updatedBy: principalId('hr'),
      }),
    )
    invalidatePermissionMatrix(SEED.orgId)
    try {
      const hr = await harness.token('hr')
      const before = (await harness.app.inject({ method: 'GET', url: url(), ...json(hr) })).json() as EmployeeCostBreakdownRow
      const advisor = await harness.token('advisor')
      for (const overheadHalalas of [0, 50_000, Number.MAX_SAFE_INTEGER - 1_000, Number.MAX_SAFE_INTEGER]) {
        const res = await harness.app.inject({
          method: 'PUT',
          url: url(),
          ...json(advisor, save(before.version, STANDARD_COST_TEMPLATE, { ...STANDARD_COST_PROFILE, overheadHalalas })),
        })
        expect(res.statusCode, `${overheadHalalas}: ${res.body}`).toBe(403)
      }
      const after = (await harness.app.inject({ method: 'GET', url: url(), ...json(hr) })).json() as EmployeeCostBreakdownRow
      expect(after.version).toBe(before.version)
      expect(after.profile.overheadHalalas).toBe(before.profile.overheadHalalas)
    } finally {
      await asSystem((tx) => tx.delete(rbacMatrix).where(eq(rbacMatrix.id, cellId)))
      invalidatePermissionMatrix(SEED.orgId)
    }
  })

  it('lists every employee in the summary, costed or not, and totals only saved breakdowns', async () => {
    const hr = await harness.token('hr')
    const res = await harness.app.inject({ method: 'GET', url: '/api/v1/employee-cost-breakdowns', ...json(hr) })
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as EmployeeCostSummary
    expect(body.rows.length).toBeGreaterThan(1)
    const ours = body.rows.find((row) => row.employeeId === employeeId)
    expect(ours?.saved).toBe(true)
    expect(ours?.totalMonthlyCostHalalas).toBe(385_216)
    const unsaved = body.rows.find((row) => row.employeeId !== employeeId)
    expect(unsaved?.saved).toBe(false)
    expect(unsaved?.totalMonthlyCostHalalas).toBeNull()
    expect(body.totalMonthlyCostHalalas).toBe(385_216)
  })

  it('refuses a malformed asOf date', async () => {
    const hr = await harness.token('hr')
    const res = await harness.app.inject({ method: 'GET', url: `${url()}?asOf=yesterday`, ...json(hr) })
    expect(res.statusCode, res.body).toBe(400)
    const noSuchDay = await harness.app.inject({ method: 'GET', url: `${url()}?asOf=2026-02-31`, ...json(hr) })
    expect(noSuchDay.statusCode, noSuchDay.body).toBe(400)
    const realDay = await harness.app.inject({ method: 'GET', url: `${url()}?asOf=2026-02-28`, ...json(hr) })
    expect(realDay.statusCode, realDay.body).toBe(200)
  })
})

describe('cost breakdowns never cross the tenant boundary', () => {
  it('404s our employee to a neighbour tenant and lists none of our rows', async () => {
    const neighbour = await harness.token('hr', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const read = await harness.app.inject({ method: 'GET', url: url(), ...json(neighbour) })
    expect(read.statusCode).toBe(404)
    const write = await harness.app.inject({ method: 'PUT', url: url(), ...json(neighbour, save(2)) })
    expect(write.statusCode).toBe(404)
    const listed = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/employee-cost-breakdowns',
      ...json(neighbour),
    })
    expect(listed.statusCode).toBe(200)
    expect((listed.json() as EmployeeCostSummary).rows.some((row) => row.employeeId === employeeId)).toBe(false)
  })
})
