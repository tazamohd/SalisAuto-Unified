/** SAL-08 — a stage move shows on every view of the card, against the real API
 *  and PostgreSQL.
 *
 *  The session loads the dashboard, Job Cards and the card first, so each view
 *  has the old answer in hand; the moves back are links inside the app, never a
 *  reload. The dashboard's figures are read before and after, and must move by
 *  one card. */
import type { Page } from '@playwright/test'
import { E2E_LOGIN, E2E_SEED, e2eCreateJob } from './e2e-org'
import { apiToken, expect, test, uniq } from './fixtures'

/** The stages a card on the workshop floor can be in, as the dashboard words them. */
const WORKING_STAGE = {
  checkin: 'Check-In',
  inspection: 'Inspection',
  estimate: 'Estimate',
  repair: 'Repair',
  qc: 'Quality Check',
} as const

const inApp = async (page: Page, path: string) => {
  await page.evaluate((to) => {
    window.history.pushState({}, '', to)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, path)
}

test('SAL-08-live-stage-transition-updates-all-views', async ({ page, request, signIn }, testInfo) => {
  test.setTimeout(120_000)
  const job = await e2eCreateJob(request, 'owner', {
    customerName: E2E_SEED.customerSalim,
    vehicleLabel: `E2E Status ${uniq(testInfo)}`,
  })
  const token = await apiToken(request, E2E_LOGIN.owner)
  const report = async () => {
    const res = await request.get('/api/v1/reports/workshop', { headers: { authorization: `Bearer ${token}` } })
    const { jobs } = (await res.json()) as { jobs: { byStage: { stage: string; count: number }[] } }
    return (stage: string) => jobs.byStage.find((row) => row.stage === stage)?.count ?? 0
  }
  const main = page.getByRole('main')
  const tile = (name: string) => main.getByRole('link', { name: new RegExp(`${name}`) }).filter({ hasText: /\d/ }).first()
  const row = main.getByRole('row').filter({ hasText: job.id })

  /* The dashboard lists the six open cards that have waited longest, which need
   * not include this one on a busy database. Each it lists is checked. */
  const listedCardsAgree = async () => {
    const listed = main.getByRole('row').filter({ has: page.locator('a[href^="/job-card-detail"]') })
    await expect(listed.first()).toBeVisible()
    for (const line of await listed.all()) {
      const id = (await line.getByRole('link').first().innerText()).trim()
      const res = await request.get(`/api/v1/jobs/${id}`, { headers: { authorization: `Bearer ${token}` } })
      const card = (await res.json()) as { stage: keyof typeof WORKING_STAGE }
      expect(Object.keys(WORKING_STAGE), `${id} is open`).toContain(card.stage)
      await expect(line).toContainText(WORKING_STAGE[card.stage])
    }
  }

  /* Every badge names the stage (W4); the board status is only stored. */
  const views = async (stage: 'Check-In' | 'Inspection') => {
    const count = await report()
    await inApp(page, '/dashboard')
    await expect(tile('Check-In')).toContainText(String(count('checkin')))
    await expect(tile('Inspection')).toContainText(String(count('inspection')))
    await listedCardsAgree()

    await inApp(page, '/job-cards')
    await main.getByRole('searchbox').first().fill(job.id)
    await expect(row).toContainText(stage)

    await inApp(page, `/job-card-detail?id=${job.id}`)
    await expect(main.getByText(stage, { exact: true }).first()).toBeVisible()
    await expect(main.getByText('In Progress', { exact: true })).toHaveCount(0)
    await expect(page.locator('[aria-current="step"]')).toContainText(stage)
  }

  await signIn(page, E2E_LOGIN.owner)
  const before = await report()
  await views('Check-In')

  await inApp(page, `/workshop-check-in?id=${job.id}`)
  await page.locator('#odometer').fill('48213')
  await page.getByRole('radio', { name: '1/2' }).click()
  await page.getByRole('textbox', { name: 'Reported Issues' }).fill('Periodic service')
  await page.getByRole('button', { name: 'Complete Check-In' }).click()
  await expect(page).toHaveURL(/\/workshop-inspection\?id=/)

  const after = await report()
  expect(after('checkin')).toBe(before('checkin') - 1)
  expect(after('inspection')).toBe(before('inspection') + 1)
  await views('Inspection')
})
