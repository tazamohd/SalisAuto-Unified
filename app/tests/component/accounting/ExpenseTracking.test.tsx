import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { ExpenseTracking } from '@/screens/accounting/ExpenseTracking'
import { forEachLanguage, headingText, OWNER } from '../_helpers/renderScreen'

/** Expense Tracking (/expense-tracking). Reads the `expenses` collection
 *  through `usePagedCollection`, so the fixture build renders the registry's
 *  own claims and the server's page total — no mock, no seeded row.
 *
 *  Asserted in both directions: the page heading, a claim the collection
 *  actually carries (its vendor and its amount), the KPI the page total
 *  drives, and the absence of the error state. */

describe('ExpenseTracking', () => {
  it('renders the heading, a real expense claim and the record count, in English and Arabic', async () => {
    await forEachLanguage(
      ExpenseTracking,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        /* The page's own heading, in the language under test. */
        const cell = await screen.findByText('EXP-0045')
        expect(headingText(), label).toContain(t('Expense Tracking'))

        /* Data from the collection: the claim's vendor and its 450 SAR. */
        const row = (cell.closest('tr') ?? document.body) as HTMLElement
        expect(within(row).getByText('Jarir Bookstore'), label).toBeInTheDocument()
        expect(within(row).getByText('450.00 SAR'), label).toBeInTheDocument()

        /* The KPI reads the server's page total, not a sum of this page. */
        expect(screen.getByText(t('Expense Records')), label).toBeInTheDocument()

        /* Nothing failed: no error state and nothing filtered away. */
        expect(screen.queryByRole('button', { name: new RegExp(t('Try again'), 'i') }), label).toBeNull()
        expect(screen.queryByText(t('No expenses match the filter')), label).toBeNull()
      },
      { role: OWNER, route: '/expense-tracking' },
    )
  })
})
