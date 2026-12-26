/** The owner prices a service, and the next booking is quoted it
 *  (`/booking-services`, 0204). Ends by taking the service off the list, so a
 *  second run starts from the same list. */
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './fixtures'
import { E2E_LOGIN, e2eToken } from './e2e-org'

const axe = async (page: import('@playwright/test').Page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)
}

test('a service added and priced in settings is offered, with its price, at booking', async ({ page, request, signIn }) => {
  test.setTimeout(120_000)
  const name = `Polish ${Date.now()}`
  await signIn(page, E2E_LOGIN.owner)
  await page.goto('/settings')
  const main = page.getByRole('main')
  await main.getByRole('link', { name: /Services & prices/ }).click()
  await expect(main.getByRole('list', { name: 'Services' })).toBeVisible()
  expect(await axe(page)).toEqual([])

  await main.getByRole('button', { name: 'Add service' }).first().click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Name in English/).fill(name)
  await dialog.getByLabel(/^Name in Arabic/).fill('تلميع')
  await dialog.getByLabel(/^Time it takes/).fill('75')
  await dialog.getByLabel(/^Price before VAT/).fill('320.25')
  expect(await axe(page)).toEqual([])
  await dialog.getByRole('button', { name: 'Save' }).first().click()
  const item = main.getByRole('listitem').filter({ hasText: name })
  await expect(item).toContainText('320.25 SAR')

  await page.goto('/book-appointment')
  await main.getByRole('checkbox', { name: new RegExp(`^${name}`) }).click()
  await expect(main.getByLabel(/^Duration/)).toHaveValue('75')
  await expect(main.getByRole('complementary', { name: 'Summary' })).toContainText('from 320.25 SAR')

  /* The front desk books from the list and may not change it. */
  const desk = { authorization: `Bearer ${await e2eToken(request, 'frontdesk')}` }
  expect((await request.post('/api/v1/service-catalog', { headers: desk, data: { label: 'Mine' } })).status()).toBe(403)

  await page.goto('/booking-services')
  await item.getByRole('button', { name: /^Take off the list/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Take off the list' }).click()
  await expect(item).toHaveCount(0)
})
