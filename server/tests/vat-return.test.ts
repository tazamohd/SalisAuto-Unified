/** S2-T6 — the VAT return reports a filing period by tax point, at the rate
 *  that was charged, and does not invent input VAT.
 *
 *  `finance-reports.test.ts` proves the headline equality (output VAT = the
 *  sum of charged VAT) and tenant isolation. This file pins the four things
 *  that used to be wrong:
 *
 *  - the period filtered `created_at`, so an invoice drafted in one month and
 *    issued in the next was reported in the month it was drafted;
 *  - the `to` bound compared a timestamp with a bare date — midnight at the
 *    *start* of the day — so nearly all of the last day fell out of the period,
 *    and the dates were UTC days rather than Saudi ones;
 *  - the echoed rate came from the env, which invoice pricing never reads;
 *  - input VAT was a hardcoded 0, and the net payable was computed from it.
 *
 *  The periods are in 2025 on purpose: the seed stamps every issued_at with
 *  the day it runs, so a 2025 window holds only what these tests put there.
 *  Tax points are moved by writing `issued_at` directly on the auth plane —
 *  the API has no way to back-date an issue, which is the point of it.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { startHarness, type Harness } from './harness'

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const auth = (token: string) => ({ headers: { authorization: `Bearer ${token}` } })

interface TaxReturn {
  range: { from: string | null; to: string | null }
  taxPoint: string
  taxPointTimeZone: string
  rateBps: number
  rateSource: string
  invoiceCount: number
  taxableSalesHalalas: number
  grossSalesHalalas: number
  outputVatHalalas: number
  inputVatModelled: boolean
  inputVatStatus: string
  inputVatReason: string
  inputVatHalalas: number | null
  netVatPayableHalalas: number | null
}

async function taxReturn(query = ''): Promise<TaxReturn> {
  const token = await harness.token('accountant')
  const res = await harness.app.inject({ method: 'GET', url: `/api/v1/accounting/tax/return${query}`, ...auth(token) })
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as TaxReturn
}

/** A draft invoice through the API: SAR 1,000 net, SAR 150 VAT. */
async function draft(): Promise<{ _id: string; taxHalalas: number }> {
  const token = await harness.token('accountant')
  const res = await harness.app.inject({
    method: 'POST',
    url: '/api/v1/invoices',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    payload: {
      customerName: 'VAT Return Customer',
      dueDate: '2026-12-31',
      lines: [{ description: 'Service', kind: 'labour', qty: 1, unitPriceHalalas: 100_000 }],
    },
  })
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as { _id: string; taxHalalas: number }
}

async function issued(): Promise<{ _id: string; taxHalalas: number }> {
  const invoice = await draft()
  const token = await harness.token('accountant')
  const res = await harness.app.inject({
    method: 'POST',
    url: `/api/v1/invoices/${invoice._id}/issue`,
    headers: { authorization: `Bearer ${token}` },
  })
  expect(res.statusCode, res.body).toBe(200)
  expect(invoice.taxHalalas).toBe(15_000)
  return invoice
}

/** Moves an invoice's timestamps on the auth plane. Only the columns named
 *  are touched. */
async function stamp(id: string, set: { issuedAt?: string; createdAt?: string }) {
  await withAuthPlane(harness.handle.db, async (tx) => {
    if (set.issuedAt) await tx.execute(sql`update invoices set issued_at = ${set.issuedAt}::timestamptz where id = ${id}`)
    if (set.createdAt) await tx.execute(sql`update invoices set created_at = ${set.createdAt}::timestamptz where id = ${id}`)
  })
}

/* Every instant below is pinned to 2025, never to the wall clock. The route
 * reads `from`/`to` as Asia/Riyadh days (UTC+3), so a "today" computed in UTC
 * disagrees with the route's today for the three hours from 21:00Z to 24:00Z,
 * and a test built on it would fail for part of every day whatever the code
 * did. April 2025 is used by this test alone. */
