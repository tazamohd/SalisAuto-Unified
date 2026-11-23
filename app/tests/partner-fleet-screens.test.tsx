/** The Fleet Partner portal on screen: home, vehicles, request, approvals,
 *  billing and team over the demo client (no `VITE_API_URL` in the test build).
 *
 *  The demo store is one module-wide instance, as in the app, so it is reset
 *  before every test; each test that acts also takes its Undo, which is itself
 *  the behaviour under test — the line returns to its action in place. */
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from './helpers/render'
import { FleetPartnerHome } from '@/screens/partner/fleet/FleetPartnerHome'
import { FleetPartnerVehicles } from '@/screens/partner/fleet/FleetPartnerVehicles'
import { FleetPartnerRequest } from '@/screens/partner/fleet/FleetPartnerRequest'
import { FleetPartnerApprovals } from '@/screens/partner/fleet/FleetPartnerApprovals'
import { FleetPartnerBilling } from '@/screens/partner/fleet/FleetPartnerBilling'
import { FleetPartnerSettings } from '@/screens/partner/fleet/FleetPartnerSettings'
import { FleetPartnerShell } from '@/screens/partner/fleet/shell'
import { SCREENS } from '@/screens/domains/partner-fleet'
import { entryOf } from '@/screens/registry'
import { fleetPartnerApi, resetFleetPartnerDemo } from '@/data/repository/apis-fleet-partner'

const undoFromToast = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))
}

