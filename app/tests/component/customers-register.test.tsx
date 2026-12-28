import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { CustomerRegisterFigures } from '@contract'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'

/** The Customers list with a server behind it (BOARD-011): what the row says
 *  about a customer, the views built on it, and what a role may not see. The
 *  demo build's list is `customers-port.test.tsx`. */
const h = vi.hoisted(() => ({
  rows: [] as Record<string, unknown>[],
  calls: [] as Record<string, unknown>[],
  figures: null as unknown,
}))

vi.mock('@/data/repository/apis-customer-register', () => ({
  customerRegisterApi: {
    async list(query: { page: number; pageSize: number; q?: string; view: string }) {
      h.calls.push(query)
      const rows = h.rows.filter((row) => !query.q || String(row.name).includes(query.q))
      return { rows, page: { page: query.page, pageSize: query.pageSize, total: query.q ? rows.length : 60, totalPages: 3 } }
    },
    async figures() {
      if (h.figures instanceof Error) throw h.figures
      return h.figures
    },
  },
}))

const { Customers } = await import('@/screens/registry/Customers')

const facts = {
  vehicleCount: 1,
  firstVehicle: { plate: 'RUH 4821', makeModel: 'Toyota Camry' },
  lastVisitAt: null,
  visitsKnown: true,
  inShop: false,
  serviceDue: false,
  balanceHalalas: 0,
  loyaltyTier: null,
}
const AHMED = {
  _id: 'C1',
  name: 'Ahmed Al-Rashid',
  phone: '+966 55 210 4471',
  type: 'individual',
  vehicles: 0,
  totalSpentHalalas: 999_900,
  facts: {
    ...facts,
    vehicleCount: 2,
    lastVisitAt: new Date().toISOString(),
    inShop: true,
    serviceDue: true,
    balanceHalalas: 154_675,
    loyaltyTier: 'Platinum',
  },
}
const NOKHBA = {
  _id: 'C2',
  name: 'Nokhba Car Rental',
  phone: '+966 11 460 2200',
  type: 'fleet',
  vehicles: 0,
  totalSpentHalalas: 0,
  facts: { ...facts, vehicleCount: 14, lastVisitAt: '2026-03-05T09:00:00.000Z' },
}
const FIGURES: CustomerRegisterFigures = {
  customers: 2418,
  individuals: 2381,
  corporate: 37,
  addedThisMonth: 64,
  corporateVehicles: 412,
  activeCustomers: 1136,
  serviceDue: 214,
  withBalance: 52,
}

const rowOf = async (name: string) => (await screen.findByRole('link', { name })).closest('tr')!

beforeEach(() => {
  h.rows = [AHMED, NOKHBA]
  h.calls = []
  h.figures = FIGURES
  act(() => setViewportWidth(1280))
})

describe('Customers with a server — the row', () => {
  it('names the car, the visit, what is owed and what needs attention', async () => {
    renderWithProviders(<Customers />, { role: 'owner', route: '/customers' })
    const row = await rowOf('Ahmed Al-Rashid')
    expect(row).toHaveTextContent('Toyota Camry · RUH 4821 +1')
    expect(row).toHaveTextContent('Today')
    expect(row).toHaveTextContent('1,546.75 SAR')
    for (const tag of ['In shop', 'Service due', 'Platinum']) expect(within(row).getByText(tag)).toBeInTheDocument()
    expect(row).not.toHaveTextContent('9,999')
  })

  it('counts a company’s cars rather than naming one', async () => {
    renderWithProviders(<Customers />, { role: 'owner', route: '/customers' })
    const row = await rowOf('Nokhba Car Rental')
    expect(row).toHaveTextContent('14 vehicles')
    expect(row).not.toHaveTextContent('RUH 4821')
    expect(row).toHaveTextContent('5 Mar 2026')
    expect(within(row).getByText('Corporate customer')).toBeInTheDocument()
  })

  it('shows neither a balance nor its view to a role without invoices', async () => {
    h.rows = [{ ...AHMED, facts: { ...AHMED.facts, balanceHalalas: null } }]
    h.figures = { ...FIGURES, withBalance: null, activeCustomers: null }
    renderWithProviders(<Customers />, { role: 'technician', route: '/customers?view=balance' })
    await rowOf('Ahmed Al-Rashid')
    expect(screen.queryByRole('columnheader', { name: /Balance/ })).toBeNull()
    expect(screen.queryByRole('radio', { name: /Owing a balance/ })).toBeNull()
    expect(screen.queryByRole('group', { name: 'Active 90 days' })).toBeNull()
    expect(h.calls.every((call) => call.view === 'all')).toBe(true)
  })
})

