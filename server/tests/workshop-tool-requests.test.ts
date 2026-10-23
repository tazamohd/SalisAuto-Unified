/** GL-10 — the tool register finished: request-and-approve before a checkout,
 *  expected return dates and the late list, service intervals and reminders.
 *
 *  What this file proves, over the real database:
 *
 *    - a technician (`inventory:v`, no more) can file a request, and cannot
 *      decide one; owner / manager / parts decide it with the `a` letter
 *    - a pending request cannot be walked around by a direct checkout of the
 *      same tool to the same technician
 *    - an approved request is fulfilled by the checkout that honours it, and
 *      carries its return date onto the tool and onto the log row
 *    - the late list names the overdue loan and not the open-ended one — the
 *      day arithmetic itself is `app/tests/tool-rules.test.ts`, which runs
 *      without a database
 *    - a service moves `last_serviced_on` and `maintenance_due` and nothing
 *      else does; `calibration_due` is left alone
 *    - another tenant's request id is 404, never 403
 *
 *  Dates are written relative to the organization's own calendar day, read
 *  back from `GET /workshop-tools/late-returns`, so the file cannot drift when
 *  it is run in a different zone from the one the org is configured in.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

type Opts = { orgId?: string; branchId?: string | null; sub?: string }

const tokenFor = (role: RoleId, opts: Opts = {}) => {
  const branchId =
    opts.branchId !== undefined ? opts.branchId : opts.orgId === SEED.otherOrgId ? SEED.otherBranchId : SEED.mainBranchId
  return harness.token(role, { ...opts, branchId })
}

async function call(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, payload?: object) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}` },
    ...(payload ? { payload } : {}),
  })
}

const asPlatform = <T>(fn: Parameters<typeof withAuthPlane<T>>[1]) => withAuthPlane(harness.handle.db, fn)

/** A technician row in `orgId`, created if the seed has none. */
async function aTechnicianId(orgId: string = SEED.orgId): Promise<string> {
  const rows = (await asPlatform((tx) =>
    tx.execute(sql`select id from technicians where org_id = ${orgId} and deleted_at is null order by id limit 1`),
  )) as unknown as { id: string }[]
  if (rows[0]) return rows[0].id
  const id = ulid()
  await asPlatform((tx) =>
    tx.execute(sql`insert into technicians (id, org_id, name) values (${id}, ${orgId}, 'Fixture Technician')`),
  )
  return id
}

/** The organization's own calendar day, as the routes decide it. */
async function orgToday(bearer: string): Promise<string> {
  const response = await call('GET', '/workshop-tools/late-returns', bearer)
  expect(response.statusCode, response.body).toBe(200)
  return (response.json() as { asOf: string }).asOf
}

function shiftDays(isoDate: string, days: number): string {
  const moved = new Date(`${isoDate}T00:00:00Z`)
  moved.setUTCDate(moved.getUTCDate() + days)
  return moved.toISOString().slice(0, 10)
}

async function aTool(name: string, body: Record<string, unknown> = {}): Promise<{ id: string; code: string }> {
  const parts = await tokenFor('parts')
  const created = await call('POST', '/workshop-tools', parts, { name, category: 'hand', ...body })
  expect(created.statusCode, created.body).toBe(201)
  const row = created.json() as { _id: string; code: string }
  return { id: row._id, code: row.code }
}

interface RequestRow {
  _id: string
  status: string
  toolCode: string
  technicianId: string
  expectedReturnOn: string
  decidedAt: string | null
  decidedBy: string | null
  decisionNote: string | null
  checkoutId: string | null
}

