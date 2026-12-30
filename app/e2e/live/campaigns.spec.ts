/** Campaigns on a real server (BOARD-030). Where the server has a way to send
 *  messages, a campaign is scheduled for a customer who agreed and cancelled
 *  before it goes; where it has none, as in the default test stack, the page
 *  says so and offers no send. The sending itself is proved in
 *  `server/tests/campaign-sends.test.ts`. */
import { axe } from './axe'
import { apiToken, expect, test, uniq } from './fixtures'

test('a campaign is scheduled only for customers who agreed, and can be cancelled', async ({ page, request, signIn }, info) => {
  test.setTimeout(120_000)
  const stamp = uniq(info)
  const auth = { authorization: `Bearer ${await apiToken(request)}` }
  /* Only the customer can agree to offers, from their own app. */
  const customer = { authorization: `Bearer ${await apiToken(request, 'ahmed@example.sa')}` }
  const decide = async (granted: boolean) => {
    const res = await request.post('/api/v1/customer-app/notification-preferences/marketing-consent', {
      headers: customer,
      data: { channel: 'sms', granted, locale: 'en' },
    })
    expect(res.status(), await res.text()).toBeLessThan(300)
  }
  await decide(true)

  const read = await request.get('/api/v1/crm/campaign-overview', { headers: auth })
  const { channels } = (await read.json()) as { channels: string[] }

  await signIn(page)
  await page.goto('/campaigns')
  const composer = page.getByRole('region', { name: 'New campaign' })
  const schedule = composer.getByRole('button', { name: 'Schedule campaign' })
  await expect(composer.getByText('Matching')).toBeVisible()
  await expect(page.getByRole('switch')).toHaveCount(3)
  await composer.getByRole('button', { name: /^Due for service/ }).click()
  await composer.getByRole('button', { name: /^No A\/C service this year/ }).click()
  await composer.getByRole('textbox', { name: 'Campaign name' }).fill(`A/C offer ${stamp}`)
  await composer.getByRole('textbox', { name: 'Message' }).fill('Hello {{customer.name}}, your A/C check is half price at {{org.name}}.')
  expect(await axe(page)).toEqual([])

  if (!channels.includes('sms')) {
    await expect(page.getByText('Messages are not set up for this workshop, so no campaign can be sent yet.').first()).toBeVisible()
    await expect(schedule).toHaveAttribute('aria-disabled', 'true')
    await decide(false)
    return
  }

  /* This customer agreed to SMS, not to WhatsApp. */
  await composer.getByRole('button', { name: 'SMS', exact: true }).click()
  await expect(schedule).toHaveAttribute('aria-disabled', 'false')
  await schedule.click()
  await expect(composer.getByText(/Campaign scheduled for \d+ customers · Sunday/)).toBeVisible()
  const row = page.getByRole('region', { name: 'Scheduled and sent' }).getByRole('listitem').filter({ hasText: stamp })
  await expect(row).toContainText('Scheduled')
  expect(await axe(page)).toEqual([])
  await row.getByRole('button', { name: 'Cancel campaign' }).click()
  await expect(row).toContainText('Cancelled')

  /* And what was saved is what a new visit reads. */
  const toggle = page.getByRole('switch', { name: 'Win back inactive customers' })
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await page.reload()
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await expect(row).toContainText('Cancelled')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'false')

  /* Someone who takes the agreement back is not counted any more. */
  const agreed = composer.getByText('Agreed to offers', { exact: true }).locator('xpath=..')
  const choose = async () => {
    await composer.getByRole('button', { name: /^Due for service/ }).click()
    await composer.getByRole('button', { name: /^No A\/C service this year/ }).click()
    await composer.getByRole('button', { name: 'SMS', exact: true }).click()
  }
  await choose()
  await expect(agreed).toContainText('1')
  await decide(false)
  await page.reload()
  await choose()
  await expect(agreed).toContainText('0')
  await expect(schedule).toHaveAttribute('aria-disabled', 'true')
})
