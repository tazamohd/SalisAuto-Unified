import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { TechnicianAppProfile } from '@/screens/portals/technician/TechnicianAppProfile'
import { forEachLanguage, headingText } from '../_helpers/renderScreen'

/** Profile (technician app). The same identity card as the portal's, headed
 *  "Profile" and captioned "Details": the Full Name row is the signed-in
 *  technician's own name, which the fixture build takes from the role's
 *  persona rather than inventing one.
 *
 *  The attendance strip reads `timeClockEntries`, whose fixture collection is
 *  empty by design, so the strip renders its "no punches yet" region; that
 *  text is asserted instead of a clock row. */

describe('TechnicianAppProfile', () => {
  it('renders the heading, the technician’s name and the empty attendance strip, in English and Arabic', async () => {
    await forEachLanguage(
      TechnicianAppProfile,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        expect(headingText(), label).toContain(t('Profile'))

        /* The technician the session names, and the card they sit in. */
        expect(await screen.findByText(t('Saeed Al-Zahrani')), label).toBeInTheDocument()
        expect(screen.getByText(t('Details')), label).toBeInTheDocument()

        /* The own-scoped clock collection is empty in the fixture build, so
         * the strip says so rather than showing a shift. `findByText`, not
         * `getByText`: the strip shows "Loading attendance..." until the
         * collection settles, which is after the identity card has rendered. */
        expect(screen.getByText(t('Recent attendance')), label).toBeInTheDocument()
        expect(await screen.findByText(t('No time entries recorded')), label).toBeInTheDocument()

        /* Nothing failed. */
        expect(screen.queryByTestId('state-error-retry'), label).toBeNull()
      },
      { role: 'technician' },
    )
  })
})
