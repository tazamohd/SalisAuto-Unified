/** A customer books their own visit (`/customer-portal/booking`) against the
 *  real API: the days, times and prices come from the workshop's records, the
 *  workshop then holds the request, and the time is full for the next reader. */
import AxeBuilder from '@axe-core/playwright'
import { OWNER, apiToken, expect, test } from './fixtures'
import { signInTo } from './e2e-org'
import { expectTabsClearOfActionBar } from '../portal-action-bar'

const CUSTOMER = 'ahmed@example.sa'

const axe = async (page: import('@playwright/test').Page) => {
  /* A choice fades to its picked colour. Read the colours it settles on, not
   * a frame half way there. */
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished),
    ),
  )
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)
}

test('a customer books two services and the time is then taken', async ({ page, request }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await signInTo(page, CUSTOMER, /\/customer/)
  await page.goto('/customer-portal/booking')
  const main = page.getByRole('main')

  await main.getByRole('radiogroup', { name: 'Select Vehicle' }).getByRole('radio').first().click()
  const services = main.getByRole('group', { name: 'Select Service' }).getByRole('checkbox')
  await services.nth(0).click()
  await services.nth(1).click()

  /* Two days on, so the hour the suite runs at cannot make a time "passed". */
  const days = main.getByRole('radiogroup', { name: 'Date', exact: true }).locator('[role="radio"][aria-disabled="false"]')
  await days.nth(2).click()
  const times = main.getByRole('radiogroup', { name: 'Select Time' })
  const free = times.locator('[role="radio"][aria-disabled="false"]').first()
  const label = (await free.textContent())!.trim()
  await free.click()
  await main.getByLabel('Note for the workshop (optional)').fill('A noise when braking')
  expect(await axe(page)).toEqual([])
  await expectTabsClearOfActionBar(page)
  await page.screenshot({ path: test.info().outputPath('booking.png'), fullPage: true })

  const posted = page.waitForResponse((r) => r.url().endsWith('/customer-app/bookings') && r.request().method() === 'POST')
  await main.getByRole('button', { name: /Confirm Booking/ }).click()
  const response = await posted
  expect(response.status()).toBe(201)
  const booking = (await response.json()) as { id: string; number: string }
  await expect(main.getByRole('heading', { name: 'Booking request sent' })).toBeFocused()
  await expect(main.getByText(booking.number, { exact: true })).toBeVisible()
  expect(await axe(page)).toEqual([])

  await main.getByRole('button', { name: 'Book another' }).click()
  await days.nth(2).click()
  await expect(times.getByRole('radio', { name: `${label} · Fully booked`, exact: true })).toHaveAttribute('aria-disabled', 'true')

  /* The other customer screen with an action bar. */
  await page.goto('/customer-portal/vehicles')
  await expectTabsClearOfActionBar(page)

  /* The workshop's own list holds it, waiting to be confirmed. */
  const row = await request.get(`/api/v1/appointments/${booking.id}`, {
    headers: { authorization: `Bearer ${await apiToken(request, OWNER)}` },
  })
  expect(row.status()).toBe(200)
  expect(await row.json()).toMatchObject({ status: 'awaiting', number: booking.number })
})

test('a booking whose answer is lost is found again, not made twice', async ({ page, request }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await signInTo(page, CUSTOMER, /\/customer/)
  await page.goto('/customer-portal/booking')
  const main = page.getByRole('main')
  await main.getByRole('radiogroup', { name: 'Select Vehicle' }).getByRole('radio').first().click()
  await main.getByRole('group', { name: 'Select Service' }).getByRole('checkbox').first().click()
  await main.getByRole('radiogroup', { name: 'Date', exact: true }).locator('[role="radio"][aria-disabled="false"]').nth(3).click()
  await main.getByRole('radiogroup', { name: 'Select Time' }).locator('[role="radio"][aria-disabled="false"]').first().click()

  /* The server saves the first request; the phone never hears back. */
  let saved: { id: string; number: string } | undefined
  await page.route('**/customer-app/bookings', async (route) => {
    if (saved) return route.continue()
    saved = (await (await route.fetch()).json()) as { id: string; number: string }
    await route.abort()
  })
  const confirm = main.getByRole('button', { name: /Confirm Booking/ })
  await confirm.click()
  await expect(main.getByText('The server could not be reached.').first()).toBeVisible()
  await confirm.click()
  await expect(main.getByText(saved!.number, { exact: true })).toBeVisible()

  const list = await request.get('/api/v1/appointments?pageSize=100', {
    headers: { authorization: `Bearer ${await apiToken(request, CUSTOMER)}` },
  })
  const { rows } = (await list.json()) as { rows: { number: string }[] }
  const made = rows.filter((row) => row.number > saved!.number)
  expect(made).toEqual([])
})
