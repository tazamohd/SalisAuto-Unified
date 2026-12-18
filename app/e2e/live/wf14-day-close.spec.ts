/** WF14 (8.2.20) — day close totals the day and locks it.
 *
 *  What the app's day close is (a wording difference recorded in the PR): a
 *  cash-up against the branch's payments for one business day — cash, mada
 *  and cards, transfers, each as its own figure, plus the count of payments
 *  and distinct paid invoices. There is deliberately no single day total
 *  ("the server returns the day per tender, not a single total"), and the
 *  close is final: `status: 'closed'`, a second close refused with 409, no
 *  reopen.
 *
 *  Setup records a cash payment against an issued invoice for a *past*
 *  business day (the close accepts any real past date). The day is picked
 *  from the attempt stamp, and re-picked while any earlier run has already
 *  closed it — the close is final, so a closed day can never be reused; the
 *  counted figure is read off the day's own expected total rather than
 *  assumed, so a payment a failed run left behind on the same date does not
 *  break the count.
 */
import { apiToken, expect, test, uniq } from './fixtures'
import { E2E_LOGIN, riyadhDateOffset } from './e2e-org'

test.describe('WF14 — day close totals the day and locks it', () => {
  test('total the days payments, count the drawer, close it, and prove it locked', async ({ page, request, signIn }, testInfo) => {
    test.setTimeout(150_000)

    const stamp = uniq(testInfo)
    const token = await apiToken(request, E2E_LOGIN.owner)
    const bearer = { authorization: `Bearer ${token}` }

    /* ── Pick a business day no earlier run has closed. */
    let offset = 1 + (Number(stamp) % 300)
    let businessDay = riyadhDateOffset(-offset)
    for (;;) {
      const view = await request.get(`/api/v1/daily-close?date=${encodeURIComponent(businessDay)}`, { headers: bearer })
      expect(view.status(), `read day ${businessDay}`).toBe(200)
      if (((await view.json()) as { close: unknown }).close === null) break
      offset += 1 + (Number(stamp) % 7)
      businessDay = riyadhDateOffset(-offset)
    }

    /* ── Setup: an issued invoice with a cash payment on the business day. */
    const invoice = await request.post('/api/v1/invoices', {
      headers: { ...bearer, 'content-type': 'application/json' },
      data: {
        customerName: `E2E Day Close Customer ${stamp}`,
        dueDate: riyadhDateOffset(30),
        lines: [{ description: 'E2E oil change', kind: 'part', qty: 1, unitPriceHalalas: 20_000 }],
      },
    })
    expect(invoice.status(), `create invoice: ${await invoice.text()}`).toBe(201)
    const invoiceId = ((await invoice.json()) as { _id: string })._id

    const issued = await request.post(`/api/v1/invoices/${invoiceId}/issue`, { headers: { ...bearer, 'content-type': 'application/json' }, data: {} })
    expect(issued.status(), `issue invoice: ${await issued.text()}`).toBe(200)

    // SAR 200 net + 15% VAT = SAR 230 = 23000 halalas, paid in cash on the
    // business day this spec closes.
    const payment = await request.post(`/api/v1/invoices/${invoiceId}/payments`, {
      headers: { ...bearer, 'content-type': 'application/json', 'idempotency-key': `e2e-wf14-pay-${stamp}` },
      data: { amountHalalas: 23_000, method: 'Cash', paidOn: businessDay },
    })
    expect(payment.status(), `record payment: ${await payment.text()}`).toBe(201)

    // The day's expected cash now — this run's payment, plus anything a
    // failed earlier run left on the same date. Counting exactly this figure
    // keeps the drawer balanced whatever the history.
    const dayBefore = await request.get(`/api/v1/daily-close?date=${encodeURIComponent(businessDay)}`, { headers: bearer })
    expect(dayBefore.status(), 'read the day before closing').toBe(200)
    const before = (await dayBefore.json()) as { expected: { cashHalalas: number; paymentCount: number } }
    expect(before.expected.cashHalalas, 'the recorded payment is in the day totals').toBeGreaterThanOrEqual(23_000)
    expect(before.expected.paymentCount).toBeGreaterThanOrEqual(1)
    const expectedCash = before.expected.cashHalalas
    const expectedSar = (expectedCash / 100).toFixed(2)

    /* ── The day-close screen, as the accountant. */
    await signIn(page, E2E_LOGIN.accountant)
    await page.goto('/daily-close')
    await expect(page.getByRole('heading', { name: 'Daily close' })).toBeVisible()

    // Point the screen at the business day; the day's payments then load.
    await page.locator('#daily-close-day').fill(businessDay)
    await expect(page.getByRole('heading', { name: 'Cash' })).toBeVisible()

    // The day's totals: the cash sale and the drawer expectation, both from
    // the payments recorded on the day — the server's figures, not a
    // client-side sum.
    await expect(page.getByText('Cash sales')).toBeVisible()
    await expect(page.getByText(`${expectedSar} SAR`).first()).toBeVisible()
    await expect(page.getByLabel('Expected in the drawer')).toBeVisible()

    // Count the drawer to match: no variance, no note needed.
    await page.locator('#daily-close-counted').fill(expectedSar)
    await expect(page.locator('#daily-close-variance')).toContainText('The drawer matches the expected cash.')

    await page.getByRole('button', { name: 'Close the day' }).click()
    await expect(page.getByText('Day closed')).toBeVisible()

    /* ── The locked state: read-only, final, and refused a second close. */
    await expect(page.getByRole('heading', { name: 'This day is closed' })).toBeVisible()
    await expect(page.getByText('Closed', { exact: true }).first()).toBeVisible()
    // The close action, the count inputs and the denomination grid are gone.
    await expect(page.getByRole('button', { name: 'Close the day' })).toHaveCount(0)
    await expect(page.locator('#daily-close-counted')).toHaveCount(0)

    // The server refuses to close the same branch-day again — 409.
    const again = await request.post('/api/v1/daily-close', {
      headers: { ...bearer, 'content-type': 'application/json', 'idempotency-key': `e2e-wf14-close2-${stamp}` },
      data: { action: 'close', businessDate: businessDay, countedCashHalalas: expectedCash, note: 'second attempt' },
    })
    expect(again.status(), 'a second close of the same day is refused').toBe(409)
    expect(await again.text()).toContain('already closed')

    // The record the server froze for the day.
    const view = await request.get(`/api/v1/daily-close?date=${encodeURIComponent(businessDay)}`, { headers: bearer })
    expect(view.status(), 'read the closed day').toBe(200)
    const day = (await view.json()) as {
      expected: { cashHalalas: number; paymentCount: number; invoiceCount: number }
      close: { status: string; countedCashHalalas: number; expectedCashHalalas: number; varianceHalalas: number } | null
    }
    expect(day.expected.cashHalalas).toBe(expectedCash)
    expect(day.expected.paymentCount).toBe(before.expected.paymentCount)
    expect(day.expected.invoiceCount).toBeGreaterThanOrEqual(1)
    expect(day.close!.status).toBe('closed')
    expect(day.close!.countedCashHalalas).toBe(expectedCash)
    expect(day.close!.expectedCashHalalas).toBe(expectedCash)
    expect(day.close!.varianceHalalas).toBe(0)
  })
})
