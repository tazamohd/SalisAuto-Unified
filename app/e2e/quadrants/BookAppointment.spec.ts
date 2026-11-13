import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'

/** BookAppointment, in all four theme × direction quadrants.
 *
 *  The boards are `BookAppointment{,.Mobile}.dc.html`; the screen takes the
 *  canvas name and is routed at `/book-appointment`.
 *
 *  SCOPE. Both compositions on the demo build. Multi-service picking with
 *  durations and a price, the reminder ticks, the notes, the "closed" day,
 *  the suggested bay and the booking number are deliberately absent; see
 *  WAVE-0.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 720 }

async function open(
  browser: Browser,
  info: Parameters<typeof quadrant>[0],
  viewport: { width: number; height: number } = DESKTOP,
) {
  const { theme, lang } = quadrant(info)
  const context = await browser.newContext({ viewport, colorScheme: theme })
  await seedRole(context, 'frontdesk')
  await seedTheme(context, theme)
  // After seedRole, which pins English.
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, '/book-appointment')
  return { context, page, theme, lang }
}

test.describe('BookAppointment — desktop', () => {
  test('renders the board’s trail, three sections and the summary', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // The trail, then the page itself — a span, not a link, so the
      // sidebar's own `aria-current` link is not what this finds.
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      const main = page.locator('main')
      // Customer & vehicle, service, day & time — then the summary.
      await expect(main.locator('form section h2')).toHaveCount(3)
      await expect(main.locator('form aside h2')).toHaveCount(1)
      // The day strip and the time grid.
      await expect(main.getByRole('radiogroup')).toHaveCount(2)
      await expect(main.getByRole('radiogroup').first().getByRole('radio')).toHaveCount(7)
      // One submit: the confirm.
      await expect(main.locator('button[type="submit"]')).toHaveCount(1)
    } finally {
      await context.close()
    }
  })

  test('picks a time on the grid', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const slot = page.locator('main [role="radiogroup"]').nth(1).getByRole('radio').nth(4)
      await slot.click()
      await expect(slot).toHaveAttribute('aria-checked', 'true')
    } finally {
      await context.close()
    }
  })

  test('fits 1280 with nothing spilling sideways', async ({ browser }, info) => {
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

test.describe('BookAppointment — mobile', () => {
  test('owns its chrome: sub-header, one scroller, action bar', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      // In OWNS_MOBILE_CHROME: this screen's own header is the top of the
      // viewport, holding the back link and the navigation opener. Counted, not
      // named.
      const header = page.locator('header').first()
      await expect(header).toBeVisible()
      await expect(header.getByRole('button')).toHaveCount(1)
      await expect(header.getByRole('link')).toHaveCount(1)
      await expect(header.getByRole('heading', { level: 1 })).toHaveCount(1)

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

  test('keeps the confirm in the action bar, inside the form', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      await expect(page.locator('form button[type="submit"]')).toHaveCount(1)
      await expect(page.locator('form button[type="submit"]')).toBeInViewport()
    } finally {
      await context.close()
    }
  })

  test('fits the phone with nothing spilling sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(1)
    } finally {
      await context.close()
    }
  })

  test('mirrors and themes itself from the seeded session', async ({ browser }, info) => {
    const { context, page, theme, lang } = await open(browser, info, PHONE)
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
})
