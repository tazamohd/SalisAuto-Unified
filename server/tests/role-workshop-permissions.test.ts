/** P1-5: the roles the workshop actually runs on, through their own actions.
 *
 *  Three refusals that used to stand between a shop and its work, now pinned
 *  as the behaviours they should be:
 *
 *    reception (`frontdesk`, jobcards `vc`) completes the check-in it opened —
 *      odometer, fuel, belongings, CC-09's fields; the move `checkin →
 *      inspection` rides `jobcards:c`, and every other transition still needs
 *      `e` (or `a`), so the receptionist who tried to complete intake was told
 *      "your role may not edit job cards" for the one move that is theirs;
 *
 *    the storekeeper (`parts`) receives goods against a purchase order —
 *      through `receiving:e`, which books a receipt and nothing else; the
 *      storekeeper holds `vc` on `procurement`, so it cannot rewrite the order
 *      it receives against (the ordering agent keeps the full grant it already
 *      held; DECISIONS.md records why it stays);
 *
 *    the accountant raises an invoice against a job card the moment the law
 *      allows it and not before: before delivery the DF-002 rule refuses with
 *      its sentence, on the record, rather than a silent 422. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { startHarness, type Harness } from './harness'
import { recordBefore } from './stage-records'
import { testPlate } from './plates'

let harness: Harness
let app: FastifyInstance

/** A job card raised by the owner, as the API raises it — it starts at the
 *  check-in stage the receptionist completes. */
let jobId = ''

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
  const owner = await harness.token('owner')
  const res = await api('POST', '/jobs', owner, {
    customerName: 'Role Fixtures Customer',
    vehiclePlate: testPlate(), vehicleLabel: 'Toyota Camry 2022',
    service: 'maintenance',
  })
  expect(res.statusCode, `setup job: ${res.body}`).toBe(201)
  jobId = ((res.json()) as { _id: string; id: string })._id
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

async function api(method: 'GET' | 'POST' | 'PATCH', url: string, bearer: string, body?: unknown, extraHeaders?: Record<string, string>) {
  return app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...extraHeaders,
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

describe('reception completes the check-in it opened', () => {
  it('frontdesk (jobcards vc) moves checkin → inspection', async () => {
    const res = await api('POST', `/jobs/${jobId}/transition`, await harness.token('frontdesk'), {
      to: 'inspection',
      reason: 'odometer 48213 km · fuel 1/2',
      ...(await recordBefore(app, await harness.token('frontdesk'), jobId, 'inspection')),
    })
    expect(res.statusCode, res.body).toBe(200)
  })

  it('the same role cannot move the card further — inspection → estimate needs jobcards:e', async () => {
    const res = await api('POST', `/jobs/${jobId}/transition`, await harness.token('frontdesk'), {
      to: 'estimate',
    })
    expect(res.statusCode).toBe(403)
    expect((res.json() as { error: { message: string } }).error.message).toContain('frontdesk role may not edit jobcards')
  })

  it('the carve-out is check-in only — sending a quote back (estimate → inspection) still needs jobcards:e', async () => {
    await recordBefore(app, await harness.token('owner'), jobId, 'estimate')
    const moved = await api('POST', `/jobs/${jobId}/transition`, await harness.token('owner'), { to: 'estimate' })
    expect(moved.statusCode, moved.body).toBe(200)

    const res = await api('POST', `/jobs/${jobId}/transition`, await harness.token('frontdesk'), {
      to: 'inspection',
    })
    expect(res.statusCode, res.body).toBe(403)
    expect((res.json() as { error: { message: string } }).error.message).toContain('frontdesk role may not edit jobcards')
  })
})

describe('the storekeeper receives goods', () => {
  it('parts (receiving ve) books a receipt against an approved purchase order, and cannot edit the order', async () => {
    const raiser = await harness.token('procurement')
    const created = await api('POST', '/procurement/purchase-orders', raiser, {
      supplierName: 'Role Fixtures Supplier',
      lines: [{ description: 'Brake pads (front)', qty: 4, unitPriceHalalas: 31_000 }],
    })
    expect(created.statusCode, created.body).toBe(201)
    const order = created.json() as { _id: string }

    /* The lifecycle a receipt rides on: the raiser may not approve their own
     * order (SOD), so the manager approves it. 4 × 310 SAR sits well under
     * the manager's ceiling. */
    const approved = await api('POST', `/procurement/purchase-orders/${order._id}/approve`, await harness.token('manager'), {})
    expect(approved.statusCode, approved.body).toBe(200)

    /* The line ids the receipt names, as the API serves them. */
    const linesRes = await api('GET', `/procurement/purchase-orders/${order._id}/lines`, raiser)
    expect(linesRes.statusCode).toBe(200)
    const line = (linesRes.json() as { rows: { _id: string }[] }).rows[0]!

    const received = await api(
      'POST',
      `/procurement/purchase-orders/${order._id}/receive`,
      await harness.token('parts'),
      { lines: [{ lineId: line._id, qty: 4 }] },
      { 'idempotency-key': 'role-fixtures-receipt-1' },
    )
    expect(received.statusCode, received.body).toBe(200)

    /* The receipt grant is not an order edit: the storekeeper may not rewrite
     * the purchase order it just received against. */
    const edited = await api('PATCH', `/procurement/purchase-orders/${order._id}`, await harness.token('parts'), {
      notes: 'storekeeper edit',
    })
    expect(edited.statusCode, edited.body).toBe(403)
  })
})

describe('the accountant invoices a job card exactly when it is invoiceable', () => {
  it('refuses before delivery with the DF-002 sentence, not a silent 422', async () => {
    const res = await api('POST', '/invoices', await harness.token('accountant'), {
      customerName: 'Role Fixtures Customer',
      jobCardId: jobId,
      dueDate: '2031-12-31',
      lines: [{ description: 'Maintenance — oil change', kind: 'labour', qty: 1, unitPriceHalalas: 59_000 }],
    })
    expect(res.statusCode).toBe(422)
    expect((res.json() as { error: { message: string } }).error.message).toBe(
      'A job must reach delivery before it can be invoiced.',
    )
  })
})