describe('Fleet Partner portal screens', () => {
  beforeEach(() => resetFleetPartnerDemo())

  it('runs on the demo client in the test build', () => {
    expect(fleetPartnerApi.mode).toBe('demo')
  })

  it('registers exactly the six screens, each in the portal shell', () => {
    expect(Object.keys(SCREENS).sort()).toEqual([
      'Fleet-Partner-Approvals',
      'Fleet-Partner-Billing',
      'Fleet-Partner-Home',
      'Fleet-Partner-Request',
      'Fleet-Partner-Settings',
      'Fleet-Partner-Vehicles',
    ])
    // The shell is bound in the route table (route-shells.test), not the barrel.
    for (const value of Object.values(SCREENS)) expect(entryOf(value).shell).toBeUndefined()
  })

  it('draws the portal chrome with all six destinations on the routes it owns', () => {
    renderWithProviders(
      <FleetPartnerShell>
        <p>body</p>
      </FleetPartnerShell>,
      { route: '/fleet-partner/vehicles' },
    )
    const to: [string, string][] = [
      ['Home', '/fleet-partner'],
      ['Vehicles & drivers', '/fleet-partner/vehicles'],
      ['Request a service', '/fleet-partner/request'],
      ['Approvals', '/fleet-partner/approvals'],
      ['Invoices & contracts', '/fleet-partner/billing'],
      ['Team & limits', '/fleet-partner/settings'],
    ]
    for (const [name, href] of to) {
      const links = screen.getAllByRole('link', { name })
      expect(links[0].getAttribute('href')).toBe(href)
    }
    expect(document.querySelector('[data-shell-nav="rail"]')).toBeTruthy()
  })

  describe('home', () => {
    it('greets the manager and counts what needs him', async () => {
      renderWithProviders(<FleetPartnerHome />, { route: '/fleet-partner' })
      expect(await screen.findByRole('heading', { level: 1, name: 'Good morning, Walid' })).toBeTruthy()
      expect(screen.getByText(/Al-Nukhba Car Rental · 14 vehicles · 5 workshops/)).toBeTruthy()
      expect(screen.getByRole('button', { name: /^Awaiting your approval/ }).textContent).toContain('3')
      expect(screen.getByText('October budget · 30,000')).toBeTruthy()
      expect(screen.getByRole('link', { name: /Approvals/ }).getAttribute('href')).toBe('/fleet-partner/approvals')
    })

    it('filters the queue by the cards', async () => {
      renderWithProviders(<FleetPartnerHome />, { route: '/fleet-partner' })
      await screen.findByText(/Camry RUH 2290/)
      fireEvent.click(screen.getByRole('button', { name: /^Documents expiring/ }))
      expect(screen.getByText(/Yaris RUH 1180/)).toBeTruthy()
      expect(screen.queryByText(/Camry RUH 2290/)).toBeNull()
    })

    it('opens a review in place and Undo brings the action back', async () => {
      renderWithProviders(<FleetPartnerHome />, { route: '/fleet-partner' })
      fireEvent.click(await screen.findByRole('button', { name: 'Review' }))
      expect((await screen.findAllByText('Review opened')).length).toBeGreaterThan(0)
      expect(screen.queryByRole('button', { name: 'Review' })).toBeNull()
      await undoFromToast()
      expect(await screen.findByRole('button', { name: 'Review' })).toBeTruthy()
    })

    it('books the due maintenance together from the suggestion', async () => {
      renderWithProviders(<FleetPartnerHome />, { route: '/fleet-partner' })
      fireEvent.click(await screen.findByRole('button', { name: 'Book 4' }))
      expect(await screen.findByText('4 appointments booked · drivers notified')).toBeTruthy()
      expect(screen.queryByRole('button', { name: 'Book 4' })).toBeNull()
      await undoFromToast()
      expect(await screen.findByRole('button', { name: 'Book 4' })).toBeTruthy()
    })
  })

  describe('vehicles', () => {
    it('lists the fleet and filters to the vehicles in workshops', async () => {
      renderWithProviders(<FleetPartnerVehicles />, { route: '/fleet-partner/vehicles' })
      expect(await screen.findByText('Camry 2023 · RUH 2290')).toBeTruthy()
      expect(screen.getByText('Driver Fahd Al-Otaibi · 59,600 km · service at 60,000')).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: /^In workshops/ }))
      expect(screen.getByText('Elantra 2021 · RUH 6631')).toBeTruthy()
      expect(screen.queryByText('Camry 2023 · RUH 2290')).toBeNull()
    })

    it('renews an expiring document in place with Undo', async () => {
      renderWithProviders(<FleetPartnerVehicles />, { route: '/fleet-partner/vehicles' })
      fireEvent.click(await screen.findByRole('button', { name: 'Renew' }))
      expect((await screen.findAllByText('Sent for renewal')).length).toBeGreaterThan(0)
      await undoFromToast()
      expect(await screen.findByRole('button', { name: 'Renew' })).toBeTruthy()
    })

    it('adds a vehicle from the drawer and Undo removes it', async () => {
      renderWithProviders(<FleetPartnerVehicles />, { route: '/fleet-partner/vehicles' })
      await screen.findByText('Camry 2023 · RUH 2290')
      fireEvent.click(screen.getByRole('button', { name: 'Add vehicle' }))
      const dialog = await screen.findByRole('dialog', { name: 'Add vehicle' })
      fireEvent.change(within(dialog).getByLabelText('Plate'), { target: { value: 'RUH 9999' } })
      fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }))
      expect(await screen.findByText('Camry 2023 · RUH 9999')).toBeTruthy()
      expect(screen.getByText('Vehicle added · we fetch its details from the VIN')).toBeTruthy()
      await undoFromToast()
      await waitFor(() => expect(screen.queryByText('Camry 2023 · RUH 9999')).toBeNull())
    })

    it('refuses a vehicle with no plate and changes nothing', async () => {
      renderWithProviders(<FleetPartnerVehicles />, { route: '/fleet-partner/vehicles' })
      await screen.findByText('Camry 2023 · RUH 2290')
      fireEvent.click(screen.getByRole('button', { name: 'Add vehicle' }))
      const dialog = await screen.findByRole('dialog', { name: 'Add vehicle' })
      fireEvent.change(within(dialog).getByLabelText('Plate'), { target: { value: '  ' } })
      fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }))
      expect(await screen.findByText('That did not go through. Nothing was changed.')).toBeTruthy()
    })
  })

  describe('request', () => {
    it('counts the selected vehicles on the send button', async () => {
      renderWithProviders(<FleetPartnerRequest />, { route: '/fleet-partner/request' })
      expect(await screen.findByRole('button', { name: 'Send request · 2 vehicles' })).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: /Hilux RUH 4402/ }))
      expect(screen.getByRole('button', { name: 'Send request · 3 vehicles' })).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: /Hilux RUH 4402/ }))
      fireEvent.click(screen.getByRole('button', { name: /Camry RUH 2290/ }))
      fireEvent.click(screen.getByRole('button', { name: /Yaris RUH 1180/ }))
      expect((screen.getByRole('button', { name: 'Send request · 0 vehicles' }) as HTMLButtonElement).disabled).toBe(true)
    })

    it('sends to the chosen workshop and says when it was booked', async () => {
      renderWithProviders(<FleetPartnerRequest />, { route: '/fleet-partner/request' })
      fireEvent.click(await screen.findByRole('radio', { name: /Al-Fahd Workshop/ }))
      expect(screen.getByRole('radio', { name: /Al-Fahd Workshop/ }).getAttribute('aria-checked')).toBe('true')
      fireEvent.click(screen.getByRole('radio', { name: 'The driver brings it' }))
      fireEvent.click(screen.getByRole('button', { name: 'Send request · 2 vehicles' }))
      expect(await screen.findByText('Request sent to Al-Fahd Workshop · 2 vehicles · Monday 10:00 · drivers notified')).toBeTruthy()
    })

    it('shows the contract price of each workshop', async () => {
      renderWithProviders(<FleetPartnerRequest />, { route: '/fleet-partner/request' })
      const wisam = await screen.findByRole('radio', { name: /Al-Wisam Cars Workshop/ })
      expect(wisam.textContent).toContain('289.00')
      expect(wisam.textContent).toContain('Contracted · 4.6 · 3 km · Sunday 9:30')
    })
  })

  describe('approvals', () => {
    it('lists the three estimates over the limit and the limits beside them', async () => {
      renderWithProviders(<FleetPartnerApprovals />, { route: '/fleet-partner/approvals' })
      expect(await screen.findByText('Elantra RUH 6631 · Al-Wisam Workshop')).toBeTruthy()
      expect(screen.getAllByRole('button', { name: 'Approve' })).toHaveLength(3)
      expect(screen.getByText('3,450.00')).toBeTruthy()
      expect(screen.getByText('Up to 1,500.00')).toBeTruthy()
      expect(screen.getByText('Above 10,000.00')).toBeTruthy()
    })

    it('approves in place, moves the counts, and Undo puts it back', async () => {
      renderWithProviders(<FleetPartnerApprovals />, { route: '/fleet-partner/approvals' })
      fireEvent.click((await screen.findAllByRole('button', { name: 'Approve' }))[0])
      expect((await screen.findAllByText('Approved · repair started')).length).toBeGreaterThan(0)
      expect(screen.getByRole('button', { name: /^Awaiting you/ }).textContent).toContain('2')
      expect(screen.getByRole('button', { name: /^Approved this month/ }).textContent).toContain('28')
      await undoFromToast()
      await waitFor(() => expect(screen.getAllByRole('button', { name: 'Approve' })).toHaveLength(3))
    })

    it('shows the automatic approvals under this month', async () => {
      renderWithProviders(<FleetPartnerApprovals />, { route: '/fleet-partner/approvals' })
      fireEvent.click(await screen.findByRole('button', { name: /^Approved this month/ }))
      expect(screen.getByText('Camry RUH 2290')).toBeTruthy()
      expect(screen.getAllByText('Automatic')).toHaveLength(2)
      expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull()
    })
  })

  describe('billing', () => {
    it('sends a statement for payment in place with Undo', async () => {
      renderWithProviders(<FleetPartnerBilling />, { route: '/fleet-partner/billing' })
      expect(await screen.findByText('Al-Wisam Cars Workshop · October')).toBeTruthy()
      expect(screen.getByText('14,280.00')).toBeTruthy()
      fireEvent.click(screen.getAllByRole('button', { name: 'Pay' })[0])
      expect((await screen.findAllByText('Sent for payment')).length).toBeGreaterThan(0)
      await undoFromToast()
      await waitFor(() => expect(screen.getAllByRole('button', { name: 'Pay' })).toHaveLength(2))
    })

    it('moves between statements, contracts and cost centres', async () => {
      renderWithProviders(<FleetPartnerBilling />, { route: '/fleet-partner/billing' })
      await screen.findByText('Al-Wisam Cars Workshop · October')
      fireEvent.click(screen.getByRole('tab', { name: 'Contracts' }))
      expect(await screen.findByText('12% off labour · genuine parts · ends December 2026')).toBeTruthy()
      expect(screen.getByText('Al-Nukhba Center · Jeddah')).toBeTruthy()
      fireEvent.click(screen.getByRole('tab', { name: 'Cost centres' }))
      expect(await screen.findByText('Daily rental')).toBeTruthy()
      expect(screen.getByText('8 vehicles')).toBeTruthy()
      expect(screen.getByText('19,300.00')).toBeTruthy()
    })

    it('shows the month, with the budget overrun as a negative', async () => {
      renderWithProviders(<FleetPartnerBilling />, { route: '/fleet-partner/billing' })
      await screen.findByText('This month')
      expect(screen.getByText('20,400.00')).toBeTruthy()
      expect(screen.getAllByText('4,950.00')).toHaveLength(2)
      expect(screen.getByText('-300.00')).toBeTruthy()
    })
  })

  describe('team and limits', () => {
    it('lists the team with who approves how much', async () => {
      renderWithProviders(<FleetPartnerSettings />, { route: '/fleet-partner/settings' })
      expect(await screen.findByText('Walid Al-Subaie')).toBeTruthy()
      expect(screen.getByText('Fleet manager · approves up to 10,000')).toBeTruthy()
      expect(screen.getByText('Finance manager · above 10,000')).toBeTruthy()
    })

    it('assigns a vehicle to the driver without one, with Undo', async () => {
      renderWithProviders(<FleetPartnerSettings />, { route: '/fleet-partner/settings' })
      fireEvent.click(await screen.findByRole('tab', { name: 'Drivers' }))
      fireEvent.click(await screen.findByRole('button', { name: 'Assign a vehicle' }))
      expect((await screen.findAllByText('Hilux assigned')).length).toBeGreaterThan(0)
      await undoFromToast()
      expect(await screen.findByRole('button', { name: 'Assign a vehicle' })).toBeTruthy()
    })

    it('reminds a workshop that has not accepted the invitation', async () => {
      renderWithProviders(<FleetPartnerSettings />, { route: '/fleet-partner/settings' })
      fireEvent.click(await screen.findByRole('tab', { name: 'Linked workshops' }))
      expect(await screen.findByText('Invited by you · not accepted yet')).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: 'Remind' }))
      expect((await screen.findAllByText('Sent')).length).toBeGreaterThan(0)
    })

    it('sends an invitation on WhatsApp from the drawer', async () => {
      renderWithProviders(<FleetPartnerSettings />, { route: '/fleet-partner/settings' })
      fireEvent.click(await screen.findByRole('button', { name: 'Invite' }))
      const dialog = await screen.findByRole('dialog', { name: 'Invite' })
      fireEvent.click(within(dialog).getByRole('radio', { name: 'Manager' }))
      fireEvent.click(within(dialog).getByRole('button', { name: 'Send invitation' }))
      expect(await screen.findByText('Invitation sent on WhatsApp')).toBeTruthy()
    })

    it('asks for a mobile number before inviting', async () => {
      renderWithProviders(<FleetPartnerSettings />, { route: '/fleet-partner/settings' })
      fireEvent.click(await screen.findByRole('button', { name: 'Invite' }))
      const dialog = await screen.findByRole('dialog', { name: 'Invite' })
      fireEvent.change(within(dialog).getByLabelText('Mobile'), { target: { value: '' } })
      fireEvent.click(within(dialog).getByRole('button', { name: 'Send invitation' }))
      expect(await screen.findByText('That did not go through. Nothing was changed.')).toBeTruthy()
    })
  })
})
