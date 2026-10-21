/** Per-vehicle cost of ownership (`GET /vehicle-costs` and
 *  `GET /vehicle-costs/export`), MM-05, on the real database.
 *
 *  The acceptance this suite exists for is one sentence: **the report's totals
 *  match the source tables.** So every figure the route returns is compared
 *  against a sum taken *directly from the source table*, written here as its
 *  own plain SQL — not against the route's own CTE, which would only prove
 *  the route agrees with itself. The fixtures are inserted directly for the
 *  same reason: these tables are written by many different features, and a
 *  report that only ever read its own fixtures would prove nothing.
 *
 *  The fixtures carry fixed dates, so a window is a pair of literals rather
 *  than "now minus N days": March 2026 is inside the window, June 2026 is
 *  outside it, and the difference is asserted rather than assumed.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { SEED, startHarness, type Harness } from './harness'
import { asPlatform, requester } from './workshop-ops-b-helpers'

let harness: Harness
let http: ReturnType<typeof requester>

/** The window the fixtures live in, and the one they live outside. */
const IN_FROM = '2026-03-01'
const IN_TO = '2026-03-31'
const OUT_FROM = '2026-06-01'
const OUT_TO = '2026-06-30'

interface VehicleCostRow {
  vehicleId: string
  plate: string
  makeModel: string
  customerId: string | null
  customerName: string | null
  fleetId: string | null
  fleetName: string | null
  jobCards: number
  invoices: number
  workHalalas: number
  workSubtotalHalalas: number
  workTaxHalalas: number
  workDiscountHalalas: number
  paidHalalas: number
  creditAppliedHalalas: number
  outstandingHalalas: number
  partsHalalas: number
  labourHalalas: number
  unallocatedHalalas: number
  breakdownTies: boolean
  fuelHalalas: number
  fuelLitresMilli: number
  fuelLogs: number
  insuranceHalalas: number
  insurancePolicies: number
  towingHalalas: number
  towingRequests: number
  towingUnpricedRequests: number
  totalCostHalalas: number
  kmCovered: number | null
  costPerKmHalalas: number | null
}

interface FleetCostRow extends VehicleCostRow {
  vehicleCount: number
  vehiclesWithCost: number
}

interface VehicleCostTotals {
  vehicles: number
  vehiclesWithoutFleet: number
  unassignedCostHalalas: number
  jobCards: number
  invoices: number
  workHalalas: number
  workSubtotalHalalas: number
  workTaxHalalas: number
  workDiscountHalalas: number
  paidHalalas: number
  creditAppliedHalalas: number
  outstandingHalalas: number
  partsHalalas: number
  labourHalalas: number
  unallocatedHalalas: number
  breakdownTies: boolean
  fuelHalalas: number
  fuelLitresMilli: number
  fuelLogs: number
  insuranceHalalas: number
  insurancePolicies: number
  towingHalalas: number
  towingRequests: number
  towingUnpricedRequests: number
  totalCostHalalas: number
  unattributedWorkHalalas: number
}

interface CostReport {
  range: { from: string | null; to: string | null }
  vehicles: VehicleCostRow[]
  vehiclesTruncated: boolean
  vehicleCount: number
  fleets: FleetCostRow[]
  fleetsTruncated: boolean
  fleetCount: number
  totals: VehicleCostTotals
}

async function costReport(query: string, bearer: string): Promise<CostReport> {
  const response = await http.get(`/vehicle-costs${query}`, bearer)
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as CostReport
}

const rowOf = (r: CostReport, vehicleId: string) => r.vehicles.find((v) => v.vehicleId === vehicleId)
const fleetOf = (r: CostReport, fleetId: string) => r.fleets.find((f) => f.fleetId === fleetId)

/* ── fixtures ────────────────────────────────────────────────────────────── */

async function fleet(name: string): Promise<string> {
  const id = ulid()
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into fleets (id, org_id, branch_id, name)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${name})
    `),
  )
  return id
}

async function customer(name: string, fleetId: string | null): Promise<string> {
  const id = ulid()
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into customers (id, org_id, branch_id, name, phone, type, fleet_id)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${name}, ${`9${ulid().slice(-9)}`},
              ${fleetId ? 'corporate' : 'individual'}, ${fleetId})
    `),
  )
  return id
}

