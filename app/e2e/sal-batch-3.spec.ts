import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { test, expect, type Page } from '@playwright/test'
import { seedRole, seedLanguage, gotoReady, bodyText } from './helpers'

/** Batch 3 — public truth, routing, landmarks and legal links.
 *
 *  The fixture lane: no API is configured, so these prove **what the public
 *  surface says and where it goes** — never a write, a delivery or a claim
 *  about a server. The deploy-time half of each finding (the hosting configs
 *  and the deployed artifact) is checked where it actually lives: the config
 *  files are read here, because that is the thing that decides what a host
 *  does with `/`.
 *
 *  Every test is named for the finding it pins, so a report says which
 *  regression ran. */

const e2eDir = path.dirname(fileURLToPath(import.meta.url))
const appDir = path.resolve(e2eDir, '..')
const repoRoot = path.resolve(appDir, '..')

const read = (relative: string): string =>
  readFileSync(path.join(repoRoot, relative), 'utf8')

/** The absolute audit claims the public surface must not make. */
const ABSOLUTE_AUDIT_CLAIM = [
  /an audit row for every change/i,
  /every change, every refusal/i,
  /every change is audited/i,
  /audits every change/i,
]

/** Click a link that may open a new tab, and come back either way. */
async function activateLink(page: Page, link: import('@playwright/test').Locator) {
  const popup = page.waitForEvent('popup', { timeout: 3_000 }).catch(() => null)
  await link.click()
  const opened = await popup
  if (opened) {
    await opened.close()
  } else {
    await page.goBack()
  }
}

test.describe('SAL-13 — public capability claims', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('SAL-13-feature-claims-match-approved-capability-wording', async ({ page, context }) => {
    await gotoReady(page, '/public-portal/features')
    const text = await bodyText(page)

    /* A capability that is in testing, planned or in development says so. The
     * unqualified version of these three lines is what the deployed page
     * showed, and it is a promise the release does not make. */
    expect(text).toMatch(/in testing, not yet available/i)
    expect(text).toMatch(/planned for a future release/i)
    expect(text).toMatch(/in development, not yet published/i)

    /* And in Arabic too: a qualification that exists only in English leaves
     * the Arabic visitor reading an unqualified promise. */
    await seedLanguage(context, 'ar')
    await gotoReady(page, '/public-portal/features')
    const arabic = await bodyText(page)
    expect(arabic).toMatch(/قيد الاختبار/)
    expect(arabic).toMatch(/قيد التطوير/)
  })
})

test.describe('SAL-14 — the audit-trail scope', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('SAL-14-faq-and-security-audit-scope-agree', async ({ page }) => {
    /* One precise statement, used by both pages: the job-card lifecycle is
     * recorded, and the extension to every module is in progress. */
    const scope = /recorded against the job-card lifecycle/i

    await gotoReady(page, '/public-portal/faq')
    const faq = await bodyText(page)
    await gotoReady(page, '/public-portal/security')
    const security = await bodyText(page)

    expect(faq).toMatch(scope)
    expect(security).toMatch(scope)
    expect(faq).toMatch(/in progress/i)
    expect(security).toMatch(/in progress/i)

    /* Neither page claims a coverage the other does not. */
    for (const text of [faq, security]) {
      for (const claim of ABSOLUTE_AUDIT_CLAIM) {
        expect(text, claim.source).not.toMatch(claim)
      }
    }
  })
})

