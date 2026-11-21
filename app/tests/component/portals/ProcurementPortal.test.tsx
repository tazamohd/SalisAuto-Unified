import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { ProcurementPortal } from '@/screens/network/Procurement'
import { forEachLanguage, headingText } from '../_helpers/renderScreen'

/** Procurement Portal — the approval queue over
 *  `useCollection('requisitions', { filter: { status: 'submitted' } })`, with
 *  the purchase-order and supplier counts beside it.
 *
 *  `requisitions` is an empty fixture collection by design (the registry seeds
 *  requisitions per test rather than shipping rows), so the queue renders its
 *  empty region and the stat strip reads it as nothing pending. Those are the
 *  content assertions here, as the instructions allow for a collection that is
 *  empty by design. */

describe('ProcurementPortal', () => {
  it('renders the heading, the empty approval queue and its stat, in English and Arabic', async () => {
    await forEachLanguage(
      ProcurementPortal,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        expect(headingText(), label).toContain(t('Procurement Portal'))

        /* The requisitions read answered with no submitted request, so the
         * queue says so instead of inventing one. */
        expect(await screen.findByText(t('Nothing pending')), label).toBeInTheDocument()
        expect(
          screen.getByText(t('No requisitions are waiting for approval right now.')),
          label,
        ).toBeInTheDocument()

        /* The same read drives the strip's first figure. */
        expect(screen.getByText(t('Pending Approval')), label).toBeInTheDocument()

        /* Empty is not failed: no error state, no retry. */
        expect(screen.queryByTestId('state-error-retry'), label).toBeNull()
      },
      { role: 'procurement' },
    )
  })
})
