/** An invoice from draft to paid, read back through every endpoint that shows
 *  a piece of it: the invoice, its lines (nested and as their own collection),
 *  its payments (nested and as their own collection) and the receipts payment
 *  raises.
 *
 *  The money is checked in halalas at each step — server-computed VAT on the
 *  discounted net, the balance after a partial payment, a replayed payment
 *  booking nothing, an over-payment refused — and each read is checked for the
 *  two refusals that matter: a role without the module (403) and another
 *  tenant (404, never 403).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SEED, startHarness, type Harness } from './harness'
import { auditFor, client, expectStatus, idemKey } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

const OTHER = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }

interface Invoice {
  _id: string
  _version: number
  id: string
  status: string
  subtotalHalalas: number
  taxHalalas: number
  discountHalalas: number
  totalHalalas: number
  paidHalalas: number
  balanceHalalas: number
  issuedAt: string | null
  sellerVatNumber: string | null
}

const LINES = [
  { description: 'Brake service labour', kind: 'labour', qty: 1, unitPriceHalalas: 20_000 },
  { description: 'Brake pads', kind: 'part', qty: 2, unitPriceHalalas: 7_500, partSku: 'BP-01' },
]

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

async function draftInvoice(lines: unknown[] = LINES, discountHalalas = 1_000): Promise<Invoice> {
  const created = await api('accountant').post(
    '/api/v1/invoices',
    undefined,
    { customerName: 'Flow Customer', dueDate: '2026-12-31', lines, discountHalalas },
    { headers: { 'idempotency-key': idemKey('inv') } },
  )
  return expectStatus(created, 201) as Invoice
}

describe('draft → issued → partially paid → paid', () => {
  let invoice: Invoice

  it('creates a draft whose totals the server computes (VAT on the discounted net)', async () => {
    invoice = await draftInvoice()
    /* 20 000 + 2 × 7 500 = 35 000; less 1 000 discount = 34 000 net; 15% VAT
     * = 5 100; total 39 100. */
    expect(invoice).toMatchObject({
      status: 'draft',
      subtotalHalalas: 35_000,
      discountHalalas: 1_000,
      taxHalalas: 5_100,
      totalHalalas: 39_100,
      paidHalalas: 0,
      balanceHalalas: 39_100,
      issuedAt: null,
    })
    const read = await api('accountant').get('/api/v1/invoices/:id', { id: invoice.id })
    expect(expectStatus(read, 200)).toMatchObject({ _id: invoice._id, totalHalalas: 39_100 })
  })

  it('serves the lines nested under the invoice and as their own collection', async () => {
    const nested = expectStatus(await api('accountant').get('/api/v1/invoices/:id/lines', { id: invoice.id }), 200)
      .rows as { _id: string; desc: string; qty: number; unitPriceHalalas: number; invoiceId: string }[]
    expect(nested.map((line) => [line.desc, line.qty, line.unitPriceHalalas])).toEqual([
      ['Brake service labour', 1, 20_000],
      ['Brake pads', 2, 7_500],
    ])
    const one = await api('accountant').get('/api/v1/invoice-lines/:id', { id: nested[1]!._id })
    expect(expectStatus(one, 200)).toMatchObject({ desc: 'Brake pads', part: 'BP-01', invoiceId: invoice._id })
  })

  it('filters the invoice-lines collection to exactly this invoice\'s lines', async () => {
    const filtered = expectStatus(
      await api('accountant').get('/api/v1/invoice-lines', undefined, { query: { 'filter[invoiceId]': invoice._id } }),
      200,
    ).rows as { invoiceId: string; unitPriceHalalas: number; qty: number }[]
    expect(filtered).toHaveLength(2)
    expect(filtered.every((line) => line.invoiceId === invoice._id)).toBe(true)
    expect(filtered.reduce((sum, line) => sum + line.qty * line.unitPriceHalalas, 0)).toBe(invoice.subtotalHalalas)
  })

  it('issues once: captures the seller VAT number and freezes the invoice', async () => {
    const issued = await api('accountant').post('/api/v1/invoices/:id/issue', { id: invoice.id })
    const body = expectStatus(issued, 200) as Invoice
    expect(body.status).toBe('unpaid')
    expect(body.issuedAt).not.toBeNull()
    expect(body.sellerVatNumber).toBeTruthy()

    expectStatus(await api('accountant').post('/api/v1/invoices/:id/issue', { id: invoice.id }), 409)
    expectStatus(await api('accountant').patch('/api/v1/invoices/:id', { id: invoice.id }, { discountHalalas: 0 }), 409)
    expect((await auditFor(api('owner'), invoice._id, 'issue')).map((row) => row.action)).toEqual(['issue'])
  })

  it('takes a partial payment once, even when the request is replayed', async () => {
    const key = idemKey('pay')
    const body = { amountHalalas: 10_000, method: 'Mada', reference: 'MADA-778' }
    const first = await api('accountant').post('/api/v1/invoices/:id/payments', { id: invoice.id }, body, {
      headers: { 'idempotency-key': key },
    })
    const paid = expectStatus(first, 201)
    expect(paid.invoice).toMatchObject({ status: 'partial', paidHalalas: 10_000, balanceHalalas: 29_100 })

    const replay = await api('accountant').post('/api/v1/invoices/:id/payments', { id: invoice.id }, body, {
      headers: { 'idempotency-key': key },
    })
    expect(expectStatus(replay, 201).payment._id).toBe(paid.payment._id)

    const reread = expectStatus(await api('accountant').get('/api/v1/invoices/:id', { id: invoice.id }), 200)
    expect(reread).toMatchObject({ paidHalalas: 10_000, balanceHalalas: 29_100 })

    const one = await api('accountant').get('/api/v1/payments/:id', { id: paid.payment._id })
    expect(expectStatus(one, 200)).toMatchObject({ amountHalalas: 10_000, method: 'Mada', ref: 'MADA-778', invoiceId: invoice._id })
  })

  it('refuses a payment above the balance (422) and books nothing', async () => {
    const over = await api('accountant').post(
      '/api/v1/invoices/:id/payments',
      { id: invoice.id },
      { amountHalalas: 29_101, method: 'Cash' },
      { headers: { 'idempotency-key': idemKey('pay') } },
    )
    expectStatus(over, 422)
    const reread = expectStatus(await api('accountant').get('/api/v1/invoices/:id', { id: invoice.id }), 200)
    expect(reread.paidHalalas).toBe(10_000)
  })

  it('settles the balance exactly, and the payments sum to the total', async () => {
    const rest = await api('accountant').post(
      '/api/v1/invoices/:id/payments',
      { id: invoice.id },
      { amountHalalas: 29_100, method: 'Cash' },
      { headers: { 'idempotency-key': idemKey('pay') } },
    )
    expect(expectStatus(rest, 201).invoice).toMatchObject({ status: 'paid', balanceHalalas: 0 })

    const list = expectStatus(await api('accountant').get('/api/v1/invoices/:id/payments', { id: invoice.id }), 200)
      .rows as { amountHalalas: number }[]
    expect(list).toHaveLength(2)
    expect(list.reduce((sum, row) => sum + row.amountHalalas, 0)).toBe(39_100)
  })

  it('raised one cleared receipt per payment, readable by code', async () => {
    const receipts = expectStatus(
      await api('accountant').get('/api/v1/receipts', undefined, { query: { q: invoice.id } }),
      200,
    ).rows as { id: string; invoice: string; amountHalalas: number; status: string }[]
    expect(receipts.map((row) => row.amountHalalas).sort((a, b) => a - b)).toEqual([10_000, 29_100])
    for (const row of receipts) expect(row).toMatchObject({ invoice: invoice.id, status: 'cleared' })

    const one = await api('accountant').get('/api/v1/receipts/:id', { id: receipts[0]!.id })
    expect(expectStatus(one, 200)).toMatchObject({ id: receipts[0]!.id, invoice: invoice.id })
  })

  it('refuses every read to another tenant with 404, never 403', async () => {
    const theirs = api('owner', OTHER)
    const [line] = expectStatus(await api('accountant').get('/api/v1/invoices/:id/lines', { id: invoice.id }), 200).rows
    const [payment] = expectStatus(await api('accountant').get('/api/v1/invoices/:id/payments', { id: invoice.id }), 200).rows
    expectStatus(await theirs.get('/api/v1/invoices/:id', { id: invoice._id }), 404)
    expectStatus(await theirs.get('/api/v1/invoices/:id/lines', { id: invoice._id }), 404)
    expectStatus(await theirs.get('/api/v1/invoices/:id/payments', { id: invoice._id }), 404)
    expectStatus(await theirs.get('/api/v1/invoice-lines/:id', { id: line._id }), 404)
    expectStatus(await theirs.get('/api/v1/payments/:id', { id: payment._id }), 404)
    expectStatus(
      await theirs.post(
        '/api/v1/invoices/:id/payments',
        { id: invoice._id },
        { amountHalalas: 1, method: 'Cash' },
        { headers: { 'idempotency-key': idemKey('pay') } },
      ),
      404,
    )
    /* And the other direction: the neighbour's seeded invoice is invisible here. */
    expectStatus(await api('owner').get('/api/v1/invoices/:id', { id: 'INV-NEIGHBOUR-0001' }), 404)
  })

  it('refuses a role without the module with 403', async () => {
    expectStatus(await api('technician').get('/api/v1/invoices/:id', { id: invoice.id }), 403)
    expectStatus(await api('technician').get('/api/v1/invoices/:id/payments', { id: invoice.id }), 403)
    expectStatus(await api('technician').get('/api/v1/receipts/:id', { id: 'RCP-0001' }), 403)
    expectStatus(await api('callcenter').get('/api/v1/payments/:id', { id: invoice._id }), 403)
  })
})

