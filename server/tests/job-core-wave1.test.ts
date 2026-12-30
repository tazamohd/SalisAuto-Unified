/** Job core Wave 1, the cases `job-core.test.ts` does not reach: the mockup
 *  fixtures through the API, the full version state machine, supplements that
 *  block only release, the approval record (user, time, channel, audit) and its
 *  append-only table, permissions and cross-tenant access on every new route,
 *  invoicing from an estimate that holds undecided, rejected, adjusted and
 *  rework lines, and the release gate with every garage stage gate switched off.
 *
 *  Mockup numbers are demo data and live in this test only. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { QC_ITEM_KEYS, type EstimateVersion, type JobReleaseGate, type QcItemKey } from '@salis/contract'
import { insertUser, presetOrgDecisions, principalId, startHarness, SEED, type Harness } from './harness'
import { recordBefore } from './stage-records'
import { withTenant, type Principal } from '../src/db/tenant'
import { channelOf } from '../src/routes/estimate-versions'
import { registerPayerStrategy, retailPayerStrategy, unregisterPayerStrategy } from '../src/services/jobcore'

let harness: Harness
let admin: ReturnType<typeof postgres>
let owner: string
let manager: string
let advisor: string
let partnerId: string

const API = '/api/v1'
type Method = 'GET' | 'POST' | 'PATCH' | 'PUT'

function send(method: Method, url: string, token: string | null, body?: unknown) {
  return harness.app.inject({
    method,
    url: `${API}${url}`,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

/** Records what the stage gates ask for first: the check-in intake, then the
 *  inspection. */
const move = async (jobId: string, to: string, token = owner) =>
  send('POST', `/jobs/${jobId}/transition`, token, { to, ...(await recordBefore(harness.app, owner, jobId, to)) })

async function platformSql<T>(fn: (q: postgres.TransactionSql) => Promise<T>): Promise<T> {
  return admin.begin(async (q) => {
    await q`select set_config('app.scope', 'platform', true)`
    return fn(q)
  }) as Promise<T>
}

const sar = (n: number) => Math.round(n * 100)

async function cardAtEstimate(): Promise<{ jobId: string; estimateId: string; estimateCode: string }> {
  const customerName = `Wave1 customer ${ulid()}`
  const created = await send('POST', '/jobs', owner, { customerName, vehicleLabel: 'Toyota Camry 2022', vehiclePlate: 'ABJ 1042', service: 'repair' })
  expect(created.statusCode, created.body).toBe(201)
  const jobId = (created.json() as { _id: string })._id
  expect((await move(jobId, 'inspection')).statusCode).toBe(200)
  expect((await move(jobId, 'estimate')).statusCode).toBe(200)
  const estimate = await send('POST', '/estimates', advisor, {
    jobCardId: jobId,
    customerName,
    vehicleLabel: 'Toyota Camry 2022',
    lines: [{ description: 'Inspection', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
  })
  expect(estimate.statusCode, estimate.body).toBe(201)
  const body = estimate.json() as { _id: string; id: string }
  return { jobId, estimateId: body._id, estimateCode: body.id }
}

type LineIn = { type: 'part' | 'labour' | 'paint'; description: string; qty: number; unitHalalas: number; partSku?: string }
const PARTS: LineIn[] = [
  { type: 'part', description: 'Brake pads', qty: 1, unitHalalas: 40_000, partSku: 'BP-1' },
  { type: 'labour', description: 'Fit pads', qty: 2, unitHalalas: 15_000 },
  { type: 'paint', description: 'Touch-up', qty: 1, unitHalalas: 20_000 },
]

async function newVersion(estimateId: string, lines: readonly LineIn[] = PARTS): Promise<EstimateVersion> {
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
    decisions: version.lines.filter((l) => !l.rework && l.decision === 'pending').map((l) => ({ lineId: l.id, decision: 'approved' })),
  })
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as EstimateVersion
}

async function versionsOf(estimateId: string): Promise<EstimateVersion[]> {
  return ((await send('GET', `/estimates/${estimateId}/versions`, owner)).json() as { rows: EstimateVersion[] }).rows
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

const gateOf = async (jobId: string) => (await send('GET', `/jobs/${jobId}/release-gate`, owner)).json() as JobReleaseGate
const failingKeys = (gate: JobReleaseGate) => gate.checks.filter((c) => !c.ok).map((c) => c.key)

/** A card whose version is decided, all work done, at `qc`. */
async function cardAtQc() {
  const card = await cardAtEstimate()
  const version = await approveAll(await sendVersion((await newVersion(card.estimateId)).id))
  expect((await move(card.jobId, 'repair')).statusCode).toBe(200)
  await finishAllLines(card.jobId)
  expect((await move(card.jobId, 'qc')).statusCode).toBe(200)
  return { ...card, version }
}

const errField = (res: { json(): unknown }) => (res.json() as { error: { field?: string; code?: string } }).error

beforeAll(async () => {
  harness = await startHarness()
  admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
  await presetOrgDecisions(harness.env, { 'workshop.gateCustomerApproval': false })
  await withTenant(harness.handle.db, { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: null, role: 'owner', scope: 'platform' } as Principal, async (tx) => {
    for (const role of ['owner', 'manager', 'qc', 'advisor'] as const) await insertUser(tx, { id: principalId(role), role })
  })
  partnerId = ulid()
  await platformSql((q) => q`
    insert into partners (id, org_id, kind, is_company, name) values (${partnerId}, ${SEED.orgId}, 'customer', true, 'Wave1 Insurer Co.')`)
  owner = await harness.token('owner')
  manager = await harness.token('manager')
  advisor = await harness.token('advisor')
}, 180_000)

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await harness?.close()
})

/* ───────────────────────────── mockup fixtures through the API ─── */

