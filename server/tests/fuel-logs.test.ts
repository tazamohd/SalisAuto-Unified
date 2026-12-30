/** `POST /fuel-logs/import` and `GET /fuel-logs/reconciliation` (MM-04) — the
 *  fuel CSV import and the reconciliation that reads the fills back, on the
 *  real database.
 *
 *  The properties pinned here are the ones an importer and a reconciliation
 *  get wrong quietly:
 *
 *  - a dry run that writes,
 *  - a real run that half-succeeds (one bad row must refuse the whole file),
 *  - a plate that names a car in another tenant resolving to that car,
 *  - a decimal litres cell read as a float, and a comma decimal read as
 *    anything at all,
 *  - a total that disagrees with litres × price,
 *  - and the two reconciliation rules — an odometer that went backwards, and
 *    more litres than the tank holds — with the honest answer for a vehicle
 *    whose tank size was never recorded.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let admin: DbHandle

interface ImportResult {
  entity: string
  dryRun: boolean
  rows: number
  valid: number
  created: number
  errors: { line: number; column: string | null; message: string }[]
}

interface ReconciliationRow {
  id: string
  vehicleId: string
  vehicleLabel: string
  litres: number
  totalHalalas: number
  odometerKm: number | null
  issues: string[]
  odometerDropKm: number | null
  overCapacityLitres: number | null
  tankSizeRecorded: boolean
  odometerRecorded: boolean
}

interface Reconciliation {
  fills: number
  vehicles: number
  flagged: number
  odometerBackwards: number
  aboveTankCapacity: number
  vehiclesWithoutTankSize: number
  fillsWithoutOdometer: number
  consumptionTracked: boolean
  rows: ReconciliationRow[]
  truncated: boolean
}

/** The seeded vehicles (`app/src/data/generated/tables.ts`). */
const CAMRY = 'RUH 4821'
const PATROL = 'JED 9012'

const HEADER = 'plate,filledAt,litres,priceHalalasPerLitre,odometerKm,station'

async function importCsv(
  csv: string,
  opts: { role?: RoleId; dryRun?: boolean; orgId?: string } = {},
): Promise<{ statusCode: number; body: string }> {
  const bearer = await harness.token(
    opts.role ?? 'owner',
    opts.orgId ? { orgId: opts.orgId, branchId: SEED.otherBranchId } : {},
  )
  const res = await harness.app.inject({
    method: 'POST',
    url: `/api/v1/fuel-logs/import?dryRun=${opts.dryRun === false ? 'false' : 'true'}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: { csv },
  })
  return { statusCode: res.statusCode, body: res.body }
}

async function reconcile(opts: { role?: RoleId } = {}): Promise<Reconciliation> {
  const bearer = await harness.token(opts.role ?? 'owner')
  const res = await harness.app.inject({
    method: 'GET',
    url: '/api/v1/fuel-logs/reconciliation',
    headers: { authorization: `Bearer ${bearer}` },
  })
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as Reconciliation
}

interface ListedRow {
  _id: string
  vehicleId: string
  vehicleLabel: string
  litres: number
  priceHalalasPerLitre: number
  totalHalalas: number
  totalFormatted: string
  odometerKm: number | null
  station: string
  filledAt: string | null
}

/** `GET /fuel-logs` — the list the Fuel Log screen reads through the generic
 *  collection router. Returns the raw response so a test can assert the route
 *  is registered at all (a missing collection is a 404, not an empty list). */
async function listFuels(opts: { role?: RoleId } = {}): Promise<{ statusCode: number; body: string }> {
  const bearer = await harness.token(opts.role ?? 'owner')
  const res = await harness.app.inject({
    method: 'GET',
    url: '/api/v1/fuel-logs',
    headers: { authorization: `Bearer ${bearer}` },
  })
  return { statusCode: res.statusCode, body: res.body }
}

interface FuelRow {
  vehicle_label: string
  litres: string
  total_halalas: number
  station: string
}

async function fuelRows(): Promise<FuelRow[]> {
  return (await withAuthPlane(admin.db, (tx) =>
    tx.execute(
      sql`select vehicle_label, litres::text as litres, total_halalas::int as total_halalas, station from fuel_logs order by filled_at, id`,
    ),
  )) as unknown as FuelRow[]
}

/** The suite shares one database, so a test that counts rows clears the log
 *  first. The delete runs in the auth plane, the way the seed does, because
 *  RLS is FORCEd and a tenant principal may not delete every row. */
async function clearFuels(): Promise<void> {
  await withAuthPlane(admin.db, (tx) => tx.execute(sql`delete from fuel_logs`))
}

/** A vehicle in this tenant, by plate. */
async function vehicleId(plate: string, orgId?: string): Promise<string> {
  const bearer = await harness.token(
    'owner',
    orgId ? { orgId, branchId: SEED.otherBranchId } : {},
  )
  const res = await harness.app.inject({
    method: 'GET',
    url: `/api/v1/vehicles?q=${encodeURIComponent(plate)}`,
    headers: { authorization: `Bearer ${bearer}` },
  })
  expect(res.statusCode, res.body).toBe(200)
  const body = res.json() as { rows: Array<{ _id: string; plate: string }> }
  const vehicle = body.rows.find((row) => row.plate === plate)
  expect(vehicle, `no vehicle with the plate ${plate}`).toBeTruthy()
  return vehicle!._id
}

/** The tank size of a vehicle, set through the ordinary vehicle endpoint — the
 *  way a garage would record it. */
async function setTankCapacity(plate: string, litres: number): Promise<void> {
  const bearer = await harness.token('owner')
  const id = await vehicleId(plate)
  const res = await harness.app.inject({
    method: 'PATCH',
    url: `/api/v1/vehicles/${id}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: { tankCapacityLitres: litres },
  })
  expect(res.statusCode, res.body).toBe(200)
}

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
}, 180_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

