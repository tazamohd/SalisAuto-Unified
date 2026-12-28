/** Who may post a payroll run, how much, and for which month.
 *
 *  Posting commits the month's pay to the ledger and cannot be undone, so it is
 *  an approval: `hr:a`, within the caller's ceiling, by someone who neither
 *  created the run nor ever edited it or its lines, for a month that has
 *  started. A refusal leaves the run a draft with nothing in the ledger.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { withTenant, type Principal } from '../src/db/tenant'
import { WRITERS } from '../src/writers/writers'
import { principalId, SEED, startHarness, type Harness } from './harness'
import { client, expectStatus } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>
let admin: ReturnType<typeof postgres>

/** A second person holding the same role as the default one. */
const SECOND = { sub: '01JUSERSECONDPERSONXXXXXXX' }
const POST = '/api/v1/payroll/runs/:id/post'

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
  admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
}, 120_000)

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await harness?.close()
})

let month = 0
/** A past month nothing else uses. */
const nextPeriod = () => `2015-${String(++month).padStart(2, '0')}`

async function run(role: 'hr' | 'owner', grossHalalas = 500_000, extra: Record<string, number> = {}) {
  const created = await api(role).post('/api/v1/payroll/runs', undefined, { period: nextPeriod() })
  expectStatus(created, 201)
  const id = created.body._id as string
  const line = await addLine(role, id, grossHalalas, extra)
  return { id, period: created.body.period as string, lineId: line }
}

async function addLine(role: 'hr' | 'owner', runId: string, grossHalalas: number, extra: Record<string, number> = {}) {
  const line = await api(role).post('/api/v1/payroll/lines', undefined, {
    payrollRunId: runId,
    employeeId: SEED_EMPLOYEE.id,
    grossHalalas,
    allowancesHalalas: 0,
    deductionsHalalas: 0,
    ...extra,
  })
  expectStatus(line, 201)
  return line.body._id as string
}

const SEED_EMPLOYEE = { id: '' }
beforeAll(async () => {
  const [row] = await admin`select id from employees where org_id = ${SEED.orgId} and deleted_at is null order by id limit 1`
  SEED_EMPLOYEE.id = row!.id as string
})

const statusOf = async (id: string) => (await admin`select status from payroll_runs where id = ${id}`)[0]!.status
const entriesOf = async (id: string) =>
  Number((await admin`select count(*)::int as n from journal_entries where source_id = ${id}`)[0]!.n)

async function refused(id: string, reply: { status: number; body: any; text: string }, status: number) {
  expect(reply.status, reply.text).toBe(status)
  expect(await statusOf(id)).toBe('draft')
  expect(await entriesOf(id)).toBe(0)
}

describe('who may post a payroll run', () => {
  it('lets a second approver post what someone else prepared, exactly once', async () => {
    const { id } = await run('hr')
    expectStatus(await api('owner').post(POST, { id }), 200)
    const again = await api('owner').post(POST, { id })
    expect(again.status).toBe(409)
    expect(await entriesOf(id)).toBe(1)
  })

  it('refuses to delete a run that was posted after the delete read it as a draft', async () => {
    const { id } = await run('hr')
    expectStatus(await api('owner').post(POST, { id }), 200)
    const principal = { userId: principalId('hr'), orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'hr', scope: 'org' } as Principal
    const stale = { id, status: 'draft' }
    await expect(
      withTenant(harness.handle.db, principal, (tx) => WRITERS.payrollRuns!.beforeDelete!({ tx, principal } as never, stale)),
    ).rejects.toMatchObject({ code: 'conflict' })
  })

  it('refuses the person who created it, the owner included, in both languages', async () => {
    const { id } = await run('owner')
    const reply = await api('owner').post(POST, { id })
    await refused(id, reply, 403)
    expect(reply.text).toMatch(/[\u0600-\u06ff]/)
  })

  it('refuses someone who only edited a line, even after another person edited it again', async () => {
    const { id, lineId } = await run('hr')
    expectStatus(await api('owner').patch('/api/v1/payroll/lines/:id', { id: lineId }, { grossHalalas: 510_000 }), 200)
    expectStatus(await api('hr').patch('/api/v1/payroll/lines/:id', { id: lineId }, { grossHalalas: 520_000 }), 200)
    await refused(id, await api('owner').post(POST, { id }), 403)
    expectStatus(await api('owner', SECOND).post(POST, { id }), 200)
  })

  it('refuses someone who added a line and removed it again', async () => {
    const { id } = await run('hr')
    const extra = await addLine('owner', id, 100_000)
    const removed = await api('owner').delete('/api/v1/payroll/lines/:id', { id: extra })
    expect([200, 204]).toContain(removed.status)
    await refused(id, await api('owner').post(POST, { id }), 403)
  })

  it('refuses a role with no approve grant on payroll', async () => {
    const { id } = await run('hr')
    await refused(id, await api('accountant').post(POST, { id }), 403)
    await refused(id, await api('manager').post(POST, { id }), 403)
  })
})

describe('the approval limit', () => {
  it('holds HR to its ceiling by what the month costs, not by the net after deductions', async () => {
    /* SAR 15,000 is HR's limit: 16,000 gross less 2,000 is a net under it. */
    const over = await run('hr', 1_600_000, { deductionsHalalas: 200_000 })
    await refused(over.id, await api('hr', SECOND).post(POST, { id: over.id }), 403)
    expectStatus(await api('owner').post(POST, { id: over.id }), 200)

    const within = await run('hr', 1_500_000)
    expectStatus(await api('hr', SECOND).post(POST, { id: within.id }), 200)
  })
})

describe('a month that has not started', () => {
  it('is refused when the run is created and when a draft is moved to it', async () => {
    const created = await api('hr').post('/api/v1/payroll/runs', undefined, { period: '2099-01' })
    expect(created.status, created.text).toBe(422)
    expect(created.text).toMatch(/[\u0600-\u06ff]/)
    const { id } = await run('hr')
    const moved = await api('hr').patch('/api/v1/payroll/runs/:id', { id }, { period: '2099-01' })
    expect(moved.status, moved.text).toBe(422)
  })

  it('is refused at posting for a run that already carries one', async () => {
    const { id } = await run('hr')
    await admin`update payroll_runs set period = '2099-02' where id = ${id}`
    await refused(id, await api('owner').post(POST, { id }), 422)
  })
})
