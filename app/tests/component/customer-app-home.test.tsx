import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { Route, Routes } from 'react-router'
import { CustomerAppShell } from '@/components/shell/CustomerAppShell'
import { CustomerAppHome } from '@/screens/customer-app/CustomerApp'
import { JOBS, VEHICLES } from '@/data/generated/tables'
import { renderWithProviders } from '../helpers/render'

/** The customer app's home and its shell against the fixture repository, as
 *  the workshop-flow customer boards draw them: the hero is the job
 *  collection's answer rather than the first vehicle, the shortcuts lead to
 *  screens that exist, and the tab bar is the boards' four tabs. */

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
  it('greets before the collections land, with the loading state under it, then the live hero', async () => {
    renderWithProviders(<CustomerAppHome />, { route: '/customer-app/home', role: 'customer' })
    // Synchronous: the greeting renders on the first pass, with the loading state under it.
    expect(screen.getByRole('heading', { level: 1, name: /^Good (morning|afternoon|evening), / })).toBeInTheDocument()
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Your car is in service' })).toBeNull()

    /* The greeting lives in the shell, so finding it does not mean the
     *  screen's collections have landed — the hero heading is the
     *  synchronization point for everything below it. */
    expect(await screen.findByRole('heading', { level: 2, name: 'Your car is in service' })).toBeInTheDocument()

    // The hero is the in-progress job, not the first vehicle.
    expect(await screen.findByRole('heading', { name: 'Your car is in service' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: /^Good (morning|afternoon|evening), / })).toBeInTheDocument()
    expect(screen.getAllByText(ACTIVE.veh).length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: 'Track details' })).toHaveAttribute(
      'href',
      `/customer-app/service-tracking?job=${ACTIVE.id}`
    )
    // No sent estimate for that vehicle in the fixtures: no approval CTA.
    expect(screen.queryByRole('button', { name: 'Review and respond' })).toBeNull()
    // The stage rail and the three shortcuts are pinned by
    // customer-app-workshop-flow.test.tsx.
  })

  it('lists the customer’s vehicles from the collection', async () => {
    renderWithProviders(<CustomerAppHome />, { route: '/customer-app/home', role: 'customer' })
    const heading = await screen.findByRole('heading', { name: 'My Vehicles' })
    const section = heading.closest('section') as HTMLElement
    expect(within(section).getAllByText(VEHICLES[0].make).length).toBeGreaterThan(0)
    expect(within(section).getAllByRole('listitem').length).toBeGreaterThan(0)
  })
})

describe('CustomerAppShell', () => {
  it('keeps the four board tabs and no operational sidebar', () => {
    mountInShell('/customer-app/home', <CustomerAppHome />)
    const nav = screen.getByRole('navigation', { name: 'App navigation' })
    const tabs = within(nav).getAllByRole('link')
    expect(tabs.map((tab) => tab.getAttribute('href'))).toEqual([
      '/customer-app/home',
      '/customer-app/appointments',
      '/customer-app/orders',
      '/customer-app/profile',
    ])
    expect(tabs[0]).toHaveAttribute('aria-current', 'page')
    expect(document.querySelector('aside')).toBeNull()
  })
})