describe('fixture A through the API: the insurance estimate', () => {
  it('requested 5,500.00 + 825.00 = 6,325.00; line 2 adjusted to 1,280.00 and line 5 rejected approve 4,980.00 + 747.00 = 5,727.00', async () => {
    const { estimateId } = await cardAtEstimate()
    const lines: LineIn[] = [
      { type: 'part', description: 'Front bumper cover', qty: 1, unitHalalas: sar(1850) },
      { type: 'part', description: 'Headlamp assembly', qty: 1, unitHalalas: sar(1420) },
      { type: 'labour', description: 'Body labour', qty: 4, unitHalalas: sar(150) },
      { type: 'paint', description: 'Paint and blend', qty: 1, unitHalalas: sar(900) },
      { type: 'part', description: 'Clips and brackets', qty: 1, unitHalalas: sar(380) },
      { type: 'labour', description: 'Mechanical labour', qty: 2.5, unitHalalas: sar(140) },
    ]
    const draft = await newVersion(estimateId, lines)
    expect(draft.totals.requested).toEqual({ subtotalHalalas: 550_000, vatHalalas: 82_500, totalHalalas: 632_500 })
    expect(draft.totals.approved).toEqual({ subtotalHalalas: 0, vatHalalas: 0, totalHalalas: 0 })
    expect(draft.lines.map((l) => l.totalHalalas)).toEqual([185_000, 142_000, 60_000, 90_000, 38_000, 35_000])
    expect(draft.lines[5]).toMatchObject({ qty: 2.5, unitHalalas: 14_000, totalHalalas: 35_000 })

    const sent = await sendVersion(draft.id)
    expect(sent.status).toBe('sent')
    const l = sent.lines
    const decided = await send('POST', `/estimate-versions/${sent.id}/decisions`, manager, {
      decisions: [
        { lineId: l[0]!.id, decision: 'approved' },
        { lineId: l[1]!.id, decision: 'adjusted', approvedHalalas: sar(1280), reason: 'Insurer price list' },
        { lineId: l[2]!.id, decision: 'approved' },
        { lineId: l[3]!.id, decision: 'approved' },
        { lineId: l[4]!.id, decision: 'rejected', reason: 'Not covered by the policy' },
        { lineId: l[5]!.id, decision: 'approved' },
      ],
    })
    expect(decided.statusCode, decided.body).toBe(200)
    const v = decided.json() as EstimateVersion
    expect(v.status).toBe('decided')
    expect(v.totals.requested).toEqual({ subtotalHalalas: 550_000, vatHalalas: 82_500, totalHalalas: 632_500 })
    expect(v.totals.approved).toEqual({ subtotalHalalas: 498_000, vatHalalas: 74_700, totalHalalas: 572_700 })
    expect(v.lines[1]).toMatchObject({ decision: 'adjusted', approvedHalalas: 128_000 })
    expect(v.lines[4]).toMatchObject({ decision: 'rejected', approvedHalalas: null })

    const [est] = await platformSql((q) => q`select subtotal_halalas::int as s, tax_halalas::int as t, total_halalas::int as total from estimates where id = ${estimateId}`)
    expect(est).toEqual({ s: 498_000, t: 74_700, total: 572_700 })
  })

  it('an adjusted amount above what was asked is refused 422 and records nothing; equal is refused too', async () => {
    const { estimateId } = await cardAtEstimate()
    const v = await sendVersion((await newVersion(estimateId, [{ type: 'part', description: 'Bumper', qty: 1, unitHalalas: sar(1850) }])).id)
    for (const approvedHalalas of [sar(1850) + 1, sar(1850), sar(5000)]) {
      const res = await send('POST', `/estimate-versions/${v.id}/decisions`, manager, {
        decisions: [{ lineId: v.lines[0]!.id, decision: 'adjusted', approvedHalalas, reason: 'x' }],
      })
      expect(res.statusCode, String(approvedHalalas)).toBe(422)
      expect(errField(res).field).toBe('approvedHalalas')
    }
    const after = (await versionsOf(estimateId)).find((x) => x.id === v.id)!
    expect(after.lines[0]!.decision).toBe('pending')
    expect(after.approvals).toHaveLength(0)
  })

  it('a decision on an unknown line is 404, two decisions on one line in one request are refused, and nothing is written', async () => {
    const { estimateId } = await cardAtEstimate()
    const v = await sendVersion((await newVersion(estimateId)).id)
    const unknown = await send('POST', `/estimate-versions/${v.id}/decisions`, manager, { decisions: [{ lineId: ulid(), decision: 'approved' }] })
    expect(unknown.statusCode).toBe(404)
    const dup = await send('POST', `/estimate-versions/${v.id}/decisions`, manager, {
      decisions: [
        { lineId: v.lines[0]!.id, decision: 'approved' },
        { lineId: v.lines[0]!.id, decision: 'rejected', reason: 'again' },
      ],
    })
    expect(dup.statusCode).toBe(422)
    const after = (await versionsOf(estimateId)).find((x) => x.id === v.id)!
    expect(after.approvals).toHaveLength(0)
    expect(after.lines.every((l) => l.decision === 'pending')).toBe(true)
  })
})

describe('who may decide for the payer (HANDOFF rule 5)', () => {
  it.each([
    ['insurance', /insurer/],
    ['fleet', /fleet/],
  ] as const)('garage staff cannot decide lines on a %s job: 403, nothing recorded, version stays sent', async (payerType, message) => {
    const { jobId, estimateId } = await cardAtEstimate()
    expect((await send('PUT', `/jobs/${jobId}/payer`, owner, { payerType, payerPartnerId: partnerId })).statusCode).toBe(200)
    const v = await sendVersion((await newVersion(estimateId)).id)
    for (const token of [manager, owner]) {
      const res = await send('POST', `/estimate-versions/${v.id}/decisions`, token, { decisions: [{ lineId: v.lines[0]!.id, decision: 'approved' }] })
      expect(res.statusCode, res.body).toBe(403)
      expect((res.json() as { error: { message: string } }).error.message).toMatch(message)
    }
    const after = (await versionsOf(estimateId)).find((x) => x.id === v.id)!
    expect(after.status).toBe('sent')
    expect(after.approvals).toHaveLength(0)
    expect(after.lines.every((l) => l.decision === 'pending')).toBe(true)
    const [n] = await platformSql((q) => q`select count(*)::int as n from estimate_approvals where version_id = ${v.id}`)
    expect(n!.n).toBe(0)
  })
})

