import { test, expect, type Page, type TestInfo } from '@playwright/test'
import { AR } from '../src/data/generated/ar'
import { AR_SUPPLEMENT } from '../src/data/ar-supplement'
import { AR_OVERRIDES_1 } from '../src/data/ar-overrides-1'
import { AR_OVERRIDES_2 } from '../src/data/ar-overrides-2'
import { AR_OVERRIDES_3 } from '../src/data/ar-overrides-3'
import { AR_OVERRIDES_4 } from '../src/data/ar-overrides-4'
import { gotoReady, onMobile, seedLanguage, seedRole } from './helpers'

/** Workshop flow phase 8: the staff journey across the workshop screens, from
 *  the board to the job card to each stage screen, in Arabic and English, at
 *  1440px (the `desktop` project, widened here) and 390px (`mobile`).
 *
 *  This is the mock lane: the build has no VITE_API_URL, so the screens read
 *  the design fixtures, and a fixture card carries no `stage` — it reads as
 *  check-in on every screen (`railLabelFor`). With no API, every stage move
 *  is a disabled control rather than a faked success. So this spec proves the
 *  route a person walks through the screens and that no screen pretends to
 *  move the card. The moves themselves, check-in to closed with every gate on,
 *  are proven against the real server in `server/tests/workshop-full-flow.test.ts`;
 *  a browser walk to `closed` would belong to the live lane (`e2e/live/`). */

/** The dictionary `t()` reads in an Arabic session, merged in the order
 *  `preloadArabic()` merges it: generated, then supplement, then overrides. */
const ARABIC: Record<string, string> = { ...AR, ...AR_SUPPLEMENT, ...AR_OVERRIDES_1, ...AR_OVERRIDES_2, ...AR_OVERRIDES_3, ...AR_OVERRIDES_4 }

const JOB = 'A3F8B2C1'

/** Each stage screen the job card sends a card to, with the control that would
 *  move the card on. Inspection has no single forward button: its findings are
 *  recorded per item, and each is disabled here for the same reason. */
const STAGE_SCREENS = [
  { stage: 'checkin', route: '/workshop-check-in', heading: 'Vehicle Check-In', action: 'Complete Check-In' },
  { stage: 'inspection', route: '/workshop-inspection', heading: 'Multi-point inspection', action: null },
  { stage: 'estimate', route: '/workshop-estimate', heading: 'Cost Estimate', action: 'Approve Estimate' },
  { stage: 'qc', route: '/workshop-qc', heading: 'Quality Check', action: 'Approve QC' },
  { stage: 'signature', route: '/workshop-signature', heading: 'Customer Signature', action: 'Confirm Signature' },
  { stage: 'delivery', route: '/workshop-delivery', heading: 'Vehicle Delivery', action: 'Complete Delivery' },
] as const

for (const lang of ['en', 'ar'] as const) {
  /** The words the screen shows for an English source string in this session. */
  const say = (source: string): string => {
    if (lang === 'en') return source
    const arabic = ARABIC[source]
    if (!arabic) throw new Error(`No Arabic for "${source}" — the journey asserts only translated copy.`)
    return arabic
  }

  test.describe(`workshop journey, board to delivery (${lang})`, () => {
    test.beforeEach(async ({ context, page }, info) => {
      await seedRole(context, 'manager')
      await seedLanguage(context, lang)
      if (info.project.name === 'desktop') await page.setViewportSize({ width: 1440, height: 900 })
    })

    async function expectDocumentLanguage(page: Page) {
      await expect(page.locator('html')).toHaveAttribute('lang', lang)
      await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr')
    }

    /** The way from a stage screen back to the board. On a desk it is the first
     *  crumb of the boards' trail. On a phone the trail is not drawn and a
     *  stage's action bar can take the tab bar's place, so it is the menu the
     *  app bar opens. */
    async function wayBackToBoard(page: Page, info: TestInfo) {
      if (!onMobile(info)) {
        return page
          .getByRole('navigation', { name: say('Breadcrumb'), exact: true })
          .getByRole('link', { name: say('Job Cards'), exact: true })
      }
      await page.getByRole('banner').getByRole('button', { name: say('Open menu') }).click()
      return page
        .getByRole('navigation', { name: /Main navigation/ })
        .getByRole('link', { name: say('Job cards'), exact: true })
    }

    test('board → job card → the card’s own stage screen', async ({ page }) => {
      await gotoReady(page, '/job-cards')
      await expectDocumentLanguage(page)
      await expect(page.getByRole('heading', { level: 1, name: say('Job Cards') })).toBeVisible()

      // The board opens the job card (owner's decision, WAVE-0).
      await page.getByText(JOB, { exact: true }).first().click()
      await expect(page).toHaveURL(new RegExp(`/job-card-detail\\?id=${JOB}$`))
      await expect(page.getByRole('heading', { level: 1, name: JOB })).toBeVisible()

      // A fixture card has not left check-in, and the rail says so: in
      // both languages on a desk, in the session's on a phone.
      await expect(page.locator('[aria-current="step"]')).toContainText(new RegExp(`Check-In|${say('Check-In')}`))

      // The card links to the screen where its stage's work is done.
      await page.getByRole('button', { name: say('Continue check-in') }).click()
      await expect(page).toHaveURL(new RegExp(`/workshop-check-in\\?id=${JOB}$`))
      await expect(page.getByRole('heading', { level: 1, name: say('Vehicle Check-In') })).toBeVisible()
    })

    test('every stage screen opens for the card, and none moves it without the API', async ({ page }, info) => {
      for (const screen of STAGE_SCREENS) {
        await gotoReady(page, `${screen.route}?id=${JOB}`)
        await expectDocumentLanguage(page)
        await expect(
          page.getByRole('heading', { level: 1, name: say(screen.heading) }),
          `${screen.route} renders its heading`,
        ).toBeVisible()
        if (screen.action) {
          // The label carries both languages, and a screen may word the Arabic
          // for its own move, so it is found by either.
          await expect(
            page.getByRole('button', { name: new RegExp(`${screen.action}|${say(screen.action)}`) }),
            `${screen.route}: the ${screen.stage} move is a real request, disabled with no API`,
          ).toBeDisabled()
        }
        // Every stage screen leads back to the board.
        const back = await wayBackToBoard(page, info)
        await expect(back, `${screen.route} leads back to the board`).toBeInViewport()
        if (screen === STAGE_SCREENS.at(-1)) await back.click()
      }

      await expect(page).toHaveURL(/\/job-cards$/)
      await expect(page.getByRole('heading', { level: 1, name: say('Job Cards') })).toBeVisible()
    })
  })
}
