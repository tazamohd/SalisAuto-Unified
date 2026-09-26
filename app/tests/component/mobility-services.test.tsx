import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** The seven vehicle & mobility screens (BLK-013 wave 2, pack AD): Loaner
 *  Vehicles, Towing Assistance, Towing Services, Vehicle Storage, Tire
 *  Management, Vehicle Health Monitoring and VIN Decoder. Each was an honest
 *  gap state or an empty feature-kit page.
 *
 *  What is pinned per screen:
 *    - records are created through the screen's own forms, and the lifecycle
 *      buttons are the transition table's moves (readings-bearing moves open a
 *      form rather than firing blind);
 *    - with no API, the figures are a note naming the endpoint — never counted
 *      from the rows this build holds;
 *    - live, the figures are the server's, and an unconfigured organization
 *      decision (D-120…D-123) is named rather than filled in;
 *    - nothing is invented: no ETA, no health score, no guessed manufacturer;
 *    - a role without the module's write grant gets no write controls.
 */

const live = vi.hoisted(() => ({ api: null as Record<string, (...args: never[]) => Promise<unknown>> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get mobilityReports() {
      return live.api
    },
  }
})

beforeEach(() => {
  live.api = null
})

function rowOf(text: string): HTMLElement {
  const tr = screen.getAllByText(text)[0]?.closest('tr')
  if (!tr) throw new Error(`expected a table row for ${text}`)
  return tr
}

describe('LoanerVehicles', () => {
  it('adds a loaner, reserves it, and hands it over with the readings the move needs', async () => {
    const user = userEvent.setup()
    /* The design's customer fixtures carry no ids, and a loan must name a real
     * customer, so this build needs one created in the session first. */
    const { mockRepository } = await import('@/data/repository')
    await mockRepository.customers.create({ name: 'Reem Al-Harbi', phone: '+966 55 000 1111' } as never)
    const { LoanerVehicles } = await import('@/screens/fleet/LoanerVehicles')
    renderWithProviders(<LoanerVehicles />, { role: 'advisor' })

    expect(await screen.findByText('Figures are computed by the server')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Add Loaner/ }))
    await user.type(screen.getByLabelText(/^Plate/), 'LNR 4242')
    await user.type(screen.getByLabelText(/^Make & Model/), 'Hyundai Accent 2024')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Add Loaner/ }))
    await screen.findByText('Hyundai Accent 2024')

    await user.click(screen.getByRole('button', { name: /Issue Loaner/ }))
    const dialog = screen.getByRole('dialog')
    const loanerSelect = within(dialog).getByLabelText(/^Loaner/) as HTMLSelectElement
    await waitFor(() => expect(loanerSelect.options.length).toBeGreaterThan(1))
    await user.selectOptions(loanerSelect, loanerSelect.options[1]!.value)
    const customerSelect = within(dialog).getByLabelText(/^Customer/) as HTMLSelectElement
    await waitFor(() => expect(customerSelect.options.length).toBeGreaterThan(1))
    await user.selectOptions(customerSelect, customerSelect.options[1]!.value)
    await user.click(within(dialog).getByRole('button', { name: /Reserve Loaner/ }))

    /* reserved: hand over or cancel — never "record return". */
    const loanCell = (await screen.findAllByText('LNR 4242')).find((el) => el.closest('tr')?.textContent?.includes('Reserved'))
    const loanRow = loanCell!.closest('tr') as HTMLElement
    expect(within(loanRow).getByRole('button', { name: /Hand Over Loaner/ })).toBeInTheDocument()
    expect(within(loanRow).getByRole('button', { name: /Cancel Reservation/ })).toBeInTheDocument()
    expect(within(loanRow).queryByRole('button', { name: /Record Return/ })).toBeNull()

    await user.click(within(loanRow).getByRole('button', { name: /Hand Over Loaner/ }))
    const handover = screen.getByRole('dialog')
    await user.type(within(handover).getByLabelText(/^Odometer/), '12000')
    await user.selectOptions(within(handover).getByLabelText(/^Fuel Level/), '8')
    await user.click(within(handover).getByRole('button', { name: /Hand Over Loaner/ }))

    await waitFor(() => expect(screen.getByRole('button', { name: /Record Return/ })).toBeInTheDocument())
  })

  it('live: shows the server-derived availability counts', async () => {
    live.api = {
      loanerStatus: async () => ({
        today: '2026-09-26',
        counts: { fleet: 7, available: 3, reserved: 1, onLoan: 2, outOfService: 1, retired: 0, overdue: 1 },
        rows: [],
      }),
    }
    const { LoanerVehicles } = await import('@/screens/fleet/LoanerVehicles')
    renderWithProviders(<LoanerVehicles />, { role: 'manager' })
    expect(await screen.findByText('7')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(screen.getByText('1 reserved')).toBeInTheDocument()
  })

  it('gives a technician no write controls', async () => {
    const { LoanerVehicles } = await import('@/screens/fleet/LoanerVehicles')
    renderWithProviders(<LoanerVehicles />, { role: 'technician' })
    expect(await screen.findByText('Loaner Vehicles')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Add Loaner/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Issue Loaner/ })).toBeNull()
  })
})

