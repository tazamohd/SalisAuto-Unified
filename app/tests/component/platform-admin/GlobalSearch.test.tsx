import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GlobalSearch } from '@/screens/admin/GlobalSearch'
import { forEachLanguage, headingText, OWNER } from '../_helpers/renderScreen'

/** Global Search. Nothing is read until two characters are typed, so the
 *  screen's first state is its own prompt; the search then runs each real
 *  collection's `q` filter and groups whatever matched. Typing a customer's
 *  name brings that customer back from the `customers` collection, under the
 *  Customers group heading. */

describe('GlobalSearch', () => {
  it('renders the search heading, then a real match for a typed term, in English and Arabic', async () => {
    await forEachLanguage(
      GlobalSearch,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)
        const user = userEvent.setup()

        /* The page's own heading, in the language under test. */
        expect(headingText(), label).toContain(t('Global Search'))

        /* Before two characters there is nothing to read, and the screen says so
         * rather than showing an empty result list. */
        expect(screen.getByText(t('Type at least 2 characters to search')), label).toBeInTheDocument()

        /* Data from the `customers` collection, reached through the screen's own
         * search: the customer whose name was typed, under its group heading. */
        await user.type(screen.getByRole('textbox', { name: t('Global search') }), 'Ahmed')
        expect(await screen.findByText('Ahmed Al-Rashid'), label).toBeInTheDocument()
        expect(screen.getAllByText(t('Customers')).length, label).toBeGreaterThan(0)

        /* Nothing failed, and the search is not empty. */
        expect(screen.queryByTestId('state-error-retry'), label).toBeNull()
        expect(screen.queryByText(t('No results found')), label).toBeNull()
      },
      { role: OWNER },
    )
  })
})