describe('fixture B through the API: the parts approval', () => {
  it('1,605.00 + 240.75 = 1,845.75, and 15% of a half halala rounds up once on the sum', async () => {
    const { estimateId } = await cardAtEstimate()
    const v = await newVersion(estimateId, [
      { type: 'part', description: 'Alternator', qty: 1, unitHalalas: sar(1000) },
      { type: 'part', description: 'Belt', qty: 1, unitHalalas: sar(500) },
      { type: 'part', description: 'Bolts', qty: 1, unitHalalas: sar(105) },
    ])
    expect(v.totals.requested).toEqual({ subtotalHalalas: 160_500, vatHalalas: 24_075, totalHalalas: 184_575 })
    const approved = await approveAll(await sendVersion(v.id))
    expect(approved.totals.approved).toEqual({ subtotalHalalas: 160_500, vatHalalas: 24_075, totalHalalas: 184_575 })

    // three lines of 0.10 SAR: the subtotal is 0.30, its VAT 4.5 halalas, billed as 5, not 3 x 2
    const tiny = await newVersion((await cardAtEstimate()).estimateId, [10, 10, 10].map((u, i) => ({ type: 'part' as const, description: `Washer ${i}`, qty: 1, unitHalalas: u })))
    expect(tiny.totals.requested).toEqual({ subtotalHalalas: 30, vatHalalas: 5, totalHalalas: 35 })
  })
})

/* ───────────────────────────── version state machine ─── */

describe('estimate version state machine', () => {
  it('draft -> sent -> revision_requested -> new version -> sent -> decided, refusing every move off that path', async () => {
    const { jobId, estimateId } = await cardAtEstimate()
    const v2 = await newVersion(estimateId)
    expect(v2.status).toBe('draft')
    expect(v2.sentAt).toBeNull()

    // a draft is sent first: it can be neither decided nor sent back
    expect((await send('POST', `/estimate-versions/${v2.id}/decisions`, manager, { decisions: [{ lineId: v2.lines[0]!.id, decision: 'approved' }] })).statusCode).toBe(422)
    expect((await send('POST', `/estimate-versions/${v2.id}/request-revision`, manager, { note: 'Too high' })).statusCode).toBe(422)

    const sent = await sendVersion(v2.id)
    expect(sent.status).toBe('sent')
    expect(sent.sentAt).not.toBeNull()
    expect((await send('POST', `/estimate-versions/${v2.id}/send`, owner)).statusCode).toBe(422)

    expect((await send('POST', `/estimate-versions/${v2.id}/request-revision`, manager, {})).statusCode).toBe(400)
    const revised = await send('POST', `/estimate-versions/${v2.id}/request-revision`, manager, { note: 'Please quote the pads at cost' })
    expect(revised.statusCode, revised.body).toBe(200)
    expect((revised.json() as EstimateVersion).status).toBe('revision_requested')

    // nothing is decided or re-sent while a revision is outstanding
    expect((await send('POST', `/estimate-versions/${v2.id}/decisions`, manager, { decisions: [{ lineId: v2.lines[0]!.id, decision: 'approved' }] })).statusCode).toBe(422)
    expect((await send('POST', `/estimate-versions/${v2.id}/send`, owner)).statusCode).toBe(422)
    expect((await send('POST', `/estimate-versions/${v2.id}/request-revision`, manager, { note: 'again' })).statusCode).toBe(422)

    const v3 = await newVersion(estimateId, [{ type: 'part', description: 'Brake pads (cost)', qty: 1, unitHalalas: 30_000 }])
    expect(v3).toMatchObject({ versionNo: 3, supplementary: false, status: 'draft' })
    expect((await versionsOf(estimateId)).map((v) => [v.versionNo, v.status])).toEqual([
      [1, 'superseded'],
      [2, 'superseded'],
      [3, 'draft'],
    ])

    const decided = await approveAll(await sendVersion(v3.id))
    expect(decided.status).toBe('decided')
    expect(decided.decidedAt).not.toBeNull()
    expect(decided.totals.approved).toEqual({ subtotalHalalas: 30_000, vatHalalas: 4_500, totalHalalas: 34_500 })

    // decided is final for this version
    expect((await send('POST', `/estimate-versions/${v3.id}/send`, owner)).statusCode).toBe(422)
    expect((await send('POST', `/estimate-versions/${v3.id}/request-revision`, manager, { note: 'late' })).statusCode).toBe(422)
    expect((await send('POST', `/estimate-versions/${v3.id}/decisions`, manager, { decisions: [{ lineId: decided.lines[0]!.id, decision: 'rejected', reason: 'late' }] })).statusCode).toBe(422)
    expect((await send('POST', `/estimates/${estimateId}/versions`, owner, { lines: [PARTS[0]] })).statusCode).toBe(422)

    const audit = await platformSql((q) => q`
      select after->>'kind' as kind from audit_log where entity = 'job_card' and entity_id = ${jobId} and after ? 'kind' order by ts`)
    expect(audit.map((r) => r.kind)).toEqual(
      expect.arrayContaining(['estimate_version', 'estimate_version_sent', 'estimate_revision_requested', 'estimate_decision']),
    )
  })

  it('an unknown version is 404 on every verb', async () => {
    const id = ulid()
    expect((await send('POST', `/estimate-versions/${id}/send`, owner)).statusCode).toBe(404)
    expect((await send('POST', `/estimate-versions/${id}/request-revision`, manager, { note: 'x' })).statusCode).toBe(404)
    expect((await send('POST', `/estimate-versions/${id}/decisions`, manager, { decisions: [{ lineId: ulid(), decision: 'approved' }] })).statusCode).toBe(404)
    expect((await send('GET', `/estimates/${id}/versions`, owner)).statusCode).toBe(404)
    expect((await send('POST', `/estimates/${id}/versions`, owner, { lines: [PARTS[0]] })).statusCode).toBe(404)
    expect((await send('POST', `/estimates/${id}/supplements`, owner, { lines: [PARTS[0]] })).statusCode).toBe(404)
  })

  it('refuses malformed bodies with 400 before any write', async () => {
    const { estimateId } = await cardAtEstimate()
    const post = (body: unknown) => send('POST', `/estimates/${estimateId}/versions`, owner, body)
    expect((await post({ lines: [] })).statusCode).toBe(400)
    expect((await post({ lines: [{ ...PARTS[0], unitHalalas: 10.5 }] })).statusCode).toBe(400)
    expect((await post({ lines: [{ ...PARTS[0], unitHalalas: -1 }] })).statusCode).toBe(400)
    expect((await post({ lines: [{ ...PARTS[0], type: 'discount' }] })).statusCode).toBe(400)
    expect((await post({ lines: [{ ...PARTS[0], rework: true }] })).statusCode).toBe(400)
    expect((await post({ lines: [{ ...PARTS[0], totalHalalas: 1 }] })).statusCode).toBe(400)
    expect(await versionsOf(estimateId)).toHaveLength(0)
  })
})

