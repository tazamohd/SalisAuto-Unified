/** Predictive, forecasting & optimization read models (BLK-013 wave 2, pack AJ).
 *
 *  Each endpoint is checked on data this file constructs — backdated stock
 *  issues, invoices with known part baskets, a vehicle with known service
 *  dates, trouble-code readings, appointments on an empty date — so the
 *  expected figures are worked by hand, not read back from the seed. Then the
 *  configuration contract (an unset parameter is reported with its decision
 *  id and the figure that needs it is absent), tenant isolation against the
 *  neighbouring organization (a foreign id is 404, never 403), and RBAC
 *  refusal. And the one write the screens lead to: accepting a technician
 *  recommendation is the ordinary job-card update.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { SEED, startHarness, type Harness } from './harness'
import type { Tx } from '../src/db/tenant'

let h: Harness
const API = '/api/v1'

async function call(method: 'GET' | 'POST' | 'PATCH' | 'PUT', url: string, token: string, body?: unknown) {
  const res = await h.app.inject({
    method,
    url: `${API}${url}`,
    headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: body as object }),
  })
  return { status: res.statusCode, body: res.json() as any }
}

async function put(key: string, value: unknown) {
  const owner = await h.token('owner')
  const res = await call('PUT', `/org-decisions/${key}`, owner, { value })
  expect(res.status, JSON.stringify(res.body)).toBe(200)
}

/** Writes as the organization, under RLS, with a chosen `created_at` — the
 *  one thing the API rightly never lets a caller set. */
async function asOrg(fn: (tx: Tx) => Promise<void>, orgId: string = SEED.orgId): Promise<void> {
  await h.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    await fn(tx as unknown as Tx)
  })
}

const DAY = 86_400_000
const daysAgo = (days: number, hours = 1) => new Date(Date.now() - days * DAY - hours * 3_600_000).toISOString()
const isoDay = (d: string) => d.slice(0, 10)

const neighbour = (role: 'owner' | 'manager' = 'owner') =>
  h.token(role, { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, sub: '01JBBBBBBBBBBBBBBBBBBUSR99' })

const ids = {
  part: '',
  pricedHigh: '',
  pricedLow: '',
  vehicle: ulid(),
  vehicleSingle: ulid(),
  vehicleNone: ulid(),
  job: ulid(),
  techBrakes1: ulid(),
  techBrakes2: ulid(),
  techEngine: ulid(),
  device1: ulid(),
  device2: ulid(),
}
const MAKE = 'AJTest Coupe'

async function createPart(sku: string, priceHalalas: number, costHalalas: number, openingStock = 100): Promise<string> {
  const owner = await h.token('owner')
  const res = await call('POST', '/inventory', owner, { name: `AJ part ${sku}`, sku, priceHalalas, costHalalas, openingStock })
  expect(res.status, JSON.stringify(res.body)).toBe(201)
  return res.body._id as string
}

