/** Live lane: an invoice created, issued and paid through the UI reads back
 *  as paid.
 *
 *  "Send Invoice" is create-then-issue against the real routes; the server
 *  computes VAT and the total, issues the INV- code, and settles the status
 *  from the payment — none of which the client decides. InvoiceDetail loads
 *  its record by id (useEntity), so this holds however large the invoices
 *  table grows.
 *
 *  What proves "paid" (DEF-006). This spec used to assert
 *  `getByText('Paid')`, which InvoiceDetail renders on every invoice — it is
 *  the label of the "Paid" summary row beside Subtotal and VAT — so the
 *  assertion could not fail on status. The proof is now:
 *
 *    - the server's own record: `GET /invoices/:code` says `status: 'paid'`
 *      and `balanceHalalas: 0`;
 *    - the screen agrees: the word "Unpaid" (the status badge and the status
 *      stat both render it for an unpaid invoice) is nowhere on the page;
 *    - and there is no "Record payment" action left to take.
 *
 *  Run with the payment step skipped, the first check fails on
 *  `'unpaid' !== 'paid'` — recorded with the DEF-006 resolution. */
import type { APIRequestContext, Page } from '@playwright/test'
import { apiCreateCustomer, apiToken, expect, freshEnglishPage, test, uniq, uniquePhone } from './fixtures'

async function expectSettled(page: Page, request: APIRequestContext, token: string, code: string) {
  const res = await request.get(`/api/v1/invoices/${encodeURIComponent(code)}`, {
    headers: { authorization: `Bearer ${token}` },
  })
  expect(res.status(), `read invoice ${code}`).toBe(200)
  const invoice = (await res.json()) as { status: string; balanceHalalas: number }
  expect(invoice.status, 'the server status').toBe('paid')
  expect(invoice.balanceHalalas, 'the server balance').toBe(0)

  // The screen shows the same verdict once it has loaded the invoice.
  await expect(page.getByRole('button', { name: 'Record payment' })).toHaveCount(0)
  await expect(page.getByText('Unpaid', { exact: true })).toHaveCount(0)

  // SAL-07: a paid invoice is final, so it offers no cancellation either —
  // an issued invoice is reduced by a credit note, never cancelled.
  await expect(page.getByRole('button', { name: 'Cancel invoice' })).toHaveCount(0)
}

test.describe('Live API — invoice issued, paid and persisted', () => {
  test('send an invoice, record the full payment, and read it back paid', async ({ page, signIn, browser, baseURL }, testInfo) => {
    const stamp = uniq(testInfo)
    const customerName = `Live Invoice ${stamp}`

    const token = await apiToken(page.request)
    await apiCreateCustomer(page.request, token, { name: customerName, phone: uniquePhone(stamp) })

    await signIn(page)
    await page.goto('/invoice-create')
    // P0-3 (C1): the draft starts empty — the work is typed, never seeded.
    // The default due date (+30 days) stands; the owner's approval ceiling is
    // unlimited, so issuing is allowed. One line at 310 SAR + 15% VAT prices
    // at 356.50 SAR in the provisional summary before the server reprices it.
    await page.locator('[name=customerName]').fill(customerName)
    await page.getByLabel('Description').first().fill('Live brake service')
    await page.getByLabel('Unit Price').first().fill('310')
    await expect(page.getByText('356.50 SAR').first()).toBeVisible()

    await page.getByRole('button', { name: 'Send Invoice' }).click()
    await expect(page).toHaveURL(/\/invoice-detail\?id=INV-/)
    const code = new URL(page.url()).searchParams.get('id')!
    await expect(page.getByText('Unpaid', { exact: true }).first()).toBeVisible()

    /* Recording a payment is its own page now -- `/invoice-payment?id=`,
     * reached from the invoice -- where it used to be a dialog over the
     * invoice itself. The same form through the same `useRecordPayment`, so
     * this is still one `POST /invoices/:id/payments` with an idempotency
     * key; what changed is that there is no dialog to scope to, and the way
     * back is the settled card's own button rather than «Done». */
    await page.getByRole('button', { name: 'Record payment' }).click()
    await expect(page).toHaveURL(/\/invoice-payment\?id=/)
    await page.locator('[name=amount]').fill('356.50')
    await page.locator('[name=method]').selectOption('Cash')
    await page.getByRole('button', { name: 'Record payment' }).click()
    /* The settled card's own status line, not the toast: both say «Payment
     * recorded», and the toast lives outside `#main-content`. */
    await expect(page.locator('#main-content').getByRole('status')).toContainText('Payment recorded')
    await page.getByRole('button', { name: 'Back to the invoice' }).click()
    await expect(page).toHaveURL(/\/invoice-detail\?id=INV-/)

    // Persistence: reload, and the server says paid.
    await page.reload()
    await expect(page.getByRole('heading', { name: new RegExp(code) })).toBeVisible()
    await expectSettled(page, page.request, token, code)

    // And a session that never saw the payment happen agrees.
    const invoiceUrl = page.url()
    const fresh = await freshEnglishPage(browser, baseURL!)
    try {
      await signIn(fresh.page)
      await fresh.page.goto(invoiceUrl)
      await expect(fresh.page.getByRole('heading', { name: new RegExp(code) })).toBeVisible()
      await expectSettled(fresh.page, page.request, token, code)
    } finally {
      await fresh.context.close()
    }
  })
})
