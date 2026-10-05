/** Inventory writes around the movement ledger: the record-level edits, the
 *  bulk operations, delete, export and warehouse zones.
 *
 *  The invariant under test is the one `part.ts` states: stock changes only
 *  through a movement. A PATCH, a bulk update or a bulk delete may change what
 *  a part *is* — price, name, bay — but never how many are on the shelf, and a
 *  body that tries is silently narrowed by the contract, which this proves by
 *  reading the part back. The movement and reservation endpoints are exercised
 *  for the on-hand / reserved / available arithmetic they own.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SEED, startHarness, type Harness } from './harness'
import { auditFor, client, expectStatus, idemKey } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

const OTHER = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }

interface Part {
  _id: string
  _version: number
  sku: string
  name: string
  stock: number
  reserved: number
  available: number
  priceHalalas: number
  costHalalas: number | null
  zoneCode: string | null
}

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

let skuSeq = 0
async function createPart(openingStock: number, overrides: Record<string, unknown> = {}, who = OWNER): Promise<Part> {
  skuSeq += 1
  const created = await api(who.role, who.overrides).post('/api/v1/inventory', undefined, {
    name: `GV1 part ${skuSeq}`,
    sku: `GV1-INV-${String(skuSeq).padStart(4, '0')}`,
    priceHalalas: 4_500,
    costHalalas: 3_000,
    openingStock,
    ...overrides,
  })
  return expectStatus(created, 201) as Part
}

const OWNER = { role: 'owner' as const, overrides: {} }
const NEIGHBOUR = { role: 'owner' as const, overrides: OTHER }

async function readPart(id: string): Promise<Part> {
  return expectStatus(await api('owner').get('/api/v1/inventory/:id', { id }), 200) as Part
}

describe('PATCH /inventory/:id', () => {
  it('edits price and name but can never write the on-hand quantity', async () => {
    const part = await createPart(7)
    const edited = await api('parts').patch('/api/v1/inventory/:id', { id: part.sku }, {
      name: 'Renamed filter',
      priceHalalas: 5_200,
      stock: 999,
      onHand: 999,
      openingStock: 999,
    })
    const body = expectStatus(edited, 200) as Part
    expect(body).toMatchObject({ name: 'Renamed filter', priceHalalas: 5_200, stock: 7 })
    expect(body._version).toBe(part._version + 1)
    expect((await readPart(part._id)).stock).toBe(7)
  })

  it('answers 409 to a stale If-Match version and keeps the newer write', async () => {
    const part = await createPart(1)
    expectStatus(await api('owner').patch('/api/v1/inventory/:id', { id: part._id }, { priceHalalas: 100 }), 200)
    const stale = await api('owner').patch(
      '/api/v1/inventory/:id',
      { id: part._id },
      { priceHalalas: 1 },
      { headers: { 'if-match-version': String(part._version) } },
    )
    expectStatus(stale, 409)
    expect((await readPart(part._id)).priceHalalas).toBe(100)
  })

  it('refuses advisor (view only) with 403 and another tenant with 404', async () => {
    const part = await createPart(1)
    expectStatus(await api('advisor').patch('/api/v1/inventory/:id', { id: part._id }, { priceHalalas: 1 }), 403)
    expectStatus(await api('owner', OTHER).patch('/api/v1/inventory/:id', { id: part._id }, { priceHalalas: 1 }), 404)
    expectStatus(await api('owner', OTHER).get('/api/v1/inventory/:id', { id: part._id }), 404)
  })

  it('refuses a bay that is not one of this tenant\'s zones (404)', async () => {
    const part = await createPart(1)
    const theirZone = expectStatus(
      await api('owner', OTHER).post('/api/v1/warehouse-zones', undefined, { code: 'NB1', name: 'Neighbour bay' }),
      201,
    )
    const moved = await api('owner').patch('/api/v1/inventory/:id', { id: part._id }, { zoneCode: theirZone.code })
    expectStatus(moved, 404)
    expect((await readPart(part._id)).zoneCode).toBeNull()
  })
})

describe('the movement ledger', () => {
  it('books a receipt and a consumption and lists both, oldest first', async () => {
    const part = await createPart(10)
    const received = await api('parts').post(
      '/api/v1/inventory/:id/movement',
      { id: part._id },
      { type: 'in', qty: 5, ref: 'GRN-1' },
      { headers: { 'idempotency-key': idemKey('mv') } },
    )
    expect(expectStatus(received, 200).stock).toBe(15)
    const consumed = await api('parts').post(
      '/api/v1/inventory/:id/movement',
      { id: part._id },
      { type: 'out', qty: 4, ref: 'JC-1' },
      { headers: { 'idempotency-key': idemKey('mv') } },
    )
    expect(expectStatus(consumed, 200).stock).toBe(11)

    const ledger = expectStatus(await api('parts').get('/api/v1/inventory/:id/movements', { id: part._id }), 200)
      .rows as { type: string; qty: number; delta: number }[]
    expect(ledger.map((row) => [row.type, row.delta])).toEqual([
      ['in', 5],
      ['out', -4],
    ])
    expect(ledger.reduce((sum, row) => sum + row.delta, 10)).toBe((await readPart(part._id)).stock)
  })

  it('refuses a movement from a role without inventory edit, and on a foreign part', async () => {
    const part = await createPart(3)
    const advisor = await api('advisor').post(
      '/api/v1/inventory/:id/movement',
      { id: part._id },
      { type: 'out', qty: 1 },
      { headers: { 'idempotency-key': idemKey('mv') } },
    )
    expectStatus(advisor, 403)
    const foreign = await api('owner', OTHER).post(
      '/api/v1/inventory/:id/movement',
      { id: part._id },
      { type: 'out', qty: 1 },
      { headers: { 'idempotency-key': idemKey('mv') } },
    )
    expectStatus(foreign, 404)
    expectStatus(await api('owner', OTHER).get('/api/v1/inventory/:id/movements', { id: part._id }), 404)
    expect((await readPart(part._id)).stock).toBe(3)
  })

  it('reserves against available stock and releases it again', async () => {
    const part = await createPart(5)
    const held = await api('parts').post('/api/v1/inventory/:id/reservation', { id: part._id }, { qty: 3, ref: 'JC-9' })
    expect(expectStatus(held, 200)).toMatchObject({ stock: 5, reserved: 3, available: 2 })

    /* Only 2 remain unreserved. */
    expectStatus(await api('parts').post('/api/v1/inventory/:id/reservation', { id: part._id }, { qty: 3 }), 422)

    const released = await api('parts').delete('/api/v1/inventory/:id/reservation', { id: part._id }, { qty: 2 })
    expect(expectStatus(released, 200)).toMatchObject({ stock: 5, reserved: 1, available: 4 })
    /* Cannot release more than is held. */
    expectStatus(await api('parts').delete('/api/v1/inventory/:id/reservation', { id: part._id }, { qty: 2 }), 422)
    expect(await readPart(part._id)).toMatchObject({ reserved: 1, stock: 5 })
  })
})