describe('a paid invoice is final (SAL-07)', () => {
  /* The screen stops offering Cancel and Record payment on a settled
   * invoice; this is the other half of that claim — the API refuses both
   * directly, and the refusal leaves the record exactly as it was. */
  let invoice: Invoice

  beforeAll(async () => {
    invoice = await draftInvoice()
    expectStatus(await api('accountant').post('/api/v1/invoices/:id/issue', { id: invoice.id }), 200)
    const paid = await api('accountant').post(
      '/api/v1/invoices/:id/payments',
      { id: invoice.id },
      { amountHalalas: invoice.totalHalalas, method: 'Cash' },
      { headers: { 'idempotency-key': idemKey('pay') } },
    )
    expect(expectStatus(paid, 201).invoice).toMatchObject({ status: 'paid', balanceHalalas: 0 })
  }, 60_000)

  it('refuses a direct cancellation and leaves the invoice paid', async () => {
    const cancelled = await api('accountant').patch('/api/v1/invoices/:id', { id: invoice.id }, { status: 'cancelled' })
    expectStatus(cancelled, 422)

    const reread = expectStatus(await api('accountant').get('/api/v1/invoices/:id', { id: invoice.id }), 200)
    expect(reread).toMatchObject({ status: 'paid', balanceHalalas: 0, paidHalalas: invoice.totalHalalas })
  })

  it('refuses a direct payment and books nothing', async () => {
    const payment = await api('accountant').post(
      '/api/v1/invoices/:id/payments',
      { id: invoice.id },
      { amountHalalas: 1_000, method: 'Cash' },
      { headers: { 'idempotency-key': idemKey('pay') } },
    )
    expectStatus(payment, 422)

    const reread = expectStatus(await api('accountant').get('/api/v1/invoices/:id', { id: invoice.id }), 200)
    expect(reread).toMatchObject({ status: 'paid', balanceHalalas: 0, paidHalalas: invoice.totalHalalas })

    const payments = expectStatus(await api('accountant').get('/api/v1/invoices/:id/payments', { id: invoice.id }), 200)
      .rows as { amountHalalas: number }[]
    expect(payments).toHaveLength(1)
    expect(payments[0]!.amountHalalas).toBe(invoice.totalHalalas)
  })

  it('refuses a receipt raised against a paid invoice, and raises no receipt', async () => {
    const receipt = await api('accountant').post(
      '/api/v1/receipts',
      undefined,
      { invoiceId: invoice.id, method: 'Cash' },
      { headers: { 'idempotency-key': idemKey('rcpt') } },
    )
    expectStatus(receipt, 422)

    const receipts = expectStatus(
      await api('accountant').get('/api/v1/receipts', undefined, { query: { q: invoice.id } }),
      200,
    ).rows as { amountHalalas: number }[]
    expect(receipts).toHaveLength(1)
  })
})

