/** The compliance registers (BLK-013 wave 2, pack AF) — obligations,
 *  nonconformities (CAPA), waste disposals, safety incidents, equipment
 *  calibration and contracts.
 *
 *  What is worth proving, register by register:
 *    - the lifecycle is the transition table, server-side: an illegal move is
 *      a 422 whatever the client sends, a create cannot skip to a later state,
 *      and the transition timestamps are the server's, never the caller's;
 *    - every derived figure ("overdue", "next due", "expiring", "lapsed",
 *      "days since the last incident") follows from recorded dates and today,
 *      and an unconfigured organization value (D-070, D-071) yields no figure
 *      rather than a guessed one;
 *    - another organization's rows are 404, never 403, and roles the matrix
 *      does not grant are 403;
 *    - branch-scoped roles are narrowed to their own branch by RLS.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { RoleId } from '@salis/contract'
import { addDays, todayIso } from '../src/modules/compliance-reports/compliance-reports.derive'
import { startHarness, SEED, type Harness, type TokenOverrides } from './harness'

let h: Harness
const TODAY = todayIso()

type Json = Record<string, unknown>

async function tok(role: RoleId, overrides: Partial<TokenOverrides> = {}) {
  return h.token(role, overrides)
}

async function otherOrgOwner() {
  return h.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
}

function call(method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, bearer: string, body?: unknown) {
  return h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

async function create(path: string, bearer: string, body: Json): Promise<Json> {
  const res = await call('POST', path, bearer, body)
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as Json
}

async function patch(path: string, id: unknown, bearer: string, body: Json) {
  return call('PATCH', `${path}/${String(id)}`, bearer, body)
}

beforeAll(async () => {
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

/* ================================================================ obligations */

