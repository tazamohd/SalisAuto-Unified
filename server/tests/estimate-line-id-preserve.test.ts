/** C2 follow-up (PR #316) — `PATCH /estimates/:id` preserves line ids.
 *
 *  The line editors save through a full-replace PATCH, and the route used to
 *  delete every line and mint fresh ids — so anything pointing at a line, above
 *  all a released inspection finding's `estimateLineId`, was orphaned by the
 *  first unrelated edit after the release. A submitted line may now carry the
 *  `_id` of the existing line it updates; that line keeps its id, and only
 *  lines without one (or naming a line that is not this estimate's own) are
 *  inserted fresh.
 *
 *  Against a real PostgreSQL: the `_id` ownership check is the tenant-scoped
 *  select under RLS inside `withTenant`, which is exactly what the cross-tenant
 *  case here has to prove.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { customers, estimateLines, estimates, inspectionFindings } from '../src/db/schema'
import { systemPrincipal, withTenant, type Tx } from '../src/db/tenant'
import { insertUser, SEED, startHarness, type Harness } from './harness'

let harness: Harness
let customer: { id: string; name: string; phone: string }

const TECH = '01JC2LINEIDTECHN000000001'
const ADVISOR = '01JC2LINEIDADVSR000000001'
const SUPERVISOR = '01JC2LINEIDSUPRV000000001'

const PHOTO = Buffer.from('c2-line-id-photo-evidence')
const BOUNDARY = '----c2LineIdBoundary'

function inSeedOrg<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withTenant(harness.handle.db, systemPrincipal(SEED.orgId, 'test'), fn)
}

beforeAll(async () => {
  harness = await startHarness()
  const row = await inSeedOrg(async (tx) => {
    const [found] = await tx
      .select({ id: customers.id, name: customers.name, phone: customers.phone })
      .from(estimates)
      .innerJoin(customers, eq(customers.id, estimates.customerId))
      .where(eq(estimates.code, 'EST-0230'))
      .limit(1)
    return found
  })
  if (!row?.phone) throw new Error('seeded EST-0230 names no customer with a phone')
  customer = { id: row.id, name: row.name, phone: row.phone }
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const tech = () => harness.token('technician', { sub: TECH })
const advisor = () => harness.token('advisor', { sub: ADVISOR })
const supervisor = () => harness.token('manager', { sub: SUPERVISOR })

async function call(method: 'GET' | 'POST' | 'PATCH', url: string, bearer: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

interface LineRow {
  id: string
  description: string
  qty: number
  unitPriceHalalas: number
  kind: string
  descriptionAr: string | null
  partSku: string | null
  sort: number
}

async function linesOf(estimateId: string, bearer: string): Promise<LineRow[]> {
  const res = await call('GET', `/estimates/${estimateId}/lines`, bearer)
  expect(res.statusCode, res.body).toBe(200)
  return (res.json() as { rows: LineRow[] }).rows
}

/** The submitted shape of an existing line: its fields plus its own `_id`. */
function resubmit(row: LineRow): Record<string, unknown> {
  return {
    _id: row.id,
    description: row.description,
    ...(row.descriptionAr ? { descriptionAr: row.descriptionAr } : {}),
    kind: row.kind === 'labour' ? 'labour' : 'part',
    qty: row.qty,
    unitPriceHalalas: row.unitPriceHalalas,
    ...(row.partSku ? { partSku: row.partSku } : {}),
  }
}

async function freshEstimate(bearer: string, lines?: unknown[]): Promise<string> {
  const res = await call('POST', '/estimates', bearer, {
    customerName: 'Line Id Customer',
    vehicleLabel: 'Toyota Camry 2021',
    lines: lines ?? [
      { description: 'Oil service', kind: 'labour', qty: 1, unitPriceHalalas: 20_000 },
      { description: 'Oil filter', kind: 'part', qty: 1, unitPriceHalalas: 4_500 },
      { description: 'Air filter', kind: 'part', qty: 1, unitPriceHalalas: 6_000 },
    ],
  })
  expect(res.statusCode, res.body).toBe(201)
  return (res.json() as { _id: string })._id
}

