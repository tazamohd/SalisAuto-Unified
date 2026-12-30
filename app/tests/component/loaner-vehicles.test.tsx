import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository, RepositoryError, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { LoanerVehicles } from '@/screens/fleet/LoanerVehicles'

/** Loaner Vehicles (BLK-013 wave 2 · pack AC). Showed a GapCard naming
 *  `loanerVehicles`; the fleet and its loan agreements are real now. Whether a
 *  car is on loan is derived from its open agreement, never recorded on the
 *  car — the second case pins that. */

const live = vi.hoisted(() => ({ api: null as Record<string, unknown> | null }))

vi.mock('@/screens/workshop-ops/ops-api', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/screens/workshop-ops/ops-api')>()
  return {
    ...mod,
    get opsApi() {
      return live.api
    },
  }
})

/** Rows are arranged through the test-only `seedFixtureRows` side door — the
 *  fixture collections refuse every write — keyed the same way the screen's
 *  hooks name them. */
function seed(key: CollectionKey, row: Record<string, unknown>): Record<string, unknown> {
  return seedFixtureRows(
    (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>)[key],
    [row],
  )[0]
}

beforeEach(() => {
  live.api = null
})

describe('LoanerVehicles', () => {
  it('fixture build: the Loaner Register with an honest empty state, no GapCard', async () => {
    const { LoanerVehicles } = await import('@/screens/fleet/LoanerVehicles')
    const { container } = renderWithProviders(<LoanerVehicles />, { role: 'frontdesk' })
    expect(await screen.findByText('No loaner vehicles')).toBeInTheDocument()
    expect(screen.getByText('Loaner Register')).toBeInTheDocument()
    expect(document.querySelector('[data-endpoint="loaners/summary"]')).not.toBeNull()
    expect(screen.queryByText('loaners/summary')).toBeNull()
    expect(container.textContent).not.toContain('loanerVehicles')
  })

  it('shows a car with an open agreement as on loan, from the agreement', async () => {
    const car = seed('loanerVehicles', { plate: 'LNR 001', makeModel: 'Hyundai Elantra 2024', vin: null, status: 'available', mileageKm: 5320, fuelEighths: 6, notes: null })
    seed('loanerAgreements', {
      loanerId: car._id,
      loanerLabel: 'Hyundai Elantra 2024 · LNR 001',
      customerName: 'Fahad Al-Harbi',
      status: 'out',
      outAt: '2026-09-25T08:00:00.000Z',
      dueAt: '2099-01-01T08:00:00.000Z',
      returnedAt: null,
      outMileageKm: 5320,
      inMileageKm: null,
      outFuelEighths: 6,
      inFuelEighths: null,
      notes: null,
    })
    const { LoanerVehicles } = await import('@/screens/fleet/LoanerVehicles')
    renderWithProviders(<LoanerVehicles />, { role: 'frontdesk' })
    expect((await screen.findAllByText('Fahad Al-Harbi')).length).toBeGreaterThan(0)
    /* Recorded status is `available`; the open agreement is what makes it on loan. */
    expect(screen.getAllByText('On Loan').length).toBeGreaterThan(0)
  })

  it('live build: the tiles are the server’s counts', async () => {
    live.api = {
      loanerSummary: async () => ({
        fleet: 16,
        available: 9,
        onLoan: 6,
        maintenance: 1,
        retired: 2,
        openAgreements: 6,
        overdue: 3,
        returned: 210,
        reservationsTracked: false,
      }),
    }
    const { LoanerVehicles } = await import('@/screens/fleet/LoanerVehicles')
    renderWithProviders(<LoanerVehicles />, { role: 'frontdesk' })
    expect(await screen.findByText('16')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(screen.getByText(/booking a loaner ahead of time is not recorded/)).toBeInTheDocument()
  })

  it('shows the error state when the fleet cannot be read', async () => {
    const spy = vi.spyOn(repository.loanerVehicles, 'list').mockRejectedValue(new RepositoryError('internal', 'Fleet unavailable'))
    const { LoanerVehicles } = await import('@/screens/fleet/LoanerVehicles')
    renderWithProviders(<LoanerVehicles />, { role: 'frontdesk' })
    expect(await screen.findByText('Fleet unavailable')).toBeInTheDocument()
    spy.mockRestore()
  })
})
