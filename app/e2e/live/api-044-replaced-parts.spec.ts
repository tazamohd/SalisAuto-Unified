/** API-044 — a replaced part recorded on a job card, against the real API and
 *  PostgreSQL: its photos, its closing, a claim against the supplier, and the
 *  history of the car it was fitted to. A second car of the same make belongs
 *  to a second customer of the same name, and has none of it. */
import type { APIRequestContext } from '@playwright/test'
import { axe } from './axe'
import { E2E_LOGIN } from './e2e-org'
import { apiToken, expect, test, uniq, uniquePhone } from './fixtures'

const PHOTO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)

async function post<T>(request: APIRequestContext, token: string, path: string, data: unknown): Promise<T> {
  const res = await request.post(`/api/v1/${path}`, { headers: { authorization: `Bearer ${token}` }, data })
  expect(res.ok(), `${path}: ${await res.text()}`).toBe(true)
  return (await res.json()) as T
}

test('API-044 — a replaced part is recorded, closed, claimed on, and stays with its own car', async ({
  page,
  request,
  signIn,
}, testInfo) => {
  test.setTimeout(120_000)
  const stamp = uniq(testInfo)
  const token = await apiToken(request, E2E_LOGIN.owner)
  const name = `Parts Owner ${stamp}`
  const makeModel = `Toyota Camry ${stamp}`
  const supplierName = `Gulf Parts ${stamp}`
  await post(request, token, 'procurement/suppliers', { name: supplierName })

  const visit = async (n: number) => {
    const customer = await post<{ _id: string }>(request, token, 'customers', {
      name,
      phone: uniquePhone(`${stamp}${n}`),
      type: 'individual',
    })
    const car = await post<{ _id: string }>(request, token, 'vehicles', {
      plate: `PW${n} ${stamp.replace(/\D/g, '').slice(-4)}`,
      // Not a Saudi plate: the name keeps the two visits' cars apart.
      plateOther: true,
      makeModel,
      customerId: customer._id,
      ownerName: name,
    })
    const job = await post<{ _id: string; id: string }>(request, token, 'jobs', {
      customerName: name,
      customerId: customer._id,
      vehicleId: car._id,
      vehicleLabel: makeModel,
      service: 'maintenance',
    })
    return { customer, car, job }
  }
  const mine = await visit(1)
  const other = await visit(2)

  await signIn(page, E2E_LOGIN.owner)
  await page.goto(`/job-card-detail?id=${mine.job.id}`)
  await page.getByRole('button', { name: 'Record a part' }).click()
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled()
  await page.getByLabel('Part number as invoiced').fill('ALT-120A')
  await page.getByLabel('Part', { exact: true }).fill('Alternator 120A')
  await page.getByLabel('Warranty end', { exact: true }).fill('2099-01-31')
  expect(await axe(page)).toEqual([])
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Not fitted yet')).toBeVisible()

  for (const [side, label] of ['New part, before fitting', 'Old part removed'].entries()) {
    await page.locator(`input[type="file"][aria-label="${label}"]`).setInputFiles({ name: 'part.png', mimeType: 'image/png', buffer: PHOTO })
    const saved = page.waitForResponse((res) => res.url().includes('/photos?kind=') && res.request().method() === 'POST')
    await page.getByRole('button', { name: 'Upload', exact: true }).nth(side).click()
    expect((await saved).status()).toBe(201)
  }
  await page.getByRole('button', { name: 'Close part line' }).click()
  await expect(page.getByText('Fitted', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Raise a claim' }).click()
  await page.getByLabel('Claim against').selectOption('supplier')
  await page.getByLabel('Supplier', { exact: true }).selectOption({ label: supplierName })
  await page.getByLabel('What failed').fill('Dead bearing')
  await page.getByRole('button', { name: 'Raise a claim' }).click()
  await expect(page.getByRole('button', { name: 'Submit claim' })).toBeVisible()

  await page.reload()
  await expect(page.getByText('Alternator 120A')).toBeVisible()
  await expect(page.getByText('Fitted', { exact: true })).toBeVisible()
  await expect(page.getByText(supplierName)).toBeVisible()

  await page.goto(`/vehicle-detail?id=${mine.car._id}`)
  await expect(page.getByRole('button', { name: new RegExp(mine.job.id) })).toBeVisible()
  await expect(page.getByText('Alternator 120A')).toBeVisible()
  await expect(page.getByRole('button', { name: new RegExp(other.job.id) })).toHaveCount(0)

  await page.goto(`/vehicle-detail?id=${other.car._id}`)
  await expect(page.getByRole('button', { name: new RegExp(other.job.id) })).toBeVisible()
  await expect(page.getByRole('button', { name: new RegExp(mine.job.id) })).toHaveCount(0)
  await expect(page.getByText('Alternator 120A')).toHaveCount(0)

  await page.goto(`/customer-detail?id=${other.customer._id}`)
  await expect(page.getByText(other.job.id).first()).toBeVisible()
  await expect(page.getByText(mine.job.id)).toHaveCount(0)
})
