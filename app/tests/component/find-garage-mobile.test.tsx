import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { setViewportWidth } from '@/test-setup'
import { FindGarage } from '@/screens/public/FindGarage'
import { renderWithProviders } from '../helpers/render'

/** The public garage finder on a phone.
 *
 *  The same directory, the same search, the same city filters and the same
 *  garages — stacked as cards a phone can read, instead of a two-column
 *  board that needs a wide screen. The map is Leaflet, which jsdom cannot
 *  lay out, so it is replaced here with a stand-in that keeps the pins and
 *  the selection the screen drives it with.
 */

const h = vi.hoisted(() => ({
  garages: [] as Record<string, unknown>[],
  calls: [] as { lat?: number; lng?: number; q?: string }[],
  fail: false,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    publicApi: {
      async garages(query: { lat?: number; lng?: number; q?: string }) {
        h.calls.push(query)
        if (h.fail) throw new actual.RepositoryError('server_error', 'The directory service is down.')
        return h.garages
      },
    },
  }
})

vi.mock('@/components/ui/GarageMap', async () => {
  const { createElement } = await import('react')
  return {
    GarageMap: (props: {
      pins: readonly { id: string; label: string }[]
      selectedId?: string | null
      onSelect?: (id: string) => void
    }) =>
      createElement(
        'div',
        { 'data-testid': 'garage-map' },
        props.pins.map((pin) =>
          createElement(
            'button',
            {
              key: pin.id,
              type: 'button',
              onClick: () => props.onSelect?.(pin.id),
              'aria-pressed': pin.id === props.selectedId,
            },
            pin.label,
          ),
        ),
      ),
  }
})

const GARAGE = {
  garageId: 'G1',
  branchId: 'B1',
  name: 'Al-Salam Auto',
  nameAr: 'السلام أوتو',
  branchName: 'Jeddah Workshop',
  branchNameAr: 'ورشة جدة',
  city: 'Jeddah',
  address: 'Exit 18, King Fahd Road',
  phone: '+966 11 456 7890',
  lat: 21.4858,
  lng: 39.1925,
  distanceKm: 3.4,
}

beforeEach(() => {
  h.fail = false
  h.garages = [{ ...GARAGE }]
  h.calls = []
})

describe('FindGarage — phone layout', () => {
  it('stacks the garages as cards of labelled lines at 390px', async () => {
    setViewportWidth(390)
    renderWithProviders(<FindGarage />, { route: '/find-a-garage' })

    expect(await screen.findByText('Al-Salam Auto')).toBeInTheDocument()
    expect(screen.getByText('Branch')).toBeInTheDocument()
    expect(screen.getByText('City')).toBeInTheDocument()
    expect(screen.getByText('Address')).toBeInTheDocument()
    expect(screen.getByText('Phone')).toBeInTheDocument()
    expect(screen.getByText('Jeddah Workshop')).toBeInTheDocument()
    expect(screen.getByText('Exit 18, King Fahd Road')).toBeInTheDocument()
    // The distance is still on the card.
    expect(screen.getByText('3.4 km')).toBeInTheDocument()
  })

  it('keeps the search and the city filters on the phone', async () => {
    const user = userEvent.setup()
    setViewportWidth(390)
    renderWithProviders(<FindGarage />, { route: '/find-a-garage' })

    expect(await screen.findByLabelText('Search garages')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Garages near me/ })).toBeInTheDocument()
    // The first search is for Riyadh, the default origin.
    await waitFor(() => expect(h.calls.length).toBeGreaterThan(0))
    expect(h.calls[0]).toMatchObject({ lat: 24.7136, lng: 46.6753 })

    // Picking another city searches again, from that city.
    await user.click(screen.getByRole('button', { name: 'Jeddah' }))
    await waitFor(() =>
      expect(h.calls.some((call) => call.lat === 21.4858 && call.lng === 39.1925)).toBe(true),
    )
  })

  it('registers the customer with the garage they picked', async () => {
    const user = userEvent.setup()
    setViewportWidth(390)
    renderWithProviders(
      <Routes>
        <Route path="/find-a-garage" element={<FindGarage />} />
        <Route path="/customer-register" element={<div>the registration form</div>} />
      </Routes>,
      { route: '/find-a-garage' },
    )

    await user.click(await screen.findByRole('button', { name: /Register here/ }))
    expect(await screen.findByText('the registration form')).toBeInTheDocument()
  })

  it('says so when no workshop has pinned a branch there yet', async () => {
    h.garages = []
    setViewportWidth(390)
    renderWithProviders(<FindGarage />, { route: '/find-a-garage' })

    expect(await screen.findByText('No garages listed here yet')).toBeInTheDocument()
    expect(screen.queryByText('Branch')).not.toBeInTheDocument()
  })

  it('reports a failed directory with a way back', async () => {
    h.fail = true
    setViewportWidth(390)
    renderWithProviders(<FindGarage />, { route: '/find-a-garage' })

    expect(await screen.findByText('The directory service is down.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Retry/ })).toBeInTheDocument()
  })

  it('leaves the wide composition to the desktop', async () => {
    setViewportWidth(1280)
    renderWithProviders(<FindGarage />, { route: '/find-a-garage' })

    expect(await screen.findByText('Al-Salam Auto')).toBeInTheDocument()
    // The desktop card names the branch and the city in one line, not as
    // labelled rows.
    expect(screen.queryByText('Branch')).not.toBeInTheDocument()
    expect(screen.queryByText('Address')).not.toBeInTheDocument()
  })
})
