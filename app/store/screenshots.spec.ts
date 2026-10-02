import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import type { StoreSlot } from '../playwright.store.config'

/** Store screenshots (MB4). One PNG per shot × language × store slot, written
 *  where fastlane looks for them:
 *
 *  - iOS (`deliver`): `fastlane/screenshots/ios/<ar-SA|en-US>/` — deliver
 *    assigns each file to a display size from its pixel dimensions.
 *  - Android (`supply`): `fastlane/metadata/android/<ar|en-US>/images/
 *    <phone|sevenInch|tenInch>Screenshots/`.
 *
 *  The shots are the demo build's own screens with its sample data — the
 *  design's fictional customers, never a real tenant's. Whether to reshoot
 *  against a staging tenant is a release decision
 *  (`docs/22_PORTALS_CHANNELS/MOBILE_RELEASE.md`). */

const FASTLANE = join(dirname(fileURLToPath(import.meta.url)), '..', 'fastlane')

interface Shot {
  id: string
  path: string
  /** Demo role to sign in as; none for the pre-sign-in screens. */
  role?: string
}

/** Arabic first: it is the product default and the first thing a Saudi user
 *  sees. The order is the order the store shows them in. */
const SHOTS: readonly Shot[] = [
  { id: '01-language', path: '/language-selection' },
  { id: '02-dashboard', path: '/dashboard', role: 'owner' },
  { id: '03-job-cards', path: '/job-cards', role: 'advisor' },
  { id: '04-appointments', path: '/appointments', role: 'advisor' },
  { id: '05-customer-home', path: '/customer-app/home', role: 'customer' },
  { id: '06-invoices', path: '/invoices', role: 'accountant' },
]

const LOCALES = [
  { lang: 'ar', ios: 'ar-SA', android: 'ar' },
  { lang: 'en', ios: 'en-US', android: 'en-US' },
] as const

function androidFolder(slot: StoreSlot): string {
  if (slot.name === 'android-tablet-7') return 'sevenInchScreenshots'
  if (slot.name === 'android-tablet-10') return 'tenInchScreenshots'
  return 'phoneScreenshots'
}

for (const locale of LOCALES) {
  for (const shot of SHOTS) {
    test(`${locale.lang} ${shot.id}`, async ({ page, context }, info) => {
      const slot = info.project.metadata as StoreSlot
      await context.addInitScript(
        ({ lang, role }) => {
          window.localStorage.setItem('salis-lang', lang)
          if (role) window.localStorage.setItem('salis-role', role)
          /* Screenshots are stills: no entrance animation caught mid-frame. */
          document.documentElement.style.setProperty('scroll-behavior', 'auto')
        },
        { lang: locale.lang, role: shot.role ?? null }
      )
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(shot.path, { waitUntil: 'networkidle' })
      await expect(page.locator('html')).toHaveAttribute('dir', locale.lang === 'ar' ? 'rtl' : 'ltr')
      await page.evaluate(() => document.fonts.ready)

      const out =
        slot.store === 'ios'
          ? join(FASTLANE, 'screenshots', 'ios', locale.ios, `${slot.name}-${shot.id}.png`)
          : join(FASTLANE, 'metadata', 'android', locale.android, 'images', androidFolder(slot), `${shot.id}.png`)
      mkdirSync(dirname(out), { recursive: true })
      await page.screenshot({ path: out, fullPage: false })
    })
  }
}
