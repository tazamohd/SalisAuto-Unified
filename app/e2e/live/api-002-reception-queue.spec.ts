/** API-002 — the reception arrival queue (`/reception-queue`) against the real
 *  API and PostgreSQL.
 *
 *  The backlog item was raised from the deployed demo, which runs with no API:
 *  there the screen shows its "needs the live server" notice, because ticket
 *  numbers are handed out by the database and cannot be numbered from
 *  fixtures. This spec is the other half of that disposition: with the server
 *  connected, the front desk takes a walk-in, calls them to the counter and
 *  serves them through the screen's own controls, and every step is read back
 *  from `GET /reception/queue` — the server's record, not the page's.
 *
 *  The walk-in's name is unique per attempt, so the row is found by name and a
 *  retry never meets its own first run.
 */
import type { APIRequestContext } from '@playwright/test'
import { apiToken, expect, test, uniq } from './fixtures'
import { E2E_LOGIN } from './e2e-org'

interface QueueEntry {
  id: string
  ticketNumber: number
  customerName: string
  status: 'waiting' | 'called' | 'served' | 'left'
  source: string
}

async function readEntry(request: APIRequestContext, token: string, name: string): Promise<QueueEntry | undefined> {
  const res = await request.get('/api/v1/reception/queue', { headers: { authorization: `Bearer ${token}` } })
  expect(res.status(), 'read the reception queue').toBe(200)
  const body = (await res.json()) as { entries: QueueEntry[] }
  return body.entries.find((entry) => entry.customerName === name)
}

test.describe('API-002 — the reception queue runs on the live server', () => {
  test('a walk-in is ticketed, called to the counter and served, and the server records each move', async ({ page, request, signIn }, testInfo) => {
    test.setTimeout(120_000)

    const name = `E2E Walk-in ${uniq(testInfo)}`
    const token = await apiToken(request, E2E_LOGIN.frontdesk)

    await signIn(page, E2E_LOGIN.frontdesk)
    await page.goto('/reception-queue')
    await expect(page.getByRole('heading', { name: "Today's arrivals" }).first()).toBeVisible()
    // Live, not the no-API notice the demo build shows.
    await expect(page.getByText('The reception queue needs the live server')).toHaveCount(0)

    /* ── The walk-in: the database hands out the ticket. */
    await page.getByLabel('Customer name').fill(name)
    await page.getByLabel('Reason for visit').fill('Brake noise')
    const created = page.waitForResponse(
      (response) => response.url().endsWith('/reception/queue') && response.request().method() === 'POST',
    )
    await page.getByRole('button', { name: 'Add to queue' }).click()
    expect((await created).status(), 'take the walk-in').toBe(201)

    const row = page.getByRole('row').filter({ hasText: name })
    await expect(row).toBeVisible()

    const waiting = await readEntry(request, token, name)
    expect(waiting, 'the walk-in is on the server queue').toBeTruthy()
    expect(waiting!.status).toBe('waiting')
    expect(waiting!.source).toBe('walk_in')
    expect(waiting!.ticketNumber).toBeGreaterThan(0)
    await expect(row.getByLabel(`Ticket ${waiting!.ticketNumber}`)).toBeVisible()

    /* ── Called to the counter. */
    await row.getByRole('button', { name: 'Call to counter' }).click()
    await expect(row.getByRole('button', { name: 'Served' })).toBeVisible()
    await expect.poll(async () => (await readEntry(request, token, name))?.status).toBe('called')

    /* ── Served: a finished ticket offers no further move. */
    await row.getByRole('button', { name: 'Served' }).click()
    await expect.poll(async () => (await readEntry(request, token, name))?.status).toBe('served')
    await expect(row.getByRole('button', { name: 'Call to counter' })).toHaveCount(0)
    await expect(row.getByRole('button', { name: 'Served' })).toHaveCount(0)
  })
})
