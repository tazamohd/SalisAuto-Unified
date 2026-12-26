/** The workshop's writable registers, each taken through a record’s whole life
 *  (`record-contract.ts`): bays, checklist templates, tyre sets and tyres,
 *  storage slots, the courtesy fleet, drivers and the people attached to a
 *  vehicle. */
import { afterAll, beforeAll, describe, it } from 'vitest'
import { ulid } from 'ulid'
import { startHarness, type Harness } from './harness'
import { insertVehicle } from './endpoint-fixtures'
import { client, expectStatus } from './route-client'
import { runRecordContract, type RecordSpec } from './record-contract'

let harness: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const JOBCARDS = {
  writer: 'owner',
  reader: 'parts',
  outsider: 'hr',
  cannotDelete: 'advisor',
  exporter: 'accountant',
  cannotExport: 'advisor',
} as const

const VEHICLES = {
  writer: 'owner',
  reader: 'qc',
  outsider: 'parts',
  cannotDelete: 'advisor',
  exporter: 'manager',
  cannotExport: 'advisor',
} as const

const tail = () => ulid().slice(-6)

async function tyreSetId(): Promise<string> {
  const { id: vehicleId } = await insertVehicle(harness)
  const set = await api('owner').post('/api/v1/tyre-sets', undefined, { vehicleId, label: 'Fitted set', season: 'summer' })
  return expectStatus(set, 201)._id as string
}

async function customerId(): Promise<string> {
  return expectStatus(await api('owner').get('/api/v1/customers'), 200).rows[0]._id as string
}