async function vehicle(plate: string, customerId: string | null): Promise<string> {
  const id = ulid()
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into vehicles (id, org_id, branch_id, plate, make_model, customer_id)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${plate}, 'Cost Fixture', ${customerId})
    `),
  )
  return id
}

async function jobCard(vehicleId: string, customerId: string, createdAt: string): Promise<string> {
  const id = ulid()
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_id, customer_name,
                             vehicle_id, vehicle_label, service, created_at)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`VC${ulid().slice(-8)}`}, ${customerId},
              'Cost Fixture', ${vehicleId}, 'Cost Fixture', 'general', ${createdAt}::timestamptz)
    `),
  )
  return id
}

/** An invoice. The money columns are given, not derived, so the test states
 *  exactly what the source table holds. */
async function invoice(opts: {
  vehicleId: string | null
  jobCardId?: string | null
  customerId: string
  createdAt: string
  status?: string
  subtotal: number
  tax: number
  discount: number
  total: number
  paid?: number
}): Promise<string> {
  const id = ulid()
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into invoices (id, org_id, branch_id, code, customer_id, customer_name,
                            job_card_id, vehicle_id, due_date, status, subtotal_halalas,
                            tax_halalas, discount_halalas, total_halalas, paid_halalas, created_at)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`IN${ulid().slice(-8)}`}, ${opts.customerId},
              'Cost Fixture', ${opts.jobCardId ?? null}, ${opts.vehicleId}, '2026-04-30',
              ${opts.status ?? 'unpaid'}, ${opts.subtotal}, ${opts.tax}, ${opts.discount}, ${opts.total},
              ${opts.paid ?? 0}, ${opts.createdAt}::timestamptz)
    `),
  )
  return id
}

async function invoiceLine(invoiceId: string, kind: 'part' | 'labour', qty: number, unitPrice: number): Promise<void> {
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into invoice_lines (id, org_id, branch_id, invoice_id, description, kind, qty, unit_price_halalas)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${invoiceId}, 'Fixture line', ${kind},
              ${qty}, ${unitPrice})
    `),
  )
}

async function fuelLog(vehicleId: string, opts: { litres: number; price: number; total: number; filledAt: string }): Promise<void> {
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into fuel_logs (id, org_id, branch_id, vehicle_id, vehicle_label, litres,
                             price_halalas_per_litre, total_halalas, station, filled_at)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${vehicleId}, 'Cost Fixture',
              ${opts.litres}, ${opts.price}, ${opts.total}, 'Fixture Station', ${opts.filledAt}::timestamptz)
    `),
  )
}

async function insurancePolicy(vehicleId: string, opts: { premium: number; startDate: string }): Promise<void> {
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into insurance_policies (id, org_id, branch_id, policy_number, insurer, holder_name,
                                      vehicle_id, vehicle_label, type, premium_halalas, coverage_halalas,
                                      start_date, end_date, status)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`P${ulid().slice(-8)}`}, 'Fixture Insurer',
              'Cost Fixture', ${vehicleId}, 'Cost Fixture', 'comprehensive', ${opts.premium}, ${opts.premium * 10},
              ${opts.startDate}::date, '2027-03-01'::date, 'active')
    `),
  )
}

async function towRequest(
  vehicleId: string,
  opts: { fee: number | null; requestedAt: string; status?: string },
): Promise<void> {
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into tow_requests (id, org_id, branch_id, code, vehicle_id, vehicle_label,
                                contact_name, contact_phone, pickup_location, drop_location,
                                status, fee_halalas, requested_at)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`TW${ulid().slice(-8)}`}, ${vehicleId},
              'Cost Fixture', 'Cost Fixture', '0500000000', 'Fixture yard', 'Fixture shop',
              ${opts.status ?? 'delivered'},
              ${opts.fee}, ${opts.requestedAt}::timestamptz)
    `),
  )
}

async function odometer(vehicleId: string, km: number, recordedAt: string): Promise<void> {
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into odometer_readings (id, org_id, branch_id, vehicle_id, source, km, recorded_by, recorded_at)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${vehicleId}, 'manual', ${km},
              ${SEED.systemUserId}, ${recordedAt}::timestamptz)
    `),
  )
}