beforeAll(async () => {
  h = await startHarness()
  ids.part = await createPart('AJ-FC-1', 5_000, 3_000)
  ids.pricedHigh = await createPart('AJ-PR-HI', 10_000, 6_000)
  ids.pricedLow = await createPart('AJ-PR-LO', 7_000, 6_000)

  await asOrg(async (tx) => {
    const org = SEED.orgId
    const branch = SEED.mainBranchId
    /* Stock issues for AJ-FC-1, three rolling weeks back from now:
     * bucket 2 → 2, bucket 1 → 4, bucket 0 → 6 (5 + 1). Plus movements that
     * must NOT count: a receipt, a transfer, and an issue outside the window. */
    const movement = (type: string, qty: number, delta: number, at: string) =>
      tx.execute(sql`insert into inventory_movements (id, org_id, branch_id, part_id, type, qty, delta, created_at)
                     values (${ulid()}, ${org}, ${branch}, ${ids.part}, ${type}, ${qty}, ${delta}, ${at})`)
    await movement('out', 2, -2, daysAgo(15))
    await movement('out', 4, -4, daysAgo(8))
    await movement('out', 5, -5, daysAgo(1))
    await movement('out', 1, -1, daysAgo(3))
    await movement('in', 50, 50, daysAgo(2))
    await movement('transfer', 7, -7, daysAgo(2))
    await movement('out', 40, -40, daysAgo(30))

    /* Vehicles: one with three services 70 days apart, one with a single
     * service, one with none. */
    await tx.execute(sql`insert into vehicles (id, org_id, branch_id, plate, make_model) values
      (${ids.vehicle}, ${org}, ${branch}, 'AJ 1001', ${MAKE}),
      (${ids.vehicleSingle}, ${org}, ${branch}, 'AJ 1002', ${MAKE}),
      (${ids.vehicleNone}, ${org}, ${branch}, 'AJ 1003', 'AJTest Van')`)
    const job = (id: string, vehicle: string | null, service: string, status: string, at: string, tech: string | null = null) =>
      tx.execute(sql`insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_id, vehicle_label, service, status, assigned_tech_id, created_at)
                     values (${id}, ${org}, ${branch}, ${`AJ${id.slice(-6)}`}, 'AJ Customer', ${vehicle}, ${MAKE}, ${service}, ${status}, ${tech}, ${at})`)
    const past1 = ulid()
    const past2 = ulid()
    await job(past1, ids.vehicle, 'maintenance', 'delivered', daysAgo(200))
    await job(past2, ids.vehicle, 'maintenance', 'delivered', daysAgo(130))
    await job(ulid(), ids.vehicle, 'maintenance', 'cancelled', daysAgo(100)) // cancelled: not a service
    await job(ids.job, ids.vehicle, 'repair', 'pending', daysAgo(60))
    await job(ulid(), ids.vehicleSingle, 'maintenance', 'delivered', daysAgo(30))

    /* Technicians, and open work assigned to them. */
    await tx.execute(sql`insert into technicians (id, org_id, branch_id, name, specialty) values
      (${ids.techBrakes1}, ${org}, ${branch}, 'AJ Faisal', 'AJ Brakes'),
      (${ids.techBrakes2}, ${org}, ${branch}, 'AJ Bandar', 'AJ Brakes'),
      (${ids.techEngine}, ${org}, ${branch}, 'AJ Yousef', 'AJ Engine')`)
    await job(ulid(), null, 'repair', 'pending', daysAgo(1), ids.techBrakes1)
    await job(ulid(), null, 'repair', 'in_progress', daysAgo(1), ids.techBrakes1)
    await job(ulid(), null, 'repair', 'pending', daysAgo(1), ids.techBrakes2)
    await job(ulid(), null, 'repair', 'completed', daysAgo(5), ids.techEngine)

    /* Invoices with known part baskets:
     *   inv1 {A,B} Coupe · inv2 {A,B} Coupe · inv3 {A,C} Coupe · inv4 {B}
     *   draft {A,C} and cancelled {A,C}: not history.
     * counts A 3, B 3, C 1; AB 2, AC 1. */
    const invoice = async (status: string, skus: string[], vehicle: string | null, jobId: string | null = null) => {
      const id = ulid()
      await tx.execute(sql`insert into invoices (id, org_id, branch_id, code, customer_name, vehicle_id, job_card_id, due_date, status, issued_at)
                           values (${id}, ${org}, ${branch}, ${`AJ-INV-${id.slice(-8)}`}, 'AJ Customer', ${vehicle}, ${jobId}, '2026-01-31', ${status}, ${daysAgo(20)})`)
      let sort = 0
      for (const sku of skus) {
        await tx.execute(sql`insert into invoice_lines (id, org_id, branch_id, invoice_id, description, kind, qty, unit_price_halalas, part_sku, sort)
                             values (${ulid()}, ${org}, ${branch}, ${id}, ${`AJ line ${sku}`}, 'part', 1, 1000, ${sku}, ${sort++})`)
      }
      await tx.execute(sql`insert into invoice_lines (id, org_id, branch_id, invoice_id, description, kind, qty, unit_price_halalas, part_sku, sort)
                           values (${ulid()}, ${org}, ${branch}, ${id}, 'AJ labour', 'labour', 1, 5000, 'AJ-LAB', ${sort})`)
    }
    await invoice('paid', ['AJ-A', 'AJ-B'], ids.vehicle)
    await invoice('unpaid', ['AJ-A', 'AJ-B'], ids.vehicle)
    await invoice('partial', ['AJ-A', 'AJ-C'], ids.vehicleSingle)
    await invoice('paid', ['AJ-B'], null)
    await invoice('draft', ['AJ-A', 'AJ-C'], ids.vehicle)
    await invoice('cancelled', ['AJ-A', 'AJ-C'], ids.vehicle)
    /* Price history for AJ-PR-HI. */
    await invoice('paid', ['AJ-PR-HI'], null)

    /* The job for the recommender carries part A on its estimate. */
    const estimate = ulid()
    await tx.execute(sql`insert into estimates (id, org_id, branch_id, code, job_card_id, customer_name, vehicle_id, vehicle_label, status)
                         values (${estimate}, ${org}, ${branch}, ${`AJ-EST-${estimate.slice(-6)}`}, ${ids.job}, 'AJ Customer', ${ids.vehicle}, ${MAKE}, 'draft')`)
    await tx.execute(sql`insert into estimate_lines (id, org_id, branch_id, estimate_id, description, kind, qty, unit_price_halalas, part_sku)
                         values (${ulid()}, ${org}, ${branch}, ${estimate}, 'AJ line AJ-A', 'part', 1, 1000, 'AJ-A')`)

    /* Trouble codes: P0300 read three times on two devices, once more by the
     * mock bridge (excluded); P0420 once. Findings: pads worn on two Coupe jobs. */
    await tx.execute(sql`insert into obd_devices (id, org_id, branch_id, code, status) values
      (${ids.device1}, ${org}, ${branch}, 'AJ-OBD-1', 'online'), (${ids.device2}, ${org}, ${branch}, 'AJ-OBD-2', 'online')`)
    const reading = (device: string, code: string, mock: boolean) =>
      tx.execute(sql`insert into obd_dtc_readings (id, org_id, branch_id, device_id, dtc_code, description, severity, source, mock)
                     values (${ulid()}, ${org}, ${branch}, ${device}, ${code}, 'AJ misfire', 'high', 'manual', ${mock})`)
    await reading(ids.device1, 'P0300', false)
    await reading(ids.device1, 'P0300', false)
    await reading(ids.device2, 'P0300', false)
    await reading(ids.device2, 'P0300', true)
    await reading(ids.device2, 'P0420', false)
    const finding = (jobId: string, item: string, severity: string) =>
      tx.execute(sql`insert into inspection_findings (id, org_id, branch_id, job_card_id, category, item, severity)
                     values (${ulid()}, ${org}, ${branch}, ${jobId}, 'AJ Brakes', ${item}, ${severity})`)
    await finding(past1, 'AJ pads worn', 'attention')
    await finding(past2, 'AJ pads worn', 'urgent')
    await finding(past2, 'AJ fluid level', 'ok')

    /* Appointments on an otherwise empty date. */
    const appt = (bay: string, start: number, duration: number, status: string, tech: string | null) =>
      tx.execute(sql`insert into appointments (id, org_id, branch_id, scheduled_date, time_label, start_minute, duration_mins, customer_name, vehicle_label, plate, service_label, bay, technician_id, status)
                     values (${ulid()}, ${org}, ${branch}, '2031-01-15', 'AJ', ${start}, ${duration}, 'AJ Customer', ${MAKE}, 'AJ 1001', 'AJ', ${bay}, ${tech}, ${status})`)
    await appt('AJ-1', 480, 60, 'confirmed', ids.techBrakes2)
    await appt('AJ-1', 600, 60, 'awaiting', null)
    await appt('AJ-2', 480, 240, 'cancelled', null) // cancelled: the bay is free
  })
}, 120_000)