describe('compliance obligations', () => {
  const PATH = '/compliance/obligations'

  it('starts every obligation open, whatever the body claims, and never takes metAt', async () => {
    const owner = await tok('owner')
    const row = await create(PATH, owner, {
      title: 'Civil Defense safety certificate',
      regulator: 'Civil Defense',
      dueDate: addDays(TODAY, 30),
      status: 'met',
      metAt: '2020-01-01T00:00:00Z',
    })
    expect(row.status).toBe('open')
    expect(row.metAt).toBeNull()
    expect(String(row.code)).toMatch(/^CMP-[0-9A-Z]{6}$/)
    expect(row.overdue).toBe(false)
  })

  it('derives overdue from the due date, and clears it once the duty is met', async () => {
    const owner = await tok('owner')
    const row = await create(PATH, owner, {
      title: 'Municipal licence renewal',
      regulator: 'MOMRAH',
      dueDate: addDays(TODAY, -1),
    })
    expect(row.overdue).toBe(true)

    const dueToday = await create(PATH, owner, { title: 'Due today', regulator: 'ZATCA', dueDate: TODAY })
    expect(dueToday.overdue).toBe(false)
    const undated = await create(PATH, owner, { title: 'Standing duty', regulator: 'ISO 9001' })
    expect(undated.overdue).toBe(false)

    const met = await patch(PATH, row._id, owner, { status: 'met', evidenceNote: 'Licence 44/1447' })
    expect(met.statusCode, met.body).toBe(200)
    const body = met.json() as Json
    expect(body.overdue).toBe(false)
    expect(typeof body.metAt).toBe('string')
  })

  it('enforces the transition table: met cannot jump to waived, and reopening clears metAt', async () => {
    const owner = await tok('owner')
    const row = await create(PATH, owner, { title: 'Fire drill record', regulator: 'Civil Defense' })
    expect((await patch(PATH, row._id, owner, { status: 'in_progress' })).statusCode).toBe(200)
    expect((await patch(PATH, row._id, owner, { status: 'met' })).statusCode).toBe(200)

    const illegal = await patch(PATH, row._id, owner, { status: 'waived' })
    expect(illegal.statusCode).toBe(422)
    expect((illegal.json() as { error: { code: string } }).error.code).toBe('rule_violated')

    const reopened = await patch(PATH, row._id, owner, { status: 'open' })
    expect(reopened.statusCode).toBe(200)
    expect((reopened.json() as Json).metAt).toBeNull()
  })

  it('refuses "overdue" as a stored status', async () => {
    const owner = await tok('owner')
    const row = await create(PATH, owner, { title: 'Waste permit', regulator: 'NCEC' })
    const res = await patch(PATH, row._id, owner, { status: 'overdue' })
    expect(res.statusCode).toBe(400)
  })

  it('counts over every obligation on the server', async () => {
    const res = await call('GET', '/compliance/summary', await tok('owner'))
    expect(res.statusCode, res.body).toBe(200)
    const { obligations } = res.json() as { obligations: Record<string, number> }
    /* The overdue MOMRAH duty was met, so nothing created above is overdue
     * except via a past date still open — none is. */
    expect(obligations.overdue).toBe(0)
    expect(obligations.total).toBeGreaterThanOrEqual(6)
    expect(obligations.met).toBe(1)

    const owner = await tok('owner')
    await create(PATH, owner, { title: 'Late filing', regulator: 'GOSI', dueDate: addDays(TODAY, -5) })
    const again = (await call('GET', '/compliance/summary', owner)).json() as {
      obligations: Record<string, number>
    }
    expect(again.obligations.overdue).toBe(1)
  })

  it("keeps another organization's obligation out of reach: 404, never 403", async () => {
    const foreign = await create(PATH, await otherOrgOwner(), { title: 'Neighbour duty', regulator: 'MOMRAH' })
    const owner = await tok('owner')
    expect((await call('GET', `${PATH}/${String(foreign._id)}`, owner)).statusCode).toBe(404)
    expect((await patch(PATH, foreign._id, owner, { status: 'met' })).statusCode).toBe(404)
    const list = (await call('GET', `${PATH}?pageSize=200`, owner)).json() as { rows: Json[] }
    expect(list.rows.some((r) => r._id === foreign._id)).toBe(false)
  })

  it('refuses the roles the matrix does not grant', async () => {
    for (const role of ['technician', 'qc', 'hr', 'accountant', 'advisor', 'supplier', 'customer'] as RoleId[]) {
      const bearer = await tok(role)
      expect((await call('GET', PATH, bearer)).statusCode, role).toBe(403)
      expect((await call('GET', '/compliance/summary', bearer)).statusCode, role).toBe(403)
    }
    const manager = await tok('manager')
    expect((await call('POST', PATH, manager, { title: 'Branch duty', regulator: 'MOMRAH' })).statusCode).toBe(201)
  })

  it("narrows a branch manager to their own branch's obligations", async () => {
    const second = await tok('manager', { branchId: SEED.secondBranchId })
    const theirs = await create(PATH, second, { title: 'Second branch permit', regulator: 'MOMRAH' })
    const main = await tok('manager')
    expect((await call('GET', `${PATH}/${String(theirs._id)}`, main)).statusCode).toBe(404)
    expect((await call('GET', `${PATH}/${String(theirs._id)}`, await tok('owner'))).statusCode).toBe(200)
  })
})

/* ============================================================ nonconformities */

