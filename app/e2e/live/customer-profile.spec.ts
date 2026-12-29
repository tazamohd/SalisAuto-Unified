/** The customer profile on a real server (BOARD-012): a car added from the
 *  profile belongs to that customer, a job card opened from it is linked to
 *  them, a service that has come due is suggested, and a staff note is kept. */
import { axe } from './axe'
import { apiToken, expect, test, uniq, uniquePhone } from './fixtures'

test('a car and a job card started from the profile are that customer’s, and a due service is suggested', async ({
  page,
  request,
  signIn,
}, info) => {
  test.setTimeout(120_000)
  const stamp = uniq(info)
  const name = `Profile ${stamp}`
  const plate = `KTR ${String(1000 + (Date.now() % 9000))}`
  const auth = { authorization: `Bearer ${await apiToken(request)}`, 'content-type': 'application/json' }
  const created = await request.post('/api/v1/customers', {
    headers: auth,
    data: { name, phone: uniquePhone(stamp), type: 'individual' },
  })
  expect(created.status(), await created.text()).toBe(201)
  const customerId = ((await created.json()) as { _id: string })._id

  await signIn(page)
  const main = page.locator('main')
  await page.goto(`/customer-detail?id=${customerId}`)
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  await expect(main.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', /^https:\/\/wa\.me\/9665\d{8}$/)

  await main.getByRole('button', { name: /Add vehicle/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/^Plate/).fill(plate)
  await dialog.getByLabel(/Make & Model/).fill('Toyota Camry 2022')
  await dialog.getByLabel(/Mileage/).fill('48200')
  await dialog.getByRole('button', { name: 'Add Vehicle' }).last().click()
  await expect(dialog).toBeHidden()
  await expect(main.getByText(plate)).toBeVisible()

  const cars = await request.get(`/api/v1/vehicles?filter[customerId]=${customerId}`, { headers: auth })
  const vehicleId = ((await cars.json()) as { rows: { _id: string }[] }).rows[0]!._id
  const reminder = await request.post('/api/v1/service-reminders', {
    headers: auth,
    data: { vehicleId, serviceType: 'Oil change', dueKm: 48_000 },
  })
  expect(reminder.status(), await reminder.text()).toBe(201)

  await page.reload()
  await expect(main.getByText('Suggestion only')).toBeVisible()
  await expect(main.getByRole('heading', { name: /Service due: Toyota Camry 2022/ })).toBeVisible()
  await expect(main.getByText('48,000 km')).toBeVisible()
  expect(await axe(page)).toEqual([])

  /* A note for the team, still there after a reload. */
  await expect(main.getByText('No channel chosen')).toBeVisible()
  await main.getByRole('tab', { name: 'Notes' }).click()
  await main.getByRole('textbox', { name: 'New note' }).fill('Prefers a call after 4')
  await main.getByRole('button', { name: 'Add note' }).click()
  await expect(main.getByRole('listitem').filter({ hasText: 'Prefers a call after 4' })).toBeVisible()
  expect(await axe(page)).toEqual([])
  await page.reload()
  await main.getByRole('tab', { name: 'Notes' }).click()
  await expect(main.getByText('Prefers a call after 4')).toBeVisible()

  await main.getByRole('button', { name: /New job card/ }).click()
  await expect(dialog.getByLabel(/^Customer/).first()).toHaveValue(name)
  await dialog.locator('select[name=vehicleBrand]').selectOption('toyota')
  await dialog.locator('[name=vehicleSeries]').fill('Camry')
  await dialog.locator('select[name=vehicleYear]').selectOption('2022')
  await dialog.locator('[name=odometerKm]').fill('48200')
  await dialog.locator('[name=odometerKm]').press('Enter')
  await page.waitForURL(/\/job-card-detail\?id=/)

  const jobs = await request.get(`/api/v1/jobs?q=${encodeURIComponent(name)}`, { headers: auth })
  const { rows } = (await jobs.json()) as { rows: { customerId: string; vehicleId: string }[] }
  expect(rows).toMatchObject([{ customerId, vehicleId }])

  /* The visit and the car in the shop, back on the profile. */
  await page.goto(`/customer-detail?id=${customerId}`)
  await expect(main.getByRole('region', { name: 'Summary' })).toContainText('1')
  await expect(main.getByText('In shop')).toBeVisible()
})
