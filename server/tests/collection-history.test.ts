/** `GET /<collection>/:id/history` — the audit trail of one record, for every
 *  collection whose trail no other suite reads.
 *
 *  The route is registered once per collection from the same handler
 *  (`routes/history.ts`), so what differs — and what is checked here — is the
 *  module each is gated on and that the record is resolved inside the caller's
 *  tenant before a single audit row is read:
 *
 *  - a role without view on the collection's module is refused, 403;
 *  - a record that does not exist is 404;
 *  - a record of this organization answers with its own id and its entries;
 *  - the same record asked for from another organization is 404.
 *
 *  The last two need a row, and the seed does not fill every collection. Those
 *  it does fill are found at run time and must include the ones named in
 *  `SEEDED`, so the suite cannot quietly stop proving them. What a trail
 *  *contains* is read in `record-contract.ts`, where the writes are made in
 *  front of it. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, isNull } from 'drizzle-orm'
import type { AnyPgColumn, PgTable } from 'drizzle-orm/pg-core'
import { ROLE_IDS, can, type ModuleId, type RoleId } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { COLLECTIONS, type CollectionDef } from '../src/registry'
import { SEED, startHarness, type Harness } from './harness'
import { OTHER } from './endpoint-fixtures'
import { client, expectStatus } from './route-client'

const MISSING = '01JDZZZZZZZZZZZZZZZZZZZZZZ'
/** The collections below that the seed fills. Every file starts from a freshly
 *  seeded database, so losing one of these is a change to the seed. */
const SEEDED = [
  '/api/v1/accounting/tax-grids/:id/history',
  '/api/v1/insurance-case-events/:id/history',
  '/api/v1/insurance-incident-parties/:id/history',
  '/api/v1/insurance-incidents/:id/history',
  '/api/v1/insurance-providers/:id/history',
]

const HISTORIES = [
  '/api/v1/accounting/payments/:id/history',
  '/api/v1/accounting/supplier-bills/:id/history',
  '/api/v1/accounting/tax-grids/:id/history',
  '/api/v1/admin/rbac-matrix/:id/history',
  '/api/v1/appointment-series/:id/history',
  '/api/v1/call-logs/:id/history',
  '/api/v1/compliance/obligations/:id/history',
  '/api/v1/contracts/:id/history',
  '/api/v1/document-templates/:id/history',
  '/api/v1/documents/:id/history',
  '/api/v1/emerging-technologies/:id/history',
  '/api/v1/environment/waste-disposals/:id/history',
  '/api/v1/estimate-videos/:id/history',
  '/api/v1/franchise/units/:id/history',
  '/api/v1/fuel-logs/:id/history',
  '/api/v1/gate-passes/:id/history',
  '/api/v1/insurance-case-events/:id/history',
  '/api/v1/insurance-claim-supplements/:id/history',
  '/api/v1/insurance-incident-parties/:id/history',
  '/api/v1/insurance-incidents/:id/history',
  '/api/v1/insurance-providers/:id/history',
  '/api/v1/insurance-repair-authorizations/:id/history',
  '/api/v1/loaner-agreements/:id/history',
  '/api/v1/next-gen-technologies/:id/history',
  '/api/v1/odometer-readings/:id/history',
  '/api/v1/part-warranties/:id/history',
  '/api/v1/part-warranty-claims/:id/history',
  '/api/v1/performance-reviews/:id/history',
  '/api/v1/performance/criteria/:id/history',
  '/api/v1/quality-control/:id/history',
  '/api/v1/quality/calibration/equipment/:id/history',
  '/api/v1/quality/calibration/records/:id/history',
  '/api/v1/quality/nonconformities/:id/history',
  '/api/v1/reorder-rules/:id/history',
  '/api/v1/repair-case-decisions/:id/history',
  '/api/v1/repair-case-lines/:id/history',
  '/api/v1/repair-case-photos/:id/history',
  '/api/v1/repair-cases/:id/history',
  '/api/v1/safety/incidents/:id/history',
  '/api/v1/sales-playbook/:id/history',
  '/api/v1/staff-schedules/:id/history',
  '/api/v1/stored-items/:id/history',
  '/api/v1/time-clock/entries/:id/history',
  '/api/v1/towing/providers/:id/history',
  '/api/v1/towing/requests/:id/history',
  '/api/v1/towing/trucks/:id/history',
  '/api/v1/tyre-measurements/:id/history',
  '/api/v1/vehicle-checklists/:id/history',
  '/api/v1/vehicle-walkarounds/:id/history',
  '/api/v1/vin/decodes/:id/history',
  '/api/v1/workshop-photos/:id/history',
  '/api/v1/workshop-tool-checkouts/:id/history',
  '/api/v1/workshop-tool-requests/:id/history',
  '/api/v1/workshop-tools/:id/history',
]

let harness: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/** The collection a history path belongs to. */
function collectionOf(path: string): CollectionDef {
  const def = COLLECTIONS.find((c) => path === `/api/v1/${c.path}/:id/history`)
  if (!def) throw new Error(`${path} belongs to no registered collection`)
  return def
}

/** A role with no view on `module`, so a 403 can only be the module's gate. */
function roleWithout(module: ModuleId): RoleId {
  const role = ROLE_IDS.find((id) => id !== 'customer' && id !== 'supplier' && !can(module, 'v', id))
  if (!role) throw new Error(`every staff role may view ${module}`)
  return role
}

/** Any live row of the seed organization in this collection's table. */
async function seededId(def: CollectionDef): Promise<string | null> {
  const table = def.table as PgTable & { id: AnyPgColumn; orgId: AnyPgColumn; deletedAt?: AnyPgColumn }
  const [row] = await withAuthPlane(harness.handle.db, (tx) =>
    tx
      .select({ id: table.id })
      .from(table)
      .where(and(eq(table.orgId, SEED.orgId), table.deletedAt ? isNull(table.deletedAt) : undefined))
      .limit(1),
  )
  return row ? String(row.id) : null
}

describe('the audit trail of one record', () => {
  it.each(HISTORIES)('%s: refuses a role without the module, and 404s an unknown record', async (path) => {
    const { module } = collectionOf(path)
    expectStatus(await api(roleWithout(module)).get(path, { id: MISSING }), 403)
    expectStatus(await api('owner').get(path, { id: MISSING }), 404)
  })

  it('answers for the records the seed carries, and only inside their own organization', async () => {
    const proved: string[] = []
    for (const path of HISTORIES) {
      const id = await seededId(collectionOf(path))
      if (!id) continue
      const trail = expectStatus(await api('owner').get(path, { id }), 200)
      expect(trail.entityId, path).toBe(id)
      expect(Array.isArray(trail.entries), path).toBe(true)
      expect(trail.sodConflicts, path).toEqual([])
      expectStatus(await api('owner', OTHER).get(path, { id }), 404)
      proved.push(path)
    }
    expect(proved).toEqual(expect.arrayContaining(SEEDED))
  }, 60_000)
})
