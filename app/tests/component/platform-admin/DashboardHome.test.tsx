import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { DashboardHome } from '@/screens/dashboard/DashboardHome'
import { forEachLanguage, headingText, OWNER } from '../_helpers/renderScreen'

/** Dashboard (home). Reads `jobs`, `appointments` and `customers`, drives four
 *  KPIs off those collections, and lists the last five job cards and the next
 *  five appointments. The job id is a Latin code in both directions, so the row
 *  asserted here is the collection's own row rather than dictionary copy. */

describe('DashboardHome', () => {
  it('renders the dashboard heading, a job row and the jobs KPI, in English and Arabic', async () => {
    await forEachLanguage(
      DashboardHome,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        /* Data from the `jobs` collection: the first job card's id in Recent
         * Jobs, and the KPI the same collection drives — four of the five
         * fixture jobs are open, the completed one included until it is closed. */
        expect(await screen.findByText('A3F8B2C1'), label).toBeInTheDocument()

        /* The page's own heading, in the language under test. */
        expect(headingText(), label).toContain(t('Dashboard'))

        expect(screen.getAllByText(t('Jobs Today')).length, label).toBeGreaterThan(0)
        const open = screen.getByRole('link', { name: new RegExp(t('Jobs Today')) })
        await waitFor(() => expect(open, label).toHaveTextContent('4'))
        expect(screen.getAllByText(t('Recent Jobs')).length, label).toBeGreaterThan(0)

        /* Nothing failed, and neither table is empty. */
        expect(screen.queryByTestId('state-error-retry'), label).toBeNull()
        expect(screen.queryByText(t('No job cards yet')), label).toBeNull()
      },
      { role: OWNER },
    )
  })
})
