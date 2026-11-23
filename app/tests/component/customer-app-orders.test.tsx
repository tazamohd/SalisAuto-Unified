import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { CustomerAppOrders } from '@/screens/customer-app/CustomerAppOrders'

/** Customer app · My Orders (BLK-013, pack AH1). A workshop customer's orders
 *  are their job cards, estimates and invoices — read through the existing
 *  self-scoped collections, with the section totals taken from the server's
 *  `page.total` rather than counted from the page. No shop order is invented. */

const EMPTY = { rows: [], page: { page: 1, pageSize: 25, total: 0, totalPages: 0 } }

afterEach(() => {
  vi.restoreAllMocks()
})

async function mount() {
  const { CustomerAppOrders } = await import('@/screens/customer-app/CustomerAppOrders')
  return renderWithProviders(<CustomerAppOrders />, { role: 'customer' })
}

describe('CustomerAppOrders', () => {
  it('lists real job cards, estimates and invoices from the collections', async () => {
    const jobs = await repository.jobs.list()
    const invoices = await repository.invoices.list()
    await mount()
    expect(await screen.findByText('Service jobs')).toBeInTheDocument()
    expect(screen.getAllByText(jobs.rows[0]!.id).length).toBeGreaterThan(0)
    expect(screen.getAllByText(invoices.rows[0]!.id).length).toBeGreaterThan(0)
    expect(screen.getByText('Parts are not sold through this app, so there are no shop orders to list.')).toBeInTheDocument()
  })

  it('shows the server total beside each section, not a count of the rows shown', async () => {
    vi.spyOn(repository.jobs, 'list').mockResolvedValue({
      rows: [{ id: 'A3F8B2C1', cust: 'Ahmed', veh: 'Toyota Camry 2022', svc: 'maintenance', st: 'in_progress', pr: 'medium' }],
      page: { page: 1, pageSize: 25, total: 31, totalPages: 2 },
    } as never)
    vi.spyOn(repository.estimates, 'list').mockResolvedValue(EMPTY as never)
    vi.spyOn(repository.invoices, 'list').mockResolvedValue(EMPTY as never)
    await mount()
    expect(await screen.findByText('A3F8B2C1')).toBeInTheDocument()
    expect(screen.getByText('31')).toBeInTheDocument()
  })

  it('empty: says what will appear, and invents no order', async () => {
    vi.spyOn(repository.jobs, 'list').mockResolvedValue(EMPTY as never)
    vi.spyOn(repository.estimates, 'list').mockResolvedValue(EMPTY as never)
    vi.spyOn(repository.invoices, 'list').mockResolvedValue(EMPTY as never)
    await mount()
    expect(await screen.findByText('No orders yet')).toBeInTheDocument()
  })

  it('error state with a retry', async () => {
    vi.spyOn(repository.jobs, 'list').mockRejectedValue(new Error('jobs down'))
    await mount()
    expect(await screen.findByText('jobs down')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Retry/ })).toBeInTheDocument()
  })
})
