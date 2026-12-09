import { type BrowserContext, type Page, type TestInfo } from '@playwright/test'

/** `initialLanguage()` in `PreferencesProvider` defaults an unseeded session to
 *  Arabic — the product default. This suite's specs assert English copy
 *  throughout, so `seedRole` also pins the language explicitly rather than
 *  letting it fall through to whatever the product default happens to be; a
 *  spec that wants to exercise Arabic (or the switch itself) calls
 *  `seedLanguage` after this to override it. */
export async function seedRole(context: BrowserContext, role: string) {
  await context.addInitScript((r) => {
    window.localStorage.setItem('salis-role', r)
    window.localStorage.setItem('salis-lang', 'en')
  }, role)
}

export async function seedLanguage(context: BrowserContext, lang: 'en' | 'ar') {
  await context.addInitScript((l) => {
    window.localStorage.setItem('salis-lang', l)
  }, lang)
}

/** Pin the theme the way `seedLanguage` pins the language.
 *
 *  Needed because `initialTheme()` only falls through to
 *  `prefers-color-scheme` when nothing is stored, and Playwright reports light
 *  unless a context asks otherwise. Every spec that did not write this key was
 *  therefore a light-mode spec, whatever it was named — which is how three of
 *  the four theme × direction quadrants came to be unswept. */
export async function seedTheme(context: BrowserContext, theme: 'light' | 'dark') {
  await context.addInitScript((t) => {
    window.localStorage.setItem('salis-theme', t)
  }, theme)
}

/** One call for a returning user's stored preferences — theme, language and
 *  table density — writing only the keys asked for, so a spec seeds exactly
 *  what it is about and everything else keeps the product default. Wraps the
 *  single-key helpers rather than replacing them. */
export async function seedPrefs(
  context: BrowserContext,
  prefs: { theme?: 'light' | 'dark'; lang?: 'en' | 'ar'; density?: 'comfortable' | 'compact' }
) {
  if (prefs.theme) await seedTheme(context, prefs.theme)
  if (prefs.lang) await seedLanguage(context, prefs.lang)
  if (prefs.density) {
    await context.addInitScript((d) => {
      window.localStorage.setItem('salis-density', d)
    }, prefs.density)
  }
}

/** The screens a day at the garage actually lives on, in the order the axe,
 *  RTL and visual sweeps walk them. List pages only — no route here needs a
 *  query parameter, so each renders fully from the fixtures. The RTL sweep
 *  reads the first ten, so the most-used screens stay at the front. */
export const HERO_ROUTES = [
  '/dashboard',
  '/job-cards',
  '/customers',
  '/vehicles',
  '/appointments',
  '/estimates',
  '/invoices',
  '/inventory',
  '/lead-pipeline',
  '/technician-portal',
  '/reports',
  '/settings',
] as const

export type Quadrant = { theme: 'light' | 'dark'; lang: 'en' | 'ar' }

/** The quadrant a test is running in, from its project name.
 *
 *  The four `<theme>-<lang>` projects seed their own `storageState`, which is
 *  enough for any spec that uses the plain `page` fixture. It is *not* enough
 *  for the inventory sweeps (`a11y-inventory`, `tablet`, `rtl-layout`), which
 *  call `browser.newContext()` themselves and so start from a blank context
 *  that inherits none of it. Those read the quadrant from here and seed their
 *  own contexts with it, the same way they already call `seedRole`.
 *
 *  Anything not named for a quadrant — `desktop`, `mobile`, `live` — keeps the
 *  suite's historical defaults: English, and whatever theme the page resolves
 *  on its own. */
export function quadrant(info: TestInfo): Quadrant {
  const [theme, lang] = info.project.name.split('-')
  return {
    theme: theme === 'dark' ? 'dark' : 'light',
    lang: lang === 'ar' ? 'ar' : 'en',
  }
}

export async function gotoReady(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'networkidle' })
}

export async function bodyText(page: Page): Promise<string> {
  return page.locator('body').innerText()
}

/** Whether this test is running in the suite's `mobile` project (390px), for
 *  the few assertions where the phone layout deliberately shows less. */
export function onMobile(info: TestInfo): boolean {
  return info.project.name === 'mobile'
}
