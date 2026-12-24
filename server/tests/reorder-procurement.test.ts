/** Auto-reorder and the procurement read models (BLK-013 wave 2, pack AB).
 *
 *  The auto-reorder guarantees are the ones worth proving over the wire:
 *
 *    - a due rule becomes a **draft** requisition in the existing procurement
 *      model — never submitted, never approved, never a purchase order;
 *    - running the evaluation twice (or twice at once) never duplicates it;
 *    - a part already carried by an open requisition or purchase order is
 *      skipped, and a paused rule is skipped;
 *    - the needed-by date comes from configuration (D-030) or is absent.
 *
 *  And for every new endpoint: tenant isolation against the neighbouring
 *  organization (a cross-tenant id is 404, never 403) and RBAC refusal.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
const API = '/api/v1'

const opts = (token: string, body?: unknown, extra: Record<string, string> = {}) => ({
  headers: {
    authorization: `Bearer ${token}`,
    ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    ...extra,
  },
  ...(body === undefined ? {} : { payload: body as object }),
})

async function call(method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, token: string, body?: unknown) {
  return harness.app.inject({ method, url: `${API}${url}`, ...opts(token, body) })
}

const neighbour = (role: 'procurement' | 'owner' = 'procurement') =>
  harness.token(role, {
    orgId: SEED.otherOrgId,
    branchId: SEED.otherBranchId,
    sub: '01JBBBBBBBBBBBBBBBBBBUSR99',
  })

type Part = { _id: string; sku: string; stock: number; reserved: number }

async function partBySku(token: string, sku: string): Promise<Part> {
  const response = await call('GET', `/inventory/${sku}`, token)
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as Part
}

async function requisitionCount(token: string): Promise<number> {
  const response = await call('GET', '/procurement/requisitions?pageSize=1', token)
  expect(response.statusCode, response.body).toBe(200)
  return (response.json() as { page: { total: number } }).page.total
}

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('reorder rules: a per-part record, with an explicit active ⇄ paused lifecycle', () => {
  let brakePadsRule: string

  it('records a rule against a real part and refuses a second live rule for it', async () => {
    const parts = await harness.token('parts')
    const pads = await partBySku(parts, 'BP-FR-220')

    const created = await call('POST', '/reorder-rules', parts, {
      partId: pads._id,
      reorderPoint: 25,
      reorderQty: 40,
    })
    expect(created.statusCode, created.body).toBe(201)
    const rule = created.json() as { _id: string; status: string; pausedAt: string | null; lastRequisitionId: string | null }
    expect(rule.status).toBe('active')
    expect(rule.pausedAt).toBeNull()
    expect(rule.lastRequisitionId).toBeNull()
    brakePadsRule = rule._id

    const duplicate = await call('POST', '/reorder-rules', parts, {
      partId: pads._id,
      reorderPoint: 10,
      reorderQty: 5,
    })
    expect(duplicate.statusCode, duplicate.body).toBe(409)
  })

  it('refuses a zero reorder quantity and a negative reorder point', async () => {
    const parts = await harness.token('parts')
    const filter = await partBySku(parts, 'AF-UN-002')
    expect((await call('POST', '/reorder-rules', parts, { partId: filter._id, reorderPoint: 5, reorderQty: 0 })).statusCode).toBe(400)
    expect((await call('POST', '/reorder-rules', parts, { partId: filter._id, reorderPoint: -1, reorderQty: 5 })).statusCode).toBe(400)
  })

  it('derives pausedAt from the transition and ignores one sent in the body', async () => {
    const parts = await harness.token('parts')
    const paused = await call('PATCH', `/reorder-rules/${brakePadsRule}`, parts, {
      status: 'paused',
      pausedAt: '2001-01-01T00:00:00.000Z',
    })
    expect(paused.statusCode, paused.body).toBe(200)
    const body = paused.json() as { status: string; pausedAt: string }
    expect(body.status).toBe('paused')
    expect(body.pausedAt.startsWith('2001')).toBe(false)

    const resumed = await call('PATCH', `/reorder-rules/${brakePadsRule}`, parts, { status: 'active' })
    expect(resumed.statusCode, resumed.body).toBe(200)
    expect((resumed.json() as { pausedAt: string | null }).pausedAt).toBeNull()
  })

  it('refuses a preferred supplier that is not one of this tenant’s', async () => {
    const parts = await harness.token('parts')
    const response = await call('PATCH', `/reorder-rules/${brakePadsRule}`, parts, {
      preferredSupplierId: '01JBBBBBBBBBBBBBBBBBBBBBZZ',
    })
    expect(response.statusCode, response.body).toBe(404)
  })

  it('refuses rule writes to a role that only views stock', async () => {
    const tech = await harness.token('technician')
    const parts = await harness.token('parts')
    const filter = await partBySku(parts, 'AF-UN-002')
    const response = await call('POST', '/reorder-rules', tech, { partId: filter._id, reorderPoint: 5, reorderQty: 5 })
    expect(response.statusCode, response.body).toBe(403)
  })
})

describe('the evaluation drafts requisitions — and only drafts', () => {
  it('turns the due rule into one draft, unapproved requisition priced from the last PO', async () => {
    const procurement = await harness.token('procurement')
    const before = await requisitionCount(procurement)

    const run = await call('POST', '/procurement/reorder/evaluate', procurement, {})
    expect(run.statusCode, run.body).toBe(200)
    const result = run.json() as {
      created: { partSku: string; requisitionCode: string; qty: number; priceSource: string }[]
      covered: unknown[]
      leadTimeDays: number | null
    }
    expect(result.created).toHaveLength(1)
    const [draft] = result.created
    expect(draft).toMatchObject({ partSku: 'BP-FR-220', qty: 40, priceSource: 'last_purchase_order' })
    expect(result.leadTimeDays).toBeNull()
    expect(await requisitionCount(procurement)).toBe(before + 1)

    const requisition = await call('GET', `/procurement/requisitions/${draft!.requisitionCode}`, procurement)
    expect(requisition.statusCode, requisition.body).toBe(200)
    const row = requisition.json() as {
      status: string
      approvedBy: string | null
      neededBy: string | null
      estimatedTotalHalalas: number
    }
    expect(row.status).toBe('draft')
    expect(row.approvedBy).toBeNull()
    /* D-030 unset: no needed-by date rather than a guessed one. */
    expect(row.neededBy).toBeNull()
    /* 40 × SAR 85 — the price PO-0001 recorded for the pads. */
    expect(row.estimatedTotalHalalas).toBe(40 * 8500)

    const lines = await call('GET', `/procurement/requisitions/${draft!.requisitionCode}/lines`, procurement)
    const lineRows = (lines.json() as { rows: { partSku: string; qty: number }[] }).rows
    expect(lineRows).toEqual([expect.objectContaining({ partSku: 'BP-FR-220', qty: 40 })])

    /* No purchase order was raised from it. */
    const orders = await call('GET', '/procurement/purchase-orders?pageSize=200', procurement)
    const raised = (orders.json() as { rows: { requisitionId: string | null }[] }).rows.filter(
      (o) => o.requisitionId === (requisition.json() as { _id: string })._id,
    )
    expect(raised).toHaveLength(0)
  })

  it('never duplicates: a second run finds the draft and reports the part as covered', async () => {
    const procurement = await harness.token('procurement')
    const before = await requisitionCount(procurement)
    const run = await call('POST', '/procurement/reorder/evaluate', procurement, {})
    expect(run.statusCode, run.body).toBe(200)
    const result = run.json() as { created: unknown[]; covered: { partSku: string; coveredBy: string }[] }
    expect(result.created).toHaveLength(0)
    expect(result.covered).toEqual([expect.objectContaining({ partSku: 'BP-FR-220' })])
    expect(result.covered[0]!.coveredBy).toMatch(/^REQ-/)
    expect(await requisitionCount(procurement)).toBe(before)
  })

  it('never duplicates under concurrency either', async () => {
    const parts = await harness.token('parts')
    const procurement = await harness.token('procurement')
    /* A fresh low-stock part with no purchase history. */
    const part = await call('POST', '/inventory', parts, {
      name: 'Cabin Filter (Hyundai)',
      sku: 'CF-HY-777',
      priceHalalas: 6000,
      costHalalas: 4000,
      openingStock: 2,
    })
    expect(part.statusCode, part.body).toBe(201)
    const rule = await call('POST', '/reorder-rules', parts, {
      partId: (part.json() as { _id: string })._id,
      reorderPoint: 5,
      reorderQty: 12,
    })
    expect(rule.statusCode, rule.body).toBe(201)

    const before = await requisitionCount(procurement)
    const [a, b] = await Promise.all([
      call('POST', '/procurement/reorder/evaluate', procurement, {}),
      call('POST', '/procurement/reorder/evaluate', procurement, {}),
    ])
    expect(a.statusCode, a.body).toBe(200)
    expect(b.statusCode, b.body).toBe(200)
    const createdTotal =
      (a.json() as { created: unknown[] }).created.length + (b.json() as { created: unknown[] }).created.length
    expect(createdTotal).toBe(1)
    expect(await requisitionCount(procurement)).toBe(before + 1)

    const made = [...(a.json() as { created: { partSku: string; priceSource: string }[] }).created,
      ...(b.json() as { created: { partSku: string; priceSource: string }[] }).created]
    /* No purchase-order price exists for this SKU, and the part's cost is not
     * used: the estimate is left at zero and said to be. */
    expect(made[0]).toMatchObject({ partSku: 'CF-HY-777', priceSource: 'none' })
  })

  it('skips a part an open purchase order already carries, and a paused rule', async () => {
    const parts = await harness.token('parts')
    const procurement = await harness.token('procurement')
    const oilFilter = await partBySku(parts, 'OF-TY-118')
    /* Above the stock on hand, so it is due — but PO-0001 still owes 60. */
    const covered = await call('POST', '/reorder-rules', parts, {
      partId: oilFilter._id,
      reorderPoint: oilFilter.stock + 100,
      reorderQty: 30,
    })
    expect(covered.statusCode, covered.body).toBe(201)

    const plugs = await partBySku(parts, 'SP-SET-04')
    const paused = await call('POST', '/reorder-rules', parts, {
      partId: plugs._id,
      reorderPoint: plugs.stock + 100,
      reorderQty: 10,
      status: 'paused',
    })
    expect(paused.statusCode, paused.body).toBe(201)

    const run = await call('POST', '/procurement/reorder/evaluate', procurement, {})
    const result = run.json() as {
      created: unknown[]
      covered: { partSku: string; coveredBy: string }[]
      paused: number
    }
    expect(result.created).toHaveLength(0)
    expect(result.covered).toContainEqual(expect.objectContaining({ partSku: 'OF-TY-118', coveredBy: 'PO-0001' }))
    expect(result.paused).toBe(1)
  })

  it('never produces a submitted or approved requisition, whoever runs it', async () => {
    const owner = await harness.token('owner')
    await call('POST', '/procurement/reorder/evaluate', owner, {})
    const all = await call('GET', '/procurement/requisitions?pageSize=200', owner)
    const auto = (all.json() as { rows: { requester: string; status: string; approvedBy: string | null }[] }).rows.filter(
      (r) => r.requester.startsWith('Auto-reorder'),
    )
    expect(auto.length).toBeGreaterThanOrEqual(2)
    for (const row of auto) {
      expect(row.status).toBe('draft')
      expect(row.approvedBy).toBeNull()
    }
  })

  it('stamps the needed-by date from D-030 once it is configured', async () => {
    const owner = await harness.token('owner')
    const parts = await harness.token('parts')
    const procurement = await harness.token('procurement')
    const set = await call('PUT', '/org-decisions/procurement.reorderLeadTimeDays', owner, { value: 7 })
    expect(set.statusCode, set.body).toBe(200)

    const part = await call('POST', '/inventory', parts, {
      name: 'Wiper Blade 22"',
      sku: 'WB-22-001',
      priceHalalas: 3500,
      costHalalas: 2500,
      openingStock: 0,
    })
    await call('POST', '/reorder-rules', parts, {
      partId: (part.json() as { _id: string })._id,
      reorderPoint: 0,
      reorderQty: 6,
    })
    const run = await call('POST', '/procurement/reorder/evaluate', procurement, {})
    const result = run.json() as { created: { partSku: string; requisitionCode: string }[]; leadTimeDays: number }
    expect(result.leadTimeDays).toBe(7)
    const made = result.created.find((c) => c.partSku === 'WB-22-001')
    expect(made).toBeTruthy()
    const requisition = await call('GET', `/procurement/requisitions/${made!.requisitionCode}`, procurement)
    const expected = new Date()
    expected.setUTCHours(0, 0, 0, 0)
    expected.setUTCDate(expected.getUTCDate() + 7)
    const iso = expected.toISOString().slice(0, 10)
    const [year, month, day] = iso.split('-')
    /* `neededBy` is presented US-style (`dateUS`), so compare the parts. */
    const neededBy = (requisition.json() as { neededBy: string }).neededBy
    expect(neededBy).toContain(String(Number(day)))
    expect(neededBy).toContain(year)
    void month
  })

  it('the status view joins each rule to its stock and to the document covering it', async () => {
    const procurement = await harness.token('procurement')
    const response = await call('GET', '/procurement/reorder/status', procurement)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as {
      leadTime: { configured: boolean; days: number | null; decision: string }
      counts: { rules: number; paused: number; covered: number; due: number }
      rows: { partSku: string; standing: string; available: number; coveredBy: string | null }[]
    }
    expect(body.leadTime).toMatchObject({ configured: true, days: 7, decision: 'D-030' })
    expect(body.counts.rules).toBe(body.rows.length)
    const pads = body.rows.find((r) => r.partSku === 'BP-FR-220')
    expect(pads).toMatchObject({ standing: 'covered', available: 18 })
    expect(pads!.coveredBy).toMatch(/^REQ-/)
    expect(body.rows.find((r) => r.partSku === 'SP-SET-04')?.standing).toBe('paused')
    expect(body.counts.due).toBe(0)
  })
})

