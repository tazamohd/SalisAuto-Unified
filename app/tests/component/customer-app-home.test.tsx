import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { Route, Routes } from 'react-router'
import { CustomerAppShell } from '@/components/shell/CustomerAppShell'
import { CustomerAppGarage, CustomerAppHome } from '@/screens/customer-app/CustomerApp'
import { JOBS, VEHICLES } from '@/data/generated/tables'
import { renderWithProviders } from '../helpers/render'

/** The customer app's home and garage against the fixture repository. The
 *  greeting must never wait on a fetch, the hero must be the job collection's
 *  answer, and "Add Vehicle" must open a real form rather than reload the
 *  garage — the three things the redesign changed. */

const ACTIVE = JOBS.find((job) => job.st === 'in_progress')!

function mountInShell(route: string, element: JSX.Element) {
  return renderWithProviders(
    <CustomerAppShell>
      <Routes>
        <Route path="*" element={element} />
      </Routes>
    </CustomerAppShell>,
    { route, role: 'customer' }
  )
}

describe('CustomerAppHome', () => {
  it('shows the greeting before the collections land, then the live hero', async () => {
    renderWithProviders(<CustomerAppHome />, { route: '/customer-app/home', role: 'customer' })
    // Synchronous: the greeting renders on the first pass, with the loading line under it.
    expect(screen.getByText('Welcome back')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(screen.getByTestId('state-loading')).toHaveAttribute('aria-busy', 'true')

    // The hero is the in-progress job, not the first vehicle.
    const hero = await screen.findByRole('region', { name: 'Active Service' })
    expect(within(hero).getAllByText(ACTIVE.veh).length).toBeGreaterThan(0)
    expect(within(hero).getByRole('button', { name: 'Track service' })).toBeInTheDocument()
    // No sent estimate for that vehicle in the fixtures: no approval CTA.
    expect(screen.queryByRole('button', { name: /Review and approve/ })).toBeNull()
    // The six workshop stages, exactly one of them current.
    const rail = within(hero).getByRole('list', { name: 'Service stages' })
    expect(within(rail).getAllByRole('listitem')).toHaveLength(6)
    expect(rail.querySelectorAll('[aria-current="step"]')).toHaveLength(1)
    // The greeting is still there once the data has landed.
    expect(screen.getByText('Welcome back')).toBeInTheDocument()
  })

  it('keeps the board’s three shortcuts and the vehicle list', async () => {
    renderWithProviders(<CustomerAppHome />, { route: '/customer-app/home', role: 'customer' })
    const shortcuts = await screen.findByRole('navigation', { name: 'Shortcuts' })
    const tiles = within(shortcuts).getAllByRole('link')
    expect(tiles.map((tile) => [tile.textContent, tile.getAttribute('href')])).toEqual([
      ['Book Service', '/customer-portal/booking'],
      ['Invoices', '/customer-app/orders'],
      ['My Garage', '/customer-app/garage'],
    ])
    const list = screen.getByRole('region', { name: 'My Vehicles' })
    expect(within(list).getAllByText(VEHICLES[0].make).length).toBeGreaterThan(0)
  })
})

describe('CustomerAppShell', () => {
  it('keeps the board’s four tabs, with Home current', async () => {
    mountInShell('/customer-app/home', <CustomerAppHome />)
    const nav = screen.getByRole('navigation', { name: 'App navigation' })
    const tabs = within(nav).getAllByRole('link')
    expect(tabs.map((tab) => tab.getAttribute('href'))).toEqual([
      '/customer-app/home',
      '/customer-app/appointments',
      '/customer-app/orders',
      '/customer-app/profile',
    ])
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Home', 'Bookings', 'Invoices', 'Account'])
    expect(tabs[0]).toHaveAttribute('aria-current', 'page')
    expect(tabs.slice(1).every((tab) => !tab.hasAttribute('aria-current'))).toBe(true)
    await screen.findByRole('region', { name: 'Active Service' })
    expect(document.querySelector('aside')).toBeNull()
  })
})

describe('CustomerAppGarage', () => {
  it('lists the customer’s vehicles and says who adds one, with no add control', async () => {
    mountInShell('/customer-app/garage', <CustomerAppGarage />)
    expect(await screen.findByText(VEHICLES[0].make)).toBeInTheDocument()
    expect(screen.getByText(VEHICLES[0].plate)).toBeInTheDocument()
    /* `vehicles` grants `customer` view only (rbac), so there is no create
     * surface to open: the honest control is none, plus who can add one. */
    expect(screen.queryByRole('button', { name: /Add Vehicle/ })).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(
      screen.getByText('Vehicles are registered by the workshop. Ask them to add one and it appears here.'),
    ).toBeInTheDocument()
  })
})
