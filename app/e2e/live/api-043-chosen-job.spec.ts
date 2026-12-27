/** API-043 — the job screens work on the card somebody picked, against the
 *  real API and PostgreSQL.
 *
 *  Opened from the sidebar or the dashboard, a job screen has no card in its
 *  link. It used to load the first job card on file, and actions such as a
 *  delete or an invoice were live on it. This spec opens each screen that way,
 *  sees the cards at that stage and no action, picks one, and lands on it. */
import type { APIRequestContext } from '@playwright/test'
import { axe } from './axe'
import { E2E_LOGIN, E2E_SEED, e2eAdvanceJob, e2eCreateJob, signInTo } from './e2e-org'
import { apiSendEstimate, apiToken, expect, test, uniq } from './fixtures'

const SCREENS = [
  { target: 'inspection', route: '/workshop-inspection' },
  { target: 'estimate', route: '/workshop-estimate' },
  { target: 'repair', route: '/job-card-detail' },
  // The hand-over to quality check is made on its own screen, from repair.
  { target: 'repair', route: '/workshop-qc' },
] as const

/** The repair gate asks for an estimate the customer signed and the shop
 *  approved. The advisor raises it; the owner approves. */
async function agreeEstimate(request: APIRequestContext, jobCardId: string, vehicleLabel: string) {
  const advisor = await apiToken(request, E2E_LOGIN.advisor)
  const owner = await apiToken(request, E2E_LOGIN.owner)
  const post = async (token: string, path: string, data: unknown) => {
    const res = await request.post(`/api/v1/${path}`, { headers: { authorization: `Bearer ${token}` }, data })
    expect(res.ok(), `${path}: ${await res.text()}`).toBe(true)
    return (await res.json()) as { _id: string }
  }
  const customers = await request.get('/api/v1/customers?pageSize=100', { headers: { authorization: `Bearer ${owner}` } })
  const salim = ((await customers.json()) as { rows: { name: string; _id: string }[] }).rows.find(
    (row) => row.name === E2E_SEED.customerSalim,
  )!
  const estimate = await post(advisor, 'estimates', {
    customerId: salim._id,
    customerName: salim.name,
    vehicleLabel,
    jobCardId,
    lines: [{ description: 'Periodic service', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
  })
  await apiSendEstimate(request, advisor, estimate._id)
  await post(advisor, `estimates/${estimate._id}/sign-on-behalf`, { note: 'Signed at the counter' })
  await post(owner, `estimates/${estimate._id}/approve`, {})
}

test.describe('API-043 — a job screen opened with no card', () => {
  test('lists the cards at its stage and opens the one picked', async ({ page, request, signIn }, testInfo) => {
    test.setTimeout(180_000)
    const vehicle = `E2E Chosen ${uniq(testInfo)}`
    const job = await e2eCreateJob(request, 'owner', { customerName: E2E_SEED.customerSalim, vehicleLabel: vehicle })
    const openBare = async (route: string) => {
      await page.goto(route)
      await expect(page.getByRole('heading', { name: 'Choose a job card' })).toBeVisible()
      await expect(page.getByText('Loading job cards...')).toHaveCount(0)
      for (const action of [/^Delete/, /^Edit/, /^Complete/, /^Approve/, /invoice/i, /gate pass/i]) {
        await expect(page.getByRole('main').getByRole('button', { name: action })).toHaveCount(0)
      }
    }

    await signIn(page, E2E_LOGIN.owner)
    for (const { target, route } of SCREENS) {
      if (route === '/job-card-detail') await agreeEstimate(request, job._id, vehicle)
      await e2eAdvanceJob(request, 'owner', job._id, target)
      await openBare(route)
      if (route === '/workshop-qc') expect(await axe(page)).toEqual([])
      await page.getByRole('link', { name: new RegExp(job.id) }).click()
      await expect(page).toHaveURL(new RegExp(`${route}\\?id=${job.id}`))
      await expect(page.getByRole('heading', { name: 'Choose a job card' })).toHaveCount(0)
      await expect(page.getByText(vehicle).first()).toBeVisible()
    }

    // Still in repair, so the delivery desk does not offer it.
    await openBare('/workshop-delivery')
    await expect(page.getByRole('link', { name: new RegExp(job.id) })).toHaveCount(0)
  })

  test('a technician’s job page with no card points back to their own jobs', async ({ page }) => {
    await signInTo(page, E2E_LOGIN.technician, /\/technician/)
    await page.goto('/technician-portal/job-detail')
    await expect(page.getByText('No job card chosen')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Back to Home' })).toBeVisible()
  })
})