/* ───────────────────────────── supplements ─── */

describe('a supplement needs its own decisions and blocks only release', () => {
  it('leaves the approved base work approved, lets the car reach QC, and blocks delivery until the supplement is decided', async () => {
    const { jobId, estimateId } = await cardAtEstimate()
    const base = await approveAll(await sendVersion((await newVersion(estimateId)).id))
    expect((await move(jobId, 'repair')).statusCode).toBe(200)

    const supplement = await send('POST', `/estimates/${estimateId}/supplements`, owner, {
      lines: [
        { type: 'part', description: 'Radiator', qty: 1, unitHalalas: 50_000 },
        { type: 'labour', description: 'Fit radiator', qty: 1, unitHalalas: 10_000 },
      ],
      note: 'Radiator cracked, found at strip-down',
    })
    expect(supplement.statusCode, supplement.body).toBe(201)
    const sup = supplement.json() as EstimateVersion
    expect(sup).toMatchObject({ supplementary: true, status: 'draft', versionNo: 3 })
    const sent = await sendVersion(sup.id)

    // the base version is untouched: still decided, lines still approved
    const [, baseNow, supNow] = await versionsOf(estimateId)
    expect(baseNow).toMatchObject({ id: base.id, status: 'decided' })
    expect(baseNow!.lines.every((l) => l.decision === 'approved')).toBe(true)
    expect(supNow!.lines.every((l) => l.decision === 'pending')).toBe(true)
    // the base cannot absorb the supplement's decisions
    const wrongVersion = await send('POST', `/estimate-versions/${base.id}/decisions`, manager, { decisions: [{ lineId: sent.lines[0]!.id, decision: 'approved' }] })
    expect(wrongVersion.statusCode).toBe(422)

    // approved work carries on, and the car may reach QC with the supplement still open
    await finishAllLines(jobId)
    expect((await move(jobId, 'qc')).statusCode).toBe(200)
    expect((await send('POST', `/jobs/${jobId}/qc-rounds`, manager, round())).statusCode).toBe(201)

    const blocked = await gateOf(jobId)
    expect(blocked.canRelease).toBe(false)
    expect(failingKeys(blocked)).toEqual(['lines_decided'])
    const reason = blocked.checks.find((c) => c.key === 'lines_decided')!
    expect(reason.blockingReason).toContain('2')
    expect(reason.blockingReasonAr).toContain('2')
    const refused = await move(jobId, 'delivery', manager)
    expect(refused.statusCode).toBe(422)
    expect(errField(refused).field).toBe('releaseGate.lines_decided')

    // one of the two decided: still blocked, and the approval names only that line
    const part = await send('POST', `/estimate-versions/${sup.id}/decisions`, manager, { decisions: [{ lineId: sent.lines[0]!.id, decision: 'approved' }] })
    expect(part.statusCode, part.body).toBe(200)
    const partly = part.json() as EstimateVersion
    expect(partly.status).toBe('sent')
    expect(partly.approvals).toHaveLength(1)
    expect(partly.approvals[0]!.lineIds).toEqual([sent.lines[0]!.id])
    expect(failingKeys(await gateOf(jobId))).toEqual(['lines_decided'])
    expect((await move(jobId, 'delivery', manager)).statusCode).toBe(422)

    const done = await send('POST', `/estimate-versions/${sup.id}/decisions`, manager, {
      decisions: [{ lineId: sent.lines[1]!.id, decision: 'rejected', reason: 'Customer will fit their own' }],
    })
    expect((done.json() as EstimateVersion).status).toBe('decided')
    expect((await gateOf(jobId)).canRelease).toBe(true)
    // the base approval is exactly as it was
    const [, baseAfter] = await versionsOf(estimateId)
    expect(baseAfter!.approvals).toEqual(base.approvals)
    expect((await move(jobId, 'delivery', manager)).statusCode).toBe(200)
  })

  it('a supplement is refused before repair and on a decided-less estimate', async () => {
    const { estimateId } = await cardAtEstimate()
    const early = await send('POST', `/estimates/${estimateId}/supplements`, owner, { lines: [PARTS[0]] })
    expect(early.statusCode).toBe(422)
    expect(errField(early).field).toMatch(/stage|supplementary/)
  })
})

/* ───────────────────────────── approvals ─── */