describe('nonconformities (CAPA)', () => {
  const PATH = '/quality/nonconformities'

  it('is raised by QC, names who raised it, and links a real job card by its code', async () => {
    const qc = await tok('qc', { name: 'Huda QC' })
    const jobs = (await call('GET', '/jobs?pageSize=1', await tok('owner'))).json() as { rows: Json[] }
    const code = String(jobs.rows[0]?.id ?? jobs.rows[0]?.code)
    const row = await create(PATH, qc, {
      title: 'Wheel nuts under-torqued',
      severity: 'major',
      source: 'qc_inspection',
      jobCardCode: code,
    })
    expect(row.status).toBe('raised')
    expect(row.raisedByName).toBe('Huda QC')
    expect(row.jobCardCode).toBe(code)
    expect(typeof row.jobCardId).toBe('string')

    const unknown = await call('POST', PATH, qc, { title: 'Ghost job', jobCardCode: 'NOPE0000' })
    expect(unknown.statusCode).toBe(404)
  })

  it('walks the CAPA loop only as the table allows, with verification dated by the server', async () => {
    const qc = await tok('qc')
    const row = await create(PATH, qc, { title: 'Wrong oil grade used', severity: 'minor' })

    expect((await patch(PATH, row._id, qc, { status: 'action' })).statusCode).toBe(422)
    expect((await patch(PATH, row._id, qc, { status: 'investigating' })).statusCode).toBe(200)
    /* No corrective action recorded yet. */
    expect((await patch(PATH, row._id, qc, { status: 'action' })).statusCode).toBe(422)
    expect(
      (await patch(PATH, row._id, qc, { status: 'action', correctiveAction: 'Label the oil bins' })).statusCode,
    ).toBe(200)
    /* No root cause recorded yet. */
    expect((await patch(PATH, row._id, qc, { status: 'verified' })).statusCode).toBe(422)
    const verified = await patch(PATH, row._id, qc, { status: 'verified', rootCause: 'Unlabelled bins' })
    expect(verified.statusCode, verified.body).toBe(200)
    const v = verified.json() as Json
    expect(typeof v.verifiedAt).toBe('string')
    expect(typeof v.verifiedBy).toBe('string')

    const closed = await patch(PATH, row._id, qc, { status: 'closed' })
    expect(closed.statusCode).toBe(200)
    expect(typeof (closed.json() as Json).closedAt).toBe('string')
    /* Closed is final. */
    expect((await patch(PATH, row._id, qc, { status: 'action' })).statusCode).toBe(422)
  })

  it('derives an overdue action and counts the register on the server', async () => {
    const qc = await tok('qc')
    const late = await create(PATH, qc, { title: 'Late action', actionDueDate: addDays(TODAY, -2) })
    expect(late.overdue).toBe(true)
    const res = await call('GET', '/quality/summary', qc)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as { nonconformities: Record<string, number>; complianceScoreTracked: boolean }
    expect(body.nonconformities.overdue).toBe(1)
    expect(body.nonconformities.closedThisMonth).toBe(1)
    expect(body.complianceScoreTracked).toBe(false)
  })

  it('refuses roles without quality, and hides another organization', async () => {
    for (const role of ['technician', 'hr', 'accountant', 'advisor', 'supplier', 'customer'] as RoleId[]) {
      expect((await call('GET', PATH, await tok(role))).statusCode, role).toBe(403)
    }
    const foreign = await create(PATH, await otherOrgOwner(), { title: 'Neighbour NC' })
    expect((await call('GET', `${PATH}/${String(foreign._id)}`, await tok('qc'))).statusCode).toBe(404)
  })
})

/* ================================================================ waste */