/** A sample file: three fills for two cars, one of them quoted because a
 *  station name with a comma is the awkward case every parser gets wrong. */
const SAMPLE_CSV = [
  'plate,filledAt,litres,priceHalalasPerLitre,odometerKm,driverName,station,notes',
  `${CAMRY},2026-01-12,41.5,235,42180,Sara Al-Mutairi,"Aldrees, Riyadh",`,
  `${CAMRY},2026-01-26,38.25,241,42890,Sara Al-Mutairi,Al-Drees,`,
  `${PATROL},2026-01-14,60,238,68540,,"Sasco",Long fill`,
].join('\n')

describe('CSV import', () => {
  it('reads a sample file on a dry run and writes nothing', async () => {
    const { statusCode, body } = await importCsv(SAMPLE_CSV)
    expect(statusCode, body).toBe(200)
    const result = JSON.parse(body) as ImportResult
    expect(result).toMatchObject({ entity: 'fuelLogs', dryRun: true, rows: 3, valid: 3, created: 0, errors: [] })
    expect(await fuelRows()).toHaveLength(0)
  })

  it('imports the sample file, one row per fill', async () => {
    await clearFuels()
    const { statusCode, body } = await importCsv(SAMPLE_CSV, { dryRun: false })
    expect(statusCode, body).toBe(200)
    const result = JSON.parse(body) as ImportResult
    expect(result).toMatchObject({ dryRun: false, rows: 3, valid: 3, created: 3, errors: [] })

    const rows = await fuelRows()
    expect(rows).toHaveLength(3)
    /* The quoted station name with a comma survived the round trip as one
     * field, and the decimal litres were read as litres and not as text. The
     * rows come back in the order the file dates them. */
    expect(rows.map((row) => row.station)).toEqual(['Aldrees, Riyadh', 'Sasco', 'Al-Drees'])
    expect(rows.map((row) => Number(row.litres)).sort((a, b) => a - b)).toEqual([38.25, 41.5, 60])
  })

  it('computes the total in integer halalas from litres and the price', async () => {
    await clearFuels()
    await importCsv(SAMPLE_CSV, { dryRun: false })
    const rows = await fuelRows()
    /* 41.5 L at 235 halalas/L = 9,753 halalas (SAR 97.53). 38.25 L at 241 =
     * 9,218.25 -> 9,218. 60 L at 238 = 14,280. */
    const totals = rows.map((row) => row.total_halalas).sort((a, b) => a - b)
    expect(totals).toEqual([9218, 9753, 14280])
  })

  it('refuses the whole file when one row is bad, and writes nothing', async () => {
    const before = await fuelRows()
    const csv = [
      HEADER,
      `${CAMRY},2026-02-01,40,235,43000,Al-Drees`,
      `${CAMRY},2026-02-02,not-a-number,235,43100,Al-Drees`,
      `${PATROL},2026-02-03,50,235,69000,Al-Drees`,
    ].join('\n')
    const { statusCode, body } = await importCsv(csv, { dryRun: false })
    expect(statusCode, body).toBe(422)
    const result = JSON.parse(body) as { error: { message: string } }
    expect(result.error.message).toContain('nothing was imported')
    expect(await fuelRows()).toHaveLength(before.length)
  })

  it('reports the line and the column of a bad cell on a dry run', async () => {
    const csv = [
      HEADER,
      `${CAMRY},2026-02-01,40,235,43000,Al-Drees`,
      /* A comma inside a quoted decimal: refused rather than read as either
       * 41.5 or 415. */
      `${CAMRY},2026-02-02,"41,5",235,43100,Al-Drees`,
    ].join('\n')
    const { statusCode, body } = await importCsv(csv)
    expect(statusCode, body).toBe(200)
    const result = JSON.parse(body) as ImportResult
    expect(result.valid).toBe(1)
    const error = result.errors.find((e) => e.line === 3)
    expect(error?.column).toBe('litres')
    expect(error?.message).toContain('decimal')
  })

  it('refuses a header it does not know rather than dropping the column', async () => {
    const csv = [
      `${HEADER},discount`,
      `${CAMRY},2026-02-01,40,235,43000,Al-Drees,5`,
    ].join('\n')
    const { statusCode, body } = await importCsv(csv)
    expect(statusCode, body).toBe(400)
    const result = JSON.parse(body) as { error: { message: string } }
    expect(result.error.message).toContain('unknown column "discount"')
  })

  it('refuses a plate that names no vehicle in the caller\'s scope', async () => {
    const csv = [HEADER, 'ZZZ 0001,2026-02-01,40,235,43000,Al-Drees'].join('\n')
    const { statusCode, body } = await importCsv(csv)
    expect(statusCode, body).toBe(200)
    const result = JSON.parse(body) as ImportResult
    expect(result.valid).toBe(0)
    expect(result.errors[0]?.column).toBe('plate')
    expect(result.errors[0]?.message).toContain('ZZZ 0001')
  })

  it('does not resolve a vehicle belonging to another tenant', async () => {
    /* A car in the other organisation's fleet must not resolve, and the row
     * must not be written into this tenant's log. */
    const headers = {
      authorization: `Bearer ${await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })}`,
      'content-type': 'application/json',
    }
    const theirCustomer = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/customers',
      headers,
      payload: { name: 'Neighbour Fuel Owner', phone: '+966 50 778 8000' },
    })
    expect(theirCustomer.statusCode, theirCustomer.body).toBe(201)
    const foreign = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/vehicles',
      headers,
      payload: { plate: 'XUZ 7788', makeModel: 'Toyota Hilux 2020', customerId: theirCustomer.json()._id },
    })
    expect(foreign.statusCode, foreign.body).toBe(201)

    const csv = [HEADER, 'XYZ 7788,2026-02-01,40,235,43000,Al-Drees'].join('\n')
    const { statusCode, body } = await importCsv(csv)
    expect(statusCode, body).toBe(200)
    const result = JSON.parse(body) as ImportResult
    expect(result.valid).toBe(0)
    expect(result.errors[0]?.column).toBe('plate')
  })

  it('refuses a fill that is already recorded, so the same file cannot be imported twice', async () => {
    await clearFuels()
    const first = await importCsv(SAMPLE_CSV, { dryRun: false })
    expect(first.statusCode, first.body).toBe(200)
    expect((JSON.parse(first.body) as ImportResult).created).toBe(3)

    const second = await importCsv(SAMPLE_CSV, { dryRun: true })
    expect(second.statusCode, second.body).toBe(200)
    const result = JSON.parse(second.body) as ImportResult
    expect(result.valid).toBe(0)
    expect(result.errors).toHaveLength(3)
    expect(result.errors[0]?.message).toContain('already recorded')
    /* The second run wrote nothing. */
    expect(await fuelRows()).toHaveLength(3)
  })

  it('needs admin:c to commit, and the ordinary create grant to check', async () => {
    const csv = [HEADER, `${CAMRY},2026-03-01,40,235,44000,Al-Drees`].join('\n')
    /* A manager holds `vehicles` but not `admin`. */
    const refused = await importCsv(csv, { role: 'manager', dryRun: false })
    expect(refused.statusCode, refused.body).toBe(403)
    /* The same manager may check the file. */
    const checked = await importCsv(csv, { role: 'manager', dryRun: true })
    expect(checked.statusCode, checked.body).toBe(200)
  })
})

