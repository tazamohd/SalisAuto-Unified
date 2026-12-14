/** Record reads and exports for the registers that are only ever written by an
 *  action — issuing a courtesy car, measuring a tyre, walking a checklist,
 *  storing a vehicle, claiming on a part, booking a series, asking for a tool.
 *  Each row is made through the route that makes it in the workshop, then read
 *  back through the read contract (`collection-contract.ts`). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { SEED, startHarness, type Harness } from './harness'
import { OTHER, asSeedOrg, insertJob, insertVehicle, uploadJpeg } from './endpoint-fixtures'
import { client, expectStatus } from './route-client'
import { runReadContract, type ReadSpec } from './collection-contract'

let harness: Harness
let api: ReturnType<typeof client>
let photoId = ''
let photoText = ''
let storedItemId = ''
let toolRequestId = ''

const tail = () => ulid().slice(-6)

/** A technician the tool request can be made for. */
async function technicianId(): Promise<string> {
  const id = ulid()
  await asSeedOrg(harness, (tx) =>
    tx.execute(sql`insert into technicians (id, org_id, branch_id, name) values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, 'Endpoint Technician')`),
  )
  return id
}

async function fillVehicleRegisters(): Promise<void> {
  const owner = api('owner')
  const { id: vehicleId, plate } = await insertVehicle(harness)

  const car = expectStatus(
    await owner.post('/api/v1/loaner-vehicles', undefined, { plate: `L${tail()}`, makeModel: 'Hyundai Elantra 2024' }),
    201,
  )
  const dueAt = new Date(Date.now() + 2 * 86_400_000).toISOString()
  expectStatus(
    await owner.post('/api/v1/loaners/agreements', undefined, { loanerId: car._id, customerName: 'Fahad Al-Harbi', dueAt }),
    201,
  )

  const set = expectStatus(
    await owner.post('/api/v1/tyre-sets', undefined, { vehicleId, label: 'Summer set', season: 'summer' }),
    201,
  )
  const tyre = expectStatus(
    await owner.post('/api/v1/tyres', undefined, { tyreSetId: set._id, position: 'fl', brand: 'Michelin', size: '265/65 R17' }),
    201,
  )
  expectStatus(await owner.post('/api/v1/tyres/:id/measurements', { id: tyre._id }, { treadTenthsMm: 62 }), 201)

  const slot = expectStatus(
    await owner.post('/api/v1/storage-slots', undefined, { code: `S${tail()}`, name: 'Yard slot', dailyRateHalalas: 2500 }),
    201,
  )
  const stay = await owner.post('/api/v1/vehicle-storage/items', undefined, { slotId: slot._id, kind: 'vehicle', vehicleId })
  storedItemId = expectStatus(stay, 201)._id

  expectStatus(
    await owner.post('/api/v1/jobs', undefined, {
      customerName: 'Endpoint Fixture',
      vehicleLabel: 'Toyota Hilux 2023',
      vehicleId,
      odometerKm: 12_000,
      service: 'maintenance',
    }),
    201,
  )

  const csv = `plate,filledAt,litres,priceHalalasPerLitre,odometerKm,station\n${plate},2026-03-01,40,235,12100,Al-Drees`
  const imported = await owner.post('/api/v1/fuel-logs/import', undefined, { csv }, { query: { dryRun: false } })
  expect(expectStatus(imported, 200)).toMatchObject({ dryRun: false, rows: 1, created: 1, errors: [] })
}

