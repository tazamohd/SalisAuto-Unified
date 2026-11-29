/** Procurement writes the golden-path suite (`procurement.test.ts`) does not
 *  reach: editing a draft requisition or purchase order (money re-summed by the
 *  server, never taken from the body), rejecting a requisition, receiving into
 *  real stock, and the supplier directory's bulk operations.
 *
 *  Every write is checked for what it persisted — totals in halalas, line
 *  replacement, on-hand after a receipt, the audit row — and for who may not
 *  make it: a role without the grant is 403, another tenant's record is 404.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SEED, startHarness, type Harness } from './harness'
import { auditFor, client, expectStatus, idemKey } from './route-client'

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

async function draftRequisition(lines: { description: string; qty: number; estUnitPriceHalalas: number }[]) {
  const created = await api('procurement').post('/api/v1/procurement/requisitions', undefined, {
    requesterName: 'Bay 3',
    priority: 'normal',
    lines,
  })
  return expectStatus(created, 201) as { code: string; _id: string; status: string; estimatedTotalHalalas: number }
}

async function draftPurchaseOrder(
  lines: { description: string; qty: number; unitPriceHalalas: number; partSku?: string }[],
  role: 'procurement' | 'owner' = 'procurement',
) {
  const created = await api(role).post('/api/v1/procurement/purchase-orders', undefined, {
    supplierName: 'Ad-hoc Supplier',
    lines,
  })
  return expectStatus(created, 201) as {
    code: string
    _id: string
    status: string
    subtotalHalalas: number
    taxHalalas: number
    totalHalalas: number
    supplierId: string | null
    supplierName: string
  }
}

async function createSupplier(name: string, role: 'procurement' | 'owner' = 'procurement', overrides = {}) {
  const created = await api(role, overrides).post('/api/v1/procurement/suppliers', undefined, { name })
  return expectStatus(created, 201) as { _id: string; code: string; name: string; status: string; _version: number }
}

describe('PATCH /procurement/requisitions/:id', () => {
  it('replaces the lines and re-sums the estimated total server-side', async () => {
    const draft = await draftRequisition([
      { description: 'Brake pads', qty: 4, estUnitPriceHalalas: 12_500 },
      { description: 'Rotors', qty: 2, estUnitPriceHalalas: 30_000 },
    ])
    expect(draft.estimatedTotalHalalas).toBe(4 * 12_500 + 2 * 30_000)

    const edited = await api('procurement').patch('/api/v1/procurement/requisitions/:id', { id: draft.code }, {
      priority: 'high',
      notes: 'Customer waiting',
      lines: [{ description: 'Oil filter', qty: 3, estUnitPriceHalalas: 1_840 }],
      /* Not a field the contract accepts — a client-sent total must never land. */
      estimatedTotalHalalas: 1,
    })
    const body = expectStatus(edited, 200)
    expect(body).toMatchObject({ priority: 'high', notes: 'Customer waiting', status: 'draft' })
    expect(body.estimatedTotalHalalas).toBe(3 * 1_840)
    expect(body._version).toBeGreaterThan(1)

    const lines = await api('procurement').get('/api/v1/procurement/requisitions/:id/lines', { id: draft.code })
    const rows = expectStatus(lines, 200).rows as { description: string; qty: number; estUnitPriceHalalas: number }[]
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ description: 'Oil filter', qty: 3, estUnitPriceHalalas: 1_840 })

    const reread = await api('owner').get('/api/v1/procurement/requisitions/:id', { id: draft.code })
    expect(expectStatus(reread, 200).estimatedTotalHalalas).toBe(5_520)

    const audit = await auditFor(api('owner'), draft._id, 'update')
    expect(audit.map((entry) => entry.action)).toContain('update')
  })

  it('refuses to edit once submitted (409), and leaves the lines alone', async () => {
    const draft = await draftRequisition([{ description: 'Coolant', qty: 2, estUnitPriceHalalas: 4_000 }])
    expectStatus(await api('procurement').post('/api/v1/procurement/requisitions/:id/submit', { id: draft.code }), 200)

    const edit = await api('procurement').patch('/api/v1/procurement/requisitions/:id', { id: draft.code }, {
      lines: [{ description: 'Coolant', qty: 200, estUnitPriceHalalas: 4_000 }],
    })
    expectStatus(edit, 409)

    const lines = await api('procurement').get('/api/v1/procurement/requisitions/:id/lines', { id: draft.code })
    expect(expectStatus(lines, 200).rows[0].qty).toBe(2)
  })

  it('refuses a role without edit (403) and another tenant (404)', async () => {
    const draft = await draftRequisition([{ description: 'Bulbs', qty: 1, estUnitPriceHalalas: 900 }])
    /* accountant holds `vax` on procurement — approve and export, never edit.
     * (parts was this case until the role-handoff audit of 23 Nov 2026 gave
     * the warehouse `e` so it can receive stock.) */
    expectStatus(
      await api('accountant').patch('/api/v1/procurement/requisitions/:id', { id: draft.code }, { notes: 'x' }),
      403,
    )
    expectStatus(
      await api('owner', OTHER).patch('/api/v1/procurement/requisitions/:id', { id: draft._id }, { notes: 'x' }),
      404,
    )
    expectStatus(await api('owner', OTHER).get('/api/v1/procurement/requisitions/:id/lines', { id: draft._id }), 404)
  })

  it('rejects a malformed body with 400', async () => {
    const draft = await draftRequisition([{ description: 'Fuses', qty: 1, estUnitPriceHalalas: 100 }])
    const bad = await api('procurement').patch('/api/v1/procurement/requisitions/:id', { id: draft.code }, {
      lines: [{ description: 'Fuses', qty: 0, estUnitPriceHalalas: 100 }],
    })
    expectStatus(bad, 400)
  })
})

