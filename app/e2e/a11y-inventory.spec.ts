import { test, expect, type Browser } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { seedRole, gotoReady } from './helpers'
import { REGISTRY } from '../src/data/generated/master-registry'

/** Axe over the whole inventory, not a sample of it.
 *
 *  `a11y.spec.ts` sweeps twelve screens, one per shell family, each as the role
 *  that really uses it. That found the palette's contrast failures, and every
 *  one of them sat in a component those twelve shared — which is exactly the
 *  kind of finding a sample catches and exactly the kind it cannot rule out
 *  everywhere else. The first run over all 435 registered capabilities found
 *  56 more failing routes on desktop and 90 on the phone, none of them visible
 *  from the twelve: unlabelled scroll regions, buttons nested in tappable
 *  cards, faint helper text, an icon-only filter toggle.
 *
 *  Every one is fixed, so this has no baseline and no ratchet: zero serious or
 *  critical violations on every route, colour contrast included. A new screen
 *  starts clean or fails here.
 *
 *  Seeded as `owner`, the same role the tablet and RTL sweeps use — view on
 *  every module, so a redirect means the route is broken, not forbidden. Each
 *  check opens its own context at an explicit viewport, so CI pins this to one
 *  project rather than running every assertion twice. `build-registry.mjs`
 *  reads this file to mark every registered route's `accessibility` as swept. */

const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 720 },
  { name: 'phone', width: 390, height: 844 },
] as const

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

async function open(browser: Browser, viewport: { width: number; height: number }, path: string) {
  const context = await browser.newContext({ viewport })
  await seedRole(context, 'owner')
  const page = await context.newPage()
  await gotoReady(page, path)
  return { context, page }
}

for (const viewport of VIEWPORTS) {
  test.describe(`Axe inventory — ${viewport.name} ${viewport.width}x${viewport.height}`, () => {
    for (const entry of REGISTRY) {
      test(`${entry.route} has no serious or critical axe violations`, async ({ browser }) => {
        const { context, page } = await open(browser, viewport, entry.sampleRoute ?? entry.route)
        const results = await new AxeBuilder({ page }).withTags(TAGS).analyze()
        const blocking = results.violations.filter(
          (v) => v.impact === 'serious' || v.impact === 'critical',
        )
        expect(
          blocking.map((v) => ({
            rule: v.id,
            nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ')),
          })),
          `${entry.route} at ${viewport.name}`,
        ).toEqual([])
        await context.close()
      })
    }
  })
}

/** Focus order at the top of every shell: the first Tab lands on the skip
 *  link, and following it puts focus on the page's main region — not on the
 *  sidebar's first item, and not nowhere. A keyboard user reaches the content
 *  in two keystrokes on every chrome the product has. */
const SHELLS = [
  { shell: 'AppShell', path: '/dashboard' },
  { shell: 'PortalShell', path: '/technician-portal' },
  { shell: 'CustomerAppShell', path: '/customer-app/home' },
  { shell: 'PublicShell', path: '/public-portal/landing' },
] as const

test.describe('Keyboard — skip link and focus order', () => {
  for (const { shell, path } of SHELLS) {
    test(`${shell}: the first Tab is the skip link, and it lands on main`, async ({ browser }) => {
      const { context, page } = await open(browser, VIEWPORTS[0], path)
      await page.keyboard.press('Tab')
      const first = await page.evaluate(() => {
        const el = document.activeElement as HTMLAnchorElement | null
        return { href: el?.getAttribute('href'), text: el?.textContent?.trim() }
      })
      expect(first.href, `first focus on ${path}`).toBe('#main-content')
      await page.keyboard.press('Enter')
      await expect
        .poll(() => page.evaluate(() => document.activeElement?.id ?? document.activeElement?.tagName))
        .toBe('main-content')
      await context.close()
    })
  }
})