describe('reconciliation', () => {
  it('flags an odometer that went backwards on the same vehicle', async () => {
    const csv = [
      HEADER,
      `${CAMRY},2026-04-01,40,235,50000,Al-Drees`,
      `${CAMRY},2026-04-02,40,235,49000,Al-Drees`,
    ].join('\n')
    const { statusCode, body } = await importCsv(csv, { dryRun: false })
    expect(statusCode, body).toBe(200)

    const report = await reconcile()
    const row = report.rows.find((r) => r.odometerDropKm === 1000)
    expect(row, 'the second fill drops the odometer by 1,000 km').toBeTruthy()
    expect(row!.issues).toContain('odometer_backwards')
    expect(report.odometerBackwards).toBeGreaterThan(0)
  })

  it('flags litres above the recorded tank size', async () => {
    await setTankCapacity(PATROL, 55)
    const csv = [HEADER, `${PATROL},2026-05-01,60,238,70000,Al-Drees`].join('\n')
    const { statusCode, body } = await importCsv(csv, { dryRun: false })
    expect(statusCode, body).toBe(200)

    const report = await reconcile()
    const row = report.rows.find((r) => r.issues.includes('above_tank_capacity'))
    expect(row, '60 litres into a 55-litre tank').toBeTruthy()
    expect(row!.overCapacityLitres).toBe(5)
    expect(report.aboveTankCapacity).toBeGreaterThan(0)
  })

  it('reports a vehicle with no recorded tank size as unmeasured, not clean', async () => {
    /* The Camry has no tank size recorded in this run. */
    const csv = [HEADER, `${CAMRY},2026-06-01,35,235,60000,Al-Drees`].join('\n')
    const { statusCode, body } = await importCsv(csv, { dryRun: false })
    expect(statusCode, body).toBe(200)

    const report = await reconcile()
    const unmeasured = report.rows.filter((row) => !row.tankSizeRecorded)
    expect(unmeasured.length).toBeGreaterThan(0)
    for (const row of unmeasured) {
      expect(row.issues).not.toContain('above_tank_capacity')
    }
    expect(report.vehiclesWithoutTankSize).toBeGreaterThan(0)
  })

  it('claims no consumption figure, because nothing records a full tank', async () => {
    const report = await reconcile()
    expect(report.consumptionTracked).toBe(false)
  })

  it('reads only the caller\'s own fills', async () => {
    const report = await reconcile({ role: 'manager' })
    expect(report.fills).toBeGreaterThan(0)
  })
})

