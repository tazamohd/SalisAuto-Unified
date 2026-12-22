/** The settlement must not count the same money twice (task 1.6.2).
 *
 *  A payment changes two things on one invoice in one write: what was paid
 *  and what the invoice is. A total that added the payment twice — once for
 *  the money and once for the status move — would report a customer as having
 *  spent twice what they paid, and the segments built on that figure would be
 *  built on a number that is not there.
 *
 *  These tests pin the two places the money lives: the invoice's own paid
 *  figure, and the customer's total spent. They must agree, and the customer's
 *  figure must move by exactly what was paid.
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

describe('the settlement does not count the same money twice (1.6.2)', () => {
  it('books the payment once on the invoice and once on the customer', async () => {
    const customer = await fx.aCustomer()
    const before = await fx.spentOf(customer._id)
    const invoice = await fx.issuedInvoice(customer)
    await fx.pay(invoice._id, invoice.totalHalalas)

    const read = fx.api('accountant').get('/api/v1/invoices/:id', { id: invoice._id })
    const body = (await read).body as { status: string; paidHalalas: number; balanceHalalas: number }
    expect(body.paidHalalas).toBe(invoice.totalHalalas)
    expect(body.balanceHalalas).toBe(0)
    expect(body.status).toBe('paid')
    /* One settlement, one addition to what the customer spent. */
    expect(await fx.spentOf(customer._id)).toBe(before + invoice.totalHalalas)
  })

  it("keeps the money in one place: the invoice's paid figure and the customer's spend agree", async () => {
    const customer = await fx.aCustomer()
    const before = await fx.spentOf(customer._id)
    const invoice = await fx.issuedInvoice(customer)
    await fx.pay(invoice._id, invoice.totalHalalas)

    const [row] = await fx.rows<{ paid_halalas: string }>(
      sql`select paid_halalas from invoices where id = ${invoice._id} and org_id = ${SEED.orgId}`,
    )
    expect(Number(row?.paid_halalas ?? 0)).toBe(invoice.totalHalalas)
    expect(await fx.spentOf(customer._id)).toBe(before + Number(row?.paid_halalas ?? 0))
  })

  it('does not count the same payment twice when it arrives in two parts', async () => {
    const customer = await fx.aCustomer()
    const before = await fx.spentOf(customer._id)
    const invoice = await fx.issuedInvoice(customer)

    await fx.pay(invoice._id, 12_000)
    await fx.pay(invoice._id, 8_000)

    /* Two payments of 12,000 and 8,000: the customer spent 20,000, once. */
    expect(await fx.spentOf(customer._id)).toBe(before + 20_000)
  })
})
