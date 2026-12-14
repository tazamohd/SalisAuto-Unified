/** The accounting set-up tables and the workflow definitions, each taken
 *  through a record’s whole life (`record-contract.ts`). Journals, partners and
 *  approval workflows have no delete route: they are archived, because entries
 *  and runs go on naming them. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startHarness, type Harness } from './harness'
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

const ACCOUNTING = {
  writer: 'accountant',
  reader: 'manager',
  outsider: 'advisor',
  cannotDelete: 'owner',
  exporter: 'accountant',
  cannotExport: 'superadmin',
} as const

async function journalId(code: string): Promise<string> {
  const { rows } = expectStatus(
    await api('accountant').get('/api/v1/accounting/journals', undefined, { query: { pageSize: 200 } }),
    200,
  ) as { rows: { _id: string; code: string }[] }
  const journal = rows.find((row) => row.code === code)
  expect(journal, `the seed carries the ${code} journal`).toBeDefined()
  return journal!._id
}

const SPECS: RecordSpec[] = [
  {
    name: 'account groups',
    list: '/api/v1/accounting/account-groups',
    one: '/api/v1/accounting/account-groups/:id',
    history: '/api/v1/accounting/account-groups/:id/history',
    bulkUpdate: '/api/v1/accounting/account-groups/bulk-update',
    bulkDelete: '/api/v1/accounting/account-groups/bulk-delete',
    export: '/api/v1/accounting/account-groups/export',
    ...ACCOUNTING,
    bodies: async () => [
      { codePrefixStart: '97', codePrefixEnd: '97', name: 'Memo one' },
      { codePrefixStart: '98', codePrefixEnd: '98', name: 'Memo two' },
    ],
    patch: { nameAr: 'حسابات نظامية' },
  },
  {
    name: 'journals',
    list: '/api/v1/accounting/journals',
    one: '/api/v1/accounting/journals/:id',
    history: '/api/v1/accounting/journals/:id/history',
    bulkUpdate: '/api/v1/accounting/journals/bulk-update',
    export: '/api/v1/accounting/journals/export',
    ...ACCOUNTING,
    bodies: async () => [
      { code: 'EPJ1', name: 'Adjustments one', type: 'general' },
      { code: 'EPJ2', name: 'Adjustments two', type: 'general' },
    ],
    patch: { nameAr: 'قيود التسوية' },
  },
  {
    name: 'payment terms',
    list: '/api/v1/accounting/payment-terms',
    one: '/api/v1/accounting/payment-terms/:id',
    history: '/api/v1/accounting/payment-terms/:id/history',
    bulkUpdate: '/api/v1/accounting/payment-terms/bulk-update',
    bulkDelete: '/api/v1/accounting/payment-terms/bulk-delete',
    export: '/api/v1/accounting/payment-terms/export',
    ...ACCOUNTING,
    bodies: async () => [
      { name: 'Endpoint 21 days', lines: [{ valueType: 'balance', days: 21, endOfMonth: false }] },
      { name: 'Endpoint 33 days', lines: [{ valueType: 'balance', days: 33, endOfMonth: false }] },
    ],
    patch: { active: false },
  },
  {
    name: 'payment method lines',
    list: '/api/v1/accounting/payment-method-lines',
    one: '/api/v1/accounting/payment-method-lines/:id',
    history: '/api/v1/accounting/payment-method-lines/:id/history',
    bulkUpdate: '/api/v1/accounting/payment-method-lines/bulk-update',
    bulkDelete: '/api/v1/accounting/payment-method-lines/bulk-delete',
    export: '/api/v1/accounting/payment-method-lines/export',
    ...ACCOUNTING,
    bodies: async () => [
      { journalId: await journalId('BNK1'), methodCode: 'manual', paymentType: 'outbound', name: 'Bank, by hand' },
      { journalId: await journalId('MADA'), methodCode: 'manual', paymentType: 'outbound', name: 'mada, by hand' },
    ],
    patch: { sequence: 90 },
  },
  {
    name: 'taxes',
    list: '/api/v1/accounting/taxes',
    one: '/api/v1/accounting/taxes/:id',
    history: '/api/v1/accounting/taxes/:id/history',
    bulkUpdate: '/api/v1/accounting/taxes/bulk-update',
    bulkDelete: '/api/v1/accounting/taxes/bulk-delete',
    export: '/api/v1/accounting/taxes/export',
    ...ACCOUNTING,
    bodies: async () => [
      { code: 'EPT1', name: 'Endpoint tax one', typeTaxUse: 'sale', amountType: 'percent', amountBps: 500, treatment: 'standard' },
      { code: 'EPT2', name: 'Endpoint tax two', typeTaxUse: 'sale', amountType: 'percent', amountBps: 500, treatment: 'standard' },
    ],
    patch: { nameAr: 'ضريبة اختبار' },
  },
  {
    name: 'partners',
    list: '/api/v1/partners',
    one: '/api/v1/partners/:id',
    history: '/api/v1/partners/:id/history',
    bulkUpdate: '/api/v1/partners/bulk-update',
    export: '/api/v1/partners/export',
    writer: 'owner',
    reader: 'accountant',
    outsider: 'hr',
    cannotDelete: 'advisor',
    exporter: 'accountant',
    cannotExport: 'advisor',
    bodies: async () => [
      { kind: 'customer', name: 'Endpoint Partner One' },
      { kind: 'customer', name: 'Endpoint Partner Two' },
    ],
    patch: { city: 'Jeddah' },
  },
  {
    name: 'workflow definitions',
    list: '/api/v1/workflow-definitions',
    one: '/api/v1/workflow-definitions/:id',
    history: '/api/v1/workflow-definitions/:id/history',
    bulkUpdate: '/api/v1/workflow-definitions/bulk-update',
    bulkDelete: '/api/v1/workflow-definitions/bulk-delete',
    export: '/api/v1/workflow-definitions/export',
    writer: 'owner',
    reader: 'accountant',
    outsider: 'hr',
    cannotDelete: 'manager',
    exporter: 'owner',
    cannotExport: 'manager',
    bodies: async () => [{ name: 'Intake canvas' }, { name: 'Handover canvas' }],
    patch: { description: 'Reviewed' },
  },
]

describe('an accounting or workflow register, from its first row to its last', () => {
  for (const spec of SPECS) {
    it(`${spec.name}: created, read, edited, exported, audited and removed by the roles that may`, () => runRecordContract(api, spec), 30_000)
  }

  /* `aiadmin` has no role that may read and not write, so the approval chains
   * are exercised directly rather than through the shared runner. */
  it('approval workflows: edited in bulk and audited, for administrators only', async () => {
    const owner = api('owner')
    const steps = [{ key: 'check', title: 'Check the figures', approverRole: 'accountant' }]
    const ids: string[] = []
    for (const title of ['Endpoint chain one', 'Endpoint chain two']) {
      ids.push(expectStatus(await owner.post('/api/v1/workflow-builder', undefined, { title, steps }), 201)._id as string)
    }
    const body = { ids, patch: { description: 'Two-step check' } }
    expectStatus(await api('manager').post('/api/v1/workflow-builder/bulk-update', undefined, body), 403)
    const { rows } = expectStatus(await owner.post('/api/v1/workflow-builder/bulk-update', undefined, body), 200)
    expect(rows.map((row: { _id: string }) => row._id)).toEqual(ids)
    for (const row of rows) expect(row).toMatchObject({ description: 'Two-step check', stepCount: 1 })

    const trail = expectStatus(await owner.get('/api/v1/workflow-builder/:id/history', { id: ids[0]! }), 200)
    expect(trail.entries.map((entry: { action: string }) => entry.action)).toEqual(['create', 'bulk_update'])
    expectStatus(await api('manager').get('/api/v1/workflow-builder/:id/history', { id: ids[0]! }), 403)
  })
})
