/** API-003 — job hold tracking (`/blocked-work`) against the real API and
 *  PostgreSQL.
 *
 *  The backlog item was raised from the deployed demo, which runs with no API:
 *  there the screen shows its "needs the live API" notice, because a hold and
 *  its age live in the database beside the job card. This spec is the other
 *  half: with the server connected, an advisor puts a fresh job card on hold
 *  through the screen's own form, sees it listed with its reason and note, and
 *  releases it — and each step is read back from `GET /workshop/blocked-work`,
 *  the server's record, not the page's.
 *
 *  The job card is created per attempt, so its code is unique and a retry
 *  never meets its own first run.
 */
import type { APIRequestContext } from '@playwright/test'
import { apiToken, expect, test, uniq } from './fixtures'
import { E2E_LOGIN, e2eCreateJob } from './e2e-org'

interface BlockedRow {
  source: 'hold' | 'estimate'
  holdId: string | null
  jobCardId: string
  jobCode: string
  reason: 'parts' | 'approval'
  note: string | null
}

async function holdsOn(request: APIRequestContext, token: string, jobCardId: string): Promise<BlockedRow[]> {
  const res = await request.get('/api/v1/workshop/blocked-work', { headers: { authorization: `Bearer ${token}` } })
  expect(res.status(), 'read the blocked work').toBe(200)
  const body = (await res.json()) as { rows: BlockedRow[] }
  return body.rows.filter((row) => row.jobCardId === jobCardId && row.source === 'hold')
}

test.describe('API-003 — job hold tracking runs on the live server', () => {
  test('a job is put on hold from the screen, listed with its reason and note, and released', async ({ page, request, signIn }, testInfo) => {
    test.setTimeout(120_000)

    const stamp = uniq(testInfo)
    const vehicle = `E2E Hold Vehicle ${stamp}`
    const note = `Brake pads ordered ${stamp}`
    const job = await e2eCreateJob(request, 'advisor', { customerName: 'E2E Hold Customer', vehicleLabel: vehicle })
    const token = await apiToken(request, E2E_LOGIN.advisor)
    expect(await holdsOn(request, token, job._id), 'a fresh card carries no hold').toEqual([])

    await signIn(page, E2E_LOGIN.advisor)
    await page.goto('/blocked-work')
    await expect(page.getByRole('heading', { name: 'Blocked Work' }).first()).toBeVisible()
    // Live, not the no-API notice the demo build shows.
    await expect(page.getByText('Blocked work needs the live API')).toHaveCount(0)

    /* ── Put the card on hold through the screen's form. */
    const jobSelect = page.getByLabel('Job Card')
    await expect(jobSelect.locator('option', { hasText: vehicle })).toHaveCount(1)
    await jobSelect.selectOption({ label: `${job.id} · ${vehicle}` })
    await page.getByLabel('Reason').selectOption('parts')
    await page.getByLabel('What it is waiting for').fill(note)
    const placed = page.waitForResponse(
      (response) => response.url().endsWith(`/jobs/${job._id}/holds`) && response.request().method() === 'POST',
    )
    await page.getByRole('button', { name: 'Put on hold' }).click()
    expect((await placed).status(), 'place the hold').toBe(201)

    const row = page.getByRole('listitem').filter({ hasText: job.id })
    await expect(row).toBeVisible()
    await expect(row.getByText('Waiting on parts')).toBeVisible()
    await expect(row.getByText(note)).toBeVisible()

    const open = await holdsOn(request, token, job._id)
    expect(open, 'the server lists exactly one open hold on the card').toHaveLength(1)
    expect(open[0]).toMatchObject({ reason: 'parts', note, jobCode: job.id })

    /* ── Release it: the card leaves the list, on the server and on screen. */
    await row.getByRole('button', { name: 'Release hold' }).click()
    await expect.poll(async () => (await holdsOn(request, token, job._id)).length).toBe(0)
    await expect(page.getByRole('listitem').filter({ hasText: job.id })).toHaveCount(0)
  })
})
