/** SAL-12 — the customer approval page with no estimate behind its link,
 *  against the real API and PostgreSQL.
 *
 *  A link with no id, and a link whose id the server does not have, both get
 *  the one missing-link state: no customer, no vehicle, no work, no total and
 *  nothing to approve. A real link still shows the server's own lines and
 *  total. */
import type { Page } from '@playwright/test'
import { apiCreateCustomer, apiCreateEstimate, apiToken, expect, test, uniq, uniquePhone } from './fixtures'

const expectOnlyMissingLink = async (page: Page, label: string) => {
  const main = page.getByRole('main')
  await expect(main.getByText('No estimate attached'), label).toBeVisible()
  await expect(main, label).not.toContainText(/What we found|Authorise the work|Total due|SAR/)
  await expect(main.getByRole('button', { name: /code|sign|approve|link/i }), label).toHaveCount(0)
}

test('SAL-12-live-link-without-an-estimate-shows-only-the-missing-link-state', async ({ page, signIn }) => {
  await signIn(page)
  await page.goto('/customer-approval')
  await expectOnlyMissingLink(page, 'no id')

  /* An unknown code, an unknown record id, a blank, characters no code holds,
   * and dots, which a URL can read as a path. */
  for (const id of ['EST-DOES-NOT-EXIST', '01ARZ3NDEKTSV4RRFFQ69G5FAV', ' ', "' or 1=1 --", 'a/b', '.', '..']) {
    await page.goto(`/customer-approval?estimate=${encodeURIComponent(id)}`)
    await expectOnlyMissingLink(page, `id "${id}"`)
  }
})

test('SAL-12-live-valid-link-shows-the-servers-lines-and-total', async ({ page, signIn }, testInfo) => {
  const stamp = uniq(testInfo)
  const customerName = `Live SAL-12 ${stamp}`
  const token = await apiToken(page.request)
  const customer = await apiCreateCustomer(page.request, token, { name: customerName, phone: uniquePhone(stamp) })
  const estimate = await apiCreateEstimate(page.request, token, {
    customerId: customer._id,
    customerName,
    vehicleLabel: 'Toyota Camry 2024',
  })

  await signIn(page)
  /* By code and by record id: both kinds of link are sent out. */
  for (const id of [estimate.id, estimate._id]) {
    await page.goto(`/customer-approval?estimate=${encodeURIComponent(id)}`)
    const main = page.getByRole('main')
    await expect(main).toContainText(customerName)
    for (const text of [estimate.id, 'Front brake pads', '200.00', 'Fitting', '100.00', '300.00', '45.00', '345.00']) {
      await expect(main, text).toContainText(text)
    }
    await expect(main.getByText('No estimate attached')).toHaveCount(0)
  }
})