afterAll(async () => {
  await h?.close()
})

describe('GET /predictive/inventory-forecast', () => {
  it('reports every unset parameter with its decision id and forecasts nothing', async () => {
    const res = await call('GET', '/predictive/inventory-forecast', await h.token('parts'))
    expect(res.status, JSON.stringify(res.body)).toBe(200)
    expect(res.body.configured).toBe(false)
    expect(res.body.missing).toEqual(['forecast.method', 'forecast.windowWeeks'])
    expect(res.body.settings.method).toMatchObject({ decision: 'D-200', configured: false, value: null })
    expect(res.body.rows).toEqual([])
    expect(res.body.summary).toBeNull()
  })

  it('forecasts a moving average of recorded out-movements only, within the window', async () => {
    await put('forecast.method', 'moving_average')
    await put('forecast.windowWeeks', 3)
    const res = await call('GET', '/predictive/inventory-forecast?q=AJ-FC-1', await h.token('parts'))
    expect(res.status, JSON.stringify(res.body)).toBe(200)
    expect(res.body.configured).toBe(true)
    const [row] = res.body.rows
    expect(row.sku).toBe('AJ-FC-1')
    expect(row.weeklySeries).toEqual([2, 4, 6])
    expect(row.issuedInWindow).toBe(12)
    expect(row.weeklyForecast).toBe(4)
    expect(row.dailyForecast).toBe(0.57)
    expect(row.available).toBe(100)
    expect(row.daysOfCover).toBe(175)
    /* Horizon and lead time unset: those figures are absent, not guessed. */
    expect(row.projectedNeed).toBeNull()
    expect(row.shortfall).toBeNull()
    expect(row.suggestedReorderPoint).toBeNull()
    expect(res.body.summary.shortfalls).toBeNull()
  })

  it('uses exponential smoothing when configured, and needs its alpha', async () => {
    await put('forecast.method', 'exponential_smoothing')
    const missing = await call('GET', '/predictive/inventory-forecast', await h.token('parts'))
    expect(missing.body.configured).toBe(false)
    expect(missing.body.missing).toEqual(['forecast.smoothingAlphaPct'])

    await put('forecast.smoothingAlphaPct', 50)
    await put('forecast.horizonDays', 30)
    await put('procurement.reorderLeadTimeDays', 14)
    const res = await call('GET', '/predictive/inventory-forecast?q=AJ-FC-1', await h.token('parts'))
    const [row] = res.body.rows
    // level 2 → 3 → 4.5 per week
    expect(row.weeklyForecast).toBe(4.5)
    // 4.5/7·30 = 19.29 → 20; 4.5/7·14 = 9
    expect(row.projectedNeed).toBe(20)
    expect(row.shortfall).toBe(0)
    expect(row.suggestedReorderPoint).toBe(9)
    expect(row.reorderRule).toBeNull()
  })

  it('never writes a reorder rule or a requisition', async () => {
    const procurement = await h.token('procurement')
    const before = await call('GET', '/procurement/requisitions?pageSize=1', procurement)
    await call('GET', '/predictive/inventory-forecast', await h.token('parts'))
    const after = await call('GET', '/procurement/requisitions?pageSize=1', procurement)
    expect(after.body.page.total).toBe(before.body.page.total)
    const rules = await call('GET', '/reorder-rules?pageSize=1', procurement)
    expect(rules.body.page.total).toBe(0)
  })

  it('leaves the parameters to the people who run the business', async () => {
    /* `settings:e` (owner, manager) — not every role that can read stock. */
    const res = await call('PUT', '/org-decisions/forecast.windowWeeks', await h.token('parts'), { value: 4 })
    expect(res.status).toBe(403)
    const manager = await call('PUT', '/org-decisions/forecast.windowWeeks', await h.token('manager'), { value: 3 })
    expect(manager.status, JSON.stringify(manager.body)).toBe(200)
  })

  it('refuses a role without inventory and a portal principal', async () => {
    expect((await call('GET', '/predictive/inventory-forecast', await h.token('hr'))).status).toBe(403)
    expect((await call('GET', '/predictive/inventory-forecast', await h.token('supplier'))).status).toBe(403)
  })

  it('shows the neighbouring organization none of this organization’s parts', async () => {
    const res = await call('GET', '/predictive/inventory-forecast?q=AJ-FC-1', await neighbour())
    expect(res.status).toBe(200)
    expect(res.body.configured).toBe(false) // its own settings, not ours
  })
})

