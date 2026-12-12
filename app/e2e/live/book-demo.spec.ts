/** Live lane: Book a Demo from the real page, into the real database.
 *
 *  The component tests prove the request shape and the server suite proves
 *  the route; neither shows the two joined. This does: the public page, built
 *  against the local API, submits through the form, the request is observed
 *  on the wire and its status read, success is asserted only after the server
 *  accepted it, and the lead is then read straight from PostgreSQL —
 *  `public_leads` has no read API — inside the organization the server is
 *  configured to file public leads under. The same run, the same row.
 *
 *  Nothing here reaches a real person: the local API runs with the log email
 *  transport, so whatever notification the lead would raise stays on disk.
 *
 *  The database is read by `public-lead-row.mjs`, a read-only probe that
 *  prints what it found without a name, address, phone or message. */
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { expect, test, uniq } from './fixtures'

/** The one organization public leads are filed under, as the seed names it. */
const LEAD_ORG = '01JAAAAAAAAAAAAAAAAAAAAAA1'
const LEAD_SOURCE = 'Website — Book a Demo'
const PROBE = fileURLToPath(new URL('./public-lead-row.mjs', import.meta.url))

interface LeadRow {
  id: string
  orgId: string
  source: string
  status: string
  hasEmail: boolean
  hasPhone: boolean
  hasCompany: boolean
  messageMatches: boolean
  createdAt: string
}

/** What the database holds for the leads a run marked, read-only. */
function leadsOnFile(marker: string): LeadRow[] {
  const out = execFileSync(process.execPath, [PROBE, marker], { encoding: 'utf8', env: process.env })
  return (JSON.parse(out.trim()) as { count: number; rows: LeadRow[] }).rows
}

async function fillForm(page: import('@playwright/test').Page, marker: string) {
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill(`Book Demo Evidence ${marker.slice(-6)}`)
  await page.getByRole('textbox', { name: 'Email', exact: true }).fill(`book-demo-${marker}@example.sa`)
  await page.getByRole('textbox', { name: 'Phone', exact: true }).fill(`+966 5${marker.slice(-8)}`)
  await page.getByRole('textbox', { name: 'Company Name', exact: true }).fill(`Evidence Garage ${marker.slice(-6)}`)
  await page.getByRole('textbox', { name: 'Preferred Date', exact: true }).fill('2026-12-15')
  await page.getByRole('combobox', { name: 'Preferred Time' }).selectOption({ label: 'Morning' })
  await page.getByRole('textbox', { name: 'Message', exact: true }).fill(`Browser evidence marker ${marker}.`)
  /* The agreement to be contacted: the server refuses a submission without
   * it, so the live path has to tick it like a visitor would. */
  await page.getByRole('checkbox', { name: /agree to be contacted/i }).check()
}

const leadPosts = (page: import('@playwright/test').Page) => {
  const urls: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().includes('/api/v1/public/leads')) urls.push(request.url())
  })
  return urls
}