describe('POST /inventory/bulk-update', () => {
  it('reprices several parts and never touches their stock', async () => {
    const a = await createPart(2)
    const b = await createPart(9)
    const reply = await api('parts').post('/api/v1/inventory/bulk-update', undefined, {
      ids: [a._id, b._id],
      patch: { priceHalalas: 7_700, stock: 0 },
    })
    const rows = expectStatus(reply, 200).rows as Part[]
    expect(rows.map((row) => [row._id, row.priceHalalas, row.stock])).toEqual([
      [a._id, 7_700, 2],
      [b._id, 7_700, 9],
    ])
    expect(await auditFor(api('owner'), a._id, 'bulk_update')).toHaveLength(1)

    /* Bulk ids are ULIDs only — unlike the record routes, a SKU is refused. */
    expectStatus(
      await api('parts').post('/api/v1/inventory/bulk-update', undefined, { ids: [b.sku], patch: { priceHalalas: 1 } }),
      400,
    )
  })

  it('is all-or-nothing: a foreign id 404s the batch and the first part keeps its price', async () => {
    const mine = await createPart(1)
    const theirs = await createPart(1, {}, NEIGHBOUR)
    const reply = await api('parts').post('/api/v1/inventory/bulk-update', undefined, {
      ids: [mine._id, theirs._id],
      patch: { priceHalalas: 1 },
    })
    expectStatus(reply, 404)
    expect((await readPart(mine._id)).priceHalalas).toBe(4_500)
  })

  it('refuses advisor (403) and a malformed body (400)', async () => {
    const part = await createPart(1)
    expectStatus(
      await api('advisor').post('/api/v1/inventory/bulk-update', undefined, { ids: [part._id], patch: { priceHalalas: 1 } }),
      403,
    )
    expectStatus(await api('parts').post('/api/v1/inventory/bulk-update', undefined, { patch: { priceHalalas: 1 } }), 400)
    expectStatus(
      await api('parts').post('/api/v1/inventory/bulk-update', undefined, { ids: [part._id], patch: { priceHalalas: -5 } }),
      400,
    )
  })
})

