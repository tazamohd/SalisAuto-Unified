import type { Browser, Page } from '@playwright/test'
import { gotoReady, quadrant, seedLanguage, seedRole, seedTheme } from './helpers'

/** Opens `route` in a fresh context seeded for the test's quadrant (theme ×
 *  language) and `role`, the way every quadrant spec's own `open` does — but
 *  at any route, so a spec can open a record (`?id=`, `?po=`, `?tech=`) as
 *  well as the list it is named for. The caller closes the context. */
export async function openAt(
  browser: Browser,
  info: Parameters<typeof quadrant>[0],
  viewport: { width: number; height: number },
  route: string,
  role = 'owner',
) {
  const { theme, lang } = quadrant(info)
  const context = await browser.newContext({ viewport, colorScheme: theme })
  await seedRole(context, role)
  await seedTheme(context, theme)
  // After seedRole, which pins English.
  await seedLanguage(context, lang)
  const page = await context.newPage()
  await gotoReady(page, route)
  return { context, page, lang }
}

/** How far the document scrolls sideways; zero or less means nothing spills. */
export const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