describe('waste disposals', () => {
  const PATH = '/environment/waste-disposals'

  it('needs a collection date to be collected and a manifest to be confirmed', async () => {
    const manager = await tok('manager')
    const row = await create(PATH, manager, {
      wasteType: 'used_oil',
      quantity: 400,
      unit: 'litre',
      method: 'recycled',
      carrierName: 'Gulf Oil Recovery',
      costHalalas: 35_000,
    })
    expect(row.status).toBe('pending_collection')

    expect((await patch(PATH, row._id, manager, { status: 'confirmed' })).statusCode).toBe(422)
    expect((await patch(PATH, row._id, manager, { status: 'collected' })).statusCode).toBe(422)
    expect(
      (await patch(PATH, row._id, manager, { status: 'collected', collectedOn: TODAY })).statusCode,
    ).toBe(200)
    expect((await patch(PATH, row._id, manager, { status: 'confirmed' })).statusCode).toBe(422)
    const confirmed = await patch(PATH, row._id, manager, { status: 'confirmed', manifestRef: 'MNF-2026-118' })
    expect(confirmed.statusCode, confirmed.body).toBe(200)
    expect(typeof (confirmed.json() as Json).confirmedAt).toBe('string')
  })

  it('refuses a collection date in the future', async () => {
    const res = await call('POST', PATH, await tok('manager'), {
      wasteType: 'tyres',
      quantity: 10,
      unit: 'piece',
      method: 'recovered',
      carrierName: 'Tyre Co',
      collectedOn: addDays(TODAY, 3),
    })
    expect(res.statusCode).toBe(422)
  })

  it('sums this month within one unit only, and compares against the permit only once configured', async () => {
    const manager = await tok('manager')
    const kg = await create(PATH, manager, {
      wasteType: 'used_oil',
      quantity: 50,
      unit: 'kg',
      method: 'treated',
      carrierName: 'Gulf Oil Recovery',
      costHalalas: 5_000,
    })
    expect((await patch(PATH, kg._id, manager, { status: 'collected', collectedOn: TODAY })).statusCode).toBe(200)
    /* Pending: not counted as disposed of. */
    await create(PATH, manager, {
      wasteType: 'batteries',
      quantity: 12,
      unit: 'piece',
      method: 'recycled',
      carrierName: 'Battery Recyclers',
    })

    const owner = await tok('owner')
    const res = await call('GET', '/compliance/summary', owner)
    expect(res.statusCode, res.body).toBe(200)
    const { waste } = res.json() as {
      waste: {
        costThisMonthHalalas: number
        thisMonth: Array<{ wasteType: string; unit: string; quantity: number; recycledQuantity: number; limit: number | null; overLimit: boolean | null }>
        limits: { configured: boolean; decision: string }
        pendingCollection: number
      }
    }
    expect(waste.costThisMonthHalalas).toBe(40_000)
    expect(waste.pendingCollection).toBe(1)
    const litres = waste.thisMonth.find((r) => r.wasteType === 'used_oil' && r.unit === 'litre')
    const kilos = waste.thisMonth.find((r) => r.wasteType === 'used_oil' && r.unit === 'kg')
    expect(litres).toMatchObject({ quantity: 400, recycledQuantity: 400, limit: null, overLimit: null })
    expect(kilos).toMatchObject({ quantity: 50, recycledQuantity: 0 })
    expect(waste.limits).toEqual({ configured: false, decision: 'D-071' })

    const set = await call('PUT', '/org-decisions/environment.monthlyWasteLimits', owner, {
      value: [{ wasteType: 'used_oil', unit: 'litre', maxQuantity: 300 }],
    })
    expect(set.statusCode, set.body).toBe(200)
    const after = (await call('GET', '/compliance/summary', owner)).json() as {
      waste: {
        thisMonth: Array<{ wasteType: string; unit: string; limit: number | null; overLimit: boolean | null }>
        limits: { configured: boolean }
      }
    }
    expect(after.waste.limits.configured).toBe(true)
    expect(after.waste.thisMonth.find((r) => r.unit === 'litre')).toMatchObject({ limit: 300, overLimit: true })
    expect(after.waste.thisMonth.find((r) => r.unit === 'kg')).toMatchObject({ limit: null, overLimit: null })
  })

  it('refuses qc and the external roles, and hides another organization', async () => {
    for (const role of ['qc', 'technician', 'supplier', 'customer'] as RoleId[]) {
      expect((await call('GET', PATH, await tok(role))).statusCode, role).toBe(403)
    }
    const foreign = await create(PATH, await otherOrgOwner(), {
      wasteType: 'coolant',
      quantity: 20,
      unit: 'litre',
      method: 'treated',
      carrierName: 'Neighbour carrier',
    })
    expect((await call('GET', `${PATH}/${String(foreign._id)}`, await tok('owner'))).statusCode).toBe(404)
  })
})

/* ============================================================ safety */

