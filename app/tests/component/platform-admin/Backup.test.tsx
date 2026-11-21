import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Backup } from '@/screens/admin/Backup'
import { forEachLanguage, headingText, OWNER } from '../_helpers/renderScreen'

/** Backup & Export (BLK-013). Restore drills are read live from
 *  `GET /backup/drills`, and `backupDrillsApi` is `null` whenever no API URL is
 *  configured — which is the fixture build this suite runs in. So the screen's
 *  own collection is deliberately unreadable here and it renders the honest gap
 *  region instead of a drill list: the `backup/drills` endpoint named as the
 *  thing it cannot reach, beside the standing note that backup schedules, sizes
 *  and destinations live on the hosting platform. Those two are the screen's
 *  real content in this build, so they are what is asserted — per the brief's
 *  "assert on THAT text plus the heading" case, not a weakened assertion. */

describe('Backup', () => {
  it('renders the backup heading and the honest no-API drill region, in English and Arabic', async () => {
    await forEachLanguage(
      Backup,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        /* The page's own heading and its sub-line, in the language under test. */
        expect(headingText(), label).toContain(t('Backup & Export'))
        expect(screen.getByText(t('Restore-drill results')), label).toBeInTheDocument()

        /* The region that stands in for the drill collection: the endpoint it
         * reads named verbatim (a Latin island in both directions), inside the
         * sentence that says why nothing is listed. */
        expect(screen.getByText('backup/drills'), label).toBeInTheDocument()
        expect(
          screen.getByText(
            new RegExp(
              t('Restore-drill results are read live, and this build has no API connected:').replace(
                /[.*+?^${}()|[\]\\]/g,
                '\\$&',
              ),
            ),
          ),
          label,
        ).toBeInTheDocument()

        /* The platform-side fact the screen refuses to invent. */
        expect(
          screen.getByText(
            new RegExp(
              t(
                'Backup schedules, sizes and storage destinations are not shown: backups run on the hosting platform, outside this system, and nothing here can read them.',
              )
                .slice(0, 40)
                .replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
            ),
          ),
          label,
        ).toBeInTheDocument()

        /* Nothing failed: a gap state is not an error state. */
        expect(screen.queryByTestId('state-error-retry'), label).toBeNull()
        expect(screen.queryByRole('button', { name: new RegExp(t('Retry'), 'i') }), label).toBeNull()
      },
      { role: OWNER },
    )
  })
})
