/** The parts network's bulk and record routes: members, requests, quotations
 *  and orders — the ones `parts-network.test.ts` does not reach.
 *
 *  Orders carry money (total = qty × unit price, never posted) and requests
 *  and quotations carry a lifecycle whose timestamps are derived, never sent.
 *  Both are checked here for the bulk path, row by row, because a bulk update
 *  applies one patch to rows that differ — each order keeps its own quantity,
 *  so the same new unit price gives each its own total.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SEED, startHarness, type Harness } from './harness'
import { auditFor, client, expectStatus } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

const OTHER = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

async function member(name: string, overrides = {}) {
  return expectStatus(
    await api('procurement', overrides).post('/api/v1/parts-network/members', undefined, { name, kind: 'dealer' }),
    201,
  )
}

async function request(partName: string, qty = 2) {
  return expectStatus(
    await api('procurement').post('/api/v1/parts-network/requests', undefined, { partName, qty, urgency: 'normal' }),
    201,
  )
}

async function quotation(requestId: string, unitPriceHalalas: number, qtyAvailable = 10) {
  return expectStatus(
    await api('procurement').post('/api/v1/parts-network/quotations', undefined, {
      requestId,
      memberName: 'Quoting Dealer',
      unitPriceHalalas,
      qtyAvailable,
    }),
    201,
  )
}

async function order(partName: string, qty: number, unitPriceHalalas: number, overrides = {}) {
  return expectStatus(
    await api('procurement', overrides).post('/api/v1/parts-network/orders', undefined, {
      memberName: 'Direct Dealer',
      partName,
      qty,
      unitPriceHalalas,
    }),
    201,
  )
}

describe('network orders', () => {
  it('reads one order with its server-computed total', async () => {
    const created = await order('Alternator', 2, 45_000)
    const read = await api('parts').get('/api/v1/parts-network/orders/:id', { id: created.code })
    expect(expectStatus(read, 200)).toMatchObject({ _id: created._id, qty: 2, unitPriceHalalas: 45_000, totalHalalas: 90_000 })
    expectStatus(await api('owner', OTHER).get('/api/v1/parts-network/orders/:id', { id: created._id }), 404)
    expectStatus(await api('technician').get('/api/v1/parts-network/orders/:id', { id: created._id }), 403)
  })

  it('bulk-reprices orders, each total from its own quantity; a posted total is ignored', async () => {
    const a = await order('Starter', 1, 10_000)
    const b = await order('Starter', 3, 10_000)
    const reply = await api('procurement').post('/api/v1/parts-network/orders/bulk-update', undefined, {
      ids: [a._id, b._id],
      patch: { unitPriceHalalas: 12_500, totalHalalas: 1 },
    })
    const rows = expectStatus(reply, 200).rows as { qty: number; totalHalalas: number }[]
    expect(rows.map((row) => [row.qty, row.totalHalalas])).toEqual([
      [1, 12_500],
      [3, 37_500],
    ])
  })

  it('bulk-ships orders, stamping shippedAt from the transition', async () => {
    const a = await order('Radiator', 1, 30_000)
    const reply = await api('procurement').post('/api/v1/parts-network/orders/bulk-update', undefined, {
      ids: [a._id],
      patch: { status: 'shipped', shippedAt: '2000-01-01T00:00:00.000Z' },
    })
    const [row] = expectStatus(reply, 200).rows as { status: string; shippedAt: string | null }[]
    expect(row!.status).toBe('shipped')
    expect(row!.shippedAt).not.toBe('2000-01-01T00:00:00.000Z')
    expect(Date.parse(row!.shippedAt!)).toBeGreaterThan(Date.parse('2026-01-01'))
  })

  it('bulk-deletes orders for procurement and refuses supplier (no delete grant)', async () => {
    const a = await order('Fan belt', 1, 2_000)
    expectStatus(await api('supplier').post('/api/v1/parts-network/orders/bulk-delete', undefined, { ids: [a._id] }), 403)
    expect(expectStatus(await api('procurement').post('/api/v1/parts-network/orders/bulk-delete', undefined, { ids: [a._id] }), 200))
      .toEqual({ deleted: 1 })
    expectStatus(await api('procurement').get('/api/v1/parts-network/orders/:id', { id: a._id }), 404)
    expect(await auditFor(api('owner'), a._id, 'bulk_delete')).toHaveLength(1)
  })

  it("is atomic across tenants: another tenant's order in the batch 404s it whole", async () => {
    const mine = await order('Mirror', 1, 5_000)
    const theirs = await order('Mirror', 1, 5_000, OTHER)
    const reply = await api('procurement').post('/api/v1/parts-network/orders/bulk-update', undefined, {
      ids: [mine._id, theirs._id],
      patch: { unitPriceHalalas: 1 },
    })
    expectStatus(reply, 404)
    const reread = await api('procurement').get('/api/v1/parts-network/orders/:id', { id: mine._id })
    expect(expectStatus(reread, 200).totalHalalas).toBe(5_000)
  })
})

describe('network members and requests in bulk', () => {
  it('reads, edits and deletes one request by code; lifecycle stamps are derived', async () => {
    const created = await request('Thermostat', 1)
    const read = await api('parts').get('/api/v1/parts-network/requests/:id', { id: created.code })
    expect(expectStatus(read, 200)).toMatchObject({ _id: created._id, status: 'open', quotationCount: 0 })

    const cancelled = await api('procurement').patch('/api/v1/parts-network/requests/:id', { id: created.code }, {
      status: 'cancelled',
      closedAt: '2000-01-01',
    })
    const body = expectStatus(cancelled, 200)
    expect(body.status).toBe('cancelled')
    expect(Date.parse(body.closedAt)).toBeGreaterThan(Date.parse('2026-01-01'))
    expectStatus(await api('owner', OTHER).patch('/api/v1/parts-network/requests/:id', { id: created._id }, { notes: 'x' }), 404)

    expectStatus(await api('supplier').delete('/api/v1/parts-network/requests/:id', { id: created._id }), 403)
    expect((await api('procurement').delete('/api/v1/parts-network/requests/:id', { id: created._id })).status).toBe(204)
    expectStatus(await api('parts').get('/api/v1/parts-network/requests/:id', { id: created._id }), 404)
  })

  it('bulk-suspends members and bulk-deletes them', async () => {
    const a = await member('Bulk Member A')
    const b = await member('Bulk Member B')
    const updated = await api('procurement').post('/api/v1/parts-network/members/bulk-update', undefined, {
      ids: [a._id, b._id],
      patch: { status: 'suspended', ratingTenths: 42 },
    })
    const rows = expectStatus(updated, 200).rows as { status: string; ratingTenths: number }[]
    expect(rows.every((row) => row.status === 'suspended' && row.ratingTenths === 42)).toBe(true)

    const theirs = await member('Their Member', OTHER)
    expectStatus(
      await api('procurement').post('/api/v1/parts-network/members/bulk-delete', undefined, { ids: [a._id, theirs._id] }),
      404,
    )
    expectStatus(await api('procurement').get('/api/v1/parts-network/members/:id', { id: a._id }), 200)
    expect(expectStatus(await api('procurement').post('/api/v1/parts-network/members/bulk-delete', undefined, { ids: [a._id, b._id] }), 200))
      .toEqual({ deleted: 2 })
    expectStatus(await api('procurement').get('/api/v1/parts-network/members/:id', { id: b._id }), 404)
  })

  it('refuses a bulk member patch pointing at a foreign supplier', async () => {
    const a = await member('Supplier-linked member')
    const theirSupplier = expectStatus(
      await api('owner', OTHER).post('/api/v1/procurement/suppliers', undefined, { name: 'Their supplier' }),
      201,
    )
    const reply = await api('procurement').post('/api/v1/parts-network/members/bulk-update', undefined, {
      ids: [a._id],
      patch: { supplierId: theirSupplier._id },
    })
    expectStatus(reply, 404)
  })

  it('bulk-closes requests, stamping closedAt, and bulk-deletes them', async () => {
    const a = await request('Headlamp')
    const b = await request('Tail lamp')
    const closed = await api('procurement').post('/api/v1/parts-network/requests/bulk-update', undefined, {
      ids: [a._id, b._id],
      patch: { status: 'closed', quotationCount: 99 },
    })
    const rows = expectStatus(closed, 200).rows as { status: string; closedAt: string | null; quotationCount: number }[]
    for (const row of rows) {
      expect(row.status).toBe('closed')
      expect(row.closedAt).not.toBeNull()
      expect(row.quotationCount).toBe(0)
    }
    /* A closed request takes no more quotations. */
    expectStatus(
      await api('procurement').post('/api/v1/parts-network/quotations', undefined, {
        requestId: a._id,
        memberName: 'Late Dealer',
        unitPriceHalalas: 100,
      }),
      422,
    )
    expectStatus(await api('supplier').post('/api/v1/parts-network/requests/bulk-delete', undefined, { ids: [a._id] }), 403)
    expect(expectStatus(await api('procurement').post('/api/v1/parts-network/requests/bulk-delete', undefined, { ids: [a._id, b._id] }), 200))
      .toEqual({ deleted: 2 })
  })
})

