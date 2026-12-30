/** Procurement over HTTP (F-022) — the requisition → purchase order → receiving
 *  path, and the two invariants that make it safe:
 *
 *    Purchase order cannot exceed the approval ceiling
 *    Receiving quantity ≤ ordered quantity (over-receipt needs approval)
 *
 *  Both are proven as refusals over the wire, plus segregation of duties (the
 *  raiser may not approve), idempotent receiving, and tenant isolation on every
 *  new collection (a cross-tenant read is a 404, not a 403).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { createDb } from '../src/db/client'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

const json = (token: string, body?: unknown) => ({
  headers: {
    authorization: `Bearer ${token}`,
    ...(body === undefined ? {} : { 'content-type': 'application/json' }),
  },
  ...(body === undefined ? {} : { payload: body as object }),
})

const withKey = (token: string, key: string, body: unknown) => ({
  headers: {
    authorization: `Bearer ${token}`,
    'content-type': 'application/json',
    'idempotency-key': key,
  },
  payload: body as object,
})

const API = '/api/v1'

/** A calendar day counted from today in Riyadh (the zone an organization with
 *  no time zone configured is read in), as `YYYY-MM-DD`. Counted rather than
 *  written down, so the suite means the same thing on every day it runs. */
function riyadhDay(offsetDays: number): string {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Riyadh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
  const day = new Date(`${today}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + offsetDays)
  return day.toISOString().slice(0, 10)
}

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/** Raises a purchase order (as the owner, so it can then be approved by someone
 *  else) and returns its code. */
async function raisePo(
  token: string,
  lines: { description: string; qty: number; unitPriceHalalas: number }[],
): Promise<{ code: string; totalHalalas: number }> {
  const response = await harness.app.inject({
    method: 'POST',
    url: `${API}/procurement/purchase-orders`,
    ...json(token, { supplierName: 'Ad-hoc Supplier', lines }),
  })
  expect(response.statusCode, response.body).toBe(201)
  const body = response.json() as { code: string; totalHalalas: number; status: string }
  expect(body.status).toBe('draft')
  return { code: body.code, totalHalalas: body.totalHalalas }
}

describe('the seed carries a coherent golden path', () => {
  it('serves an ordered requisition, the PO raised from it, and a partial receipt', async () => {
    const owner = await harness.token('owner')

    const req = await harness.app.inject({
      method: 'GET',
      url: `${API}/procurement/requisitions/REQ-0001`,
      ...json(owner),
    })
    expect(req.statusCode, req.body).toBe(200)
    expect(req.json()).toMatchObject({ code: 'REQ-0001', status: 'ordered' })

    const po = await harness.app.inject({
      method: 'GET',
      url: `${API}/procurement/purchase-orders/PO-0001`,
      ...json(owner),
    })
    expect(po.statusCode, po.body).toBe(200)
    const poBody = po.json() as { requisitionId: string | null; status: string; supplierId: string | null }
    expect(poBody.status).toBe('receiving')
    expect(poBody.supplierId).toBeTruthy()
    expect(poBody.requisitionId).toBeTruthy()

    const lines = await harness.app.inject({
      method: 'GET',
      url: `${API}/procurement/purchase-orders/PO-0001/lines`,
      ...json(owner),
    })
    const rows = (lines.json() as { rows: { qty: number; receivedQty: number }[] }).rows
    expect(rows).toHaveLength(2)
    // The pads arrived in full; the filters have not — a partial receipt.
    expect(rows.some((r) => r.receivedQty === r.qty)).toBe(true)
    expect(rows.some((r) => r.receivedQty === 0)).toBe(true)
  })
})

describe('the requisition → PO lifecycle', () => {
  it('creates, submits and approves a requisition, then raises a PO from it', async () => {
    const procurement = await harness.token('procurement')
    const owner = await harness.token('owner')

    const created = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/requisitions`,
      ...json(procurement, {
        requesterName: 'Workshop',
        priority: 'normal',
        lines: [{ description: 'Wiper blades', qty: 10, estUnitPriceHalalas: 3000 }],
      }),
    })
    expect(created.statusCode, created.body).toBe(201)
    const reqCode = (created.json() as { code: string; status: string; estimatedTotalHalalas: number })
    expect(reqCode.status).toBe('draft')
    expect(reqCode.estimatedTotalHalalas).toBe(30000)

    const submit = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/requisitions/${reqCode.code}/submit`,
      ...json(procurement, {}),
    })
    expect(submit.statusCode, submit.body).toBe(200)
    expect(submit.json()).toMatchObject({ status: 'submitted' })

    // The submitter (procurement) may not approve their own requisition; the
    // owner does. Estimated total is within every ceiling here.
    const selfApprove = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/requisitions/${reqCode.code}/approve`,
      ...json(procurement, {}),
    })
    expect(selfApprove.statusCode).toBe(403)

    const approve = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/requisitions/${reqCode.code}/approve`,
      ...json(owner, {}),
    })
    expect(approve.statusCode, approve.body).toBe(200)
    expect(approve.json()).toMatchObject({ status: 'approved' })

    // Raise a PO from the approved requisition; it becomes ordered.
    const po = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders`,
      ...json(owner, {
        supplierName: 'Wiper Wholesale',
        requisitionId: (approve.json() as { _id: string })._id,
        lines: [{ description: 'Wiper blades', qty: 10, unitPriceHalalas: 3200 }],
      }),
    })
    expect(po.statusCode, po.body).toBe(201)

    const reqAfter = await harness.app.inject({
      method: 'GET',
      url: `${API}/procurement/requisitions/${reqCode.code}`,
      ...json(owner),
    })
    expect(reqAfter.json()).toMatchObject({ status: 'ordered' })
  })

  it('refuses to raise a PO from a requisition that is not approved', async () => {
    const procurement = await harness.token('procurement')
    const owner = await harness.token('owner')
    const draft = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/requisitions`,
      ...json(procurement, {
        requesterName: 'Workshop',
        lines: [{ description: 'Coolant', qty: 4, estUnitPriceHalalas: 2500 }],
      }),
    })
    const id = (draft.json() as { _id: string })._id
    const po = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders`,
      ...json(owner, {
        supplierName: 'Coolant Co',
        requisitionId: id,
        lines: [{ description: 'Coolant', qty: 4, unitPriceHalalas: 2500 }],
      }),
    })
    expect(po.statusCode).toBe(422)
    expect(po.json()).toMatchObject({ error: { code: 'rule_violated' } })
  })
})