describe('Towing', () => {
  it('Towing Assistance: offers dispatch first, never an ETA', async () => {
    const { mockRepository } = await import('@/data/repository')
    await mockRepository.towRequests.create({
      code: 'TOW-TEST01',
      customerName: 'Fahad Al-Otaibi',
      vehicleLabel: 'Nissan Patrol',
      pickupLocation: 'King Fahd Rd, exit 7',
      destinationBranchName: 'Main',
      status: 'requested',
    } as never)
    live.api = {
      towingSummary: async () => ({
        today: '2026-09-26',
        month: '2026-09',
        counts: { active: 4, requested: 1, dispatched: 2, enRoute: 1, deliveredToday: 2, deliveredThisMonth: 9, cancelledThisMonth: 1 },
        avgRequestToDeliveredMinutes: 65,
        deliveredSample: 9,
        etaTracked: false,
      }),
    }
    const { TowingAssistance } = await import('@/screens/workshop/TowingAssistance')
    renderWithProviders(<TowingAssistance />, { role: 'callcenter' })
    expect(await screen.findByText('1h 05m')).toBeInTheDocument()
    expect(screen.getByText(/No ETA, live position or price is recorded/)).toBeInTheDocument()
    const row = rowOf('Fahad Al-Otaibi')
    expect(within(row).getByRole('button', { name: /Dispatch/ })).toBeInTheDocument()
    expect(within(row).getByRole('button', { name: /Cancel Request/ })).toBeInTheDocument()
    expect(within(row).queryByRole('button', { name: /Mark Delivered/ })).toBeNull()
  })

  it('Towing Services: keeps the operator directory, with no rates', async () => {
    const user = userEvent.setup()
    const { TowingServices } = await import('@/screens/fleet/TowingServices')
    renderWithProviders(<TowingServices />, { role: 'advisor' })
    expect(await screen.findByText('Figures are computed by the server')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Add Operator/ }))
    await user.type(screen.getByLabelText(/^Operator/), 'Najm Recovery')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Add Operator/ }))
    await screen.findByText('Najm Recovery')
    expect(within(rowOf('Najm Recovery')).getByRole('button', { name: /Deactivate/ })).toBeInTheDocument()
  })

  it('refuses writes to a role without appointments:c', async () => {
    const { TowingAssistance } = await import('@/screens/workshop/TowingAssistance')
    renderWithProviders(<TowingAssistance />, { role: 'technician' })
    expect(await screen.findByText('Towing Assistance')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /New Request/ })).toBeNull()
  })
})

describe('VehicleStorage', () => {
  it('names the unset fee decisions instead of assuming a rate', async () => {
    live.api = {
      storageSummary: async () => ({
        today: '2026-09-26',
        config: { dailyFeeHalalas: null, freeDays: null, decisions: { dailyFee: 'D-120', freeDays: 'D-121' } },
        counts: { stored: 3, chargeable: null, releasedThisMonth: 2 },
        accruedFeeHalalas: null,
        rows: [],
      }),
    }
    const { VehicleStorage } = await import('@/screens/mobility/VehicleStorage')
    renderWithProviders(<VehicleStorage />, { role: 'advisor' })
    expect(await screen.findByText('D-120')).toBeInTheDocument()
    expect(screen.getByText('D-121')).toBeInTheDocument()
    expect(screen.getAllByText('Not configured').length).toBeGreaterThanOrEqual(2)
    /* advisor holds no settings:e, so no inline setting form. */
    expect(screen.queryByLabelText('Daily storage fee (SAR)')).toBeNull()
  })

  it('shows the configured accrual in SAR from integer halalas', async () => {
    live.api = {
      storageSummary: async () => ({
        today: '2026-09-26',
        config: { dailyFeeHalalas: 1500, freeDays: 3, decisions: { dailyFee: 'D-120', freeDays: 'D-121' } },
        counts: { stored: 1, chargeable: 1, releasedThisMonth: 0 },
        accruedFeeHalalas: 10500,
        rows: [],
      }),
    }
    const { VehicleStorage } = await import('@/screens/mobility/VehicleStorage')
    renderWithProviders(<VehicleStorage />, { role: 'owner' })
    expect(await screen.findByText('SAR 105')).toBeInTheDocument()
    expect(screen.queryByText('D-120')).toBeNull()
    expect(screen.getByLabelText('Daily storage fee (SAR)')).toHaveValue('15')
  })
})

