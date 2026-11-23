import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectInBottomActionBar, expectShellAppBar, say } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'

/** AppointmentsCalendar, in all four theme × direction quadrants.
 *
 *  The boards are `AppointmentsCalendar{,.Mobile}.dc.html`; the screen is
 *  registered as `AppointmentCalendar` at `/appointment-calendar`, and the
 *  gate's `REGISTRY_ALIAS` ties the two together.
 *
 *  SCOPE. Both compositions on the demo build, whose fixture bookings carry no
 *  date and so sit on today. The board's open-slot count, the caller's phone,
 *  the blocked-bay treatment and the suggestion card are deliberately absent;
 *  see WAVE-0.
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
  await gotoReady(page, '/appointment-calendar')
  return { context, page, theme, lang }
}

test.describe('AppointmentsCalendar — desktop', () => {
  test('renders the board’s trail, toolbar, grid and panel', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // The trail, then the page itself — a span, not a link, so the
      // sidebar's own `aria-current` link is not what this finds.
      const crumbs = page.locator('nav').filter({ has: page.locator('span[aria-current="page"]') })
      await expect(crumbs.locator('span[aria-current="page"]')).toBeVisible()
      await expect(crumbs.getByRole('link')).toHaveCount(1)
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      const main = page.locator('main')
      // View (day / week) and grouping (bays / technicians).
      await expect(main.getByRole('tablist')).toHaveCount(2)
      // The booking link and the arrivals link.
      await expect(main.locator('a[href="/book-appointment"]')).toHaveCount(1)
      await expect(main.locator('a[href="/reception-queue"]')).toHaveCount(1)
      // The picked-booking panel beside the grid.
      await expect(main.locator('aside')).toHaveCount(1)
      // The board's fixture phone numbers never leak in anywhere.
      expect(await main.innerText()).not.toMatch(/\+966 5\d/)
      // A booked customer's name belongs only on the grid's booking blocks
      // and in the picked-booking panel — nowhere else on the page.
      const outsideBookings = await main.evaluate((el) => {
        const copy = el.cloneNode(true) as HTMLElement
        copy.querySelectorAll('aside, button[aria-pressed]').forEach((n) => n.remove())
        return copy.textContent ?? ''
      })
      expect(outsideBookings).not.toMatch(/ليلى السليمان|Layla Al-Sulaiman/)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('opens a booking in the panel when its block is pressed', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      const block = page.locator('main button[aria-pressed]').first()
      await expect(block).toBeVisible()
      await block.click()
      await expect(block).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator('main aside h2')).toHaveCount(1)
      await expectNoEndpointText(page)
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
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('AppointmentsCalendar — mobile', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, the arrivals link and the booking action, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Appointments'))

      // The arrivals link sits beside the page title now, and booking is the
      // action bar's primary.
      await expect(page.locator('main a[href="/reception-queue"]')).toHaveCount(1)
      await expectInBottomActionBar(page, page.locator('main a[href="/book-appointment"]'))

      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(sideways).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('draws the five-day strip and the booking action', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      await expect(page.locator('[role="tablist"]').first().getByRole('tab')).toHaveCount(5)
      await expect(page.locator('a[href="/book-appointment"]')).toHaveCount(1)
      await expectNoEndpointText(page)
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
      await expectNoEndpointText(page)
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
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
