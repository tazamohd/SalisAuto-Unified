import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { LiabilitiesManagement } from '@/screens/accounting/LiabilitiesManagement'
import { forEachLanguage, headingText, OWNER } from '../_helpers/renderScreen'

/** Liabilities Management (/liabilities-management). The liability rows and
 *  the total come from `GET /accounting/reports/trial-balance`, whose accessor
 *  is null on a build with no API; the screen has no fixture fallback by
 *  design and renders its named gap region instead of a table. That region IS
 *  this screen's content on a fixture build, so the content assertion is on
 *  the gap's own copy and on the endpoint it names.
 *
 *  Asserted in both directions: the page heading, the gap region with the
 *  reason it states and the ledger endpoint it carries, and the absence of the
 *  error state. */

describe('LiabilitiesManagement', () => {
  it('renders the heading and the named trial-balance gap, in English and Arabic', async () => {
    await forEachLanguage(
      LiabilitiesManagement,
      async ({ dir, t, label, result }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        /* The page's own heading, in the language under test. */
        expect(headingText(), label).toContain(t('Liabilities Management'))

        /* The screen's own region, and the endpoint it names as the gap. */
        expect(screen.getByText(t('Not available yet')), label).toBeInTheDocument()
        expect(
          screen.getByText(
            t(
              'Liability accounts are summed by the server over your whole organization. Connect the API to see it — no figures are estimated here.',
            ),
          ),
          label,
        ).toBeInTheDocument()
        expect(
          result.container.querySelector('[data-endpoint]')?.getAttribute('data-endpoint'),
          label,
        ).toContain('GET /accounting/reports/trial-balance')

        /* Nothing failed: no error state and no retry. */
        expect(screen.queryByRole('button', { name: new RegExp(t('Try again'), 'i') }), label).toBeNull()
      },
      { role: OWNER, route: '/liabilities-management' },
    )
  })
})
