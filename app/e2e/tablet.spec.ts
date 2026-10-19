import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { test, expect, type Page, type Browser } from '@playwright/test'
import { seedRole, gotoReady } from './helpers'
import { REGISTRY } from '../src/data/generated/master-registry'

/** Tablet verification — BLK-008.
 *
 *  Every screen in this product had been checked at 390 px and at 1280 px and
 *  nowhere in between, which is precisely where a layout built from a phone
 *  design and a desktop design tends to come apart: wide enough that the phone
 *  layout looks starved, narrow enough that the desktop grid overflows.
 *
 *  `MOBILE_QUERY` is `(max-width: 860px)`, so a tablet straddles the switch —
 *  768, 820 and 834 render the mobile design, 1024 renders the desktop one, and
 *  rotating an iPad crosses that line mid-session. These tests pin both sides
 *  and the crossing.
 *
 *  What is asserted, on every route at every viewport: no horizontal overflow,
 *  and the layout the width implies — read from the chrome actually rendered
 *  (`data-shell` on each shell's root), not from the registry's `shell`
 *  column, which is an intention and was wrong for some forty feature-map
 *  portal routes that really render in PortalShell. Operational screens get
 *  the persistent sidebar above 860px and the menu button at or below it,
 *  never both; portals swap their inline nav (or side rail) for the bottom tab bar on
 *  the same line; the public site swaps its nav for the menu button; the customer
 *  app stays a centred phone column, as designed; and every route renders
 *  real content into its main region rather than an empty frame. These are
 *  the failures a screenshot diff cannot argue with and a reviewer keeps
 *  missing. Touch targets are measured and reported. Visual fidelity at these
 *  widths is a separate, later pass.
 *
 *  The sweep used to sample one screen per layout family (six of them) rather
 *  than the inventory — `project-control/BLOCKERS.json` named that gap as
 *  BLK-008 explicitly: "a screen outside those families can still break at
 *  tablet width." `SCREENS` below is every entry in the same generated
 *  `master-registry.ts` that `scripts/smoke.mjs`'s route coverage already
 *  walks, seeded with the same 'owner' role smoke.mjs uses (view on every
 *  module, so a redirect means the route is broken rather than forbidden) —
 *  a capability cannot exist without appearing here.
 *
 *  A first full run surfaces genuine, previously-undetected overflow at these
 *  widths on screens nobody had checked before. Failing the whole suite on
 *  every one of them would either block on fixing an unbounded backlog in
 *  this change or get the check disabled within a week; ratcheting the exact
 *  known set against `project-control/BASELINE.json` (`tabletOverflowRoutes`,
 *  same convention as the axe colour-contrast ratchet in e2e/a11y.spec.ts)
 *  keeps the check on and honest: it fails on any *new* overflow, and the
 *  known ones are visible work items rather than silently swallowed. */

const PORTRAIT = [
  { name: 'iPad mini', width: 768, height: 1024 },
  { name: 'iPad Air', width: 820, height: 1180 },
  { name: 'iPad Pro 11', width: 834, height: 1194 },
  { name: 'iPad Pro 12.9', width: 1024, height: 1366 },
] as const

const LANDSCAPE = PORTRAIT.map((v) => ({
  name: `${v.name} landscape`,
  width: v.height,
  height: v.width,
}))

/** Every registered capability, not a hand-picked sample — see BLK-008 above. */
const SCREENS = REGISTRY.map((entry) => ({ path: entry.route, domain: entry.domain, role: 'owner' as const }))

const BASELINE = fileURLToPath(new URL('../../project-control/BASELINE.json', import.meta.url))

/** The recorded overflow allowance for one viewport × route. A missing entry
 *  is zero: a screen newly covered by the full sweep starts clean or records
 *  its backlog explicitly, never inherits an unstated allowance. */
function overflowCeiling(viewport: string, route: string): number {
  const baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8')) as {
    tabletOverflowRoutes?: Record<string, number>
  }
  return baseline.tabletOverflowRoutes?.[`${viewport} ${route}`] ?? 0
}

/** True when the document is wider than its viewport. One pixel of slack
 *  absorbs sub-pixel rounding; anything more is a real sideways scrollbar. */
async function overflowsHorizontally(page: Page): Promise<boolean> {
  return page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  )
}

/** The widest element sticking out past the viewport, for a failure message
 *  that names the culprit instead of just asserting false. */