describe('an expected delivery date cannot be before the order date', () => {
  /* A month either side of today in Riyadh: far enough that the hour the
   * suite runs at cannot move the answer, and counted from today so neither
   * date expires. */
  const LONG_PAST = riyadhDay(-30)
  const FAR_AHEAD = riyadhDay(30)

  it('refuses a purchase order whose expected date has already passed', async () => {
    const owner = await harness.token('owner')
    const refused = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders`,
      ...json(owner, {
        supplierName: 'Late Delivery Co',
        expectedDate: LONG_PAST,
        lines: [{ description: 'Late line', qty: 1, unitPriceHalalas: 1000 }],
      }),
    })
    expect(refused.statusCode, refused.body).toBe(422)
    expect(refused.json()).toMatchObject({ error: { code: 'rule_violated' } })
  })

  it('accepts an expected date that has not passed', async () => {
    const owner = await harness.token('owner')
    const created = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders`,
      ...json(owner, {
        supplierName: 'Future Delivery Co',
        expectedDate: FAR_AHEAD,
        lines: [{ description: 'Future line', qty: 1, unitPriceHalalas: 1000 }],
      }),
    })
    expect(created.statusCode, created.body).toBe(201)
  })

  it('refuses an edit that moves the expected date before the order', async () => {
    const owner = await harness.token('owner')
    const created = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders`,
      ...json(owner, {
        supplierName: 'Edited Delivery Co',
        expectedDate: FAR_AHEAD,
        lines: [{ description: 'Edited line', qty: 1, unitPriceHalalas: 1000 }],
      }),
    })
    expect(created.statusCode, created.body).toBe(201)
    const id = (created.json() as { _id: string })._id

    const refused = await harness.app.inject({
      method: 'PATCH',
      url: `${API}/procurement/purchase-orders/${id}`,
      ...json(owner, { expectedDate: LONG_PAST }),
    })
    expect(refused.statusCode, refused.body).toBe(422)
    expect(refused.json()).toMatchObject({ error: { code: 'rule_violated' } })
  })

  it("reads today in the organization's own time zone, not a fixed one", async () => {
    const owner = await harness.token('owner')
    /* UTC-12 and UTC+14 are 26 hours apart, so at any instant the day in the
     * far east is later than the day in the far west. */
    const FAR_WEST = 'Etc/GMT+12'
    const FAR_EAST = 'Etc/GMT-14'
    const dayIn = (timeZone: string) =>
      new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
        new Date(),
      )
    const raise = (expectedDate: string) =>
      harness.app.inject({
        method: 'POST',
        url: `${API}/procurement/purchase-orders`,
        ...json(owner, {
          supplierName: 'Zoned Delivery Co',
          expectedDate,
          lines: [{ description: 'Zoned line', qty: 1, unitPriceHalalas: 1000 }],
        }),
      })
    const setZone = (timezone: string | null, version?: number) =>
      harness.app.inject({
        method: 'PATCH',
        url: `${API}/org-settings/org`,
        headers: {
          authorization: `Bearer ${owner}`,
          'content-type': 'application/json',
          ...(version === undefined ? {} : { 'if-match-version': String(version) }),
        },
        payload: { timezone },
      })

    /* The seed carries no org settings row, so the first write creates it. */
    const west = await setZone(FAR_WEST)
    expect(west.statusCode, west.body).toBe(201)
    /* The row's version after the last write that landed, for the reset. */
    let version = (west.json() as { _version: number })._version
    try {
      /* Today in the far west is today for a workshop there. */
      const accepted = await raise(dayIn(FAR_WEST))
      expect(accepted.statusCode, accepted.body).toBe(201)

      const east = await setZone(FAR_EAST, version)
      expect(east.statusCode, east.body).toBe(200)
      version = (east.json() as { _version: number })._version
      /* For a workshop in the far east the same day is already over. */
      const refused = await raise(dayIn(FAR_WEST))
      expect(refused.statusCode, refused.body).toBe(422)
      expect(refused.json()).toMatchObject({ error: { code: 'rule_violated', field: 'expectedDate' } })
    } finally {
      /* Put the org back to "not configured" for the suites after this one,
       * whether or not an assertion above failed. */
      const reset = await setZone(null, version)
      expect(reset.statusCode, reset.body).toBe(200)
    }
  })
})

describe('invariant: a purchase order cannot exceed the approval ceiling', () => {
  it('refuses approval above the role ceiling and allows it below', async () => {
    const owner = await harness.token('owner')
    const procurement = await harness.token('procurement')
    const manager = await harness.token('manager')

    // Subtotal SAR 30,000 → total SAR 34,500 = 3,450,000 halalas. Above the
    // procurement ceiling (SAR 20,000) and below the manager ceiling (SAR 50,000).
    const { code, totalHalalas } = await raisePo(owner, [
      { description: 'Bulk brake kit', qty: 100, unitPriceHalalas: 30000 },
    ])
    expect(totalHalalas).toBe(3_450_000)

    const overCeiling = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders/${code}/approve`,
      ...json(procurement, {}),
    })
    expect(overCeiling.statusCode, overCeiling.body).toBe(403)
    expect(overCeiling.json()).toMatchObject({ error: { code: 'approval_required' } })

    // The manager is within ceiling and is not the raiser.
    const approved = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders/${code}/approve`,
      ...json(manager, {}),
    })
    expect(approved.statusCode, approved.body).toBe(200)
    expect(approved.json()).toMatchObject({ status: 'approved' })
  })

  it('refuses the raiser approving their own order (segregation of duties)', async () => {
    const owner = await harness.token('owner')
    const { code } = await raisePo(owner, [
      { description: 'Small part', qty: 1, unitPriceHalalas: 5000 },
    ])
    // Owner has an unlimited ceiling, so this is purely the SOD refusal.
    const selfApprove = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders/${code}/approve`,
      ...json(owner, {}),
    })
    expect(selfApprove.statusCode).toBe(403)
    expect(selfApprove.json()).toMatchObject({ error: { code: 'forbidden' } })
  })
})