test.describe('SAL-15 — where the bare domain goes', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('SAL-15-root-resolves-to-approved-destination', async ({ page }) => {
    /* The SPA's own root. */
    await gotoReady(page, '/')
    await expect(page).toHaveURL(/\/public-portal\/landing/)

    /* And every hosting config encodes the same decision — one approved
     * destination, not one per host. The campaign stays reachable at its own
     * URL; what the bare domain does is a release decision, and the configs
     * are where it is written down. */
    const appVercel = JSON.parse(read('app/vercel.json')) as {
      redirects?: { source: string; destination: string }[]
    }
    const rootRedirect = appVercel.redirects?.find((r) => r.source === '/')
    expect(rootRedirect, 'app/vercel.json must not redirect the bare domain away from the product').toBeUndefined()

    /* The other three hosts serve the SPA, so React's route decides — and
     * none of them redirects the bare domain either. */
    expect(read('vercel.json')).not.toMatch(/"source"\s*:\s*"\/"/)
    expect(read('netlify.toml')).not.toMatch(/from\s*=\s*"\/"/)
    expect(read('nginx.conf')).not.toMatch(/location\s+=\s*"\/"/)
  })

  test('SAL-15-concept-and-product-metrics-remain-distinct', async ({ page }) => {
    /* The 2030 pages are a concept, and they say so where the figures are.
     * A concept page that reads like a metrics dashboard would be the
     * opposite of the point. */
    await page.goto('/2030/')
    expect(await bodyText(page)).toMatch(/ILLUSTRATIVE FIGURES/i)

    await page.goto('/2030/ar/')
    expect(await bodyText(page)).toMatch(/أرقام توضيحية/)
  })
})

test.describe('SAL-16 — one main, one skip target', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('SAL-16-find-garage-has-one-main-and-unique-skip-target', async ({ page }) => {
    await gotoReady(page, '/find-a-garage')

    /* The shell owns the page's <main> and its id. A second one inside the
     * screen gives a screen reader two landmarks and two skip targets. */
    await expect(page.locator('main')).toHaveCount(1)
    await expect(page.locator('#main-content')).toHaveCount(1)

    /* And the skip link still moves focus to it. */
    await page.keyboard.press('Tab')
    const skip = page.getByRole('link', { name: 'Skip to main content' })
    await expect(skip).toBeFocused()
    await skip.press('Enter')
    await expect(page.locator('#main-content')).toBeFocused()
  })
})

test.describe('SAL-17 — the legal links in registration', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('SAL-17-staff-and-customer-registration-expose-working-legal-links', async ({ page }) => {
    /* The staff registration. The customer registration only reaches its
     * details step with an API behind it and a garage chosen, so its half of
     * this regression lives in `tests/component/registration-legal-links.
     * test.tsx`, where that state can be reached. */
    await gotoReady(page, '/register')

    const terms = page.getByRole('link', { name: 'Terms & Conditions' })
    const privacy = page.getByRole('link', { name: 'Privacy Policy' })
    await expect(terms).toHaveAttribute('href', '/terms-conditions')
    await expect(privacy).toHaveAttribute('href', '/privacy-policy')

    /* The consent control and the legal links are separate: no link inside
     * the checkbox, so activating one cannot consent on the user's
     * behalf. */
    const nested = await page.evaluate(() => {
      const box = document.querySelector('[role="checkbox"]')
      const link = document.querySelector('a[href="/terms-conditions"]')
      return Boolean(box && link && box.contains(link))
    })
    expect(nested).toBe(false)

    /* And clicking a link leaves the consent untouched. */
    const checkbox = page.getByRole('checkbox')
    await expect(checkbox).toHaveAttribute('aria-checked', 'false')
    await activateLink(page, terms)
    await expect(checkbox).toHaveAttribute('aria-checked', 'false')

    /* The document itself is reachable, and is a document rather than a
     * 404. */
    await gotoReady(page, '/terms-conditions')
    await expect(page.locator('main')).toHaveCount(1)
  })
})

test.describe('SAL-24 — the templates brand action', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('SAL-24-templates-brand-action-never-resolves-to-404', async ({ page }) => {
    await gotoReady(page, '/templates')

    /* The screen is the screen, not a 404. */
    await expect(page).toHaveURL(/\/templates/)
    await expect(page.locator('main')).toHaveCount(1)

    /* And it carries no link to a destination that does not exist. The
     * branded-document flow is a dialog on this screen; it is not a route. */
    const hrefs = await page
      .locator('a[href]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('href')))
    expect(hrefs).not.toContain('/brand-identity')
  })
})
