import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedTheme, seedLanguage } from '../helpers'
import { expectNoEndpointText } from '../not-available'

/** VerifyCode, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`VerifyCode{,.Dark,.Mobile,.Mobile.Dark}.dc.html`);
 *  the screen is `OTPVerification` at `/otpverification`, tied together by
 *  `REGISTRY_ALIAS`. Public by design: the code is entered before any session
 *  exists. Reached without the number the code was sent to, the screen says so
 *  on submit rather than verifying against nothing; this spec never submits.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const ROUTE = '/otpverification'

const PHONE = { width: 390, height: 844 }
const TABLET = { width: 768, height: 1024 }
const DESKTOP = { width: 1280, height: 720 }

async function open(
  browser: Browser,
  info: Parameters<typeof quadrant>[0],
  viewport: { width: number; height: number },
) {
  const { theme, lang } = quadrant(info)
  const context = await browser.newContext({ viewport, colorScheme: theme })
  await seedTheme(context, theme)
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, ROUTE)
  return { context, page, theme, lang }
}

const overflow = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

for (const [label, viewport] of [
  ['desktop', DESKTOP],
  ['tablet', TABLET],
  ['phone', PHONE],
] as const) {
  test.describe(`VerifyCode — ${label}`, () => {
    test('renders the one code field in the right direction and theme without sideways overflow', async ({ browser }, info) => {
      const { context, page, theme, lang } = await open(browser, info, viewport)
      try {
        // One real input drawn as six cells, so the phone can autofill the SMS.
        await expect(page.locator('input[autocomplete="one-time-code"]')).toHaveCount(1)
        await expect(page.locator('input[autocomplete="one-time-code"]')).toHaveAttribute('dir', 'ltr')
        await expect(page.locator('main button, form button, button').first()).toBeVisible()
        expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
        expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(theme === 'dark')
        expect(await overflow(page)).toBeLessThanOrEqual(0)
        await expectNoEndpointText(page)
      } finally {
        await context.close()
      }
    })
  })
}