describe('GET /predictive/parts-associations', () => {
  it('is not configured until both thresholds are set', async () => {
    const res = await call('GET', '/predictive/parts-associations', await h.token('parts'))
    expect(res.status).toBe(200)
    expect(res.body.configured).toBe(false)
    expect(res.body.missing).toEqual(['recommend.minSupportCount', 'recommend.minConfidenceBps'])
    expect(res.body.rules).toEqual([])
  })

  it('derives support and confidence from live invoices only', async () => {
    await put('recommend.minSupportCount', 2)
    await put('recommend.minConfidenceBps', 5000)
    const res = await call('GET', '/predictive/parts-associations?sku=AJ-A', await h.token('parts'))
    expect(res.status, JSON.stringify(res.body)).toBe(200)
    expect(res.body.rules).toEqual([
      expect.objectContaining({ antecedent: 'AJ-A', consequent: 'AJ-B', support: 2, antecedentCount: 3, confidenceBps: 6666, consequentName: 'AJ line AJ-B' }),
    ])
    const coupe = (res.body.byMakeModel as { segment: string; item: string; support: number; segmentBaskets: number; confidenceBps: number }[])
      .filter((s) => s.segment === MAKE)
    // Coupe invoices: inv1 {A,B}, inv2 {A,B}, inv3 {A,C} → A 3/3, B 2/3; C 1/3 below support
    expect(coupe.map((s) => [s.item, s.support, s.segmentBaskets, s.confidenceBps])).toEqual([
      ['AJ-A', 3, 3, 10000],
      ['AJ-B', 2, 3, 6666],
    ])
    expect(JSON.stringify(res.body)).not.toContain('AJ-LAB')
  })
})