describe('the approval record', () => {
  it('names the user, the time and the channel, writes audit_log, and a second decision leaves the first approval row untouched', async () => {
    const { jobId, estimateId } = await cardAtEstimate()
    const v = await sendVersion((await newVersion(estimateId)).id)
    const startedAt = Date.now()
    const first = await send('POST', `/estimate-versions/${v.id}/decisions`, manager, {
      decisions: [{ lineId: v.lines[0]!.id, decision: 'approved' }],
      note: 'Phone call 10:05',
    })
    expect(first.statusCode, first.body).toBe(200)
    const a1 = (first.json() as EstimateVersion).approvals[0]!
    expect(a1).toMatchObject({ userId: principalId('manager'), channel: 'app', note: 'Phone call 10:05', lineIds: [v.lines[0]!.id] })
    expect(Math.abs(new Date(a1.at).getTime() - startedAt)).toBeLessThan(5 * 60_000)

    const audit = await platformSql((q) => q`
      select actor_id, actor_role, action, after, reason from audit_log
       where entity = 'job_card' and entity_id = ${jobId} and after->>'kind' = 'estimate_decision'`)
    expect(audit).toHaveLength(1)
    expect(audit[0]).toMatchObject({ actor_id: principalId('manager'), action: 'approve', reason: 'Phone call 10:05' })
    expect(audit[0]!.after).toMatchObject({ approvalId: a1.id, versionId: v.id, channel: 'app', userId: principalId('manager'), decided: false })

    const snapshot = (await platformSql((q) => q`select * from estimate_approvals where id = ${a1.id}`))[0]!

    const second = await send('POST', `/estimate-versions/${v.id}/decisions`, owner, {
      decisions: [{ lineId: v.lines[1]!.id, decision: 'rejected', reason: 'Later' }],
      note: 'Second call',
    })
    expect(second.statusCode, second.body).toBe(200)
    const approvals = (second.json() as EstimateVersion).approvals
    expect(approvals).toHaveLength(2)
    expect(approvals[0]).toEqual(a1)
    expect(approvals[1]).toMatchObject({ userId: principalId('owner'), channel: 'app', lineIds: [v.lines[1]!.id] })
    expect((await platformSql((q) => q`select * from estimate_approvals where id = ${a1.id}`))[0]).toEqual(snapshot)

    // re-deciding an already decided line is a 409 and adds no approval row
    const again = await send('POST', `/estimate-versions/${v.id}/decisions`, manager, { decisions: [{ lineId: v.lines[0]!.id, decision: 'rejected', reason: 'changed mind' }] })
    expect(again.statusCode).toBe(409)
    const [count] = await platformSql((q) => q`select count(*)::int as n from estimate_approvals where version_id = ${v.id}`)
    expect(count!.n).toBe(2)
  })

  it('estimate_approvals refuses UPDATE, DELETE and a soft-delete from the owner role and from the app role', async () => {
    const { estimateId } = await cardAtEstimate()
    const v = await approveAll(await sendVersion((await newVersion(estimateId)).id))
    const id = v.approvals[0]!.id
    const fail = (fn: () => Promise<unknown>) =>
      fn().then(
        () => 'ok',
        (e: Error) => `${e.message} ${(e as { cause?: Error }).cause?.message ?? ''}`,
      )

    expect(await fail(() => platformSql((q) => q`update estimate_approvals set note = 'edited' where id = ${id}`))).toContain('append-only')
    expect(await fail(() => platformSql((q) => q`update estimate_approvals set user_id = ${principalId('owner')} where id = ${id}`))).toContain('append-only')
    expect(await fail(() => platformSql((q) => q`update estimate_approvals set deleted_at = now() where id = ${id}`))).toContain('append-only')
    expect(await fail(() => platformSql((q) => q`delete from estimate_approvals where id = ${id}`))).toContain('append-only')

    const own: Principal = { userId: principalId('owner'), orgId: SEED.orgId, branchId: SEED.mainBranchId, role: 'owner', scope: 'all' }
    expect(await fail(() => withTenant(harness.handle.db, own, (tx) => tx.execute(sql`update estimate_approvals set channel = 'portal' where id = ${id}`)))).toContain('append-only')
    expect(await fail(() => withTenant(harness.handle.db, own, (tx) => tx.execute(sql`delete from estimate_approvals where id = ${id}`)))).toContain('append-only')

    const [row] = await platformSql((q) => q`select note, user_id, channel, deleted_at from estimate_approvals where id = ${id}`)
    expect(row).toMatchObject({ user_id: principalId('manager'), channel: 'app', deleted_at: null })
  })

  it('the channel is the server\'s: staff are `app`, a signed-in outsider is `portal`, and `auto` is never a caller\'s to claim', async () => {
    expect(channelOf({ scope: 'all' } as Principal)).toBe('app')
    expect(channelOf({ scope: 'platform' } as Principal)).toBe('app')
    expect(channelOf({ scope: 'external' } as Principal)).toBe('portal')
    expect(channelOf({ scope: 'self' } as Principal)).toBe('portal')
    const { estimateId } = await cardAtEstimate()
    const v = await sendVersion((await newVersion(estimateId)).id)
    const forged = await send('POST', `/estimate-versions/${v.id}/decisions`, manager, {
      decisions: [{ lineId: v.lines[0]!.id, decision: 'approved' }],
      channel: 'auto',
    })
    expect(forged.statusCode).toBe(400)
    const forgedUser = await send('POST', `/estimate-versions/${v.id}/decisions`, manager, {
      decisions: [{ lineId: v.lines[0]!.id, decision: 'approved' }],
      userId: principalId('owner'),
    })
    expect(forgedUser.statusCode).toBe(400)
    expect((await versionsOf(estimateId)).find((x) => x.id === v.id)!.approvals).toHaveLength(0)
  })
})

/* ───────────────────────────── permissions ─── */

describe('permissions on every new route', () => {
  it('a role without the permission gets 403, and no token gets 401', async () => {
    const { jobId, estimateId } = await cardAtEstimate()
    const sentV = await sendVersion((await newVersion(estimateId)).id)
    const t = async (role: Parameters<Harness['token']>[0]) => harness.token(role)
    const decisionBody = { decisions: [{ lineId: sentV.lines[0]!.id, decision: 'approved' }] }

    const cases: { name: string; method: Method; url: string; body?: unknown; roles: Parameters<Harness['token']>[0][] }[] = [
      // estimate prices are hidden from the technician, and hr has no estimates at all
      { name: 'list versions', method: 'GET', url: `/estimates/${estimateId}/versions`, roles: ['technician', 'hr', 'qc'] },
      { name: 'create version', method: 'POST', url: `/estimates/${estimateId}/versions`, body: { lines: [PARTS[0]] }, roles: ['technician', 'frontdesk', 'hr', 'accountant'] },
      { name: 'create supplement', method: 'POST', url: `/estimates/${estimateId}/supplements`, body: { lines: [PARTS[0]] }, roles: ['technician', 'frontdesk', 'hr'] },
      { name: 'send', method: 'POST', url: `/estimate-versions/${sentV.id}/send`, roles: ['technician', 'frontdesk', 'hr'] },
      { name: 'request revision', method: 'POST', url: `/estimate-versions/${sentV.id}/request-revision`, body: { note: 'x' }, roles: ['advisor', 'technician', 'hr'] },
      { name: 'decisions', method: 'POST', url: `/estimate-versions/${sentV.id}/decisions`, body: decisionBody, roles: ['advisor', 'technician', 'frontdesk', 'hr'] },
      { name: 'get payer', method: 'GET', url: `/jobs/${jobId}/payer`, roles: ['hr', 'procurement'] },
      { name: 'put payer', method: 'PUT', url: `/jobs/${jobId}/payer`, body: { payerType: 'retail', payerPartnerId: null }, roles: ['frontdesk', 'callcenter', 'hr'] },
      { name: 'list qc rounds', method: 'GET', url: `/jobs/${jobId}/qc-rounds`, roles: ['hr', 'procurement'] },
      { name: 'record a failed round', method: 'POST', url: `/jobs/${jobId}/qc-rounds`, body: round({ no_leaks: 'Weep' }), roles: ['hr', 'accountant', 'frontdesk'] },
      { name: 'record a passed round', method: 'POST', url: `/jobs/${jobId}/qc-rounds`, body: round(), roles: ['technician', 'frontdesk', 'hr'] },
      { name: 'release gate', method: 'GET', url: `/jobs/${jobId}/release-gate`, roles: ['hr', 'procurement'] },
    ]
    for (const c of cases) {
      expect((await send(c.method, c.url, null, c.body)).statusCode, `${c.name}: no token`).toBe(401)
      for (const role of c.roles) {
        const res = await send(c.method, c.url, await t(role), c.body)
        expect(res.statusCode, `${c.name} as ${role}: ${res.body}`).toBe(403)
      }
    }
    // the 403s changed nothing
    const after = await versionsOf(estimateId)
    expect(after.find((x) => x.id === sentV.id)!.approvals).toHaveLength(0)
    expect(after.find((x) => x.id === sentV.id)!.status).toBe('sent')
    expect(((await send('GET', `/jobs/${jobId}/payer`, owner)).json() as { payerType: string }).payerType).toBe('retail')
    expect(((await send('GET', `/jobs/${jobId}/qc-rounds`, owner)).json() as { rows: unknown[] }).rows).toHaveLength(0)
  })

  it('the QC role records a failed round and then the passing one against its own user; a technician may not pass', async () => {
    const { jobId } = await cardAtQc()
    const technician = await harness.token('technician')
    const qc = await harness.token('qc')
    expect((await send('POST', `/jobs/${jobId}/qc-rounds`, technician, round())).statusCode).toBe(403)
    const fail = await send('POST', `/jobs/${jobId}/qc-rounds`, qc, round({ road_test: 'Pulls left' }))
    expect(fail.statusCode, fail.body).toBe(201)
    expect(fail.json()).toMatchObject({ round: { roundNo: 1, passed: false }, stage: 'repair' })
    await finishAllLines(jobId)
    expect((await move(jobId, 'qc')).statusCode).toBe(200)
    const pass = await send('POST', `/jobs/${jobId}/qc-rounds`, qc, round())
    expect(pass.statusCode, pass.body).toBe(201)
    expect((pass.json() as { round: { recordedBy: string; roundNo: number } }).round).toMatchObject({ recordedBy: principalId('qc'), roundNo: 2 })
  })
})

