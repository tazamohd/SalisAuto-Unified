/** The vehicle profile on a real server (BOARD-014): record a car's specs, set
 *  a reminder for work its owner declined, press the message buttons on a paper
 *  that is about to end, open a job card, and hand the car to a new owner. */
import { axe } from './axe'
import { apiCreateCustomer, apiCreateEstimate, apiSendEstimate, apiToken, expect, test, uniq, uniquePhone } from './fixtures'
import { E2E_LOGIN } from './e2e-org'

test('staff run a car’s page: specs, a reminder, a paper, a job card and a new owner', async ({
  page,
  request,
  signIn,
}, info) => {
  test.setTimeout(150_000)
  const stamp = uniq(info)
  const plate = `VRR ${String(1000 + (Date.now() % 9000))}`
  const names = [`Seller ${stamp}`, `Buyer ${stamp}`] as const
  const token = await apiToken(request, E2E_LOGIN.owner)
  const auth = { authorization: `Bearer ${token}` }
  const post = async (path: string, data: unknown) => {
    const response = await request.post(`/api/v1${path}`, { headers: auth, data })
    expect(response.status(), await response.text()).toBeLessThan(300)
    return (await response.json()) as { _id: string }
  }
  const seller = await apiCreateCustomer(request, token, { name: names[0], phone: uniquePhone(stamp) })
  const buyer = await apiCreateCustomer(request, token, { name: names[1], phone: uniquePhone(`${Number(stamp) + 1}`) })
  const makeModel = 'Toyota Camry 2023'
  const vehicle = await post('/vehicles', { plate, makeModel, mileageKm: 48_200, customerId: seller._id, ownerName: names[0] })
  await post('/vehicle-documents', {
    vehicleId: vehicle._id,
    kind: 'insurance',
    expiresOn: new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10),
  })
  const estimate = await apiCreateEstimate(request, token, { customerId: seller._id, customerName: names[0], vehicleLabel: makeModel })
  await apiSendEstimate(request, token, estimate._id)
  const lines = await request.get(`/api/v1/estimates/${estimate._id}/lines`, { headers: auth })
  const line = ((await lines.json()) as { rows: { id: string; description: string }[] }).rows[0]!
  await post(`/estimates/${estimate._id}/lines/${line.id}/decline`, { reasonCategory: 'cost', safetySeverity: 'attention' })

  await signIn(page, E2E_LOGIN.owner)
  const main = page.locator('main')
  const dialog = page.getByRole('dialog')
  const open = async () => {
    await page.goto(`/vehicle-detail?id=${vehicle._id}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(makeModel)
  }

  await open()
  await main.getByRole('button', { name: 'Edit', exact: true }).first().click()
  await dialog.getByLabel('Engine', { exact: true }).fill('2.5L 4-cyl')
  await dialog.getByLabel('Tyre size').fill('235/45R18')
  await dialog.getByRole('button', { name: 'Save Changes' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(main.getByText('2.5L 4-cyl')).toBeVisible()

  await main.getByRole('button', { name: /^Set reminder/ }).click()
  await expect(dialog.getByLabel('At mileage')).toHaveValue('49200')
  await dialog.getByRole('button', { name: 'Set reminder' }).click()
  await expect(main.getByText(/^Reminder at 49,200 km or on /)).toBeVisible()

  /* No provider is connected here, so the press is refused and nothing is
   * recorded as sent. The WhatsApp link carries the message; it is not opened. */
  await expect(main.getByRole('link', { name: 'WhatsApp: Insurance' })).toHaveAttribute(
    'href',
    new RegExp(`^https://wa\\.me/9665\\d{8}\\?text=.*${plate.split(' ')[1]}`),
  )
  await main.getByRole('button', { name: 'Text customer: Insurance' }).click()
  await expect(page.getByText('Text not sent')).toBeVisible()

  await main.getByRole('button', { name: /New job card/ }).click()
  await expect(dialog.locator('input[name="customerName"]')).toHaveValue(names[0])
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toHaveCount(0)

  await main.getByRole('button', { name: 'Transfer owner' }).click()
  await dialog.getByRole('button', { name: 'Search customers' }).click()
  await dialog.getByRole('textbox', { name: 'Search...' }).fill(names[1])
  await dialog.locator('button[role="option"]').filter({ hasText: names[1] }).click()
  expect(await axe(page)).toEqual([])
  await dialog.getByRole('button', { name: 'Transfer owner' }).click()
  await expect(page.getByText('Owner changed')).toBeVisible()

  await open()
  await expect(main.getByRole('link', { name: names[1] }).first()).toBeVisible()
  await expect(main.getByText(/^Customer texted/)).toHaveCount(0)
  expect(await axe(page)).toEqual([])
  const saved = await request.get(`/api/v1/vehicles/${vehicle._id}`, { headers: auth })
  expect(await saved.json()).toMatchObject({ customerId: buyer._id, engine: '2.5L 4-cyl', tyreSize: '235/45R18' })
  const roles = await request.get(`/api/v1/vehicle-parties?filter[vehicleId]=${vehicle._id}`, { headers: auth })
  const owners = ((await roles.json()) as { rows: { partyId: string; active: boolean }[] }).rows
  expect(owners.map((row) => [row.partyId, row.active]).sort()).toEqual([[seller._id, false], [buyer._id, true]].sort())
})
