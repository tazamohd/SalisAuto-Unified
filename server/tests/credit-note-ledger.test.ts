/** A credit note reverses the ledger and marks the invoice (task 1.9.1).
 *
 *  A credit note is a document of its own: it reverses the revenue and the
 *  VAT the invoice charged, relieves the receivable for the part that reduced
 *  what the customer owed, records the rest as money owed back to them, and
 *  marks the invoice so nothing asks for it again. These tests pin all of it,
 *  and pin that it happens once.
 *
 *  The accounts are read from the invoice's own entry rather than named, so
 *  the test follows the organization's own posting rules (which resolve the
 *  accounts by role) instead of assuming a code.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { SEED, startHarness, type Harness } from './harness'
import { invoiceFixtures } from './invoice-fixtures'

let harness: Harness
let fx: ReturnType<typeof invoiceFixtures>

beforeAll(async () => {
  harness = await startHarness()
  fx = invoiceFixtures(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('a credit note reverses the ledger and marks the invoice (1.9.1)', () => {
  it('marks an open invoice credited and relieves the receivable', async () => {
    const customer = await fx.aCustomer()
    const invoice = await fx.issuedInvoice(customer)

    const codes = await fx.accountsOf(invoice._id)
    const reversalCode = await fx.taxReversalCode(codes.taxId)
    const refundsCode = await fx.roleAccountCode('customerRefunds')

    const before = {
      ar: await fx.accountBalance(codes.receivable),
      revenue: await fx.accountBalance(codes.income),
      vat: await fx.accountBalance(reversalCode),
      refunds: await fx.accountBalance(refundsCode),
    }

    const issued = await fx.creditWholeInvoice(invoice._id)
    expect(issued.status).toBe('issued')
    /* Nothing was paid, so the whole credit reduced what the customer owed. */
    expect(issued.appliedToReceivableHalalas).toBe(invoice.totalHalalas)
    expect(issued.refundableHalalas).toBe(0)

    /* The invoice is marked: it is credited, and it carries the credit. */
    const read = fx.api('accountant').get('/api/v1/invoices/:id', { id: invoice._id })
    const body = (await read).body as {
      status: string
      creditedHalalas: number
      creditAppliedHalalas: number
    }
    expect(body.status).toBe('credited')
    expect(body.creditedHalalas).toBe(invoice.totalHalalas)
    expect(body.creditAppliedHalalas).toBe(invoice.totalHalalas)

    /* And the ledger is reversed: the revenue and the VAT the invoice charged
     * are gone and the receivable is relieved. */
    const net = invoice.totalHalalas - codes.taxAmount
    const entry = await fx.entryLines('credit_note', issued._id)
    const debitOn = (code: string) => Number(entry.find((l) => l.account_code === code)?.debit_halalas ?? 0)
    const creditOn = (code: string) => Number(entry.find((l) => l.account_code === code)?.credit_halalas ?? 0)
    expect(debitOn(codes.income)).toBe(net)
    expect(debitOn(reversalCode)).toBe(codes.taxAmount)
    expect(creditOn(codes.receivable)).toBe(invoice.totalHalalas)
    /* Nothing was paid, so nothing is owed back to the customer: the note
     * carries no refunds line at all. */
    expect(entry.some((l) => l.account_code === refundsCode)).toBe(false)

    expect(await fx.accountBalance(codes.income)).toBe(before.revenue - net)
    expect(await fx.accountBalance(reversalCode)).toBe(before.vat - codes.taxAmount)
    expect(await fx.accountBalance(codes.receivable)).toBe(before.ar - invoice.totalHalalas)
    expect(await fx.accountBalance(refundsCode)).toBe(before.refunds)
  })

  it('keeps a paid invoice paid and makes its credit money owed back', async () => {
    const customer = await fx.aCustomer()
    const invoice = await fx.issuedInvoice(customer)
    await fx.pay(invoice._id, invoice.totalHalalas)

    const codes = await fx.accountsOf(invoice._id)
    const reversalCode = await fx.taxReversalCode(codes.taxId)
    const refundsCode = await fx.roleAccountCode('customerRefunds')

    const before = {
      ar: await fx.accountBalance(codes.receivable),
      revenue: await fx.accountBalance(codes.income),
      vat: await fx.accountBalance(reversalCode),
      refunds: await fx.accountBalance(refundsCode),
    }

    const issued = await fx.creditWholeInvoice(invoice._id)
    /* The invoice was paid, so the whole credit is money owed back. */
    expect(issued.refundableHalalas).toBe(invoice.totalHalalas)
    expect(issued.appliedToReceivableHalalas).toBe(0)

    /* A paid invoice stays paid — paid is final, and its credit is refundable
     * rather than a reduction of what was owed. */
    const read = fx.api('accountant').get('/api/v1/invoices/:id', { id: invoice._id })
    const body = (await read).body as {
      status: string
      creditedHalalas: number
      creditAppliedHalalas: number
    }
    expect(body.status).toBe('paid')
    expect(body.creditedHalalas).toBe(invoice.totalHalalas)
    expect(body.creditAppliedHalalas).toBe(0)

    const net = invoice.totalHalalas - codes.taxAmount
    const entry = await fx.entryLines('credit_note', issued._id)
    const debitOn = (code: string) => Number(entry.find((l) => l.account_code === code)?.debit_halalas ?? 0)
    const creditOn = (code: string) => Number(entry.find((l) => l.account_code === code)?.credit_halalas ?? 0)
    expect(debitOn(codes.income)).toBe(net)
    expect(debitOn(reversalCode)).toBe(codes.taxAmount)
    /* The receivable was settled by the payment, so the note credits no
     * receivable: the credit is money owed back instead. */
    expect(entry.some((l) => l.account_code === codes.receivable)).toBe(false)
    expect(creditOn(refundsCode)).toBe(invoice.totalHalalas)

    expect(await fx.accountBalance(codes.income)).toBe(before.revenue - net)
    expect(await fx.accountBalance(reversalCode)).toBe(before.vat - codes.taxAmount)
    expect(await fx.accountBalance(codes.receivable)).toBe(before.ar)
    expect(await fx.accountBalance(refundsCode)).toBe(before.refunds + invoice.totalHalalas)
  })

  it('posts the reversal once: a second issue is refused and moves no money', async () => {
    const customer = await fx.aCustomer()
    const invoice = await fx.issuedInvoice(customer)
    const codes = await fx.accountsOf(invoice._id)
    const refundsCode = await fx.roleAccountCode('customerRefunds')

    const issued = await fx.creditWholeInvoice(invoice._id)

    const after = {
      ar: await fx.accountBalance(codes.receivable),
      revenue: await fx.accountBalance(codes.income),
      refunds: await fx.accountBalance(refundsCode),
      lines: (await fx.entryLines('credit_note', issued._id)).length,
    }

    const again = await fx.api('accountant').post('/api/v1/credit-notes/:id/issue', { id: issued._id })
    expect(again.status).toBe(409)
    expect(await fx.accountBalance(codes.receivable)).toBe(after.ar)
    expect(await fx.accountBalance(codes.income)).toBe(after.revenue)
    expect(await fx.accountBalance(refundsCode)).toBe(after.refunds)
    /* One entry, still: the refused second issue moved no money. */
    expect((await fx.entryLines('credit_note', issued._id)).length).toBe(after.lines)
  })

  it("does not show this organization's invoice to the neighbouring tenant", async () => {
    const customer = await fx.aCustomer()
    const invoice = await fx.issuedInvoice(customer)

    const other = await fx.api('accountant', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }).get(
      '/api/v1/invoices',
      undefined,
      { query: { pageSize: 200 } },
    )
    const otherRows = (other.body as { rows: { _id: string }[] }).rows
    expect(otherRows.some((row) => row._id === invoice._id)).toBe(false)

    const [row] = await fx.rows<{ status: string }>(
      sql`select status from invoices where id = ${invoice._id} and org_id = ${SEED.orgId}`,
    )
    expect(row?.status).toBe('unpaid')
  })
})
