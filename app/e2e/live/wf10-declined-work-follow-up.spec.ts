/** WF10 (8.2.18) — work the customer declined shows up for follow-up.
 *
 *  Declined work in this product is an *estimate line* the customer said no
 *  to: a decline records a `declined_jobs` row — the line's description, its
 *  money and the reason snapshotted at decline time — and the Declined Work
 *  board lists them "tracked for follow-up, not forgotten". Setup declines
 *  one line of a sent estimate through the API as the e2e owner (a draft
 *  cannot be decided, and only `estimates:a` declines); the advisor — the
 *  role that holds `estimates:e` and so sees the follow-up controls — then
 *  schedules the follow-up from the board, and the API confirms the row's
 *  new state.
 */
import type { APIRequestContext } from '@playwright/test'
import { apiCreateCustomer, apiCreateEstimate, apiSendEstimate, apiToken, expect, test, uniq, uniquePhone } from './fixtures'
import { E2E_LOGIN } from './e2e-org'

test.describe('WF10 — work the customer declined shows up for follow-up', () => {
  test('a declined estimate line is tracked, then scheduled for follow-up', async ({ page, request, signIn }, testInfo) => {
    test.setTimeout(150_000)

    const stamp = uniq(testInfo)
    const customerName = `E2E Declined Customer ${stamp}`
    const declineNotes = `E2E customer said too expensive ${stamp}`
    const token = await apiToken(request, E2E_LOGIN.owner)

    /* ── Setup: a sent estimate, one line declined. */
    const customer = await apiCreateCustomer(request, token, { name: customerName, phone: uniquePhone(stamp) })
    const estimate = await apiCreateEstimate(request, token, {
      customerId: customer._id,
      customerName,
      vehicleLabel: 'Toyota Camry 2023',
    })
    await apiSendEstimate(request, token, estimate._id)

    const lines = await request.get(`/api/v1/estimates/${estimate._id}/lines`, {
      headers: { authorization: `Bearer ${token}` },
    })
    expect(lines.status(), 'read estimate lines').toBe(200)
    const line = ((await lines.json()) as { rows: { id: string; description: string; unitPriceHalalas: number; qty: number }[] }).rows[0]
    expect(line, 'the estimate has lines to decline').toBeTruthy()

    const declined = await request.post(`/api/v1/estimates/${estimate._id}/lines/${line!.id}/decline`, {
      headers: { authorization: `Bearer ${token}` },
      data: { reasonCategory: 'cost', reasonNotes: declineNotes, safetySeverity: 'attention' },
    })
    expect(declined.status(), `decline the line: ${await declined.text()}`).toBe(201)

    /* ── The estimate: the line is off it, the total is what is left, and the
     *    page still says what was declined. */
    const left = await request.get(`/api/v1/estimates/${estimate._id}/lines`, {
      headers: { authorization: `Bearer ${token}` },
    })
    expect(((await left.json()) as { rows: { id: string }[] }).rows.map((row) => row.id)).not.toContain(line!.id)
    await signIn(page, E2E_LOGIN.owner)
    await page.goto(`/estimate-detail?id=${estimate._id}`)
    const takenOff = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Declined and taken off', exact: true }) }).last()
    await expect(takenOff.getByText(line!.description)).toBeVisible()

    /* ── The declined work board, as the advisor who follows up. */
    await signIn(page, E2E_LOGIN.advisor)
    await page.goto('/declined-jobs')
    await expect(page.getByRole('heading', { name: 'Declined Jobs' })).toBeVisible()

    const row = page.getByRole('listitem').filter({ hasText: customerName })
    await expect(row).toBeVisible()
    // What the row carries: the customer, the line's description, the reason
    // the customer gave, and the line's money — snapshotted at decline time.
    await expect(row.getByText(line!.description)).toBeVisible()
    await expect(row.getByText('Cost')).toBeVisible()
    await expect(row.getByText(declineNotes)).toBeVisible()
    // 1 × SAR 200.00, the first line's value.
    await expect(row.getByText('200.00 SAR')).toBeVisible()
    // Freshly declined: the row is open, waiting for follow-up.
    await expect(row.getByText('Declined', { exact: true }).first()).toBeVisible()

    /* ── Schedule the follow-up from the board. Each control saves its own
     *    PATCH, and the toast alone does not prove the second one finished —
     *    the status save shows the same "Follow-up updated" — so each save
     *    is awaited on its own response before the next step. */
    const statusSaved = page.waitForResponse(
      (response) => response.url().includes('/api/v1/declined-jobs/') && response.request().method() === 'PATCH',
    )
    await row.getByLabel('Follow-up status').selectOption({ label: 'Follow-up scheduled' })
    expect((await statusSaved).status(), 'the follow-up status save').toBe(200)
    const dateSaved = page.waitForResponse(
      (response) => response.url().includes('/api/v1/declined-jobs/') && response.request().method() === 'PATCH',
    )
    await row.getByLabel('Follow-up date').fill('2027-01-15')
    expect((await dateSaved).status(), 'the follow-up date save').toBe(200)
    await expect(page.getByText('Follow-up updated')).toBeVisible()
    await expect(row.getByText('Follow-up scheduled').first()).toBeVisible()

    /* ── The server's own record: the row is scheduled. */
    const tracked = await readDeclinedRow(request, token, customerName)
    expect(tracked!.status).toBe('follow_up_scheduled')
    expect(tracked!.followUpDate).toBe('2027-01-15')
    expect(tracked!.reasonCategory).toBe('cost')
    // The money snapshotted at decline time is the line's value.
    expect(tracked!.valueHalalas).toBe(20_000)
  })

  /** The declined-jobs row for one customer, from the collection. */
  async function readDeclinedRow(
    request: APIRequestContext,
    token: string,
    customerName: string,
  ): Promise<{ status: string; followUpDate: string | null; reasonCategory: string; valueHalalas: number } | null> {
    const res = await request.get('/api/v1/declined-jobs?pageSize=100', {
      headers: { authorization: `Bearer ${token}` },
    })
    expect(res.status(), 'read declined jobs').toBe(200)
    const body = (await res.json()) as {
      rows: { customer: string; status: string; followUpDate: string | null; reasonCategory: string; valueHalalas: number }[]
    }
    return body.rows.find((row) => row.customer === customerName) ?? null
  }
})