describe('safety incidents', () => {
  const PATH = '/safety/incidents'

  it('reports no days-since figure while nothing is on record', async () => {
    const res = await call('GET', '/safety/summary', await tok('owner'))
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ total: 0, daysSinceLast: null, lastOccurredAt: null, recordableTracked: false })
  })

  it('records the reporter and the branch from the token, and refuses a future occurrence', async () => {
    const manager = await tok('manager', { name: 'Faisal Manager' })
    const row = await create(PATH, manager, {
      occurredAt: new Date(Date.parse(`${addDays(TODAY, -3)}T09:30:00Z`)).toISOString(),
      location: 'Bay 3',
      severity: 'minor',
      injury: true,
      description: 'Slipped on spilled coolant',
    })
    expect(row.status).toBe('reported')
    expect(row.reportedByName).toBe('Faisal Manager')
    expect(row.branchId).toBe(SEED.mainBranchId)

    const future = await call('POST', PATH, manager, {
      occurredAt: new Date(Date.now() + 86_400_000).toISOString(),
      severity: 'minor',
      description: 'Not yet',
    })
    expect(future.statusCode).toBe(422)

    const summary = (await call('GET', '/safety/summary', manager)).json() as Json
    expect(summary.daysSinceLast).toBe(3)
    expect(summary.open).toBe(1)
  })

  it('enforces reported → investigating → actions → closed', async () => {
    const owner = await tok('owner')
    const row = await create(PATH, owner, {
      occurredAt: new Date().toISOString(),
      severity: 'near_miss',
      description: 'Lift arm slipped, nobody underneath',
    })
    expect((await patch(PATH, row._id, owner, { status: 'closed' })).statusCode).toBe(422)
    expect((await patch(PATH, row._id, owner, { status: 'investigating' })).statusCode).toBe(200)
    expect((await patch(PATH, row._id, owner, { status: 'actions' })).statusCode).toBe(422)
    expect(
      (await patch(PATH, row._id, owner, { status: 'actions', correctiveActions: 'Replace the arm lock' })).statusCode,
    ).toBe(200)
    const closed = await patch(PATH, row._id, owner, { status: 'closed' })
    expect(closed.statusCode).toBe(200)
    expect(typeof (closed.json() as Json).closedAt).toBe('string')
    expect((await patch(PATH, row._id, owner, { status: 'investigating' })).statusCode).toBe(422)
  })

  it('lets HR read the log but not write it, and refuses technicians and external roles', async () => {
    const hr = await tok('hr')
    expect((await call('GET', PATH, hr)).statusCode).toBe(200)
    expect((await call('GET', '/safety/summary', hr)).statusCode).toBe(200)
    expect(
      (await call('POST', PATH, hr, { occurredAt: new Date().toISOString(), severity: 'minor', description: 'x' }))
        .statusCode,
    ).toBe(403)
    for (const role of ['technician', 'qc', 'accountant', 'supplier', 'customer'] as RoleId[]) {
      expect((await call('GET', PATH, await tok(role))).statusCode, role).toBe(403)
    }
  })

  it("narrows a branch manager to their own branch's incidents", async () => {
    const second = await tok('manager', { branchId: SEED.secondBranchId })
    const theirs = await create(PATH, second, {
      occurredAt: new Date().toISOString(),
      severity: 'serious',
      description: 'Burn from exhaust at the second branch',
    })
    expect(theirs.branchId).toBe(SEED.secondBranchId)
    const main = await tok('manager')
    expect((await call('GET', `${PATH}/${String(theirs._id)}`, main)).statusCode).toBe(404)
    const mainList = (await call('GET', `${PATH}?pageSize=200`, main)).json() as { rows: Json[] }
    expect(mainList.rows.every((r) => r.branchId === SEED.mainBranchId || r.branchId === null)).toBe(true)
    const ownerList = (await call('GET', `${PATH}?pageSize=200`, await tok('owner'))).json() as { rows: Json[] }
    expect(ownerList.rows.some((r) => r._id === theirs._id)).toBe(true)

    /* The branch figures are the branch's own. */
    const secondSummary = (await call('GET', '/safety/summary', second)).json() as Json
    expect(secondSummary.total).toBe(1)
  })

  it("keeps another organization's incident out of reach", async () => {
    const foreign = await create(PATH, await otherOrgOwner(), {
      occurredAt: new Date().toISOString(),
      severity: 'minor',
      description: 'Neighbour incident',
    })
    expect((await call('GET', `${PATH}/${String(foreign._id)}`, await tok('owner'))).statusCode).toBe(404)
  })
})

/* ============================================================ calibration */

