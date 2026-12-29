/** Live lane: a record past page 1 opens, survives a reload, and can be found
 *  (DEF-002).
 *
 *  Detail screens used to resolve their `?id=` from `useCollection(key)` —
 *  page 1 of the API's paged list, 25 rows by default — so the 26th customer
 *  or job card was "not found" after a reload, and the Customers search only
 *  searched those 25. The demo fixtures return every row, so only the live
 *  lane could show it; Batch 2's live lane is where it was found.
 *
 *  Each part first proves, through the API, that its target really is outside
 *  page 1 of the default list — otherwise a pass would prove nothing. The
 *  server's default order is createdAt ascending, so the newest of the 30 is
 *  always past the seed and past everything else already in the table; a
 *  second run of the lane only pushes it further out.
 *
 *  Reloads and navigations each follow an assertion that already needed an
 *  authenticated render (see workshop-stage.spec.ts on the rotating refresh
 *  token). */
import { apiCreateCustomer, apiCreateJob, apiFirstPage, apiToken, expect, test, uniq } from './fixtures'

const COUNT = 30

test.describe('Live API — records past page 1 (DEF-002)', () => {
  test('the 30th customer opens by id after a reload and is found by search', async ({ page, signIn }, testInfo) => {
    const stamp = uniq(testInfo)
    const token = await apiToken(page.request)

    /* Phones: "+966 5" + six digits of the stamp + a two-digit index, which
     * fits the contract's phone shape and the org-wide unique phone index. */
    const created: { _id: string; name: string }[] = []
    for (let i = 1; i <= COUNT; i += 1) {
      created.push(
        await apiCreateCustomer(page.request, token, {
          name: `Deep ${stamp} #${i}`,
          phone: `+966 5${stamp.slice(-6)}${String(i).padStart(2, '0')}`,
        }),
      )
    }
    const last = created[COUNT - 1]!

    const firstPage = await apiFirstPage(page.request, token, 'customers')
    expect(firstPage.total, 'the table is larger than one page').toBeGreaterThan(firstPage.pageSize)
    expect(firstPage.ids.has(last._id), 'the target is past page 1').toBe(false)

    await signIn(page)
    await page.goto(`/customer-detail?id=${encodeURIComponent(last._id)}`)
    await expect(page.getByRole('heading', { name: last.name })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { name: last.name })).toBeVisible()
    await expect(page.getByText('Customer not found')).toHaveCount(0)

    /* Search is the server's: the request carries q, and the row it returns
     * is one page 1 never held. */
    await page.goto('/customers')
    await expect(page.getByRole('table')).toBeVisible()
    const searched = page.waitForRequest((request) => {
      const url = new URL(request.url())
      return url.pathname.endsWith('/api/v1/customer-register') && url.searchParams.get('q') === last.name
    })
    await page.getByRole('main').getByRole('searchbox', { name: 'Search' }).fill(last.name)
    await searched
    await expect(page.getByRole('table')).toContainText(last.name)
  })

  test('the 30th job card opens by code after a reload, on the card and the check-in stage', async ({ page, signIn }, testInfo) => {
    const stamp = uniq(testInfo)
    const token = await apiToken(page.request)

    const jobs: { _id: string; id: string }[] = []
    for (let i = 1; i <= COUNT; i += 1) {
      jobs.push(
        await apiCreateJob(page.request, token, {
          customerName: `Deep Job ${stamp} #${i}`,
          vehicleLabel: `Deep Car ${i}`,
        }),
      )
    }
    const last = jobs[COUNT - 1]!

    const firstPage = await apiFirstPage(page.request, token, 'jobs')
    expect(firstPage.total, 'the table is larger than one page').toBeGreaterThan(firstPage.pageSize)
    expect(firstPage.ids.has(last._id), 'the target is past page 1').toBe(false)

    await signIn(page)
    await page.goto(`/job-card-detail?id=${encodeURIComponent(last.id)}`)
    await expect(page.locator('[aria-current="step"]')).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { name: new RegExp(last.id) })).toBeVisible()
    await expect(page.getByText('Job card not found')).toHaveCount(0)

    /* The stage screens resolve their card through useJobStage. */
    await page.goto(`/workshop-check-in?id=${encodeURIComponent(last.id)}`)
    const identity = page.getByTestId('stage-job-identity')
    await expect(identity).toContainText(last.id)
    await expect(identity).toContainText(`Deep Job ${stamp} #${COUNT}`)
  })
})
