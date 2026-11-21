import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { SupplierPortalOrders } from '@/screens/portals/SupplierPortalOrders'
import { forEachLanguage, headingText } from '../_helpers/renderScreen'

/** Orders (supplier portal) — the filterable table over
 *  `useCollection('purchaseOrders')`.
 *
 *  That collection is an empty fixture by design (a purchase order belongs to
 *  a tenant's real procurement history), so the table renders its empty region
 *  and the search box still offers its filters. Those are the content
 *  assertions here, as the instructions allow for a collection that is empty
 *  by design. */

describe('SupplierPortalOrders', () => {
  it('renders the heading, the empty order table and the filter, in English and Arabic', async () => {
    await forEachLanguage(
      SupplierPortalOrders,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        expect(headingText(), label).toContain(t('Orders'))

        /* The purchaseOrders read answered with no row. */
        expect(await screen.findByText(t('No orders found')), label).toBeInTheDocument()
        expect(screen.getByText(t('No orders match the current filters.')), label).toBeInTheDocument()

        /* The screen's own search is still offered over that empty table. */
        expect(screen.getByLabelText(t('Search orders')), label).toBeInTheDocument()

        /* Empty is not failed: no error state, no retry. */
        expect(screen.queryByTestId('state-error-retry'), label).toBeNull()
      },
      { role: 'supplier' },
    )
  })
})