describe('equipment calibration', () => {
  const EQUIPMENT = '/quality/calibration/equipment'
  const RECORDS = '/quality/calibration/records'

  type Status = {
    dueSoon: { configured: boolean; days: number | null; decision: string }
    counts: Record<string, number>
    rows: Array<{ code: string; state: string; nextDueOn: string | null; lastCalibratedOn: string | null }>
  }

  async function status(bearer: string): Promise<Status> {
    const res = await call('GET', '/quality/calibration/status', bearer)
    expect(res.statusCode, res.body).toBe(200)
    return res.json() as Status
  }

  it('derives each tool’s next due date from its own recorded interval, never a default', async () => {
    const qc = await tok('qc')
    const wrench = await create(EQUIPMENT, qc, { code: 'TW-01', name: 'Torque wrench 40–200 Nm', intervalDays: 365 })
    const gauge = await create(EQUIPMENT, qc, { code: 'PG-01', name: 'Tyre pressure gauge' })
    const scanner = await create(EQUIPMENT, qc, { code: 'SC-01', name: 'Brake tester', intervalDays: 180 })
    const lift = await create(EQUIPMENT, qc, { code: 'LF-01', name: 'Two-post lift', intervalDays: 365 })
    expect(wrench.status).toBe('active')

    let s = await status(qc)
    expect(s.rows.find((r) => r.code === 'TW-01')).toMatchObject({ state: 'never_calibrated', nextDueOn: null })

    await create(RECORDS, qc, { equipmentId: wrench._id, calibratedOn: addDays(TODAY, -400), performedBy: 'Lab A', result: 'pass' })
    await create(RECORDS, qc, { equipmentId: gauge._id, calibratedOn: addDays(TODAY, -10), performedBy: 'Lab A', result: 'pass' })
    await create(RECORDS, qc, { equipmentId: scanner._id, calibratedOn: addDays(TODAY, -5), performedBy: 'Lab B', result: 'fail' })
    await create(RECORDS, qc, { equipmentId: lift._id, calibratedOn: addDays(TODAY, -350), performedBy: 'Lab B', result: 'adjusted' })

    s = await status(qc)
    expect(s.rows.find((r) => r.code === 'TW-01')).toMatchObject({
      state: 'overdue',
      nextDueOn: addDays(TODAY, -35),
      lastCalibratedOn: addDays(TODAY, -400),
    })
    /* Calibrated, but nobody recorded how often: no next date is invented. */
    expect(s.rows.find((r) => r.code === 'PG-01')).toMatchObject({ state: 'no_interval', nextDueOn: null })
    expect(s.rows.find((r) => r.code === 'SC-01')).toMatchObject({ state: 'failed', nextDueOn: null })
    /* Due in 15 days, but with no window configured there is no "due soon". */
    expect(s.rows.find((r) => r.code === 'LF-01')).toMatchObject({ state: 'valid', nextDueOn: addDays(TODAY, 15) })
    expect(s.dueSoon).toEqual({ configured: false, days: null, decision: 'D-070' })
    expect(s.counts.due_soon).toBe(0)
    expect(s.counts.overdue).toBe(1)

    /* A newer calibration supersedes the older one. */
    await create(RECORDS, qc, { equipmentId: wrench._id, calibratedOn: addDays(TODAY, -1), performedBy: 'Lab A', result: 'pass' })
    s = await status(qc)
    expect(s.rows.find((r) => r.code === 'TW-01')).toMatchObject({ state: 'valid', nextDueOn: addDays(TODAY, 364) })
  })

  it('shows "due soon" only once the organization has set its window (D-070)', async () => {
    const owner = await tok('owner')
    const set = await call('PUT', '/org-decisions/quality.calibrationDueSoonDays', owner, { value: 30 })
    expect(set.statusCode, set.body).toBe(200)
    const s = await status(owner)
    expect(s.dueSoon).toEqual({ configured: true, days: 30, decision: 'D-070' })
    expect(s.rows.find((r) => r.code === 'LF-01')).toMatchObject({ state: 'due_soon' })
    const summary = (await call('GET', '/quality/summary', owner)).json() as { calibration: { counts: Record<string, number> } }
    expect(summary.calibration.counts.due_soon).toBe(1)
  })

  it('enforces the equipment lifecycle and refuses calibrating a retired tool', async () => {
    const qc = await tok('qc')
    const tool = await create(EQUIPMENT, qc, { name: 'Old multimeter', intervalDays: 365 })
    expect(String(tool.code)).toMatch(/^EQP-/)
    expect((await patch(EQUIPMENT, tool._id, qc, { status: 'out_of_service' })).statusCode).toBe(200)
    expect((await status(qc)).rows.find((r) => r.code === tool.code)).toMatchObject({ state: 'out_of_service' })
    expect((await patch(EQUIPMENT, tool._id, qc, { status: 'retired' })).statusCode).toBe(200)
    expect((await patch(EQUIPMENT, tool._id, qc, { status: 'active' })).statusCode).toBe(422)
    const rec = await call('POST', RECORDS, qc, {
      equipmentId: tool._id,
      calibratedOn: TODAY,
      performedBy: 'Lab A',
      result: 'pass',
    })
    expect(rec.statusCode).toBe(422)
  })

  it('refuses a future calibration date', async () => {
    const qc = await tok('qc')
    const tool = await create(EQUIPMENT, qc, { name: 'Caliper', intervalDays: 365 })
    const res = await call('POST', RECORDS, qc, {
      equipmentId: tool._id,
      calibratedOn: addDays(TODAY, 2),
      performedBy: 'Lab A',
      result: 'pass',
    })
    expect(res.statusCode).toBe(422)
  })

  it("refuses to record against another organization's tool, and hides it", async () => {
    const foreign = await create(EQUIPMENT, await otherOrgOwner(), { name: 'Neighbour wrench', intervalDays: 365 })
    const qc = await tok('qc')
    const res = await call('POST', RECORDS, qc, {
      equipmentId: foreign._id,
      calibratedOn: TODAY,
      performedBy: 'Lab A',
      result: 'pass',
    })
    expect(res.statusCode).toBe(404)
    expect((await status(qc)).rows.some((r) => r.code === foreign.code)).toBe(false)
  })

  it('refuses roles without quality', async () => {
    for (const role of ['technician', 'hr', 'accountant', 'parts', 'supplier', 'customer'] as RoleId[]) {
      const bearer = await tok(role)
      expect((await call('GET', EQUIPMENT, bearer)).statusCode, role).toBe(403)
      expect((await call('GET', '/quality/calibration/status', bearer)).statusCode, role).toBe(403)
    }
  })
})