async function widestOverflowingElement(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const limit = document.documentElement.clientWidth
    let worst: { tag: string; cls: string; right: number } | null = null
    for (const el of Array.from(document.body.querySelectorAll('*'))) {
      const rect = el.getBoundingClientRect()
      if (rect.width === 0 || rect.right <= limit + 1) continue
      if (!worst || rect.right > worst.right) {
        worst = {
          tag: el.tagName.toLowerCase(),
          cls: (el.getAttribute('class') ?? '').slice(0, 120),
          right: Math.round(rect.right),
        }
      }
    }
    return worst ? `${worst.tag}.${worst.cls} extends to ${worst.right}px of ${limit}px` : null
  })
}

/** Everything wrong with the layout on screen for this width, as sentences.
 *  An empty list is a pass. Runs in the page. */
async function layoutProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const W = document.documentElement.clientWidth
    const mobile = W <= 860 // MOBILE_QUERY, and the `desktop:` screen's complement
    const problems: string[] = []
    const visible = (el: Element | null): boolean => {
      if (!el) return false
      const box = el.getBoundingClientRect()
      const style = getComputedStyle(el)
      return (
        box.width > 0 && box.height > 0 && box.right > 0 && box.left < W &&
        style.visibility !== 'hidden' && style.display !== 'none'
      )
    }
    const any = (selector: string) => Array.from(document.querySelectorAll(selector)).some(visible)
    const byLabel = (label: RegExp) =>
      Array.from(document.querySelectorAll('button[aria-label]')).some(
        (b) => label.test(b.getAttribute('aria-label') ?? '') && visible(b),
      )

    const shell = document.querySelector('[data-shell]')?.getAttribute('data-shell') ?? 'none'
    if (shell === 'app') {
      const sidebar = any('[data-shell-nav="sidebar"]')
      const menu = byLabel(/^open menu$/i)
      if (mobile && sidebar) problems.push('the desktop sidebar is on screen at a mobile width')
      if (mobile && !menu) problems.push('no menu button to reach navigation at a mobile width')
      if (!mobile && !sidebar) problems.push('no persistent sidebar at a desktop width')
      if (!mobile && menu) problems.push('the mobile menu button is showing at a desktop width')
    } else if (shell === 'portal') {
      const hasNav = document.querySelector(
        '[data-shell-nav="tabs"], [data-shell-nav="inline"], [data-shell-nav="rail"]',
      )
      if (hasNav) {
        /* A portal with more destinations than fit a header line (PortalShell's
         * RAIL_THRESHOLD) keeps them in a side rail instead of the inline nav.
         * Either is its persistent nav above the mobile line. */
        const tabs = any('[data-shell-nav="tabs"]')
        const inline = any('[data-shell-nav="inline"]')
        const rail = any('[data-shell-nav="rail"]')
        if (mobile && (!tabs || inline || rail)) problems.push('the portal should show its bottom tab bar, not its inline nav or side rail')
        if (!mobile && (tabs || !(inline || rail))) problems.push('the portal should show its inline nav or side rail, not its bottom tab bar')
      }
    } else if (shell === 'public') {
      /* The public header has its own line, 1120px (COMPACT_HEADER_QUERY in
       * PublicShell): seven nav links plus theme, language and sign-in do not
       * fit an iPad in landscape, so the hamburger holds until well above it. */
      const compact = W <= 1120
      const inline = any('[data-shell-nav="inline"]')
      const menu = byLabel(/^menu$/i)
      if (compact && (inline || !menu)) problems.push('the public site should show its menu button, not its inline nav')
      if (!compact && (!inline || menu)) problems.push('the public site should show its inline nav, not its menu button')
    } else if (shell === 'customer-app') {
      const frame = document.querySelector('[data-shell-frame]')?.getBoundingClientRect()
      if (!frame) problems.push('the customer app frame is missing')
      else {
        if (frame.width > 431) problems.push(`the customer app frame is ${Math.round(frame.width)}px, wider than its 430px column`)
        if (Math.abs(frame.left - (W - frame.right)) > 2) problems.push('the customer app column is not centred')
      }
    }

    const main = document.getElementById('main-content') ?? document.querySelector('main')
    if (!main) problems.push('no main region')
    else {
      const box = main.getBoundingClientRect()
      /* Only inside a chrome: an auth screen with no shell renders its centred
       * card as <main> itself, which is the design rather than a collapse. */
      if (shell !== 'none' && box.width < Math.min(W, 430) * 0.9) {
        problems.push(`main is ${Math.round(box.width)}px wide at ${W}px`)
      }
      if (!(main.textContent ?? '').trim()) problems.push('main rendered no content')
    }
    return problems
  })
}

async function openAt(
  browser: Browser,
  viewport: { width: number; height: number },
  role: string,
  path: string,
) {
  const context = await browser.newContext({ viewport })
  await seedRole(context, role)
  const page = await context.newPage()
  await gotoReady(page, path)
  return { context, page }
}