/* ───────────────────────────── cross-tenant ─── */

describe('cross-tenant access to every new route', () => {
  it('another tenant gets 404 and changes nothing', async () => {
    const { jobId, estimateId } = await cardAtQc()
    const versions = await versionsOf(estimateId)
    const live = versions.find((v) => v.status === 'decided')!
    const other = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, sub: '01JBBBBBBBBBBBBBBBBBBOWNER' })
    const otherManager = await harness.token('manager', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, sub: '01JBBBBBBBBBBBBBBBBBMANAGR' })
    const before = JSON.stringify(versions)

    const calls: [string, Method, string, unknown?][] = [
      ['list versions', 'GET', `/estimates/${estimateId}/versions`],
      ['create version', 'POST', `/estimates/${estimateId}/versions`, { lines: [PARTS[0]] }],
      ['create supplement', 'POST', `/estimates/${estimateId}/supplements`, { lines: [PARTS[0]] }],
      ['send', 'POST', `/estimate-versions/${live.id}/send`],
      ['request revision', 'POST', `/estimate-versions/${live.id}/request-revision`, { note: 'x' }],
      ['decisions', 'POST', `/estimate-versions/${live.id}/decisions`, { decisions: [{ lineId: live.lines[0]!.id, decision: 'rejected', reason: 'x' }] }],
      ['get payer', 'GET', `/jobs/${jobId}/payer`],
      ['put payer', 'PUT', `/jobs/${jobId}/payer`, { payerType: 'retail', payerPartnerId: null }],
      ['list qc rounds', 'GET', `/jobs/${jobId}/qc-rounds`],
      ['record qc round', 'POST', `/jobs/${jobId}/qc-rounds`, round()],
      ['release gate', 'GET', `/jobs/${jobId}/release-gate`],
    ]
    for (const [name, method, url, body] of calls) {
      for (const token of [other, otherManager]) {
        const res = await send(method, url, token, body)
        expect(res.statusCode, `${name}: ${res.body}`).toBe(404)
      }
    }
    expect(JSON.stringify(await versionsOf(estimateId))).toBe(before)
    expect(((await send('GET', `/jobs/${jobId}/qc-rounds`, owner)).json() as { rows: unknown[] }).rows).toHaveLength(0)

    // foreign partner is not a payer here, and this tenant's partner is not visible to the other
    const otherJob = await send('POST', '/jobs', other, { customerName: 'Other tenant', vehicleLabel: 'Kia Rio', vehiclePlate: 'ABJ 1042', service: 'repair' })
    if (otherJob.statusCode === 201) {
      const foreign = await send('PUT', `/jobs/${(otherJob.json() as { _id: string })._id}/payer`, other, { payerType: 'fleet', payerPartnerId: partnerId })
      expect(foreign.statusCode, foreign.body).toBe(404)
    }
  })
})

/* ───────────────────────────── the payer ─── */

describe('the job payer', () => {
  it('validates the body, needs a partner that exists, and is fixed once repair starts', async () => {
    const { jobId } = await cardAtEstimate()
    expect((await send('PUT', `/jobs/${jobId}/payer`, owner, { payerType: 'fleet', payerPartnerId: null })).statusCode).toBe(400)
    expect((await send('PUT', `/jobs/${jobId}/payer`, owner, { payerType: 'retail', payerPartnerId: partnerId })).statusCode).toBe(400)
    expect((await send('PUT', `/jobs/${jobId}/payer`, owner, { payerType: 'wholesale', payerPartnerId: null })).statusCode).toBe(400)
    expect((await send('PUT', `/jobs/${jobId}/payer`, owner, { payerType: 'fleet', payerPartnerId: ulid() })).statusCode).toBe(404)
    expect((await send('GET', `/jobs/${jobId}/payer`, owner)).json()).toMatchObject({ payerType: 'retail', payerPartnerId: null, awaitingFleetConfirmation: false })

    const ok = await send('PUT', `/jobs/${jobId}/payer`, owner, { payerType: 'insurance', payerPartnerId: partnerId })
    expect(ok.statusCode, ok.body).toBe(200)
    expect(ok.json()).toMatchObject({ payerType: 'insurance', payerPartnerId: partnerId })
    const audit = await platformSql((q) => q`
      select after from audit_log where entity = 'job_card' and entity_id = ${jobId} and after->>'kind' = 'payer_set'`)
    expect(audit).toHaveLength(1)
    expect(audit[0]!.after).toMatchObject({ payerType: 'insurance', payerPartnerId: partnerId })

  })

  it('a retail card still on the legacy flow reports that the release gate does not apply', async () => {
    const { jobId } = await cardAtEstimate()
    const gate = await gateOf(jobId)
    expect(gate).toMatchObject({ applies: false, payerType: 'retail' })
  })
})