/* ================================================================ contracts */

describe('contracts', () => {
  const PATH = '/contracts'

  async function aCustomer(bearer: string): Promise<{ _id: string; name: string }> {
    const res = await call('GET', '/customers?pageSize=1', bearer)
    expect(res.statusCode, res.body).toBe(200)
    return (res.json() as { rows: Array<{ _id: string; name: string }> }).rows[0]!
  }

  it("reads a customer counterparty's name from the customer, and starts as a draft", async () => {
    const accountant = await tok('accountant')
    const customer = await aCustomer(accountant)
    const row = await create(PATH, accountant, {
      title: 'Annual maintenance agreement',
      counterpartyType: 'customer',
      customerId: customer._id,
      counterpartyName: 'Somebody else entirely',
      contractType: 'maintenance',
      startDate: addDays(TODAY, -30),
      endDate: addDays(TODAY, 335),
      valueHalalas: 1_840_000,
      noticeDays: 60,
      status: 'active',
    })
    expect(row).toMatchObject({
      status: 'draft',
      counterpartyName: customer.name,
      valueHalalas: 1_840_000,
      value: '18,400 SAR',
      noticeDeadline: addDays(TODAY, 275),
      expiring: false,
      lapsed: false,
      activatedAt: null,
    })
  })

  it('refuses an unknown or foreign counterparty, a nameless one, and an end before the start', async () => {
    const accountant = await tok('accountant')
    const neighbourCustomers = (await call('GET', '/customers?pageSize=5', await otherOrgOwner())).json() as {
      rows: Array<{ _id: string }>
    }
    const foreignId = neighbourCustomers.rows[0]!._id
    const base = { title: 'X', contractType: 'service_agreement', startDate: TODAY }
    expect(
      (await call('POST', PATH, accountant, { ...base, counterpartyType: 'customer', customerId: foreignId })).statusCode,
    ).toBe(404)
    expect((await call('POST', PATH, accountant, { ...base, counterpartyType: 'other' })).statusCode).toBe(422)
    expect(
      (
        await call('POST', PATH, accountant, {
          ...base,
          counterpartyType: 'other',
          counterpartyName: 'Landlord',
          endDate: addDays(TODAY, -1),
        })
      ).statusCode,
    ).toBe(422)
  })

  it('enforces draft → active → expired | terminated, dating each move on the server', async () => {
    const accountant = await tok('accountant')
    const row = await create(PATH, accountant, {
      title: 'Workshop lease',
      counterpartyType: 'other',
      counterpartyName: 'Al-Rashid Properties',
      contractType: 'lease',
      startDate: addDays(TODAY, -300),
      endDate: addDays(TODAY, 10),
      noticeDays: 30,
    })
    expect((await patch(PATH, row._id, accountant, { status: 'expired' })).statusCode).toBe(422)
    const active = await patch(PATH, row._id, accountant, { status: 'active' })
    expect(active.statusCode, active.body).toBe(200)
    const a = active.json() as Json
    expect(typeof a.activatedAt).toBe('string')
    /* Ten days left inside a thirty-day notice period. */
    expect(a.expiring).toBe(true)
    expect(a.noticeDeadline).toBe(addDays(TODAY, -20))

    const ended = await patch(PATH, row._id, accountant, { status: 'terminated' })
    expect(ended.statusCode).toBe(200)
    const e = ended.json() as Json
    expect(typeof e.endedAt).toBe('string')
    expect(e.expiring).toBe(false)
    expect((await patch(PATH, row._id, accountant, { status: 'active' })).statusCode).toBe(422)
  })

  it('derives "lapsed" for an active contract past its end, and counts on the server', async () => {
    const accountant = await tok('accountant')
    const row = await create(PATH, accountant, {
      title: 'Uniform supply',
      counterpartyType: 'other',
      counterpartyName: 'Uniform Co',
      contractType: 'supply',
      startDate: addDays(TODAY, -400),
      endDate: addDays(TODAY, -1),
      valueHalalas: 500_000,
    })
    const active = (await patch(PATH, row._id, accountant, { status: 'active' })).json() as Json
    expect(active).toMatchObject({ lapsed: true, expiring: false })

    const res = await call('GET', '/contracts/summary', accountant)
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({
      active: 1,
      lapsed: 1,
      expiring: 0,
      draft: 1,
      ended: 1,
      activeValueHalalas: 500_000,
      utilisationTracked: false,
      slaTracked: false,
    })
  })

  it('follows the existing accounting grants: only the accountant writes, owner and manager read', async () => {
    const body = {
      title: 'Consulting',
      counterpartyType: 'other',
      counterpartyName: 'Advisers LLC',
      contractType: 'consulting',
      startDate: TODAY,
    }
    for (const role of ['owner', 'manager'] as RoleId[]) {
      const bearer = await tok(role)
      expect((await call('GET', PATH, bearer)).statusCode, role).toBe(200)
      expect((await call('POST', PATH, bearer, body)).statusCode, role).toBe(403)
    }
    for (const role of ['technician', 'qc', 'hr', 'advisor', 'supplier', 'customer'] as RoleId[]) {
      expect((await call('GET', PATH, await tok(role))).statusCode, role).toBe(403)
      expect((await call('GET', '/contracts/summary', await tok(role))).statusCode, role).toBe(403)
    }
  })

  it("keeps another organization's contract out of reach", async () => {
    const neighbour = await h.token('accountant', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const foreign = await create(PATH, neighbour, {
      title: 'Neighbour lease',
      counterpartyType: 'other',
      counterpartyName: 'Neighbour landlord',
      contractType: 'lease',
      startDate: TODAY,
    })
    const accountant = await tok('accountant')
    expect((await call('GET', `${PATH}/${String(foreign._id)}`, accountant)).statusCode).toBe(404)
    expect((await patch(PATH, foreign._id, accountant, { status: 'active' })).statusCode).toBe(404)
  })
})
