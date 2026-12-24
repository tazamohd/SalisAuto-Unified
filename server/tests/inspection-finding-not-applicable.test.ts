/** A check that does not apply to the vehicle, saved (migration 0201).
 *
 *  `na` is an answer, not a rung of the severity ladder. Covered against the
 *  database: it is stored by both write paths and read back; it carries no
 *  reading, estimate line or review, refused with the field named and, past the
 *  API, by the table's own CHECK; and it is in no count, ranking or report.
 */
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { systemPrincipal, withTenant, type Tx } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

function inSeedOrg<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withTenant(harness.handle.db, systemPrincipal(SEED.orgId, 'test'), fn)
}

async function call(method: 'GET' | 'POST' | 'PATCH', url: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${await harness.token('manager')}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

async function freshJob(vehicleId: string | null = null): Promise<string> {
  const id = ulid()
  await inSeedOrg((tx) =>
    tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_id, vehicle_label, service, status, stage)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${id.slice(-8)}, 'N/A Fixture', ${vehicleId}, ${`Car ${id}`}, 'general', 'in_progress', 'inspection')
    `),
  )
  return id
}

async function freshVehicle(plate: string): Promise<string> {
  const id = ulid()
  await inSeedOrg((tx) =>
    tx.execute(sql`
      insert into vehicles (id, org_id, branch_id, plate, make_model)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${plate}, 'Toyota Camry')
    `),
  )
  return id
}

const record = (jobId: string, body: Record<string, unknown> = {}) =>
  call('POST', `/job-cards/${jobId}/inspection-findings`, {
    category: 'Tires & Wheels',
    item: 'Tire Tread',
    severity: 'na',
    ...body,
  })

async function recorded(jobId: string, body: Record<string, unknown> = {}): Promise<string> {
  const res = await record(jobId, body)
  expect(res.statusCode, res.body).toBe(201)
  return (res.json() as { _id: string })._id
}

const READING = [{ key: 'tread_depth', hundredths: 400 }]
const fieldOf = (res: { json: () => unknown }) => (res.json() as { error: { field?: string } }).error.field

describe('saving a check as not applicable', () => {
  it('stores it, serves it back, and lets a result replace it', async () => {
    const jobId = await freshJob()
    const id = await recorded(jobId)

    const list = await call('GET', `/inspection-findings?filter[jobCardId]=${jobId}`)
    expect((list.json() as { rows: { _id: string; severity: string }[] }).rows).toMatchObject([{ _id: id, severity: 'na' }])

    const replaced = await call('PATCH', `/inspection-findings/${id}`, { severity: 'ok', measurements: READING })
    expect(replaced.statusCode, replaced.body).toBe(200)
    expect(replaced.json()).toMatchObject({ severity: 'ok', measurements: READING })
  })

  it('takes a plain result back to not applicable', async () => {
    const id = await recorded(await freshJob(), { severity: 'ok' })
    const res = await call('PATCH', `/inspection-findings/${id}`, { severity: 'na' })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ severity: 'na' })
  })
})

describe('what it may not carry', () => {
  it('refuses a reading on create, on marking a measured check, and on a check already marked', async () => {
    const jobId = await freshJob()
    const created = await record(jobId, { measurements: READING })
    expect(created.statusCode, created.body).toBe(422)
    expect(fieldOf(created)).toBe('measurements')

    const measured = await recorded(jobId, { severity: 'ok', measurements: READING })
    const marked = await call('PATCH', `/inspection-findings/${measured}`, { severity: 'na' })
    expect(marked.statusCode, marked.body).toBe(422)
    expect(fieldOf(marked)).toBe('measurements')

    const na = await recorded(jobId, { item: 'Tire Pressure' })
    const read = await call('PATCH', `/inspection-findings/${na}`, { measurements: READING })
    expect(read.statusCode, read.body).toBe(422)
  })

  it('refuses an estimate line', async () => {
    const id = await recorded(await freshJob())
    const res = await call('PATCH', `/inspection-findings/${id}`, { estimateLineId: ulid() })
    expect(res.statusCode, res.body).toBe(422)
    expect(fieldOf(res)).toBe('estimateLineId')
  })

  it('never enters the review, photo or not', async () => {
    const id = await recorded(await freshJob())
    const res = await call('POST', `/inspection-findings/${id}/request-check`, {})
    expect(res.statusCode, res.body).toBe(422)
    expect(fieldOf(res)).toBe('severity')
  })

  it.each([
    ['a reading', sql`measurements = '[{"key":"tread_depth","hundredths":400}]'::jsonb`],
    ['an estimate line', sql`estimate_line_id = '01JNOTAPPLICABLELINE000001'`],
    ['a review', sql`review_status = 'check_requested', check_requested_by = '01JNOTAPPLICABLEUSER000001', check_requested_at = now()`],
  ])('is refused by the table itself with %s', async (_label, change) => {
    const id = await recorded(await freshJob())
    const failure = await inSeedOrg((tx) =>
      tx.execute(sql`update inspection_findings set ${change} where id = ${id}`),
    ).then(
      () => null,
      (error: unknown) => error as { cause?: { code?: string; constraint_name?: string } },
    )
    expect(failure?.cause).toMatchObject({ code: '23514', constraint_name: 'inspection_findings_na_bare' })
  })
})

describe('where it is left out', () => {
  it('counts in no tile of the inspections summary', async () => {
    const before = (await call('GET', '/inspection-findings/summary')).json()
    await recorded(await freshJob())
    expect((await call('GET', '/inspection-findings/summary')).json()).toEqual(before)
  })

  it('is not in the health-check report', async () => {
    const jobId = await freshJob()
    await recorded(jobId)
    const worn = await recorded(jobId, { item: 'Tire Pressure', severity: 'monitor' })
    const report = await call('GET', `/jobs/${jobId}/health-check-report`)
    expect(report.statusCode, report.body).toBe(200)
    expect((report.json() as { findings: { id: string }[] }).findings.map((finding) => finding.id)).toEqual([worn])
  })

  it('is no sign of a vehicle’s health: a later card of nothing but N/A does not hide the last real inspection', async () => {
    const vehicleId = await freshVehicle('NAP 1971')
    await recorded(await freshJob(vehicleId), { severity: 'unsafe' })
    const read = async () => {
      const res = await call('GET', '/vehicle-health')
      expect(res.statusCode, res.body).toBe(200)
      return (res.json() as { rows: Record<string, unknown>[] }).rows.find((row) => row.plate === 'NAP 1971')
    }
    const before = await read()
    expect(before).toMatchObject({ worstFinding: 'unsafe' })
    await recorded(await freshJob(vehicleId))
    expect(await read()).toEqual(before)
  })
})
