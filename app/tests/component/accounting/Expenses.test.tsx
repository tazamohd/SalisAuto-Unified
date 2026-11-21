import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { Expenses } from '@/screens/accounting/Accounting'
import { forEachLanguage, headingText, OWNER } from '../_helpers/renderScreen'

/** Expenses (/expenses). Reads the `expenses` collection through
 *  `useCollection`, so the fixture build renders the registry's own rows.
 *
 *  Asserted in both directions: the page heading, an expense the collection
 *  actually carries (its vendor and its amount), and the absence of the error
 *  state. */

describe('Expenses', () => {
  it('renders the heading, a real expense row and its amount, in English and Arabic', async () => {
    await forEachLanguage(
      Expenses,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        /* The page's own heading, in the language under test. */
        expect(headingText(), label).toContain(t('Expenses'))

        /* Data from the collection: expense EXP-0045, its vendor and the
         * 450 SAR it was recorded for. */
        const cell = await screen.findByText('EXP-0045')
        const row = (cell.closest('tr') ?? document.body) as HTMLElement
        expect(within(row).getByText('Jarir Bookstore'), label).toBeInTheDocument()
        expect(within(row).getByText('450.00 SAR'), label).toBeInTheDocument()

        /* Nothing failed: no error state and no empty-collection state. */
        expect(screen.queryByRole('button', { name: new RegExp(t('Try again'), 'i') }), label).toBeNull()
        expect(screen.queryByText(t('No expenses recorded')), label).toBeNull()
      },
      { role: OWNER, route: '/expenses' },
    )
  })
})
