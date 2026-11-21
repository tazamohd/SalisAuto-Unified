import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { FuelLog } from '@/screens/fleet/FuelLog'

/** Fuel Log (MM-04, N05) — the fills, and the reconciliation that reads them
 *  back.
 *
 *  Pinned: the two rules are shown as flags and never as refusals; a vehicle
 *  with no recorded tank size is **unmeasured**, not clean; a file with a
 *  problem in it is refused whole; and the screen never invents a fill. */

const live = vi.hoisted(() => ({
  api: null as {
    reconciliation: () => Promise<unknown>
    importCsv: (csv: string, dryRun: boolean) => Promise<unknown>
  } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get fuelLogApi() {
      return live.api
    },
  }
})

const RECONCILIATION = {
  fills: 12,
  vehicles: 3,
  flagged: 2,
  odometerBackwards: 1,
  aboveTankCapacity: 1,
  vehiclesWithoutTankSize: 1,
  fillsWithoutOdometer: 1,
  consumptionTracked: false,
  truncated: false,
  rows: [
    {
      id: '01JFUEL000000000000000001',
      vehicleId: '01JVEH00000000000000000001',
      vehicleLabel: 'Toyota Camry 2021',
      station: 'Aldrees, Riyadh',
      driverName: 'Sara Al-Mutairi',
      litres: 41.5,
      totalHalalas: 9753,
      odometerKm: 49000,
      filledAt: '2026-01-26T00:00:00.000Z',
      issues: ['odometer_backwards'],
      odometerDropKm: 1000,
      overCapacityLitres: null,
      tankSizeRecorded: true,
      odometerRecorded: true,
    },
    {
      id: '01JFUEL000000000000000002',
      vehicleId: '01JVEH00000000000000000002',
      vehicleLabel: 'Hyundai Sonata 2022',
      station: 'Al-Drees',
      driverName: null,
      litres: 60,
      totalHalalas: 14280,
      odometerKm: 68540,
      filledAt: '2026-01-14T00:00:00.000Z',
      issues: ['above_tank_capacity'],
      odometerDropKm: null,
      overCapacityLitres: 5,
      tankSizeRecorded: true,
      odometerRecorded: true,
    },
  ],
}

const DRY_RUN = {
  entity: 'fuelLogs',
  dryRun: true,
  rows: 3,
  valid: 2,
  created: 0,
  errors: [{ line: 3, column: 'litres', message: '"41,5" is not a decimal number (a comma is a thousands separator here: write 41.5)' }],
}

beforeEach(() => {
  live.api = null
})

