/** Record reads and exports for the read-only office collections — the chart
 *  of accounts, expenses, journal entries, AI agents and conversations,
 *  approval lines, branches, integrations, OEM tools and canned jobs — run
 *  through the read contract (`collection-contract.ts`): the detail route
 *  serves exactly the listed row, is 403 without view and 404 to the same role
 *  in another tenant, and the export is gated on export and complete.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startHarness, type Harness } from './harness'
import { client, expectStatus } from './route-client'
import { runReadContract, type ReadSpec } from './collection-contract'

let harness: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
  /* Canned jobs are the one collection here the seed leaves empty. */
  for (const name of ['Brake service', 'Oil change']) {
    expectStatus(
      await api('owner').post('/api/v1/canned-jobs', undefined, {
        name,
        lines: [{ description: `${name} labour`, kind: 'labour', qty: 1, unitPriceHalalas: 15_000 }],
      }),
      201,
    )
  }
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const SPECS: ReadSpec[] = [
  {
    name: 'chart of accounts',
    list: '/api/v1/accounting/coa',
    one: '/api/v1/accounting/coa/:id',
    export: '/api/v1/accounting/coa/export',
    reader: 'accountant',
    cannotView: 'hr',
    exporter: 'accountant',
    /* superadmin holds view on accounting and nothing else. */
    cannotExport: 'superadmin',
  },
  {
    name: 'expenses',
    list: '/api/v1/accounting/expenses',
    one: '/api/v1/accounting/expenses/:id',
    export: '/api/v1/accounting/expenses/export',
    reader: 'accountant',
    cannotView: 'advisor',
    exporter: 'manager',
    cannotExport: 'superadmin',
  },
  {
    name: 'journal entries',
    list: '/api/v1/accounting/journal-entries',
    one: '/api/v1/accounting/journal-entries/:id',
    export: '/api/v1/accounting/journal-entries/export',
    reader: 'accountant',
    cannotView: 'technician',
    exporter: 'owner',
    cannotExport: 'superadmin',
  },
  {
    name: 'AI agents',
    list: '/api/v1/ai/agents',
    one: '/api/v1/ai/agents/:id',
    export: '/api/v1/ai/agents/export',
    reader: 'advisor',
    cannotView: 'technician',
    exporter: 'owner',
    cannotExport: 'advisor',
  },
  {
    name: 'AI conversations',
    list: '/api/v1/ai/conversations',
    one: '/api/v1/ai/conversations/:id',
    export: '/api/v1/ai/conversations/export',
    reader: 'accountant',
    cannotView: 'hr',
    exporter: 'owner',
    cannotExport: 'accountant',
  },
  {
    name: 'approval lines',
    list: '/api/v1/approvals/lines',
    one: '/api/v1/approvals/lines/:id',
    export: '/api/v1/approvals/lines/export',
    reader: 'advisor',
    cannotView: 'technician',
    exporter: 'accountant',
    cannotExport: 'advisor',
  },
  {
    name: 'branches',
    list: '/api/v1/branches',
    one: '/api/v1/branches/:id',
    export: '/api/v1/branches/export',
    reader: 'advisor',
    cannotView: 'supplier',
    exporter: 'owner',
    cannotExport: 'advisor',
  },
  {
    name: 'integrations',
    list: '/api/v1/integrations',
    one: '/api/v1/integrations/:id',
    export: '/api/v1/integrations/export',
    reader: 'manager',
    cannotView: 'advisor',
    exporter: 'owner',
    cannotExport: 'manager',
  },
  {
    name: 'OEM tools',
    list: '/api/v1/integrations/oem-tools',
    one: '/api/v1/integrations/oem-tools/:id',
    export: '/api/v1/integrations/oem-tools/export',
    reader: 'manager',
    cannotView: 'accountant',
    exporter: 'owner',
    cannotExport: 'manager',
  },
  {
    name: 'canned jobs',
    list: '/api/v1/canned-jobs',
    one: '/api/v1/canned-jobs/:id',
    export: '/api/v1/canned-jobs/export',
    reader: 'advisor',
    cannotView: 'hr',
    exporter: 'accountant',
    cannotExport: 'advisor',
  },
]

describe('the read-only office collections honour the read contract', () => {
  for (const spec of SPECS) {
    it(spec.name, async () => {
      await runReadContract(api, spec)
    })
  }
})

describe('a canned job read back', () => {
  it('carries its lines, priced as created', async () => {
    const [job] = expectStatus(await api('advisor').get('/api/v1/canned-jobs'), 200).rows as { _id: string }[]
    const lines = expectStatus(await api('advisor').get('/api/v1/canned-jobs/:id/lines', { id: job!._id }), 200)
      .rows as { unitPriceHalalas: number; qty: number }[]
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatchObject({ unitPriceHalalas: 15_000, qty: 1 })
  })
})
