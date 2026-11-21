import { test, expect, type Browser } from '@playwright/test'
import { gotoReady, quadrant, seedRole, seedTheme, seedLanguage } from '../helpers'
import { openAt, sideways } from '../quadrant-open'
import { expectNoEndpointText, expectNotAvailable } from '../not-available'
import { expectShellAppBarForRecord, say } from '../shell-app-bar'

/** PartDetail, in all four theme × direction quadrants.
 *
 *  Named for the canvas (`PartDetail{,.Dark,.Mobile,.Mobile.Dark}.dc.html`); the
 *  screen is registered as `Part-Detail` at `/part-detail` and tied together by `REGISTRY_ALIAS`.
 *  Opened with no `?id=` it lists the parts to choose from; with no API it shows the empty state. No part is invented for the sweep.
 *
 *  NOTHING IS LOCATED BY A LABEL — every string on screen is translated.
 */

const ROUTE = '/part-detail'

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
  await seedRole(context, 'owner')
  await seedTheme(context, theme)
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, ROUTE)
  return { context, page, lang }
}

const overflow = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('PartDetail — desktop', () => {
  test('renders its title and the part chooser', async ({ browser }, info) => {
    const { context, page, lang } = await open(browser, info, DESKTOP)
    try {
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('main')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.dir)).toBe(lang === 'ar' ? 'rtl' : 'ltr')
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('PartDetail — tablet', () => {
  test('does not overflow sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, TABLET)
    try {
      await expect(page.locator('main')).toBeVisible()
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

test.describe('PartDetail — phone', () => {
  test('does not overflow sideways', async ({ browser }, info) => {
    const { context, page } = await open(browser, info, PHONE)
    try {
      await expect(page.locator('main')).toBeVisible()
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})

// ── Board regions and phone chrome (acceptance review) ──
test.describe('PartDetail — board regions', () => {
  test('opens a real fixture part by SKU: its figures, its stock by location and each region it cannot fill', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 1280, height: 720 }, '/part-detail?id=OF-TY-118')
    try {
      // OF-TY-118 is a fixture part (tables.ts PARTS), read by its SKU.
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(say(lang, 'Oil Filter (Toyota)'))
      const onHand = page.getByRole('group', { name: say(lang, 'On hand') })
      await expect(onHand).toContainText('142')
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Stock by location') }).first()).toBeVisible()
      await expectNotAvailable(page, lang, 'Stock movements')
      await expectNotAvailable(page, lang, 'Jobs waiting')
      await expectNotAvailable(page, lang, 'Fits')
      await expectNotAvailable(page, lang, 'Suppliers')
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
  test('with no part named, lists the real parts and opens the one chosen', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 1280, height: 720 }, '/part-detail')
    try {
      await expect(page.getByRole('heading', { level: 1, name: say(lang, 'Part detail') })).toBeVisible()
      await expect(page.locator('main').getByRole('heading', { level: 2, name: say(lang, 'Choose a part') }).first()).toBeVisible()
      const list = page.getByRole('list', { name: say(lang, 'Parts') })
      const link = list.getByRole('link').filter({ hasText: 'OF-TY-118' })
      await expect(link).toHaveAttribute('href', '/part-detail?id=OF-TY-118')
      await link.click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(say(lang, 'Oil Filter (Toyota)'))
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
  test('sits under the shell’s one app bar, titled for the page, with one h1', async ({ browser }, info) => {
    const { context, page, lang } = await openAt(browser, info, { width: 390, height: 844 }, '/part-detail?id=OF-TY-118')
    try {
      // The shell's one navy app bar names the page (the board's mobile
      // canvas puts the title there); the screen draws no navy header of its
      // own, and the page keeps one h1.
      await expectShellAppBarForRecord(page)
      expect(await sideways(page)).toBeLessThanOrEqual(1)
      await expectNoEndpointText(page)
    } finally {
      await context.close()
    }
  })
})
