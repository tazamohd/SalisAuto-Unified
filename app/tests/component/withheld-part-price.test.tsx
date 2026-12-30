import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository } from '@/data/repository'
import { defaultUnitCostHalalas } from '@/screens/network/purchase-order/shared'
import { PurchaseAgentInventory } from '@/screens/portals/purchase/PurchaseAgentInventory'
import { arabic, renderWithProviders } from '../helpers/render'

/** The server sends a part's sell price as null to a role that may not see
 *  estimate prices. A withheld price is said to be hidden, never SAR 0. */
type Part = Parameters<typeof defaultUnitCostHalalas>[0]
const PART = { _id: 'part-1', _version: 1, sku: 'BRK-1', name: 'Brake pads', stock: 4, reorder: 2, price: null, priceHalalas: null, costHalalas: null } as unknown as Part

afterEach(() => {
  vi.restoreAllMocks()
})

describe('a withheld part price', () => {
  it.each(['en', 'ar'] as const)('is hidden, in the row and in the total (%s)', async (language) => {
    vi.spyOn(repository.parts, 'list').mockResolvedValue({
      rows: [PART],
      page: { page: 1, pageSize: 25, total: 1, totalPages: 1 },
    } as never)
    const { container } = renderWithProviders(<PurchaseAgentInventory />, { role: 'procurement', language })
    await screen.findByText('BRK-1')
    const hidden = language === 'ar' ? arabic('Hidden for your role') : 'Hidden for your role'
    expect(screen.getAllByText(hidden)).toHaveLength(2)
    expect(container.textContent).not.toMatch(/\b0\.00\b/)
  })

  it('leaves an order line’s cost to be typed', () => {
    expect(defaultUnitCostHalalas(PART, true)).toBeNull()
    expect(defaultUnitCostHalalas({ ...PART, price: '120.50', priceHalalas: 12_050 } as Part, true)).toBe(12_050)
  })
})
