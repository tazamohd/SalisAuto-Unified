/** Live lane: an invoice created, issued and paid through the UI reads back
 *  as paid.
 *
 *  "Send Invoice" is create-then-issue against the real routes; the server
 *  computes VAT and the total, issues the INV- code, and settles the status
 *  from the payment — none of which the client decides. So after a reload the
 *  badge, and the absence of any further "Record payment" action, are the
 *  server's verdict. InvoiceDetail loads its record by id (useEntity), so this
 *  holds however large the invoices table grows. */
import type { Page } from '@playwright/test'
import { apiCreateCustomer, apiToken, expect, freshEnglishPage, test, uniq, uniquePhone } from './fixtures'

async function expectSettled(page: Page) {
  await expect(page.getByText('Paid', { exact: true }).first()).toBeVisible()
  // invoiceActionsFor stops offering a payment once the balance is zero.
  await expect(page.getByRole('button', { name: 'Record payment' })).toHaveCount(0)
}

test.describe('Live API — invoice issued, paid and persisted', () => {
  test('send an invoice, record the full payment, and read it back paid', async ({ page, signIn, browser, baseURL }, testInfo) => {
    const stamp = uniq(testInfo)
    const customerName = `Live Invoice ${stamp}`

    const token = await apiToken(page.request)
    await apiCreateCustomer(page.request, token, { name: customerName, phone: uniquePhone(stamp) })

    await signIn(page)
    await page.goto('/invoice-create')
    // The default due date (+30 days) and the seven default lines stand; the
    // owner's approval ceiling is unlimited, so issuing is allowed.
    await page.locator('[name=customerName]').fill(customerName)
    await expect(page.getByText('SAR 2,116.00').first()).toBeVisible()

    await page.getByRole('button', { name: 'Send Invoice' }).click()
    await expect(page).toHaveURL(/\/invoice-detail\?id=INV-/)
    await expect(page.getByText('Unpaid', { exact: true }).first()).toBeVisible()

    await page.getByRole('button', { name: 'Record payment' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.locator('[name=amount]').fill('2116.00')
    await dialog.locator('[name=method]').selectOption('Cash')
    await dialog.getByRole('button', { name: 'Record payment' }).click()
    await expect(dialog).toContainText('Payment recorded')
    await dialog.getByRole('button', { name: 'Done' }).click()

    // Persistence: reload, and the server says paid.
    await page.reload()
    await expectSettled(page)

    // And a session that never saw the payment happen agrees.
    const invoiceUrl = page.url()
    const fresh = await freshEnglishPage(browser, baseURL!)
    try {
      await signIn(fresh.page)
      await fresh.page.goto(invoiceUrl)
      await expectSettled(fresh.page)
    } finally {
      await fresh.context.close()
    }
  })
})
