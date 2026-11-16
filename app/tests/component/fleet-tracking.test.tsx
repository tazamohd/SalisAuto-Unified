import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { FleetTracking } from '@/screens/workshop/FleetTracking'
import { FLEETS } from '@/data/generated/tables'
import { renderWithProviders } from '../helpers/render'

/** F-029 after the fiction was taken out of it.
 *
 *  The screen used to render five invented vans with invented positions. It
 *  now reads the real `fleets` collection, joins a chosen fleet's vehicles
 *  the same way `FleetContract` does, and names the missing external
 *  dependency — GPS/telematics — instead of drawing a map nobody can feed.
 *  The fixtures carry no `fleetId` on customers, so the fleet board shows
 *  the honest empty: the join is real, it just has no rows on this build. */
function mount(route = '/fleet-tracking') {
  return renderWithProviders(
    <Routes>
      <Route path="/fleet-tracking" element={<FleetTracking />} />
    </Routes>,
    { route, role: 'manager' }
  )
}

describe('FleetTracking', () => {
  it('lists the fleets on record, not a demo van pool', async () => {
    mount()
    const table = await screen.findByRole('table', { name: 'Managed fleets' })
    for (const fleet of FLEETS) {
      expect(within(table).getByText(fleet.name)).toBeInTheDocument()
    }
    // The invented plates and positions are gone — nothing here pretends
    // to know where a truck is.
    expect(screen.queryByText('FLT 1001')).toBeNull()
    expect(screen.queryByText('Riyadh - Industrial Area')).toBeNull()
    expect(screen.queryByRole('columnheader', { name: 'Last Location' })).toBeNull()
  })

  it('says out loud what it cannot do, naming the missing dependency', async () => {
    mount()
    expect(await screen.findByText(/Deferred: needs an external service/)).toBeInTheDocument()
    expect(screen.getByText('GPS/telematics device fleet')).toBeInTheDocument()
  })

  it('opens a chosen fleet and joins through its customers — the honest empty on fixtures', async () => {
    const user = userEvent.setup()
    mount()
    const table = await screen.findByRole('table', { name: 'Managed fleets' })
    const row = within(table).getByText(FLEETS[0].name).closest('tr') as HTMLElement
    await user.click(within(row).getByRole('link', { name: /Open tracking/ }))

    // The fleet's board: the header names the fleet, the join finds no vehicles
    // because the fixtures carry no customer→fleet link — empty, not invented.
    expect(await screen.findByText('No vehicles on this fleet record yet')).toBeInTheDocument()
    expect(screen.getAllByText(FLEETS[0].name).length).toBeGreaterThan(0)
    expect(screen.queryByText('Fleet Yard')).toBeNull()
  })

  it('refuses a link that matches no fleet', async () => {
    mount('/fleet-tracking?id=no-such-fleet')
    expect(await screen.findByText('No fleet matches this link')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'All fleets' })).toHaveAttribute('href', '/fleet-tracking')
  })

  it('speaks Arabic like every other screen', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/fleet-tracking" element={<FleetTracking />} />
      </Routes>,
      { route: '/fleet-tracking', role: 'manager', language: 'ar' }
    )
    expect(await screen.findByRole('table', { name: 'أساطيل مُدارة' })).toBeInTheDocument()
    expect(screen.getByText('تتبع الأسطول')).toBeInTheDocument()
    expect(screen.getByText('أجهزة GPS/التيليماتيكس في الأسطول')).toBeInTheDocument()
  })
})