describe('PATCH keeps the ids of lines resubmitted with their _id', () => {
  it('editing one line’s price keeps every line’s id — its own included — and re-prices', async () => {
    const bearer = await advisor()
    const estimateId = await freshEstimate(bearer)
    const before = await linesOf(estimateId, bearer)
    expect(before).toHaveLength(3)

    const edited = before[1] as LineRow
    const res = await call('PATCH', `/estimates/${estimateId}`, bearer, {
      lines: before.map((row) => (row.id === edited.id ? { ...resubmit(row), unitPriceHalalas: 9_900 } : resubmit(row))),
    })
    expect(res.statusCode, res.body).toBe(200)

    const after = await linesOf(estimateId, bearer)
    expect(after.map((row) => row.id)).toEqual(before.map((row) => row.id))
    const editedAfter = after.find((row) => row.id === edited.id)
    expect(editedAfter?.unitPriceHalalas).toBe(9_900)
    /* The server still prices the header itself, from the stored lines. */
    const estimate = (await call('GET', `/estimates/${estimateId}`, bearer)).json() as { subtotalHalalas: number }
    expect(estimate.subtotalHalalas).toBe(20_000 + 9_900 + 6_000)
  })

  it('a removed line disappears, a new line gets a fresh id, kept ones stay', async () => {
    const bearer = await advisor()
    const estimateId = await freshEstimate(bearer)
    const before = await linesOf(estimateId, bearer)
    const [keep1, drop, keep2] = before as [LineRow, LineRow, LineRow]

    const res = await call('PATCH', `/estimates/${estimateId}`, bearer, {
      lines: [
        resubmit(keep1),
        resubmit(keep2),
        { description: 'Cabin filter', kind: 'part', qty: 1, unitPriceHalalas: 3_000 },
      ],
    })
    expect(res.statusCode, res.body).toBe(200)

    const after = await linesOf(estimateId, bearer)
    expect(after).toHaveLength(3)
    const ids = after.map((row) => row.id)
    expect(ids).toContain(keep1.id)
    expect(ids).toContain(keep2.id)
    expect(ids).not.toContain(drop.id)
    const added = after.find((row) => row.description === 'Cabin filter')
    expect(added).toBeTruthy()
    expect([keep1.id, keep2.id, drop.id]).not.toContain(added?.id)
    /* The dropped row is gone from the table, not just the listing. */
    const rows = await inSeedOrg((tx) => tx.select({ id: estimateLines.id }).from(estimateLines).where(eq(estimateLines.id, drop.id)))
    expect(rows).toHaveLength(0)
  })

  it('a duplicated _id keeps the id once and mints a fresh one for the double', async () => {
    const bearer = await advisor()
    const estimateId = await freshEstimate(bearer)
    const before = await linesOf(estimateId, bearer)
    const first = before[0] as LineRow

    const res = await call('PATCH', `/estimates/${estimateId}`, bearer, {
      lines: [...before.map(resubmit), { ...resubmit(first), description: 'Oil service (again)' }],
    })
    expect(res.statusCode, res.body).toBe(200)
    const after = await linesOf(estimateId, bearer)
    expect(after).toHaveLength(4)
    expect(after.filter((row) => row.id === first.id)).toHaveLength(1)
  })

  it('still refuses the whole edit on an approved estimate (409), ids untouched', async () => {
    const bearer = await advisor()
    const estimateId = await freshEstimate(bearer)
    const before = await linesOf(estimateId, bearer)
    const sent = await call('PATCH', `/estimates/${estimateId}`, bearer, { status: 'sent' })
    expect(sent.statusCode, sent.body).toBe(200)
    const approved = await call('POST', `/estimates/${estimateId}/approve`, await supervisor())
    expect(approved.statusCode, approved.body).toBe(200)

    const res = await call('PATCH', `/estimates/${estimateId}`, bearer, {
      lines: before.map((row) => ({ ...resubmit(row), unitPriceHalalas: 1 })),
    })
    expect(res.statusCode, res.body).toBe(409)
    const after = await linesOf(estimateId, bearer)
    expect(after.map((row) => row.id)).toEqual(before.map((row) => row.id))
    expect(after.map((row) => row.unitPriceHalalas)).toEqual(before.map((row) => row.unitPriceHalalas))
  })
})