describe('GET /accounting/tax/return · the period is the tax point', () => {
  it('reports an invoice in the month it was issued, not the month it was created', async () => {
    const empty = await taxReturn('?from=2025-03-01&to=2025-03-31')
    expect(empty.invoiceCount).toBe(0)
    const aprilBefore = await taxReturn('?from=2025-04-01&to=2025-04-30')
    expect(aprilBefore.invoiceCount).toBe(0)

    /* Issued in March 2025, created in April 2025. */
    const march = await issued()
    await stamp(march._id, { issuedAt: '2025-03-15T09:00:00Z', createdAt: '2025-04-10T09:00:00Z' })

    const inMarch = await taxReturn('?from=2025-03-01&to=2025-03-31')
    expect(inMarch.taxPoint).toBe('issuedAt')
    expect(inMarch.invoiceCount).toBe(1)
    expect(inMarch.outputVatHalalas).toBe(march.taxHalalas)

    /* Its creation date (April) does not put it in April's period. */
    const april = await taxReturn('?from=2025-04-01&to=2025-04-30')
    expect(april.invoiceCount).toBe(0)
    expect(april.outputVatHalalas).toBe(0)

    /* The mirror image: created in March 2025, issued in April 2025. March
     * excludes it; April gains exactly its VAT. */
    const late = await issued()
    await stamp(late._id, { issuedAt: '2025-04-20T09:00:00Z', createdAt: '2025-03-10T09:00:00Z' })
    const marchAgain = await taxReturn('?from=2025-03-01&to=2025-03-31')
    expect(marchAgain.invoiceCount).toBe(1)
    expect(marchAgain.outputVatHalalas).toBe(march.taxHalalas)

    const aprilAgain = await taxReturn('?from=2025-04-01&to=2025-04-30')
    expect(aprilAgain.invoiceCount).toBe(1)
    expect(aprilAgain.outputVatHalalas).toBe(late.taxHalalas)
  })

  it('includes the whole of the `to` day', async () => {
    const invoice = await issued()
    /* 20:00 UTC on 31 May is 23:00 Riyadh, still 31 May. */
    await stamp(invoice._id, { issuedAt: '2025-05-31T20:00:00Z' })

    const may = await taxReturn('?from=2025-05-01&to=2025-05-31')
    expect(may.invoiceCount).toBe(1)
    expect(may.outputVatHalalas).toBe(invoice.taxHalalas)

    /* And a single-day window on that date alone holds it too. */
    const lastDay = await taxReturn('?from=2025-05-31&to=2025-05-31')
    expect(lastDay.invoiceCount).toBe(1)
  })

  it('reads period dates as Riyadh days, not UTC days', async () => {
    const invoice = await issued()
    /* 22:30 UTC on 30 June is 01:30 Riyadh on 1 July: a July supply. */
    await stamp(invoice._id, { issuedAt: '2025-06-30T22:30:00Z' })

    const june = await taxReturn('?from=2025-06-01&to=2025-06-30')
    expect(june.taxPointTimeZone).toBe('Asia/Riyadh')
    expect(june.invoiceCount).toBe(0)

    const july = await taxReturn('?from=2025-07-01&to=2025-07-31')
    expect(july.invoiceCount).toBe(1)
    expect(july.outputVatHalalas).toBe(invoice.taxHalalas)
  })

  it('leaves a draft out even when it carries a back-dated tax point', async () => {
    const invoice = await draft()
    await stamp(invoice._id, { issuedAt: '2025-08-10T09:00:00Z' })
    const august = await taxReturn('?from=2025-08-01&to=2025-08-31')
    expect(august.invoiceCount).toBe(0)
    expect(august.outputVatHalalas).toBe(0)
  })

  it('refuses a date that has the right shape but is not on the calendar', async () => {
    const token = await harness.token('accountant')
    for (const query of ['?from=2026-02-30', '?to=2025-13-01', '?from=2025-04-31']) {
      const res = await harness.app.inject({
        method: 'GET',
        url: `/api/v1/accounting/tax/return${query}`,
        ...auth(token),
      })
      expect(res.statusCode, `${query}: ${res.body}`).toBe(400)
      expect(res.json().error.code).toBe('bad_request')
    }
    /* A leap day is a real date. */
    const leap = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/accounting/tax/return?from=2024-02-29&to=2024-02-29',
      ...auth(token),
    })
    expect(leap.statusCode, leap.body).toBe(200)
  })
})

describe('GET /accounting/tax/return · rate and input VAT', () => {
  it('echoes the contract rate the VAT was charged at, whatever the env says', async () => {
    const before = await taxReturn()
    expect(before.rateBps).toBe(1500)
    expect(before.rateSource).toBe('contract-standard-rate')

    /* The same object app.ts handed the route as `deps.env`. Changing it is
     * what an operator editing VAT_RATE_BPS would do; the return must not
     * relabel VAT already charged at 15% as charged at 5%. */
    const env = harness.env as { VAT_RATE_BPS: number }
    const original = env.VAT_RATE_BPS
    env.VAT_RATE_BPS = 500
    try {
      const after = await taxReturn()
      expect(after.rateBps).toBe(1500)
      expect(after.outputVatHalalas).toBe(before.outputVatHalalas)
      expect(after.invoiceCount).toBe(before.invoiceCount)
    } finally {
      env.VAT_RATE_BPS = original
    }
  })

  it('reports input VAT as not recorded — null with a reason — and no net payable', async () => {
    const ret = await taxReturn()
    expect(ret.inputVatModelled).toBe(false)
    expect(ret.inputVatStatus).toBe('not_recorded')
    expect(ret.inputVatReason.length).toBeGreaterThan(0)
    expect(ret.inputVatHalalas).toBeNull()
    /* A net payable of output − 0 would overstate what is owed by every riyal
     * of VAT paid on purchases; there is no honest figure without input VAT. */
    expect(ret.netVatPayableHalalas).toBeNull()
  })
})
