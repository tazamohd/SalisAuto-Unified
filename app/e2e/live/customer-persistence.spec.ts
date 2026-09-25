/** Live lane: a customer created through the UI is on the server.
 *
 *  The mock lane's customer specs pass against an in-memory fixture that
 *  forgets everything on reload. Here the same form posts to the real API, and
 *  the proof is read back twice: after a reload (the list refetches), and from
 *  a brand-new browser context that signs in from scratch — react-query's cache
 *  is memory-only and there is no offline outbox, so nothing but the server can
 *  put the row on that second screen. */
import { expect, freshEnglishPage, test, uniq, uniquePhone } from './fixtures'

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
    await expect(page.getByRole('table')).toContainText(name)

    // Persistence: a reload drops every in-memory copy and refetches.
    await page.reload()
    await expect(page.getByRole('table')).toContainText(name)

    // A second session shares nothing with the first but the server.
    const fresh = await freshEnglishPage(browser, baseURL!)
    try {
      await signIn(fresh.page)
      await fresh.page.goto('/customers')
      await expect(fresh.page.getByRole('table')).toContainText(name)
    } finally {
      await fresh.context.close()
    }
  })
})