describe('Customers with a server — figures and views', () => {
  it('draws the board’s four figures with their context', async () => {
    renderWithProviders(<Customers />, { role: 'owner', route: '/customers' })
    const total = await screen.findByRole('group', { name: 'Customers' })
    await waitFor(() => expect(total).toHaveTextContent('2,418'))
    expect(total).toHaveTextContent('+64 this month')
    expect(screen.getByRole('group', { name: 'Active 90 days' })).toHaveTextContent('47% of all customers')
    expect(screen.getByRole('group', { name: 'Corporate' })).toHaveTextContent('412 vehicles')
  })

  it('opens the customers with a service due from the figure, on the first page', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Customers />, { role: 'owner', route: '/customers' })
    await rowOf('Ahmed Al-Rashid')
    await user.click(screen.getByRole('button', { name: /Next/ }))
    await waitFor(() => expect(h.calls.at(-1)).toMatchObject({ view: 'all', page: 2 }))

    await user.click(await screen.findByRole('link', { name: /Service due.*214/ }))
    await waitFor(() => expect(h.calls.at(-1)).toMatchObject({ view: 'due', page: 1 }))
    expect(screen.getByRole('radio', { name: 'Service due (214)' })).toBeChecked()
  })

  it('starts at the first page again when a view is left and opened once more', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Customers />, { role: 'owner', route: '/customers' })
    await rowOf('Ahmed Al-Rashid')
    const pages = () => screen.getByRole('navigation', { name: 'Pagination' })
    await user.click(screen.getByRole('button', { name: /Next/ }))
    await waitFor(() => expect(pages()).toHaveTextContent('26–50 of 60'))

    await user.click(screen.getByRole('radio', { name: /Corporate/ }))
    await waitFor(() => expect(h.calls.at(-1)).toMatchObject({ view: 'fleet', page: 1 }))
    await user.click(screen.getByRole('radio', { name: /^All/ }))
    await waitFor(() => expect(screen.getByRole('radio', { name: /^All/ })).toBeChecked())
    expect(pages()).toHaveTextContent('1–25 of 60')
  })

  it('starts at the first page again when a search is cleared', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Customers />, { role: 'owner', route: '/customers' })
    await rowOf('Ahmed Al-Rashid')
    await user.click(screen.getByRole('button', { name: /Next/ }))
    await waitFor(() => expect(h.calls.at(-1)).toMatchObject({ page: 2 }))

    const search = screen.getByRole('searchbox')
    await user.type(search, 'Nokhba')
    await waitFor(() => expect(h.calls.at(-1)).toMatchObject({ q: 'Nokhba', page: 1 }))
    await user.clear(search)
    await waitFor(() => expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveTextContent('1–25 of 60'))
  })

  it('opens the view the address names, and falls back from one it does not know', async () => {
    const { unmount } = renderWithProviders(<Customers />, { role: 'owner', route: '/customers?view=balance' })
    expect(await screen.findByRole('radio', { name: 'Owing a balance (52)' })).toBeChecked()
    expect(h.calls[0]).toMatchObject({ view: 'balance' })
    unmount()
    renderWithProviders(<Customers />, { role: 'owner', route: '/customers?view=nonsense' })
    expect(await screen.findByRole('radio', { name: 'All (2,418)' })).toBeChecked()
  })

  it('keeps the list when the figures cannot be read, and invents no number', async () => {
    h.figures = new Error('down')
    renderWithProviders(<Customers />, { role: 'owner', route: '/customers' })
    await rowOf('Ahmed Al-Rashid')
    await waitFor(() => expect(screen.getByRole('group', { name: 'Customers' })).toHaveTextContent('—'), { timeout: 5000 })
    expect(screen.getByRole('radio', { name: 'All' })).toBeChecked()
  })
})

describe('Customers — a new customer', () => {
  it('leads to the page that takes the customer and their car, and still adds one without a car', async () => {
    renderWithProviders(<Customers />, { role: 'advisor', route: '/customers' })
    await rowOf('Ahmed Al-Rashid')
    expect(screen.getByRole('link', { name: 'New customer & vehicle' })).toHaveAttribute('href', '/customers/new')
    expect(screen.getByRole('button', { name: 'Add Customer' })).toBeInTheDocument()
  })

  it('does not offer that page to a role that may not add vehicles', async () => {
    renderWithProviders(<Customers />, { role: 'callcenter', route: '/customers' })
    await rowOf('Ahmed Al-Rashid')
    expect(screen.queryByRole('link', { name: 'New customer & vehicle' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Add Customer' })).toBeInTheDocument()
  })
})

describe('Customers with a server — phone', () => {
  it('says the same on a card', async () => {
    act(() => setViewportWidth(390))
    renderWithProviders(<Customers />, { role: 'owner', route: '/customers' })
    const name = await screen.findByText('Ahmed Al-Rashid')
    const card = name.closest('a')!
    expect(card).toHaveTextContent('1,546.75 SAR')
    expect(card).toHaveTextContent('Toyota Camry · RUH 4821 +1 · Today')
    expect(within(card.parentElement!).getByText('In shop')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Customers' })).toBeNull()
  })
})
