/** Live lane: the customer decides on an estimate, in a browser, and the
 *  decision is on the server afterwards.
 *
 *  This is the one leg of the customer-to-garage journey that no browser had
 *  walked against a real API. The mock lane's `customer-estimate-approval.spec`
 *  asserts the honest "not connected" state a fixture build shows; the server
 *  suite drives the same routes through `app.inject()`. Neither exercises what
 *  a customer actually does: open a link with no account and no session, prove
 *  the phone is theirs, sign, and watch the answer stick.
 *
 *  The page is reached the way the customer reaches it — `/estimate-approval
 *  ?token=…`, ungated, no login — and everything it shows comes from
 *  `GET /public/estimates/:token`.
 *
 *  **What the one-time code is and is not.** No messaging provider is
 *  configured here and none may be: calling a real SMS provider is forbidden,
 *  and the server's default transport refuses rather than pretending to send.
 *  The API runs with `OTP_TRANSPORT=log`, whose every line says the code "was
 *  written to this log and sent nowhere else", and the spec reads it from
 *  there. That stands in for the customer's handset. It proves the challenge
 *  is issued, bound to this estimate and verified — not that an SMS was
 *  delivered, which this lane does not claim.
 *
 *  **What approving means.** The customer's signature is their acceptance and
 *  deliberately not the shop's approval: `status` stays where it was, and
 *  `POST /estimates/:id/approve` — with its permission, SAR ceiling and
 *  segregation-of-duties checks — remains a separate decision by a different
 *  person. The assertions below hold the server to exactly that. */
import {
  apiCreateCustomer,
  apiCreateEstimate,
  apiIssueApprovalLink,
  apiLogOffset,
  apiSendEstimate,
  apiToken,
  expect,
  freshEnglishPage,
  otpCodeSince,
  test,
  uniq,
  uniquePhone,
} from './fixtures'

test.describe('Live API — the customer signs for the work', () => {
  test('open the link, verify the code, sign, and find the decision on the server', async ({
    page,
    browser,
    baseURL,
  }, testInfo) => {
    const stamp = uniq(testInfo)
    const customerName = `Live Approval ${stamp}`

    const token = await apiToken(page.request)
    const customer = await apiCreateCustomer(page.request, token, {
      name: customerName,
      phone: uniquePhone(stamp),
    })
    const estimate = await apiCreateEstimate(page.request, token, {
      customerId: customer._id,
      customerName,
      vehicleLabel: 'Toyota Camry 2024',
    })
    await apiSendEstimate(page.request, token, estimate._id)
    const link = await apiIssueApprovalLink(page.request, token, estimate._id)

    /* ---- The customer's own view: no session, no account, just the token. */
    await page.goto(`/estimate-approval?token=${encodeURIComponent(link.token)}`)
    await expect(page.getByText(estimate.id)).toBeVisible()
    // The money is the server's, rendered as it was computed, in the app's
    // money format (amount, then currency — the ported approval page, #260).
    await expect(page.getByText('345.00 SAR').first()).toBeVisible()

    /* ---- Prove the phone. The code is logged, never sent. */
    const logOffset = apiLogOffset()
    await page.getByRole('button', { name: 'Send one-time code' }).click()
    await expect(page.getByText('Code sent to')).toBeVisible()
    const code = await otpCodeSince(logOffset)

    await page.getByRole('textbox', { name: 'One-time code' }).fill(code)
    await page.getByRole('button', { name: 'Verify and sign' }).click()
    await expect(page.getByText('Verified', { exact: true })).toBeVisible()

    /* ---- Sign. The typed surface is the one a test can drive honestly; the
     *      drawn pad is pointer input and records the same evidence row. */
    await page.getByRole('tab', { name: 'Type your name' }).click()
    await page.getByRole('textbox', { name: 'Full name' }).fill(customerName)
    await page.getByRole('checkbox').check()

    /* The decision is the customer's explicit choice (#260's page offers
     * approve, decline or request changes); the send action names it. */
    await page.getByRole('radio', { name: /^Approve/ }).check()
    await page.getByRole('button', { name: /^Approve/ }).click()
    await expect(page.getByText('Estimate accepted')).toBeVisible()

    /* ---- The server's record, not the page's claim. The acceptance is
     *      stamped on the estimate; the status is untouched, because the shop
     *      has not approved anything yet. */
    const signedRes = await page.request.get(`/api/v1/estimates/${estimate._id}`, {
      headers: { authorization: `Bearer ${token}` },
    })
    expect(signedRes.status(), 'read the estimate back').toBe(200)
    const signed = (await signedRes.json()) as { status: string; customerSignedAt: string | null }
    expect(signed.customerSignedAt, 'the customer signature as persisted').not.toBeNull()
    expect(signed.status, 'the customer accepting is not the shop approving').toBe('sent')

    /* ---- Coherent failure recovery: the link was single-use and is spent.
     *      Reloading says so in the customer's own words rather than offering
     *      a second signature or a blank page. */
    await page.reload()
    // The title and the server's own sentence below it both say this; the
    // title is the one being asserted.
    await expect(page.getByText('This approval link has already been used', { exact: true })).toBeVisible()

    /* ---- And a session that never saw any of it agrees, because the only
     *      thing the two share is the server. */
    const fresh = await freshEnglishPage(browser, baseURL!)
    try {
      await fresh.page.goto(`/estimate-approval?token=${encodeURIComponent(link.token)}`)
      await expect(
        fresh.page.getByText('This approval link has already been used', { exact: true }),
      ).toBeVisible()
    } finally {
      await fresh.context.close()
    }
  })
})
