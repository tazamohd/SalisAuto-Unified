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
  // The suite's baseline is English (see seedRole above), but `initialLanguage()`
  // defaults an UNSEEDED session to Arabic — the product default. Specs that
  // seed a role already pin `salis-lang`; public and pre-login pages (the loan
  // calculator, the insurance page, organization/workspace selection) are
  // unseeded by design and were rendering Arabic, so every English `toContain`
  // missed. Pin English here only when nothing else has chosen a language:
  // `seedLanguage`/`seedRole` init scripts run earlier (context before page),
  // and the quadrant projects' storageState is present before any init script,
  // so an explicit 'ar' choice always wins.
  await page.addInitScript(() => {
    if (window.localStorage.getItem('salis-lang') === null) {
      window.localStorage.setItem('salis-lang', 'en')
    }
  })
  await page.goto(path, { waitUntil: 'networkidle' })
  // `networkidle` can fire while a lazy route chunk is still rendering, so the
  // body may read "Loading..." (the RouteLoader Suspense fallback) at the
  // moment a spec grabs it — the page then finishes a beat later, which is why
  // failure screenshots show the finished screen. Wait for the fallback to be
  // gone before handing the page to one-shot assertions like bodyText().
  await page.waitForFunction(() => !document.querySelector('[data-route-loader]'))
}

export async function bodyText(page: Page): Promise<string> {
  return page.locator('body').innerText()
}

/** Whether this test is running in the suite's `mobile` project (390px), for
 *  the few assertions where the phone layout deliberately shows less. */
export function onMobile(info: TestInfo): boolean {
  return info.project.name === 'mobile'
}

/** Seed the persisted preferences the providers read at first render. Keys
 *  mirror `src/lib/storage.ts`.
 *
 *  This export was lost in a merge, with `HERO_ROUTES` below. A named import
 *  the module does not provide is a `SyntaxError` at collection time, so the
 *  whole Playwright suite failed to start — and nothing noticed, because CI
 *  runs `a11y.spec.ts`, `a11y-inventory` and `rtl-layout`, never the three
 *  sweeps that import from here, and every other command that walks the specs
 *  stopped before reaching them. */
export async function seedPrefs(
  context: BrowserContext,
  prefs: { theme?: 'light' | 'dark'; lang?: 'en' | 'ar'; density?: 'comfortable' | 'compact' },
) {
  await context.addInitScript((p) => {
    if (p.theme) window.localStorage.setItem('salis-theme', p.theme)
    if (p.lang) window.localStorage.setItem('salis-lang', p.lang)
    if (p.density) window.localStorage.setItem('salis-density', p.density)
  }, prefs)
}

/** The routes the UX upgrade treats as heroes — the ones the axe, RTL and
 *  visual sweeps cover.
 *
 *  This export was lost in a merge, with `seedPrefs` above. A named import
 *  the module does not provide is a `SyntaxError` at collection time, so the
 *  whole Playwright suite failed to start — and nothing noticed, because CI
 *  runs `a11y.spec.ts`, `a11y-inventory` and `rtl-layout`, never the three
 *  sweeps that import from here, and every other command that walks the specs
 *  stopped before reaching them. */
export const HERO_ROUTES = [
  '/dashboard',
  '/job-cards',
  '/job-card-detail',
  '/customers',
  '/customer-detail',
  '/vehicles',
  '/invoices',
  '/invoice-create',
  '/invoice-detail',
  '/estimates',
  '/appointments',
  '/inventory',
  '/chart-of-accounts',
  '/lead-pipeline',
  '/settings',
  '/profile',
  '/notification-center',
  '/login',
  '/welcome',
  '/public-portal/landing',
] as const
