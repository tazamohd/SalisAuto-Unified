/** Job core C1/C2 end to end: estimate versions and supplements, partial
 *  payer approval, the auto-approval rule through a plugged-in payer
 *  strategy, QC rounds (fail → rework → full re-check → pass), the release
 *  gate that no garage toggle switches off, and row security on every new
 *  table. The pure rules are proven in `packages/contract/test/job-core.test.ts`. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { JOB_PAYER_MESSAGES, QC_ITEM_KEYS, type EstimateVersion, type QcItemKey } from '@salis/contract'
import { insertUser, presetOrgDecisions, principalId, startHarness, SEED, type Harness } from './harness'
import { recordBefore } from './stage-records'
import { withTenant, type Principal } from '../src/db/tenant'
import {
  registerPayerStrategy,
  retailPayerStrategy,
  unregisterPayerStrategy,
  type PayerStrategy,
} from '../src/services/jobcore'
import { versionsWithBase } from '../src/services/jobcore/versions'

let harness: Harness
let admin: ReturnType<typeof postgres>
let owner: string
let manager: string
let fleetPartnerId: string

const API = '/api/v1'
/** The user a fleet's auto-approval limit is recorded against in this suite. */
const LIMIT_SETTER = '01JUSERLIMITSETTERXXXXXXX1'

