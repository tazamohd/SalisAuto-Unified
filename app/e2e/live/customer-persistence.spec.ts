/** Live lane: a customer created through the UI is on the server.
 *
 *  The mock lane's customer specs pass against an in-memory fixture that
 *  forgets everything on reload. Here the same form posts to the real API, and
 *  the proof is read back twice: after a reload (the list refetches), and from
 *  a brand-new browser context that signs in from scratch — react-query's cache
 *  is memory-only and there is no offline outbox, so nothing but the server can
 *  put the row on that second screen.
 *
 *  After the reload the customer is found through the search box, not
 *  expected on the first page of the table: the registry is paged on the
 *  server (DEF-002), its default order is oldest first, and other live specs
 *  (deep-page.spec.ts creates 30 customers) grow the table past one page. So
 *  the read-back also exercises the server-side search. */
import type { Page } from '@playwright/test'
import { expect, freshEnglishPage, test, uniq, uniquePhone } from './fixtures'

/** The customer, found through the registry's server-side search. */
async function expectFound(page: Page, name: string) {
  await page.getByRole('main').getByRole('searchbox', { name: 'Search' }).fill(name)
  await expect(page.getByRole('table')).toContainText(name)
}

test.describe('Live API — customer persists', () => {
  test('create a customer, reload, and see it from a fresh session', async ({ page, signIn, browser, baseURL }, testInfo) => {
    const stamp = uniq(testInfo)
    const name = `Live Customer ${stamp}`

    await signIn(page)
    await page.goto('/customers')
    await page.getByRole('button', { name: /Add Customer/ }).click()

    const dialog = page.getByRole('dialog')
    await dialog.locator('input[name=name]').fill(name)
    await dialog.locator('input[name=phone]').fill(uniquePhone(stamp))
    await dialog.locator('input[name=email]').fill(`live.${stamp}@example.com`)
    // The form's sr-only Enter-submit button is aria-hidden, so this matches
    // the one visible footer button.
    await dialog.getByRole('button', { name: /Add Customer/ }).click()

    await expect(dialog).toBeHidden()
    await expectFound(page, name)

    // Persistence: a reload drops every in-memory copy and refetches.
    await page.reload()
    await expect(page.getByRole('table')).toBeVisible()
    await expectFound(page, name)

    // A second session shares nothing with the first but the server.
    const fresh = await freshEnglishPage(browser, baseURL!)
    try {
      await signIn(fresh.page)
      await fresh.page.goto('/customers')
      await expect(fresh.page.getByRole('table')).toBeVisible()
      await expectFound(fresh.page, name)
    } finally {
      await fresh.context.close()
    }
  })
})
