/** The generic record and bulk routes for the front office — appointments,
 *  customers, fleets, job cards, notifications, saved reports and equipment
 *  warranties — run through the shared collection contract.
 *
 *  A fleet's contract value is money behind the patch; a job card's priority
 *  and a customer's type are defaulted in the contract. The contract's "every
 *  other field survives" check covers all three: a partial patch must write
 *  what it names and nothing else.
 */
import { afterAll, beforeAll, describe, it } from 'vitest'
import { startHarness, type Harness } from './harness'
import { client } from './route-client'
import { runCollectionContract, type CollectionSpec } from './collection-contract'

let harness: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const SPECS: CollectionSpec[] = [
  {
    name: 'appointments',
    list: '/api/v1/appointments',
    one: '/api/v1/appointments/:id',
    bulkUpdate: '/api/v1/appointments/bulk-update',
    bulkDelete: '/api/v1/appointments/bulk-delete',
    export: '/api/v1/appointments/export',
    exporter: 'manager',
    cannotExport: 'frontdesk',
    editor: 'frontdesk',
    cannotEdit: 'technician',
    deleter: 'callcenter',
    cannotDelete: 'technician',
    patch: { serviceLabel: 'Brake inspection' },
    expected: { svc: 'Brake inspection' },
  },
  {
    name: 'customers',
    list: '/api/v1/customers',
    one: '/api/v1/customers/:id',
    bulkUpdate: '/api/v1/customers/bulk-update',
    bulkDelete: '/api/v1/customers/bulk-delete',
    export: '/api/v1/customers/export',
    exporter: 'accountant',
    cannotExport: 'frontdesk',
    editor: 'frontdesk',
    cannotEdit: 'technician',
    deleter: 'owner',
    cannotDelete: 'advisor',
    /* `type` is defaulted in the contract; it must survive a rename. */
    patch: { name: 'Renamed Customer' },
    expected: { name: 'Renamed Customer' },
  },
  {
    name: 'fleets',
    list: '/api/v1/fleets',
    one: '/api/v1/fleets/:id',
    bulkUpdate: '/api/v1/fleets/bulk-update',
    bulkDelete: '/api/v1/fleets/bulk-delete',
    export: '/api/v1/fleets/export',
    exporter: 'manager',
    cannotExport: 'advisor',
    editor: 'frontdesk',
    cannotEdit: 'technician',
    deleter: 'manager',
    cannotDelete: 'advisor',
    patch: { contactName: 'Omar Al-Qahtani' },
    expected: { contact: 'Omar Al-Qahtani' },
  },
  {
    name: 'job cards',
    list: '/api/v1/jobs',
    one: '/api/v1/jobs/:id',
    bulkUpdate: '/api/v1/jobs/bulk-update',
    bulkDelete: '/api/v1/jobs/bulk-delete',
    export: '/api/v1/jobs/export',
    exporter: 'accountant',
    cannotExport: 'advisor',
    editor: 'manager',
    cannotEdit: 'parts',
    deleter: 'manager',
    cannotDelete: 'advisor',
    patch: { priority: 'urgent' },
    expected: { pr: 'urgent' },
  },
  {
    name: 'notifications',
    list: '/api/v1/notifications',
    one: '/api/v1/notifications/:id',
    bulkUpdate: '/api/v1/notifications/bulk-update',
    bulkDelete: '/api/v1/notifications/bulk-delete',
    export: '/api/v1/notifications/export',
    exporter: 'owner',
    cannotExport: 'advisor',
    editor: 'advisor',
    cannotEdit: 'supplier',
    deleter: 'advisor',
    cannotDelete: 'customer',
    patch: { read: true },
    expected: { read: true },
    /* Stamped from the transition, never sent. */
    alsoChanges: ['readAt'],
  },
  {
    name: 'saved reports',
    list: '/api/v1/saved-reports',
    one: '/api/v1/saved-reports/:id',
    bulkUpdate: '/api/v1/saved-reports/bulk-update',
    bulkDelete: '/api/v1/saved-reports/bulk-delete',
    export: '/api/v1/saved-reports/export',
    exporter: 'accountant',
    cannotExport: 'superadmin',
    editor: 'accountant',
    cannotEdit: 'owner',
    deleter: 'accountant',
    cannotDelete: 'manager',
    patch: { ownerName: 'Finance team' },
    expected: { owner: 'Finance team' },
  },
  {
    name: 'equipment warranties',
    list: '/api/v1/equipment-warranties',
    one: '/api/v1/equipment-warranties/:id',
    bulkUpdate: '/api/v1/equipment-warranties/bulk-update',
    bulkDelete: '/api/v1/equipment-warranties/bulk-delete',
    export: '/api/v1/equipment-warranties/export',
    exporter: 'accountant',
    cannotExport: 'superadmin',
    editor: 'accountant',
    cannotEdit: 'manager',
    deleter: 'accountant',
    cannotDelete: 'owner',
    patch: { notes: 'Annual service done' },
    expected: { notes: 'Annual service done' },
  },
]

describe('the front-office collections honour the generic collection contract', () => {
  for (const spec of SPECS) {
    it(spec.name, async () => {
      await runCollectionContract(api, spec)
    })
  }
})