function send(method: 'GET' | 'POST' | 'PATCH' | 'PUT', url: string, token: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `${API}${url}`,
    headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

/** Records what the stage gates ask for first: the check-in intake, then the
 *  inspection. */
const move = async (jobId: string, to: string, token = owner) =>
  send('POST', `/jobs/${jobId}/transition`, token, { to, ...(await recordBefore(harness.app, owner, jobId, to)) })
const stageOf = async (jobId: string) => ((await send('GET', `/jobs/${jobId}`, owner)).json() as { stage: string }).stage

async function platformSql<T>(fn: (q: postgres.TransactionSql) => Promise<T>): Promise<T> {
  return admin.begin(async (q) => {
    await q`select set_config('app.scope', 'platform', true)`
    return fn(q)
  }) as Promise<T>
}

/** A card at `estimate` with a legacy estimate on it (no version yet). */
async function cardAtEstimate(): Promise<{ jobId: string; estimateId: string }> {
  const customerName = `Core customer ${ulid()}`
  const created = await send('POST', '/jobs', owner, { customerName, vehicleLabel: 'Nissan Patrol 2023', vehiclePlate: 'ABJ 1042', service: 'repair' })
  expect(created.statusCode, created.body).toBe(201)
  const jobId = (created.json() as { _id: string })._id
  expect((await move(jobId, 'inspection')).statusCode).toBe(200)
  expect((await move(jobId, 'estimate')).statusCode).toBe(200)
  const estimate = await send('POST', '/estimates', owner, {
    jobCardId: jobId,
    customerName,
    vehicleLabel: 'Nissan Patrol 2023',
    lines: [{ description: 'Inspection', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
  })
  expect(estimate.statusCode, estimate.body).toBe(201)
  return { jobId, estimateId: (estimate.json() as { _id: string })._id }
}

const PARTS = [
  { type: 'part', description: 'Brake pads', qty: 1, unitHalalas: 40_000, partSku: 'BP-1' },
  { type: 'labour', description: 'Fit pads', qty: 2, unitHalalas: 15_000 },
  { type: 'paint', description: 'Touch-up', qty: 1, unitHalalas: 20_000 },
] as const

async function newVersion(estimateId: string, lines: readonly object[] = PARTS): Promise<EstimateVersion> {
  const res = await send('POST', `/estimates/${estimateId}/versions`, owner, { lines })
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as EstimateVersion
}

async function sendVersion(versionId: string): Promise<EstimateVersion> {
  const res = await send('POST', `/estimate-versions/${versionId}/send`, owner)
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as EstimateVersion
}

async function approveAll(version: EstimateVersion): Promise<EstimateVersion> {
  const res = await send('POST', `/estimate-versions/${version.id}/decisions`, manager, {
    decisions: version.lines.filter((l) => !l.rework).map((l) => ({ lineId: l.id, decision: 'approved' })),
  })
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as EstimateVersion
}

async function finishAllLines(jobId: string): Promise<void> {
  const lines = (await send('GET', `/jobs/${jobId}/work-lines`, owner)).json() as { rows: { lineId: string; done: boolean }[] }
  for (const line of lines.rows.filter((l) => !l.done)) {
    const done = await send('POST', `/jobs/${jobId}/work-lines/${line.lineId}/done`, owner, {})
    expect(done.statusCode, done.body).toBe(200)
  }
}

function round(fail: Partial<Record<QcItemKey, string>> = {}, rework?: object[]) {
  return {
    items: QC_ITEM_KEYS.map((key) => (fail[key] ? { key, pass: false, reason: fail[key] } : { key, pass: true })),
    ...(rework ? { rework } : {}),
  }
}

/** A card with one decided job-core version, all work done, at `qc`. */
async function cardAtQc(): Promise<{ jobId: string; estimateId: string; version: EstimateVersion }> {
  const { jobId, estimateId } = await cardAtEstimate()
  const version = await approveAll(await sendVersion((await newVersion(estimateId)).id))
  expect((await move(jobId, 'repair')).statusCode).toBe(200)
  await finishAllLines(jobId)
  expect((await move(jobId, 'qc')).statusCode).toBe(200)
  return { jobId, estimateId, version }
}

beforeAll(async () => {
  harness = await startHarness()
  admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
  /* Customer approval (signature + shop approval) is the legacy gate into
   * repair and is proven in stage-gates.test.ts; job core's own gates are
   * the subject here. QC recorded stays on. */
  await presetOrgDecisions(harness.env, { 'workshop.gateCustomerApproval': false })
  await withTenant(harness.handle.db, { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: null, role: 'owner', scope: 'platform' } as Principal, async (tx) => {
    for (const role of ['owner', 'manager', 'qc'] as const) await insertUser(tx, { id: principalId(role), role })
    await insertUser(tx, { id: LIMIT_SETTER, role: 'manager' })
  })
  fleetPartnerId = ulid()
  await platformSql((q) => q`
    insert into partners (id, org_id, kind, is_company, name) values (${fleetPartnerId}, ${SEED.orgId}, 'customer', true, 'Core Fleet Co.')`)
  owner = await harness.token('owner')
  manager = await harness.token('manager')
}, 180_000)

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await harness?.close()
})

describe('estimate versions and supplements', () => {
  it('adopts the legacy estimate as v1, supersedes it with a revision, and refuses a revision once decided', async () => {
    const { jobId, estimateId } = await cardAtEstimate()
    const v2 = await newVersion(estimateId)
    expect(v2.versionNo).toBe(2)
    expect(v2.supplementary).toBe(false)
    expect(v2.lines.map((l) => l.type)).toEqual(['part', 'labour', 'paint'])
    expect(v2.totals.requested).toEqual({ subtotalHalalas: 90_000, vatHalalas: 13_500, totalHalalas: 103_500 })

    const list = (await send('GET', `/estimates/${estimateId}/versions`, owner)).json() as { rows: EstimateVersion[] }
    expect(list.rows.map((v) => [v.versionNo, v.status])).toEqual([
      [1, 'superseded'],
      [2, 'draft'],
    ])

    const early = await send('POST', `/estimates/${estimateId}/supplements`, owner, { lines: [PARTS[0]] })
    expect(early.statusCode).toBe(422)

    await approveAll(await sendVersion(v2.id))
    const again = await send('POST', `/estimates/${estimateId}/versions`, owner, { lines: [PARTS[0]] })
    expect(again.statusCode).toBe(422)
    expect(again.body).toContain('supplement')

    /* Extra work during repair is a supplement that waits for its own
     * decision, and only its own line pauses. */
    expect((await move(jobId, 'repair')).statusCode).toBe(200)
    const supplement = await send('POST', `/estimates/${estimateId}/supplements`, owner, {
      lines: [{ type: 'part', description: 'Brake disc', qty: 1, unitHalalas: 1 }],
      note: 'Disc scored, found during repair',
    })
    expect(supplement.statusCode, supplement.body).toBe(201)
    const sup = supplement.json() as EstimateVersion
    expect(sup).toMatchObject({ versionNo: 3, supplementary: true, status: 'draft' })
    /* Even one halala is a new payer decision: a supplement never auto-approves. */
    const sent = await sendVersion(sup.id)
    expect(sent.status).toBe('sent')
    expect(sent.lines[0]!.decision).toBe('pending')

    const work = (await send('GET', `/jobs/${jobId}/work-lines`, owner)).json() as { rows: { description: string }[] }
    expect(work.rows.map((r) => r.description)).toEqual(['Brake pads', 'Fit pads', 'Touch-up'])

    const audit = await platformSql((q) => q`
      select after->>'kind' as kind from audit_log where entity = 'job_card' and entity_id = ${jobId} and after ? 'kind' order by ts`)
    expect(audit.map((r) => r.kind)).toEqual(
      expect.arrayContaining(['estimate_version', 'estimate_version_sent', 'estimate_decision', 'estimate_supplement']),
    )
  })
})

describe('partial line approval', () => {
  it('approved totals follow approved, adjusted and rejected lines, and the approval names the user and channel', async () => {
    const { estimateId } = await cardAtEstimate()
    const v = await sendVersion((await newVersion(estimateId)).id)
    const [pads, fit, paint] = v.lines
    const first = await send('POST', `/estimate-versions/${v.id}/decisions`, manager, {
      decisions: [
        { lineId: pads!.id, decision: 'approved' },
        { lineId: fit!.id, decision: 'adjusted', approvedHalalas: 20_000, reason: 'Fleet labour rate' },
      ],
      note: 'Agreed by phone',
    })
    expect(first.statusCode, first.body).toBe(200)
    const partly = first.json() as EstimateVersion
    expect(partly.status).toBe('sent')
    expect(partly.totals.approved).toEqual({ subtotalHalalas: 60_000, vatHalalas: 9_000, totalHalalas: 69_000 })

    const tooMuch = await send('POST', `/estimate-versions/${v.id}/decisions`, manager, {
      decisions: [{ lineId: paint!.id, decision: 'adjusted', approvedHalalas: 20_000, reason: 'same' }],
    })
    expect(tooMuch.statusCode).toBe(422)
    const twice = await send('POST', `/estimate-versions/${v.id}/decisions`, manager, {
      decisions: [{ lineId: pads!.id, decision: 'rejected', reason: 'changed mind' }],
    })
    expect(twice.statusCode).toBe(409)

    const done = (
      await send('POST', `/estimate-versions/${v.id}/decisions`, manager, {
        decisions: [{ lineId: paint!.id, decision: 'rejected', reason: 'Not covered', recommendNextVisit: true }],
      })
    ).json() as EstimateVersion
    expect(done.status).toBe('decided')
    expect(done.totals.approved.totalHalalas).toBe(69_000)
    expect(done.totals.requested.totalHalalas).toBe(103_500)
    expect(done.lines.find((l) => l.id === paint!.id)).toMatchObject({ decision: 'rejected', recommendNextVisit: true })
    expect(done.approvals).toHaveLength(2)
    expect(done.approvals[0]).toMatchObject({ userId: principalId('manager'), channel: 'app', note: 'Agreed by phone' })

    const [estimate] = await platformSql((q) => q`select total_halalas::int as total from estimates where id = ${estimateId}`)
    expect(estimate!.total).toBe(69_000)

    const edit = await platformSql((q) => q`update estimate_approvals set note = 'x' where version_id = ${v.id}`).then(
      () => 'updated',
      (e: Error) => e.message,
    )
    expect(edit).toContain('append-only')
  })
})

describe('auto-approval through a payer strategy', () => {
  const LIMIT = 150_000
  const fleet: PayerStrategy = {
    ...retailPayerStrategy,
    payerType: 'fleet',
    async autoApproval() {
      return { userId: LIMIT_SETTER, limitHalalas: LIMIT }
    },
  }
  beforeAll(() => registerPayerStrategy(fleet))
  afterAll(() => unregisterPayerStrategy('fleet'))

  it('approves a fleet version within the limit as `auto` against the limit setter, and never a supplement', async () => {
    const { jobId, estimateId } = await cardAtEstimate()
    const setPayer = await send('PUT', `/jobs/${jobId}/payer`, owner, { payerType: 'fleet', payerPartnerId: fleetPartnerId })
    expect(setPayer.statusCode, setPayer.body).toBe(200)
    expect(setPayer.json()).toMatchObject({ payerType: 'fleet', payerPartnerId: fleetPartnerId })

    const v = await sendVersion((await newVersion(estimateId)).id)
    expect(v.status).toBe('decided')
    expect(v.lines.every((l) => l.decision === 'approved')).toBe(true)
    expect(v.approvals).toEqual([expect.objectContaining({ channel: 'auto', userId: LIMIT_SETTER })])

    expect((await move(jobId, 'repair')).statusCode).toBe(200)
    const changed = await send('PUT', `/jobs/${jobId}/payer`, owner, { payerType: 'retail', payerPartnerId: null })
    expect(changed.statusCode).toBe(422)

    const sup = (
      await send('POST', `/estimates/${estimateId}/supplements`, owner, {
        lines: [{ type: 'labour', description: 'Extra', qty: 1, unitHalalas: 100 }],
      })
    ).json() as EstimateVersion
    const sent = await sendVersion(sup.id)
    expect(sent.status).toBe('sent')
    expect(sent.approvals).toEqual([])
    expect(((await send('GET', `/jobs/${jobId}/payer`, owner)).json() as { awaitingFleetConfirmation: boolean }).awaitingFleetConfirmation).toBe(true)
  })

  it('leaves a fleet version over the limit for the fleet to decide', async () => {
    const { jobId, estimateId } = await cardAtEstimate()
    await send('PUT', `/jobs/${jobId}/payer`, owner, { payerType: 'fleet', payerPartnerId: fleetPartnerId })
    const v = await sendVersion(
      (await newVersion(estimateId, [{ type: 'part', description: 'Gearbox', qty: 1, unitHalalas: 200_000 }])).id,
    )
    expect(v.status).toBe('sent')
    expect(v.approvals).toEqual([])
  })
})

describe('QC rounds: fail → rework → full re-check → pass', () => {
  it('sends a failed round back to repair with unbilled rework, and passes only at 6/6', async () => {
    const { jobId, estimateId } = await cardAtQc()

    const five = await send('POST', `/jobs/${jobId}/qc-rounds`, manager, { items: round().items.slice(1) })
    expect(five.statusCode).toBe(400)
    const noReason = await send('POST', `/jobs/${jobId}/qc-rounds`, manager, {
      items: round().items.map((i, n) => (n === 0 ? { key: i.key, pass: false } : i)),
    })
    expect(noReason.statusCode).toBe(400)

    const failed = await send(
      'POST',
      `/jobs/${jobId}/qc-rounds`,
      manager,
      round({ no_leaks: 'Weep at the caliper' }, [{ type: 'labour', description: 'Re-seat caliper', qty: 1 }]),
    )
    expect(failed.statusCode, failed.body).toBe(201)
    const outcome = failed.json() as { round: { roundNo: number; passed: boolean }; reworkRequired: boolean; reworkLineIds: string[]; stage: string }
    expect(outcome).toMatchObject({ round: { roundNo: 1, passed: false }, reworkRequired: true, stage: 'repair' })
    expect(outcome.reworkLineIds).toHaveLength(1)
    expect(await stageOf(jobId)).toBe('repair')

    /* Rework is work the technician finishes, never billed and never a payer
     * decision. */
    const versions = (await send('GET', `/estimates/${estimateId}/versions`, owner)).json() as { rows: EstimateVersion[] }
    const live = versions.rows.find((v) => v.status === 'decided')!
    const rework = live.lines.find((l) => l.rework)!
    expect(rework).toMatchObject({ unitHalalas: 0, totalHalalas: 0, decision: 'pending' })
    expect(live.totals.approved.totalHalalas).toBe(103_500)
    expect((await move(jobId, 'qc')).statusCode).toBe(422)
    await finishAllLines(jobId)
    expect((await move(jobId, 'qc')).statusCode).toBe(200)

    const blocked = await send('GET', `/jobs/${jobId}/release-gate`, owner)
    expect(blocked.json()).toMatchObject({ applies: true, canRelease: false })

    const passed = await send('POST', `/jobs/${jobId}/qc-rounds`, manager, round())
    expect(passed.statusCode, passed.body).toBe(201)
    expect(passed.json()).toMatchObject({ round: { roundNo: 2, passed: true }, reworkRequired: false, stage: 'qc' })
    const rounds = (await send('GET', `/jobs/${jobId}/qc-rounds`, owner)).json() as { rows: { items: Record<string, unknown> }[] }
    expect(rounds.rows).toHaveLength(2)
    expect(Object.keys(rounds.rows[1]!.items).sort()).toEqual([...QC_ITEM_KEYS].sort())

    const gate = (await send('GET', `/jobs/${jobId}/release-gate`, owner)).json() as { canRelease: boolean }
    expect(gate.canRelease).toBe(true)
    expect((await move(jobId, 'delivery', manager)).statusCode).toBe(200)
  })
})

describe('the release gate', () => {
  it('blocks delivery on a pending supplement line, unblocks once decided', async () => {
    const { jobId, estimateId } = await cardAtEstimate()
    await approveAll(await sendVersion((await newVersion(estimateId)).id))
    expect((await move(jobId, 'repair')).statusCode).toBe(200)
    const sup = (
      await send('POST', `/estimates/${estimateId}/supplements`, owner, {
        lines: [{ type: 'part', description: 'Wiper blade', qty: 1, unitHalalas: 3_000 }],
      })
    ).json() as EstimateVersion
    await sendVersion(sup.id)
    await finishAllLines(jobId)
    expect((await move(jobId, 'qc')).statusCode).toBe(200)
    expect((await send('POST', `/jobs/${jobId}/qc-rounds`, manager, round())).statusCode).toBe(201)

    const refused = await move(jobId, 'delivery', manager)
    expect(refused.statusCode).toBe(422)
    expect(refused.json()).toMatchObject({ error: { field: 'releaseGate.lines_decided' } })

    await send('POST', `/estimate-versions/${sup.id}/decisions`, manager, {
      decisions: [{ lineId: sup.lines[0]!.id, decision: 'rejected', reason: 'Customer will buy their own' }],
    })
    expect((await move(jobId, 'delivery', manager)).statusCode).toBe(200)
  })

  it('blocks on an unissued part request whatever the garage switched off; a retail card with no round is judged as today', async () => {
    await presetOrgDecisions(harness.env, { 'workshop.gateQcRecorded': false })
    try {
      const { jobId } = await cardAtQc()
      /* Owner ruling: no job-core round on a retail card, recorded-QC gate
       * off — the second person's move is the pass, so QC does not block. */
      const gate = (await send('GET', `/jobs/${jobId}/release-gate`, owner)).json() as { checks: { key: string; ok: boolean }[] }
      expect(gate.checks.find((c) => c.key === 'qc_passed')!.ok).toBe(true)
      const requestId = ulid()
      await platformSql((q) => q`
        insert into job_part_requests (id, org_id, branch_id, code, job_card_id, job_code, technician_name, requested_by, description, qty, reason, status, decided_by, decided_at)
        select ${requestId}, org_id, branch_id, ${`PR-${requestId.slice(-6)}`}, id, code, 'Fixture tech', ${principalId('owner')}, 'Clip', 1, 'Broken clip', 'approved', ${principalId('manager')}, now()
          from job_cards where id = ${jobId}`)
      const parts = await move(jobId, 'delivery', manager)
      expect(parts.statusCode).toBe(422)
      expect(parts.json()).toMatchObject({ error: { field: 'releaseGate.parts_issued' } })

      /* A request no longer outstanding (here declined; an issue books a
       * ledger movement, proven in part-requests.test.ts) unblocks release. */
      await platformSql((q) => q`update job_part_requests set status = 'declined', decision_note = 'Not needed after all' where id = ${requestId}`)
      expect((await move(jobId, 'delivery', manager)).statusCode).toBe(200)
    } finally {
      await presetOrgDecisions(harness.env, { 'workshop.gateQcRecorded': true })
    }
  })

  it('an insurance card: staff never decide for the insurer, and work waits for its authorization', async () => {
    const { jobId, estimateId } = await cardAtEstimate()
    await send('PUT', `/jobs/${jobId}/payer`, owner, { payerType: 'insurance', payerPartnerId: fleetPartnerId })
    const v = await sendVersion((await newVersion(estimateId)).id)
    const staff = await send('POST', `/estimate-versions/${v.id}/decisions`, manager, {
      decisions: v.lines.map((l) => ({ lineId: l.id, decision: 'approved' })),
    })
    expect(staff.statusCode, staff.body).toBe(403)
    const refused = await move(jobId, 'repair')
    expect(refused.statusCode).toBe(422)
    expect(refused.json()).toMatchObject({ error: { field: 'startWork.insurer_authorization' } })
  })

  it('keeps a legacy retail card as today: the existing gates decide its QC and approval', async () => {
    await presetOrgDecisions(harness.env, { 'workshop.gateQcRecorded': false })
    try {
      const toQc = async (jobId: string, from: readonly string[]) => {
        for (const stage of from) expect((await move(jobId, stage)).statusCode).toBe(200)
      }
      /* No estimate, no QC record, recorded-QC gate off: the second person's
       * qc → delivery move is the pass. */
      const bare = (await send('POST', '/jobs', owner, { customerName: `Legacy ${ulid()}`, vehicleLabel: 'Kia Rio 2020', vehiclePlate: 'ABJ 1042', service: 'repair' })).json() as { _id: string }
      await toQc(bare._id, ['inspection', 'estimate', 'repair', 'qc'])
      const released = await move(bare._id, 'delivery', manager)
      expect(released.statusCode, released.body).toBe(200)

      /* A legacy estimate nobody approved, customer-approval gate off (this
       * suite's preset): release is the existing gates' call, not job core's. */
      const unapproved = await cardAtEstimate()
      await toQc(unapproved.jobId, ['repair'])
      await finishAllLines(unapproved.jobId)
      await toQc(unapproved.jobId, ['qc'])
      const undecided = await move(unapproved.jobId, 'delivery', manager)
      expect(undecided.statusCode, undecided.body).toBe(200)
    } finally {
      await presetOrgDecisions(harness.env, { 'workshop.gateQcRecorded': true })
    }
    /* Recorded-QC gate on (its default): a legacy card with no QC record is
     * refused by that existing gate, not by job core. */
    const gated = (await send('POST', '/jobs', owner, { customerName: `Legacy ${ulid()}`, vehicleLabel: 'Kia Rio 2020', vehiclePlate: 'ABJ 1042', service: 'repair' })).json() as { _id: string }
    for (const stage of ['inspection', 'estimate', 'repair', 'qc']) expect((await move(gated._id, stage)).statusCode).toBe(200)
    const refused = await move(gated._id, 'delivery', manager)
    expect(refused.statusCode).toBe(422)
    expect((refused.json() as { error: { field?: string } }).error.field ?? '').not.toMatch(/^releaseGate\./)
  })
})

describe('who decides a fleet version', () => {
  const fleetId = ulid()
  const otherFleetId = ulid()
  const managerCustomer = ulid()
  const otherManagerCustomer = ulid()
  const managerUser = ulid()
  const otherManagerUser = ulid()

  beforeAll(async () => {
    await platformSql(async (q) => {
      await q`insert into fleets (id, org_id, name) values (${fleetId}, ${SEED.orgId}, 'Core fleet'), (${otherFleetId}, ${SEED.orgId}, 'Other fleet')`
      await q`insert into customers (id, org_id, branch_id, name, phone, type, fleet_id, fleet_portal_manager) values
        (${managerCustomer}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Core fleet manager', '+966500000101', 'fleet', ${fleetId}, true),
        (${otherManagerCustomer}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Other fleet manager', '+966500000102', 'fleet', ${otherFleetId}, true)`
      await q`insert into users (id, org_id, branch_id, email, name, role, customer_id) values
        (${managerUser}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`${managerUser.toLowerCase()}@core.test`}, 'Core fleet manager', 'customer', ${managerCustomer}),
        (${otherManagerUser}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`${otherManagerUser.toLowerCase()}@core.test`}, 'Other fleet manager', 'customer', ${otherManagerCustomer})`
    })
    registerPayerStrategy({ ...retailPayerStrategy, payerType: 'fleet' })
  })
  afterAll(() => unregisterPayerStrategy('fleet'))

  it('refuses garage staff and another fleet, and records the fleet manager on the portal channel', async () => {
    const { jobId, estimateId } = await cardAtEstimate()
    await platformSql((q) => q`update job_cards set customer_id = ${managerCustomer} where id = ${jobId}`)
    await send('PUT', `/jobs/${jobId}/payer`, owner, { payerType: 'fleet', payerPartnerId: fleetPartnerId })
    const v = await sendVersion((await newVersion(estimateId)).id)
    const body = { decisions: v.lines.map((l) => ({ lineId: l.id, decision: 'approved' })) }

    const staff = await send('POST', `/estimate-versions/${v.id}/decisions`, manager, body)
    expect(staff.statusCode, staff.body).toBe(403)
    const other = await harness.token('customer', { customerId: otherManagerCustomer, sub: otherManagerUser })
    /* Another payer never learns the version exists: 404, not 403. */
    expect((await send('POST', `/estimate-versions/${v.id}/decisions`, other, body)).statusCode).toBe(404)

    const own = await harness.token('customer', { customerId: managerCustomer, sub: managerUser })
    const decided = await send('POST', `/estimate-versions/${v.id}/decisions`, own, body)
    expect(decided.statusCode, decided.body).toBe(200)
    const version = decided.json() as EstimateVersion
    expect(version.status).toBe('decided')
    expect(version.approvals).toEqual([expect.objectContaining({ channel: 'portal', userId: managerUser })])
  })

  /* The gate the other suites switch off, on as it is by default. */
  it('with the customer-approval gate on, the payer’s own decision opens repair; a rejection, a staff decision or an open second estimate does not', async () => {
    await presetOrgDecisions(harness.env, { 'workshop.gateCustomerApproval': true })
    try {
      const own = await harness.token('customer', { customerId: managerCustomer, sub: managerUser })
      const fleetCard = async () => {
        const card = await cardAtEstimate()
        await platformSql((q) => q`update job_cards set customer_id = ${managerCustomer} where id = ${card.jobId}`)
        expect((await send('PUT', `/jobs/${card.jobId}/payer`, owner, { payerType: 'fleet', payerPartnerId: fleetPartnerId })).statusCode).toBe(200)
        return card
      }
      const decide = (v: EstimateVersion, token: string, decisions: ('approved' | 'rejected')[]) =>
        send('POST', `/estimate-versions/${v.id}/decisions`, token, {
          decisions: decisions.map((decision, i) => ({ lineId: v.lines[i]!.id, decision, ...(decision === 'rejected' ? { reason: 'Not needed' } : {}) })),
        })
      const expectGated = async (jobId: string) => {
        const refused = await move(jobId, 'repair')
        expect(refused.statusCode, refused.body).toBe(422)
        expect(refused.json()).toMatchObject({ error: { field: 'customerApproval' } })
        expect(await stageOf(jobId)).toBe('estimate')
      }

      const card = await fleetCard()
      const v = await sendVersion((await newVersion(card.estimateId)).id)
      await expectGated(card.jobId)
      /* Part-way through is not decided. */
      expect((await decide(v, own, ['approved'])).statusCode).toBe(200)
      await expectGated(card.jobId)
      const rest = await send('POST', `/estimate-versions/${v.id}/decisions`, own, {
        decisions: v.lines.slice(1).map((l) => ({ lineId: l.id, decision: 'rejected', reason: 'Not needed' })),
      })
      expect((rest.json() as EstimateVersion).status).toBe('decided')
      /* A second estimate nobody decided is still open. */
      const second = await send('POST', '/estimates', owner, {
        jobCardId: card.jobId,
        customerName: 'Core fleet manager',
        vehicleLabel: 'Nissan Patrol 2023',
        lines: [{ description: 'Second look', kind: 'labour', qty: 1, unitPriceHalalas: 5_000 }],
      })
      expect(second.statusCode, second.body).toBe(201)
      await expectGated(card.jobId)
      await platformSql((q) => q`update estimates set status = 'rejected' where id = ${(second.json() as { _id: string })._id}`)
      const opened = await move(card.jobId, 'repair')
      expect(opened.statusCode, opened.body).toBe(200)

      /* One fleet's approval is never another's: the payer is fixed by it. */
      const otherPartner = ulid()
      await platformSql((q) => q`insert into partners (id, org_id, kind, is_company, name) values (${otherPartner}, ${SEED.orgId}, 'customer', true, 'Other Fleet Co.')`)
      const handed = await fleetCard()
      const pay = (body: object) => send('PUT', `/jobs/${handed.jobId}/payer`, owner, body)
      const h = await sendVersion((await newVersion(handed.estimateId)).id)
      expect((await pay({ payerType: 'fleet', payerPartnerId: otherPartner })).statusCode).toBe(200)
      expect((await pay({ payerType: 'fleet', payerPartnerId: fleetPartnerId })).statusCode).toBe(200)
      expect((await decide(h, own, ['approved'])).statusCode).toBe(200)
      for (const body of [
        { payerType: 'fleet', payerPartnerId: otherPartner },
        { payerType: 'insurance', payerPartnerId: fleetPartnerId },
        { payerType: 'retail', payerPartnerId: null },
      ]) {
        const refused = await pay(body)
        expect(refused.statusCode, refused.body).toBe(409)
        expect((refused.json() as { error: { messages: unknown } }).error.messages).toEqual(JOB_PAYER_MESSAGES.payerAlreadyDecided)
      }
      expect((await send('GET', `/jobs/${handed.jobId}/payer`, owner)).json()).toMatchObject({ payerType: 'fleet', payerPartnerId: fleetPartnerId })
      /* Saying the same payer again changes nothing and is not refused. */
      expect((await pay({ payerType: 'fleet', payerPartnerId: fleetPartnerId })).statusCode).toBe(200)

      const rejected = await fleetCard()
      const r = await sendVersion((await newVersion(rejected.estimateId)).id)
      expect((await decide(r, own, ['rejected', 'rejected', 'rejected'])).statusCode).toBe(200)
      await expectGated(rejected.jobId)

      /* The auto-approval a fleet allowed counts as the fleet's own. */
      registerPayerStrategy({
        ...retailPayerStrategy,
        payerType: 'fleet',
        async autoApproval() {
          return { userId: LIMIT_SETTER, limitHalalas: 1_000_000 }
        },
      })
      const auto = await fleetCard()
      expect((await sendVersion((await newVersion(auto.estimateId)).id)).status).toBe('decided')
      const autoOpened = await move(auto.jobId, 'repair')
      expect(autoOpened.statusCode, autoOpened.body).toBe(200)

      /* Retail: staff recorded the answer, so the signature is still asked
       * for — also when the card is handed to a fleet afterwards. */
      const retail = await cardAtEstimate()
      await approveAll(await sendVersion((await newVersion(retail.estimateId)).id))
      await expectGated(retail.jobId)
      expect((await send('PUT', `/jobs/${retail.jobId}/payer`, owner, { payerType: 'fleet', payerPartnerId: fleetPartnerId })).statusCode).toBe(200)
      await expectGated(retail.jobId)
    } finally {
      registerPayerStrategy({ ...retailPayerStrategy, payerType: 'fleet' })
      await presetOrgDecisions(harness.env, { 'workshop.gateCustomerApproval': false })
    }
  })
})

describe('row security on the job-core tables', () => {
  const TABLES = ['estimate_versions', 'estimate_approvals', 'qc_rounds', 'qc_round_items'] as const

  it('another tenant and an external login see none of them, and cannot write into this tenant', async () => {
    const { jobId } = await cardAtQc()
    await send('POST', `/jobs/${jobId}/qc-rounds`, manager, round())
    const other: Principal = { userId: ulid(), orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, role: 'owner', scope: 'all' }
    const external: Principal = { userId: ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'fleet_manager', scope: 'external' }
    const own: Principal = { userId: principalId('owner'), orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'owner', scope: 'all' }
    for (const table of TABLES) {
      const count = (p: Principal) =>
        withTenant(harness.handle.db, p, async (tx) => {
          const rows = (await tx.execute(sql.raw(`select count(*)::int as n from ${table}`))) as unknown as { n: number }[]
          return rows[0]!.n
        })
      expect(await count(own), `${table} own`).toBeGreaterThan(0)
      expect(await count(other), `${table} other tenant`).toBe(0)
      expect(await count(external), `${table} external`).toBe(0)
    }
    const forged = await withTenant(harness.handle.db, other, (tx) =>
      tx.execute(sql`insert into qc_rounds (id, org_id, job_card_id, round_no, passed, recorded_by)
                     values (${ulid()}, ${SEED.orgId}, ${jobId}, 99, true, ${principalId('owner')})`),
    ).then(
      () => 'inserted',
      (e: Error) => `${e.message} ${(e as { cause?: Error }).cause?.message ?? ''}`,
    )
    expect(forged).toMatch(/row-level security|violates/)
  })
})

describe('a retail card that predates job core', () => {
  it('starts work exactly as before 0228: the retail check does not run on a backfilled-only card', async () => {
    const { jobId, estimateId } = await cardAtEstimate()
    const ownerPrincipal = { userId: principalId('owner'), orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'owner', scope: 'all' } as Principal
    const checks = await withTenant(harness.handle.db, ownerPrincipal, async (tx) => {
      /* The legacy estimate gets its backfilled v1 (pending, as the legacy
       * estimate is undecided); nothing job core wrote is on the card. */
      await versionsWithBase(tx, ownerPrincipal, estimateId)
      const [job] = await tx.execute(sql`select * from job_cards where id = ${jobId}`)
      const [v] = await tx.execute(sql`select backfilled from estimate_versions where estimate_id = ${estimateId}`)
      expect(v).toMatchObject({ backfilled: true })
      const row = job as Record<string, unknown>
      return retailPayerStrategy.canStartWork({ tx, principal: ownerPrincipal, job: { ...row, id: row.id, payerType: row.payer_type } as never, meta: {} })
    })
    expect(checks).toEqual([])
  })
})
