/** FI13 — the three figures the VAT return export carries for one filing
 *  period: output VAT, input VAT and the net payable, exactly.
 *
 *  `app/.../output-vat.ts` copies these three from `GET /accounting/tax/return`
 *  into the CSV and never adds a row up. This file pins what it copies: one
 *  period holding issued invoices *and* posted supplier bills, so all three
 *  figures are non-trivial at once, and each is the figure the documents
 *  justify to the halala. (`vat-return.test.ts` proves the dating rules and
 *  each side on its own; here both sides meet in one return.)
 *
 *  February 2025 is used by this file alone. The seed stamps every issued
 *  invoice with the day it runs, so a 2025 window holds only what this test
 *  puts there. Tax points are moved by writing `issued_at` on the auth plane,
 *  because the API has no way to back-date an issue — which is the point of it.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let h: Harness

beforeAll(async () => {
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

interface TaxReturn {
  range: { from: string | null; to: string | null }
  invoiceCount: number
  taxableSalesHalalas: number
  outputVatHalalas: number
  inputVatStatus: string
  inputVatHalalas: number | null
  supplierBillCount: number
  inputTaxablePurchasesHalalas: number
  netVatPayableHalalas: number | null
}

async function call(method: 'GET' | 'POST' | 'PATCH', url: string, token: string, payload?: unknown) {
  return h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    payload: (payload ?? {}) as Record<string, unknown>,
  })
}

async function taxReturn(query: string): Promise<TaxReturn> {
  const res = await call('GET', `/accounting/tax/return${query}`, await h.token('accountant'))
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as TaxReturn
}

/** Moves a document's tax point on the auth plane. Only the column named is
 *  touched. */
async function stamp(table: 'invoices' | 'supplier_bills', id: string, issuedAt: string): Promise<void> {
  await withAuthPlane(h.handle.db, async (tx) => {
    await tx.execute(sql`update ${sql.raw(table)} set issued_at = ${issuedAt}::timestamptz where id = ${id}`)
  })
}

/** A draft invoice through the API: one labour line, so its net is the price. */
async function draftInvoice(netHalalas: number): Promise<{ _id: string; taxHalalas: number }> {
  const res = await call('POST', '/invoices', await h.token('accountant'), {
    customerName: 'VAT Return Totals Customer',
    dueDate: '2026-12-31',
    lines: [{ description: 'Service', kind: 'labour', qty: 1, unitPriceHalalas: netHalalas }],
  })
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as { _id: string; taxHalalas: number }
}

/** An issued invoice whose tax point is `issuedAt`. */
async function issuedInvoice(netHalalas: number, issuedAt: string): Promise<{ _id: string; taxHalalas: number }> {
  const invoice = await draftInvoice(netHalalas)
  const res = await call('POST', `/invoices/${invoice._id}/issue`, await h.token('accountant'))
  expect(res.statusCode, res.body).toBe(200)
  await stamp('invoices', invoice._id, issuedAt)
  return invoice
}

const VAT_NO = '300000000000003'
let billNumber = 0

/** A supplier bill with its VAT split, in `draft`. */
async function bill(supplierId: string, billDate: string, netHalalas: number, vatHalalas: number): Promise<string> {
  const res = await call('POST', '/accounting/supplier-bills', await h.token('accountant'), {
    supplierId,
    supplierBillNumber: `TOT-${++billNumber}`,
    billDate,
    dueDate: billDate,
    netHalalas,
    vatHalalas,
    supplierVatNumber: VAT_NO,
  })
  expect(res.statusCode, res.body).toBe(201)
  return (res.json() as { _id: string })._id
}

async function postBill(id: string): Promise<void> {
  const res = await call('POST', `/accounting/supplier-bills/${id}/post`, await h.token('owner'))
  expect(res.statusCode, res.body).toBe(200)
}