describe('issuing is bounded by the issuer\'s ceiling', () => {
  it('refuses a manager above SAR 50,000 and leaves the invoice a draft', async () => {
    /* 44 000 SAR net + 15% = 50 600 SAR, just over the manager's ceiling. */
    const big = await draftInvoice([{ description: 'Engine', kind: 'part', qty: 1, unitPriceHalalas: 4_400_000 }], 0)
    expect(big.totalHalalas).toBe(5_060_000)
    const refused = await api('manager').post('/api/v1/invoices/:id/issue', { id: big.id })
    expect(refused.status, refused.text).toBe(403)
    const reread = expectStatus(await api('owner').get('/api/v1/invoices/:id', { id: big.id }), 200)
    expect(reread).toMatchObject({ status: 'draft', issuedAt: null })

    expectStatus(await api('owner').post('/api/v1/invoices/:id/issue', { id: big.id }), 200)
  })
})

describe('finance exports', () => {
  it('serve CSV to accountant and refuse advisor (create without export)', async () => {
    for (const path of [
      '/api/v1/invoices/export',
      '/api/v1/invoice-lines/export',
      '/api/v1/payments/export',
      '/api/v1/receipts/export',
    ]) {
      const ok = await api('accountant').get(path)
      expect(ok.status, `${path}: ${ok.text}`).toBe(200)
      expect(String(ok.headers['content-type'])).toContain('text/csv')
      expect(ok.text).not.toContain('INV-NEIGHBOUR-0001')
      expectStatus(await api('advisor').get(path), 403)
    }
    const csv = (await api('accountant').get('/api/v1/invoices/export')).text
    expect(csv.split('\r\n')[0]).toContain('totalHalalas')
  })
})
