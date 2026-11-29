import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { renderScreen } from '../helpers/render'
import { setViewportWidth } from '@/test-setup'
import { APPOINTMENTS, INVOICES, JOBS, VEHICLES } from '@/data/generated/tables'
import { ClientPortalAppointments } from '@/screens/portals/client/ClientPortalAppointments'
import { ClientPortalDashboard } from '@/screens/portals/client/ClientPortalDashboard'
import { ClientPortalInvoices } from '@/screens/portals/client/ClientPortalInvoices'
import { ClientPortalServiceHistory } from '@/screens/portals/client/ClientPortalServiceHistory'
import { ClientPortalVehicles } from '@/screens/portals/client/ClientPortalVehicles'
import { PortalAppointments } from '@/screens/portals/misc/PortalAppointments'
import { PortalVehicles } from '@/screens/portals/misc/PortalVehicles'
import { isDone } from '@/screens/portals/portal-data'
import { CustomerAppPayments } from '@/screens/customer-app/CustomerAppPayments'
import { CustomerPortal } from '@/screens/portals/CustomerPortal'

/** Section 1 — the customer portal at phone width (390 px).
 *
 *  `setViewportWidth` drives the same `(max-width: 860px)` query `useIsMobile`
 *  reads, so these render the real phone branch of each screen rather than a
 *  mocked one. Each case pins what the phone composition owes the customer:
 *  the compact page header, the content as cards (never the wide table), and
 *  the screen's own loading / empty / error states still reachable. The
 *  390×844 overflow itself is measured in a browser by
 *  `scripts/mobile-audit.mjs`; jsdom has no layout. */

beforeEach(() => {
  setViewportWidth(390)
})

afterEach(() => {
  setViewportWidth(1280)
})

/** The phone header is `MobilePageHeader`'s h1; the wide one carries a
 *  `page-header` test id, which must be absent on a phone. */
function expectPhoneHeader(title: string) {
  expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument()
  expect(screen.queryByTestId('page-header')).toBeNull()
}

describe('ClientPortalAppointments — phone', () => {
  it('shows the bookings as cards under a status filter rail', async () => {
    renderScreen(ClientPortalAppointments, { role: 'customer' })
    const first = APPOINTMENTS[0]!
    expect((await screen.findAllByText(first.veh)).length).toBeGreaterThan(0)
    expectPhoneHeader('Appointments')
    expect(screen.queryByRole('table')).toBeNull()

    const rail = screen.getByRole('tablist', { name: 'Filter by status' })
    const all = within(rail).getByRole('tab', { name: new RegExp(`All\\s*${APPOINTMENTS.length}`) })
    expect(all).toHaveAttribute('aria-selected', 'true')
  })

  it('narrows the cards to the status picked on the rail', async () => {
    renderScreen(ClientPortalAppointments, { role: 'customer' })
    await screen.findAllByText(APPOINTMENTS[0]!.veh)
    const rail = screen.getByRole('tablist', { name: 'Filter by status' })
    const noShows = APPOINTMENTS.filter((a) => a.status === 'no-show')
    const others = APPOINTMENTS.filter((a) => a.status !== 'no-show')

    fireEvent.click(within(rail).getByRole('tab', { name: /No-show/ }))

    expect(within(rail).getByRole('tab', { name: /No-show/ })).toHaveAttribute('aria-selected', 'true')
    for (const row of noShows) expect(screen.getAllByText(row.veh).length).toBeGreaterThan(0)
    const hidden = others.find((row) => !noShows.some((n) => n.veh === row.veh))
    if (hidden) expect(screen.queryByText(hidden.veh)).toBeNull()
  })
})

describe('PortalAppointments — phone', () => {
  it('shows the bookings as cards under a status filter rail', async () => {
    renderScreen(PortalAppointments, { role: 'owner' })
    expect((await screen.findAllByText(APPOINTMENTS[0]!.cust)).length).toBeGreaterThan(0)
    expectPhoneHeader('Appointments')
    expect(screen.queryByRole('table')).toBeNull()
    const rail = screen.getByRole('tablist', { name: 'Filter by status' })
    fireEvent.click(within(rail).getByRole('tab', { name: /Awaiting/ }))
    expect(within(rail).getByRole('tab', { name: /Awaiting/ })).toHaveAttribute('aria-selected', 'true')
  })
})