async function fillJobRegisters(): Promise<void> {
  const owner = api('owner')
  const { id: vehicleId } = await insertVehicle(harness)

  const template = expectStatus(
    await owner.post('/api/v1/checklist-templates', undefined, { name: `Intake ${tail()}`, items: [{ key: 'horn', label: 'Horn' }] }),
    201,
  )
  expectStatus(
    await owner.post('/api/v1/vehicle-checklists', undefined, {
      templateId: template._id,
      vehicleId,
      answers: [{ key: 'horn', result: 'pass' }],
    }),
    201,
  )

  const walkaround = expectStatus(await owner.post('/api/v1/vehicle-walkarounds', undefined, { vehicleId, kind: 'checkin' }), 201)
  const photo = await uploadJpeg(harness, 'owner', '/api/v1/vehicle-walkarounds/:id/photos', { id: walkaround._id })
  expect(photo.status, photo.text).toBe(201)
  photoId = photo.body._id
  photoText = photo.text

  expectStatus(await owner.put('/api/v1/part-warranty-settings', undefined, { photosRequired: false }), 200)
  const line = expectStatus(
    await owner.post('/api/v1/job-cards/:id/part-warranties', { id: await insertJob(harness, vehicleId) }, {
      partNumber: 'BRK-PAD-F-01',
      partName: 'Front brake pads',
      warrantyStart: '2026-10-20',
      warrantyEnd: '2027-10-19',
      labourWarrantyEnd: '2026-11-19',
    }),
    201,
  )
  expectStatus(await owner.post('/api/v1/part-warranties/:id/close', { id: line._id }, {}), 200)
  expectStatus(
    await api('procurement').post('/api/v1/part-warranties/:id/claims', { id: line._id }, {
      claimAgainst: 'oem',
      oemName: 'Denso',
      reason: 'Failed at three months.',
      claimedHalalas: 85_000,
    }),
    201,
  )
}

async function fillPlanningRegisters(): Promise<void> {
  expectStatus(
    await api('owner').post('/api/v1/appointment-series', undefined, {
      customerName: 'Saeed Al-Otaibi',
      vehicleLabel: 'Toyota Camry 2021',
      plate: 'RSC 2001',
      serviceLabel: 'Oil Change',
      bay: `Series Bay ${tail()}`,
      timeLabel: '9:00 AM',
      durationMins: 60,
      scheduledDate: '2032-03-02',
      endDate: '2032-03-16',
      frequency: 'weekly',
    }),
    201,
  )
  const tool = expectStatus(await api('parts').post('/api/v1/workshop-tools', undefined, { name: 'Torque wrench', category: 'hand' }), 201)
  const asked = await api('owner').post('/api/v1/workshop-tools/:id/requests', { id: tool._id }, {
    technicianId: await technicianId(),
    expectedReturnOn: new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10),
    reason: 'Suspension job',
  })
  toolRequestId = expectStatus(asked, 200)._id
}

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
  await fillVehicleRegisters()
  await fillJobRegisters()
  await fillPlanningRegisters()
}, 180_000)

afterAll(async () => {
  await harness?.close()
})

const VEHICLES = { reader: 'advisor', cannotView: 'parts', exporter: 'manager', cannotExport: 'advisor' } as const
const JOBCARDS = { reader: 'advisor', cannotView: 'hr', exporter: 'accountant', cannotExport: 'advisor' } as const