describe('GET /predictive/parts-recommendations/:jobId', () => {
  it('suggests parts that co-occur with the job’s own parts, citing support counts', async () => {
    const res = await call('GET', `/predictive/parts-recommendations/${ids.job}`, await h.token('advisor'))
    expect(res.status, JSON.stringify(res.body)).toBe(200)
    expect(res.body.job.partsOnJob.map((p: { sku: string }) => p.sku)).toEqual(['AJ-A'])
    const skus = (res.body.suggestions as { sku: string }[]).map((s) => s.sku)
    expect(skus).toContain('AJ-B')
    expect(skus).not.toContain('AJ-A') // already on the job
    const b = res.body.suggestions.find((s: { sku: string }) => s.sku === 'AJ-B')
    expect(b.reasons).toContainEqual({ kind: 'co_occurrence', with: 'AJ-A', support: 2, confidenceBps: 6666, baseCount: 3 })
    // Coupe invoices are inv1, inv2 (AJ 1001) and inv3 (AJ 1002): B on 2 of 3
    expect(b.reasons).toContainEqual({ kind: 'make_model', segment: MAKE, support: 2, confidenceBps: 6666, baseCount: 3 })
  })

  it('is a 404 for another organization’s job, and refused to a role without job cards', async () => {
    expect((await call('GET', `/predictive/parts-recommendations/${ids.job}`, await neighbour())).status).toBe(404)
    expect((await call('GET', `/predictive/parts-recommendations/${ids.job}`, await h.token('procurement'))).status).toBe(403)
  })
})

