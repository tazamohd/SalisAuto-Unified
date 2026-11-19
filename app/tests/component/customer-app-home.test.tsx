import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { Route, Routes } from 'react-router'
import { CustomerAppShell } from '@/components/shell/CustomerAppShell'
import { CustomerAppGarage, CustomerAppHome } from '@/screens/customer-app/CustomerApp'
import { JOBS, VEHICLES } from '@/data/generated/tables'
import { renderWithProviders } from '../helpers/render'

/** The customer app's home and garage against the fixture repository, as the
 *  workshop-flow boards (#263) draw them: the hero is the job collection's
 *  answer, the home keeps three real shortcuts, the tab bar has the boards'
 *  four tabs, and the garage offers no "Add Vehicle" — a customer holds view
 *  only on `vehicles`, so the screen says who can add one instead. */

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
  it('shows a loading state until the collections land, then the greeting and the live hero', async () => {
    renderWithProviders(<CustomerAppHome />, { route: '/customer-app/home', role: 'customer' })
    // First pass: the collections are still loading.
    expect(screen.getByTestId('state-loading')).toBeInTheDocument()

    // The greeting, with the signed-in customer's name as the page heading.
    expect(await screen.findByText('Welcome back')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).not.toBeEmptyDOMElement()

    /* The greeting lives in the shell, so finding it does not mean the
     *  screen's collections have landed — the hero heading is the
     *  synchronization point for everything below it. */
    expect(await screen.findByRole('heading', { level: 2, name: 'Active Service' })).toBeInTheDocument()

    // The hero is the in-progress job, not the first vehicle.
    expect(screen.getAllByText(ACTIVE.veh).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Track service' })).toBeInTheDocument()
    // No estimate waits on this customer in the fixtures: no approval card.
    expect(screen.queryByText('Approval needed')).toBeNull()
    // Six stage segments, one of them current.
    const rail = screen.getByRole('list', { name: 'Service stages' })
    expect(within(rail).getAllByRole('listitem')).toHaveLength(6)
    expect(rail.querySelector('[aria-current="step"]')).not.toBeNull()
  })

  it('keeps the three shortcuts as real links and the vehicle list', async () => {
    renderWithProviders(<CustomerAppHome />, { route: '/customer-app/home', role: 'customer' })
    const shortcuts = await screen.findByRole('navigation', { name: 'Shortcuts' })
    expect(within(shortcuts).getByRole('link', { name: 'Book Service' })).toHaveAttribute('href', '/customer-portal/booking')
    expect(within(shortcuts).getByRole('link', { name: 'Invoices' })).toHaveAttribute('href', '/customer-app/orders')
    expect(within(shortcuts).getByRole('link', { name: 'My Garage' })).toHaveAttribute('href', '/customer-app/garage')
    expect(screen.getByRole('heading', { level: 2, name: 'My Vehicles' })).toBeInTheDocument()
    expect(screen.getAllByText(VEHICLES[0].make).length).toBeGreaterThan(0)
  })
})

describe('CustomerAppShell', () => {
  it('keeps the four board tabs, marks the current one, and draws no sidebar', async () => {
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
    expect(await screen.findByText('Welcome back')).toBeInTheDocument()
    expect(document.querySelector('aside')).toBeNull()
  })
})

describe('CustomerAppGarage', () => {
  it('lists the vehicles with their plates and says the workshop adds new ones', async () => {
    mountInShell('/customer-app/garage', <CustomerAppGarage />)
    expect(await screen.findByText(VEHICLES[0].make)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('My Garage')

    const plate = screen.getAllByText(VEHICLES[0].plate)[0]
    expect(plate).toHaveAttribute('dir', 'ltr')

    // A customer cannot create a vehicle, so there is no control that pretends to.
    expect(screen.queryByRole('button', { name: /Add Vehicle/ })).toBeNull()
    expect(
      screen.getByText('Vehicles are registered by the workshop. Ask them to add one and it appears here.')
    ).toBeInTheDocument()
  })
})
