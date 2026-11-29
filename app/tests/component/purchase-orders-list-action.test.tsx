import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { PurchaseOrdersList } from '@/screens/parts/PurchaseOrdersList'
import { renderWithProviders } from '../helpers/render'

/** The PO register is where purchasing lands (live audit, M10): the sidebar's
 *  one purchasing link opens this list, and the new-order form at
 *  `/purchase-order` opens from its «New purchase order» action — which is
 *  hidden, not disabled, from a role without `procurement:c`. */
describe('PurchaseOrdersList — the register owns the create action', () => {
  it('offers New purchase order to a role that may raise one', async () => {
    renderWithProviders(<PurchaseOrdersList />, { role: 'owner', route: '/purchase-orders' })
    expect(
      await screen.findByRole('heading', { level: 1, name: /Purchase Orders/ }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /New purchase order/ })).toBeInTheDocument()
  })

  it('hides the action from a role that may only view orders', async () => {
    renderWithProviders(<PurchaseOrdersList />, { role: 'accountant', route: '/purchase-orders' })
    expect(
      await screen.findByRole('heading', { level: 1, name: /Purchase Orders/ }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /New purchase order/ })).not.toBeInTheDocument()
  })
})
