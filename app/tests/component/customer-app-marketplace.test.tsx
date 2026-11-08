import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** Customer app · Marketplace (BLK-013, pack AH1). Real catalogue rows only; a
 *  service carries no price in this schema and must not be shown as free, and
 *  nothing offers a checkout. */

const live = vi.hoisted(() => ({
  api: null as { catalogue: ReturnType<typeof vi.fn> } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get marketplaceApi() {
      return live.api
    },
  }
})

const ITEMS = [
  { id: 's1', kind: 'service', name: 'Oil Change', nameAr: null, category: null, description: null, priceHalalas: null, inStock: null },
  { id: 'p1', kind: 'package', name: 'Summer AC service', nameAr: null, category: 'AC', description: null, priceHalalas: 45000, inStock: null },
  { id: 'x1', kind: 'part', name: 'Brake pads', nameAr: null, category: null, description: null, priceHalalas: 9500, inStock: false },
]

beforeEach(() => {
  live.api = null
})

async function mount() {
  const { CustomerAppMarketplace } = await import('@/screens/customer-app/CustomerAppMarketplace')
  return renderWithProviders(<CustomerAppMarketplace />, { role: 'customer' })
}

describe('CustomerAppMarketplace', () => {
  it('fixture build: names the endpoint and lists no invented product', async () => {
    await mount()
    expect(screen.getByText('customer-app/marketplace')).toBeInTheDocument()
    expect(screen.queryByText('Brake pads')).not.toBeInTheDocument()
  })

  it('empty catalogue', async () => {
    live.api = { catalogue: vi.fn().mockResolvedValue({ items: [], checkout: false }) }
    await mount()
    expect(await screen.findByText('Nothing to browse yet')).toBeInTheDocument()
  })

  it('lists real items: a package price, an unpriced service, stock as a yes/no', async () => {
    live.api = { catalogue: vi.fn().mockResolvedValue({ items: ITEMS, checkout: false }) }
    const { container } = await mount()
    expect(await screen.findByText('Oil Change')).toBeInTheDocument()
    expect(screen.getByText(/Priced by the workshop/)).toBeInTheDocument()
    expect(screen.getByText('450.00 SAR')).toBeInTheDocument()
    expect(screen.getAllByText(/Out of stock/).length).toBeGreaterThan(0)
    /* A service is never shown as free, and nothing offers a checkout. */
    expect(container.textContent).not.toMatch(/(?<![\d,.])0\.00 SAR/)
    for (const gone of ['Checkout', 'Add to Cart', 'Buy Now', 'Pay']) {
      expect(screen.queryByRole('button', { name: gone })).not.toBeInTheDocument()
    }
  })

  it('filters by kind', async () => {
    live.api = { catalogue: vi.fn().mockResolvedValue({ items: ITEMS, checkout: false }) }
    await mount()
    await userEvent.click(await screen.findByRole('button', { name: 'Parts' }))
    expect(screen.getByText('Brake pads')).toBeInTheDocument()
    expect(screen.queryByText('Oil Change')).not.toBeInTheDocument()
  })

  it('error state', async () => {
    live.api = { catalogue: vi.fn().mockRejectedValue(new Error('catalogue down')) }
    await mount()
    expect(await screen.findByText('catalogue down')).toBeInTheDocument()
  })
})
