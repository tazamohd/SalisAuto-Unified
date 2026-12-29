import { expect, type Page } from '@playwright/test'
import { AR } from '../src/data/generated/ar'
import { AR_SUPPLEMENT } from '../src/data/ar-supplement'
import { AR_OVERRIDES_1 } from '../src/data/ar-overrides-1'
import { AR_OVERRIDES_2 } from '../src/data/ar-overrides-2'
import { AR_OVERRIDES_3 } from '../src/data/ar-overrides-3'
import { AR_OVERRIDES_4 } from '../src/data/ar-overrides-4'
import { AR_OVERRIDES_6 } from '../src/data/ar-overrides-6'

/** The phone frame every app-shell screen shares, asserted the same way in
 *  every quadrant spec.
 *
 *  On a phone `AppShell` draws one navy app bar (`MobileHeader`) at the top of
 *  the viewport, and a screen tells it its title with `useMobileAppBar`. No
 *  screen draws a second navy header under it, and the page's one `h1` is the
 *  screen's own compact title in the content. */

/** The dictionary `t()` reads in an Arabic session, merged in the order
 *  `preloadArabic()` merges it: generated, then supplement, then overrides. */
const ARABIC: Record<string, string> = {
  ...AR,
  ...AR_SUPPLEMENT,
  ...AR_OVERRIDES_1,
  ...AR_OVERRIDES_2,
  ...AR_OVERRIDES_3,
  ...AR_OVERRIDES_4,
  ...AR_OVERRIDES_6,
}

/** The words the screen shows for an English source string in this session.
 *  A source with no Arabic fails loudly: these specs assert translated copy
 *  only, so a missing entry is a finding, not a fallback. */
export function say(lang: 'en' | 'ar', source: string): string {
  if (lang === 'en') return source
  const arabic = ARABIC[source]
  if (!arabic) throw new Error(`No Arabic for "${source}" — the app bar shows only translated copy.`)
  return arabic
}

/** Exactly one navy app bar, at the top, showing `title` (already in the
 *  session's language — `say()` it, or pass record data as it is), with the
 *  shell's navigation opener; and exactly one `h1` on the page. `title` is
 *  `null` only for `/dashboard`, where the bar shows the wordmark instead
 *  (`AppShell`), so there is no text to match.
 *
 *  The bar is found by its navy surface rather than by a name, and then every
 *  `header` on the page with that same computed background is counted, so a
 *  screen that draws its own navy sub-header again fails here whatever classes
 *  it uses. The opener is the overflow button that controls the drawer — found
 *  by `aria-controls` and `aria-expanded`, not by its English label, because
 *  these specs run in Arabic too. */
export async function expectShellAppBar(page: Page, title: string | null): Promise<void> {
  const bar = page.locator('header.bg-salis-navy')
  await expect(bar).toHaveCount(1)
  await expect(bar).toBeVisible()

  const navyHeaders = await bar.evaluate((el) => {
    const navy = getComputedStyle(el).backgroundColor
    return Array.from(document.querySelectorAll('header')).filter(
      (header) => getComputedStyle(header).backgroundColor === navy,
    ).length
  })
  expect(navyHeaders).toBe(1)

  const box = await bar.boundingBox()
  expect(box).not.toBeNull()
  expect(box!.y).toBeLessThanOrEqual(1)

  if (title !== null) await expect(bar.getByText(title, { exact: true })).toBeVisible()

  const opener = bar.locator('button[aria-controls][aria-expanded]')
  await expect(opener).toHaveCount(1)
  await expect(opener).toBeVisible()
  const drawer = await opener.getAttribute('aria-controls')
  expect(drawer).toBeTruthy()
  await expect(page.locator(`[id="${drawer}"]`)).toHaveCount(1)

  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
}

/** `expectShellAppBar` for a screen titled by record data — a customer's
 *  name, a plate, a claim number — which the sweep cannot know in advance and
 *  which has no translation. The screen passes the same string to the app bar
 *  and to its `h1`, so the bar must show exactly the `h1`'s text. */
export async function expectShellAppBarForRecord(page: Page): Promise<void> {
  const heading = page.getByRole('heading', { level: 1 })
  await expect(heading).toHaveCount(1)
  const title = (await heading.innerText()).trim()
  expect(title).not.toBe('')
  await expectShellAppBar(page, title)
}

/** The screen's `BottomActionBar`: fixed to the bottom edge of the viewport
 *  and holding `control`. Asserted on position, since the bar has no role of
 *  its own; the control is whatever the spec already locates it by. */
export async function expectInBottomActionBar(page: Page, control: ReturnType<Page['locator']>): Promise<void> {
  await expect(control).toHaveCount(1)
  await expect(control).toBeVisible()
  const pinned = await control.evaluate((el) => {
    for (let node: HTMLElement | null = el as HTMLElement; node; node = node.parentElement) {
      if (getComputedStyle(node).position === 'fixed') {
        return Math.abs(node.getBoundingClientRect().bottom - window.innerHeight) <= 1
      }
    }
    return false
  })
  expect(pinned).toBe(true)
}
