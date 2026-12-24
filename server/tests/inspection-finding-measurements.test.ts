/** FIX-008 · measured readings on an inspection finding.
 *
 *  The inspection board reports what was measured as well as the verdict:
 *  pad thickness and tread depth in millimetres, battery voltage and state of
 *  charge. Migration 0191 gave a finding a `measurements` list of
 *  `{ key, hundredths }`, where the key fixes the unit and the value is an
 *  integer number of hundredths of it.
 *
 *  Covered here, against the database: both write paths store readings (the
 *  bespoke create and the generic PATCH), a finding recorded without one reads
 *  as "not measured" (an empty list, never zero), the contract refuses a reading
 *  it cannot vouch for, readings freeze with the severity once the advisor
 *  has released a finding to the customer, and the database itself refuses a
 *  `measurements` value that is not a list.
 */
import { eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { customers, estimates, inspectionFindings } from '../src/db/schema'
import { systemPrincipal, withTenant, type Tx } from '../src/db/tenant'
import { insertUser, SEED, startHarness, type Harness } from './harness'

let harness: Harness
let customer: { id: string; name: string }

const TECH = '01JFIX008MEASURETECH00001'
const ADVISOR = '01JFIX008MEASUREADVSR0001'
const SUPERVISOR = '01JFIX008MEASURESUPRV0001'
const BOUNDARY = '----fix008MeasurementsBoundary'

function inSeedOrg<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withTenant(harness.handle.db, systemPrincipal(SEED.orgId, 'test'), fn)
}