describe('TireManagement', () => {
  it('judges no tread until D-122 is set, and says rotation is not tracked', async () => {
    live.api = {
      tireStatus: async () => ({
        today: '2026-09-26',
        config: { legalMinTenthsMm: null, replaceSoonTenthsMm: null, decisions: { legalMin: 'D-122', replaceSoon: 'D-123' } },
        counts: { tracked: 4, fitted: 4, stored: 0, belowLegal: null, replaceSoon: null, noReading: 1 },
        rows: [],
        rotationTracked: false,
      }),
    }
    const { TireManagement } = await import('@/screens/mobility/TireManagement')
    renderWithProviders(<TireManagement />, { role: 'advisor' })
    expect(await screen.findByText('D-122')).toBeInTheDocument()
    expect(screen.getByText('D-123')).toBeInTheDocument()
    expect(screen.getByText(/Rotation is not tracked/)).toBeInTheDocument()
  })
})

describe('VehicleHealthMonitoring', () => {
  it('fixture build names the endpoint; live shows recorded signals and no score', async () => {
    const { VehicleHealthMonitoring } = await import('@/screens/mobility/VehicleHealthMonitoring')
    const first = renderWithProviders(<VehicleHealthMonitoring />, { role: 'manager' })
    expect(await screen.findByText('Figures are computed by the server')).toBeInTheDocument()
    first.unmount()

    live.api = {
      vehicleHealth: async () => ({
        today: '2026-09-26',
        workshopSignals: true,
        counts: { vehicles: 2, flagged: 1, withUrgentFindings: 1, withActiveDtc: 1, withTireBelowLegal: null, neverInspected: 1 },
        rows: [
          {
            vehicleId: 'v1',
            plate: 'RUH 4821',
            makeModel: 'Toyota Camry 2021',
            ownerName: 'Ahmed',
            jobs: { total: 3, open: 1, lastAt: '2026-09-20T08:00:00.000Z' },
            latestInspection: {
              jobCardCode: 'A3F8B2C1',
              recordedAt: '2026-09-20T09:00:00.000Z',
              counts: { ok: 4, monitor: 1, attention: 1, urgent: 1, unsafe: 0 },
            },
            dtc: { devices: 1, activeCodes: ['P0301'] },
            tires: null,
            flagged: true,
          },
        ],
        limit: 200,
        scoreComputed: false,
      }),
    }
    renderWithProviders(<VehicleHealthMonitoring />, { role: 'manager' })
    expect(await screen.findByText('P0301')).toBeInTheDocument()
    expect(screen.getByText(/No health score is computed/)).toBeInTheDocument()
    expect(screen.getByText(/1 urgent or unsafe/)).toBeInTheDocument()
    expect(screen.queryByText(/Avg Health Score/)).toBeNull()
  })
})

describe('VinDecoder', () => {
  it('decodes structurally, names a manufacturer only from the cited table, and looks the VIN up', async () => {
    const user = userEvent.setup()
    live.api = {
      vinLookup: async () => ({
        normalized: 'JTNBE46KX73012845',
        matches: [{ vehicleId: 'v1', plate: 'RUH 4821', makeModel: 'Toyota Camry 2021', ownerName: 'Ahmed', mileageKm: 42180 }],
      }),
    }
    const { VinDecoder } = await import('@/screens/mobility/VinDecoder')
    renderWithProviders(<VinDecoder />, { role: 'advisor' })
    await user.type(screen.getByLabelText('Vehicle Identification Number'), 'JTNBE46K X 73012845')
    await user.click(screen.getByRole('button', { name: /Decode VIN/ }))
    expect(await screen.findByText('JTN')).toBeInTheDocument()
    expect(screen.getByText('Toyota car')).toBeInTheDocument()
    expect(screen.getByText('Not required for this region')).toBeInTheDocument()
    expect(await screen.findByText('RUH 4821')).toBeInTheDocument()
  })

  it('refuses a malformed VIN rather than decoding part of it', async () => {
    const user = userEvent.setup()
    const { VinDecoder } = await import('@/screens/mobility/VinDecoder')
    renderWithProviders(<VinDecoder />, { role: 'advisor' })
    await user.type(screen.getByLabelText('Vehicle Identification Number'), 'JTNBE46')
    await user.click(screen.getByRole('button', { name: /Decode VIN/ }))
    expect(await screen.findByText('Not a valid VIN')).toBeInTheDocument()
    expect(screen.queryByText('JTN')).toBeNull()
  })
})