for (const viewport of [...PORTRAIT, ...LANDSCAPE]) {
  test.describe(`${viewport.name} — ${viewport.width}x${viewport.height}`, () => {
    for (const screen of SCREENS) {
      test(`${screen.domain} ${screen.path} fits the viewport and lays out for its width`, async ({ browser }) => {
        const { context, page } = await openAt(browser, viewport, screen.role, screen.path)
        /* `networkidle` can land while a lazy screen's chunk is still mounting
         * behind the route loader, which has no <main>. Give the screen the
         * time a person would before judging its layout; one that never
         * renders content still fails below, with "main rendered no content". */
        await page
          .waitForFunction(() => (document.querySelector('main')?.textContent ?? '').trim().length > 0, null, {
            timeout: 10_000,
          })
          .catch(() => {})
        expect(await layoutProblems(page), `${screen.path} at ${viewport.name}`).toEqual([])
        const overflows = await overflowsHorizontally(page)
        const culprit = overflows ? await widestOverflowingElement(page) : null
        const ceiling = overflowCeiling(viewport.name, screen.path)
        expect(
          overflows ? 1 : 0,
          `${screen.path} overflows ${viewport.name} (${culprit ?? 'no overflowing element found'}); ` +
            `the ratchet in project-control/BASELINE.json allows ${ceiling}. ` +
            'Lower the baseline when it is fixed; never raise it.',
        ).toBeLessThanOrEqual(ceiling)
        await context.close()
      })
    }

    test('renders the shell its width implies', async ({ browser }) => {
      const { context, page } = await openAt(browser, viewport, 'owner', '/job-cards')
      // MOBILE_QUERY is (max-width: 860px): at or below it the mobile design
      // owns the screen, above it the desktop sidebar does. A tablet must land
      // firmly on one side, never half-way between the two.
      const isMobileWidth = viewport.width <= 860
      const menuButtons = await page.getByRole('button', { name: 'Open menu' }).count()
      const sidebars = await page.locator('aside').count()

      if (isMobileWidth) {
        expect(menuButtons, 'mobile width needs a menu button to reach navigation').toBeGreaterThan(
          0,
        )
      } else {
        expect(sidebars, 'desktop width should show the persistent sidebar').toBeGreaterThan(0)
      }
      await context.close()
    })

    test('keeps primary controls thumb-sized', async ({ browser }) => {
      const { context, page } = await openAt(browser, viewport, 'owner', '/job-cards')
      // A tablet is a touch device at every one of these widths, so the 44 px
      // target applies even where the desktop layout is in use — the place this
      // is easiest to lose is exactly where the design switches to the compact
      // desktop chrome.
      const undersized = await page.evaluate(() => {
        const bad: string[] = []
        for (const el of Array.from(document.querySelectorAll('button, a[href]'))) {
          const rect = el.getBoundingClientRect()
          if (rect.width === 0 || rect.height === 0) continue
          const style = getComputedStyle(el)
          if (style.visibility === 'hidden' || style.display === 'none') continue
          if (rect.height < 44 && rect.width < 44) {
            bad.push(
              `${el.tagName.toLowerCase()}"${(el.textContent ?? '').trim().slice(0, 24)}" ` +
                `${Math.round(rect.width)}x${Math.round(rect.height)}`,
            )
          }
        }
        return bad
      })
      // Reported, not enforced: the design's own chrome uses 36 px controls in
      // places, so failing here would be failing the design rather than a
      // regression. The count is the number to drive down.
      test.info().annotations.push({
        type: 'touch-targets-under-44px',
        description: String(undersized.length),
      })
      await context.close()
    })
  })
}

test.describe('rotation', () => {
  /** Crossing 860 px mid-session is the case a static viewport sweep misses:
   *  the layout has to re-evaluate rather than keep whichever design it booted
   *  into. */
  test('an iPad Pro rotating past the breakpoint swaps the layout', async ({ browser }) => {
    const { context, page } = await openAt(
      browser,
      { width: 834, height: 1194 },
      'owner',
      '/job-cards',
    )
    await expect(page.getByRole('button', { name: 'Open menu' })).toHaveCount(1)

    await page.setViewportSize({ width: 1194, height: 834 })
    await expect(page.locator('aside')).not.toHaveCount(0)
    expect(await overflowsHorizontally(page)).toBe(false)

    await page.setViewportSize({ width: 834, height: 1194 })
    await expect(page.getByRole('button', { name: 'Open menu' })).toHaveCount(1)
    expect(await overflowsHorizontally(page)).toBe(false)

    await context.close()
  })
})
