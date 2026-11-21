import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Branches } from '@/screens/admin/Branches'
import { forEachLanguage, headingText, OWNER } from '../_helpers/renderScreen'

/** Branches (Administration). Against a live API the screen lists the
 *  `branches` collection; with none connected it falls back to its own branch
 *  cards, which carry the branch name, its city, the bay count and the monthly
 *  revenue figure. Branch names and the revenue string are raw data, not
 *  dictionary copy, so they read the same in both directions. */

describe('Branches', () => {
  it('renders the branches heading, a branch and its revenue, in English and Arabic', async () => {
    await forEachLanguage(
      Branches,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        /* The page's own heading, in the language under test. */
        expect(headingText(), label).toContain(t('Branches'))

        /* Data from the screen's branch collection: the main branch's name, its
         * bay count, and the monthly revenue it reports. */
        const name = await screen.findByText('Riyadh Main')
        expect(name, label).toBeInTheDocument()
        expect(screen.getByText('485K SAR'), label).toBeInTheDocument()
        expect(screen.getByText('Dammam Branch'), label).toBeInTheDocument()
        expect(screen.getAllByText(t('Monthly Revenue')).length, label).toBeGreaterThan(0)

        /* Nothing failed, and the collection is not empty. */
        expect(screen.queryByTestId('state-error-retry'), label).toBeNull()
        expect(screen.queryByText(t('No branches found')), label).toBeNull()
      },
      { role: OWNER },
    )
  })
})