describe('invariant: receiving quantity ≤ ordered quantity', () => {
  async function approvedPo(): Promise<string> {
    const owner = await harness.token('owner')
    const procurement = await harness.token('procurement')
    const { code } = await raisePo(owner, [
      { description: 'Filters', qty: 5, unitPriceHalalas: 4000 },
    ])
    const approve = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders/${code}/approve`,
      ...json(procurement, {}),
    })
    expect(approve.statusCode, approve.body).toBe(200)
    return code
  }

  async function lineId(token: string, code: string): Promise<string> {
    const lines = await harness.app.inject({
      method: 'GET',
      url: `${API}/procurement/purchase-orders/${code}/lines`,
      ...json(token),
    })
    return (lines.json() as { rows: { _id: string }[] }).rows[0]!._id
  }

  it('receives up to ordered, then refuses an over-receipt that is not approved', async () => {
    const procurement = await harness.token('procurement')
    const code = await approvedPo()
    const id = await lineId(procurement, code)

    const first = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders/${code}/receive`,
      ...withKey(procurement, 'recv-partial-1', { lines: [{ lineId: id, qty: 3 }] }),
    })
    expect(first.statusCode, first.body).toBe(200)
    expect(first.json()).toMatchObject({ status: 'receiving' })

    // 3 already received + 5 more = 8 > 5 ordered, and no over-receipt approval.
    const over = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders/${code}/receive`,
      ...withKey(procurement, 'recv-over-1', { lines: [{ lineId: id, qty: 5 }] }),
    })
    expect(over.statusCode, over.body).toBe(422)
    expect(over.json()).toMatchObject({ error: { code: 'rule_violated' } })

    // The remaining 2 complete the line and the order.
    const rest = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders/${code}/receive`,
      ...withKey(procurement, 'recv-rest-1', { lines: [{ lineId: id, qty: 2 }] }),
    })
    expect(rest.statusCode, rest.body).toBe(200)
    expect(rest.json()).toMatchObject({ status: 'received' })
  })

  it('accepts an over-receipt only when explicitly approved by an authorised caller', async () => {
    const procurement = await harness.token('procurement')
    const code = await approvedPo()
    const id = await lineId(procurement, code)

    // procurement holds both procurement:e (receive) and procurement:a (approve),
    // so it may authorise the over-receipt — but only when it says so.
    const approvedOver = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders/${code}/receive`,
      ...withKey(procurement, 'recv-approved-over-1', {
        lines: [{ lineId: id, qty: 8 }],
        overReceiptApproved: true,
        reason: 'supplier shipped a bonus carton',
      }),
    })
    expect(approvedOver.statusCode, approvedOver.body).toBe(200)
    expect(approvedOver.json()).toMatchObject({ status: 'received' })
  })

  it('is idempotent — a replayed receipt books the quantity once', async () => {
    const procurement = await harness.token('procurement')
    const code = await approvedPo()
    const id = await lineId(procurement, code)

    const body = { lines: [{ lineId: id, qty: 2 }] }
    const first = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders/${code}/receive`,
      ...withKey(procurement, 'recv-idem-1', body),
    })
    expect(first.statusCode, first.body).toBe(200)
    const replay = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders/${code}/receive`,
      ...withKey(procurement, 'recv-idem-1', body),
    })
    expect(replay.statusCode, replay.body).toBe(200)

    const lines = await harness.app.inject({
      method: 'GET',
      url: `${API}/procurement/purchase-orders/${code}/lines`,
      ...json(procurement),
    })
    const received = (lines.json() as { rows: { receivedQty: number }[] }).rows[0]!.receivedQty
    expect(received).toBe(2)
  })

  it('refuses receiving without an idempotency key', async () => {
    const procurement = await harness.token('procurement')
    const code = await approvedPo()
    const id = await lineId(procurement, code)
    const noKey = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders/${code}/receive`,
      ...json(procurement, { lines: [{ lineId: id, qty: 1 }] }),
    })
    expect(noKey.statusCode).toBe(400)
  })
})


