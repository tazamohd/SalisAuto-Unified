import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { test, expect, type Page, type Browser } from '@playwright/test'
import { REGISTRY } from '../src/data/generated/master-registry'

/** Does the mirrored layout still fit?
 *
 *  `scripts/audit-arabic.mjs` already answers the other RTL question — whether
 *  the words are Arabic — by rendering every route and failing on English left
 *  on screen. It says nothing about geometry, and geometry is the half a
 *  translation pass cannot fix: a flipped grid that overflows its viewport is
 *  not a hazard in the source, it is a bug you only see in a browser.
 *
 *  The static half is already complete and clean: `lib/screen-facts.mjs` fails
 *  a screen that hard-codes a physical direction (ml-, pr-, text-left) the RTL
 *  flip cannot mirror, and `rtlHazards` is 0 across the inventory. What no
 *  static pass can tell you is whether the mirrored result holds together.
 *
 *  So this asserts the two things a browser knows and neither a source scan nor
 *  a text audit does: the document really is in RTL, and the mirrored layout
 *  still fits its viewport. Both are failures a screenshot diff cannot argue
 *  with.
 *
 *  Ratcheted on `project-control/BASELINE.json` (`rtlOverflowRoutes`), the same
 *  may-fall-never-rise convention the tablet sweep, the axe job and the
 *  golden paths already use here. A first full run over an inventory nobody
 *  has measured right-to-left will find genuine breakage, and failing the
 *  whole suite on every instance either blocks the change on an unbounded
 *  backlog or gets the check switched off within a week. A known break is a
 *  visible work item; a new one fails the build. */

const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'phone', width: 390, height: 844 },
] as const

/** Every registered capability, the same source the tablet sweep walks. */
const SCREENS = REGISTRY.map((entry) => ({ path: entry.route, visit: entry.sampleRoute ?? entry.route, role: 'owner' as const }))

const BASELINE = fileURLToPath(new URL('../../project-control/BASELINE.json', import.meta.url))

/** The recorded overflow allowance for one viewport × route. A missing entry is
 *  zero: a screen this sweep newly covers starts clean or records its backlog
 *  explicitly, never inherits an unstated allowance. */
function overflowCeiling(viewport: string, route: string): number {
  const baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8')) as {
    rtlOverflowRoutes?: Record<string, number>
  }
  return baseline.rtlOverflowRoutes?.[`${viewport} ${route}`] ?? 0
}

async function overflowsHorizontally(page: Page): Promise<boolean> {
  return page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  )
}

/** The widest element sticking out past the viewport, so a failure names the
 *  culprit instead of asserting false. */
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

/** Opens a route with the session already in Arabic.
 *
 *  Seeded into storage rather than clicked through the picker — the same way
 *  scripts/audit-arabic.mjs does it — so PreferencesProvider reads it in its
 *  `useState` initialiser and the document is RTL on first paint. The layout
 *  under test is then never measured mid-flip. */
async function openArabic(
  browser: Browser,
  viewport: { width: number; height: number },
  role: string,
  path: string,
) {
  const context = await browser.newContext({ viewport })
  await context.addInitScript(
    ([r]) => {
      window.localStorage.setItem('salis-role', r)
      window.localStorage.setItem('salis-lang', 'ar')
    },
    [role],
  )
  const page = await context.newPage()
  await page.goto(path, { waitUntil: 'networkidle' })
  /* The dictionary resolves in an effect after its chunk lands. Waiting on any
   * Arabic glyph is the cheapest honest signal that it applied; measuring the
   * width while the page still holds English strings measures the wrong
   * layout. A screen legitimately showing none proceeds after the timeout
   * rather than failing for it. */
  await page
    .waitForFunction(() => /[؀-ۿ]/.test(document.body.innerText), { timeout: 4000 })
    .catch(() => {})
  return { context, page }
}

for (const viewport of VIEWPORTS) {
  test.describe(`RTL layout — ${viewport.name} ${viewport.width}x${viewport.height}`, () => {
    for (const screen of SCREENS) {
      test(`${screen.path} mirrors without overflowing`, async ({ browser }) => {
        const { context, page } = await openArabic(browser, viewport, screen.role, screen.visit)

        const doc = await page.evaluate(() => ({
          dir: document.documentElement.dir,
          lang: document.documentElement.lang,
        }))
        expect(
          doc.dir,
          `${screen.path} did not set documentElement.dir to rtl. The provider seeds the ` +
            'language in its useState initialiser, so this is a real failure to apply the ' +
            'direction, not a race.',
        ).toBe('rtl')
        expect(doc.lang, `${screen.path} did not set documentElement.lang to ar`).toBe('ar')

        const overflows = await overflowsHorizontally(page)
        const culprit = overflows ? await widestOverflowingElement(page) : null
        const ceiling = overflowCeiling(viewport.name, screen.path)
        expect(
          overflows ? 1 : 0,
          `${screen.path} overflows horizontally in RTL at ${viewport.name} ` +
            `(${culprit ?? 'no overflowing element found'}); the ratchet in ` +
            `project-control/BASELINE.json allows ${ceiling}. Lower the baseline when it is ` +
            'fixed; never raise it.',
        ).toBeLessThanOrEqual(ceiling)

        await context.close()
      })
    }
  })
}
