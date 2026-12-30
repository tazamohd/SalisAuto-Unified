import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedTheme, seedLanguage } from '../helpers'
import { expectNoEndpointText } from '../not-available'

/** CustomerEstimate, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`CustomerEstimate{,.Dark}.dc.html`, phone only).
 *  Ported onto `EstimateApproval` at `/estimate-approval` — the public page a
 *  customer opens from the approval link — and tied together by
 *  `REGISTRY_ALIAS`. The page is outside every shell, so it draws the board's
 *  navy title bar itself.
 *
 *  SCOPE. The demo build has no API, so `publicEstimateApi` is null and the
 *  page renders its honest "not connected" state inside the board's frame:
 *  no estimate, no price, no decision and no send action. The priced page —
 *  the item cards, the price lines, the decision radios, the navy total and
 *  the pinned send action — is pinned by `tests/public-estimate-quote.test.tsx`
 *  and, end to end against a live server, by `e2e/live/workshop-full-flow`.
 *  This proves the frame, the absence of anything approvable, and the layout
 *  in all four quadrants. The visitor has no session, as from an SMS.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const ROUTE = '/estimate-approval?token=demo'

const PHONE = { width: 390, height: 844 }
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

test.describe('CustomerEstimate — phone', () => {
  test('the board’s title bar: back to tracking and one heading', async ({ browser }, info) => {
    const { context, page, theme, lang } = await open(browser, info, PHONE)
    try {
      const header = page.locator('header').first()
      await expect(header).toBeVisible()
      await expect(header.getByRole('link')).toHaveCount(1)
      await expect(header.locator('a[href="/customer-app/service-tracking"]')).toBeVisible()
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      // The global heading colour is dark navy in the light theme, the same as
      // this bar, so the title has to set its own.
      const [title, back] = await Promise.all(
        [page.getByRole('heading', { level: 1 }), header.getByRole('link')].map((node) =>
          node.evaluate((el) => getComputedStyle(el).color),
        ),
      )
      expect(title).toBe(back)
      // No staff or customer-app shell around it: one header, no navigation.
      await expect(page.locator('header')).toHaveCount(1)
      await expect(page.locator('nav')).toHaveCount(0)

      expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
      expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(theme === 'dark')
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })

  test('with no API, nothing is priced and nothing can be approved', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      const main = page.locator('main')
      await expect(main).toBeVisible()
      await expect(main.getByRole('radio')).toHaveCount(0)
      await expect(main.getByRole('button')).toHaveCount(0)
      await expect(page.getByRole('textbox')).toHaveCount(0)
      // The board's fixture figures and job card never leak in.
      const body = await page.locator('body').innerText()
      expect(body).not.toMatch(/529\.00|460\.00|69\.00|JC-26-04181/)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('CustomerEstimate — wide viewport', () => {
  test('the phone column centres rather than stretching', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, DESKTOP)
    try {
      const header = await page.locator('header').first().boundingBox()
      expect(header).not.toBeNull()
      expect(header!.width).toBeLessThanOrEqual(481)
      // Centred: equal space either side, within a pixel.
      const left = header!.x
      const viewportWidth = await page.evaluate(() => document.documentElement.clientWidth)
      const right = viewportWidth - (header!.x + header!.width)
      expect(Math.abs(left - right)).toBeLessThanOrEqual(1)
      expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
