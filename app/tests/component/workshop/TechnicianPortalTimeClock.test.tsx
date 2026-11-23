import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { TechnicianPortalTimeClock } from '@/screens/portals/technician/TechnicianPortalTimeClock'
import { forEachLanguage, headingText } from '../_helpers/renderScreen'

/** Technician Portal · Time Clock (/technician-portal-time-clock, BLK-013).
 *
 *  The punch ledger is live-only: `timeClockApi` is null in a build with no
 *  API, so there is no shift to punch against. The screen says so through its
 *  read-only notice, offers no punch button, and shows the fixture's empty
 *  `timeClockEntries` list — the honest state, not an invented shift. That
 *  notice and that empty state ARE the screen's content here, which is why
 *  they are what this test asserts beside the heading.
 *
 *  Mounted as a technician, the role the screen is written for. */

describe('TechnicianPortalTimeClock', () => {
  it('renders the heading, the live-server notice and the empty punch ledger, in English and Arabic', async () => {
    await forEachLanguage(
      TechnicianPortalTimeClock,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        /* The page's own heading, in the language under test. */
        expect(headingText(), label).toContain(t('Time Clock'))
        expect(screen.getByText(t('Time Entries')), label).toBeInTheDocument()

        /* Data: an answered, empty ledger — the fixture build has no punches,
         * and the screen states the clock itself needs a live server. */
        expect(screen.getByText(t('Clocking in needs a live server')), label).toBeInTheDocument()
        expect(await screen.findByText(t('No time entries recorded')), label).toBeInTheDocument()
        expect(
          screen.getByText(t('Punches appear here once a shift is clocked in.')),
          label,
        ).toBeInTheDocument()

        /* Nothing failed: no error state and no retry. */
        expect(screen.queryByRole('button', { name: new RegExp(t('Try again'), 'i') }), label).toBeNull()
      },
      { role: 'technician' },
    )
  })
})