beforeAll(async () => {
  harness = await startHarness()
  const row = await inSeedOrg(async (tx) => {
    const [found] = await tx
      .select({ id: customers.id, name: customers.name })
      .from(estimates)
      .innerJoin(customers, eq(customers.id, estimates.customerId))
      .where(eq(estimates.code, 'EST-0230'))
      .limit(1)
    return found
  })
  if (!row) throw new Error('seeded EST-0230 names no customer')
  customer = row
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

/** A job card for the seeded customer, assigned to the test technician. */
async function freshJob(code: string): Promise<string> {
  const techRowId = ulid()
  const jobId = ulid()
  await inSeedOrg(async (tx) => {
    await insertUser(tx, { id: TECH, name: 'FIX-008 Technician' })
    await tx.execute(sql`
      insert into technicians (id, org_id, branch_id, name, user_id)
      values (${techRowId}, ${SEED.orgId}, ${SEED.mainBranchId}, 'FIX-008 Technician', ${TECH})
    `)
    await tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_id, customer_name, vehicle_label, service, status, stage, assigned_tech_id)
      values (${jobId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${code}, ${customer.id}, ${customer.name}, 'Toyota Camry', 'general', 'in_progress', 'inspection', ${techRowId})
    `)
  })
  return jobId
}

function record(jobId: string, body: Record<string, unknown> = {}) {
  return tech().then((bearer) =>
    call('POST', `/job-cards/${jobId}/inspection-findings`, bearer, {
      category: 'Brakes & Suspension',
      item: 'Brake Pads',
      severity: 'monitor',
      ...body,
    }),
  )
}

async function storedMeasurements(id: string): Promise<unknown> {
  const [row] = await inSeedOrg((tx) =>
    tx.select({ measurements: inspectionFindings.measurements }).from(inspectionFindings).where(eq(inspectionFindings.id, id)),
  )
  return row?.measurements
}

describe('recording readings', () => {
  it('stores the readings given with a new finding, and serves them back', async () => {
    const jobId = await freshJob('FIX008-CREATE-1')
    const res = await record(jobId, {
      item: 'Battery',
      category: 'Electrical & Lighting',
      measurements: [
        { key: 'battery_voltage', hundredths: 1_250 },
        { key: 'battery_charge', hundredths: 8_200 },
      ],
    })
    expect(res.statusCode, res.body).toBe(201)
    const created = res.json() as { _id: string; measurements: unknown }
    expect(created.measurements).toEqual([
      { key: 'battery_voltage', hundredths: 1_250 },
      { key: 'battery_charge', hundredths: 8_200 },
    ])
    expect(await storedMeasurements(created._id)).toEqual(created.measurements)

    const list = await call('GET', `/inspection-findings?filter[jobCardId]=${jobId}`, await tech())
    expect(list.statusCode, list.body).toBe(200)
    const rows = (list.json() as { rows: { _id: string; measurements: unknown }[] }).rows
    expect(rows.find((row) => row._id === created._id)?.measurements).toEqual(created.measurements)
  })

  it('reads a finding recorded with no reading as not measured — an empty list, never zero', async () => {
    const jobId = await freshJob('FIX008-NONE-1')
    const res = await record(jobId)
    expect(res.statusCode, res.body).toBe(201)
    const created = res.json() as { _id: string; measurements: unknown }
    expect(created.measurements).toEqual([])
    expect(await storedMeasurements(created._id)).toEqual([])
  })

  it('replaces the readings on PATCH, and an empty list clears them', async () => {
    const jobId = await freshJob('FIX008-PATCH-1')
    const created = (await record(jobId)).json() as { _id: string }

    const set = await call('PATCH', `/inspection-findings/${created._id}`, await tech(), {
      measurements: [{ key: 'pad_thickness', hundredths: 300 }],
    })
    expect(set.statusCode, set.body).toBe(200)
    expect((set.json() as { measurements: unknown }).measurements).toEqual([{ key: 'pad_thickness', hundredths: 300 }])

    const revised = await call('PATCH', `/inspection-findings/${created._id}`, await tech(), {
      measurements: [{ key: 'pad_thickness', hundredths: 250 }],
    })
    expect(revised.statusCode, revised.body).toBe(200)
    expect(await storedMeasurements(created._id)).toEqual([{ key: 'pad_thickness', hundredths: 250 }])

    const cleared = await call('PATCH', `/inspection-findings/${created._id}`, await tech(), { measurements: [] })
    expect(cleared.statusCode, cleared.body).toBe(200)
    expect(await storedMeasurements(created._id)).toEqual([])
  })
})

describe('readings the contract cannot vouch for', () => {
  const refused: [string, unknown][] = [
    ['an unknown key', [{ key: 'oil_pressure', hundredths: 100 }]],
    ['a value above the key’s bound (25 mm of pad)', [{ key: 'pad_thickness', hundredths: 2_500 }]],
    ['a charge above 100%', [{ key: 'battery_charge', hundredths: 14_000 }]],
    ['a fraction of a hundredth', [{ key: 'tread_depth', hundredths: 55.5 }]],
    ['a negative reading', [{ key: 'tread_depth', hundredths: -10 }]],
    ['the same key twice', [{ key: 'tread_depth', hundredths: 500 }, { key: 'tread_depth', hundredths: 600 }]],
    ['a unit in the body', [{ key: 'tread_depth', hundredths: 500, unit: 'in' }]],
  ]

  it.each(refused)('refuses %s on create and stores nothing', async (_label, measurements) => {
    const jobId = await freshJob(`FIX008-BAD-${ulid().slice(-6)}`)
    const res = await record(jobId, { measurements })
    expect(res.statusCode, res.body).toBe(400)
    const count = await inSeedOrg((tx) =>
      tx.select({ id: inspectionFindings.id }).from(inspectionFindings).where(eq(inspectionFindings.jobCardId, jobId)),
    )
    expect(count).toHaveLength(0)
  })

  it.each(refused)('refuses %s on PATCH and keeps the stored readings', async (_label, measurements) => {
    const jobId = await freshJob(`FIX008-BADP-${ulid().slice(-6)}`)
    const created = (await record(jobId, { measurements: [{ key: 'pad_thickness', hundredths: 400 }] })).json() as {
      _id: string
    }
    const res = await call('PATCH', `/inspection-findings/${created._id}`, await tech(), { measurements })
    expect(res.statusCode, res.body).toBe(400)
    expect(await storedMeasurements(created._id)).toEqual([{ key: 'pad_thickness', hundredths: 400 }])
  })
})

describe('once a finding is released to the customer', () => {
  it('freezes its readings with its severity', async () => {
    const jobId = await freshJob('FIX008-FREEZE-1')
    const estimate = await call('POST', '/estimates', await advisor(), {
      jobCardId: jobId,
      customerId: customer.id,
      customerName: customer.name,
      vehicleLabel: 'Toyota Camry',
      lines: [{ description: 'Oil service', kind: 'labour', qty: 1, unitPriceHalalas: 20_000 }],
    })
    expect(estimate.statusCode, estimate.body).toBe(201)
    const estimateId = (estimate.json() as { _id: string })._id

    const created = (
      await record(jobId, { severity: 'attention', measurements: [{ key: 'pad_thickness', hundredths: 200 }] })
    ).json() as { _id: string }

    const pre = `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="pads.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`
    const photo = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/inspection-findings/${created._id}/media`,
      headers: { authorization: `Bearer ${await tech()}`, 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
      payload: Buffer.concat([Buffer.from(pre), Buffer.from('fix008-pads'), Buffer.from(`\r\n--${BOUNDARY}--\r\n`)]),
    })
    expect(photo.statusCode, photo.body).toBe(201)
    const check = await call('POST', `/inspection-findings/${created._id}/request-check`, await tech(), { note: 'Pads at 2 mm.' })
    expect(check.statusCode, check.body).toBe(200)
    const decided = await call('POST', `/inspection-findings/${created._id}/supervisor-decision`, await supervisor(), {
      decision: 'approve',
      note: 'Customer should hear this.',
    })
    expect(decided.statusCode, decided.body).toBe(200)
    const released = await call('POST', `/inspection-findings/${created._id}/advisor-release`, await advisor(), {
      estimateId,
      customerNote: 'Your front brake pads are worn and should be replaced.',
      lineDescription: 'Replace front brake pads',
      lineDescriptionAr: 'استبدال فحمات الفرامل الأمامية',
      priceHalalas: 45_000,
    })
    expect(released.statusCode, released.body).toBe(200)

    const rewrite = await call('PATCH', `/inspection-findings/${created._id}`, await tech(), {
      measurements: [{ key: 'pad_thickness', hundredths: 600 }],
    })
    expect(rewrite.statusCode, rewrite.body).toBe(409)
    expect(await storedMeasurements(created._id)).toEqual([{ key: 'pad_thickness', hundredths: 200 }])

    /* The shop-only note is still the technician's to edit. */
    const note = await call('PATCH', `/inspection-findings/${created._id}`, await tech(), { internalNote: 'Rechecked.' })
    expect(note.statusCode, note.body).toBe(200)
  })
})

describe('the database', () => {
  it('refuses a measurements value that is not a list', async () => {
    const jobId = await freshJob('FIX008-CHECK-1')
    const created = (await record(jobId)).json() as { _id: string }
    const failure = await inSeedOrg((tx) =>
      tx.execute(sql`update inspection_findings set measurements = '{"key":"tread_depth"}'::jsonb where id = ${created._id}`),
    ).then(
      () => null,
      (error: unknown) => error as { code?: string; cause?: { code?: string; constraint_name?: string } },
    )
    const pg = failure?.cause ?? failure
    expect(pg?.code, 'expected a check_violation').toBe('23514')
    expect((pg as { constraint_name?: string } | null)?.constraint_name).toBe('inspection_findings_measurements_array')
    expect(await storedMeasurements(created._id)).toEqual([])
  })

  it.each([
    ['a negative value', '[{"key":"tread_depth","hundredths":-5}]'],
    ['a fraction of a hundredth', '[{"key":"tread_depth","hundredths":5.5}]'],
    ['a value that is not a number', '[{"key":"tread_depth","hundredths":"5"}]'],
    ['a reading with no value', '[{"key":"tread_depth"}]'],
  ])('refuses %s written straight to the table', async (_label, value) => {
    const jobId = await freshJob(`FIX008-WHOLE-${ulid().slice(-6)}`)
    const created = (await record(jobId)).json() as { _id: string }
    const failure = await inSeedOrg((tx) =>
      tx.execute(sql`update inspection_findings set measurements = ${value}::jsonb where id = ${created._id}`),
    ).then(
      () => null,
      (error: unknown) => error as { code?: string; cause?: { code?: string; constraint_name?: string } },
    )
    const pg = failure?.cause ?? failure
    expect(pg?.code, 'expected a check_violation').toBe('23514')
    expect((pg as { constraint_name?: string } | null)?.constraint_name).toBe('inspection_findings_measurements_whole')
    expect(await storedMeasurements(created._id)).toEqual([])
  })
})
