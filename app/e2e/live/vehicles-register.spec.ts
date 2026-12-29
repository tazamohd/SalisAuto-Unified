/** The Vehicles list on a real server (BOARD-013): a car already on file whose
 *  row follows what happens to it: into the shop, held for parts, an insurance
 *  about to end. */
import { axe } from './axe'
import { apiToken, expect, test, uniq, uniquePhone } from './fixtures'

test('a car in the shop, waiting for parts and short of a paper is found by each view', async ({
  page,
  request,
  signIn,
}, info) => {
  test.setTimeout(120_000)
  const plate = `VLV ${String(1000 + (Date.now() % 9000))}`
  const auth = { authorization: `Bearer ${await apiToken(request)}`, 'content-type': 'application/json' }
  const post = async (path: string, data: unknown) => {
    const response = await request.post(`/api/v1${path}`, { headers: auth, data })
    expect(response.status(), await response.text()).toBeLessThan(300)
    return (await response.json()) as { _id: string }
  }
  const stamp = uniq(info)
  const owner = await post('/customers', { name: `Register ${stamp}`, phone: uniquePhone(stamp) })
  const vehicle = await post('/vehicles', { plate, customerId: owner._id, makeModel: 'Nissan Patrol', mileageKm: 102_450 })
  const main = page.locator('main')
  const row = page.getByRole('row', { name: new RegExp(plate) })
  await signIn(page)

  await page.goto('/vehicles')
  await main.getByRole('searchbox').fill(plate.replace(' ', ''))
  await expect(row).toContainText('Nissan Patrol')
  await expect(row).not.toContainText('In shop')

  const job = await post('/jobs', {
    customerName: `Register ${stamp}`,
    vehicleId: vehicle._id,
    vehicleLabel: 'Nissan Patrol',
    service: 'maintenance',
  })
  await post(`/jobs/${job._id}/holds`, { reason: 'parts' })
  await post('/vehicle-documents', {
    vehicleId: vehicle._id,
    kind: 'insurance',
    expiresOn: new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10),
  })

  /* The figure opens the view it counts, and the view is in the address. */
  await page.goto('/vehicles')
  await main.getByRole('link', { name: /Docs expiring/ }).click()
  await expect(page).toHaveURL(/view=papers/)
  await page.reload()
  await expect(page.getByRole('radio', { name: /^Docs expiring/ })).toBeChecked()
  await main.getByRole('searchbox').fill(plate)
  for (const tag of ['In shop', 'Waiting for parts', 'Insurance ending', 'Today']) await expect(row).toContainText(tag)
  await page.getByRole('radio', { name: /^In shop/ }).click()
  await expect(row).toBeVisible()
  await page.getByRole('radio', { name: /^Inactive/ }).click()
  await expect(row).toHaveCount(0)
  await page.getByRole('radio', { name: /^All/ }).click()
  await expect(row).toBeVisible()
  expect(await axe(page)).toEqual([])
})
