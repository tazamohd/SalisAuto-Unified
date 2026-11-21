import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { SupplierPortal } from '@/screens/portals/SupplierPortal'
import { forEachLanguage, headingText } from '../_helpers/renderScreen'

/** The supplier's own portal: active orders, recent deliveries and the
 *  performance strip, all over `useCollection('purchaseOrders')` and
 *  `useCollection('suppliers')`.
 *
 *  Both collections are empty fixtures by design — a purchase order belongs to
 *  a tenant's real procurement history, so the registry ships none — and the
 *  screen renders its two empty regions rather than inventing an order. Those
 *  are the content assertions here, as the instructions allow for a collection
 *  that is empty by design. The page has no `h1`, so the heading read back is
 *  its first section heading, "Active Orders". */

describe('SupplierPortal', () => {
  it('renders the orders section and its empty regions, in English and Arabic', async () => {
    await forEachLanguage(
      SupplierPortal,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        expect(headingText(), label).toContain(t('Active Orders'))

        /* The purchaseOrders read answered with no row, so both lists say so. */
        expect(await screen.findByText(t('No active orders')), label).toBeInTheDocument()
        expect(screen.getByText(t('No recent deliveries')), label).toBeInTheDocument()

        /* The supplier's greeting still names the signed-in supplier. */
        expect(screen.getByText(new RegExp(t('Welcome'))), label).toBeInTheDocument()

        /* Empty is not failed: no error state, no retry. */
        expect(screen.queryByTestId('state-error-retry'), label).toBeNull()
      },
      { role: 'supplier' },
    )
  })
})
