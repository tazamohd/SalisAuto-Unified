import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { TechnicianAppClock } from '@/screens/portals/technician/TechnicianAppClock'
import { forEachLanguage, headingText } from '../_helpers/renderScreen'

/** Technician App · Clock In/Out (/technician-app-clock, BLK-013). The
 *  phone-density twin of the portal time clock, reading the same live-only
 *  `time-clock/*` sources.
 *
 *  With no API there is no clock: the read-only notice, no punch button, and
 *  the fixture's empty `timeClockEntries` list under "Recent punches". That
 *  empty region is what the screen actually renders in the fixture build, so
 *  it is what this test asserts beside the heading.
 *
 *  Mounted as a technician, the role the screen is written for. */

describe('TechnicianAppClock', () => {
  it('renders the heading, the live-server notice and the empty punch history, in English and Arabic', async () => {
    await forEachLanguage(
      TechnicianAppClock,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        /* The page's own heading and sub-line, in the language under test. */
        expect(headingText(), label).toContain(t('Clock In/Out'))
        expect(screen.getByText(t('Recent punches')), label).toBeInTheDocument()

        /* Data: an answered, empty punch history, and the screen's own reason
         * there is nothing to punch against in this build. */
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
