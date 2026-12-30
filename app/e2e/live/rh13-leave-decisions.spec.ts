/** RH13 (8.2.12) — HR approves and declines a leave request, and the employee
 *  sees the decision.
 *
 *  How the app actually runs this (wording differences recorded in the PR):
 *
 *  - Leave requests have **no creation screen** — the collection is writable
 *    through the API only, so setup files the two requests this spec decides
 *    (one per employee row the seed links to a login).
 *  - Both decisions are **terminal**: one request can never be approved and
 *    declined, so "approves and declines" needs two requests.
 *  - "The employee sees the decision" has **no employee-facing surface**: the
 *    technician portal carries no leave view and `/leave-requests` is
 *    HR-gated, so a signed-in technician is redirected to `/unauthorized`.
 *    The decision is visible to staff viewers on the HR screen (the status
 *    pill and the modal's "final" sentence) — which this spec asserts — and
 *    on the API, where the request's own employee row (linked to the
 *    technician login) carries the decision.
 */
import { apiToken, expect, test, uniq } from './fixtures'
import { E2E_LOGIN, E2E_SEED, riyadhDateOffset, signInTo } from './e2e-org'

test.describe('RH13 — HR approves and declines a leave request', () => {
  test('approve one request, reject the other, and the decisions read back final', async ({ page, request, browser, baseURL, signIn }, testInfo) => {
    test.setTimeout(150_000)

    const stamp = uniq(testInfo)
    const approveReason = `E2E leave to approve ${stamp}`
    const rejectReason = `E2E leave to decline ${stamp}`
    // The rejection's note *replaces* the request's own reason on the row, so
    // it is unique per attempt and becomes the row's new identity afterwards.
    const declineNote = `E2E decline note ${stamp}`
    const hrToken = await apiToken(request, E2E_LOGIN.hr)

    /* ── Setup: two requests, one per seeded employee. */
    const employees = await request.get('/api/v1/employees?pageSize=100', {
      headers: { authorization: `Bearer ${hrToken}` },
    })
    expect(employees.status(), 'read employees').toBe(200)
    const rows = ((await employees.json()) as { rows: { _id: string; name: string }[] }).rows
    const technician = rows.find((row) => row.name === E2E_SEED.employees.technician)
    const advisor = rows.find((row) => row.name === E2E_SEED.employees.advisor)
    expect(technician, 'the technician employee row exists').toBeTruthy()
    expect(advisor, 'the advisor employee row exists').toBeTruthy()

    const filed: string[] = []
    for (const leave of [
      { employeeId: technician!._id, type: 'annual' as const, days: 3, reason: approveReason },
      { employeeId: advisor!._id, type: 'sick' as const, days: 2, reason: rejectReason },
    ]) {
      const res = await request.post('/api/v1/leave-requests', {
        headers: { authorization: `Bearer ${hrToken}` },
        data: {
          employeeId: leave.employeeId,
          type: leave.type,
          startDate: riyadhDateOffset(20 + filed.length),
          endDate: riyadhDateOffset(20 + filed.length + leave.days - 1),
          days: leave.days,
          reason: leave.reason,
        },
      })
      expect(res.status(), `file leave request: ${await res.text()}`).toBe(201)
      filed.push(((await res.json()) as { _id: string })._id)
    }

    /* ── The HR queue shows both, waiting on a decision. */
    await signIn(page, E2E_LOGIN.hr)
    await page.goto('/leave-requests')
    await expect(page.getByRole('heading', { name: 'Leave Requests', level: 1 })).toBeVisible()

    const approveRow = page.getByRole('listitem').filter({ hasText: approveReason })
    const rejectRow = page.getByRole('listitem').filter({ hasText: rejectReason })
    await expect(approveRow).toBeVisible()
    await expect(rejectRow).toBeVisible()

    /* ── Approve: the row's one-tap button. */
    await approveRow.getByRole('button', { name: 'Approve', exact: true }).click()
    await expect(page.getByText('Leave approved')).toBeVisible()
    await expect(approveRow.getByText('Approved')).toBeVisible()

    /* ── Decline: the detail modal, which requires a reason. */
    await rejectRow.getByRole('button', { name: 'Reject', exact: true }).click()
    const modal = page.getByRole('dialog')
    await expect(modal).toBeVisible()
    // Reject stays disabled until the reason says why — the server enforces
    // the same rule.
    const rejectButton = modal.getByRole('button', { name: 'Reject', exact: true })
    await expect(rejectButton).toBeDisabled()
    await modal.locator('#leave-reason').fill(declineNote)
    await rejectButton.click()
    await expect(page.getByText('Leave rejected')).toBeVisible()
    // The pill renders the status word itself; the row is now identified by
    // the decline note that replaced its original reason.
    const declinedRow = page.getByRole('listitem').filter({ hasText: declineNote })
    await expect(declinedRow.getByText('rejected')).toBeVisible()

    // The modal now says the decision is final.
    await declinedRow.getByRole('button', { name: 'Open', exact: true }).click()
    await expect(modal.getByText('This request was rejected. The decision is final.')).toBeVisible()
    await modal.getByRole('button', { name: 'Close' }).click()

    /* ── The server's own record: both decided, by the HR principal. */
    for (const [id, expected] of [
      [filed[0]!, 'approved'],
      [filed[1]!, 'rejected'],
    ] as const) {
      const res = await request.get(`/api/v1/leave-requests/${encodeURIComponent(id)}`, {
        headers: { authorization: `Bearer ${hrToken}` },
      })
      expect(res.status(), `read leave request ${id}`).toBe(200)
      const row = (await res.json()) as { status: string; approverId: string | null }
      expect(row.status).toBe(expected)
      expect(row.approverId, 'the decision records who decided').not.toBeNull()
    }

    /* ── The employee side: the technician login holds no HR grant, so the
     *  HR screen refuses them — the product's only answer to "the employee
     *  sees the decision" outside HR. A fresh context, because the HR
     *  session is still live in this one. */
    const employeeContext = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } })
    try {
      await employeeContext.addInitScript(() => localStorage.setItem('salis-lang', 'en'))
      const employeePage = await employeeContext.newPage()
      await signInTo(employeePage, E2E_LOGIN.technician, /\/technician-portal/)
      await employeePage.goto('/leave-requests')
      await expect(employeePage).toHaveURL(/\/unauthorized/)
    } finally {
      await employeeContext.close()
    }
  })
})
