import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { FinancialStatements } from '@/screens/accounting/Reports'
import { forEachLanguage, headingText, OWNER } from '../_helpers/renderScreen'

/** Financial Statements (/financial-statements). Reads `chartOfAccounts`,
 *  `expenses` and `invoices`, then states the summary figures those rows add
 *  up to — on a fixture build the client sum is exact, because the mock
 *  repository hands back every row.
 *
 *  Asserted in both directions: the page heading, the Assets figure the
 *  chart of accounts actually carries (842,500 + 156,200 + 234,800 +
 *  1,450,000 = 2,683,500 SAR), and the absence of the error state. */

describe('FinancialStatements', () => {
  it('renders the heading and the assets total the chart of accounts carries, in English and Arabic', async () => {
    await forEachLanguage(
      FinancialStatements,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        /* The page's own heading, in the language under test. */
        expect(await screen.findByText(t('Statement Summary')), label).toBeInTheDocument()
        expect(headingText(), label).toContain(t('Financial Statements'))

        /* Data from the collection: the assets side, summed over the four
         * Assets accounts the chart of accounts holds. */
        expect(screen.getByText('2,683,500.00 SAR'), label).toBeInTheDocument()

        /* Nothing failed, and the ledger is not empty. */
        expect(screen.queryByRole('button', { name: new RegExp(t('Try again'), 'i') }), label).toBeNull()
        expect(
          screen.queryByText(t('No accounts, invoices or expenses are recorded yet, so every figure here is zero.')),
          label,
        ).toBeNull()
      },
      { role: OWNER, route: '/financial-statements' },
    )
  })
})