describe('POST /procurement/requisitions/:id/reject', () => {
  it('needs a reason, records it, and makes the requisition unapprovable', async () => {
    const draft = await draftRequisition([{ description: 'Wipers', qty: 5, estUnitPriceHalalas: 2_000 }])
    expectStatus(await api('procurement').post('/api/v1/procurement/requisitions/:id/submit', { id: draft.code }), 200)

    expectStatus(await api('owner').post('/api/v1/procurement/requisitions/:id/reject', { id: draft.code }, {}), 400)

    const rejected = await api('owner').post('/api/v1/procurement/requisitions/:id/reject', { id: draft.code }, {
      reason: 'Stock on hand covers it',
    })
    expect(expectStatus(rejected, 200).status).toBe('rejected')

    const audit = await auditFor(api('owner'), draft._id, 'reject')
    expect(audit[0]).toMatchObject({ action: 'reject', entity: 'requisition', reason: 'Stock on hand covers it' })

    expectStatus(await api('owner').post('/api/v1/procurement/requisitions/:id/approve', { id: draft.code }), 422)
  })

  it('cannot reject an approved requisition (422)', async () => {
    const draft = await draftRequisition([{ description: 'Belts', qty: 1, estUnitPriceHalalas: 5_000 }])
    expectStatus(await api('procurement').post('/api/v1/procurement/requisitions/:id/submit', { id: draft.code }), 200)
    expectStatus(await api('owner').post('/api/v1/procurement/requisitions/:id/approve', { id: draft.code }), 200)

    const reject = await api('owner').post('/api/v1/procurement/requisitions/:id/reject', { id: draft.code }, {
      reason: 'Changed my mind',
    })
    expectStatus(reject, 422)
    const reread = await api('owner').get('/api/v1/procurement/requisitions/:id', { id: draft.code })
    expect(expectStatus(reread, 200).status).toBe('approved')
  })

  it('is an approval act: parts (no approve grant) is 403, another tenant 404', async () => {
    const draft = await draftRequisition([{ description: 'Hoses', qty: 1, estUnitPriceHalalas: 700 }])
    expectStatus(
      await api('parts').post('/api/v1/procurement/requisitions/:id/reject', { id: draft.code }, { reason: 'no' }),
      403,
    )
    expectStatus(
      await api('owner', OTHER).post('/api/v1/procurement/requisitions/:id/reject', { id: draft._id }, { reason: 'no' }),
      404,
    )
  })
})