describe('auto-reorder RBAC', () => {
  it('refuses the evaluation to roles without procurement:c, and the status to roles without both views', async () => {
    for (const role of ['technician', 'customer', 'accountant', 'hr'] as const) {
      const token = await harness.token(role)
      const run = await call('POST', '/procurement/reorder/evaluate', token, {})
      expect(run.statusCode, `${role}: ${run.body}`).toBe(403)
    }
    for (const role of ['technician', 'customer', 'supplier'] as const) {
      const token = await harness.token(role)
      const status = await call('GET', '/procurement/reorder/status', token)
      expect(status.statusCode, `${role}: ${status.body}`).toBe(403)
    }
  })
})

describe('the tenant boundary', () => {
  it('a neighbouring organization sees no rules, gets 404 on ours, and its evaluation touches nothing of ours', async () => {
    const parts = await harness.token('parts')
    const procurement = await harness.token('procurement')
    const ours = await call('GET', '/reorder-rules', parts)
    const ruleId = (ours.json() as { rows: { _id: string }[] }).rows[0]!._id
    const before = await requisitionCount(procurement)

    const other = await neighbour()
    const list = await call('GET', '/reorder-rules', other)
    expect(list.statusCode, list.body).toBe(200)
    expect((list.json() as { rows: unknown[] }).rows).toHaveLength(0)
    expect((await call('GET', `/reorder-rules/${ruleId}`, other)).statusCode).toBe(404)
    expect((await call('PATCH', `/reorder-rules/${ruleId}`, other, { reorderQty: 1 })).statusCode).toBe(404)
    /* The owner holds inventory:d, so this is the tenant boundary answering,
     * not the permission check. */
    expect((await call('DELETE', `/reorder-rules/${ruleId}`, await neighbour('owner'))).statusCode).toBe(404)

    /* A rule against our part, from their side, cannot even find the part. */
    const pads = await partBySku(parts, 'BP-FR-220')
    const foreign = await call('POST', '/reorder-rules', other, { partId: pads._id, reorderPoint: 1, reorderQty: 1 })
    expect(foreign.statusCode, foreign.body).toBe(404)

    const status = await call('GET', '/procurement/reorder/status', other)
    expect((status.json() as { counts: { rules: number } }).counts.rules).toBe(0)
    const run = await call('POST', '/procurement/reorder/evaluate', other, {})
    expect(run.statusCode, run.body).toBe(200)
    expect((run.json() as { rulesEvaluated: number; created: unknown[] }).rulesEvaluated).toBe(0)
    expect(await requisitionCount(procurement)).toBe(before)
  })

  it('every procurement read model is empty for the neighbouring organization', async () => {
    const other = await neighbour()
    const tasks = await call('GET', '/procurement/tasks', other)
    expect(tasks.statusCode, tasks.body).toBe(200)
    expect((tasks.json() as { total: number }).total).toBe(0)

    const deliveries = await call('GET', '/procurement/deliveries?view=all', other)
    expect(deliveries.statusCode, deliveries.body).toBe(200)
    expect((deliveries.json() as { orders: unknown[]; networkOrders: unknown[] }).orders).toHaveLength(0)
    expect((deliveries.json() as { networkOrders: unknown[] }).networkOrders).toHaveLength(0)

    const summary = await call('GET', '/procurement/reports/summary', other)
    expect(summary.statusCode, summary.body).toBe(200)
    expect((summary.json() as { committed: { totalHalalas: number } }).committed.totalHalalas).toBe(0)

    const compare = await call('GET', '/procurement/reports/price-compare', other)
    expect((compare.json() as { requests: unknown[] }).requests).toHaveLength(0)

    const availability = await call('GET', '/inventory/reports/availability', other)
    expect(availability.statusCode, availability.body).toBe(200)
    expect((availability.json() as { summary: { tracked: number } }).summary.tracked).toBe(0)
  })
})