describe('the send step — publishing an order to the supplier', () => {
  /** A supplier row from the seeded directory — the supplier portal keys on
   *  `supplier_id`, so an order sent to a supplier needs one. */
  async function supplierId(token: string): Promise<string> {
    const response = await harness.app.inject({
      method: 'GET',
      url: `${API}/procurement/suppliers?pageSize=50`,
      ...json(token),
    })
    expect(response.statusCode, response.body).toBe(200)
    const rows = (response.json() as { rows: { _id: string }[] }).rows
    expect(rows.length).toBeGreaterThan(0)
    return rows[0]!._id
  }

  /** Raises an order against a supplier in the directory, then approves it. */
  async function approvedPoWithSupplier(): Promise<string> {
    const owner = await harness.token('owner')
    const procurement = await harness.token('procurement')
    const created = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders`,
      ...json(owner, {
        supplierId: await supplierId(owner),
        lines: [{ description: 'Brake discs', qty: 4, unitPriceHalalas: 9000 }],
      }),
    })
    expect(created.statusCode, created.body).toBe(201)
    const code = (created.json() as { code: string }).code
    const approve = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders/${code}/approve`,
      ...json(procurement, {}),
    })
    expect(approve.statusCode, approve.body).toBe(200)
    return code
  }

  it('sends an approved order to the supplier', async () => {
    const procurement = await harness.token('procurement')
    const code = await approvedPoWithSupplier()

    const send = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders/${code}/send`,
      ...json(procurement, {}),
    })
    expect(send.statusCode, send.body).toBe(200)
    expect(send.json()).toMatchObject({ status: 'sent' })
  })

  it('refuses to send an order that is not approved', async () => {
    const owner = await harness.token('owner')
    const procurement = await harness.token('procurement')
    const { code } = await raisePo(owner, [
      { description: 'Air filter', qty: 2, unitPriceHalalas: 3500 },
    ])

    const send = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders/${code}/send`,
      ...json(procurement, {}),
    })
    expect(send.statusCode, send.body).toBe(422)
    expect(send.json()).toMatchObject({ error: { code: 'rule_violated' } })
  })

  it('refuses to send an order that names no supplier in the directory', async () => {
    const owner = await harness.token('owner')
    const procurement = await harness.token('procurement')
    // `raisePo` names an ad-hoc supplier, so the order has no `supplier_id` —
    // and the supplier portal reads `supplier_id`, so there is nobody to show
    // it to.
    const { code } = await raisePo(owner, [
      { description: 'Wiper blades', qty: 2, unitPriceHalalas: 3000 },
    ])
    const approve = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders/${code}/approve`,
      ...json(procurement, {}),
    })
    expect(approve.statusCode, approve.body).toBe(200)

    const send = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders/${code}/send`,
      ...json(procurement, {}),
    })
    expect(send.statusCode, send.body).toBe(422)
    expect(send.json()).toMatchObject({ error: { code: 'rule_violated' } })
  })

  it('refuses to send the same order twice', async () => {
    const procurement = await harness.token('procurement')
    const code = await approvedPoWithSupplier()

    const first = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders/${code}/send`,
      ...json(procurement, {}),
    })
    expect(first.statusCode, first.body).toBe(200)

    const second = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders/${code}/send`,
      ...json(procurement, {}),
    })
    expect(second.statusCode, second.body).toBe(409)
  })

  it('refuses to send an order whose expected delivery date has passed, in words the sender can act on', async () => {
    const procurement = await harness.token('procurement')
    const code = await approvedPoWithSupplier()
    /* The order was approved while its date was still ahead, and the day came
     * and went before anyone sent it. No route moves a date into the past,
     * so the passing of time is written straight to the row. */
    const admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 1)
    try {
      await admin.db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
        await tx.execute(
          sql`update purchase_orders set expected_at = ${`${riyadhDay(-1)}T00:00:00Z`}::timestamptz where code = ${code}`,
        )
      })
    } finally {
      await admin.close()
    }

    const send = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders/${code}/send`,
      ...json(procurement, {}),
    })
    expect(send.statusCode, send.body).toBe(422)
    expect(send.json()).toMatchObject({
      error: {
        code: 'rule_violated',
        field: 'expectedDate',
        message: 'The expected delivery date has passed, so this order cannot be sent to the supplier. Choose today or a later date, then send the order.',
      },
    })

    /* Nothing moved: the order is still approved and still unplaced. */
    const after = await harness.app.inject({
      method: 'GET',
      url: `${API}/procurement/purchase-orders/${code}`,
      ...json(procurement),
    })
    expect(after.statusCode, after.body).toBe(200)
    expect(after.json()).toMatchObject({ status: 'approved', orderedAt: null })
  })

  /** Writes an order's stored state directly: no route moves a date into the
   *  past, and `closed` has no route of its own here. */
  async function writeOrder(code: string, set: { expectedDay?: string; status?: string }): Promise<void> {
    const admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 1)
    try {
      await admin.db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
        if (set.expectedDay) {
          await tx.execute(
            sql`update purchase_orders set expected_at = ${`${set.expectedDay}T00:00:00Z`}::timestamptz where code = ${code}`,
          )
        }
        if (set.status) {
          await tx.execute(sql`update purchase_orders set status = ${set.status} where code = ${code}`)
        }
      })
    } finally {
      await admin.close()
    }
  }

  const amend = (token: string, code: string, body: unknown) =>
    harness.app.inject({ method: 'PATCH', url: `${API}/procurement/purchase-orders/${code}`, ...json(token, body) })

  const read = async (code: string) => {
    const response = await harness.app.inject({
      method: 'GET',
      url: `${API}/procurement/purchase-orders/${code}`,
      ...json(await harness.token('procurement')),
    })
    expect(response.statusCode, response.body).toBe(200)
    return response.json() as { status: string; expectedAt: string | null; totalHalalas: number; supplierName: string }
  }

  it('lets the passed date of an approved order be moved, after which it can be sent', async () => {
    const procurement = await harness.token('procurement')
    const code = await approvedPoWithSupplier()
    await writeOrder(code, { expectedDay: riyadhDay(-1) })
    const before = await read(code)
    const send = () =>
      harness.app.inject({
        method: 'POST',
        url: `${API}/procurement/purchase-orders/${code}/send`,
        ...json(procurement, {}),
      })
    expect((await send()).statusCode).toBe(422)

    const amended = await amend(procurement, code, { expectedDate: riyadhDay(0) })
    expect(amended.statusCode, amended.body).toBe(200)
    expect(await read(code)).toMatchObject({
      status: 'approved',
      expectedAt: `${riyadhDay(0)}T00:00:00.000Z`,
      totalHalalas: before.totalHalalas,
    })
    const admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 1)
    try {
      const audited = await admin.db.execute(
        sql`select after::text as after from audit_log
            where entity = 'purchase_order' and action = 'update'
              and entity_id = (select id from purchase_orders where code = ${code})`,
      )
      expect(audited).toHaveLength(1)
      expect(JSON.stringify(audited[0])).toContain(riyadhDay(0))
    } finally {
      await admin.close()
    }

    const sent = await send()
    expect(sent.statusCode, sent.body).toBe(200)
    expect(sent.json()).toMatchObject({ status: 'sent' })
  })

  it('refuses an amended date that has already passed', async () => {
    const code = await approvedPoWithSupplier()
    const refused = await amend(await harness.token('procurement'), code, { expectedDate: riyadhDay(-1) })
    expect(refused.statusCode, refused.body).toBe(422)
    expect(refused.json()).toMatchObject({ error: { code: 'rule_violated', field: 'expectedDate' } })
    expect((await read(code)).expectedAt).toBeNull()
  })

  it.each([
    ['the supplier', { supplierName: 'Someone Else' }],
    ['the lines', { lines: [{ description: 'Brake discs', qty: 40, unitPriceHalalas: 9000 }] }],
    ['the notes', { notes: 'changed after approval' }],
    ['the supplier along with the date', { expectedDate: riyadhDay(5), supplierName: 'Someone Else' }],
    ['nothing at all', {}],
  ])('refuses to change %s on an approved order', async (_what, body) => {
    const code = await approvedPoWithSupplier()
    const before = await read(code)
    const refused = await amend(await harness.token('procurement'), code, body)
    expect(refused.statusCode, refused.body).toBe(409)
    expect(await read(code)).toEqual(before)
  })

  it.each(['sent', 'receiving', 'received', 'closed'])('refuses a new expected date on a %s order', async (status) => {
    const code = await approvedPoWithSupplier()
    await writeOrder(code, { status })
    const refused = await amend(await harness.token('procurement'), code, { expectedDate: riyadhDay(5) })
    expect(refused.statusCode, refused.body).toBe(409)
    expect((await read(code)).expectedAt).toBeNull()
  })

  it('answers 404 to another organization amending the date', async () => {
    const code = await approvedPoWithSupplier()
    const other = await harness.token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      sub: '01JUSEROTHERXXXXXXXXXXXXXXX',
    })
    const response = await amend(other, code, { expectedDate: riyadhDay(5) })
    expect(response.statusCode, response.body).toBe(404)
  })

  it('refuses a send from a role that may not edit procurement orders', async () => {
    const code = await approvedPoWithSupplier()

    // Sending is the procurement officer's act (`procurement:e`); a role with
    // no procurement access at all is refused before the order is read.
    const technician = await harness.token('technician')
    const forbidden = await harness.app.inject({
      method: 'POST',
      url: `${API}/procurement/purchase-orders/${code}/send`,
      ...json(technician, {}),
    })
    expect(forbidden.statusCode).toBe(403)
  })
})

describe('tenant isolation — a cross-tenant read is a 404', () => {
  it('hides another organization’s requisition, PO and suppliers', async () => {
    const other = await harness.token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      sub: '01JUSEROTHERXXXXXXXXXXXXXXX',
    })

    const req = await harness.app.inject({
      method: 'GET',
      url: `${API}/procurement/requisitions/REQ-0001`,
      ...json(other),
    })
    expect(req.statusCode).toBe(404)

    const po = await harness.app.inject({
      method: 'GET',
      url: `${API}/procurement/purchase-orders/PO-0001`,
      ...json(other),
    })
    expect(po.statusCode).toBe(404)

    // The neighbouring org has no suppliers of its own, and cannot see ours.
    const suppliers = await harness.app.inject({
      method: 'GET',
      url: `${API}/procurement/suppliers?pageSize=50`,
      ...json(other),
    })
    expect(suppliers.statusCode, suppliers.body).toBe(200)
    expect((suppliers.json() as { rows: unknown[] }).rows).toHaveLength(0)
  })

  it('refuses a role without procurement access and serves one with it', async () => {
    const technician = await harness.token('technician')
    const denied = await harness.app.inject({
      method: 'GET',
      url: `${API}/procurement/purchase-orders`,
      ...json(technician),
    })
    expect(denied.statusCode).toBe(403)

    const procurement = await harness.token('procurement')
    const allowed = await harness.app.inject({
      method: 'GET',
      url: `${API}/procurement/purchase-orders`,
      ...json(procurement),
    })
    expect(allowed.statusCode, allowed.body).toBe(200)
  })
})
