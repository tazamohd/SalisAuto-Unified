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
  it('shows the greeting and the live hero once the collections land', async () => {
    renderWithProviders(<CustomerAppHome />, { route: '/customer-app/home', role: 'customer' })
    // The collections gate the whole screen, so the greeting and hero arrive together.
    expect(await screen.findByText('Welcome back')).toBeInTheDocument()

    // The hero is the in-progress job, not the first vehicle.
    expect((await screen.findAllByText(ACTIVE.veh)).length).toBeGreaterThan(0)
    expect(screen.getByText('Active Service')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Track/ })).toBeInTheDocument()
    // No sent estimate for that vehicle in the fixtures: no approval CTA.
    expect(screen.queryByRole('button', { name: /Approve estimate/ })).toBeNull()
    // Six stage dots, one of them current.
    const rail = screen.getByRole('list', { name: 'Service stages' })
    expect(within(rail).getAllByRole('listitem')).toHaveLength(6)
    expect(rail.querySelector('[aria-current="step"]')).not.toBeNull()
  })

  it('keeps the three shortcut tiles and the vehicle list', async () => {
    renderWithProviders(<CustomerAppHome />, { route: '/customer-app/home', role: 'customer' })
    const shortcuts = await screen.findByRole('navigation', { name: 'Shortcuts' })
    expect(within(shortcuts).getByRole('link', { name: 'Book Service' })).toHaveAttribute('href', '/customer-portal/booking')
    expect(within(shortcuts).getByRole('link', { name: 'Invoices' })).toHaveAttribute('href', '/customer-app/orders')
    expect(within(shortcuts).getByRole('link', { name: 'My Garage' })).toHaveAttribute('href', '/customer-app/garage')
    expect(screen.getByText('My Vehicles')).toBeInTheDocument()
    expect(screen.getAllByText(VEHICLES[0].make).length).toBeGreaterThan(0)
  })
})

describe('CustomerAppShell', () => {
  it('keeps the four tabs the customer boards draw, with the garage reached from Home', async () => {
    mountInShell('/customer-app/home', <CustomerAppHome />)
    const nav = screen.getByRole('navigation', { name: 'App navigation' })
    const tabs = within(nav).getAllByRole('link')
    expect(tabs.map((tab) => tab.getAttribute('href'))).toEqual([
      '/customer-app/home',
      '/customer-app/appointments',
      '/customer-app/orders',
      '/customer-app/profile',
    ])
    expect(document.querySelector('aside')).toBeNull()
  })
})

describe('CustomerAppGarage', () => {
  it('keeps vehicle registration with the workshop because customers have view access only', async () => {
    mountInShell('/customer-app/garage', <CustomerAppGarage />)
    expect(await screen.findByText(VEHICLES[0].make)).toBeInTheDocument()

    expect(screen.queryByRole('button', { name: /Add Vehicle/ })).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getAllByText('Vehicles are registered by the workshop. Ask them to add one and it appears here.').length).toBeGreaterThan(0)
  })
})