describe('Tool requests — ask, decide, then check out', () => {
  it('lets a technician ask with view only, and refuses them the decision', async () => {
    const tech = await tokenFor('technician', { sub: SEED.techUserId })
    const techId = await aTechnicianId()
    const tool = await aTool('Impact gun 1/2"')
    const today = await orgToday(tech)

    const asked = await call('POST', `/workshop-tools/${tool.id}/requests`, tech, {
      technicianId: techId,
      expectedReturnOn: shiftDays(today, 2),
      reason: 'Suspension job on bay 2',
    })
    expect(asked.statusCode, asked.body).toBe(200)
    const row = asked.json() as RequestRow
    expect(row.status).toBe('pending')
    expect(row.decidedAt).toBeNull()

    /* The asker is not the decider: a technician holds no `a` on inventory. */
    expect((await call('POST', `/workshop-tool-requests/${row._id}/approve`, tech, {})).statusCode).toBe(403)
    expect((await call('POST', `/workshop-tool-requests/${row._id}/reject`, tech, {})).statusCode).toBe(403)
    /* But they may withdraw their own. */
    const withdrawn = await call('POST', `/workshop-tool-requests/${row._id}/cancel`, tech, {})
    expect(withdrawn.statusCode, withdrawn.body).toBe(200)
    expect((withdrawn.json() as RequestRow).status).toBe('cancelled')
    /* And a decided request cannot be decided twice. */
    expect((await call('POST', `/workshop-tool-requests/${row._id}/cancel`, tech, {})).statusCode).toBe(409)
  })

  it('refuses a second live ask for the same tool, a past return date and a retired tool', async () => {
    const tech = await tokenFor('technician', { sub: SEED.techUserId })
    const owner = await tokenFor('owner')
    const techId = await aTechnicianId()
    const tool = await aTool('Bearing press')
    const today = await orgToday(owner)

    const first = await call('POST', `/workshop-tools/${tool.id}/requests`, tech, {
      technicianId: techId,
      expectedReturnOn: shiftDays(today, 1),
    })
    expect(first.statusCode, first.body).toBe(200)
    expect(
      (await call('POST', `/workshop-tools/${tool.id}/requests`, tech, {
        technicianId: techId,
        expectedReturnOn: shiftDays(today, 3),
      })).statusCode,
    ).toBe(409)

    expect(
      (await call('POST', `/workshop-tools/${tool.id}/requests`, tech, {
        technicianId: techId,
        expectedReturnOn: shiftDays(today, -1),
      })).statusCode,
    ).toBe(422)
    /* Strict schema: a key the contract does not name is refused, not stripped. */
    expect(
      (await call('POST', `/workshop-tools/${tool.id}/requests`, tech, {
        technicianId: techId,
        expectedReturnOn: shiftDays(today, 1),
        status: 'approved',
      })).statusCode,
    ).toBe(400)

    const retired = await aTool('Retired puller', { status: 'retired' })
    expect(
      (await call('POST', `/workshop-tools/${retired.id}/requests`, tech, {
        technicianId: techId,
        expectedReturnOn: shiftDays(today, 1),
      })).statusCode,
    ).toBe(409)
  })

  it('will not let a direct checkout walk around an undecided request', async () => {
    const tech = await tokenFor('technician', { sub: SEED.techUserId })
    const parts = await tokenFor('parts')
    const techId = await aTechnicianId()
    const tool = await aTool('Spring compressor')
    const today = await orgToday(parts)

    const asked = await call('POST', `/workshop-tools/${tool.id}/requests`, tech, {
      technicianId: techId,
      expectedReturnOn: shiftDays(today, 2),
    })
    expect(asked.statusCode, asked.body).toBe(200)
    const req = asked.json() as RequestRow

    const bypass = await call('POST', `/workshop-tools/${tool.id}/checkout`, parts, { technicianId: techId })
    expect(bypass.statusCode, bypass.body).toBe(409)

    /* Decide it, and the checkout that honours it fulfils the request. */
    const approved = await call('POST', `/workshop-tool-requests/${req._id}/approve`, parts, { decisionNote: 'Yours till Thursday' })
    expect(approved.statusCode, approved.body).toBe(200)
    expect((approved.json() as RequestRow).decidedAt).not.toBeNull()
    expect((approved.json() as RequestRow).decidedBy).toBeTruthy()

    const out = await call('POST', `/workshop-tools/${tool.id}/checkout`, parts, {
      technicianId: techId,
      requestId: req._id,
    })
    expect(out.statusCode, out.body).toBe(200)
    expect(out.json().status).toBe('checked_out')
    /* The request's date became the loan's promise. */
    expect(out.json().expectedReturnOn).toBe(shiftDays(today, 2))

    const read = await call('GET', `/workshop-tool-requests/${req._id}`, parts)
    expect(read.statusCode, read.body).toBe(200)
    const fulfilled = read.json() as RequestRow
    expect(fulfilled.status).toBe('fulfilled')
    expect(fulfilled.checkoutId).toBeTruthy()

    const log = await call('GET', `/workshop-tool-checkouts?filter[toolId]=${tool.id}&sort=recordedAt:asc`, parts)
    const entries = (log.json() as { rows: { action: string; requestId: string | null; expectedReturnOn: string | null }[] }).rows
    expect(entries).toHaveLength(1)
    expect(entries[0]?.requestId).toBe(req._id)
    expect(entries[0]?.expectedReturnOn).toBe(shiftDays(today, 2))

    /* A return clears the promise and copies it onto the return row. */
    const back = await call('POST', `/workshop-tools/${tool.id}/return`, parts, {})
    expect(back.statusCode, back.body).toBe(200)
    expect(back.json().expectedReturnOn).toBeNull()
    const after = (await call('GET', `/workshop-tool-checkouts?filter[toolId]=${tool.id}&sort=recordedAt:asc`, parts)).json() as {
      rows: { action: string; expectedReturnOn: string | null }[]
    }
    expect(after.rows.map((e) => e.action)).toEqual(['checkout', 'return'])
    expect(after.rows[1]?.expectedReturnOn).toBe(shiftDays(today, 2))
  })

  it('refuses a request that belongs to another tool or another technician, and 404s another tenant', async () => {
    const tech = await tokenFor('technician', { sub: SEED.techUserId })
    const parts = await tokenFor('parts')
    const techId = await aTechnicianId()
    const one = await aTool('Dial gauge')
    const other = await aTool('Feeler gauges')
    const today = await orgToday(parts)

    const asked = await call('POST', `/workshop-tools/${one.id}/requests`, tech, {
      technicianId: techId,
      expectedReturnOn: shiftDays(today, 1),
    })
    const req = asked.json() as RequestRow
    expect((await call('POST', `/workshop-tool-requests/${req._id}/approve`, parts, {})).statusCode).toBe(200)

    /* Right request, wrong tool. */
    expect(
      (await call('POST', `/workshop-tools/${other.id}/checkout`, parts, { technicianId: techId, requestId: req._id })).statusCode,
    ).toBe(422)
    /* Unknown request id. */
    expect(
      (await call('POST', `/workshop-tools/${one.id}/checkout`, parts, { technicianId: techId, requestId: ulid() })).statusCode,
    ).toBe(404)

    const foreign = await tokenFor('owner', { orgId: SEED.otherOrgId })
    expect((await call('GET', `/workshop-tool-requests/${req._id}`, foreign)).statusCode).toBe(404)
    expect((await call('POST', `/workshop-tool-requests/${req._id}/approve`, foreign, {})).statusCode).toBe(404)
  })

  it('refuses a generic write to a request: the collection is read-only', async () => {
    const owner = await tokenFor('owner')
    const tech = await tokenFor('technician', { sub: SEED.techUserId })
    const techId = await aTechnicianId()
    const tool = await aTool('Torque angle gauge')
    const today = await orgToday(owner)
    const asked = await call('POST', `/workshop-tools/${tool.id}/requests`, tech, {
      technicianId: techId,
      expectedReturnOn: shiftDays(today, 1),
    })
    const req = asked.json() as RequestRow
    expect((await call('PATCH', `/workshop-tool-requests/${req._id}`, owner, { status: 'approved' })).statusCode).toBe(404)
    expect((await call('POST', '/workshop-tool-requests', owner, { toolId: tool.id })).statusCode).toBe(404)
  })
})