describe('GET /predictive/maintenance', () => {
  it('projects nothing when no interval is configured, and says why', async () => {
    const res = await call('GET', '/predictive/maintenance?q=AJ%2010', await h.token('advisor'))
    expect(res.status, JSON.stringify(res.body)).toBe(200)
    expect(res.body.mileageTracked).toBe(false)
    const byPlate = new Map((res.body.rows as { plate: string }[]).map((r) => [r.plate, r as any]))
    expect(byPlate.get('AJ 1001')).toMatchObject({ method: null, reason: 'not_configured', recordedServices: 3, recordedIntervals: 2 })
    expect(byPlate.get('AJ 1003')).toMatchObject({ method: null, reason: 'no_service_recorded' })
  })

  it('uses the vehicle’s own average interval once it has enough, else the configured interval', async () => {
    await put('maintenance.minRecordedIntervals', 3)
    await put('maintenance.dueSoonDays', 14)
    await put('portal.serviceIntervalDays', 90)
    const res = await call('GET', '/predictive/maintenance?q=AJ%2010', await h.token('advisor'))
    const byPlate = new Map((res.body.rows as { plate: string }[]).map((r) => [r.plate, r as any]))
    /* AJ 1001: job cards opened 200, 130 and 60 days ago (the cancelled one
     * is not a service) → two intervals of 70 days. The minimum is 3, so the
     * configured 90 days apply from the last service: due in 30 days. */
    const one = byPlate.get('AJ 1001')
    expect(one.recordedServices).toBe(3)
    expect(one.recordedIntervals).toBe(2)
    expect(one).toMatchObject({ method: 'configured_interval', intervalDays: 90, lastServiceOn: isoDay(daysAgo(60)), daysUntilDue: 30, status: 'scheduled' })

    await put('maintenance.minRecordedIntervals', 2)
    const again = await call('GET', '/predictive/maintenance?q=AJ%2010', await h.token('advisor'))
    const own = (again.body.rows as any[]).find((r) => r.plate === 'AJ 1001')
    // own average 70 days from 60 days ago → due in 10 days → due soon (≤ 14)
    expect(own).toMatchObject({ method: 'own_average', intervalDays: 70, daysUntilDue: 10, status: 'due_soon' })
    const single = (again.body.rows as any[]).find((r) => r.plate === 'AJ 1002')
    // one service 30 days ago, no interval of its own → 90 − 30 = 60 days left
    expect(single).toMatchObject({ method: 'configured_interval', daysUntilDue: 60, status: 'scheduled' })
  })

  it('refuses a role without vehicles and a customer', async () => {
    expect((await call('GET', '/predictive/maintenance', await h.token('parts'))).status).toBe(403)
    expect((await call('GET', '/predictive/maintenance', await h.token('customer'))).status).toBe(403)
  })
})

describe('GET /predictive/diagnostics', () => {
  it('counts recorded trouble codes, excluding mock readings, and non-ok findings per make/model', async () => {
    const res = await call('GET', '/predictive/diagnostics', await h.token('qc'))
    expect(res.status, JSON.stringify(res.body)).toBe(200)
    const p0300 = res.body.dtc.find((d: { code: string }) => d.code === 'P0300')
    expect(p0300).toMatchObject({ readings: 3, devices: 2 })
    expect(res.body.mockReadingsExcluded).toBeGreaterThanOrEqual(1)
    const pads = res.body.findings.find((f: { item: string }) => f.item === 'AJ pads worn')
    expect(pads).toMatchObject({ makeModel: MAKE, occurrences: 2, jobs: 2, vehicles: 1, inspectedJobs: 2, shareBps: 10000, worstSeverity: 'urgent' })
    expect(res.body.findings.find((f: { item: string }) => f.item === 'AJ fluid level')).toBeUndefined()
  })

  it('shows the neighbour none of it, and refuses a role without job cards', async () => {
    const res = await call('GET', '/predictive/diagnostics', await neighbour())
    expect(res.status).toBe(200)
    expect(JSON.stringify(res.body)).not.toContain('AJ pads worn')
    expect((await call('GET', '/predictive/diagnostics', await h.token('hr'))).status).toBe(403)
  })
})

