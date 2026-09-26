/** The generic record and bulk routes for CRM — campaigns, leads,
 *  opportunities, tasks and customer feedback — run through the shared
 *  collection contract, plus the read-only segments.
 *
 *  CRM rows carry money (a lead's and an opportunity's value, a campaign's
 *  budget) behind `.default(0)` in the contract. The contract's "every other
 *  field survives" check is what proves a partial patch never resets one of
 *  them to zero.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SEED, startHarness, type Harness } from './harness'
import { client, expectStatus } from './route-client'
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
    name: 'vehicles',
    list: '/api/v1/vehicles',
    one: '/api/v1/vehicles/:id',
    bulkUpdate: '/api/v1/vehicles/bulk-update',
    bulkDelete: '/api/v1/vehicles/bulk-delete',
    export: '/api/v1/vehicles/export',
    exporter: 'manager',
    cannotExport: 'frontdesk',
    editor: 'frontdesk',
    cannotEdit: 'parts',
    deleter: 'manager',
    cannotDelete: 'advisor',
    /* Mileage is presented twice — formatted and raw — and both move. */
    patch: { mileageKm: 123_456 },
    expected: { mileageKm: 123_456 },
    alsoChanges: ['mileage'],
  },
  {
    name: 'campaigns',
    list: '/api/v1/crm/campaigns',
    one: '/api/v1/crm/campaigns/:id',
    bulkUpdate: '/api/v1/crm/campaigns/bulk-update',
    bulkDelete: '/api/v1/crm/campaigns/bulk-delete',
    export: '/api/v1/crm/campaigns/export',
    exporter: 'manager',
    cannotExport: 'callcenter',
    editor: 'callcenter',
    cannotEdit: 'technician',
    deleter: 'callcenter',
    cannotDelete: 'advisor',
    patch: { name: 'Summer AC check' },
    expected: { name: 'Summer AC check' },
  },
  {
    name: 'leads',
    list: '/api/v1/crm/leads',
    one: '/api/v1/crm/leads/:id',
    bulkUpdate: '/api/v1/crm/leads/bulk-update',
    bulkDelete: '/api/v1/crm/leads/bulk-delete',
    export: '/api/v1/crm/leads/export',
    exporter: 'owner',
    cannotExport: 'advisor',
    editor: 'advisor',
    cannotEdit: 'accountant',
    deleter: 'manager',
    cannotDelete: 'advisor',
    patch: { score: 88 },
    expected: { score: 88 },
  },
  {
    name: 'opportunities',
    list: '/api/v1/crm/opportunities',
    one: '/api/v1/crm/opportunities/:id',
    bulkUpdate: '/api/v1/crm/opportunities/bulk-update',
    bulkDelete: '/api/v1/crm/opportunities/bulk-delete',
    export: '/api/v1/crm/opportunities/export',
    exporter: 'manager',
    cannotExport: 'callcenter',
    editor: 'manager',
    cannotEdit: 'frontdesk',
    deleter: 'owner',
    cannotDelete: 'advisor',
    patch: { ownerName: 'Faisal Al-Harbi', probabilityPct: 75 },
    /* Presented as `owner` and `prob`; `value` (the money) must not move. */
    expected: { owner: 'Faisal Al-Harbi', prob: '75%' },
  },
  {
    name: 'tasks',
    list: '/api/v1/crm/tasks',
    one: '/api/v1/crm/tasks/:id',
    bulkUpdate: '/api/v1/crm/tasks/bulk-update',
    bulkDelete: '/api/v1/crm/tasks/bulk-delete',
    export: '/api/v1/crm/tasks/export',
    exporter: 'owner',
    cannotExport: 'advisor',
    editor: 'callcenter',
    cannotEdit: 'hr',
    deleter: 'callcenter',
    cannotDelete: 'advisor',
    patch: { status: 'done' },
    expected: { status: 'done' },
  },
  {
    name: 'customer feedback',
    list: '/api/v1/customer-feedback',
    one: '/api/v1/customer-feedback/:id',
    bulkUpdate: '/api/v1/customer-feedback/bulk-update',
    bulkDelete: '/api/v1/customer-feedback/bulk-delete',
    export: '/api/v1/customer-feedback/export',
    exporter: 'manager',
    cannotExport: 'callcenter',
    editor: 'advisor',
    cannotEdit: 'technician',
    deleter: 'manager',
    cannotDelete: 'advisor',
    patch: { comment: 'Called back; resolved' },
    expected: { comment: 'Called back; resolved' },
  },
]

describe('the CRM collections honour the generic collection contract', () => {
  for (const spec of SPECS) {
    it(spec.name, async () => {
      await runCollectionContract(api, spec)
    })
  }
})

describe('CRM segments (read-only)', () => {
  it('reads one segment; another tenant 404s; a role without CRM is 403', async () => {
    const [segment] = expectStatus(await api('advisor').get('/api/v1/crm/segments'), 200).rows as { _id: string }[]
    expect(segment).toBeTruthy()
    const read = await api('advisor').get('/api/v1/crm/segments/:id', { id: segment!._id })
    expect(expectStatus(read, 200)._id).toBe(segment!._id)
    expectStatus(await api('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }).get('/api/v1/crm/segments/:id', { id: segment!._id }), 404)
    expectStatus(await api('technician').get('/api/v1/crm/segments/:id', { id: segment!._id }), 403)
  })

  it('exports segments to manager (export grant) and not to advisor', async () => {
    const ok = await api('manager').get('/api/v1/crm/segments/export')
    expect(ok.status, ok.text).toBe(200)
    expectStatus(await api('advisor').get('/api/v1/crm/segments/export'), 403)
  })
})