describe('PATCH /procurement/purchase-orders/:id', () => {
  it('re-sums subtotal, VAT and total from the new lines', async () => {
    const po = await draftPurchaseOrder([{ description: 'Pads', qty: 2, unitPriceHalalas: 10_000 }])
    expect(po).toMatchObject({ subtotalHalalas: 20_000, taxHalalas: 3_000, totalHalalas: 23_000 })

    const edited = await api('procurement').patch('/api/v1/procurement/purchase-orders/:id', { id: po.code }, {
      lines: [
        { description: 'Pads', qty: 3, unitPriceHalalas: 5_000 },
        { description: 'Shims', qty: 1, unitPriceHalalas: 1_840 },
      ],
      notes: 'Revised quote',
      totalHalalas: 1,
    })
    const body = expectStatus(edited, 200)
    expect(body).toMatchObject({ subtotalHalalas: 16_840, taxHalalas: 2_526, totalHalalas: 19_366, status: 'draft' })

    const lines = await api('procurement').get('/api/v1/procurement/purchase-orders/:id/lines', { id: po.code })
    const rows = expectStatus(lines, 200).rows as { description: string; qty: number; lineTotalHalalas: number }[]
    expect(rows.map((row) => [row.description, row.qty, row.lineTotalHalalas])).toEqual([
      ['Pads', 3, 15_000],
      ['Shims', 1, 1_840],
    ])
  })

  it('takes the supplier name from a chosen supplier row', async () => {
    const supplier = await createSupplier('Gulf Filters Co')
    const po = await draftPurchaseOrder([{ description: 'Filters', qty: 1, unitPriceHalalas: 2_000 }])
    const edited = await api('procurement').patch('/api/v1/procurement/purchase-orders/:id', { id: po.code }, {
      supplierId: supplier._id,
    })
    expect(expectStatus(edited, 200)).toMatchObject({ supplierId: supplier._id, supplierName: 'Gulf Filters Co' })
  })

  it("will not point an order at another tenant's supplier (404)", async () => {
    const theirs = await createSupplier('Neighbour Parts', 'owner', OTHER)
    const po = await draftPurchaseOrder([{ description: 'Filters', qty: 1, unitPriceHalalas: 2_000 }])
    const edited = await api('procurement').patch('/api/v1/procurement/purchase-orders/:id', { id: po.code }, {
      supplierId: theirs._id,
    })
    expectStatus(edited, 404)
    const reread = await api('procurement').get('/api/v1/procurement/purchase-orders/:id', { id: po.code })
    expect(expectStatus(reread, 200).supplierId).toBeNull()
  })

  it('refuses to edit an approved order (409)', async () => {
    const po = await draftPurchaseOrder([{ description: 'Belts', qty: 1, unitPriceHalalas: 3_000 }])
    expectStatus(await api('owner').post('/api/v1/procurement/purchase-orders/:id/approve', { id: po.code }), 200)
    const edited = await api('procurement').patch('/api/v1/procurement/purchase-orders/:id', { id: po.code }, {
      lines: [{ description: 'Belts', qty: 100, unitPriceHalalas: 3_000 }],
    })
    expectStatus(edited, 409)
    const reread = await api('procurement').get('/api/v1/procurement/purchase-orders/:id', { id: po.code })
    expect(expectStatus(reread, 200).totalHalalas).toBe(3_450)
  })

  it('refuses accountant, which holds no edit (403), and another tenant (404)', async () => {
    const po = await draftPurchaseOrder([{ description: 'Clips', qty: 1, unitPriceHalalas: 100 }])
    expectStatus(await api('accountant').patch('/api/v1/procurement/purchase-orders/:id', { id: po.code }, { notes: 'x' }), 403)
    expectStatus(
      await api('owner', OTHER).patch('/api/v1/procurement/purchase-orders/:id', { id: po._id }, { notes: 'x' }),
      404,
    )
  })
})

