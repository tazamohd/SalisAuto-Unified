import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { TechnicianPortalProfile } from '@/screens/portals/technician/TechnicianPortalProfile'
import { forEachLanguage, headingText } from '../_helpers/renderScreen'

/** My Profile (technician portal). The identity card's Full Name is the
 *  signed-in technician's own name, which the fixture build takes from the
 *  role's persona rather than inventing one — that is the data-driven value
 *  asserted here, in each language's rendering of it.
 *
 *  The attendance strip reads `timeClockEntries`, whose fixture collection is
 *  empty by design (punches are seeded per test), so the strip renders its
 *  "no punches yet" region; that text is asserted instead of a clock row. */

describe('TechnicianPortalProfile', () => {
  it('renders the heading, the technician’s name and the empty attendance strip, in English and Arabic', async () => {
    await forEachLanguage(
      TechnicianPortalProfile,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        expect(headingText(), label).toContain(t('My Profile'))

        /* The technician the session names: 'Saeed Al-Zahrani' in English, the
         * same person in Arabic. */
        expect(await screen.findByText(t('Saeed Al-Zahrani')), label).toBeInTheDocument()
        expect(screen.getByText(t('Full Name')), label).toBeInTheDocument()

        /* The own-scoped clock collection is empty in the fixture build, so
         * the strip says so rather than showing a shift. `findByText`, not
         * `getByText`: the strip shows "Loading attendance..." until the
         * collection settles, which is after the identity card has rendered. */
        expect(screen.getByText(t('Recent attendance')), label).toBeInTheDocument()
        expect(await screen.findByText(t('No time entries recorded')), label).toBeInTheDocument()

        /* Certificates are kept, on their own page: the card leads there. */
        expect(screen.getByRole('button', { name: t('Open my certificates') }), label).toBeInTheDocument()
        expect(screen.queryByText(t('Certifications are not recorded')), label).toBeNull()

        /* Nothing failed. */
        expect(screen.queryByTestId('state-error-retry'), label).toBeNull()
      },
      { role: 'technician' },
    )
  })
})
