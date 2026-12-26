/** BOARD-044 — a guide is written once and followed on a car.
 *
 *  A manager writes a guide, a technician-side tick is saved on the job card
 *  that is being repaired, and the job card says how far the guide got. Read
 *  back after a reload and from the server, so nothing here is screen state.
 */
import { apiToken, expect, OWNER, test, uniq } from './fixtures'

test('a guide written in the library is ticked on a job card, which shows how far it got', async ({ page, request, signIn }, testInfo) => {
  test.setTimeout(60_000)
  const title = `Brake pads ${uniq(testInfo)}`
  const headers = { authorization: `Bearer ${await apiToken(request, OWNER)}` }
  const res = await request.get('/api/v1/jobs?pageSize=100', { headers })
  expect(res.status()).toBe(200)
  const { rows } = (await res.json()) as { rows: { _id: string; id: string; stage: string }[] }
  const job = rows.find((row) => row.stage === 'repair')!
  expect(job, 'the seed has a car in repair').toBeTruthy()

  await signIn(page)
  await page.goto('/technician-kb')
  await page.getByRole('button', { name: 'New guide' }).click()
  const form = page.getByRole('form', { name: 'New guide' })
  await form.getByRole('textbox', { name: 'Title', exact: true }).fill(title)
  await form.getByRole('textbox', { name: 'Safety warning', exact: true }).fill('Fit the axle stands first')
  for (const [index, text] of ['Lift the car', 'Remove the pads'].entries()) {
    await form.getByRole('button', { name: 'Add step' }).click()
    await form.getByRole('textbox', { name: 'What to do', exact: true }).nth(index).fill(text)
  }
  await form.getByRole('button', { name: 'Save guide' }).click()

  const guide = page.getByRole('region', { name: 'Repair guide' })
  await expect(page.getByRole('heading', { level: 2, name: title })).toBeVisible()
  await expect(guide.getByRole('note', { name: 'Safety warning' })).toContainText('Fit the axle stands first')
  await expect(guide.getByRole('button', { name: 'Lift the car' })).toHaveCount(0)

  await guide.getByRole('button', { name: /Choose a job card/ }).click()
  await guide.getByRole('listbox').getByRole('option', { name: new RegExp(job.id) }).click()
  await guide.getByRole('button', { name: 'Lift the car' }).click()
  await expect(guide.getByRole('button', { name: 'Lift the car' })).toHaveAttribute('aria-pressed', 'true')
  await expect(guide.getByRole('progressbar', { name: 'Steps done' })).toHaveAttribute('aria-valuenow', '1')

  await page.reload()
  await expect(guide.getByRole('button', { name: 'Lift the car' })).toHaveAttribute('aria-pressed', 'true')
  await expect(guide.getByRole('button', { name: 'Remove the pads' })).toHaveAttribute('aria-pressed', 'false')

  const followed = await request.get(`/api/v1/jobs/${job._id}/repair-guides`, { headers })
  expect(((await followed.json()) as { rows: unknown[] }).rows).toContainEqual(expect.objectContaining({ title, done: 1, total: 2 }))

  await page.goto(`/job-card-detail?id=${encodeURIComponent(job.id)}`)
  await page.getByRole('link', { name: new RegExp(title) }).click()
  await expect(guide.getByRole('button', { name: 'Lift the car' })).toHaveAttribute('aria-pressed', 'true')
})
