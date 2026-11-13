/** Parts Network part lines (`drizzle/0155_parts_network_lines.sql`).
 *
 *  Owner decision: a request carries several part lines, a quotation prices
 *  each line it can supply, and accepting raises an order whose total is the
 *  sum of its lines. No counter-offers. What this suite proves, beyond the
 *  single-part behaviour `parts-network.test.ts` already covers:
 *
 *  1. **The header is the lines' summary.** Line 1's part and the quantity
 *     summed on a request; the first priced line's price, the availability
 *     summed and the server-computed total on a quotation; line 1's part and
 *     price, the quantity summed and the line totals summed on an order.
 *  2. **The quotation-total rule.** Σ min(requested, available) × price over
 *     the priced lines (`partsNetworkQuotationCoverage`), never a posted
 *     figure — and accepting with no quantities orders exactly that.
 *  3. **The accept invariant, per line.** A quantity above a line's
 *     availability is refused and nothing moves; only priced lines can be
 *     ordered.
 *  4. **Lines are frozen once priced.** A request's lines stop changing when
 *     the first quotation arrives; a quotation's prices when it leaves pending.
 *  5. **The tenant boundary.** A line id from another organization is never a
 *     line of this one's request, and a neighbour reads no lines at all.
 *  6. **The backfill.** 0155's own backfill statements, run against header-only
 *     rows, give each the one line its header describes.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql, TransactionRollbackError } from 'drizzle-orm'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { auditLog, users } from '../src/db/schema'
import { SEED, startHarness, type Harness } from './harness'
import { client, expectStatus } from './route-client'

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

interface RequestLine {
  id: string
  lineNo: number
  partSku: string | null
  partName: string
  partNumber: string | null
  qty: number
  notes: string | null
}

interface RequestBody {
  _id: string
  code: string
  partName: string
  partSku: string | null
  qty: number
  status: string
  lines: RequestLine[]
  lineCount: number
}

interface QuotationBody {
  _id: string
  code: string
  status: string
  unitPriceHalalas: number
  qtyAvailable: number
  totalHalalas: number
  total: string
  lines: { id: string; requestLineId: string; unitPriceHalalas: number; qtyAvailable: number }[]
}

interface OrderLine {
  requestLineId: string | null
  lineNo: number
  partName: string
  qty: number
  unitPriceHalalas: number
  totalHalalas: number
}

interface OrderBody {
  _id: string
  code: string
  partName: string
  qty: number
  unitPriceHalalas: number
  totalHalalas: number
  lines: OrderLine[]
}

const THREE_PARTS = [
  { partName: 'Rear brake pads', partSku: 'BP-RR-221', partNumber: '04466-33200', qty: 4 },
  { partName: 'Cabin filter', partSku: 'CF-TY-07', qty: 1 },
  { partName: 'Brake cleaner spray', qty: 6, notes: 'Any brand' },
]

async function multiLineRequest(overrides: Record<string, unknown> = {}, role: 'procurement' | 'parts' = 'procurement') {
  return expectStatus(
    await api(role).post('/api/v1/parts-network/requests', undefined, { lines: THREE_PARTS, ...overrides }),
    201,
  ) as RequestBody
}

async function quote(requestId: string, lines: unknown, overrides: Record<string, unknown> = {}) {
  return api('procurement').post('/api/v1/parts-network/quotations', undefined, {
    requestId,
    memberName: 'Line Dealer',
    lines,
    ...overrides,
  })
}

describe('a request of several part lines', () => {
  it('is written with its lines, and its header is their summary', async () => {
    const created = await multiLineRequest()
    expect(created.lineCount).toBe(3)
    expect(created.lines.map((l) => [l.lineNo, l.partName, l.qty])).toEqual([
      [1, 'Rear brake pads', 4],
      [2, 'Cabin filter', 1],
      [3, 'Brake cleaner spray', 6],
    ])
    expect(created.lines[2]).toMatchObject({ partSku: null, partNumber: null, notes: 'Any brand' })
    /* Line 1's part, the quantity summed. */
    expect(created).toMatchObject({ partName: 'Rear brake pads', partSku: 'BP-RR-221', qty: 11 })

    const read = expectStatus(await api('parts').get('/api/v1/parts-network/requests/:id', { id: created.code }), 200) as RequestBody
    expect(read.lines.map((l) => l.id)).toEqual(created.lines.map((l) => l.id))
    const listed = expectStatus(await api('procurement').get('/api/v1/parts-network/requests'), 200) as { rows: RequestBody[] }
    expect(listed.rows.find((r) => r._id === created._id)?.lineCount).toBe(3)
  })

  it('still takes the single-part form, as one line', async () => {
    const created = expectStatus(
      await api('procurement').post('/api/v1/parts-network/requests', undefined, { partName: 'Fan belt', qty: 2 }),
      201,
    ) as RequestBody
    expect(created.lines).toHaveLength(1)
    expect(created.lines[0]).toMatchObject({ lineNo: 1, partName: 'Fan belt', qty: 2 })
    expect(created.qty).toBe(2)
  })

  it('refuses a request naming no part, and lines sent with the single-part fields', async () => {
    expectStatus(await api('procurement').post('/api/v1/parts-network/requests', undefined, { urgency: 'high' }), 400)
    expectStatus(
      await api('procurement').post('/api/v1/parts-network/requests', undefined, { partName: 'X', lines: THREE_PARTS }),
      400,
    )
    expectStatus(await api('procurement').post('/api/v1/parts-network/requests', undefined, { lines: [] }), 400)
  })

  it('replaces its lines while no quotation has arrived, and re-summarises the header', async () => {
    const created = await multiLineRequest()
    const edited = expectStatus(
      await api('procurement').patch('/api/v1/parts-network/requests/:id', { id: created._id }, {
        lines: [
          { partName: 'Wiper blades', qty: 2 },
          { partName: 'Rear brake pads', qty: 1 },
        ],
      }),
      200,
    ) as RequestBody
    expect(edited.lines.map((l) => [l.lineNo, l.partName, l.qty])).toEqual([
      [1, 'Wiper blades', 2],
      [2, 'Rear brake pads', 1],
    ])
    expect(edited).toMatchObject({ partName: 'Wiper blades', partSku: null, qty: 3, lineCount: 2 })
  })

  it('edits a one-line request through the single-part fields, keeping the line', async () => {
    const created = expectStatus(
      await api('procurement').post('/api/v1/parts-network/requests', undefined, { partName: 'Radiator cap', qty: 1 }),
      201,
    ) as RequestBody
    const edited = expectStatus(
      await api('procurement').patch('/api/v1/parts-network/requests/:id', { id: created._id }, { qty: 5 }),
      200,
    ) as RequestBody
    expect(edited.lines).toHaveLength(1)
    expect(edited.lines[0]).toMatchObject({ id: created.lines[0]!.id, partName: 'Radiator cap', qty: 5 })
    expect(edited.qty).toBe(5)
  })

  it('refuses the single-part fields on a request of several lines', async () => {
    const created = await multiLineRequest()
    const reply = await api('procurement').patch('/api/v1/parts-network/requests/:id', { id: created._id }, { qty: 2 })
    expectStatus(reply, 422)
    expect(reply.body.error.field).toBe('lines')
    const reread = expectStatus(await api('procurement').get('/api/v1/parts-network/requests/:id', { id: created._id }), 200)
    expect((reread as RequestBody).qty).toBe(11)
  })

  it('freezes its lines once a quotation has arrived', async () => {
    const created = await multiLineRequest()
    const line1 = created.lines[0]!
    expectStatus(await quote(created._id, [{ requestLineId: line1.id, unitPriceHalalas: 100, qtyAvailable: 4 }]), 201)

    const replaced = await api('procurement').patch('/api/v1/parts-network/requests/:id', { id: created._id }, {
      lines: [{ partName: 'Something else', qty: 1 }],
    })
    expectStatus(replaced, 422)
    expect(replaced.body.error.field).toBe('lines')
    /* An edit that leaves the parts alone still goes through. */
    expectStatus(
      await api('procurement').patch('/api/v1/parts-network/requests/:id', { id: created._id }, { notes: 'Chased by phone' }),
      200,
    )
    const reread = expectStatus(await api('procurement').get('/api/v1/parts-network/requests/:id', { id: created._id }), 200)
    expect((reread as RequestBody).lines.map((l) => l.id)).toEqual(created.lines.map((l) => l.id))
  })

  it('is audited with its lines, on create, update and bulk update', async () => {
    const created = await multiLineRequest()
    expectStatus(
      await api('procurement').patch('/api/v1/parts-network/requests/:id', { id: created._id }, {
        lines: [{ partName: 'Wiper blades', qty: 2 }],
      }),
      200,
    )
    expectStatus(
      await api('procurement').post('/api/v1/parts-network/requests/bulk-update', undefined, {
        ids: [created._id],
        patch: { notes: 'Chased by phone' },
      }),
      200,
    )

    const entries = await harness.handle.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true)`)
      return tx
        .select({ action: auditLog.action, before: auditLog.before, after: auditLog.after })
        .from(auditLog)
        .where(and(eq(auditLog.entity, 'parts_network_request'), eq(auditLog.entityId, created._id)))
    })
    const partsOf = (snapshot: unknown) =>
      (snapshot as { lines?: { partName: string; qty: number }[] } | null)?.lines?.map((l) => [l.partName, l.qty])
    const byAction = new Map(entries.map((entry) => [entry.action, entry]))

    /* The child lines `afterWrite` persisted are in each `after`, the same
     * shape as the `before` an update reads through `findOne`. */
    expect(partsOf(byAction.get('create')?.after)).toEqual([
      ['Rear brake pads', 4],
      ['Cabin filter', 1],
      ['Brake cleaner spray', 6],
    ])
    expect(partsOf(byAction.get('update')?.before)).toHaveLength(3)
    expect(partsOf(byAction.get('update')?.after)).toEqual([['Wiper blades', 2]])
    expect(partsOf(byAction.get('bulk_update')?.before)).toEqual([['Wiper blades', 2]])
    expect(partsOf(byAction.get('bulk_update')?.after)).toEqual([['Wiper blades', 2]])
  })

  it('is refused to a technician, who holds nothing on the network', async () => {
    expectStatus(await api('technician').post('/api/v1/parts-network/requests', undefined, { lines: THREE_PARTS }), 403)
  })
})

describe('a quotation pricing part lines', () => {
  it('prices some lines, and totals min(requested, available) × price over them', async () => {
    const request = await multiLineRequest()
    const [pads, filter, cleaner] = request.lines as [RequestLine, RequestLine, RequestLine]
    const created = expectStatus(
      await quote(request._id, [
        /* Covers the 4 pads; the cleaner is short (3 of 6); the filter is not quoted. */
        { requestLineId: cleaner.id, unitPriceHalalas: 2_200, qtyAvailable: 3 },
        { requestLineId: pads.id, unitPriceHalalas: 18_500, qtyAvailable: 10 },
      ]),
      201,
    ) as QuotationBody
    expect(created.totalHalalas).toBe(4 * 18_500 + 3 * 2_200)
    expect(created.total).toBe('806 SAR')
    /* The first priced line by request line order is the pads, whatever order
     * the body listed them in; availability is summed. */
    expect(created.unitPriceHalalas).toBe(18_500)
    expect(created.qtyAvailable).toBe(13)
    expect(created.lines.map((l) => l.requestLineId)).toEqual([pads.id, cleaner.id])
    expect(created.lines.some((l) => l.requestLineId === filter.id)).toBe(false)

    const read = expectStatus(await api('parts').get('/api/v1/parts-network/quotations/:id', { id: created.code }), 200)
    expect((read as QuotationBody).lines).toHaveLength(2)
  })

  it('ignores a posted total', async () => {
    const request = await multiLineRequest()
    const created = expectStatus(
      await quote(request._id, [{ requestLineId: request.lines[0]!.id, unitPriceHalalas: 1_000, qtyAvailable: 4 }], {
        totalHalalas: 1,
      }),
      201,
    ) as QuotationBody
    expect(created.totalHalalas).toBe(4_000)
  })

  it("refuses a line that is not the request's, a line priced twice, and a single price on several lines", async () => {
    const request = await multiLineRequest()
    const other = await multiLineRequest()
    const foreign = await quote(request._id, [{ requestLineId: other.lines[0]!.id, unitPriceHalalas: 100, qtyAvailable: 1 }])
    expectStatus(foreign, 422)
    expect(foreign.body.error.field).toBe('lines')

    const line = request.lines[0]!.id
    expectStatus(
      await quote(request._id, [
        { requestLineId: line, unitPriceHalalas: 100, qtyAvailable: 1 },
        { requestLineId: line, unitPriceHalalas: 90, qtyAvailable: 1 },
      ]),
      400,
    )

    const single = await api('procurement').post('/api/v1/parts-network/quotations', undefined, {
      requestId: request._id,
      memberName: 'Single Price Dealer',
      unitPriceHalalas: 100,
      qtyAvailable: 1,
    })
    expectStatus(single, 422)
    expect(single.body.error.field).toBe('lines')

    /* None of the refusals counted as a quotation. */
    const reread = expectStatus(await api('procurement').get('/api/v1/parts-network/requests/:id', { id: request._id }), 200)
    expect(reread).toMatchObject({ status: 'open', quotationCount: 0 })
  })

  it('reprices its lines while pending, and not once accepted', async () => {
    const request = await multiLineRequest()
    const [pads, filter] = request.lines as [RequestLine, RequestLine]
    const created = expectStatus(
      await quote(request._id, [{ requestLineId: pads.id, unitPriceHalalas: 18_500, qtyAvailable: 4 }]),
      201,
    ) as QuotationBody
    const repriced = expectStatus(
      await api('procurement').patch('/api/v1/parts-network/quotations/:id', { id: created._id }, {
        lines: [
          { requestLineId: pads.id, unitPriceHalalas: 17_000, qtyAvailable: 4 },
          { requestLineId: filter.id, unitPriceHalalas: 4_500, qtyAvailable: 1 },
        ],
      }),
      200,
    ) as QuotationBody
    expect(repriced.totalHalalas).toBe(4 * 17_000 + 4_500)
    expect(repriced.lines).toHaveLength(2)

    expectStatus(await api('procurement').post('/api/v1/parts-network/quotations/:id/accept', { id: created._id }, {}), 201)
    const late = await api('procurement').patch('/api/v1/parts-network/quotations/:id', { id: created._id }, {
      lines: [{ requestLineId: pads.id, unitPriceHalalas: 1, qtyAvailable: 4 }],
    })
    expectStatus(late, 422)
    const reread = expectStatus(await api('procurement').get('/api/v1/parts-network/quotations/:id', { id: created._id }), 200)
    expect((reread as QuotationBody).totalHalalas).toBe(4 * 17_000 + 4_500)
  })
})

describe('accepting a quotation of several lines', () => {
  async function contested() {
    const request = await multiLineRequest()
    const [pads, filter, cleaner] = request.lines as [RequestLine, RequestLine, RequestLine]
    const partial = expectStatus(
      await quote(request._id, [
        { requestLineId: pads.id, unitPriceHalalas: 18_500, qtyAvailable: 10 },
        { requestLineId: filter.id, unitPriceHalalas: 4_500, qtyAvailable: 0 },
        { requestLineId: cleaner.id, unitPriceHalalas: 2_200, qtyAvailable: 3 },
      ]),
      201,
    ) as QuotationBody
    const sibling = expectStatus(
      await quote(request._id, [{ requestLineId: pads.id, unitPriceHalalas: 19_000, qtyAvailable: 4 }], {
        memberName: 'Sibling Dealer',
      }),
      201,
    ) as QuotationBody
    return { request, pads, filter, cleaner, partial, sibling }
  }

  it('orders each priced line at min(requested, available), and the order total is the quote total', async () => {
    const { request, pads, cleaner, partial, sibling } = await contested()
    const body = expectStatus(
      await api('procurement').post('/api/v1/parts-network/quotations/:id/accept', { id: partial.code }, {}),
      201,
    ) as { order: OrderBody; quotation: QuotationBody; rejectedQuotationCodes: string[] }

    /* The filter (none available) is skipped; the cleaner is ordered short. */
    expect(body.order.lines.map((l) => [l.lineNo, l.requestLineId, l.partName, l.qty, l.unitPriceHalalas, l.totalHalalas])).toEqual([
      [1, pads.id, 'Rear brake pads', 4, 18_500, 4 * 18_500],
      [2, cleaner.id, 'Brake cleaner spray', 3, 2_200, 3 * 2_200],
    ])
    expect(body.order.totalHalalas).toBe(partial.totalHalalas)
    expect(body.order).toMatchObject({ partName: 'Rear brake pads', qty: 7, unitPriceHalalas: 18_500 })
    expect(body.quotation.status).toBe('accepted')
    expect(body.quotation.lines).toHaveLength(3)
    expect(body.rejectedQuotationCodes).toEqual([sibling.code])

    const order = expectStatus(await api('parts').get('/api/v1/parts-network/orders/:id', { id: body.order.code }), 200)
    expect((order as OrderBody).lines).toHaveLength(2)
    /* The delivery report names line 1's part, and says it stands for two. */
    const deliveries = expectStatus(
      await api('procurement').get('/api/v1/procurement/deliveries', undefined, { query: { view: 'all' } }),
      200,
    ) as { networkOrders: { code: string; partName: string; qty: number; lineCount: number }[] }
    expect(deliveries.networkOrders.find((o) => o.code === body.order.code)).toMatchObject({
      partName: 'Rear brake pads',
      qty: 7,
      lineCount: 2,
    })
    const req = expectStatus(await api('parts').get('/api/v1/parts-network/requests/:id', { id: request._id }), 200)
    expect((req as RequestBody).status).toBe('ordered')
  })

  it('orders the lines and quantities named', async () => {
    const { cleaner, partial } = await contested()
    const body = expectStatus(
      await api('procurement').post('/api/v1/parts-network/quotations/:id/accept', { id: partial._id }, {
        lines: [{ requestLineId: cleaner.id, qty: 2 }],
      }),
      201,
    ) as { order: OrderBody }
    expect(body.order.lines).toHaveLength(1)
    expect(body.order.lines[0]).toMatchObject({ requestLineId: cleaner.id, qty: 2, totalHalalas: 4_400 })
    expect(body.order.totalHalalas).toBe(4_400)
  })

  it('refuses a line quantity above its availability, and nothing moves', async () => {
    const { request, cleaner, partial, sibling } = await contested()
    const reply = await api('procurement').post('/api/v1/parts-network/quotations/:id/accept', { id: partial._id }, {
      lines: [{ requestLineId: cleaner.id, qty: 4 }],
    })
    expectStatus(reply, 422)
    expect(reply.body.error.field).toBe('lines')

    for (const id of [partial._id, sibling._id]) {
      const q = expectStatus(await api('procurement').get('/api/v1/parts-network/quotations/:id', { id }), 200)
      expect((q as QuotationBody).status).toBe('pending')
    }
    const req = expectStatus(await api('procurement').get('/api/v1/parts-network/requests/:id', { id: request._id }), 200)
    expect((req as RequestBody).status).toBe('quoted')
    const orders = expectStatus(
      await api('procurement').get('/api/v1/parts-network/orders', undefined, { query: { 'filter[requestId]': request._id } }),
      200,
    ) as { rows: OrderBody[] }
    expect(orders.rows).toHaveLength(0)
  })

  it('refuses a line the quotation does not price, and a single quantity on several lines', async () => {
    const request = await multiLineRequest()
    const [pads, filter] = request.lines as [RequestLine, RequestLine]
    const created = expectStatus(
      await quote(request._id, [
        { requestLineId: pads.id, unitPriceHalalas: 100, qtyAvailable: 4 },
        { requestLineId: request.lines[2]!.id, unitPriceHalalas: 100, qtyAvailable: 6 },
      ]),
      201,
    ) as QuotationBody
    const unpriced = await api('procurement').post('/api/v1/parts-network/quotations/:id/accept', { id: created._id }, {
      lines: [{ requestLineId: filter.id, qty: 1 }],
    })
    expectStatus(unpriced, 422)
    const single = await api('procurement').post('/api/v1/parts-network/quotations/:id/accept', { id: created._id }, { qty: 1 })
    expectStatus(single, 422)
    expect(single.body.error.field).toBe('qty')
  })

  it('refuses a quotation with nothing available on any line', async () => {
    const request = await multiLineRequest()
    const created = expectStatus(
      await quote(request._id, [{ requestLineId: request.lines[0]!.id, unitPriceHalalas: 100, qtyAvailable: 0 }]),
      201,
    ) as QuotationBody
    expectStatus(await api('procurement').post('/api/v1/parts-network/quotations/:id/accept', { id: created._id }, {}), 422)
  })

  it('takes no money in the body', async () => {
    const { partial } = await contested()
    const body = expectStatus(
      await api('procurement').post('/api/v1/parts-network/quotations/:id/accept', { id: partial._id }, {
        unitPriceHalalas: 1,
        totalHalalas: 1,
      }),
      201,
    ) as { order: OrderBody }
    expect(body.order.totalHalalas).toBe(partial.totalHalalas)
  })

  it('is refused to parts, which may quote and request but not commit the order', async () => {
    const { partial } = await contested()
    expectStatus(await api('parts').post('/api/v1/parts-network/quotations/:id/accept', { id: partial._id }, {}), 403)
  })
})

describe('order lines', () => {
  it('gives a direct order one line, and reprices it with the order', async () => {
    const created = expectStatus(
      await api('procurement').post('/api/v1/parts-network/orders', undefined, {
        memberName: 'Direct Dealer',
        partName: 'Alternator',
        qty: 2,
        unitPriceHalalas: 45_000,
      }),
      201,
    ) as OrderBody
    expect(created.lines).toEqual([
      expect.objectContaining({ requestLineId: null, lineNo: 1, partName: 'Alternator', qty: 2, totalHalalas: 90_000 }),
    ])
    const edited = expectStatus(
      await api('procurement').patch('/api/v1/parts-network/orders/:id', { id: created._id }, { qty: 3 }),
      200,
    ) as OrderBody
    expect(edited.totalHalalas).toBe(135_000)
    expect(edited.lines[0]).toMatchObject({ qty: 3, totalHalalas: 135_000 })
  })

  it("refuses a quantity edit on an order of several lines, and a status move keeps its total", async () => {
    const request = await multiLineRequest()
    const created = expectStatus(
      await quote(request._id, [
        { requestLineId: request.lines[0]!.id, unitPriceHalalas: 18_500, qtyAvailable: 4 },
        { requestLineId: request.lines[1]!.id, unitPriceHalalas: 4_500, qtyAvailable: 1 },
      ]),
      201,
    ) as QuotationBody
    const { order } = expectStatus(
      await api('procurement').post('/api/v1/parts-network/quotations/:id/accept', { id: created._id }, {}),
      201,
    ) as { order: OrderBody }
    expect(order.totalHalalas).toBe(4 * 18_500 + 4_500)

    expectStatus(await api('procurement').patch('/api/v1/parts-network/orders/:id', { id: order._id }, { qty: 1 }), 422)
    const shipped = expectStatus(
      await api('procurement').patch('/api/v1/parts-network/orders/:id', { id: order._id }, { status: 'shipped' }),
      200,
    ) as OrderBody
    /* Not recomputed as qty × line 1's price, which would be 5 × 18,500. */
    expect(shipped.totalHalalas).toBe(4 * 18_500 + 4_500)
    expect(shipped.lines).toHaveLength(2)
  })
})

describe('the tenant boundary, per line', () => {
  it('a neighbour reads no lines, and cannot price a line of this tenant’s request', async () => {
    const request = await multiLineRequest()
    expectStatus(await api('procurement', OTHER).get('/api/v1/parts-network/requests/:id', { id: request._id }), 404)

    /* The neighbour's own request, priced with this tenant's line id: RLS hides
     * the line, so it is simply not a line of that request. */
    const theirs = expectStatus(
      await api('procurement', OTHER).post('/api/v1/parts-network/requests', undefined, { lines: THREE_PARTS }),
      201,
    ) as RequestBody
    const crossed = await api('procurement', OTHER).post('/api/v1/parts-network/quotations', undefined, {
      requestId: theirs._id,
      memberName: 'Crossed Dealer',
      lines: [{ requestLineId: request.lines[0]!.id, unitPriceHalalas: 100, qtyAvailable: 1 }],
    })
    expectStatus(crossed, 422)

    /* And this tenant cannot price the neighbour's line on its own request. */
    const reverse = await quote(request._id, [{ requestLineId: theirs.lines[0]!.id, unitPriceHalalas: 100, qtyAvailable: 1 }])
    expectStatus(reverse, 422)
  })

  it('lets the linked supplier price a broadcast request’s lines and read them back', async () => {
    const [supplier] = await withAuthPlane(harness.handle.db, (tx) =>
      tx.select({ id: users.id }).from(users).where(eq(users.email, 'supplier@aljazira.sa')).limit(1),
    )
    if (!supplier) throw new Error('the seed carries no supplier login')
    const asSupplier = api('supplier', { sub: supplier.id })

    const request = await multiLineRequest()
    const seen = expectStatus(await asSupplier.get('/api/v1/parts-network/requests/:id', { id: request._id }), 200)
    expect((seen as RequestBody).lines).toHaveLength(3)

    const filed = expectStatus(
      await asSupplier.post('/api/v1/parts-network/quotations', undefined, {
        requestId: request._id,
        memberName: 'Al Jazira Auto Parts',
        lines: [{ requestLineId: request.lines[1]!.id, unitPriceHalalas: 4_000, qtyAvailable: 1 }],
      }),
      201,
    ) as QuotationBody
    expect(filed.code).toMatch(/^NQT-EXT-/)
    expect(filed.totalHalalas).toBe(4_000)
    const reread = expectStatus(await asSupplier.get('/api/v1/parts-network/quotations/:id', { id: filed._id }), 200)
    expect((reread as QuotationBody).lines).toHaveLength(1)
  })
})

describe('the 0155 backfill', () => {
  let admin: DbHandle

  beforeAll(() => {
    admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 1)
  })

  afterAll(async () => {
    await admin?.close()
  })

  /** The migration's own backfill statements, from its file. */
  function backfillStatements(): string[] {
    const file = path.join(
      path.dirname(fileURLToPath(import.meta.url)),
      '..',
      'drizzle',
      '0155_parts_network_lines.sql',
    )
    const text = fs.readFileSync(file, 'utf8')
    const backfill = text.slice(text.indexOf('-- ──────────────────────────────────────── backfill'))
    return backfill
      .split('--> statement-breakpoint')
      .map((part) => part.trim())
      .filter((part) => /\b(INSERT|UPDATE)\b/.test(part))
  }

  it('gives each header-only request, quotation and order the one line its header describes', async () => {
    const requestId = ulid()
    const quotationId = ulid()
    const orderId = ulid()
    const directOrderId = ulid()
    const statements = backfillStatements()
    expect(statements).toHaveLength(4)

    let checked = false
    await admin.db
      .transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
        await tx.execute(sql`
          insert into parts_network_requests (id, org_id, code, part_sku, part_name, part_number, qty)
          values (${requestId}, ${SEED.orgId}, 'NRQ-BF-0001', 'BF-SKU', 'Backfilled pads', 'BF-NO', 6)`)
        await tx.execute(sql`
          insert into parts_network_quotations (id, org_id, code, request_id, member_name, unit_price_halalas, qty_available)
          values (${quotationId}, ${SEED.orgId}, 'NQT-BF-0001', ${requestId}, 'Backfill Dealer', 1500, 4)`)
        await tx.execute(sql`
          insert into parts_network_orders (id, org_id, code, request_id, quotation_id, member_name, part_name, qty, unit_price_halalas, total_halalas)
          values (${orderId}, ${SEED.orgId}, 'NOR-BF-0001', ${requestId}, ${quotationId}, 'Backfill Dealer', 'Backfilled pads', 4, 1500, 6000)`)
        await tx.execute(sql`
          insert into parts_network_orders (id, org_id, code, member_name, part_name, qty, unit_price_halalas, total_halalas)
          values (${directOrderId}, ${SEED.orgId}, 'NOR-BF-0002', 'Direct', 'Direct part', 2, 700, 1400)`)
        /* Twice: the backfill is idempotent. */
        for (const statement of [...statements, ...statements]) await tx.execute(sql.raw(statement))

        const rows = async (query: ReturnType<typeof sql>) =>
          [...((await tx.execute(query)) as unknown as Iterable<Record<string, unknown>>)]
        /* The line takes the parent's own id (see the migration's head). */
        expect(
          await rows(sql`select id, line_no, part_sku, part_name, part_number, qty
                           from parts_network_request_lines where request_id = ${requestId}`),
        ).toEqual([
          { id: requestId, line_no: 1, part_sku: 'BF-SKU', part_name: 'Backfilled pads', part_number: 'BF-NO', qty: 6 },
        ])
        expect(
          await rows(sql`select request_line_id, unit_price_halalas::int as price, qty_available
                           from parts_network_quotation_lines where quotation_id = ${quotationId}`),
        ).toEqual([{ request_line_id: requestId, price: 1500, qty_available: 4 }])
        /* min(6 requested, 4 available) × 1500. */
        expect(
          await rows(sql`select total_halalas::int as total from parts_network_quotations where id = ${quotationId}`),
        ).toEqual([{ total: 6000 }])
        expect(
          await rows(sql`select order_id, request_line_id, qty, total_halalas::int as total
                           from parts_network_order_lines where order_id in (${orderId}, ${directOrderId})
                          order by line_no, order_id = ${directOrderId}`),
        ).toEqual([
          { order_id: orderId, request_line_id: requestId, qty: 4, total: 6000 },
          { order_id: directOrderId, request_line_id: null, qty: 2, total: 1400 },
        ])
        checked = true
        /* Leave nothing behind for the rest of the suite. */
        tx.rollback()
      })
      .catch((cause: unknown) => {
        if (!(cause instanceof TransactionRollbackError)) throw cause
      })
    expect(checked).toBe(true)
  })
})
