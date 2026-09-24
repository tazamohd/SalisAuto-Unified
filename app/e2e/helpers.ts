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
