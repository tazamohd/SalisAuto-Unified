/** New customer & vehicle on a real server (BOARD-048): the front desk registers
 *  a company with its VAT number and its car, checks the car in from the same
 *  page, and is stopped before saving anything when the number or the plate is
 *  already on file. */
import { axe } from './axe'
import { apiToken, expect, test, uniq, uniquePhone } from './fixtures'

test('a company and its car are registered and checked in, and neither is registered twice', async ({ page, request, signIn }, info) => {
  test.setTimeout(150_000)
  const stamp = uniq(info)
  const name = `Company ${stamp}`
  const phone = uniquePhone(stamp)
  const national = phone.replace(/\D/g, '').slice(-9)
  const digits = String(1000 + (Date.now() % 9000))
  const auth = { authorization: `Bearer ${await apiToken(request)}` }
  const get = async (path: string) => (await request.get(`/api/v1${path}`, { headers: auth })).json()
  const main = page.locator('main')
  const mobile = main.locator('input[inputmode="numeric"]').first()

  await signIn(page, 'frontdesk@salisauto.sa')
  await page.goto('/customers/new')
  await main.getByRole('radio', { name: 'Company' }).click()
  await main.getByLabel('Full name').fill(name)
  await mobile.fill(national)
  await main.getByLabel('Company VAT number').fill('300000000000003')
  await main.getByLabel('Plate letters').fill('NLV')
  await main.getByLabel('Plate digits').fill(digits)
  await main.getByLabel('Make & Model').fill('hyundai tucson')
  await main.getByLabel('Model year').fill('2021')
  await expect(main.getByText('No customer you can see has this number. A new profile will be created.')).toBeVisible()
  expect(await axe(page)).toEqual([])
  await main.getByRole('button', { name: 'Save customer and vehicle' }).click()
  await expect(main.getByText('Customer created')).toBeVisible()
  await expect(main.getByText('Hyundai Tucson 2021')).toBeVisible()
  expect(await axe(page)).toEqual([])

  /* The VAT number is where invoices look for it, and the car has its brand. */
  const customer = (await get(`/customers?q=${encodeURIComponent(name)}`)).rows[0]
  const partner = await get(`/partners/${customer.partnerId}`)
  expect(partner.vatNumber).toBe('300000000000003')
  const vehicle = (await get(`/vehicles?filter[customerId]=${customer._id}`)).rows[0]
  expect(vehicle).toMatchObject({ plate: `NLV ${digits}`, vehicleBrand: 'Hyundai', vehicleSeries: 'Tucson', vehicleYear: 2021 })

  /* Checked in from here, for this customer and this car. */
  await main.getByRole('button', { name: 'Check in now' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.locator('[name=odometerKm]').fill('42000')
  await dialog.getByRole('button', { name: 'New Job Card' }).last().click()
  await expect(page).toHaveURL(/job-card-detail/)
  const job = (await get(`/jobs?q=${encodeURIComponent(name)}`)).rows[0]
  expect(job).toMatchObject({ customerId: customer._id, vehicleId: vehicle._id })

  /* The next person at the counter gives the same number and the same plate. */
  await page.goto('/customers/new')
  await mobile.fill(`0${national}`)
  const alert = main.getByRole('alert')
  await expect(alert.getByRole('link')).toContainText(`NLV ${digits}`)
  await expect(alert.getByRole('link')).toContainText('Visits: 1')
  expect(await axe(page)).toEqual([])
  await alert.getByRole('radio', { name: /Same person/ }).click()
  await main.getByLabel('Plate letters').fill('NLV')
  await main.getByLabel('Plate digits').fill(digits)
  await expect(main.getByText('A vehicle with this plate is already registered')).toBeVisible()
  await expect(main.getByRole('button', { name: 'Add to profile' })).toBeDisabled()
})