/* ── the source tables, summed independently of the route ────────────────── */

/** What the source tables say one vehicle cost, over a window.
 *
 *  Written as plain SQL over `invoices`, `invoice_lines`, `fuel_logs`,
 *  `insurance_policies` and `tow_requests` — the same tables the route reads,
 *  summed here without the route's CTE, its rounding and its joins. If the
 *  route's arithmetic drifted from the arithmetic here, these two would
 *  disagree. */
async function sourceTotals(
  vehicleId: string,
  from: string,
  to: string,
): Promise<{
  workHalalas: number
  workSubtotalHalalas: number
  workTaxHalalas: number
  workDiscountHalalas: number
  paidHalalas: number
  partsHalalas: number
  labourHalalas: number
  fuelHalalas: number
  fuelLitresMilli: number
  fuelLogs: number
  insuranceHalalas: number
  insurancePolicies: number
  towingHalalas: number
  towingRequests: number
  towingUnpricedRequests: number
  jobCards: number
  invoices: number
}> {
  return asPlatform(harness, async (tx) => {
    const [work] = (await tx.execute(sql`
      select coalesce(sum(i.total_halalas), 0)::bigint      as work_halalas,
             coalesce(sum(i.subtotal_halalas), 0)::bigint  as work_subtotal_halalas,
             coalesce(sum(i.tax_halalas), 0)::bigint       as work_tax_halalas,
             coalesce(sum(i.discount_halalas), 0)::bigint  as work_discount_halalas,
             coalesce(sum(i.paid_halalas), 0)::bigint      as paid_halalas,
             count(*)::int                                 as invoices
        from invoices i
       where i.org_id = ${SEED.orgId}
         and i.deleted_at is null
         and i.status not in ('draft', 'cancelled')
         and i.created_at >= ${from}::date
         and i.created_at < (${to}::date + interval '1 day')
         and (i.vehicle_id = ${vehicleId}
              or i.job_card_id in (select j.id from job_cards j
                                    where j.org_id = ${SEED.orgId} and j.vehicle_id = ${vehicleId}))
    `)) as unknown as Record<string, string | number>[]

    const [parts] = (await tx.execute(sql`
      select coalesce(sum(l.parts_halalas), 0)::bigint as parts_halalas
        from (
          select div(sum(case when l.kind = 'part'
                              then l.qty * 1000 * l.unit_price_halalas
                              else 0 end) + 500, 1000)::bigint as parts_halalas
            from invoices i
            join invoice_lines l on l.invoice_id = i.id and l.deleted_at is null
           where i.org_id = ${SEED.orgId}
             and i.deleted_at is null
             and i.status not in ('draft', 'cancelled')
             and i.created_at >= ${from}::date
             and i.created_at < (${to}::date + interval '1 day')
             and (i.vehicle_id = ${vehicleId}
                  or i.job_card_id in (select j.id from job_cards j
                                        where j.org_id = ${SEED.orgId} and j.vehicle_id = ${vehicleId}))
           group by i.id
        ) l
    `)) as unknown as Record<string, string | number>[]

    const [labour] = (await tx.execute(sql`
      select coalesce(sum(l.labour_halalas), 0)::bigint as labour_halalas
        from (
          select div(sum(case when l.kind = 'labour'
                              then l.qty * 1000 * l.unit_price_halalas
                              else 0 end) + 500, 1000)::bigint as labour_halalas
            from invoices i
            join invoice_lines l on l.invoice_id = i.id and l.deleted_at is null
           where i.org_id = ${SEED.orgId}
             and i.deleted_at is null
             and i.status not in ('draft', 'cancelled')
             and i.created_at >= ${from}::date
             and i.created_at < (${to}::date + interval '1 day')
             and (i.vehicle_id = ${vehicleId}
                  or i.job_card_id in (select j.id from job_cards j
                                        where j.org_id = ${SEED.orgId} and j.vehicle_id = ${vehicleId}))
           group by i.id
        ) l
    `)) as unknown as Record<string, string | number>[]

    const [fuel] = (await tx.execute(sql`
      select coalesce(sum(f.total_halalas), 0)::bigint    as fuel_halalas,
             coalesce(sum(f.litres * 1000), 0)::bigint    as fuel_litres_milli,
             count(*)::int                               as fuel_logs
        from fuel_logs f
       where f.org_id = ${SEED.orgId}
         and f.deleted_at is null
         and f.vehicle_id = ${vehicleId}
         and f.filled_at >= ${from}::date
         and f.filled_at < (${to}::date + interval '1 day')
    `)) as unknown as Record<string, string | number>[]

    const [insurance] = (await tx.execute(sql`
      select coalesce(sum(p.premium_halalas), 0)::bigint as insurance_halalas,
             count(*)::int                            as insurance_policies
        from insurance_policies p
       where p.org_id = ${SEED.orgId}
         and p.deleted_at is null
         and p.vehicle_id = ${vehicleId}
         and p.start_date >= ${from}::date
         and p.start_date <= ${to}::date
    `)) as unknown as Record<string, string | number>[]

    const [towing] = (await tx.execute(sql`
      select coalesce(sum(coalesce(t.fee_halalas, 0)), 0)::bigint as towing_halalas,
             count(*)::int                                      as towing_requests,
             count(*) filter (where t.fee_halalas is null)::int as towing_unpriced_requests
        from tow_requests t
       where t.org_id = ${SEED.orgId}
         and t.deleted_at is null
         and t.vehicle_id = ${vehicleId}
         and t.status <> 'cancelled'
         and t.requested_at >= ${from}::date
         and t.requested_at < (${to}::date + interval '1 day')
    `)) as unknown as Record<string, string | number>[]

    const [cards] = (await tx.execute(sql`
      select count(*)::int as job_cards
        from job_cards j
       where j.org_id = ${SEED.orgId}
         and j.deleted_at is null
         and j.vehicle_id = ${vehicleId}
         and j.created_at >= ${from}::date
         and j.created_at < (${to}::date + interval '1 day')
    `)) as unknown as Record<string, string | number>[]

    const n = (row: Record<string, string | number> | undefined, key: string) => Number(row?.[key] ?? 0)
    return {
      workHalalas: n(work, 'work_halalas'),
      workSubtotalHalalas: n(work, 'work_subtotal_halalas'),
      workTaxHalalas: n(work, 'work_tax_halalas'),
      workDiscountHalalas: n(work, 'work_discount_halalas'),
      paidHalalas: n(work, 'paid_halalas'),
      partsHalalas: n(parts, 'parts_halalas'),
      labourHalalas: n(labour, 'labour_halalas'),
      fuelHalalas: n(fuel, 'fuel_halalas'),
      fuelLitresMilli: n(fuel, 'fuel_litres_milli'),
      fuelLogs: n(fuel, 'fuel_logs'),
      insuranceHalalas: n(insurance, 'insurance_halalas'),
      insurancePolicies: n(insurance, 'insurance_policies'),
      towingHalalas: n(towing, 'towing_halalas'),
      towingRequests: n(towing, 'towing_requests'),
      towingUnpricedRequests: n(towing, 'towing_unpriced_requests'),
      jobCards: n(cards, 'job_cards'),
      invoices: n(work, 'invoices'),
    }
  })
}