describe('deleting parts', () => {
  it('bulk-deletes softly: the parts leave the list and their ledger closes', async () => {
    const a = await createPart(4)
    const b = await createPart(0)
    expectStatus(await api('advisor').post('/api/v1/inventory/bulk-delete', undefined, { ids: [a._id] }), 403)
    const reply = await api('parts').post('/api/v1/inventory/bulk-delete', undefined, { ids: [a._id, b._id] })
    expect(expectStatus(reply, 200)).toEqual({ deleted: 2 })

    expectStatus(await api('owner').get('/api/v1/inventory/:id', { id: a._id }), 404)
    const moved = await api('parts').post(
      '/api/v1/inventory/:id/movement',
      { id: a._id },
      { type: 'in', qty: 1 },
      { headers: { 'idempotency-key': idemKey('mv') } },
    )
    expectStatus(moved, 404)
    expect(await auditFor(api('owner'), b._id, 'bulk_delete')).toHaveLength(1)
  })

  it('deletes one part (204); a second delete and another tenant are 404', async () => {
    const part = await createPart(0)
    expectStatus(await api('owner', OTHER).delete('/api/v1/inventory/:id', { id: part._id }), 404)
    const removed = await api('parts').delete('/api/v1/inventory/:id', { id: part._id })
    expect(removed.status, removed.text).toBe(204)
    expectStatus(await api('parts').delete('/api/v1/inventory/:id', { id: part._id }), 404)
    /* Visible again only to a role that may delete, and only when asked. */
    const withDeleted = await api('owner').get('/api/v1/inventory', undefined, {
      query: { includeDeleted: 'true', q: part.sku },
    })
    expect(expectStatus(withDeleted, 200).rows.map((row: Part) => row._id)).toContain(part._id)
    expectStatus(await api('advisor').get('/api/v1/inventory', undefined, { query: { includeDeleted: 'true' } }), 403)
  })
})

describe('GET /inventory/export', () => {
  it('serves this tenant\'s parts as CSV to a role with export, not to view-only', async () => {
    const part = await createPart(3, { name: '=HYPERLINK("x")' })
    const reply = await api('accountant').get('/api/v1/inventory/export', undefined, { query: { q: part.sku } })
    expect(reply.status, reply.text).toBe(200)
    expect(String(reply.headers['content-type'])).toContain('text/csv')
    const [header, row] = reply.text.trim().split('\r\n')
    expect(header).toContain('sku')
    expect(row).toContain(part.sku)
    /* A formula-leading cell is neutralised, not shipped live. */
    expect(row).toContain(`"'=HYPERLINK(""x"")"`)
    expectStatus(await api('advisor').get('/api/v1/inventory/export'), 403)
  })
})

describe('warehouse zones', () => {
  it('reads one zone by code; a foreign zone is 404', async () => {
    const zone = expectStatus(
      await api('parts').post('/api/v1/warehouse-zones', undefined, { code: 'GV1A', name: 'Aisle A', capacityUnits: 400 }),
      201,
    )
    const read = await api('advisor').get('/api/v1/warehouse-zones/:id', { id: 'GV1A' })
    expect(expectStatus(read, 200)).toMatchObject({ _id: zone._id, capacityUnits: 400, status: 'active' })
    expectStatus(await api('owner', OTHER).get('/api/v1/warehouse-zones/:id', { id: zone._id }), 404)
  })

  it('bulk-moves zones into maintenance, stamping when, and back out again', async () => {
    const a = expectStatus(await api('parts').post('/api/v1/warehouse-zones', undefined, { name: 'Bay one' }), 201)
    const b = expectStatus(await api('parts').post('/api/v1/warehouse-zones', undefined, { name: 'Bay two' }), 201)
    const down = await api('parts').post('/api/v1/warehouse-zones/bulk-update', undefined, {
      ids: [a._id, b._id],
      patch: { status: 'maintenance' },
    })
    const rows = expectStatus(down, 200).rows as { status: string; maintenanceSince: string | null }[]
    for (const row of rows) {
      expect(row.status).toBe('maintenance')
      expect(row.maintenanceSince).not.toBeNull()
    }
    const up = await api('parts').post('/api/v1/warehouse-zones/bulk-update', undefined, {
      ids: [a._id],
      patch: { status: 'active' },
    })
    expect(expectStatus(up, 200).rows[0]).toMatchObject({ status: 'active', maintenanceSince: null })

    /* The painted code cannot be renamed, in bulk or otherwise. */
    const renamed = await api('parts').post('/api/v1/warehouse-zones/bulk-update', undefined, {
      ids: [a._id],
      patch: { code: 'ZZ' },
    })
    expect(expectStatus(renamed, 200).rows[0].code).toBe(a.code)
  })

  it('bulk-deletes zones for a role with delete and refuses advisor', async () => {
    const zone = expectStatus(await api('parts').post('/api/v1/warehouse-zones', undefined, { name: 'Closing bay' }), 201)
    expectStatus(await api('advisor').post('/api/v1/warehouse-zones/bulk-delete', undefined, { ids: [zone._id] }), 403)
    expect(expectStatus(await api('parts').post('/api/v1/warehouse-zones/bulk-delete', undefined, { ids: [zone._id] }), 200))
      .toEqual({ deleted: 1 })
    expectStatus(await api('parts').get('/api/v1/warehouse-zones/:id', { id: zone._id }), 404)
  })

  it('exports zones to a role with export, one line per zone, and refuses view-only', async () => {
    const total = expectStatus(await api('parts').get('/api/v1/warehouse-zones'), 200).page.total as number
    const csv = await api('parts').get('/api/v1/warehouse-zones/export')
    expect(csv.status, csv.text).toBe(200)
    expect(csv.text.split('\r\n').filter((line) => line.length > 0)).toHaveLength(total + 1)
    expect(csv.text).not.toContain('Neighbour bay')
    expectStatus(await api('advisor').get('/api/v1/warehouse-zones/export'), 403)
  })
})