describe('Late returns and service reminders', () => {
  it('lists the overdue loan and leaves the open-ended one out', async () => {
    const parts = await tokenFor('parts')
    const techId = await aTechnicianId()
    const today = await orgToday(parts)

    const overdue = await aTool('Brake lathe arbor')
    const openEnded = await aTool('Tyre bar')
    const onTime = await aTool('Trim removal set')

    /* Out now, promised back in two days — the route refuses a date that has
     * already passed, because a loan becomes late by the passage of time and
     * one born late is a typo. The passage of time is then manufactured at the
     * database, under the platform plane, which is the only honest way to have
     * an overdue loan inside one test run. */
    expect(
      (await call('POST', `/workshop-tools/${overdue.id}/checkout`, parts, {
        technicianId: techId,
        expectedReturnOn: shiftDays(today, 2),
      })).statusCode,
    ).toBe(200)
    const pastDate = await aTool('Pry bar')
    expect(
      (await call('POST', `/workshop-tools/${pastDate.id}/checkout`, parts, {
        technicianId: techId,
        expectedReturnOn: shiftDays(today, -1),
      })).statusCode,
    ).toBe(422)
    await asPlatform((tx) =>
      tx.execute(
        sql`update workshop_tools set expected_return_on = ${shiftDays(today, -2)} where id = ${overdue.id}`,
      ),
    )
    expect((await call('POST', `/workshop-tools/${openEnded.id}/checkout`, parts, { technicianId: techId })).statusCode).toBe(200)
    expect(
      (await call('POST', `/workshop-tools/${onTime.id}/checkout`, parts, {
        technicianId: techId,
        expectedReturnOn: shiftDays(today, 5),
      })).statusCode,
    ).toBe(200)

    const list = await call('GET', '/workshop-tools/late-returns', parts)
    expect(list.statusCode, list.body).toBe(200)
    const payload = list.json() as {
      asOf: string
      rows: { code: string; daysLate: number; severity: string; holderTechnicianId: string }[]
    }
    const codes = payload.rows.map((r) => r.code)
    expect(codes).toContain(overdue.code)
    expect(codes).not.toContain(openEnded.code)
    expect(codes).not.toContain(onTime.code)
    const row = payload.rows.find((r) => r.code === overdue.code)
    expect(row?.daysLate).toBe(2)
    expect(row?.severity).toBe('warning')
    expect(row?.holderTechnicianId).toBe(techId)

    const summary = (await call('GET', '/workshop-tools/summary', parts)).json() as {
      loans: { onLoan: number; late: number; dueToday: number; openEnded: number }
    }
    expect(summary.loans.late).toBeGreaterThanOrEqual(1)
    expect(summary.loans.openEnded).toBeGreaterThanOrEqual(1)
    expect(summary.loans.onLoan).toBeGreaterThanOrEqual(3)
  })

  it('records a service, moves the due date by the interval, and leaves calibration alone', async () => {
    const parts = await tokenFor('parts')
    const today = await orgToday(parts)
    const tool = await aTool('Air compressor', { maintenanceIntervalDays: 90, calibrationDue: shiftDays(today, 10) })

    const serviced = await call('POST', `/workshop-tools/${tool.id}/service`, parts, { servicedOn: today, note: 'Oil and filter' })
    expect(serviced.statusCode, serviced.body).toBe(200)
    const row = serviced.json() as { lastServicedOn: string; maintenanceDue: string; calibrationDue: string }
    expect(row.lastServicedOn).toBe(today)
    expect(row.maintenanceDue).toBe(shiftDays(today, 90))
    expect(row.calibrationDue).toBe(shiftDays(today, 10))

    /* A future service, and a service with no schedule to count from, are refused. */
    expect((await call('POST', `/workshop-tools/${tool.id}/service`, parts, { servicedOn: shiftDays(today, 1) })).statusCode).toBe(422)
    const untracked = await aTool('Trolley jack')
    expect((await call('POST', `/workshop-tools/${untracked.id}/service`, parts, {})).statusCode).toBe(422)

    /* A booked next visit wins over the arithmetic. */
    const booked = await call('POST', `/workshop-tools/${tool.id}/service`, parts, {
      servicedOn: today,
      nextDueOn: shiftDays(today, 40),
    })
    expect(booked.statusCode, booked.body).toBe(200)
    expect((booked.json() as { maintenanceDue: string }).maintenanceDue).toBe(shiftDays(today, 40))

    /* And nothing but the service route moves either column. */
    expect((await call('PATCH', `/workshop-tools/${tool.id}`, parts, { maintenanceDue: today })).statusCode).toBe(400)
    expect((await call('PATCH', `/workshop-tools/${tool.id}`, parts, { lastServicedOn: today })).statusCode).toBe(400)
  })

  it('reminds on an overdue service and on one never performed, and never on a retired tool', async () => {
    const parts = await tokenFor('parts')
    const today = await orgToday(parts)

    const due = await aTool('Wheel balancer', { maintenanceIntervalDays: 30 })
    expect(
      (await call('POST', `/workshop-tools/${due.id}/service`, parts, { servicedOn: shiftDays(today, -45) })).statusCode,
    ).toBe(200)
    const never = await aTool('Parts washer', { maintenanceIntervalDays: 180 })
    const retired = await aTool('Old grinder', { maintenanceIntervalDays: 30, status: 'retired' })

    const list = await call('GET', '/workshop-tools/maintenance-due', parts)
    expect(list.statusCode, list.body).toBe(200)
    const payload = list.json() as {
      windowDays: number
      rows: { toolCode: string; standing: string; daysLeft: number | null }[]
    }
    expect(payload.windowDays).toBe(30)
    const byCode = new Map(payload.rows.map((r) => [r.toolCode, r]))
    expect(byCode.get(due.code)?.standing).toBe('overdue')
    expect(byCode.get(due.code)?.daysLeft).toBe(-15)
    expect(byCode.get(never.code)?.standing).toBe('never_serviced')
    expect(byCode.has(retired.code)).toBe(false)

    const summary = (await call('GET', '/workshop-tools/summary', parts)).json() as {
      maintenance: { overdue: number; neverServiced: number; windowDays: number }
    }
    expect(summary.maintenance.overdue).toBeGreaterThanOrEqual(1)
    expect(summary.maintenance.neverServiced).toBeGreaterThanOrEqual(1)
    expect(summary.maintenance.windowDays).toBe(30)
  })

  it('refuses both lists to a role without the module, and 404s nothing to another tenant', async () => {
    const frontdesk = await tokenFor('frontdesk')
    expect((await call('GET', '/workshop-tools/late-returns', frontdesk)).statusCode).toBe(403)
    expect((await call('GET', '/workshop-tools/maintenance-due', frontdesk)).statusCode).toBe(403)

    /* Another tenant sees its own (empty) register, not ours. */
    const foreign = await tokenFor('owner', { orgId: SEED.otherOrgId })
    const theirs = await call('GET', '/workshop-tools/late-returns', foreign)
    expect(theirs.statusCode, theirs.body).toBe(200)
    expect((theirs.json() as { rows: unknown[] }).rows).toEqual([])
  })
})
