import { DEMO_PASSWORD } from '../../../packages/contract/src/demo'
import { expect, freshEnglishPage, test } from './fixtures'

/** The accountant's route from a delivered job card to its invoice.
 *
 *  Two things this lane found, both about the card the workshop flow lands
 *  on:
 *
 *  - The card names the technician working on it. The technician roster is a
 *    module of its own and the accountant holds no grant on it, so a card
 *    that resolved the name in the browser showed the accountant "no
 *    technician assigned yet" for a card that plainly had one.
 *  - The card carries the way off its "not invoiced yet" empty state. The
 *    accountant bills the card, and the action existed only on another
 *    screen the accountant had to find first.
 *
 *  The card this reads is the one the live journey leaves behind: a job card
 *  that reached `delivery` with an approved estimate. */
const JOB_CODE = process.env.JOURNEY_JOB_CODE ?? ''
const ACCOUNTANT = 'finance@salisauto.sa'

test('the accountant sees who is on the card and can raise its invoice', async ({ browser, baseURL }) => {
  test.skip(!JOB_CODE, 'no delivered job card to read')

  const { context, page } = await freshEnglishPage(browser, baseURL!)
  try {
    await page.goto('/login')
    await page.locator('#email').fill(ACCOUNTANT)
    await page.locator('#pw').fill(DEMO_PASSWORD)
    await page.getByRole('button', { name: 'Sign In', exact: true }).click()
    await expect(page).toHaveURL(/\/dashboard/)

    await page.goto(`/job-card-detail?id=${encodeURIComponent(JOB_CODE)}`)
    await expect(page.getByRole('heading', { level: 1, name: JOB_CODE })).toBeVisible()

    /* The card names its technician, even though this role may not read the
     * technician roster. */
    await expect(page.getByText('Saeed Al-Zahrani').first()).toBeVisible()
    await expect(page.getByText('No technician assigned yet')).toHaveCount(0)

    /* And it offers the way off the empty state. */
    await page.getByRole('button', { name: 'Create invoice' }).click()
    await expect(page).toHaveURL(new RegExp(`/invoice-create\\?job=${JOB_CODE}`))
    await expect(page.getByText('Lines pulled from the approved estimate')).toBeVisible()
  } finally {
    await context.close()
  }
})