describe('Vehicle lists — phone', () => {
  it('ClientPortalVehicles shows the vehicles as cards with a status rail', async () => {
    renderScreen(ClientPortalVehicles, { role: 'customer' })
    expect((await screen.findAllByText(VEHICLES[0]!.make)).length).toBeGreaterThan(0)
    expectPhoneHeader('My Vehicles')
    expect(screen.queryByRole('table')).toBeNull()
    const rail = screen.getByRole('tablist', { name: 'Filter by status' })
    const active = VEHICLES.filter((v) => v.status === 'active').length
    expect(within(rail).getByRole('tab', { name: new RegExp(`Active\\s*${active}`) })).toBeInTheDocument()
  })

  it('PortalVehicles shows the register as cards, filterable by status', async () => {
    renderScreen(PortalVehicles, { role: 'owner' })
    expect((await screen.findAllByText(VEHICLES[0]!.make)).length).toBeGreaterThan(0)
    expectPhoneHeader('Vehicles')
    expect(screen.queryByRole('table')).toBeNull()
    const rail = screen.getByRole('tablist', { name: 'Filter by status' })
    fireEvent.click(within(rail).getByRole('tab', { name: /In Service/ }))
    for (const v of VEHICLES.filter((row) => row.status !== 'service')) {
      if (!VEHICLES.some((o) => o.status === 'service' && o.make === v.make)) expect(screen.queryByText(v.make)).toBeNull()
    }
  })
})

describe('ClientPortalServiceHistory — phone', () => {
  it('keeps the phone header and lists completed work as cards', async () => {
    renderScreen(ClientPortalServiceHistory, { role: 'customer' })
    expectPhoneHeader('Service History')
    const done = JOBS.filter((job) => isDone(job as never))
    if (done.length) {
      expect((await screen.findAllByText(done[0]!.id)).length).toBeGreaterThan(0)
    } else {
      expect(await screen.findByText('No completed service yet')).toBeInTheDocument()
    }
    expect(screen.queryByRole('table')).toBeNull()
  })
})

describe('ClientPortalInvoices — phone', () => {
  it('shows invoices as cards under the phone header', async () => {
    renderScreen(ClientPortalInvoices, { role: 'customer' })
    expect((await screen.findAllByText(INVOICES[0]!.id)).length).toBeGreaterThan(0)
    expectPhoneHeader('Invoices')
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getByRole('tab', { name: 'Monthly statement' })).toBeInTheDocument()
  })
})

describe('ClientPortalDashboard — phone', () => {
  it('makes each summary tile the way into its own list', async () => {
    renderScreen(ClientPortalDashboard, { role: 'customer' })
    expectPhoneHeader('My Dashboard')
    const vehicles = await screen.findByRole('link', { name: /My Vehicles/ })
    expect(vehicles).toHaveAttribute('href', '/client-portal-vehicles')
    expect(screen.getByRole('link', { name: /Appointments/ })).toHaveAttribute('href', '/client-portal-appointments')
    expect(screen.getByRole('link', { name: /Open Invoices/ })).toHaveAttribute('href', '/client-portal-invoices')
  })
})

describe('CustomerAppPayments — phone', () => {
  it('keeps the compact header and lists each invoice as its own card', async () => {
    renderScreen(CustomerAppPayments, { role: 'customer' })
    expect((await screen.findAllByText(INVOICES[0]!.id)).length).toBeGreaterThan(0)
    expectPhoneHeader('Payments')
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getByText('Payment Methods')).toBeInTheDocument()
  })
})

describe('CustomerPortal — phone', () => {
  it('greets the customer in the phone header and keeps the quick actions in reach', async () => {
    renderScreen(CustomerPortal, { role: 'customer' })
    expect(screen.getByRole('heading', { level: 1, name: /^Hi, / })).toBeInTheDocument()
    expect(screen.queryByTestId('page-header')).toBeNull()
    const actions = screen.getByRole('navigation', { name: 'Quick Actions' })
    expect(actions).toBeInTheDocument()
    expect((await screen.findAllByText(VEHICLES[0]!.make)).length).toBeGreaterThan(0)
    expect(screen.getByRole('list', { name: 'My Vehicles' }).className).toContain('overflow-x-auto')
  })
})
