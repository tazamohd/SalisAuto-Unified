/** Live lane (FIX-013): what a new workshop types into the setup wizard is
 *  what the server kept.
 *
 *  A new workshop registers through the form, so it starts with a branch
 *  called Main Branch, no city, and the five starter bays. The wizard is walked, then opened again from a
 *  fresh page load: every value on the second visit came from the server. The
 *  second walk changes nothing, so the bay count must not grow.
 */
import { expect, test, uniq, uniquePhone } from './fixtures'

test.describe('Live API — workshop setup', () => {
  test('a new workshop’s city, branch, bays and hours are stored, once', async ({ page }, testInfo) => {
    const stamp = uniq(testInfo)
    const password = `Setup-${stamp}-Aa`
    await page.goto('/register')
    await page.locator('#reg-org').fill(`E2E Setup ${stamp}`)
    await page.locator('#reg-name').fill('E2E Setup Owner')
    await page.locator('#reg-email').fill(`e2e-setup-${stamp}@example.com`)
    await page.locator('#reg-phone').fill(uniquePhone(stamp))
    await page.locator('#reg-pw').fill(password)
    await page.locator('#reg-confirm').fill(password)
    await page.getByRole('checkbox').check()
    await page.locator('button[type="submit"]').click()
    await expect(page).toHaveURL(/\/dashboard/)

    const next = page.getByRole('button', { name: 'Continue', exact: true })
    const heading = page.getByRole('heading', { level: 1 })
    await page.goto('/onboarding')
    await expect(page.locator('#ob-name-en')).toHaveValue(`E2E Setup ${stamp}`)
    await page.locator('#ob-city').selectOption('Jeddah')
    await next.click()
    await expect(heading).toHaveText('Branch and bays')
    await page.locator('#ob-branch').fill('Al Rawdah')
    await expect(page.locator('#ob-bays')).toHaveText('5')
    await expect(page.getByRole('button', { name: 'Fewer bays' })).toBeDisabled()
    await page.getByRole('button', { name: 'More bays' }).click()
    await page.locator('#ob-opens').fill('09:30')
    await next.click()
    await expect(heading).toHaveText('Invite your team')

    await page.goto('/onboarding')
    await expect(page.locator('#ob-city')).toHaveValue('Jeddah')
    await next.click()
    await expect(page.locator('#ob-branch')).toHaveValue('Al Rawdah')
    await expect(page.locator('#ob-bays')).toHaveText('6')
    await expect(page.locator('#ob-opens')).toHaveValue('09:30')
    await next.click()
    await page.getByRole('button', { name: 'Skip', exact: true }).click()
    /* Only the skipped team step stored nothing. */
    for (const row of ['City', 'Branch and bays', 'Working hours']) {
      await expect(page.getByRole('main').getByRole('listitem').filter({ hasText: row })).toContainText('Saved')
    }
    await expect(page.getByText('Not stored')).toHaveCount(1)
    await expect(page.getByText('Not submitted yet')).toBeVisible()

    await page.goto('/service-bay-dashboard')
    await expect(page.getByText('Bay 6').first()).toBeVisible()
    await expect(page.getByText('Bay 7')).toHaveCount(0)

    await page.goto('/onboarding')
    await next.click()
    await next.click()
    await page.getByRole('button', { name: 'Skip', exact: true }).click()
    await page.getByRole('link', { name: 'Complete the registration in Settings' }).click()
    await expect(page).toHaveURL(/\/settings/)
    await expect(page.getByText('Authorized representative').first()).toBeVisible()
  })
})