describe('POST /procurement/purchase-orders/:id/receive into stock', () => {
  async function stockedPart(sku: string, openingStock: number) {
    const created = await api('owner').post('/api/v1/inventory', undefined, {
      name: `Receivable ${sku}`,
      sku,
      priceHalalas: 5_000,
      openingStock,
    })
    return expectStatus(created, 201) as { _id: string; stock: number }
  }

  async function onHand(partId: string): Promise<number> {
    return expectStatus(await api('owner').get('/api/v1/inventory/:id', { id: partId }), 200).stock as number
  }

  it('books the received quantity onto the shelf once, even when retried', async () => {
    const part = await stockedPart('GV1-RCV-001', 4)
    const po = await draftPurchaseOrder([
      { description: 'Receivable part', partSku: 'GV1-RCV-001', qty: 10, unitPriceHalalas: 2_500 },
      { description: 'Freight', qty: 1, unitPriceHalalas: 1_000 },
    ])
    expectStatus(await api('owner').post('/api/v1/procurement/purchase-orders/:id/approve', { id: po.code }), 200)
    const lines = expectStatus(
      await api('procurement').get('/api/v1/procurement/purchase-orders/:id/lines', { id: po.code }),
      200,
    ).rows as { _id: string; description: string }[]
    const partLine = lines.find((line) => line.description === 'Receivable part')!
    const freight = lines.find((line) => line.description === 'Freight')!

    const key = idemKey('rcv')
    const body = { lines: [{ lineId: partLine._id, qty: 6 }, { lineId: freight._id, qty: 1 }] }
    const first = await api('procurement').post('/api/v1/procurement/purchase-orders/:id/receive', { id: po.code }, body, {
      headers: { 'idempotency-key': key },
    })
    const received = expectStatus(first, 200)
    expect(received.status).toBe('receiving')
    expect(received.stocked).toEqual([expect.objectContaining({ partId: part._id, qty: 6, onHand: 10 })])
    expect(received.notStocked).toEqual([expect.objectContaining({ lineId: freight._id, partSku: null })])
    expect(await onHand(part._id)).toBe(10)

    const replay = await api('procurement').post('/api/v1/procurement/purchase-orders/:id/receive', { id: po.code }, body, {
      headers: { 'idempotency-key': key },
    })
    expect(expectStatus(replay, 200)).toEqual(received)
    expect(await onHand(part._id)).toBe(10)

    const after = expectStatus(
      await api('procurement').get('/api/v1/procurement/purchase-orders/:id/lines', { id: po.code }),
      200,
    ).rows as { _id: string; receivedQty: number }[]
    expect(after.find((line) => line._id === partLine._id)?.receivedQty).toBe(6)
  })

  it('refuses a receipt without an Idempotency-Key (400) and moves nothing', async () => {
    const part = await stockedPart('GV1-RCV-002', 1)
    const po = await draftPurchaseOrder([{ description: 'Keyless', partSku: 'GV1-RCV-002', qty: 2, unitPriceHalalas: 100 }])
    expectStatus(await api('owner').post('/api/v1/procurement/purchase-orders/:id/approve', { id: po.code }), 200)
    const [line] = expectStatus(
      await api('procurement').get('/api/v1/procurement/purchase-orders/:id/lines', { id: po.code }),
      200,
    ).rows as { _id: string }[]
    const refused = await api('procurement').post('/api/v1/procurement/purchase-orders/:id/receive', { id: po.code }, {
      lines: [{ lineId: line!._id, qty: 2 }],
    })
    expectStatus(refused, 400)
    expect(await onHand(part._id)).toBe(1)
  })
})