describe('GET /accounting/tax/return · the return of one filing period', () => {
  beforeAll(async () => {
    /* Two issued sale invoices in February 2025. The second is chosen so its
     * VAT lands on half a halala — 333.33 × 15% = 49.9995 — and is rounded
     * once, half-up, at the document: SAR 50.00 exactly. */
    const a = await issuedInvoice(100_000, '2025-02-10T09:00:00Z')
    const b = await issuedInvoice(33_333, '2025-02-20T09:00:00Z')
    expect(a.taxHalalas).toBe(15_000)
    expect(b.taxHalalas).toBe(5_000)

    /* Charged nothing: a draft with a back-dated tax point, and a draft
     * cancelled before it was ever issued. */
    const draft = await draftInvoice(500_000)
    await stamp('invoices', draft._id, '2025-02-15T09:00:00Z')
    const cancelled = await draftInvoice(400_000)
    const cancel = await call('PATCH', `/invoices/${cancelled._id}`, await h.token('accountant'), { status: 'cancelled' })
    expect(cancel.statusCode, cancel.body).toBe(200)
    await stamp('invoices', cancelled._id, '2025-02-16T09:00:00Z')

    /* Supplier bills: two on the books in February, one left in draft in
     * February, one on the books in March. */
    const supplier = await call('POST', '/procurement/suppliers', await h.token('owner'), { name: 'VAT Return Totals Supplier' })
    expect(supplier.statusCode, supplier.body).toBe(201)
    const supplierId = (supplier.json() as { _id: string })._id
    await postBill(await bill(supplierId, '2025-02-12', 20_000, 3_000))
    await postBill(await bill(supplierId, '2025-02-28', 10_000, 1_500))
    await bill(supplierId, '2025-02-20', 10_000, 1_500)
    await postBill(await bill(supplierId, '2025-03-05', 10_000, 2_000))
  })

  it('reports output VAT, input VAT and the net for the period, each to the halala', async () => {
    const february = await taxReturn('?from=2025-02-01&to=2025-02-28')
    expect(february.range).toEqual({ from: '2025-02-01', to: '2025-02-28' })

    /* Output: the two issued invoices, and not the two that charged nothing. */
    expect(february.invoiceCount).toBe(2)
    expect(february.taxableSalesHalalas).toBe(133_333)
    expect(february.outputVatHalalas).toBe(20_000)

    /* Input: the two bills on the books, and not the draft or March's. */
    expect(february.inputVatStatus).toBe('recorded')
    expect(february.supplierBillCount).toBe(2)
    expect(february.inputTaxablePurchasesHalalas).toBe(30_000)
    expect(february.inputVatHalalas).toBe(4_500)

    /* Net: output less input, exactly. SAR 200.00 − SAR 45.00 = SAR 155.00. */
    expect(february.netVatPayableHalalas).toBe(15_500)
    expect(february.netVatPayableHalalas).toBe(february.outputVatHalalas - (february.inputVatHalalas ?? NaN))
  })

  it('reports a repayment position as a negative net, and does not clamp it', async () => {
    const march = await taxReturn('?from=2025-03-01&to=2025-03-31')
    expect(march.invoiceCount).toBe(0)
    expect(march.outputVatHalalas).toBe(0)
    expect(march.inputVatHalalas).toBe(2_000)
    expect(march.netVatPayableHalalas).toBe(-2_000)
  })

  it('reports three zeros, not nulls, for a period with nothing in it', async () => {
    const april = await taxReturn('?from=2025-04-01&to=2025-04-30')
    expect(april).toMatchObject({ invoiceCount: 0, outputVatHalalas: 0, inputVatHalalas: 0, netVatPayableHalalas: 0 })
  })

  it('adds up across the quarter exactly as its months do', async () => {
    const quarter = await taxReturn('?from=2025-01-01&to=2025-03-31')
    expect(quarter).toMatchObject({
      invoiceCount: 2,
      outputVatHalalas: 20_000,
      supplierBillCount: 3,
      inputVatHalalas: 6_500,
      netVatPayableHalalas: 13_500,
    })
    /* Each figure of the quarter is the sum of its months' — no rounding
     * seam between periods. */
    const months = [
      await taxReturn('?from=2025-01-01&to=2025-01-31'),
      await taxReturn('?from=2025-02-01&to=2025-02-28'),
      await taxReturn('?from=2025-03-01&to=2025-03-31'),
    ]
    const sum = (pick: (r: TaxReturn) => number) => months.reduce((total, r) => total + pick(r), 0)
    expect(sum((r) => r.outputVatHalalas)).toBe(quarter.outputVatHalalas)
    expect(sum((r) => r.inputVatHalalas ?? 0)).toBe(quarter.inputVatHalalas)
    expect(sum((r) => r.netVatPayableHalalas ?? 0)).toBe(quarter.netVatPayableHalalas)
  })

  it('shows a neighbouring organization none of it', async () => {
    const other = await h.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const res = await call('GET', '/accounting/tax/return?from=2025-02-01&to=2025-02-28', other)
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ invoiceCount: 0, outputVatHalalas: 0, inputVatHalalas: 0, netVatPayableHalalas: 0 })
  })
})
