/** What a customer has spent, on the server (task 1.6.1).
 *
 *  The customer's "total spent" is what they paid, less what was paid back to
 *  them and less the credit that reduced what they owed. It is the
 *  organization's decision, not the browser's: the customer list's "spent"
 *  column and the segment filters both read it, and they used to read a
 *  figure written once at creation, so every real customer showed zero however
 *  much they had paid.
 *
 *  The figure is the sum of the signed movements on the customer's account —
 *  a payment adds what was paid, a refund takes back what was paid back, and
 *  a credit takes back what it relieved — so a settlement can never be counted
 *  twice, and a credit brings the figure back down by exactly what it credited.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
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

describe("the customer's total spent (1.6.1)", () => {
  it('follows what the customer paid, and nothing more', async () => {
    const customer = await fx.aCustomer()
    const before = await fx.spentOf(customer._id)
    const invoice = await fx.issuedInvoice(customer)

    await fx.pay(invoice._id, invoice.totalHalalas)

    /* The money they paid, once. Not twice, and not the invoice's total. */
    expect(await fx.spentOf(customer._id)).toBe(before + invoice.totalHalalas)
  })

  it('adds only the part of a payment that was paid', async () => {
    const customer = await fx.aCustomer()
    const before = await fx.spentOf(customer._id)
    const invoice = await fx.issuedInvoice(customer)

    await fx.pay(invoice._id, 5_000)
    expect(await fx.spentOf(customer._id)).toBe(before + 5_000)
  })

  it('takes the credit back off when the invoice is credited in full', async () => {
    const customer = await fx.aCustomer()
    const before = await fx.spentOf(customer._id)
    const invoice = await fx.issuedInvoice(customer)
    await fx.pay(invoice._id, invoice.totalHalalas)
    expect(await fx.spentOf(customer._id)).toBe(before + invoice.totalHalalas)

    /* A credit note for the whole invoice: the customer is owed everything
     * back, so their net spend is what it was before the invoice. */
    await fx.creditWholeInvoice(invoice._id)

    expect(await fx.spentOf(customer._id)).toBe(before)
  })

  it("never writes another organization's customer", async () => {
    const customer = await fx.aCustomer()
    const before = await fx.spentOf(customer._id)
    const invoice = await fx.issuedInvoice(customer)
    await fx.pay(invoice._id, invoice.totalHalalas)

    const other = await fx.api('accountant', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }).get(
      '/api/v1/customers',
      undefined,
      { query: { pageSize: 200 } },
    )
    const otherRows = (other.body as { rows: { _id: string }[] }).rows
    /* The neighbour's own customers, and nobody else's. */
    expect(otherRows.some((row) => row._id === customer._id)).toBe(false)
    expect(await fx.spentOf(customer._id)).toBe(before + invoice.totalHalalas)
  })
})
