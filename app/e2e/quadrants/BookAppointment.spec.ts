import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { expectShellAppBar, say } from '../shell-app-bar'
import { expectNoEndpointText } from '../not-available'

/** BookAppointment, in all four theme × direction quadrants.
 *
 *  The boards are `BookAppointment{,.Mobile}.dc.html`; the screen takes the
 *  canvas name and is routed at `/book-appointment`.
 *
 *  SCOPE. Both compositions on the demo build. Its services carry no time or
 *  price, so the totals and the booking number are pinned in
 *  `book-appointment-page.test.tsx` and the live spec. The reminder ticks and the closed day need a server,
 *  and are pinned in `book-appointment-page.test.tsx`.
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
      // The service tiles, the day strip and the time grid; the note.
      await expect(main.getByRole('group').getByRole('checkbox')).toHaveCount(8)
      await expect(main.getByRole('radiogroup')).toHaveCount(2)
      await expect(main.getByRole('radiogroup').first().getByRole('radio')).toHaveCount(7)
      await expect(main.locator('form aside textarea[name="notes"]')).toHaveCount(1)
      // One submit: the confirm.
      await expect(main.locator('button[type="submit"]')).toHaveCount(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('picks a time on the grid', async ({ browser }, info) => {
    const { context, page } = await open(browser, info)
    try {
      // The second day: today's early times may have passed.
      await page.locator('main [role="radiogroup"]').nth(0).getByRole('radio').nth(1).click()
      const slot = page.locator('main [role="radiogroup"]').nth(1).getByRole('radio').nth(4)
      await slot.click()
      await expect(slot).toHaveAttribute('aria-checked', 'true')
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('confirms a filled booking — on the demo build, the refusal in the reader’s language and no confirmation', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info)
    try {
      const form = page.locator('main form')
      await form.locator('input[name="customerName"]').fill('Test Customer')
      await form.locator('input[name="plate"]').fill('RUH 1234')
      await form.locator('select[name="vehicleBrand"]').selectOption('toyota')
      await form.locator('select[name="vehicleYear"]').selectOption('2020')
      const services = form.getByRole('group').getByRole('checkbox')
      for (const index of [0, 1]) {
        await services.nth(index).click()
        await expect(services.nth(index)).toHaveAttribute('aria-checked', 'true')
      }
      await form.locator('input[name="bay"]').fill('Bay 1')
      const day = form.getByRole('radiogroup').nth(0).getByRole('radio').nth(1)
      await day.click()
      await expect(day).toHaveAttribute('aria-checked', 'true')
      const slot = form.getByRole('radiogroup').nth(1).getByRole('radio').nth(4)
      await slot.click()
      await expect(slot).toHaveAttribute('aria-checked', 'true')
      await form.locator('button[type="submit"]').click()
      /* The demo build's repository refuses every write (D1); the form says
       * so with the refusal's own bilingual text, and no "Booking made"
       * confirmation follows. `workshop-schedule.test.tsx` pins the success
       * path against a stubbed server answer. */
      const refusal = say(lang, "This build shows demo data. Saving needs the workshop's server, which this build is not connected to.")
      await expect(page.getByText(refusal, { exact: true }).first()).toBeVisible()
      await expect(page.getByText(say(lang, 'Booking made'), { exact: true })).toHaveCount(0)
      await expect(form.locator('button[type="submit"]')).toBeVisible()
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

test.describe('BookAppointment — mobile', () => {
  test('sits under the shell’s app bar: one navy bar with its title and menu, one h1, no sideways overflow', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, PHONE)
    try {
      // The shell's one navy app bar, titled by the screen through
      // `useMobileAppBar`, and its menu opener; no navy header of the
      // screen's own, and one `h1` on the page.
      await expectShellAppBar(page, say(lang, 'Book appointment'))

      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(sideways).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('keeps the confirm in the action bar, inside the form', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      await expect(page.locator('form button[type="submit"]')).toHaveCount(1)
      await expect(page.locator('form button[type="submit"]')).toBeInViewport()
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