describe('Purchase-Agent-Tasks: derived from where each document sits', () => {
  it('lists the auto-drafted requisitions to submit and the order to receive', async () => {
    const procurement = await harness.token('procurement')
    const response = await call('GET', '/procurement/tasks', procurement)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as {
      networkIncluded: boolean
      groups: { kind: string; count: number; items: { ref: string; canAct: boolean }[] }[]
    }
    expect(body.networkIncluded).toBe(true)
    const byKind = new Map(body.groups.map((g) => [g.kind, g]))
    expect(byKind.get('submit_requisition')!.count).toBeGreaterThanOrEqual(3)
    expect(byKind.get('receive_purchase_order')!.items.map((i) => i.ref)).toContain('PO-0001')
    /* NRQ-0003 is open with no quotations; NRQ-0001 has two pending. */
    expect(byKind.get('chase_quotations')!.items.map((i) => i.ref)).toContain('NRQ-0003')
    expect(byKind.get('compare_quotations')!.items.map((i) => i.ref)).toContain('NRQ-0001')
  })

  it('omits the network groups for a role without network access, and says so', async () => {
    const accountant = await harness.token('accountant')
    const response = await call('GET', '/procurement/tasks', accountant)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as { networkIncluded: boolean; groups: { kind: string }[] }
    expect(body.networkIncluded).toBe(false)
    expect(body.groups.map((g) => g.kind)).not.toContain('chase_quotations')
  })

  it('refuses roles without procurement access', async () => {
    for (const role of ['technician', 'customer', 'hr'] as const) {
      const response = await call('GET', '/procurement/tasks', await harness.token(role))
      expect(response.statusCode, role).toBe(403)
    }
  })

  it('refuses a supplier portal login, although it holds procurement:v for its portal', async () => {
    const supplier = await harness.token('supplier')
    for (const path of [
      '/procurement/tasks',
      '/procurement/deliveries',
      '/procurement/reports/summary',
      '/procurement/reports/price-compare',
      '/procurement/reorder/status',
    ]) {
      const response = await call('GET', path, supplier)
      expect(response.statusCode, path).toBe(403)
    }
  })
})