test.describe('Live API — Book a Demo', () => {
  test('the page submits, the server accepts, and the lead is on file in the expected organization', async ({ page }, testInfo) => {
    const marker = uniq(testInfo)

    await page.goto('/public-portal/book-demo')
    await expect(page.getByRole('form', { name: 'Book a demo form' })).toBeVisible()
    await fillForm(page, marker)

    /* The request is observed on the wire, not inferred from the page: one
     * POST to the public leads route, answered 202 by the local API. */
    const posted = page.waitForResponse(
      (response) => response.request().method() === 'POST' && response.url().includes('/api/v1/public/leads'),
    )
    await page.getByRole('button', { name: 'Book Demo', exact: true }).click()
    const response = await posted
    expect(response.status(), await response.text()).toBe(202)

    /* Success appears only now, after the server accepted the request. */
    await expect(page.getByRole('status')).toContainText('Demo request submitted.')
    await expect(page.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue('')

    /* The lead is on file, in the organization the server files public leads
     * under, with the source that distinguishes Book a Demo from Contact and
     * Request Demo at intake, and every contact field present. */
    const rows = leadsOnFile(marker)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      orgId: LEAD_ORG,
      source: LEAD_SOURCE,
      status: 'new',
      hasEmail: true,
      hasPhone: true,
      hasCompany: true,
      messageMatches: true,
    })

    /* Saved beside the trace: the response status and the redacted database
     * row, from this run. */
    const evidence = { marker, responseStatus: response.status(), requestUrl: response.url(), row: rows[0] }
    console.log(`BOOK_DEMO_LEAD ${JSON.stringify(evidence)}`)
    await testInfo.attach('book-demo-lead', { body: JSON.stringify(evidence, null, 2), contentType: 'application/json' })
    await page.screenshot({ path: testInfo.outputPath('book-demo-submitted.png'), fullPage: true })
  })

  test('invalid input creates no lead: no request leaves the browser', async ({ page }, testInfo) => {
    const marker = uniq(testInfo)
    const posts = leadPosts(page)

    await page.goto('/public-portal/book-demo')
    await page.getByRole('textbox', { name: 'Name', exact: true }).fill(`Invalid Evidence ${marker.slice(-6)}`)
    /* An address that is not one, and nothing else: the form's own rules
     * refuse it before any request is made. */
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill('not-an-address')
    await page.getByRole('button', { name: 'Book Demo', exact: true }).click()

    await expect(page.getByRole('alert')).toContainText('Please fix the following before submitting:')
    expect(posts).toHaveLength(0)
    /* And nothing is on file. */
    expect(leadsOnFile(marker)).toHaveLength(0)
    console.log(`BOOK_DEMO_INVALID ${JSON.stringify({ marker, posts: posts.length, rows: 0 })}`)
  })

  test('an API failure keeps the form recoverable, and the retry then succeeds', async ({ page }, testInfo) => {
    const marker = uniq(testInfo)

    await page.goto('/public-portal/book-demo')
    await fillForm(page, marker)

    /* The first submission is answered by a failure the server would give
     * if it could not file the lead. */
    await page.route('**/api/v1/public/leads', (route) =>
      route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: { message: 'Leads cannot be filed right now.' } }) }),
    )
    await page.getByRole('button', { name: 'Book Demo', exact: true }).click()
    await expect(page.getByRole('alert')).toContainText('Your request did not go through.')
    await expect(page.getByRole('alert')).toContainText('Leads cannot be filed right now.')
    /* Recoverable: every field still holds what was typed, and the button is
     * offered again. */
    await expect(page.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue(`Book Demo Evidence ${marker.slice(-6)}`)
    await expect(page.getByRole('textbox', { name: 'Message', exact: true })).toHaveValue(`Browser evidence marker ${marker}.`)
    await expect(page.getByRole('button', { name: 'Book Demo', exact: true })).toBeEnabled()
    /* Nothing reached the database while the API was failing. */
    expect(leadsOnFile(marker)).toHaveLength(0)

    /* The same form, submitted again once the API answers, files the lead. */
    await page.unroute('**/api/v1/public/leads')
    const posted = page.waitForResponse((response) => response.request().method() === 'POST' && response.url().includes('/public/leads'))
    await page.getByRole('button', { name: 'Book Demo', exact: true }).click()
    expect((await posted).status()).toBe(202)
    await expect(page.getByRole('status')).toContainText('Demo request submitted.')
    expect(leadsOnFile(marker)).toHaveLength(1)
  })

  test('a double click while saving creates one lead', async ({ page }, testInfo) => {
    const marker = uniq(testInfo)
    const posts = leadPosts(page)

    await page.goto('/public-portal/book-demo')
    await fillForm(page, marker)

    /* The response is held back so the form is still saving when the second
     * click lands. */
    let release: () => void = () => {}
    const held = new Promise<void>((resolve) => { release = resolve })
    await page.route('**/api/v1/public/leads', async (route) => {
      await held
      await route.continue()
    })
    const button = page.getByRole('button', { name: 'Book Demo', exact: true })
    await button.dblclick()
    await expect(page.getByRole('button', { name: 'Sending…' })).toBeDisabled()
    release()

    const accepted = await page.waitForResponse((response) => response.request().method() === 'POST' && response.url().includes('/public/leads'))
    expect(accepted.status()).toBe(202)
    await expect(page.getByRole('status')).toContainText('Demo request submitted.')
    /* One request left the browser… */
    expect(posts).toHaveLength(1)
    /* …and one lead is on file. */
    const rows = leadsOnFile(marker)
    expect(rows).toHaveLength(1)
    console.log(`BOOK_DEMO_DOUBLE_CLICK ${JSON.stringify({ marker, posts: posts.length, rows: rows.length, responseStatus: accepted.status() })}`)
  })
})
