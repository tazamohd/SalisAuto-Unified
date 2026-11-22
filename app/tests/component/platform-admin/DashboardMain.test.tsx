import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { DashboardMain } from '@/screens/dashboard/DashboardMain'
import { forEachLanguage, headingText, OWNER } from '../_helpers/renderScreen'

/** Dashboard (overview & analytics). Reads `jobs` and `technicians`: four KPIs
 *  and the jobs-by-status breakdown come off the job collection, the ranking
 *  table off the technician collection, sorted by rating. Technician names and
 *  ratings are raw data, so they read the same in both directions. */

describe('DashboardMain', () => {
  it('renders the dashboard heading, the top technician and the status breakdown, in English and Arabic', async () => {
    await forEachLanguage(
      DashboardMain,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        /* Data from the `technicians` collection: the highest-rated technician
         * tops the ranking, with the rating that put him there. */
        expect(await screen.findByText('Yousef Al-Otaibi'), label).toBeInTheDocument()
        expect(screen.getByText('4.9'), label).toBeInTheDocument()

        /* The page's own heading, in the language under test. */
        expect(headingText(), label).toContain(t('Dashboard'))

        /* Data from the `jobs` collection: the breakdown section and the
         * in-progress bucket the two in-progress fixture jobs fill.  */
        expect(screen.getAllByText(t('Jobs by Status')).length, label).toBeGreaterThan(0)
        expect(screen.getAllByText(t('in progress')).length, label).toBeGreaterThan(0)
        expect(screen.getAllByText(t('Top Technicians')).length, label).toBeGreaterThan(0)

        /* Nothing failed, and neither collection is empty. */
        expect(screen.queryByTestId('state-error-retry'), label).toBeNull()
        expect(screen.queryByText(t('No technicians registered')), label).toBeNull()
        expect(screen.queryByText(t('No job cards yet')), label).toBeNull()
      },
      { role: OWNER },
    )
  })
})
