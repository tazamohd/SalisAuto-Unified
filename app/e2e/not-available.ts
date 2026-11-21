import { expect, type Locator, type Page } from '@playwright/test'
import { say } from './shell-app-bar'

/** A board region the build cannot fill, asserted the same way in every
 *  quadrant spec.
 *
 *  `shell/NotAvailable` keeps the region's place and heading and says plainly
 *  that it is not available yet — never a number, never a developer's
 *  endpoint. It renders a `role="group"` section marked
 *  `data-not-available="true"`, named "<title> · Not available yet", headed by
 *  `title` at `level`. The title is an English source string and is `say()`-d
 *  into the session's language here, so the spec matches the translated copy
 *  the user sees (a missing Arabic entry fails loudly in `say`). */
export async function expectNotAvailable(
  page: Page,
  lang: 'en' | 'ar',
  title: string,
  { level = 2, within }: { level?: 2 | 3; within?: Locator } = {},
): Promise<Locator> {
  const name = say(lang, title)
  const scope = within ?? page.locator('main')
  const region = scope
    .locator('[data-not-available="true"]')
    .filter({ has: page.getByRole('heading', { level, name, exact: true }) })
  await expect(region).toHaveCount(1)
  await expect(region).toBeVisible()
  await expect(region).toHaveAttribute('role', 'group')
  await expect(region).toHaveAttribute('aria-label', `${name} · ${say(lang, 'Not available yet')}`)
  await expect(region.getByText(say(lang, 'Not available yet'), { exact: true })).toBeVisible()
  // Plain words only: no identifier in a no-translate span inside the region.
  await expect(region.locator('[translate="no"]')).toHaveCount(0)
  return region
}

/** Developer wording a user must never read: an HTTP verb and path, the
 *  environment variable, or the word "API". */
const DEVELOPER_TEXT: readonly RegExp[] = [
  /\b(?:GET|POST|PATCH|PUT|DELETE) \//,
  /VITE_API_URL/,
  /\bAPI\b/,
]

/** No endpoint, collection or environment-variable name printed to the user
 *  anywhere on the page: the developer text the gap cards used to show in an
 *  LTR, no-translate monospace span.
 *
 *  It reads the whole document body, not only `main` — a dialog, a toast or a
 *  menu is portalled outside it — and every `title` and `aria-label`, which a
 *  pointer or a screen reader reads although `innerText` does not. An endpoint
 *  may still ride on a `data-*` attribute, which nobody is shown. */
export async function expectNoEndpointText(page: Page): Promise<void> {
  const { text, attributes } = await page.evaluate(() => {
    const attrs: string[] = []
    for (const el of Array.from(document.body.querySelectorAll('[title],[aria-label]'))) {
      for (const name of ['title', 'aria-label']) {
        const value = el.getAttribute(name)
        if (value) attrs.push(`${el.tagName.toLowerCase()}[${name}="${value}"]`)
      }
    }
    return { text: document.body.innerText, attributes: attrs }
  })
  for (const pattern of DEVELOPER_TEXT) {
    expect(text, 'page text').not.toMatch(pattern)
    for (const attribute of attributes) expect(attribute, 'title / aria-label').not.toMatch(pattern)
  }
}

/** Opens a dialog with `trigger`, proves the whole page — the portalled
 *  dialog included — carries no developer wording while it is open, then
 *  closes it with Escape. For the edit, delete and create modals a quadrant
 *  spec reaches. */
export async function expectDialogClean(page: Page, trigger: Locator): Promise<void> {
  await trigger.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toHaveCount(1)
  await expect(dialog).toBeVisible()
  await expectNoEndpointText(page)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
}