/* ───────────────────────────── invoicing ─── */

describe('invoice from an estimate follows the payer decisions', () => {
  it('bills approved lines whole and adjusted lines at the approved amount, never rejected, superseded or rework lines', async () => {
    const { jobId, estimateId, estimateCode } = await cardAtEstimate()
    const v = await sendVersion((await newVersion(estimateId)).id)
    const [pads, fit, paint] = v.lines
    const decided = await send('POST', `/estimate-versions/${v.id}/decisions`, manager, {
      decisions: [
        { lineId: pads!.id, decision: 'approved' },
        { lineId: fit!.id, decision: 'adjusted', approvedHalalas: 20_000, reason: 'Agreed labour rate' },
        { lineId: paint!.id, decision: 'rejected', reason: 'Not covered' },
      ],
    })
    expect((decided.json() as EstimateVersion).status).toBe('decided')

    expect((await send('PATCH', `/estimates/${estimateId}`, advisor, { status: 'sent' })).statusCode).toBe(200)
    const approved = await send('POST', `/estimates/${estimateId}/approve`, owner, {})
    expect(approved.statusCode, approved.body).toBe(200)

    expect((await move(jobId, 'repair')).statusCode).toBe(200)
    await finishAllLines(jobId)
    expect((await move(jobId, 'qc')).statusCode).toBe(200)
    const failed = await send('POST', `/jobs/${jobId}/qc-rounds`, manager, round({ no_leaks: 'Weep at the caliper' }, [{ type: 'labour', description: 'Re-seat caliper', qty: 1 }]))
    expect(failed.statusCode, failed.body).toBe(201)
    await finishAllLines(jobId)
    expect((await move(jobId, 'qc')).statusCode).toBe(200)
    expect((await send('POST', `/jobs/${jobId}/qc-rounds`, manager, round())).statusCode).toBe(201)
    expect((await move(jobId, 'delivery', manager)).statusCode).toBe(200)

    const invoice = await send('POST', `/estimates/${estimateCode}/invoice`, owner, { dueDate: '2031-12-31' })
    expect(invoice.statusCode, invoice.body).toBe(201)
    const lines = await platformSql((q) => q`
      select il.description, il.qty::float as qty, il.unit_price_halalas::int as unit
        from invoice_lines il join invoices i on i.id = il.invoice_id where i.estimate_id = ${estimateId} order by il.sort`)
    expect(lines.map((l) => [l.description, l.qty, l.unit])).toEqual([
      ['Brake pads', 1, 40_000],
      ['Fit pads', 1, 20_000],
    ])
    const [inv] = await platformSql((q) => q`
      select subtotal_halalas::int as s, tax_halalas::int as t, total_halalas::int as total from invoices where estimate_id = ${estimateId}`)
    expect(inv).toEqual({ s: 60_000, t: 9_000, total: 69_000 })
  })

  it('refuses an estimate with an undecided line (409) and bills nothing, rather than billing the pending line', async () => {
    const created = await send('POST', '/estimates', advisor, {
      customerName: 'Wave1 walk-in',
      vehicleLabel: 'Hyundai Elantra',
      lines: [{ description: 'Placeholder', kind: 'labour', qty: 1, unitPriceHalalas: 1_000 }],
    })
    expect(created.statusCode, created.body).toBe(201)
    const est = created.json() as { _id: string; id: string }
    const v = await sendVersion((await newVersion(est._id)).id)
    const half = await send('POST', `/estimate-versions/${v.id}/decisions`, manager, { decisions: [{ lineId: v.lines[0]!.id, decision: 'approved' }] })
    expect((half.json() as EstimateVersion).status).toBe('sent')
    expect((await send('PATCH', `/estimates/${est._id}`, advisor, { status: 'sent' })).statusCode).toBe(200)
    expect((await send('POST', `/estimates/${est._id}/approve`, owner, {})).statusCode).toBe(200)

    const invoice = await send('POST', `/estimates/${est._id}/invoice`, owner, { dueDate: '2031-12-31' })
    expect(invoice.statusCode, invoice.body).toBe(409)
    const [n] = await platformSql((q) => q`select count(*)::int as n from invoices where estimate_id = ${est._id}`)
    expect(n!.n).toBe(0)
  })
})

/* ───────────────────────────── release gate with the garage switches off ─── */