describe('smart assignment', () => {
  it('ranks on workload alone until specialties are configured', async () => {
    const res = await call('GET', `/predictive/assignment/${ids.job}`, await h.token('manager'))
    expect(res.status, JSON.stringify(res.body)).toBe(200)
    expect(res.body.skillMatchUsed).toBe(false)
    const order = (res.body.candidates as { id: string }[]).map((c) => c.id)
    // Yousef 0 open, Bandar 1 open, Faisal 2 open
    expect(order.indexOf(ids.techEngine)).toBeLessThan(order.indexOf(ids.techBrakes2))
    expect(order.indexOf(ids.techBrakes2)).toBeLessThan(order.indexOf(ids.techBrakes1))
  })

  it('puts qualifying specialties first once configured, then fewest open jobs, with reasons', async () => {
    await put('assignment.serviceSpecialties', { repair: ['AJ Brakes'] })
    const res = await call('GET', `/predictive/assignment/${ids.job}`, await h.token('manager'))
    expect(res.body.skillMatchUsed).toBe(true)
    const [first, second] = res.body.candidates
    expect(first).toMatchObject({ id: ids.techBrakes2, rank: 1, skillMatch: true, openJobs: 1 })
    expect(second).toMatchObject({ id: ids.techBrakes1, rank: 2, skillMatch: true, openJobs: 2 })
    expect(res.body.mayAssign).toBe(true)
  })

  it('accepting a recommendation is the ordinary job-card update', async () => {
    const manager = await h.token('manager')
    const queue = await call('GET', '/predictive/assignment', manager)
    expect(queue.status).toBe(200)
    const unassigned = queue.body.totals.unassigned as number
    expect(queue.body.jobs.find((j: { _id: string }) => j._id === ids.job)).toMatchObject({ assignedTechId: null })

    const patched = await call('PATCH', `/jobs/${ids.job}`, manager, { assignedTechId: ids.techBrakes2 })
    expect(patched.status, JSON.stringify(patched.body)).toBe(200)
    const after = await call('GET', '/predictive/assignment', manager)
    expect(after.body.totals.unassigned).toBe(unassigned - 1)
    const ranked = await call('GET', `/predictive/assignment/${ids.job}`, manager)
    expect(ranked.body.candidates.find((c: { id: string }) => c.id === ids.techBrakes2)).toMatchObject({ current: true, openJobs: 2 })
  })

  it('refuses a technician’s own scope, a role without job cards, and is a 404 across tenants', async () => {
    expect((await call('GET', '/predictive/assignment', await h.token('technician'))).status).toBe(403)
    expect((await call('GET', '/predictive/assignment', await h.token('hr'))).status).toBe(403)
    expect((await call('GET', `/predictive/assignment/${ids.job}`, await neighbour('manager'))).status).toBe(404)
  })

  it('withholds the ranking from a role that may not see technicians', async () => {
    const res = await call('GET', '/predictive/assignment', await h.token('callcenter'))
    expect(res.status).toBe(200)
    expect(res.body.techniciansIncluded).toBe(false)
    expect(res.body.technicians).toEqual([])
    expect((await call('GET', `/predictive/assignment/${ids.job}`, await h.token('callcenter'))).status).toBe(403)
  })
})

describe('GET /predictive/scheduling', () => {
  it('needs bays and working hours configured', async () => {
    const res = await call('GET', '/predictive/scheduling?date=2031-01-15&durationMins=60', await h.token('advisor'))
    expect(res.status, JSON.stringify(res.body)).toBe(200)
    expect(res.body.configured).toBe(false)
    expect(res.body.missing).toEqual(['scheduling.bays', 'scheduling.workdayStartMinute', 'scheduling.workdayEndMinute'])
    expect(res.body.suggestions).toEqual([])
  })

  it('suggests earliest-fit gaps around recorded appointments and reports utilisation', async () => {
    await put('scheduling.bays', ['AJ-1', 'AJ-2'])
    await put('scheduling.workdayStartMinute', 480)
    await put('scheduling.workdayEndMinute', 720)
    const res = await call('GET', '/predictive/scheduling?date=2031-01-15&durationMins=60&service=repair', await h.token('advisor'))
    expect(res.status, JSON.stringify(res.body)).toBe(200)
    expect(res.body.suggestions.map((s: { bay: string; startMinute: number }) => [s.bay, s.startMinute])).toEqual([
      ['AJ-2', 480],
      ['AJ-1', 540],
      ['AJ-1', 660],
    ])
    // 120 booked minutes of 2 bays × 240 = 480 → 25 %
    expect(res.body.utilisationBps).toBe(2500)
    /* Bandar is booked 08:00–09:00, so he is not free for the 08:00 slot. */
    const first = res.body.suggestions[0]
    expect(first.freeTechnicians.map((t: { id: string }) => t.id)).not.toContain(ids.techBrakes2)
    expect(res.body.suggestions[1].freeTechnicians[0]).toMatchObject({ id: ids.techBrakes2, skillMatch: true })
  })

  it('validates its inputs and refuses a role without appointments', async () => {
    const advisor = await h.token('advisor')
    expect((await call('GET', '/predictive/scheduling?date=2031-01-15', advisor)).status).toBe(400)
    expect((await call('GET', '/predictive/scheduling?date=15-01-2031&durationMins=60', advisor)).status).toBe(400)
    expect((await call('GET', '/predictive/scheduling?durationMins=60&service=teleport', advisor)).status).toBe(400)
    expect((await call('GET', '/predictive/scheduling?durationMins=60', await h.token('parts'))).status).toBe(403)
  })
})