const SPECS: ReadSpec[] = [
  {
    name: 'courtesy-car agreements',
    list: '/api/v1/loaner-agreements',
    one: '/api/v1/loaner-agreements/:id',
    export: '/api/v1/loaner-agreements/export',
    ...VEHICLES,
  },
  {
    name: 'odometer readings',
    list: '/api/v1/odometer-readings',
    one: '/api/v1/odometer-readings/:id',
    export: '/api/v1/odometer-readings/export',
    ...VEHICLES,
  },
  {
    name: 'tyre measurements',
    list: '/api/v1/tyre-measurements',
    one: '/api/v1/tyre-measurements/:id',
    export: '/api/v1/tyre-measurements/export',
    ...VEHICLES,
  },
  {
    name: 'fuel logs',
    list: '/api/v1/fuel-logs',
    one: '/api/v1/fuel-logs/:id',
    export: '/api/v1/fuel-logs/export',
    ...VEHICLES,
  },
  {
    name: 'stored items',
    list: '/api/v1/stored-items',
    one: '/api/v1/stored-items/:id',
    export: '/api/v1/stored-items/export',
    ...VEHICLES,
  },
  {
    name: 'vehicle checklists',
    list: '/api/v1/vehicle-checklists',
    one: '/api/v1/vehicle-checklists/:id',
    export: '/api/v1/vehicle-checklists/export',
    ...JOBCARDS,
  },
  {
    name: 'workshop photos',
    list: '/api/v1/workshop-photos',
    one: '/api/v1/workshop-photos/:id',
    export: '/api/v1/workshop-photos/export',
    ...JOBCARDS,
  },
  {
    name: 'part-warranty claims',
    list: '/api/v1/part-warranty-claims',
    one: '/api/v1/part-warranty-claims/:id',
    export: '/api/v1/part-warranty-claims/export',
    reader: 'procurement',
    cannotView: 'hr',
    exporter: 'procurement',
    cannotExport: 'parts',
  },
  {
    name: 'appointment series',
    list: '/api/v1/appointment-series',
    one: '/api/v1/appointment-series/:id',
    export: '/api/v1/appointment-series/export',
    reader: 'advisor',
    cannotView: 'hr',
    exporter: 'manager',
    cannotExport: 'advisor',
  },
  {
    name: 'tool requests',
    list: '/api/v1/workshop-tool-requests',
    one: '/api/v1/workshop-tool-requests/:id',
    export: '/api/v1/workshop-tool-requests/export',
    reader: 'advisor',
    cannotView: 'hr',
    exporter: 'accountant',
    cannotExport: 'advisor',
  },
]

describe('a register written only by its action', () => {
  it.each(SPECS.map((spec) => [spec.name, spec] as const))('%s: read and exported by the roles that may', async (_name, spec) =>
    runReadContract(api, spec),
  )

  it('carries the action into the record’s own history', async () => {
    const stored = expectStatus(await api('owner').get('/api/v1/stored-items/:id/history', { id: storedItemId }), 200)
    expect(stored.entityId).toBe(storedItemId)
    expect(stored.entries.length).toBeGreaterThan(0)
    const asked = expectStatus(await api('owner').get('/api/v1/workshop-tool-requests/:id/history', { id: toolRequestId }), 200)
    expect(asked.entries.length).toBeGreaterThan(0)
  })
})

describe('GET /workshop-photos/:id/file', () => {
  it('serves the bytes to whoever may read the job, and the storage key to nobody', async () => {
    expect(photoText).not.toContain('storageKey')
    const file = await api('advisor').get('/api/v1/workshop-photos/:id/file', { id: photoId })
    expect(file.status).toBe(200)
    expect(file.headers['content-type']).toBe('image/jpeg')
    expect(file.text.length).toBeGreaterThan(0)
    expectStatus(await api('hr').get('/api/v1/workshop-photos/:id/file', { id: photoId }), 403)
    expectStatus(await api('advisor', OTHER).get('/api/v1/workshop-photos/:id/file', { id: photoId }), 404)
  })
})

describe('POST /fuel-logs/import', () => {
  it('lets the front desk try a file but not write it', async () => {
    const csv = 'plate,filledAt,litres,priceHalalasPerLitre,odometerKm,station\nNOSUCHCAR,2026-03-01,40,235,12100,Al-Drees'
    const tried = await api('advisor').post('/api/v1/fuel-logs/import', undefined, { csv }, { query: { dryRun: true } })
    const report = expectStatus(tried, 200)
    expect(report).toMatchObject({ dryRun: true, created: 0 })
    expect(report.errors.length).toBeGreaterThan(0)
    expectStatus(await api('advisor').post('/api/v1/fuel-logs/import', undefined, { csv }, { query: { dryRun: false } }), 403)
    expectStatus(await api('owner').post('/api/v1/fuel-logs/import', undefined, { csv }, { query: { dryRun: false } }), 422)
  })
})