describe('network quotations in bulk', () => {
  it('bulk-rejects quotations, stamping rejectedAt, and cannot bulk-accept', async () => {
    const req = await request('Bumper')
    const q1 = await quotation(req._id, 70_000)
    const q2 = await quotation(req._id, 65_000)
    const accepted = await api('procurement').post('/api/v1/parts-network/quotations/bulk-update', undefined, {
      ids: [q1._id],
      patch: { status: 'accepted' },
    })
    expectStatus(accepted, 400)

    const rejected = await api('procurement').post('/api/v1/parts-network/quotations/bulk-update', undefined, {
      ids: [q1._id, q2._id],
      patch: { status: 'rejected' },
    })
    const rows = expectStatus(rejected, 200).rows as { status: string; rejectedAt: string | null }[]
    expect(rows.every((row) => row.status === 'rejected' && row.rejectedAt !== null)).toBe(true)

    expect(expectStatus(await api('procurement').post('/api/v1/parts-network/quotations/bulk-delete', undefined, { ids: [q1._id] }), 200))
      .toEqual({ deleted: 1 })
    expectStatus(await api('procurement').get('/api/v1/parts-network/quotations/:id', { id: q1._id }), 404)
  })

  it('accepting prices the order from the quotation and closes the siblings', async () => {
    const req = await request('Gearbox mount', 3)
    const cheap = await quotation(req._id, 20_000, 5)
    const dear = await quotation(req._id, 26_000, 5)
    const reply = await api('procurement').post('/api/v1/parts-network/quotations/:id/accept', { id: cheap.code }, {
      qty: 2,
    })
    const body = expectStatus(reply, 201)
    expect(body.order).toMatchObject({ qty: 2, unitPriceHalalas: 20_000, totalHalalas: 40_000, status: 'placed' })
    expect(body.rejectedQuotationCodes).toEqual([dear.code])
    const sibling = await api('procurement').get('/api/v1/parts-network/quotations/:id', { id: dear._id })
    expect(expectStatus(sibling, 200).status).toBe('rejected')
  })
})

describe('network exports', () => {
  it('serve CSV to procurement and refuse parts (no export grant)', async () => {
    for (const path of [
      '/api/v1/parts-network/members/export',
      '/api/v1/parts-network/requests/export',
      '/api/v1/parts-network/quotations/export',
      '/api/v1/parts-network/orders/export',
    ]) {
      const ok = await api('procurement').get(path)
      expect(ok.status, `${path}: ${ok.text}`).toBe(200)
      expectStatus(await api('parts').get(path), 403)
    }
  })
})
