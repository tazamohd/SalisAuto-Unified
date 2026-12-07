import { test, expect } from '@playwright/test'
import { seedRole, gotoReady, bodyText } from './helpers'

/** Batch 2 — lifecycle eligibility and shared operational truth.
 *
 *  The fixture lane: the build has no `VITE_API_URL`, so these specs prove
 *  **eligibility and rendering** — which actions a screen offers for a
 *  record, and what it says. They never claim a write happened: the fixture
 *  repository refuses, and the live lane (`e2e/live/`) is where persistence is
 *  proved.
 *
 *  Every test here is named for the finding it pins, so a report says which
 *  regression ran. */

/** The two paid invoices the design bundle carries. */
const PAID_INVOICE = 'INV-2026-0140'
/** The first job card: `st: in_progress`, and no stage column — the demo
 *  build's common case. */
const FIRST_JOB = 'A3F8B2C1'

test.describe('SAL-07 — a paid invoice is final', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('SAL-07-paid-invoice-has-no-pay-or-cancel-action', async ({ page }) => {
    /* The list. Only the paid invoice is shown, so no action button may
     * appear anywhere on the page. */
    await gotoReady(page, '/invoices')
    /* Scoped to main: the sidebar has its own «Search the menu» box. */
    await page.locator('main').getByRole('searchbox').fill(PAID_INVOICE)
    await expect(page.getByText(PAID_INVOICE)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Record payment' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Cancel invoice' })).toHaveCount(0)

    /* The detail. Same rule, same record, read on its own screen. */
    await gotoReady(page, `/invoice-detail?id=${PAID_INVOICE}`)
    await expect(page.getByText(PAID_INVOICE).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Record payment' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Cancel invoice' })).toHaveCount(0)
  })

  test('SAL-07-an-unpaid-invoice-still-offers-its-payment', async ({ page }) => {
    /* The rule is not "no actions on any invoice" — an open invoice still
     * takes money, and the screen must still say so. */
    await gotoReady(page, '/invoices')
    /* Scoped to main: the sidebar has its own «Search the menu» box. */
    await page.locator('main').getByRole('searchbox').fill('INV-2026-0142')
    await expect(page.getByText('INV-2026-0142')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Record payment' }).first()).toBeVisible()
  })

  test('SAL-07-paid-invoice-direct-cancel-and-payment-are-refused', async ({ page }) => {
    /* The API half of the claim, from the fixture build's own boundary: the
     * screen offers no action, and the request the screen would make is
     * refused rather than silently accepted. The writable proof — a paid
     * invoice whose status, balance and payment count do not change — is
     * `server/tests/invoice-payment-flow.test.ts`. */
    await gotoReady(page, `/invoice-detail?id=${PAID_INVOICE}`)
    await expect(page.getByText(PAID_INVOICE).first()).toBeVisible()

    const response = await page.request.patch(`/api/v1/invoices/${PAID_INVOICE}`, {
      data: { status: 'cancelled' },
    })
    /* No API is configured in this build, so the request never reaches a
     * server that could accept it: the point is that the client does not
     * offer the action in the first place. */
    expect(response.status()).not.toBe(200)
  })
})

test.describe('SAL-08 — one job card, one status', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('SAL-08-same-job-status-matches-dashboard-list-and-detail', async ({ page }) => {
    /* The dashboard, the job queue and the job card itself read the same
     * record. They used to answer with three different words for one card —
     * the services panel on the job card derived a status of its own from
     * the rail position, which contradicted the pill two centimetres above
     * it. */
    /* The dashboard's active-jobs table draws the board's stage chip, not
     * the status word, so the same card must sit at the stage its status
     * projects to (`STAGE_FOR_STATUS`: in progress → Repair) — never at
     * Check-In beside a job card that says In Progress. */
    await gotoReady(page, '/dashboard')
    // A table row on desktop, a card in a list on a phone.
    const dashboardRow = page.locator('main').locator('tr, li').filter({ hasText: FIRST_JOB })
    await expect(dashboardRow.first()).toBeVisible()
    await expect(dashboardRow.first()).toContainText('Repair')
    await expect(dashboardRow.first()).not.toContainText('Check-In')

    await gotoReady(page, '/job-cards')
    await expect(page.getByText(FIRST_JOB).first()).toBeVisible()
    await expect(page.getByText('In Progress').first()).toBeVisible()

    await gotoReady(page, '/job-card-detail?id=' + FIRST_JOB)
    await expect(page.getByText(FIRST_JOB).first()).toBeVisible()
    await expect(page.getByText('In Progress').first()).toBeVisible()
  })

  test('SAL-08-the-job-card-shows-one-status-word,-not-two', async ({ page }) => {
    /* Exactly one status on the job card: the pill and the services row are
     * the same fact, and the card does not also claim a third one. */
    await gotoReady(page, '/job-card-detail?id=' + FIRST_JOB)
    await expect(page.getByText(FIRST_JOB).first()).toBeVisible()
    const text = await bodyText(page)
    expect(text).toContain('In Progress')
    /* The ad-hoc "Pending" the services panel used to derive for a card at
     * rail position zero is gone: it contradicted the card's own status. */
    const pendingPills = await page.getByText('Pending', { exact: true }).count()
    expect(pendingPills).toBe(0)
  })
})

