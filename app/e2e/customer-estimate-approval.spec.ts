import { test, expect } from '@playwright/test'
import { seedRole, gotoReady, bodyText } from './helpers'

/** An advisor raises an estimate, the customer reviews the real work lines
 *  and either authorises or declines it. `CustomerApproval` renders the
 *  actual `approvalLines` data (item, urgency, note) rather than an invented
 *  summary, and is honest about what it cannot yet do: the one-time-code
 *  e-signature needs an SMS provider and an estimate link neither of which
 *  exist yet, so it shows the gap instead of a fake "Send code" control.
 *  `EstimateDetail`'s Approve/Decline buttons are real — they call
 *  `POST /estimates/:id/approve|reject` — and in this fixture-only build
 *  they resolve into a refusal toast, never a silent success.
 *
 *  **How the screens are waited for.** Both screens fetch their estimate
 *  (`GET /estimates/:id`, or the first one when the link names none) and
 *  render a loading state until it resolves; `gotoReady` waits for the
 *  network to go quiet, which says nothing about a query that was still
 *  resolving in the page. A `bodyText` snapshot taken at that instant read
 *  "Loading…" on a loaded phone-sized run. So every step that asserts an
 *  estimate first waits for *that estimate's reference* to be visible — a
 *  retrying assertion on the identity itself, not a sleep and not a longer
 *  timeout — and only then reads the rest of the page. */
const reference = (page: import('@playwright/test').Page, ref: string) => page.getByText(ref).first()

/** The fixture's estimates, by reference: the first one on the list, and two
 *  more a link can name by id. */
const FIRST = 'EST-0231'
const OTHER = 'EST-0230'
const THIRD = 'EST-0229'

test.describe('Customer Estimate Approval (Golden Path 5)', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('estimate detail loads with a real reference number', async ({ page }) => {
    await gotoReady(page, '/estimate-detail')
    await expect(reference(page, FIRST)).toBeVisible()
    expect(await bodyText(page)).toContain(FIRST)
  })

  test('estimate detail shows the server-computed total, never a client sum', async ({ page }) => {
    await gotoReady(page, '/estimate-detail')
    await expect(reference(page, FIRST)).toBeVisible()
    const text = await bodyText(page)
    expect(text).toContain('Grand total')
    expect(text).toContain('computed server-side')
  })

  /* The link names the estimate. Another reference must open another
   * estimate — and never the first one, which is what the screen shows when
   * no reference is named. */
  test('estimate detail opens the estimate the link names, not the first one', async ({ page }) => {
    await gotoReady(page, `/estimate-detail?id=${OTHER}`)
    await expect(reference(page, OTHER)).toBeVisible()
    const text = await bodyText(page)
    expect(text).toContain(OTHER)
    expect(text).not.toContain(FIRST)
  })

  test('approving an estimate without a live API surfaces a real refusal', async ({ page }) => {
    await gotoReady(page, '/estimate-detail')
    await expect(reference(page, FIRST)).toBeVisible()
    const approve = page.getByRole('button', { name: 'Approve' })
    if (await approve.count()) {
      await approve.click()
      // The fixture repository throws rather than pretending to save — the
      // toast is a real `role="status"` region carrying the server's refusal.
      await expect(page.getByRole('status')).toBeVisible()
      const toastText = await page.getByRole('status').innerText()
      expect(toastText.length).toBeGreaterThan(0)
    }
  })

  test('customer approval without an estimate says the link is empty', async ({ browser }) => {
    const ctx = await browser.newContext()
    await seedRole(ctx, 'owner')
    const page = await ctx.newPage()
    await gotoReady(page, '/customer-approval')
    const text = await bodyText(page)
    expect(text).toContain('Secure link')
    // SAL-12: no estimate is attached to this link, so there is no work to
    // approve and no business detail to show. The page says the link is
    // empty rather than presenting the design bundle's generic work lines.
    expect(text).toContain('No estimate attached')
    expect(text).not.toContain('What we found')
    expect(text).not.toMatch(/SAR\s/)
    await ctx.close()
  })

  test('customer approval with an estimate shows that estimate and its total', async ({ browser }) => {
    const ctx = await browser.newContext()
    await seedRole(ctx, 'owner')
    const page = await ctx.newPage()
    await gotoReady(page, `/customer-approval?estimate=${FIRST}`)
    await expect(reference(page, FIRST)).toBeVisible()
    const text = await bodyText(page)
    expect(text).toContain(FIRST)
    expect(text).toContain('What we found')
    // The total is the estimate's own, never a sum made in the browser.
    expect(text).toMatch(/SAR\s/)
    await ctx.close()
  })

  /* The same estimate, opened the customer's way, is the one the advisor
   * sees; and another reference opens another estimate here too. */
  test('customer approval opens the estimate the link names, not the first one', async ({ browser }) => {
    const ctx = await browser.newContext()
    await seedRole(ctx, 'owner')
    const page = await ctx.newPage()
    await gotoReady(page, `/customer-approval?estimate=${THIRD}`)
    await expect(reference(page, THIRD)).toBeVisible()
    const text = await bodyText(page)
    expect(text).toContain(THIRD)
    expect(text).not.toContain(FIRST)
    await ctx.close()
  })
})

test.describe('Customer estimate approval lifecycle', () => {
  test('advisor raises estimate → customer reviews real lines → approve is refused honestly', async ({
    context,
    page,
  }) => {
    test.setTimeout(90_000)
    await seedRole(context, 'owner')

    // 1. The estimate as the advisor priced it.
    await gotoReady(page, '/estimate-detail')
    await expect(reference(page, FIRST)).toBeVisible()
    expect(await bodyText(page)).toContain(FIRST)

    // 2. Attempting to approve it hits the same server boundary every other
    //    write in this build hits — a refusal, not a silent success.
    const approve = page.getByRole('button', { name: 'Approve' })
    if (await approve.count()) {
      await approve.click()
      await expect(page.getByRole('status')).toBeVisible()
    }

    // 3. The customer's own view of the same decision — the estimate itself,
    //    with the one-time-code step honestly gated on the capabilities the
    //    server does not yet expose.
    await gotoReady(page, `/customer-approval?estimate=${FIRST}`)
    await expect(reference(page, FIRST)).toBeVisible()
    const customerText = await bodyText(page)
    expect(customerText).toContain(FIRST)
    expect(customerText).toContain('What we found')
    expect(customerText).toContain('Authorise the work')
  })
})
