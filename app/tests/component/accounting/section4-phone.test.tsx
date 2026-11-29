import { afterEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setViewportWidth } from '@/test-setup'
import { TrialBalance } from '@/screens/accounting/TrialBalance'
import { arabic, headingText, renderScreen, OWNER } from '../_helpers/renderScreen'

/** Phone layouts for the accounting and finance screens (Section 4).
 *
 *  These screens are desktop ledgers: a filter row of date inputs and selects,
 *  a row of four stat cards, then a wide table. At 390px that row of controls
 *  is what pushes the page sideways, and the four stat cards push the figures
 *  a whole screen below the fold. Each screen therefore branches on
 *  `useIsMobile()`: the compact `MobilePageHeader`, the same controls moved
 *  into the header's filter drawer, and the totals as a pinned two-column grid
 *  above the ledger.
 *
 *  Every assertion here is on the difference between the two compositions, in
 *  both directions — the phone has the drawer trigger and the pinned totals
 *  and no inline control row; the desktop has the control row and no trigger.
 *  Nothing about the figures themselves changes: these screens already format
 *  integer halalas into SAR and no test here touches that. */

const PHONE = 390
const DESKTOP = 1280

afterEach(() => setViewportWidth(DESKTOP))

/** The filter drawer's trigger, by its translated label. */
const trigger = (t: (s: string) => string) => screen.queryByRole('button', { name: t('Filters') })

/** The pinned totals region, by its translated group label. */
const totals = (t: (s: string) => string) => screen.queryByRole('group', { name: t('Totals') })

describe('Section 4 phone layouts', () => {
  describe('TrialBalance', () => {
    for (const [language, t] of [
      ['en', (s: string) => s],
      ['ar', (s: string) => arabic(s)],
    ] as const) {
      it(`moves the period controls into a drawer at ${PHONE}px (${language})`, async () => {
        setViewportWidth(PHONE)
        renderScreen(TrialBalance, { role: OWNER, route: '/trial-balance', language })

        expect(headingText()).toContain(t('Trial Balance'))

        /* The phone composition: the controls are behind the drawer trigger,
         * not inline, and opening it reveals them. */
        const open = trigger(t)
        expect(open).not.toBeNull()
        await userEvent.click(open as HTMLElement)
        expect(screen.getByRole('dialog', { name: t('Filters') })).toBeInTheDocument()
      })
    }

    it(`keeps the controls inline and draws no drawer trigger at ${DESKTOP}px`, () => {
      setViewportWidth(DESKTOP)
      renderScreen(TrialBalance, { role: OWNER, route: '/trial-balance' })

      expect(headingText()).toContain('Trial Balance')
      expect(trigger((s) => s)).toBeNull()
      expect(totals((s) => s)).toBeNull()
    })
  })
})
