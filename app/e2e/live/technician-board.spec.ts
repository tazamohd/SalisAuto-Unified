/** Technicians and bays (`TechBoard.dc.html`): the foreman's board over the
 *  real API. A technician clocks in and starts a job that stands in a bay; the
 *  owner sees them working, the time on the job and the day's figures, and
 *  hands an unassigned job to them. A demo build has no board to read, so its
 *  cards are scanned here: both themes and directions, on a phone and a desk. */
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './fixtures'
import { E2E_LOGIN, E2E_SEED, e2eCreateJob, e2eTechnicianRowId, e2eToken, signInTo } from './e2e-org'
import type { APIRequestContext } from '@playwright/test'

/** One shift and one timer per technician outlive any run: end what an earlier
 *  one left, and open the shift the timer needs. */
async function startWork(request: APIRequestContext, jobCardId: string) {
  const headers = { authorization: `Bearer ${await e2eToken(request, 'technician')}` }
  const current = async (what: string) =>
    ((await (await request.get(`/api/v1/${what}/current`, { headers })).json()) as { entry: unknown }).entry
  if (await current('job-timer')) await request.post('/api/v1/job-timer/stop', { headers, data: {} })
  if (!(await current('time-clock'))) {
    const clockIn = await request.post('/api/v1/time-clock/clock-in', { headers, data: {} })
    expect(clockIn.ok(), await clockIn.text()).toBe(true)
  }
  const start = await request.post('/api/v1/job-timer/start', { headers, data: { jobCardId } })
  expect(start.ok(), await start.text()).toBe(true)
  return headers
}

test('the board shows who is working on what, and hands an unassigned job over', async ({ page, request }) => {
  test.setTimeout(120_000)
  const techId = await e2eTechnicianRowId(request)
  const owner = { authorization: `Bearer ${await e2eToken(request, 'owner')}` }
  const vehicle = { customerName: E2E_SEED.customerSalim, vehicleLabel: E2E_SEED.vehicleSalim }

  const job = await e2eCreateJob(request, 'owner', { ...vehicle, assignedTechId: techId })
  const duration = await request.post(`/api/v1/jobs/${job._id}/assign`, {
    headers: owner,
    data: { techId, expected: { minutes: 270, source: 'manual' } },
  })
  expect(duration.ok(), await duration.text()).toBe(true)
  const board = async () =>
    (await (await request.get('/api/v1/workshop/bays/board', { headers: owner })).json()) as {
      bays: { id: string; code: string; occupancy: string }[]
    }
  const bay = (await board()).bays.find((row) => row.occupancy === 'free')!
  expect(bay, 'a free bay').toBeTruthy()
  const moved = await request.put(`/api/v1/jobs/${job._id}/bay`, { headers: owner, data: { bayId: bay.id } })
  expect(moved.ok(), await moved.text()).toBe(true)
  const waiting = await e2eCreateJob(request, 'owner', vehicle)
  const tech = await startWork(request, job._id)

  await signInTo(page, E2E_LOGIN.owner, /\/dashboard/)
  await page.goto('/service-bay-dashboard')

  const worker = page.getByRole('link', { name: /E2E Technician/ })
  await expect(worker).toContainText('Working now')
  await expect(worker).toContainText(job.id)
  await expect(worker).toContainText('Time on this job 0:0')
  const card = page.locator(`[data-bay="${bay.code}"]`)
  await expect(card).toContainText('Occupied')
  await expect(card).toContainText(E2E_SEED.vehicleSalim)
  await expect(card).toContainText('/ 4:30 hours worked')
  await expect(page.getByRole('group', { name: 'On shift' })).toContainText('1 / 1')

  for (const [language, theme, width] of [
    ['ar', 'dark', 390],
    ['en', 'light', 390],
    ['ar', 'light', 1280],
    ['ar', 'dark', 1280],
    ['en', 'dark', 1280],
    ['en', 'light', 1280],
  ] as const) {
    await page.setViewportSize({ width, height: 900 })
    /* An init script, since the lane's own one pins English on every load. */
    await page.addInitScript(
      ([l, m]) => {
        localStorage.setItem('salis-lang', l)
        localStorage.setItem('salis-theme', m)
      },
      [language, theme] as const,
    )
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('dir', language === 'ar' ? 'rtl' : 'ltr')
    const tabs = width === 390 ? 3 : 1
    for (let index = 0; index < tabs; index += 1) {
      if (tabs > 1) await page.getByRole('tab').nth(index).click()
      if (tabs === 1 || index === 0) await expect(page.locator(`[data-bay="${bay.code}"]`)).toBeVisible()
      if (tabs === 1 || index === 1) await expect(page.getByRole('link', { name: /E2E Technician/ })).toBeVisible()
      if (tabs === 1 || index === 2) await expect(page.getByText(waiting.id)).toBeVisible()
      const where = `${language} ${theme} ${width} tab ${index}`
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`), where).toEqual([])
      const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(sideways, where).toBeLessThanOrEqual(1)
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/tb-${where.replaceAll(' ', '-')}.png`, fullPage: true })
    }
  }

  /* The unassigned job, offered from the board. */
  await page.getByRole('button', { name: `Assign technician · ${waiting.id}` }).click()
  const pick = page.getByLabel('Technician', { exact: true })
  await expect(pick.locator('option', { hasText: 'E2E Technician' })).toContainText('Working now')
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/tb-assign.png`, fullPage: true })
  await pick.selectOption(techId)
  await page.getByRole('button', { name: 'Assign', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Offered to E2E Technician' })).toBeVisible()
  await expect(page.getByText(waiting.id)).toHaveCount(0)
  const after = await request.get(`/api/v1/jobs/${waiting._id}`, { headers: owner })
  expect(((await after.json()) as { assignedTechId: string }).assignedTechId).toBe(techId)

  for (const path of ['job-timer/stop', 'time-clock/clock-out']) {
    const res = await request.post(`/api/v1/${path}`, { headers: tech, data: {} })
    expect(res.ok(), await res.text()).toBe(true)
  }
  await request.put(`/api/v1/jobs/${job._id}/bay`, { headers: owner, data: { bayId: null } })
})