describe('pricing and margins', () => {
  it('reports cost, sell and margin, and no suggestion until the band is configured', async () => {
    const res = await call('GET', '/predictive/pricing?q=AJ-PR', await h.token('parts'))
    expect(res.status, JSON.stringify(res.body)).toBe(200)
    expect(res.body.bandConfigured).toBe(false)
    const hi = res.body.rows.find((r: { sku: string }) => r.sku === 'AJ-PR-HI')
    expect(hi).toMatchObject({ priceHalalas: 10000, costHalalas: 6000, marginBps: 4000, position: null, suggestedPriceHalalas: null })
    expect(hi.invoiced).toMatchObject({ lines: 1, lastUnitPriceHalalas: 1000 })
  })

  it('suggests the nearest band edge, and changes no price', async () => {
    await put('pricing.targetMarginMinBps', 2500)
    await put('pricing.targetMarginMaxBps', 3500)
    const parts = await h.token('parts')
    const res = await call('GET', '/predictive/pricing?q=AJ-PR', parts)
    const bySku = new Map((res.body.rows as any[]).map((r) => [r.sku, r]))
    expect(bySku.get('AJ-PR-HI')).toMatchObject({ position: 'above', suggestedPriceHalalas: 9231 })
    expect(bySku.get('AJ-PR-LO')).toMatchObject({ position: 'below', suggestedPriceHalalas: 8000, marginBps: 1428 })
    const below = await call('GET', '/predictive/pricing?q=AJ-PR&position=below', parts)
    expect(below.body.rows.map((r: { sku: string }) => r.sku)).toEqual(['AJ-PR-LO'])
    const part = await call('GET', `/inventory/${ids.pricedHigh}`, parts)
    expect(part.body.priceHalalas).toBe(10000)
  })

  it('withholds cost and margin from a role the field rule hides them from', async () => {
    const res = await call('GET', '/predictive/pricing?q=AJ-PR', await h.token('advisor'))
    expect(res.status).toBe(200)
    expect(res.body.costVisible).toBe(false)
    for (const row of res.body.rows) {
      expect(row.costHalalas).toBeNull()
      expect(row.marginBps).toBeNull()
      expect(row.position).toBeNull()
    }
    expect(res.body.summary.below).toBeNull()
  })

  it('lists a part’s invoiced price history, a 404 across tenants, and refuses a role without inventory', async () => {
    const res = await call('GET', `/predictive/pricing/${ids.pricedHigh}/history`, await h.token('parts'))
    expect(res.status, JSON.stringify(res.body)).toBe(200)
    expect(res.body.total).toBe(1)
    expect(res.body.history[0]).toMatchObject({ unitPriceHalalas: 1000, qty: 1, status: 'paid' })
    expect(res.body.invoicesVisible).toBe(false) // parts holds no invoices grant
    expect(res.body.history[0].invoiceCode).toBeNull()
    const owner = await call('GET', `/predictive/pricing/${ids.pricedHigh}/history`, await h.token('owner'))
    expect(owner.body.history[0].invoiceCode).toMatch(/^AJ-INV-/)
    expect((await call('GET', `/predictive/pricing/${ids.pricedHigh}/history`, await neighbour())).status).toBe(404)
    expect((await call('GET', '/predictive/pricing', await h.token('hr'))).status).toBe(403)
  })
})
