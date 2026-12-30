/** D-1, option B: a manager keeps the `hr` grant for the staff directory and is
 *  given no pay figure by any route — list, record, export, ordering, history,
 *  cost breakdown or commission — and cannot write one, whatever grant the
 *  organization adds. Owner, accountant and hr still see pay. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { rbacMatrix } from '../src/db/schema'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import { invalidatePermissionMatrix } from '../src/security/permission-matrix'
import { insertUser, principalId, SEED, startHarness, type Harness } from './harness'

let h: Harness
let runId = ''
let lineId = ''
let employeeId = ''
let ruleId = ''

async function call(role: RoleId, method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, body?: unknown) {
  const res = await h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${await h.token(role)}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: body as object }),
  })
  return res
}

type Row = Record<string, unknown>

const RUN_PAY = ['grossPay', 'grossPayHalalas', 'allowances', 'allowancesHalalas', 'deductions', 'deductionsHalalas', 'netPay', 'netPayHalalas']
const STORED_PAY = ['salaryHalalas', 'grossHalalas', 'allowancesHalalas', 'deductionsHalalas', 'netHalalas']

beforeAll(async () => {
  h = await startHarness()
  await withAuthPlane(h.handle.db, (tx) => insertUser(tx, { id: principalId('hr'), role: 'hr', name: 'HR Tester' }))
  const employees = (await call('hr', 'GET', '/employees?pageSize=1')).json() as { rows: Row[] }
  employeeId = employees.rows[0]!._id as string
  const run = await call('hr', 'POST', '/payroll/runs', { period: '2024-03' })
  expect(run.statusCode, run.body).toBe(201)
  runId = (run.json() as Row)._id as string
  const line = await call('hr', 'POST', '/payroll/lines', {
    payrollRunId: runId, employeeId, grossHalalas: 800_000, allowancesHalalas: 20_000, deductionsHalalas: 10_000,
  })
  expect(line.statusCode, line.body).toBe(201)
  lineId = (line.json() as Row)._id as string
  const posted = await call('owner', 'POST', `/payroll/runs/${runId}/post`)
  expect(posted.statusCode, posted.body).toBe(200)
}, 120_000)

afterAll(async () => {
  await h?.close()
})

describe('a manager reads the staff and payroll records without pay', () => {
  it.each([
    ['employees', ['salary', 'salaryHalalas']],
    ['payroll/runs', RUN_PAY],
    ['payroll/lines', RUN_PAY],
  ] as const)('%s: the list and the record are null to the manager and filled for owner, accountant and hr', async (path, keys) => {
    const listed = (await call('manager', 'GET', `/${path}?pageSize=100`)).json() as { rows: Row[] }
    expect(listed.rows.length).toBeGreaterThan(0)
    for (const row of listed.rows) for (const key of keys) expect(row[key], key).toBeNull()
    const one = (await call('manager', 'GET', `/${path}/${listed.rows[0]!._id as string}`)).json() as Row
    for (const key of keys) expect(one[key], key).toBeNull()

    for (const role of ['owner', 'accountant', 'hr'] as const) {
      const seen = (await call(role, 'GET', `/${path}?pageSize=100`)).json() as { rows: Row[] }
      for (const key of keys) expect(seen.rows[0]![key], `${role} ${key}`).not.toBeNull()
    }
  })

  it.each(['employees', 'payroll/runs', 'payroll/lines'])('%s: the export carries no pay', async (path) => {
    const csv = await call('manager', 'GET', `/${path}/export`)
    expect(csv.statusCode, csv.body).toBe(200)
    expect(csv.body).not.toContain(' SAR')
    expect(csv.body).not.toContain('800000')
    expect((await call('owner', 'GET', `/${path}/export`)).body).toContain(' SAR')
  })

  it('cannot order rows by net pay, which would rank people by what they earn', async () => {
    for (const path of ['payroll/runs', 'payroll/lines']) {
      for (const suffix of ['', '/export']) {
        expect((await call('manager', 'GET', `/${path}${suffix}?sort=netHalalas:desc`)).statusCode).toBe(403)
        expect((await call('owner', 'GET', `/${path}${suffix}?sort=netHalalas:desc`)).statusCode).toBe(200)
      }
    }
  })

  it.each([
    ['payroll/runs', () => runId],
    ['payroll/lines', () => lineId],
  ])('%s history: the audit snapshots carry no pay', async (path, id) => {
    const pay = async (role: RoleId) => {
      const res = await call(role, 'GET', `/${path}/${id()}/history`)
      expect(res.statusCode, res.body).toBe(200)
      const { entries } = res.json() as { entries: { before: Row | null; after: Row | null }[] }
      return entries.flatMap((entry) =>
        [entry.before, entry.after].flatMap((side) => STORED_PAY.filter((key) => side && key in side).map((key) => side![key])),
      )
    }
    const hidden = await pay('manager')
    expect(hidden.length).toBeGreaterThan(0)
    expect(hidden.every((value) => value === null)).toBe(true)
    expect((await pay('owner')).some((value) => typeof value === 'number')).toBe(true)
  })

  it('gets no cost breakdown figure, per employee or in the totals', async () => {
    const one = (await call('manager', 'GET', `/employees/${employeeId}/cost-breakdown`)).json() as Row & { profile: Row }
    expect(one).toMatchObject({ basicSalaryHalalas: null, totalMonthlyCostHalalas: null, annualCostHalalas: null })
    expect(one.profile.overheadHalalas).toBeNull()
    const summary = (await call('manager', 'GET', '/employee-cost-breakdowns')).json() as Row & { rows: Row[] }
    expect(summary).toMatchObject({ totalMonthlyCostHalalas: null, totalMonthlyBillingHalalas: null })
    for (const row of summary.rows) expect(row.annualCostHalalas).toBeNull()
  })

  it('gets no amount of one employee’s commission rule, and no statement figure', async () => {
    const created = await call('hr', 'POST', '/commissions/rules', {
      name: 'One person', earnerRole: 'technician', scope: 'role', employeeId, type: 'fixed', fixedHalalas: 4_200, base: 'total', trigger: 'paid',
    })
    expect(created.statusCode, created.body).toBe(201)
    ruleId = (created.json() as Row)._id as string
    const read = async (role: RoleId) =>
      ((await call(role, 'GET', '/commissions/rules')).json() as { rows: Row[] }).rows.find((row) => row.name === 'One person')!
    expect((await read('manager')).fixedHalalas).toBeNull()
    expect((await read('accountant')).fixedHalalas).toBe(4_200)
  })
})

describe('a manager cannot write pay', () => {
  const writes = (): [method: 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, body?: unknown][] => [
    ['POST', '/employees', { name: 'Blind Hire', salaryHalalas: 100 }],
    ['PATCH', `/employees/${employeeId}`, { salaryHalalas: 100 }],
    ['POST', '/payroll/lines', { payrollRunId: runId, employeeId, grossHalalas: 1 }],
    ['DELETE', `/payroll/lines/${lineId}`],
    ['POST', `/payroll/runs/${runId}/draft`],
    ['POST', `/payroll/runs/${runId}/post`],
    ['PUT', `/employees/${employeeId}/cost-breakdown`, { version: 0, profile: { nationality: 'saudi' }, lines: [] }],
    ['PATCH', `/commissions/rules/${ruleId}`, { active: false }],
    ['PATCH', `/commissions/rules/${ruleId}`, { base: 'labour' }],
  ]

  /** With the grant, the refusal is the pay rule's own, in both languages. */
  async function refusals(granted = false) {
    for (const [method, url, body] of writes()) {
      const res = await call('manager', method, url, body)
      expect(res.statusCode, `${method} ${url}: ${res.body}`).toBe(403)
      if (granted && (url.endsWith('/cost-breakdown') || url.startsWith('/commissions'))) expect(res.body).toMatch(/[\u0600-\u06ff]/)
    }
  }

  it('is refused with the shipped grants', () => refusals())

  it('is still refused when the organization grants the manager the whole hr module', async () => {
    const cell = ulid()
    const asSystem = <T,>(work: Parameters<typeof withTenant<T>>[2]) =>
      withTenant(h.handle.db, systemPrincipal(SEED.orgId, principalId('hr')), work)
    await asSystem((tx) =>
      tx.insert(rbacMatrix).values({
        id: cell, orgId: SEED.orgId, branchId: null, module: 'hr', role: 'manager', actions: 'vcedax', updatedBy: principalId('hr'),
      }),
    )
    invalidatePermissionMatrix(SEED.orgId)
    try {
      await refusals(true)
    } finally {
      await asSystem((tx) => tx.delete(rbacMatrix).where(eq(rbacMatrix.id, cell)))
      invalidatePermissionMatrix(SEED.orgId)
    }
  })
})