describe('Delivery, tracking and the lead-time report', () => {
  it('reports PO-0001 as inbound with its receipt progress summed from the lines', async () => {
    const procurement = await harness.token('procurement')
    const response = await call('GET', '/procurement/deliveries', procurement)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as {
      counts: { partiallyReceived: number; overdue: number }
      orders: { code: string; orderedQty: number; receivedQty: number; overdue: boolean; receivedAt: string | null }[]
      networkOrders: { code: string; trackingRef: string | null; lineCount: number }[]
    }
    const po = body.orders.find((o) => o.code === 'PO-0001')
    expect(po).toMatchObject({ orderedQty: 100, receivedQty: 40, receivedAt: null })
    /* Expected 2026-08-20 and still short: overdue, from the recorded date. */
    expect(po!.overdue).toBe(true)
    expect(body.counts.overdue).toBeGreaterThanOrEqual(1)
    expect(body.networkOrders.find((o) => o.code === 'NOR-0001')?.trackingRef).toBe('AJ-SHP-40218')
    /* Its part and quantity are the header's summary of its lines; the count
     * says how many parts that summary stands for. */
    expect(body.networkOrders.find((o) => o.code === 'NOR-0001')?.lineCount).toBe(1)
  })

  it('records receivedAt when the last line arrives, which the lead-time report then reads', async () => {
    const procurement = await harness.token('procurement')
    const before = await call('GET', '/procurement/reports/summary', procurement)
    expect((before.json() as { leadTime: { samples: number } }).leadTime.samples).toBe(0)

    const lines = await call('GET', '/procurement/purchase-orders/PO-0001/lines', procurement)
    const open = (lines.json() as { rows: { _id: string; qty: number; receivedQty: number }[] }).rows.filter(
      (l) => l.receivedQty < l.qty,
    )
    const receive = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders/PO-0001/receive`,
      ...opts(
        procurement,
        { lines: open.map((l) => ({ lineId: l._id, qty: l.qty - l.receivedQty })) },
        { 'idempotency-key': 'reorder-test-receive-po-0001' },
      ),
    })
    expect(receive.statusCode, receive.body).toBe(200)
    expect((receive.json() as { status: string; receivedAt: string | null }).status).toBe('received')
    expect((receive.json() as { receivedAt: string | null }).receivedAt).toBeTruthy()

    const after = await call('GET', '/procurement/reports/summary', procurement)
    const report = after.json() as {
      leadTime: { samples: number; avgMinutes: number; bySupplier: { supplierName: string; samples: number }[] }
    }
    expect(report.leadTime.samples).toBe(1)
    expect(report.leadTime.avgMinutes).toBeGreaterThan(0)
    expect(report.leadTime.bySupplier).toEqual([
      expect.objectContaining({ supplierName: 'Al Jazira Auto Parts', samples: 1 }),
    ])

    /* Now received, the oil-filter rule is no longer covered by PO-0001. */
    const tracking = await call('GET', '/procurement/deliveries?view=all', procurement)
    expect(
      (tracking.json() as { orders: { code: string; status: string }[] }).orders.find((o) => o.code === 'PO-0001')
        ?.status,
    ).toBe('received')
  })

  it('sums committed spend on the server and keeps drafts out of it', async () => {
    const owner = await harness.token('owner')
    const response = await call('GET', '/procurement/reports/summary', owner)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as {
      committed: { orders: number; totalHalalas: number }
      bySupplier: { totalHalalas: number }[]
      byMonth: { month: string; totalHalalas: number }[]
      savingsTracked: boolean
    }
    const orders = await call('GET', '/procurement/purchase-orders?pageSize=200', owner)
    const committed = (orders.json() as { rows: { status: string; totalHalalas: number }[] }).rows.filter(
      (o) => o.status !== 'draft',
    )
    expect(body.committed.orders).toBe(committed.length)
    expect(body.committed.totalHalalas).toBe(committed.reduce((sum, o) => sum + o.totalHalalas, 0))
    expect(body.bySupplier.reduce((sum, s) => sum + s.totalHalalas, 0)).toBe(body.committed.totalHalalas)
    expect(body.byMonth.map((m) => m.month)).toContain('2026-08')
    expect(body.savingsTracked).toBe(false)
  })

  it('refuses a malformed range rather than ignoring it', async () => {
    const owner = await harness.token('owner')
    expect((await call('GET', '/procurement/reports/summary?from=last-week', owner)).statusCode).toBe(400)
    expect((await call('GET', '/procurement/deliveries?view=everything', owner)).statusCode).toBe(400)
  })
})

describe('Price compare and parts availability', () => {
  it('lays the brake-pad quotations side by side, cheapest first, beside the last PO price', async () => {
    const procurement = await harness.token('procurement')
    const response = await call('GET', '/procurement/reports/price-compare', procurement)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as {
      requests: {
        code: string
        lowestPendingHalalas: number
        spreadHalalas: number
        lastPurchasePriceHalalas: number | null
        quotations: { code: string; lowest: boolean }[]
      }[]
    }
    expect((response.json() as { totals: { requests: number; quotations: number } }).totals).toMatchObject({
      requests: body.requests.length,
      quotations: body.requests.reduce((sum, r) => sum + r.quotations.length, 0),
    })
    const pads = body.requests.find((r) => r.code === 'NRQ-0001')
    expect(pads).toMatchObject({ lowestPendingHalalas: 8500, spreadHalalas: 600, lastPurchasePriceHalalas: 8500 })
    expect(pads!.quotations.map((q) => q.code)).toEqual(['NQT-0001', 'NQT-0002'])
    expect(pads!.quotations[0]!.lowest).toBe(true)
  })

  it('refuses price compare to a role without network access', async () => {
    const response = await call('GET', '/procurement/reports/price-compare', await harness.token('accountant'))
    expect(response.statusCode).toBe(403)
  })

  it('counts availability over every part and joins network offers where recorded', async () => {
    const parts = await harness.token('parts')
    const response = await call('GET', '/inventory/reports/availability?pageSize=200', parts)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as {
      summary: { tracked: number; low: number; outOfStock: number; inStock: number }
      rows: { sku: string; available: number; stockStatus: string; onOrderQty: number | null; networkOfferCount: number | null }[]
    }
    expect(body.summary.tracked).toBe(body.rows.length)
    expect(body.summary.low + body.summary.outOfStock + body.summary.inStock).toBe(body.summary.tracked)
    const pads = body.rows.find((r) => r.sku === 'BP-FR-220')
    expect(pads).toMatchObject({ available: 18, stockStatus: 'low', networkOfferCount: 2 })
  })

  it('withholds on-order and network figures from a role that may only see stock', async () => {
    const tech = await harness.token('technician')
    const response = await call('GET', '/inventory/reports/availability', tech)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as {
      onOrderTracked: boolean
      networkIncluded: boolean
      rows: { onOrderQty: number | null; networkOffers: unknown }[]
    }
    expect(body.onOrderTracked).toBe(false)
    expect(body.networkIncluded).toBe(false)
    expect(body.rows.every((r) => r.onOrderQty === null && r.networkOffers === null)).toBe(true)

    const customer = await call('GET', '/inventory/reports/availability', await harness.token('customer'))
    expect(customer.statusCode).toBe(403)
  })
})