describe('qc -> delivery is refused by the release gate even with every garage stage gate off', () => {
  const GATES = ['FindingsReviewed', 'CustomerApproval', 'WorkDone', 'InvoiceIssued', 'PaidAndSignedOff', 'QcRecorded'] as const
  const allOff = Object.fromEntries(GATES.map((g) => [`workshop.gate${g}`, false]))
  const restore = () =>
    presetOrgDecisions(harness.env, { ...Object.fromEntries(GATES.map((g) => [`workshop.gate${g}`, true])), 'workshop.gateCustomerApproval': false })

  it('refuses on each check alone, naming releaseGate.<check>, and allows once that check is met (retail QC follows the owner ruling)', async () => {
    await presetOrgDecisions(harness.env, allOff)
    try {
      // lines_decided: a supplement nobody decided
      {
        const { jobId, estimateId } = await cardAtQc()
        const sup = (await send('POST', `/estimates/${estimateId}/supplements`, owner, { lines: [{ type: 'part', description: 'Wiper', qty: 1, unitHalalas: 2_000 }] }))
        expect(sup.statusCode, sup.body).toBe(201)
        await sendVersion((sup.json() as EstimateVersion).id)
        expect((await send('POST', `/jobs/${jobId}/qc-rounds`, manager, round())).statusCode).toBe(201)
        const res = await move(jobId, 'delivery', manager)
        expect(res.statusCode, res.body).toBe(422)
        expect(errField(res)).toMatchObject({ code: 'rule_violated', field: 'releaseGate.lines_decided' })
      }
      // qc_passed, retail (owner ruling): with no round the second person's qc -> delivery move is the pass
      {
        const { jobId } = await cardAtQc()
        expect((await move(jobId, 'delivery', manager)).statusCode).toBe(200)
      }
      // qc_passed, retail with a round recorded: a failed latest round blocks, 6/6 releases
      {
        const { jobId } = await cardAtQc()
        expect((await send('POST', `/jobs/${jobId}/qc-rounds`, manager, round({ fluid_levels: 'Coolant low' }))).statusCode).toBe(201)
        expect((await move(jobId, 'qc')).statusCode).toBe(200)
        const failedRound = await move(jobId, 'delivery', manager)
        expect(failedRound.statusCode).toBe(422)
        expect(errField(failedRound).field).toBe('releaseGate.qc_passed')
        expect((await send('POST', `/jobs/${jobId}/qc-rounds`, manager, round())).statusCode).toBe(201)
        expect((await move(jobId, 'delivery', manager)).statusCode).toBe(200)
      }
      // qc_passed, non-retail: always needs six-item QC 6/6, never the bare move
      {
        registerPayerStrategy({ ...retailPayerStrategy, payerType: 'insurance', async releaseChecks() { return [] } })
        try {
          const { jobId } = await cardAtQc()
          expect((await send('PUT', `/jobs/${jobId}/payer`, owner, { payerType: 'insurance', payerPartnerId: partnerId })).statusCode).toBe(422) // payer is fixed once repair starts
          const { jobId: card, estimateId } = await cardAtEstimate()
          await approveAll(await sendVersion((await newVersion(estimateId)).id))
          expect((await send('PUT', `/jobs/${card}/payer`, owner, { payerType: 'insurance', payerPartnerId: partnerId })).statusCode).toBe(200)
          expect((await move(card, 'repair')).statusCode).toBe(200)
          await finishAllLines(card)
          expect((await move(card, 'qc')).statusCode).toBe(200)
          const none = await move(card, 'delivery', manager)
          expect(none.statusCode, none.body).toBe(422)
          expect(errField(none).field).toBe('releaseGate.qc_passed')
          expect(failingKeys(await gateOf(card))).toEqual(['qc_passed'])
          expect((await send('POST', `/jobs/${card}/qc-rounds`, manager, round())).statusCode).toBe(201)
          expect((await move(card, 'delivery', manager)).statusCode).toBe(200)
        } finally {
          unregisterPayerStrategy('insurance')
        }
      }
      // parts_issued: an approved request nobody issued
      {
        const { jobId } = await cardAtQc()
        expect((await send('POST', `/jobs/${jobId}/qc-rounds`, manager, round())).statusCode).toBe(201)
        const requestId = ulid()
        await platformSql((q) => q`
          insert into job_part_requests (id, org_id, branch_id, code, job_card_id, job_code, technician_name, requested_by, description, qty, reason, status, decided_by, decided_at)
          select ${requestId}, org_id, branch_id, ${`PR-${requestId.slice(-6)}`}, id, code, 'Fixture tech', ${principalId('owner')}, 'Gasket', 1, 'Torn gasket', 'approved', ${principalId('manager')}, now()
            from job_cards where id = ${jobId}`)
        const res = await move(jobId, 'delivery', manager)
        expect(res.statusCode).toBe(422)
        expect(errField(res).field).toBe('releaseGate.parts_issued')
        await platformSql((q) => q`update job_part_requests set status = 'declined', decision_note = 'not needed' where id = ${requestId}`)
        expect((await move(jobId, 'delivery', manager)).statusCode).toBe(200)
      }
    } finally {
      await restore()
    }
  })

  it('an extra check from the payer strategy blocks too', async () => {
    registerPayerStrategy({
      ...retailPayerStrategy,
      payerType: 'insurance',
      async releaseChecks() {
        return [{ key: 'insurer_authorisation', ok: false, blockingReason: 'The insurer has not authorised release.', blockingReasonAr: 'لم تأذن شركة التأمين بالتسليم.' }]
      },
    })
    await presetOrgDecisions(harness.env, allOff)
    try {
      const { jobId, estimateId } = await cardAtEstimate()
      // staff may not decide for an insurer, so the lines are decided while the card is retail, then the payer is set
      await approveAll(await sendVersion((await newVersion(estimateId)).id))
      expect((await send('PUT', `/jobs/${jobId}/payer`, owner, { payerType: 'insurance', payerPartnerId: partnerId })).statusCode).toBe(200)
      expect((await move(jobId, 'repair')).statusCode).toBe(200)
      await finishAllLines(jobId)
      expect((await move(jobId, 'qc')).statusCode).toBe(200)
      expect((await send('POST', `/jobs/${jobId}/qc-rounds`, manager, round())).statusCode).toBe(201)

      const gate = await gateOf(jobId)
      expect(gate.canRelease).toBe(false)
      expect(failingKeys(gate)).toEqual(['insurer_authorisation'])
      expect(gate.checks.find((c) => c.key === 'insurer_authorisation')!.blockingReasonAr).toBeTruthy()
      const res = await move(jobId, 'delivery', manager)
      expect(res.statusCode, res.body).toBe(422)
      expect(errField(res).field).toBe('releaseGate.insurer_authorisation')
      expect((res.json() as { error: { message: string } }).error.message).toBe('The insurer has not authorised release.')
      expect((await send('GET', `/jobs/${jobId}`, owner).then((r) => r.json() as { stage: string })).stage).toBe('qc')
    } finally {
      unregisterPayerStrategy('insurance')
      await restore()
    }
  })

  it('a card with every check met releases with the gates off as well as on', async () => {
    await presetOrgDecisions(harness.env, allOff)
    try {
      const { jobId } = await cardAtQc()
      expect((await send('POST', `/jobs/${jobId}/qc-rounds`, manager, round())).statusCode).toBe(201)
      const gate = await gateOf(jobId)
      expect(gate).toMatchObject({ canRelease: true, applies: true })
      expect(gate.checks.map((c) => c.key)).toEqual(['lines_decided', 'qc_passed', 'parts_issued'])
      expect((await move(jobId, 'delivery', manager)).statusCode).toBe(200)
    } finally {
      await restore()
    }
  })
})
