/** MM-05 — the per-vehicle / per-fleet cost report.
 *
 *  The claim under test is the one a cost report lives or dies on: **the totals
 *  are the source tables' totals.** Every figure the endpoint returns is
 *  reconciled here against a second computation made straight from `invoices`
 *  and `fuel_logs` with SQL written independently of the route, so a join that
 *  doubled a row, a status that should have been excluded, or a window that
 *  dropped its last day cannot hide behind an expected value copied from the
 *  code under test.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { fuelLogs } from '../src/db/schema'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

const freshKey = (prefix: string) => `${prefix}-${crypto.randomUUID()}`

function send(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(method === 'POST' ? { 'content-type': 'application/json', 'idempotency-key': freshKey('k') } : {}),
    },
    ...(method === 'POST' ? { payload: (body ?? {}) as Record<string, unknown> } : {}),
  })
}

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

interface Fixture {
  fleetId: string
  vehicleA: string
  vehicleB: string
  loneVehicle: string
  invoiceIds: string[]
}

const RUN = ulid().slice(-6)

async function created(res: Awaited<ReturnType<typeof send>>): Promise<string> {
  expect(res.statusCode, res.body).toBe(201)
  return (res.json() as { _id: string })._id
}

async function issue(owner: string, body: Record<string, unknown>): Promise<string> {
  const id = await created(await send('POST', '/invoices', owner, { dueDate: '2026-12-31', ...body }))
  const issued = await send('POST', `/invoices/${id}/issue`, owner, {})
  expect(issued.statusCode, issued.body).toBe(200)
  return id
}

let fixture: Fixture

async function build(): Promise<Fixture> {
  const owner = await harness.token('owner')
  const fleetId = await created(
    await send('POST', '/fleets', owner, {
      name: `Cost Fleet ${RUN}`,
      contractType: 'standard',
      contractValueHalalas: 1_000_000,
      contractStartDate: '2026-01-01',
      contractEndDate: '2026-12-31',
      renewalDate: '2026-12-01',
      contactName: 'Fleet Ops',
      contactPhone: '+966500000011',
    }),
  )
  const customerId = await created(
    await send('POST', '/customers', owner, { name: `Cost Customer ${RUN}`, phone: '+966500000012', type: 'fleet', fleetId }),
  )
  const vehicleA = await created(
    await send('POST', '/vehicles', owner, { plate: `CA${RUN}1`.slice(0, 8), makeModel: 'Toyota Hilux 2023', customerId }),
  )
  const vehicleB = await created(
    await send('POST', '/vehicles', owner, { plate: `CB${RUN}2`.slice(0, 8), makeModel: 'Nissan Patrol 2022', customerId }),
  )
  const loneVehicle = await created(
    await send('POST', '/vehicles', owner, { plate: `CC${RUN}3`.slice(0, 8), makeModel: 'Kia Rio 2021' }),
  )
  const jobA = await created(
    await send('POST', '/jobs', owner, {
      customerId,
      customerName: `Cost Customer ${RUN}`,
      vehicleId: vehicleA,
      vehicleLabel: 'Toyota Hilux 2023',
      service: 'maintenance',
    }),
  )

  /* Invoicing a job needs it at delivery; walking the whole board is not what
   * this file tests, so the stage is set at the table. */
  await harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true)`,
    )
    await tx.execute(sql`update job_cards set stage = 'delivery' where id = ${jobA}`)
  })

  const invoiceIds: string[] = []
  /* A: reaches its vehicle only through the job card. Fractional quantities so
   * the per-line rounding and the invoice's own rounding can disagree. */
  invoiceIds.push(
    await issue(owner, {
      customerName: `Cost Customer ${RUN}`,
      customerId,
      jobCardId: jobA,
      lines: [
        { description: 'Brake pads', kind: 'part', qty: 3, unitPriceHalalas: 3333 },
        { description: 'Labour', kind: 'labour', qty: 1.5, unitPriceHalalas: 1001 },
        { description: 'Shop fee', kind: 'fee', qty: 1, unitPriceHalalas: 505 },
      ],
      discountHalalas: 500,
    }),
  )
  /* B: names its vehicle directly. */
  invoiceIds.push(
    await issue(owner, {
      customerName: `Cost Customer ${RUN}`,
      customerId,
      vehicleId: vehicleB,
      lines: [
        { description: 'Oil filter', kind: 'part', qty: 2.333, unitPriceHalalas: 1999 },
        { description: 'Labour', kind: 'labour', qty: 2, unitPriceHalalas: 7500 },
      ],
    }),
  )
  /* The lone vehicle, outside any fleet. */
  invoiceIds.push(
    await issue(owner, {
      customerName: 'Walk-in',
      vehicleId: loneVehicle,
      lines: [{ description: 'Wipers', kind: 'part', qty: 2, unitPriceHalalas: 2500 }],
    }),
  )
  /* No vehicle and no job: reported as unattributed, not dropped. */
  invoiceIds.push(
    await issue(owner, {
      customerName: 'Counter sale',
      lines: [{ description: 'Coolant', kind: 'part', qty: 1, unitPriceHalalas: 4000 }],
    }),
  )
  /* A draft is not a cost. */
  await created(
    await send('POST', '/invoices', owner, {
      customerName: 'Draft only',
      vehicleId: vehicleA,
      dueDate: '2026-12-31',
      lines: [{ description: 'Never issued', kind: 'part', qty: 1, unitPriceHalalas: 999_999 }],
    }),
  )

  /* Fuel has no write route yet, so the rows go straight in with the tenant
   * context set — the same way the MM-04 schema is exercised elsewhere. */
  await harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true)`,
    )
    const fill = (vehicleId: string, label: string, litres: number, price: number, at: string) => ({
      id: ulid(),
      orgId: SEED.orgId,
      vehicleId,
      vehicleLabel: label,
      litres,
      priceHalalasPerLitre: price,
      totalHalalas: Math.round(litres * price),
      station: 'Test station',
      filledAt: new Date(at),
    })
    await tx.insert(fuelLogs).values([
      fill(vehicleA, 'A', 40.5, 233, new Date().toISOString()),
      fill(vehicleA, 'A', 38, 233, '2020-03-01T10:00:00Z'),
      fill(vehicleB, 'B', 55.25, 218, new Date().toISOString()),
      fill(loneVehicle, 'C', 20, 233, new Date().toISOString()),
    ])
  })
  return { fleetId, vehicleA, vehicleB, loneVehicle, invoiceIds }
}

