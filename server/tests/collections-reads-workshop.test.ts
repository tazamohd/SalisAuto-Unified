/** Record reads and exports for the read-only workshop collections — the
 *  diagnostics pipeline (devices, readings, stages, findings, parts, labour,
 *  copies), the DTC and procedure knowledge base, the service catalogue and
 *  the technician directory — run through the read contract
 *  (`collection-contract.ts`).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, asc, eq } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { services } from '../src/db/schema'
import { SEED, startHarness, type Harness } from './harness'
import { client, expectStatus } from './route-client'
import { runReadContract, type ReadSpec } from './collection-contract'

let harness: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/** `services` rows present as `[icon, label]` tuples with no id, so the id a
 *  detail read needs comes from the table itself. */
async function aServiceId(): Promise<string> {
  const [row] = await withAuthPlane(harness.handle.db, (tx) =>
    tx
      .select({ id: services.id })
      .from(services)
      .where(and(eq(services.orgId, SEED.orgId)))
      .orderBy(asc(services.createdAt))
      .limit(1),
  )
  return row!.id
}

const JOBCARDS = { reader: 'advisor', cannotView: 'hr', exporter: 'accountant', cannotExport: 'advisor' } as const

const SPECS: ReadSpec[] = [
  {
    name: 'OBD devices',
    list: '/api/v1/diagnostics/devices',
    one: '/api/v1/diagnostics/devices/:id',
    export: '/api/v1/diagnostics/devices/export',
    ...JOBCARDS,
  },
  {
    name: 'OBD readings',
    list: '/api/v1/diagnostics/readings',
    one: '/api/v1/diagnostics/readings/:id',
    export: '/api/v1/diagnostics/readings/export',
    ...JOBCARDS,
  },
  {
    name: 'diagnostic stages',
    list: '/api/v1/diagnostics/stages',
    one: '/api/v1/diagnostics/stages/:id',
    export: '/api/v1/diagnostics/stages/export',
    ...JOBCARDS,
  },
  {
    name: 'diagnostic findings',
    list: '/api/v1/diagnostics/findings',
    one: '/api/v1/diagnostics/findings/:id',
    export: '/api/v1/diagnostics/findings/export',
    ...JOBCARDS,
  },
  {
    name: 'diagnostic parts',
    list: '/api/v1/diagnostics/parts',
    one: '/api/v1/diagnostics/parts/:id',
    export: '/api/v1/diagnostics/parts/export',
    ...JOBCARDS,
  },
  {
    name: 'diagnostic labour',
    list: '/api/v1/diagnostics/labour',
    one: '/api/v1/diagnostics/labour/:id',
    export: '/api/v1/diagnostics/labour/export',
    ...JOBCARDS,
  },
  {
    name: 'diagnostic copies',
    list: '/api/v1/diagnostics/copies',
    one: '/api/v1/diagnostics/copies/:id',
    export: '/api/v1/diagnostics/copies/export',
    ...JOBCARDS,
  },
  {
    name: 'DTC knowledge base',
    list: '/api/v1/kb/dtc',
    one: '/api/v1/kb/dtc/:id',
    export: '/api/v1/kb/dtc/export',
    ...JOBCARDS,
  },
  {
    name: 'repair procedures',
    list: '/api/v1/kb/procedures',
    one: '/api/v1/kb/procedures/:id',
    export: '/api/v1/kb/procedures/export',
    ...JOBCARDS,
  },
  {
    name: 'service catalogue',
    list: '/api/v1/services',
    one: '/api/v1/services/:id',
    export: '/api/v1/services/export',
    ...JOBCARDS,
    idOf: aServiceId,
  },
  {
    name: 'technicians',
    list: '/api/v1/technicians',
    one: '/api/v1/technicians/:id',
    export: '/api/v1/technicians/export',
    reader: 'advisor',
    cannotView: 'accountant',
    exporter: 'hr',
    cannotExport: 'advisor',
  },
]

describe('the read-only workshop collections honour the read contract', () => {
  for (const spec of SPECS) {
    it(spec.name, async () => {
      await runReadContract(api, spec)
    })
  }
})

describe("a device's readings", () => {
  it('are exactly the readings recorded against that device, and 404 to another tenant', async () => {
    const all = expectStatus(await api('advisor').get('/api/v1/diagnostics/readings'), 200).rows as { deviceId: string }[]
    const deviceId = all[0]!.deviceId
    const readings = expectStatus(await api('advisor').get('/api/v1/diagnostics/devices/:id/readings', { id: deviceId }), 200)
      .rows as { deviceId: string }[]
    expect(readings.length).toBe(all.filter((row) => row.deviceId === deviceId).length)
    expect(readings.every((row) => row.deviceId === deviceId)).toBe(true)
    expectStatus(
      await api('advisor', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }).get(
        '/api/v1/diagnostics/devices/:id/readings',
        { id: deviceId },
      ),
      404,
    )
  })
})
