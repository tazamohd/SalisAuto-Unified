import { test, expect, type Page } from '@playwright/test'
import { seedRole, seedLanguage, gotoReady } from './helpers'

/** The print screens at phone width, in both directions.
 *
 *  These routes are not in the screen registry, so the RTL and tablet sweeps
 *  never open them. They passed every other check while the document was
 *  530px wide on a 390px phone: `<main>` scrolls, so nothing reported the
 *  overflow, and the Print button sat off the screen.
 *
 *  `/estimate-print` is left out on purpose. The fixture lane serves no
 *  estimate lines, so that screen shows its load-failure state here rather
 *  than a quotation, and a layout check on it would measure the wrong thing.
 */
const ROUTES = ['/job-card-print', '/invoice-print'] as const
const PHONE = { width: 390, height: 844 }

type Facts = {
  mainScroll: number
  mainClient: number
  layoutLeft: number
  layoutRight: number
  mainLeft: number
  mainRight: number
  outside: string[]
}

/** Measures the document against the screen. An element inside a horizontal
 *  scroller (a wide table) may run past the edge: only that scroller moves,
 *  not the page. Anything else outside the document's box is overflow. */
function measure(page: Page): Promise<Facts> {
  return page.evaluate(() => {
    const main = document.querySelector('main') as HTMLElement
    const layout = document.querySelector('.print-layout') as HTMLElement
    const box = layout.getBoundingClientRect()
    const mainBox = main.getBoundingClientRect()
    const scrolls = (el: Element) => /auto|scroll/.test(getComputedStyle(el).overflowX)
    const inScroller = (el: Element) => {
      for (let p = el.parentElement; p && p !== layout; p = p.parentElement) {
        if (scrolls(p)) return true
      }
      return false
    }
    const outside: string[] = []
    for (const el of Array.from(layout.querySelectorAll('*'))) {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0 || inScroller(el)) continue
      if (r.left < box.left - 1 || r.right > box.right + 1) {
        const text = (el as HTMLElement).innerText?.replace(/\s+/g, ' ').slice(0, 40) ?? ''
        outside.push(`${el.tagName} ${Math.round(r.left)}..${Math.round(r.right)} "${text}"`)
      }
    }
    return {
      mainScroll: main.scrollWidth,
      mainClient: main.clientWidth,
      layoutLeft: box.left,
      layoutRight: box.right,
      mainLeft: mainBox.left,
      mainRight: mainBox.right,
      outside: outside.slice(0, 10),
    }
  })
}

for (const lang of ['en', 'ar'] as const) {
  for (const route of ROUTES) {
    test(`${route} fits a 390px phone (${lang})`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: PHONE })
      await seedRole(context, 'owner')
      await seedLanguage(context, lang)
      const page = await context.newPage()
      await gotoReady(page, route)

      await expect(page.locator('.print-layout')).toBeVisible()
      const facts = await measure(page)

      // The page itself does not scroll sideways.
      expect(facts.mainScroll).toBeLessThanOrEqual(facts.mainClient + 1)
      // The document stays inside the content area instead of sizing to its
      // widest row.
      expect(facts.layoutLeft).toBeGreaterThanOrEqual(facts.mainLeft - 1)
      expect(facts.layoutRight).toBeLessThanOrEqual(facts.mainRight + 1)
      // Signature lines and other rows wrap rather than running off the edge.
      expect(facts.outside).toEqual([])

      // The Print button is fully on screen.
      const print = page.getByRole('button', { name: lang === 'ar' ? 'طباعة' : 'Print' })
      const button = await print.boundingBox()
      expect(button).not.toBeNull()
      expect(button!.x).toBeGreaterThanOrEqual(0)
      expect(button!.x + button!.width).toBeLessThanOrEqual(PHONE.width)

      await context.close()
    })
  }
}
