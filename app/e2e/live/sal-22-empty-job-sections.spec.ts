/** SAL-22 — a new job card's empty sections, against the real API and
 *  PostgreSQL. Nothing on these pages is filtered, so none of them may say a
 *  filter hid the records. */
import { E2E_LOGIN, E2E_SEED, e2eCreateJob } from './e2e-org'
import { expect, test, uniq } from './fixtures'

test('SAL-22-live-new-job-card-empty-sections-name-what-is-missing', async ({ page, request, signIn }, testInfo) => {
  const job = await e2eCreateJob(request, 'owner', {
    customerName: E2E_SEED.customerSalim,
    vehicleLabel: `E2E Empty ${uniq(testInfo)}`,
  })
  await signIn(page, E2E_LOGIN.owner)
  const main = page.getByRole('main')
  const pages = [
    [`/job-card-detail?id=${job.id}`, 'No photos or videos were recorded at check-in or inspection.'],
    [`/job-card-detail?id=${job.id}`, 'No technician assigned yet'],
    [`/diagnostic-report?jobCardId=${job._id}`, 'Findings appear here once they are recorded.'],
  ] as const
  for (const [path, says] of pages) {
    await page.goto(path)
    await expect(main.getByText(says).first(), path).toBeVisible()
    await page.waitForLoadState('networkidle')
    await expect(main, path).not.toContainText('Nothing matches the current filters.')
  }
})
