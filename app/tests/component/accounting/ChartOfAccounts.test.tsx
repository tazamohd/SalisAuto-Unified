import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { ChartOfAccounts } from '@/screens/accounting/Accounting'
import { forEachLanguage, headingText, OWNER } from '../_helpers/renderScreen'

/** Chart of Accounts (/chart-of-accounts). Reads the whole `chartOfAccounts`
 *  and `accountGroups` collections, so the fixture build renders the
 *  registry's own accounts through `buildAccountTree` — no mock, no seeded row.
 *
 *  Asserted in both directions: the page heading, an account the collection
 *  actually carries (code `1000` and its rolled-up balance), and the absence
 *  of the error state. */

describe('ChartOfAccounts', () => {
  it('renders the heading, a real account row and its balance, in English and Arabic', async () => {
    await forEachLanguage(
      ChartOfAccounts,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        /* The page's own heading, in the language under test. */
        expect(headingText(), label).toContain(t('Chart of Accounts'))

        /* Data from the collection: account 1000 "Cash & Bank" and the balance
         * the tree rolled up for it, 842,500 SAR. */
        const code = await screen.findByText('1000')
        const line = code.closest('li[data-kind="account"]')
        expect(line, label).not.toBeNull()
        expect(line?.textContent, label).toContain('842,500.00 SAR')

        /* Nothing failed: no error state, no retry, and not the empty tree. */
        expect(screen.queryByRole('button', { name: new RegExp(t('Try again'), 'i') }), label).toBeNull()
        expect(screen.queryByText(t('No accounts yet')), label).toBeNull()
      },
      { role: OWNER, route: '/chart-of-accounts' },
    )
  })
})
