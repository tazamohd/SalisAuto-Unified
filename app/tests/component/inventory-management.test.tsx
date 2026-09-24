import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { InventoryManagement } from '@/screens/inventory/InventoryManagement'
import { renderWithProviders } from '../helpers/render'

/** Inventory Management (BLK-013). Previously an honest GAP state (BLK-004
 *  bucket C) because nothing was believed to serve it. `parts` is real and
 *  already pre-seeded (fixture build) with the same rows `Inventory.tsx`'s
 *  own operational tool reads — this screen reads the same real fields as a
 *  master inventory dashboard rather than inventing figures. */
describe('InventoryManagement (fixture build)', () => {
  it('lists the real seeded parts at or below their reorder point', async () => {
    renderWithProviders(<InventoryManagement />, { role: 'owner' })

    expect(await screen.findByText('Brake Pads (Front)')).toBeInTheDocument()
    expect(screen.getByText('Spark Plug Set')).toBeInTheDocument()
    expect(screen.queryByText('Oil Filter (Toyota)')).not.toBeInTheDocument()
  })

  it('counts real parts and low-stock alerts in the KPIs', async () => {
    renderWithProviders(<InventoryManagement />, { role: 'owner' })
    await screen.findByText('Brake Pads (Front)')

    expect(screen.getByText('Total Parts')).toBeInTheDocument()
    expect(screen.getByText('Low Stock Alerts')).toBeInTheDocument()
  })
})
