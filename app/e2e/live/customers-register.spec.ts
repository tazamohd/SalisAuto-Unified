/** The Customers list on a real server (BOARD-011): a customer and their car
 *  added from the list, found again by plate, and the row following what then
 *  happens to them: a car in the shop, an invoice left unpaid. */
import { axe } from './axe'
import { apiToken, expect, test, uniq, uniquePhone } from './fixtures'

test('a customer added with their car is found by plate, and the list says they are in the shop and owe', async ({
  page,
  request,
  signIn,
}, info) => {
  test.setTimeout(120_000)
  const stamp = uniq(info)
  const name = `Register ${stamp}`
  const digits = String(1000 + (Date.now() % 9000))
  const search = page.locator('main').getByRole('searchbox')
  await signIn(page)

  await page.goto('/customers')
  await page.locator('main').getByRole('link', { name: 'New customer & vehicle' }).click()
  await expect(page).toHaveURL(/\/customers\/new$/)
  await page.getByLabel(/^Full name/).fill(name)
  await page.locator('input[inputmode="numeric"]').first().fill(uniquePhone(stamp).replace(/^\+966/, ''))
  await page.getByLabel('Plate letters').fill('KTR')
  await page.getByLabel('Plate digits').fill(digits)
  await page.getByLabel(/Make & Model/).fill('Toyota Camry')
  await page.getByRole('button', { name: 'Save customer and vehicle' }).click()
  await expect(page.getByRole('heading', { name: 'Customer created' })).toBeVisible()

  /* Found by the plate, typed without the space it is stored with. */
  await page.goto('/customers')
  await search.fill(`KTR${digits}`)
  const row = page.getByRole('row', { name: new RegExp(name) })
  await expect(row).toContainText(`Toyota Camry · KTR ${digits}`)
  await expect(row).not.toContainText('In shop')

  /* The same person's car comes in, and an invoice is issued to them. */
  const auth = { authorization: `Bearer ${await apiToken(request)}`, 'content-type': 'application/json' }
  const found = await request.get(`/api/v1/customer-register?q=${encodeURIComponent(name)}`, { headers: auth })
  const customerId = ((await found.json()) as { rows: { _id: string }[] }).rows[0]!._id
  const job = await request.post('/api/v1/jobs', {
    headers: auth,
    data: { customerId, customerName: name, vehiclePlate: `KTR ${digits}`, vehicleLabel: 'Toyota Camry', service: 'maintenance' },
  })
  expect(job.status(), await job.text()).toBe(201)
  const invoice = await request.post('/api/v1/invoices', {
    headers: auth,
    data: {
      customerId,
      customerName: name,
      dueDate: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
      lines: [{ description: 'Oil change', kind: 'part', qty: 1, unitPriceHalalas: 20_000 }],
    },
  })
  expect(invoice.status(), await invoice.text()).toBe(201)
  const invoiceId = ((await invoice.json()) as { _id: string })._id
  const issued = await request.post(`/api/v1/invoices/${invoiceId}/issue`, { headers: auth, data: {} })
  expect(issued.status(), await issued.text()).toBe(200)

  /* SAR 200 and 15% VAT. The view is in the address, so a reload keeps it. */
  await page.reload()
  await page.getByRole('radio', { name: /^Owing a balance/ }).click()
  await expect(page).toHaveURL(/view=balance/)
  await page.reload()
  await expect(page.getByRole('radio', { name: /^Owing a balance/ })).toBeChecked()
  await search.fill(name)
  await expect(row).toContainText('230.00')
  await expect(row).toContainText('In shop')
  await expect(row).toContainText('Today')
  expect(await axe(page)).toEqual([])
})