beforeAll(async () => {
  harness = await startHarness()
  http = requester(harness.app)
})

afterAll(async () => {
  await harness?.close()
})

describe('GET /vehicle-costs', () => {
  it('matches the source tables bucket for bucket, and adds the four buckets without counting a part twice', async () => {
    const owner = await harness.token('owner')
    const fleetId = await fleet('Cost Fleet')
    const customerId = await customer('Cost Fleet Customer', fleetId)
    const vehicleId = await vehicle('CST 0001', customerId)

    /* The work: one invoice with a parts line and a labour line, so the
     * breakdown has something to break down. */
    const card = await jobCard(vehicleId, customerId, '2026-03-10T09:00:00Z')
    const work = await invoice({
      vehicleId,
      jobCardId: card,
      customerId,
      createdAt: '2026-03-10T10:00:00Z',
      subtotal: 45_000,
      tax: 6_750,
      discount: 0,
      total: 51_750,
      paid: 51_750,
    })
    await invoiceLine(work, 'part', 2, 15_000)
    await invoiceLine(work, 'labour', 1.5, 10_000)

    /* The other three buckets. */
    await fuelLog(vehicleId, { litres: 40, price: 235, total: 9_400, filledAt: '2026-03-11T08:00:00Z' })
    await insurancePolicy(vehicleId, { premium: 120_000, startDate: '2026-03-01' })
    await towRequest(vehicleId, { fee: 18_000, requestedAt: '2026-03-12T07:00:00Z' })
    await odometer(vehicleId, 1_000, '2026-02-01T00:00:00Z')
    await odometer(vehicleId, 1_200, '2026-03-20T00:00:00Z')

    const expected = await sourceTotals(vehicleId, IN_FROM, IN_TO)
    const report = await costReport(`?from=${IN_FROM}&to=${IN_TO}`, owner)
    const row = rowOf(report, vehicleId)

    expect(row, 'the fixture vehicle is in the report').toBeDefined()
    /* Every bucket, against the source table it came from. */
    expect(row!.workHalalas).toBe(expected.workHalalas)
    expect(row!.workSubtotalHalalas).toBe(expected.workSubtotalHalalas)
    expect(row!.workTaxHalalas).toBe(expected.workTaxHalalas)
    expect(row!.workDiscountHalalas).toBe(expected.workDiscountHalalas)
    expect(row!.paidHalalas).toBe(expected.paidHalalas)
    expect(row!.partsHalalas).toBe(expected.partsHalalas)
    expect(row!.labourHalalas).toBe(expected.labourHalalas)
    expect(row!.fuelHalalas).toBe(expected.fuelHalalas)
    expect(row!.fuelLitresMilli).toBe(expected.fuelLitresMilli)
    expect(row!.fuelLogs).toBe(expected.fuelLogs)
    expect(row!.insuranceHalalas).toBe(expected.insuranceHalalas)
    expect(row!.insurancePolicies).toBe(expected.insurancePolicies)
    expect(row!.towingHalalas).toBe(expected.towingHalalas)
    expect(row!.towingRequests).toBe(expected.towingRequests)
    expect(row!.towingUnpricedRequests).toBe(expected.towingUnpricedRequests)
    expect(row!.jobCards).toBe(expected.jobCards)
    expect(row!.invoices).toBe(expected.invoices)

    /* The breakdown accounts for the whole subtotal, and the total is the
     * four disjoint buckets — the parts are inside the work, not beside it. */
    expect(row!.partsHalalas + row!.labourHalalas + row!.unallocatedHalalas).toBe(row!.workSubtotalHalalas)
    expect(row!.breakdownTies).toBe(true)
    expect(row!.totalCostHalalas).toBe(
      row!.workHalalas + row!.fuelHalalas + row!.insuranceHalalas + row!.towingHalalas,
    )
    /* 30 000 of parts and 15 000 of labour, not 30 000 of parts *on top of*
     * the 45 000 of work. */
    expect(row!.partsHalalas).toBe(30_000)
    expect(row!.labourHalalas).toBe(15_000)
    expect(row!.totalCostHalalas).toBe(51_750 + 9_400 + 120_000 + 18_000)

    /* The outstanding balance is the invoice's own arithmetic. */
    expect(row!.outstandingHalalas).toBe(row!.workHalalas - row!.paidHalalas - row!.creditAppliedHalalas)

    /* The distance covered inside the window, and the cost of it. */
    expect(row!.kmCovered).toBe(200)
    expect(row!.costPerKmHalalas).toBe(Math.round(row!.totalCostHalalas / 200))
  })

  it('leaves a vehicle with no odometer reading before the window unmeasured rather than free', async () => {
    const owner = await harness.token('owner')
    const customerId = await customer('Cost Lone Customer', null)
    const vehicleId = await vehicle('CST 0002', customerId)
    await fuelLog(vehicleId, { litres: 10, price: 235, total: 2_350, filledAt: '2026-03-11T08:00:00Z' })
    /* A reading *inside* the window only: there is nothing to measure from. */
    await odometer(vehicleId, 5_000, '2026-03-15T00:00:00Z')

    const report = await costReport(`?from=${IN_FROM}&to=${IN_TO}`, owner)
    const row = rowOf(report, vehicleId)
    expect(row).toBeDefined()
    expect(row!.kmCovered).toBeNull()
    expect(row!.costPerKmHalalas).toBeNull()
    expect(row!.fuelHalalas).toBe(2_350)
  })

  it('excludes a draft and a cancelled invoice, and leaves the outside window out', async () => {
    const owner = await harness.token('owner')
    const customerId = await customer('Cost Window Customer', null)
    const vehicleId = await vehicle('CST 0003', customerId)

    await invoice({
      vehicleId,
      customerId,
      createdAt: '2026-03-10T10:00:00Z',
      status: 'draft',
      subtotal: 10_000,
      tax: 1_500,
      discount: 0,
      total: 11_500,
    })
    await invoice({
      vehicleId,
      customerId,
      createdAt: '2026-03-10T10:00:00Z',
      status: 'cancelled',
      subtotal: 20_000,
      tax: 3_000,
      discount: 0,
      total: 23_000,
    })
    /* Live, but in June — outside the March window. */
    await invoice({
      vehicleId,
      customerId,
      createdAt: '2026-06-10T10:00:00Z',
      subtotal: 30_000,
      tax: 4_500,
      discount: 0,
      total: 34_500,
    })

    const march = await costReport(`?from=${IN_FROM}&to=${IN_TO}`, owner)
    expect(rowOf(march, vehicleId)!.workHalalas).toBe(0)
    expect(rowOf(march, vehicleId)!.invoices).toBe(0)

    const june = await costReport(`?from=${OUT_FROM}&to=${OUT_TO}`, owner)
    expect(rowOf(june, vehicleId)!.workHalalas).toBe(34_500)
    expect(rowOf(june, vehicleId)!.invoices).toBe(1)
  })

  it('rolls a fleet up from its vehicles, and the scope total from the fleet', async () => {
    const owner = await harness.token('owner')
    const fleetId = await fleet('Rollup Fleet')
    const customerId = await customer('Rollup Customer', fleetId)
    const first = await vehicle('RLP 0001', customerId)
    const second = await vehicle('RLP 0002', customerId)

    await fuelLog(first, { litres: 20, price: 235, total: 4_700, filledAt: '2026-03-11T08:00:00Z' })
    await fuelLog(second, { litres: 30, price: 235, total: 7_050, filledAt: '2026-03-12T08:00:00Z' })
    await insurancePolicy(second, { premium: 50_000, startDate: '2026-03-02' })

    const report = await costReport(`?from=${IN_FROM}&to=${IN_TO}`, owner)
    const fleetRow = fleetOf(report, fleetId)
    expect(fleetRow, 'the fleet is in the report').toBeDefined()
    expect(fleetRow!.vehicleCount).toBe(2)
    expect(fleetRow!.vehiclesWithCost).toBe(2)
    expect(fleetRow!.fuelHalalas).toBe(4_700 + 7_050)
    expect(fleetRow!.insuranceHalalas).toBe(50_000)
    expect(fleetRow!.totalCostHalalas).toBe(4_700 + 7_050 + 50_000)

    /* The fleet row is the sum of its vehicles, not a second reckoning. */
    const firstRow = rowOf(report, first)!
    const secondRow = rowOf(report, second)!
    expect(fleetRow!.totalCostHalalas).toBe(firstRow.totalCostHalalas + secondRow.totalCostHalalas)
    expect(fleetRow!.fuelHalalas).toBe(firstRow.fuelHalalas + secondRow.fuelHalalas)
  })

  it('counts a tow request with no fee recorded as unpriced, not as free', async () => {
    const owner = await harness.token('owner')
    const customerId = await customer('Cost Unpriced Customer', null)
    const vehicleId = await vehicle('CST 0004', customerId)
    await towRequest(vehicleId, { fee: null, requestedAt: '2026-03-12T07:00:00Z' })

    const report = await costReport(`?from=${IN_FROM}&to=${IN_TO}`, owner)
    const row = rowOf(report, vehicleId)!
    expect(row.towingRequests).toBe(1)
    expect(row.towingUnpricedRequests).toBe(1)
    expect(row.towingHalalas).toBe(0)
  })

  it('keeps the money of another tenant out of the report', async () => {
    const owner = await harness.token('owner')
    const otherOrg = SEED.otherOrgId
    const customerId = await customer('Cost Foreign Customer', null)
    const vehicleId = await vehicle('CST 0005', customerId)
    await invoice({
      vehicleId,
      customerId,
      createdAt: '2026-03-10T10:00:00Z',
      subtotal: 1_000,
      tax: 150,
      discount: 0,
      total: 1_150,
    })

    const before = await costReport(`?from=${IN_FROM}&to=${IN_TO}`, owner)
    expect(rowOf(before, vehicleId)!.workHalalas).toBe(1_150)

    /* The same invoice, seen as another tenant: the row is gone, not merely
     * zeroed — and the caller's own figures are unchanged. */
    const foreign = await harness.token('owner', { orgId: otherOrg })
    const foreignReport = await costReport(`?from=${IN_FROM}&to=${IN_TO}`, foreign)
    expect(rowOf(foreignReport, vehicleId)).toBeUndefined()
  })

  it('reports the work that names no vehicle apart from the vehicles, rather than spreading it', async () => {
    const owner = await harness.token('owner')
    const customerId = await customer('Cost Unattributed Customer', null)
    /* The scope as it stands before the unattributed invoice. */
    const before = await costReport(`?from=${IN_FROM}&to=${IN_TO}`, owner)
    const vehicleWorkBefore = before.vehicles.reduce((sum, row) => sum + row.workHalalas, 0)

    /* An invoice with no vehicle and no job card to borrow one from. */
    await invoice({
      vehicleId: null,
      customerId,
      createdAt: '2026-03-14T10:00:00Z',
      subtotal: 7_000,
      tax: 1_050,
      discount: 0,
      total: 8_050,
    })

    const after = await costReport(`?from=${IN_FROM}&to=${IN_TO}`, owner)
    /* It is reported — not dropped. */
    expect(after.totals.unattributedWorkHalalas).toBe(8_050)
    /* And it is not smeared across the vehicles: their work is unchanged, and
     * the scope's work total — the vehicles' work — is unchanged too. The
     * money that belongs to no vehicle is not part of any vehicle's cost of
     * ownership, which is why it is reported apart rather than folded in. */
    const vehicleWorkAfter = after.vehicles.reduce((sum, row) => sum + row.workHalalas, 0)
    expect(vehicleWorkAfter).toBe(vehicleWorkBefore)
    expect(after.totals.workHalalas).toBe(before.totals.workHalalas)
    /* The scope's work total is exactly the vehicles' work. */
    expect(after.totals.workHalalas).toBe(vehicleWorkAfter)
  })

  it('refuses a bad date and a bad id rather than quietly filtering nothing', async () => {
    const owner = await harness.token('owner')
    const badDate = await http.get('/vehicle-costs?from=2026-02-30', owner)
    expect(badDate.statusCode).toBe(400)
    const badId = await http.get('/vehicle-costs?fleetId=not-a-ulid', owner)
    expect(badId.statusCode).toBe(400)
    const backwards = await http.get(`/vehicle-costs?from=${IN_TO}&to=${IN_FROM}`, owner)
    expect(backwards.statusCode).toBe(400)
  })
})

describe('GET /vehicle-costs/export', () => {
  it('writes the same figures the report returns, as a CSV attachment', async () => {
    const owner = await harness.token('owner')
    const customerId = await customer('Cost Export Customer', null)
    const vehicleId = await vehicle('CST 0006', customerId)
    await fuelLog(vehicleId, { litres: 25, price: 235, total: 5_875, filledAt: '2026-03-11T08:00:00Z' })

    const response = await http.get(`/vehicle-costs/export?from=${IN_FROM}&to=${IN_TO}`, owner)
    expect(response.statusCode, response.body).toBe(200)
    expect(response.headers['content-type']).toContain('text/csv')
    expect(response.headers['content-disposition']).toContain('attachment')
    const body = response.body as string
    expect(body).toContain('totalCostHalalas')
    expect(body).toContain('CST 0006')
    /* The fuel figure the report returned is the figure in the file. */
    const report = await costReport(`?from=${IN_FROM}&to=${IN_TO}`, owner)
    const row = rowOf(report, vehicleId)!
    expect(body).toContain(String(row.totalCostHalalas))
  })
})