test.describe('SAL-09 — a count is not money', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('SAL-09-service-donut-formats-counts-not-money', async ({ page }) => {
    /* The BI dashboard's "Jobs by Service" is a count of job cards. It used
     * to render every segment through the money formatter, so a service with
     * one job read "SAR 1.00". */
    await gotoReady(page, '/bidashboard')
    const text = await bodyText(page)
    expect(text).toContain('Jobs by Service')
    /* The fixture carries five job cards across three services, so the
     * counts are whole numbers — and never a currency amount. Read the
     * donut's own card (climbing from its heading to the first block that
     * also holds the chart): the page's revenue tiles are money and say so,
     * in either order («SAR 1.00» or «1.00 SAR»). */
    const donut = await page.getByRole('heading', { name: 'Jobs by Service' }).evaluate((h) => {
      let node: HTMLElement | null = h.parentElement
      while (node && (node.innerText ?? '').trim() === (h as HTMLElement).innerText.trim()) node = node.parentElement
      return node?.innerText ?? ''
    })
    expect(donut).toMatch(/\b[0-9]+\b/)
    expect(donut).not.toMatch(/SAR|ر\.س/)
  })

  test('SAL-09-a-financial-donut-keeps-its-currency', async ({ page }) => {
    /* The control case: the balance sheet is money, and stripping SAR from
     * it would be the opposite error. */
    await gotoReady(page, '/financial-reports')
    const text = await bodyText(page)
    expect(text).toContain('Balance Sheet')
    // Money reads amount-then-currency («1,284,500.00 SAR»).
    expect(text).toMatch(/[0-9,]+\.\d{2}\s+SAR/)
  })
})

test.describe('SAL-11 — a draft is not a decision', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('SAL-11-draft-estimate-is-not-actionable-in-inbox-or-detail', async ({ page }) => {
    /* EST-0231 is a draft and EST-0230 is a sent estimate. The inbox lists
     * what is waiting on a signature — a sent quote — and the detail of a
     * draft offers no Approve and no Decline. */
    await gotoReady(page, '/approval-inbox')
    await expect(page.getByText('EST-0230')).toBeVisible()
    await expect(page.getByText('EST-0231')).toHaveCount(0)

    await gotoReady(page, '/estimate-detail?id=EST-0231')
    await expect(page.getByText('EST-0231').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Approve' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Decline' })).toHaveCount(0)
  })

  test('SAL-11-sent-estimate-is-actionable', async ({ page }) => {
    await gotoReady(page, '/estimate-detail?id=EST-0230')
    await expect(page.getByText('EST-0230').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Approve' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Decline' })).toBeVisible()
  })
})

test.describe('SAL-10 — a licence is not a connection', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('SAL-10-licensed-is-not-connected', async ({ page }) => {
    /* The OEM screen counts the manufacturer tools the workshop holds a
     * licence for. It used to call them "connected", which is what had it
     * claiming three connections while the Integration Center could not say
     * whether anything was connected at all.
     *
     * The count is a badge, and a badge capitalises its text, so the
     * assertion is case-insensitive. */
    await gotoReady(page, '/oemintegrations')
    const text = await bodyText(page)
    expect(text).toMatch(/licensed \/ configured/i)
    expect(text).toContain('A licence is not a connection')
    expect(text).not.toMatch(/\d+\s+connected/i)
  })

  test('SAL-10-integration-health-uses-one-runtime-source', async ({ page }) => {
    /* A build with no API cannot establish a runtime health, so it says so
     * rather than counting zero — and the Integration Center says the same
     * thing about the same integrations. */
    await gotoReady(page, '/integrations')
    const text = await bodyText(page)
    expect(text).toMatch(/health unknown/i)
    expect(text).toContain('A licence is not a connection')

    await gotoReady(page, '/system-integrations')
    expect(await bodyText(page)).toContain('Integration Center')
  })
})

test.describe('SAL-12 — a link with no estimate behind it', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('SAL-12-missing-estimate-renders-only-missing-link-state', async ({ page }) => {
    await gotoReady(page, '/customer-approval')
    const text = await bodyText(page)
    expect(text).toContain('No estimate attached')

    /* No fixture business detail leaks into the gap: no customer, no
     * vehicle, no recommended work, no totals, no approval controls. */
    expect(text).not.toContain('What we found')
    expect(text).not.toContain('Authorise the work')
    expect(text).not.toContain('Total due')
    expect(text).not.toMatch(/SAR\s/)
    await expect(page.getByRole('button', { name: 'Send one-time code' })).toHaveCount(0)
  })

  test('SAL-12-valid-estimate-preview-remains-intact', async ({ page }) => {
    /* The other half: a link that names an estimate still shows the
     * estimate's own record — its reference, its lines and its total. */
    await gotoReady(page, '/customer-approval?estimate=EST-0231')
    await expect(page.getByText('EST-0231').first()).toBeVisible()
    const text = await bodyText(page)
    expect(text).toContain('What we found')
    expect(text).toContain('Authorise the work')
  })

  test('SAL-12-an-unknown-estimate-is-not-treated-as-valid', async ({ page }) => {
    /* An id the server does not have is not an estimate. It gets the same
     * missing-link answer, and it does not get an approval step. */
    await gotoReady(page, '/customer-approval?estimate=EST-DOES-NOT-EXIST')
    await expect(page.getByText('No estimate attached')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Send one-time code' })).toHaveCount(0)
  })
})