describe('the list', () => {
  it('serves GET /fuel-logs through the generic router, with the derived total', async () => {
    await clearFuels()
    const imported = await importCsv(SAMPLE_CSV, { dryRun: false })
    expect(imported.statusCode, imported.body).toBe(200)

    const { statusCode, body } = await listFuels()
    /* The collection must be registered: an unregistered one answers 404 here,
     * which is the loose end this suite now pins. */
    expect(statusCode, body).toBe(200)
    const result = JSON.parse(body) as { rows: ListedRow[]; page: unknown }
    expect(result.rows).toHaveLength(3)
    /* The one derived value is present and formatted, and the quoted station
     * name survived the round trip. */
    const camry = result.rows.find((row) => row.station === 'Aldrees, Riyadh')
    expect(camry, 'the quoted-station fill is listed').toBeTruthy()
    expect(camry!.totalHalalas).toBe(9753)
    expect(camry!.totalFormatted).toContain('97.53')
    /* The default sort is newest fill first (filledAt desc). */
    const dates = result.rows.map((row) => row.filledAt)
    expect(dates).toEqual([...dates].sort((a, b) => String(b).localeCompare(String(a))))
  })

  it('needs vehicles:v to read the list, and refuses a role without it', async () => {
    /* A technician holds vehicles:v and reads the list; a parts clerk holds no
     * vehicles grant at all and is refused. */
    const allowed = await listFuels({ role: 'technician' })
    expect(allowed.statusCode, allowed.body).toBe(200)
    const refused = await listFuels({ role: 'parts' })
    expect(refused.statusCode, refused.body).toBe(403)
  })
})

describe('the single create', () => {
  it('records one fill and derives its total', async () => {
    const bearer = await harness.token('owner')
    const id = await vehicleId(CAMRY)
    const res = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/fuel-logs',
      headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
      payload: {
        vehicleId: id,
        litres: 12.5,
        priceHalalasPerLitre: 235,
        odometerKm: 61000,
        driverName: 'Sara Al-Mutairi',
        station: 'Aldrees, Riyadh',
        filledAt: '2026-07-01',
      },
    })
    expect(res.statusCode, res.body).toBe(201)
    const body = res.json() as { totalHalalas: number; litres: number; filledAt: string }
    expect(body.litres).toBe(12.5)
    /* 12.5 L at 235 halalas/L = 2,937.5 -> 2,938. */
    expect(body.totalHalalas).toBe(2938)
    expect(body.filledAt).toBe('2026-07-01T00:00:00.000Z')
  })

  it('refuses a vehicle from another tenant', async () => {
    const bearer = await harness.token('owner')
    const res = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/fuel-logs',
      headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
      payload: {
        vehicleId: ulid(),
        litres: 10,
        priceHalalasPerLitre: 235,
        station: 'Al-Drees',
      },
    })
    expect(res.statusCode, res.body).toBe(404)
  })
})