describe('a released inspection finding survives an unrelated edit', () => {
  /* The GL-06 helpers, as `inspection-finding-review.test.ts` runs them:
   * technician records with a photo, supervisor approves, advisor releases the
   * finding onto the estimate — which is what writes `estimateLineId`. */
  async function uploadPhoto(findingId: string, bearer: string) {
    const pre = `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="finding.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`
    const res = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/inspection-findings/${findingId}/media`,
      headers: { authorization: `Bearer ${bearer}`, 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
      payload: Buffer.concat([Buffer.from(pre), PHOTO, Buffer.from(`\r\n--${BOUNDARY}--\r\n`)]),
    })
    expect(res.statusCode, res.body).toBe(201)
  }

  async function freshJob(code: string): Promise<string> {
    const techRowId = ulid()
    const jobId = ulid()
    await inSeedOrg(async (tx) => {
      await insertUser(tx, { id: TECH, name: 'C2 Line-Id Technician' })
      await tx.execute(sql`
        insert into technicians (id, org_id, branch_id, name, user_id)
        values (${techRowId}, ${SEED.orgId}, ${SEED.mainBranchId}, 'C2 Line-Id Technician', ${TECH})
      `)
      await tx.execute(sql`
        insert into job_cards (id, org_id, branch_id, code, customer_id, customer_name, vehicle_label, service, status, stage, assigned_tech_id)
        values (${jobId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${code}, ${customer.id}, ${customer.name}, 'Toyota Camry', 'general', 'in_progress', 'inspection', ${techRowId})
      `)
    })
    return jobId
  }

  it('the finding’s estimateLineId still resolves to a live line after the edit', async () => {
    const bearer = await advisor()
    const jobId = await freshJob('C2LN-FND-1')
    const created = await call('POST', '/estimates', bearer, {
      jobCardId: jobId,
      customerId: customer.id,
      customerName: customer.name,
      vehicleLabel: 'Toyota Camry',
      lines: [{ description: 'Oil service', kind: 'labour', qty: 1, unitPriceHalalas: 20_000 }],
    })
    expect(created.statusCode, created.body).toBe(201)
    const estimateId = (created.json() as { _id: string })._id

    const recorded = await call('POST', `/job-cards/${jobId}/inspection-findings`, await tech(), {
      category: 'Brakes & Suspension',
      item: 'Front brake pads',
      severity: 'attention',
      customerNote: 'Technician draft wording.',
    })
    expect(recorded.statusCode, recorded.body).toBe(201)
    const findingId = (recorded.json() as { _id: string })._id
    await uploadPhoto(findingId, await tech())
    const asked = await call('POST', `/inspection-findings/${findingId}/request-check`, await tech(), {})
    expect(asked.statusCode, asked.body).toBe(200)
    const decided = await call('POST', `/inspection-findings/${findingId}/supervisor-decision`, await supervisor(), {
      decision: 'approve',
      note: 'Customer should hear this.',
    })
    expect(decided.statusCode, decided.body).toBe(200)
    const released = await call('POST', `/inspection-findings/${findingId}/advisor-release`, bearer, {
      estimateId,
      customerNote: 'Your front brake pads are worn and should be replaced for safety.',
      lineDescription: 'Replace front brake pads',
      lineDescriptionAr: 'استبدال فحمات الفرامل الأمامية',
      priceHalalas: 45_000,
    })
    expect(released.statusCode, released.body).toBe(200)
    const lineId = (released.json() as { estimateLineId: string }).estimateLineId
    expect(lineId).toEqual(expect.any(String))

    /* The unrelated edit: the oil-service line's price changes; every line is
     * resubmitted with its _id, exactly as the editors now save. */
    const lines = await linesOf(estimateId, bearer)
    const edit = await call('PATCH', `/estimates/${estimateId}`, bearer, {
      lines: lines.map((row) => (row.description === 'Oil service' ? { ...resubmit(row), unitPriceHalalas: 25_000 } : resubmit(row))),
    })
    expect(edit.statusCode, edit.body).toBe(200)

    const [finding] = await inSeedOrg((tx) =>
      tx.select({ estimateLineId: inspectionFindings.estimateLineId }).from(inspectionFindings).where(eq(inspectionFindings.id, findingId)),
    )
    expect(finding?.estimateLineId).toBe(lineId)
    const [line] = await inSeedOrg((tx) =>
      tx
        .select()
        .from(estimateLines)
        .where(and(eq(estimateLines.id, String(finding?.estimateLineId)), isNull(estimateLines.deletedAt))),
    )
    expect(line?.estimateId).toBe(estimateId)
    expect(line?.description).toBe('Replace front brake pads')
    expect(line?.unitPriceHalalas).toBe(45_000)
  })
})

describe('an _id that is not this estimate’s own is never honoured', () => {
  it('another estimate’s line id (same tenant) gets a fresh id, and the victim line is untouched', async () => {
    const bearer = await advisor()
    const victimEstimate = await freshEstimate(bearer)
    const victimLine = (await linesOf(victimEstimate, bearer))[0] as LineRow
    const attackerEstimate = await freshEstimate(bearer, [
      { description: 'Alignment', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 },
    ])

    const res = await call('PATCH', `/estimates/${attackerEstimate}`, bearer, {
      lines: [{ _id: victimLine.id, description: 'Hijacked line', kind: 'labour', qty: 1, unitPriceHalalas: 1 }],
    })
    expect(res.statusCode, res.body).toBe(200)
    const after = await linesOf(attackerEstimate, bearer)
    expect(after).toHaveLength(1)
    expect(after[0]?.id).not.toBe(victimLine.id)

    const victimAfter = await linesOf(victimEstimate, bearer)
    const untouched = victimAfter.find((row) => row.id === victimLine.id)
    expect(untouched?.description).toBe(victimLine.description)
    expect(untouched?.unitPriceHalalas).toBe(victimLine.unitPriceHalalas)
  })

  it('another tenant’s line id gets a fresh id too, through the same RLS-bounded lookup', async () => {
    const bearer = await advisor()
    const victimEstimate = await freshEstimate(bearer)
    const victimLine = (await linesOf(victimEstimate, bearer))[0] as LineRow

    const stranger = await harness.token('manager', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const created = await call('POST', '/estimates', stranger, {
      customerName: 'Neighbour Customer',
      vehicleLabel: 'Nissan Patrol',
      lines: [{ description: 'Diagnosis', kind: 'labour', qty: 1, unitPriceHalalas: 5_000 }],
    })
    expect(created.statusCode, created.body).toBe(201)
    const strangerEstimate = (created.json() as { _id: string })._id

    const res = await call('PATCH', `/estimates/${strangerEstimate}`, stranger, {
      lines: [{ _id: victimLine.id, description: 'Cross-tenant grab', kind: 'labour', qty: 1, unitPriceHalalas: 1 }],
    })
    expect(res.statusCode, res.body).toBe(200)
    const after = await linesOf(strangerEstimate, stranger)
    expect(after).toHaveLength(1)
    expect(after[0]?.id).not.toBe(victimLine.id)

    /* The seed org's line is exactly as it was. */
    const untouched = (await linesOf(victimEstimate, bearer)).find((row) => row.id === victimLine.id)
    expect(untouched?.description).toBe(victimLine.description)
    expect(untouched?.unitPriceHalalas).toBe(victimLine.unitPriceHalalas)
  })
})