const SPECS: RecordSpec[] = [
  {
    name: 'service bays',
    list: '/api/v1/service-bays',
    one: '/api/v1/service-bays/:id',
    history: '/api/v1/service-bays/:id/history',
    bulkUpdate: '/api/v1/service-bays/bulk-update',
    bulkDelete: '/api/v1/service-bays/bulk-delete',
    export: '/api/v1/service-bays/export',
    ...JOBCARDS,
    bodies: async () => [
      { name: 'Lift one', code: `A${tail()}`, kind: 'lift' },
      { name: 'Lift two', code: `B${tail()}`, kind: 'lift' },
    ],
    patch: { notes: 'Serviced this week' },
  },
  {
    name: 'checklist templates',
    list: '/api/v1/checklist-templates',
    one: '/api/v1/checklist-templates/:id',
    history: '/api/v1/checklist-templates/:id/history',
    bulkUpdate: '/api/v1/checklist-templates/bulk-update',
    bulkDelete: '/api/v1/checklist-templates/bulk-delete',
    export: '/api/v1/checklist-templates/export',
    ...JOBCARDS,
    bodies: async () => [
      { name: `Intake ${tail()}`, items: [{ key: 'horn', label: 'Horn' }] },
      { name: `Handover ${tail()}`, items: [{ key: 'lights', label: 'Lights' }] },
    ],
    patch: { active: false },
  },
  {
    name: 'tyre sets',
    list: '/api/v1/tyre-sets',
    one: '/api/v1/tyre-sets/:id',
    history: '/api/v1/tyre-sets/:id/history',
    bulkUpdate: '/api/v1/tyre-sets/bulk-update',
    bulkDelete: '/api/v1/tyre-sets/bulk-delete',
    export: '/api/v1/tyre-sets/export',
    ...VEHICLES,
    bodies: async () => {
      const { id: vehicleId } = await insertVehicle(harness)
      return [
        { vehicleId, label: 'Summer set', season: 'summer' },
        { vehicleId, label: 'Winter set', season: 'winter' },
      ]
    },
    patch: { notes: 'Rotate at the next visit' },
  },
  {
    name: 'tyres',
    list: '/api/v1/tyres',
    one: '/api/v1/tyres/:id',
    history: '/api/v1/tyres/:id/history',
    bulkUpdate: '/api/v1/tyres/bulk-update',
    bulkDelete: '/api/v1/tyres/bulk-delete',
    export: '/api/v1/tyres/export',
    ...VEHICLES,
    bodies: async () => {
      const id = await tyreSetId()
      return [
        { tyreSetId: id, position: 'fl', brand: 'Michelin', size: '265/65 R17' },
        { tyreSetId: id, position: 'fr', brand: 'Michelin', size: '265/65 R17' },
      ]
    },
    patch: { brand: 'Bridgestone' },
  },
  {
    name: 'storage slots',
    list: '/api/v1/storage-slots',
    one: '/api/v1/storage-slots/:id',
    history: '/api/v1/storage-slots/:id/history',
    bulkUpdate: '/api/v1/storage-slots/bulk-update',
    bulkDelete: '/api/v1/storage-slots/bulk-delete',
    export: '/api/v1/storage-slots/export',
    ...VEHICLES,
    bodies: async () => [
      { name: 'Yard one', code: `Y${tail()}`, dailyRateHalalas: 2500 },
      { name: 'Yard two', code: `Z${tail()}`, dailyRateHalalas: 2500 },
    ],
    patch: { dailyRateHalalas: 4000 },
  },
  {
    name: 'courtesy cars',
    list: '/api/v1/loaner-vehicles',
    one: '/api/v1/loaner-vehicles/:id',
    history: '/api/v1/loaner-vehicles/:id/history',
    bulkUpdate: '/api/v1/loaner-vehicles/bulk-update',
    bulkDelete: '/api/v1/loaner-vehicles/bulk-delete',
    export: '/api/v1/loaner-vehicles/export',
    ...VEHICLES,
    bodies: async () => [
      { plate: `L${tail()}`, makeModel: 'Hyundai Elantra 2024' },
      { plate: `M${tail()}`, makeModel: 'Hyundai Elantra 2024' },
    ],
    patch: { notes: 'Valeted' },
  },
  {
    name: 'drivers',
    list: '/api/v1/drivers',
    one: '/api/v1/drivers/:id',
    history: '/api/v1/drivers/:id/history',
    bulkUpdate: '/api/v1/drivers/bulk-update',
    bulkDelete: '/api/v1/drivers/bulk-delete',
    export: '/api/v1/drivers/export',
    ...VEHICLES,
    /* The licence and iqama go only to roles that may change vehicles. */
    hiddenFromReader: [
      ...['licenceNumber', 'licenceExpiresOn', 'licenceState', 'licenceDaysRemaining'],
      ...['iqamaNumber', 'iqamaExpiresOn', 'iqamaState', 'iqamaDaysRemaining'],
    ],
    bodies: async () => [
      { name: 'Faisal Al-Harbi', licenceNumber: `10${Date.now()}`, licenceExpiresOn: '2030-01-01' },
      { name: 'Majed Al-Otaibi', licenceNumber: `20${Date.now()}`, licenceExpiresOn: '2030-01-01' },
    ],
    patch: { status: 'on_leave' },
  },
  {
    name: 'vehicle parties',
    list: '/api/v1/vehicle-parties',
    one: '/api/v1/vehicle-parties/:id',
    history: '/api/v1/vehicle-parties/:id/history',
    bulkUpdate: '/api/v1/vehicle-parties/bulk-update',
    bulkDelete: '/api/v1/vehicle-parties/bulk-delete',
    export: '/api/v1/vehicle-parties/export',
    ...VEHICLES,
    bodies: async () => {
      const { id: vehicleId } = await insertVehicle(harness)
      const party = { vehicleId, partyType: 'customer', partyId: await customerId() }
      return [
        { ...party, role: 'beneficiary' },
        { ...party, role: 'approval_authority' },
      ]
    },
    patch: { notes: 'Confirmed by phone' },
  },
]

describe('a workshop register, from its first row to its last', () => {
  for (const spec of SPECS) {
    it(`${spec.name}: created, read, edited, exported, audited and deleted by the roles that may`, () => runRecordContract(api, spec), 30_000)
  }
})