describe('FuelLog', () => {
  it('fixture build: names the endpoint instead of inventing a reconciliation', async () => {
    const { FuelLog } = await import('@/screens/fleet/FuelLog')
    const { container } = renderWithProviders(<FuelLog />, { role: 'owner' })
    expect(await screen.findByText('The reconciliation is computed by the server')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/\d+%/)
  })

  it('shows the server counts and the two flags', async () => {
    live.api = {
      reconciliation: async () => RECONCILIATION,
      importCsv: async () => DRY_RUN,
    }
    const { FuelLog } = await import('@/screens/fleet/FuelLog')
    const { container } = renderWithProviders(<FuelLog />, { role: 'owner' })
    expect(await screen.findByText('Toyota Camry 2021')).toBeInTheDocument()
    expect(screen.getAllByText('Odometer went backwards').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Litres above tank size').length).toBeGreaterThan(0)
    expect(container.textContent).toContain('12')
    /* The two verdicts, and the two things that are only measured. */
    expect(container.textContent).toContain('−1000 km')
    expect(container.textContent).toContain('+5 L')
  })

  it('counts a vehicle with no tank size as unmeasured, not as clean', async () => {
    live.api = {
      reconciliation: async () => RECONCILIATION,
      importCsv: async () => DRY_RUN,
    }
    const { FuelLog } = await import('@/screens/fleet/FuelLog')
    renderWithProviders(<FuelLog />, { role: 'owner' })
    expect(await screen.findByText('Unmeasured vehicles')).toBeInTheDocument()
    expect(screen.getAllByText(/no recorded tank size/).length).toBeGreaterThan(0)
  })

  it('claims no consumption figure', async () => {
    live.api = {
      reconciliation: async () => RECONCILIATION,
      importCsv: async () => DRY_RUN,
    }
    const { FuelLog } = await import('@/screens/fleet/FuelLog')
    const { container } = renderWithProviders(<FuelLog />, { role: 'owner' })
    await screen.findByText('Toyota Camry 2021')
    expect(container.textContent).toContain('litres per 100 km')
  })

  it('shows an empty state when no fill has been recorded', async () => {
    live.api = {
      reconciliation: async () => ({ ...RECONCILIATION, fills: 0, vehicles: 0, flagged: 0, rows: [] }),
      importCsv: async () => DRY_RUN,
    }
    const { FuelLog } = await import('@/screens/fleet/FuelLog')
    renderWithProviders(<FuelLog />, { role: 'owner' })
    expect(await screen.findByText('No fills yet')).toBeInTheDocument()
  })

  it('checks a fuel file first and refuses a file with a problem in it', async () => {
    const importCsv = vi.fn(async () => DRY_RUN)
    live.api = { reconciliation: async () => RECONCILIATION, importCsv }
    const { FuelLog } = await import('@/screens/fleet/FuelLog')
    renderWithProviders(<FuelLog />, { role: 'owner' })
    await screen.findByText('Toyota Camry 2021')

    await userEvent.click(screen.getByRole('button', { name: /Import fuel file/i }))
    const file = await screen.findByLabelText('Paste the file')
    await userEvent.type(file, 'RUH 4821,2026-01-12,41.5,235,42180,Al-Drees')
    await userEvent.click(screen.getByRole('button', { name: 'Check file' }))

    await waitFor(() => expect(importCsv).toHaveBeenCalledWith(expect.any(String), true))
    expect(await screen.findByText(/is not a decimal number/)).toBeInTheDocument()
    /* The import button stays disabled: a file with a problem in it is refused
     * whole, and the screen says so rather than offering to half-import it. */
    expect(screen.getByRole('button', { name: 'Import' })).toBeDisabled()
    expect(screen.getByText(/refused whole/)).toBeInTheDocument()
  })

  it('offers the import only to a role that may create a fill', async () => {
    live.api = {
      reconciliation: async () => RECONCILIATION,
      importCsv: async () => DRY_RUN,
    }
    const { FuelLog } = await import('@/screens/fleet/FuelLog')
    const { unmount } = renderWithProviders(<FuelLog />, { role: 'technician' })
    /* A technician holds `vehicles:v` and not `vehicles:c`, so there is
     * nothing to import and no button to offer. */
    expect(screen.queryByRole('button', { name: /Import fuel file/i })).not.toBeInTheDocument()
    unmount()
    renderWithProviders(<FuelLog />, { role: 'owner' })
    expect(await screen.findByRole('button', { name: /Import fuel file/i })).toBeInTheDocument()
  })

  it('lets a role check a file but not write one, and says so', async () => {
    live.api = {
      reconciliation: async () => RECONCILIATION,
      importCsv: async () => DRY_RUN,
    }
    const { FuelLog } = await import('@/screens/fleet/FuelLog')
    renderWithProviders(<FuelLog />, { role: 'advisor' })
    /* An advisor holds `vehicles:c` but not `admin:c`, so the file can be
     * checked and the commit is not offered. */
    await userEvent.click(await screen.findByRole('button', { name: /Import fuel file/i }))
    const file = await screen.findByLabelText('Paste the file')
    await userEvent.type(file, 'RUH 4821,2026-01-12,41.5,235,42180,Al-Drees')
    await userEvent.click(screen.getByRole('button', { name: 'Check file' }))
    expect(await screen.findByText(/may check a fuel file but not write one/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Import' })).toBeDisabled()
  })
})
