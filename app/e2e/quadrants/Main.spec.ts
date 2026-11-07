import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'

/** Main — the dashboard — in all four theme × direction quadrants.
 *
 *  Named for the canvas, because that is the name `check-design-coverage.mjs`
 *  looks for: the boards are `Main.dc.html` (desktop) and
 *  `Dashboard.Mobile.dc.html` (phone), and the registry entry is `Dashboard`
 *  at `/dashboard`. Seeded as `owner`, the role the board is drawn for — the
 *  other staff roles keep their own role dashboards inside the same chrome.
 *
 *  Nothing here is located by a label: every string is translated, so a name
 *  matcher passes in `light-en` and matches nothing in either `-ar` quadrant.
 *
 *  The e2e build has no API, so every figure that is a server aggregate reads
 *  as a dash and the board says why once. That is asserted, because a count
 *  taken from the fixture page instead would look exactly like a real one. */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }

async function open(
  browser: Browser,
  info: Parameters<typeof quadrant>[0],
  viewport: { width: number; height: number } = PHONE,
) {
  const { theme, lang } = quadrant(info)
  const context = await browser.newContext({ viewport, colorScheme: theme })
  await seedRole(context, 'owner')
  await seedTheme(context, theme)
  // After seedRole, which pins English.
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, '/dashboard')
  return { context, page, theme, lang }
}

test.describe('Main — mobile', () => {
  test('renders the board\'s three regions, and only one of them scrolls', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // The navy header carries the page's only h1; `/dashboard` is in
      // OWNS_MOBILE_CHROME, so the shell draws none above it.
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      // The key figures, as one labelled region of four tiles.
      const figures = page.locator('section[aria-label]').first()
      await expect(figures).toBeVisible()
      await expect(figures.locator(':scope > *')).toHaveCount(4)
      // The pipeline: six stage tiles, each a link to its stage screen.
      await expect(page.locator('ol > li > a')).toHaveCount(6)
      // The tab bar: three destinations and the drawer opener.
      const tabs = page.locator('[data-shell-nav="tabs"]')
      await expect(tabs).toBeVisible()
      await expect(tabs.getByRole('button')).toHaveCount(1)
      await expect(tabs.getByRole('link')).toHaveCount(3)

      const mainScrollsY = await page.evaluate(() => {
        const main = document.querySelector('main')
        if (!main) return 'no main'
        const overflowY = getComputedStyle(main).overflowY
        return /(auto|scroll)/.test(overflowY) && main.scrollHeight > main.clientHeight + 1
      })
      expect(mainScrollsY).toBe(false)
    } finally {
      await context.close()
    }
  })

  test('mirrors and themes itself from the seeded session', async ({ browser }, info) => {
    const { context, page, theme, lang } = await open(browser, info)
    try {
      await expect
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(theme === 'dark')
      await expect
        .poll(() => page.evaluate(() => document.documentElement.dir))
        .toBe(lang === 'ar' ? 'rtl' : 'ltr')
    } finally {
      await context.close()
    }
  })

  test('fits the phone, with nothing spilling sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(1)
    } finally {
      await context.close()
    }
  })
})

test.describe('Main — desktop', () => {
  test('renders the board\'s blocks inside the shell\'s chrome, not the phone\'s', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, DESKTOP)
    try {
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('[data-shell-nav="tabs"]')).toHaveCount(0)
      await expect(page.locator('section[aria-label]').first().locator(':scope > *')).toHaveCount(4)
      await expect(page.locator('ol > li > a')).toHaveCount(6)
      // The active job cards: four columns — the board's plate is absent
      // because a job row carries none, and a fifth header would mean
      // something had been filled in.
      const table = page.getByRole('table')
      await expect(table).toBeVisible()
      await expect(table.getByRole('columnheader')).toHaveCount(4)
      expect(await table.locator('tbody tr').count()).toBeGreaterThan(0)
      const body = await table.innerText()
      expect(body).not.toMatch(/\b[A-Z]{3}[  ]\d{4}\b/)
    } finally {
      await context.close()
    }
  })

  test('shows a dash, never a fixture count, where the figure is a server aggregate', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, DESKTOP)
    try {
      const figures = page.locator('section[aria-label]').first()
      // Open, ready and revenue are server aggregates, absent in a build with
      // no API. Awaiting approval is the server's `page.total`, which the
      // demo repository also answers, so it is a number.
      const values = figures.locator('.font-display')
      await expect(values).toHaveCount(4)
      await expect(values.nth(0)).toHaveText('—')
      await expect(values.nth(1)).toHaveText(/^\d+$/)
      await expect(values.nth(2)).toHaveText('—')
      await expect(values.nth(3)).toHaveText('—')
      // The pipeline tiles likewise.
      for (const tile of await page.locator('ol > li > a .font-display').all()) {
        await expect(tile).toHaveText('—')
      }
    } finally {
      await context.close()
    }
  })

  test('fits 1280 with nothing spilling sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, DESKTOP)
    try {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(1)
    } finally {
      await context.close()
    }
  })
})
