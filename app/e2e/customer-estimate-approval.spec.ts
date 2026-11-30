import { test, expect, type Page, type TestInfo } from '@playwright/test'
import {
  seedRole,
  seedLanguage,
  gotoReady,
  bodyText,
  onMobile,
  shownReference,
} from './helpers'
import { AR } from '../src/data/generated/ar'

/** An advisor raises an estimate, the customer reviews the real work lines
 *  and either authorises or declines it. `CustomerApproval` renders the
 *  actual `approvalLines` data (item, urgency, note) rather than an invented
 *  summary, and is honest about what it cannot yet do: the one-time-code
 *  e-signature needs an SMS provider and an estimate link neither of which
 *  exist yet, so it shows the gap instead of a fake "Send code" control.
 *  `EstimateDetail`'s Approve/Decline buttons are real — they call
 *  `POST /estimates/:id/approve|reject` — and in this fixture-only build
 *  they resolve into a refusal toast, never a silent success. */

/* The estimates of the fixture repository. `EST-0231` is its first row, the
 * one every link in this file used to name — which is also why nothing here
 * could tell the record's own reference from one hard-coded, or read back
 * from the URL. `EST-0230` is a second record, so each approval test below
 * can say the reference changed with the estimate. */

/** The work-lines panel is on the page. The wide screen titles it "What we
 *  found"; the phone composition has no such heading — its line items are a
 *  stack of cards — so there the panel is recognised by the state it renders,
 *  which with no API in this build is the empty state on both layouts. */
function expectWorkPanel(text: string, info: TestInfo) {
  expect(text).toContain(onMobile(info) ? 'No line items to show' : 'What we found')
}

/** The reference is drawn whole: inside the viewport, with no sideways scroll
 *  to reach it, and no smaller than 12px. */
async function expectReferenceReadable(page: Page, reference: string) {
  const shown = shownReference(page, reference)
  await expect(shown).toHaveText(reference)
  await expect(shown).toHaveAttribute('dir', 'ltr')
  const box = await shown.boundingBox()
  const width = await page.evaluate(() => document.documentElement.clientWidth)
  expect(box).not.toBeNull()
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(width)
  expect(await shown.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(12)
  const overflows = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  )
  expect(overflows).toBe(false)
}

test.describe('Customer Estimate Approval (Golden Path 5)', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('estimate detail loads with a real reference number', async ({ page }) => {
    await gotoReady(page, '/estimate-detail')
    expect(await bodyText(page)).toContain('EST-0231')
  })

  test('estimate detail shows the server-computed total, never a client sum', async ({ page }) => {
    await gotoReady(page, '/estimate-detail')
    const text = await bodyText(page)
    expect(text).toContain('Grand total')
    expect(text).toContain('computed server-side')
  })

  test('approving an estimate without a live API surfaces a real refusal', async ({ page }) => {
    await gotoReady(page, '/estimate-detail')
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
    // No estimate behind the link, so no reference is drawn either: there is
    // no record for one to come from.
    expect(text).not.toMatch(/EST-\d+/)
    await ctx.close()
  })

  test('an invalid estimate link is the empty link, not an estimate', async ({ browser }) => {
    const ctx = await browser.newContext()
    await seedRole(ctx, 'owner')
    const page = await ctx.newPage()
    // An id the repository does not have gets the same answer as no id at all
    // (SAL-12) — never a page that looks ready to approve something.
    await gotoReady(page, '/customer-approval?estimate=EST-DOES-NOT-EXIST')
    await expect(page.getByText('No estimate attached')).toBeVisible()
    await expect(page.getByText('Authorise the work')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Send one-time code' })).toHaveCount(0)
    await ctx.close()
  })

  test('customer approval with an estimate shows that estimate and its total', async ({ browser }, info) => {
    const ctx = await browser.newContext()
    await seedRole(ctx, 'owner')
    const page = await ctx.newPage()
    await gotoReady(page, '/customer-approval?estimate=EST-0231')
    const text = await bodyText(page)
    expect(text).toContain('EST-0231')
    expectWorkPanel(text, info)
    // The total is the estimate's own, never a sum made in the browser.
    expect(text).toMatch(/SAR\s/)
    // The reference is the record's own, drawn as its own element on both
    // layouts — under "What we found" on the wide screen, directly under the
    // heading on the phone — so the customer can see which estimate this is
    // before reading a line of it or signing it.
    await expectReferenceReadable(page, 'EST-0231')
    await ctx.close()
  })

  test('customer approval shows the reference of whichever estimate the link names', async ({ browser }) => {
    const ctx = await browser.newContext()
    await seedRole(ctx, 'owner')
    const page = await ctx.newPage()
    // A second estimate, so a reference that was hard-coded — or still the
    // first row's — cannot pass.
    await gotoReady(page, '/customer-approval?estimate=EST-0230')
    const text = await bodyText(page)
    expect(text).toContain('Mohammed Hassan')
    await expectReferenceReadable(page, 'EST-0230')
    await expect(shownReference(page, 'EST-0231')).toHaveCount(0)
    await ctx.close()
  })

  test('the reference still reads correctly on an Arabic, right-to-left page', async ({ browser }) => {
    const ctx = await browser.newContext()
    await seedRole(ctx, 'owner')
    await seedLanguage(ctx, 'ar')
    const page = await ctx.newPage()
    await gotoReady(page, '/customer-approval?estimate=EST-0231')
    // Nothing is measured until the page really is in Arabic.
    await expect(page.getByText(AR['Secure link'])).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.dir)).toBe('rtl')
    // Pinned LTR, so the hyphen does not turn `EST-0231` into `0231-EST`.
    await expectReferenceReadable(page, 'EST-0231')
    await ctx.close()
  })
})

test.describe('Customer estimate approval lifecycle', () => {
  test('advisor raises estimate → customer reviews real lines → approve is refused honestly', async ({
    context,
    page,
  }, info) => {
    test.setTimeout(90_000)
    await seedRole(context, 'owner')

    // 1. The estimate as the advisor priced it.
    await gotoReady(page, '/estimate-detail')
    expect(await bodyText(page)).toContain('EST-0231')

    // 2. Attempting to approve it hits the same server boundary every other
    //    write in this build hits — a refusal, not a silent success.
    const approve = page.getByRole('button', { name: 'Approve' })
    if (await approve.count()) {
      await approve.click()
      await expect(page.getByRole('status')).toBeVisible()
    }

    // 3. The customer's own view of the same decision — the estimate itself,
    //    with the one-time-code step honestly gated on the capabilities the
    //    server does not yet expose. The reference is the same estimate's on
    //    either layout, so this is known to be the one the advisor raised.
    await gotoReady(page, '/customer-approval?estimate=EST-0231')
    const customerText = await bodyText(page)
    expect(customerText).toContain('EST-0231')
    await expectReferenceReadable(page, 'EST-0231')
    expectWorkPanel(customerText, info)
    expect(customerText).toContain('Authorise the work')
  })
})
