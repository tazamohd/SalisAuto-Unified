import { expect, type Page } from '@playwright/test'

/** A portal screen's action bar and the portal's tabs share the foot of a
 *  phone. A tap at the centre of each tab must land on that tab, the bar must
 *  stand on them, and the end of the page must scroll clear of both. */
export async function expectTabsClearOfActionBar(page: Page) {
  const tabs = page.locator('[data-shell-nav="tabs"]')
  await expect(tabs).toBeVisible()
  const bar = page.locator('main .fixed').last()
  await expect(bar).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  const covered = await page.evaluate(() => {
    return [...document.querySelectorAll('[data-shell-nav="tabs"] a')]
      .filter((el) => {
        const { x, y, width, height } = el.getBoundingClientRect()
        const hit = document.elementFromPoint(x + width / 2, y + height / 2)
        return !el.contains(hit)
      })
      .map((el) => el.textContent)
  })
  expect(covered).toEqual([])

  const barBox = (await bar.boundingBox())!
  const tabsBox = (await tabs.boundingBox())!
  expect(Math.abs(barBox.y + barBox.height - tabsBox.y)).toBeLessThanOrEqual(1)
  /* The page's own last block, whichever element that is. */
  const gap = await page.evaluate((top) => {
    const main = document.querySelector('main')!
    const content = main.getBoundingClientRect().bottom - parseFloat(getComputedStyle(main).paddingBottom)
    return top - content
  }, barBox.y)
  expect(gap).toBeGreaterThanOrEqual(8)
  expect(gap).toBeLessThanOrEqual(24)
}