interface Report {
  range: { from: string | null; to: string | null }
  groupBy: string
  rows: Record<string, string | number | null>[]
  totals: Record<string, number>
  unattributed: Record<string, number> | null
}

async function report(query = ''): Promise<Report> {
  const owner = await harness.token('owner')
  const res = await send('GET', `/reports/vehicle-costs${query}`, owner)
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as Report
}

/** Straight from the source tables, with SQL independent of the route. */
async function source(vehicleId: string, fromIso?: string) {
  return harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true)`,
    )
    const inv = (await tx.execute(sql`
      select coalesce(sum(i.total_halalas),0)::bigint as total, coalesce(sum(i.credited_halalas),0)::bigint as credited,
             coalesce(sum(i.subtotal_halalas),0)::bigint as subtotal, count(*)::int as n
      from invoices i left join job_cards jc on jc.id = i.job_card_id
      where i.status in ('unpaid','partial','paid','overdue','credited','pending_clearance')
        and coalesce(i.vehicle_id, jc.vehicle_id) = ${vehicleId}`)) as unknown as Record<string, string | number>[]
    const fuel = (await tx.execute(sql`
      select coalesce(sum(total_halalas),0)::bigint as total from fuel_logs
      where vehicle_id = ${vehicleId} and deleted_at is null and (${fromIso ?? null}::timestamptz is null or filled_at >= ${fromIso ?? null}::timestamptz)`)) as unknown as Record<string, string | number>[]
    return {
      invoiced: Number(inv[0]!.total),
      credited: Number(inv[0]!.credited),
      subtotal: Number(inv[0]!.subtotal),
      invoices: Number(inv[0]!.n),
      fuel: Number(fuel[0]!.total),
    }
  })
}

describe('GET /reports/vehicle-costs', () => {
  it('totals each vehicle exactly as its source rows do', async () => {
    fixture = await build()
    const body = await report()
    for (const id of [fixture.vehicleA, fixture.vehicleB, fixture.loneVehicle]) {
      const row = body.rows.find((r) => r.vehicleId === id)
      expect(row, id).toBeDefined()
      const src = await source(id)
      expect(src.invoices).toBeGreaterThan(0)
      expect(row!.invoicedHalalas).toBe(src.invoiced)
      expect(row!.creditedHalalas).toBe(src.credited)
      expect(row!.subtotalHalalas).toBe(src.subtotal)
      expect(row!.invoiceCount).toBe(src.invoices)
      expect(row!.fuelHalalas).toBe(src.fuel)
      expect(row!.totalCostHalalas).toBe(src.invoiced - src.credited + src.fuel)
    }
  })

  it('keeps the identities: subtotal = parts + labour + fees + rounding, invoiced = subtotal - discount + vat', async () => {
    const body = await report()
    for (const r of body.rows) {
      const n = (k: string) => Number(r[k])
      expect(n('partsHalalas') + n('labourHalalas') + n('feesHalalas') + n('roundingHalalas')).toBe(n('subtotalHalalas'))
      expect(n('subtotalHalalas') - n('discountHalalas') + n('vatHalalas')).toBe(n('invoicedHalalas'))
      expect(Math.abs(n('roundingHalalas'))).toBeLessThanOrEqual(n('invoiceCount') * 2)
    }
    const a = body.rows.find((r) => r.vehicleId === fixture.vehicleA)!
    /* 3 x 3333, 1.5 x 1001 (1501.5 -> 1502), 1 x 505, less a 500 discount. */
    expect(a.partsHalalas).toBe(9999)
    expect(a.labourHalalas).toBe(1502)
    expect(a.feesHalalas).toBe(505)
    expect(a.discountHalalas).toBe(500)
  })

  it('resolves a job-card-only invoice to the card vehicle, and excludes drafts', async () => {
    const body = await report()
    const a = body.rows.find((r) => r.vehicleId === fixture.vehicleA)!
    expect(a.invoiceCount).toBe(1)
    expect(a.invoicedHalalas).toBeLessThan(900_000)
  })

  it('reports an invoice with no vehicle as unattributed, and the grand total adds up', async () => {
    const body = await report()
    expect(body.unattributed).not.toBeNull()
    expect(body.unattributed!.partsHalalas).toBeGreaterThanOrEqual(4000)
    const direct = await harness.handle.db.transaction(async (tx) => {
      await tx.execute(
        sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true)`,
      )
      const r = (await tx.execute(sql`
        select coalesce(sum(i.total_halalas - i.credited_halalas),0)::bigint as net
        from invoices i left join job_cards jc on jc.id = i.job_card_id
        where i.status in ('unpaid','partial','paid','overdue','credited','pending_clearance')`)) as unknown as { net: string }[]
      const f = (await tx.execute(
        sql`select coalesce(sum(f.total_halalas),0)::bigint as fuel from fuel_logs f where f.deleted_at is null`,
      )) as unknown as { fuel: string }[]
      return { net: Number(r[0]!.net), fuel: Number(f[0]!.fuel) }
    })
    expect(body.totals.totalCostHalalas + body.unattributed!.invoicedHalalas - body.unattributed!.creditedHalalas).toBe(
      direct.net + direct.fuel,
    )
  })

  it('narrows by date: a window that starts today leaves out the 2020 fill, and today stays whole', async () => {
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Riyadh' })
    const body = await report(`?from=${today}&to=${today}&vehicleId=${fixture.vehicleA}`)
    expect(body.rows).toHaveLength(1)
    const all = await report(`?vehicleId=${fixture.vehicleA}`)
    const fuelToday = Math.round(40.5 * 233)
    expect(body.rows[0]!.fuelHalalas).toBe(fuelToday)
    expect(all.rows[0]!.fuelHalalas).toBe(fuelToday + Math.round(38 * 233))
    expect(body.rows[0]!.fuelMilliLitres).toBe(40_500)
    const old = await report(`?from=2020-03-01&to=2020-03-01&vehicleId=${fixture.vehicleA}`)
    expect(old.rows).toHaveLength(1)
    expect(old.rows[0]!.fuelHalalas).toBe(Math.round(38 * 233))
    expect(old.rows[0]!.invoiceCount).toBe(0)
    const src = await source(fixture.vehicleA, '2020-03-01T00:00:00Z')
    expect(all.rows[0]!.fuelHalalas).toBe(src.fuel)
  })

  it('rolls vehicles up into their fleet; a vehicle outside any fleet is not in it', async () => {
    const vehicles = await report()
    const fleet = await report('?groupBy=fleet')
    const row = fleet.rows.find((r) => r.fleetId === fixture.fleetId)!
    expect(row).toBeDefined()
    expect(row.vehicleCount).toBe(2)
    for (const key of ['invoicedHalalas', 'fuelHalalas', 'totalCostHalalas', 'partsHalalas']) {
      const sum = vehicles.rows
        .filter((r) => r.fleetId === fixture.fleetId)
        .reduce((s, r) => s + Number(r[key]), 0)
      expect(row[key], key).toBe(sum)
    }
    const filtered = await report(`?fleetId=${fixture.fleetId}`)
    expect(filtered.rows.map((r) => r.vehicleId).sort()).toEqual([fixture.vehicleA, fixture.vehicleB].sort())
    expect(filtered.unattributed).toBeNull()
  })

  it('exports the same table as CSV with a TOTAL row', async () => {
    const owner = await harness.token('owner')
    const res = await send('GET', `/reports/vehicle-costs?format=csv&fleetId=${fixture.fleetId}`, owner)
    expect(res.statusCode, res.body).toBe(200)
    expect(res.headers['content-type']).toContain('text/csv')
    expect(String(res.headers['content-disposition'])).toContain('vehicle-costs-vehicle-')
    const lines = res.body.trim().split('\r\n')
    expect(lines[0]).toContain('totalCostHalalas')
    expect(lines).toHaveLength(1 + 2 + 1)
    const json = await report(`?fleetId=${fixture.fleetId}`)
    const header = lines[0]!.split(',')
    const total = lines[lines.length - 1]!.split(',')
    expect(total[header.indexOf('plate')]).toBe('TOTAL')
    expect(Number(total[header.indexOf('totalCostHalalas')])).toBe(json.totals.totalCostHalalas)
  })

  it('rejects bad input and bad roles, and never shows another tenant', async () => {
    const owner = await harness.token('owner')
    expect((await send('GET', '/reports/vehicle-costs?from=2026-02-30', owner)).statusCode).toBe(400)
    expect((await send('GET', '/reports/vehicle-costs?groupBy=colour', owner)).statusCode).toBe(400)
    expect((await send('GET', '/reports/vehicle-costs?format=xml', owner)).statusCode).toBe(400)
    const technician = await harness.token('technician')
    expect((await send('GET', '/reports/vehicle-costs', technician)).statusCode).toBe(403)

    const other = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const foreignFleet = await send('GET', `/reports/vehicle-costs?fleetId=${fixture.fleetId}`, other)
    expect(foreignFleet.statusCode).toBe(404)
    const theirs = (await send('GET', '/reports/vehicle-costs', other)).json() as Report
    const mine = new Set([fixture.vehicleA, fixture.vehicleB, fixture.loneVehicle])
    expect(theirs.rows.some((r) => mine.has(String(r.vehicleId)))).toBe(false)
  })
})
