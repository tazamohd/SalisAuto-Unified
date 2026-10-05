/** Pack AJ's pricing read models (BLK-013 wave 2): `GET /predictive/pricing`
 *  and a part's price history. (Forecasting and recommendation are batch 8's
 *  and tested with it.) Checked on parts this file constructs, so the expected
 *  margins are worked by hand; then the configuration contract (an unset band
 *  suggests nothing), field-level cost redaction, tenant isolation (a foreign
 *  id is 404) and RBAC refusal.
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