describe('the supplier directory', () => {
  it('reads and edits one supplier by code', async () => {
    const supplier = await createSupplier('Riyadh Bearings')
    const read = await api('procurement').get('/api/v1/procurement/suppliers/:id', { id: supplier.code })
    expect(expectStatus(read, 200)).toMatchObject({ _id: supplier._id, name: 'Riyadh Bearings' })

    const edited = await api('procurement').patch('/api/v1/procurement/suppliers/:id', { id: supplier.code }, {
      contactName: 'Faisal',
      status: 'inactive',
    })
    expect(expectStatus(edited, 200)).toMatchObject({ contact: 'Faisal', status: 'inactive' })
    expectStatus(await api('owner', OTHER).get('/api/v1/procurement/suppliers/:id', { id: supplier._id }), 404)
  })

  it('bulk-updates every named supplier in one audited transaction', async () => {
    const a = await createSupplier('Bulk Supplier A')
    const b = await createSupplier('Bulk Supplier B')
    const reply = await api('procurement').post('/api/v1/procurement/suppliers/bulk-update', undefined, {
      ids: [a._id, b._id],
      patch: { status: 'inactive' },
    })
    const rows = expectStatus(reply, 200).rows as { _id: string; status: string; _version: number }[]
    expect(rows.map((row) => row.status)).toEqual(['inactive', 'inactive'])
    for (const row of rows) expect(row._version).toBeGreaterThan(a._version)

    for (const id of [a._id, b._id]) {
      const audit = await auditFor(api('owner'), id, 'bulk_update')
      expect(audit).toHaveLength(1)
    }
  })

  it("rolls the whole bulk update back when one id is another tenant's", async () => {
    const mine = await createSupplier('Atomic Supplier')
    const theirs = await createSupplier('Their Supplier', 'owner', OTHER)
    const reply = await api('procurement').post('/api/v1/procurement/suppliers/bulk-update', undefined, {
      ids: [mine._id, theirs._id],
      patch: { status: 'inactive' },
    })
    expectStatus(reply, 404)
    const reread = await api('procurement').get('/api/v1/procurement/suppliers/:id', { id: mine._id })
    expect(expectStatus(reread, 200).status).toBe(mine.status)
    const untouched = await api('owner', OTHER).get('/api/v1/procurement/suppliers/:id', { id: theirs._id })
    expect(expectStatus(untouched, 200).status).toBe(theirs.status)
  })

  it('refuses a bulk update that tries to write a server-owned column (400)', async () => {
    const a = await createSupplier('Owned Column Supplier')
    const reply = await api('procurement').post('/api/v1/procurement/suppliers/bulk-update', undefined, {
      ids: [a._id],
      patch: { orgId: SEED.otherOrgId },
    })
    expectStatus(reply, 400)
    expectStatus(await api('procurement').post('/api/v1/procurement/suppliers/bulk-update', undefined, { ids: [] }), 400)
  })

  it('bulk-deletes (soft) and the rows leave the list; parts may not delete', async () => {
    const a = await createSupplier('Doomed Supplier A')
    const b = await createSupplier('Doomed Supplier B')
    expectStatus(
      await api('parts').post('/api/v1/procurement/suppliers/bulk-delete', undefined, { ids: [a._id] }),
      403,
    )
    const reply = await api('procurement').post('/api/v1/procurement/suppliers/bulk-delete', undefined, {
      ids: [a._id, b._id],
    })
    expect(expectStatus(reply, 200)).toEqual({ deleted: 2 })
    expectStatus(await api('procurement').get('/api/v1/procurement/suppliers/:id', { id: a._id }), 404)
    const list = expectStatus(
      await api('procurement').get('/api/v1/procurement/suppliers', undefined, { query: { q: 'Doomed Supplier' } }),
      200,
    )
    expect(list.rows).toHaveLength(0)
    const audit = await auditFor(api('owner'), b._id, 'bulk_delete')
    expect(audit).toHaveLength(1)

    /* Deleting an already-deleted row is a 404, not a second audit row. */
    expectStatus(await api('procurement').post('/api/v1/procurement/suppliers/bulk-delete', undefined, { ids: [a._id] }), 404)
  })
})

describe('procurement exports are gated on export, not view', () => {
  it('serves CSV to procurement and refuses parts (view without export)', async () => {
    await createSupplier('Exported Supplier')
    for (const path of [
      '/api/v1/procurement/suppliers/export',
      '/api/v1/procurement/requisitions/export',
      '/api/v1/procurement/purchase-orders/export',
    ]) {
      const ok = await api('procurement').get(path)
      expect(ok.status, `${path}: ${ok.text}`).toBe(200)
      expect(String(ok.headers['content-type'])).toContain('text/csv')
      expectStatus(await api('parts').get(path), 403)
    }
    const csv = (await api('procurement').get('/api/v1/procurement/suppliers/export')).text
    expect(csv).toContain('Exported Supplier')
    expect(csv).not.toContain('Neighbour')
  })
})
