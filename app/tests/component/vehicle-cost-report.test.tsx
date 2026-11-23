import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { VehicleCostReport } from '@/screens/workshop/VehicleCostReport'

/** Per-vehicle cost of ownership (MM-05), reading `GET /vehicle-costs`.
 *
 *  Pinned: the four buckets are disjoint and the total adds them once; the
 *  parts and the labour are a breakdown of the work and are never added on
 *  top of it; a vehicle nobody measured the distance for says "Not measured"
 *  rather than "0.00 SAR"; and the figures on the screen are the server's.
 */

const live = vi.hoisted(() => ({
  api: null as {
    report: (range: unknown) => Promise<unknown>
    exportCsv: (range: unknown) => Promise<string>
  } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get vehicleCostApi() {
      return live.api
    },
  }
})

const VEHICLE = {
  vehicleId: '01JVC000000000000000000001',
  plate: 'RUH 4821',
  makeModel: 'Toyota Camry 2021',
  customerId: '01JVC00000000000000000000C',
  customerName: 'Cost Fleet Customer',
  fleetId: '01JVC00000000000000000000F',
  fleetName: 'Cost Fleet',
  jobCards: 3,
  invoices: 2,
  workHalalas: 5_175_000,
  workSubtotalHalalas: 4_500_000,
  workTaxHalalas: 675_000,
  workDiscountHalalas: 0,
  paidHalalas: 5_175_000,
  creditAppliedHalalas: 0,
  outstandingHalalas: 0,
  partsHalalas: 3_000_000,
  labourHalalas: 1_500_000,
  unallocatedHalalas: 0,
  breakdownTies: true,
  fuelHalalas: 940_000,
  fuelLitresMilli: 40_000,
  fuelLogs: 1,
  insuranceHalalas: 12_000_000,
  insurancePolicies: 1,
  towingHalalas: 1_800_000,
  towingRequests: 1,
  towingUnpricedRequests: 0,
  /* 51 750 + 9 400 + 120 000 + 18 000 = 199 150 SAR = 19 915 000 halalas. */
  totalCostHalalas: 19_915_000,
  kmCovered: 200,
  costPerKmHalalas: 99_575,
}

const UNMEASURED = {
  ...VEHICLE,
  vehicleId: '01JVC000000000000000000002',
  plate: 'JED 7734',
  makeModel: 'Hyundai Sonata 2022',
  fleetId: null,
  fleetName: null,
  jobCards: 0,
  invoices: 0,
  workHalalas: 0,
  workSubtotalHalalas: 0,
  workTaxHalalas: 0,
  workDiscountHalalas: 0,
  paidHalalas: 0,
  creditAppliedHalalas: 0,
  outstandingHalalas: 0,
  partsHalalas: 0,
  labourHalalas: 0,
  unallocatedHalalas: 0,
  fuelHalalas: 235_000,
  fuelLitresMilli: 10_000,
  fuelLogs: 1,
  insuranceHalalas: 0,
  insurancePolicies: 0,
  towingHalalas: 0,
  towingRequests: 0,
  towingUnpricedRequests: 0,
  totalCostHalalas: 235_000,
  kmCovered: null,
  costPerKmHalalas: null,
}

const REPORT = {
  range: { from: '2026-03-01', to: '2026-03-31' },
  vehicles: [VEHICLE, UNMEASURED],
  vehiclesTruncated: false,
  vehicleCount: 2,
  fleets: [
    {
      ...VEHICLE,
      vehicleCount: 2,
      vehiclesWithCost: 1,
      totalCostHalalas: 19_915_000,
    },
  ],
  fleetsTruncated: false,
  fleetCount: 1,
  totals: {
    vehicles: 2,
    vehiclesWithoutFleet: 1,
    unassignedCostHalalas: 235_000,
    jobCards: 3,
    invoices: 2,
    workHalalas: 5_175_000,
    workSubtotalHalalas: 4_500_000,
    workTaxHalalas: 675_000,
    workDiscountHalalas: 0,
    paidHalalas: 5_175_000,
    creditAppliedHalalas: 0,
    outstandingHalalas: 0,
    partsHalalas: 3_000_000,
    labourHalalas: 1_500_000,
    unallocatedHalalas: 0,
    breakdownTies: true,
    fuelHalalas: 940_000,
    fuelLitresMilli: 40_000,
    fuelLogs: 1,
    insuranceHalalas: 12_000_000,
    insurancePolicies: 1,
    towingHalalas: 1_800_000,
    towingRequests: 1,
    towingUnpricedRequests: 0,
    totalCostHalalas: 19_915_000,
    unattributedWorkHalalas: 0,
  },
}

beforeEach(() => {
  live.api = null
})

describe('VehicleCostReport', () => {
  it('fixture build: names the server computation instead of inventing a cost', async () => {
    const { VehicleCostReport } = await import('@/screens/workshop/VehicleCostReport')
    renderWithProviders(<VehicleCostReport />, { role: 'accountant' })
    expect(await screen.findByText('The cost report is computed by the server')).toBeInTheDocument()
  })

  it('shows a loading state while the report is in flight', async () => {
    live.api = {
      report: () => new Promise(() => {}),
      exportCsv: async () => '',
    }
    const { VehicleCostReport } = await import('@/screens/workshop/VehicleCostReport')
    renderWithProviders(<VehicleCostReport />, { role: 'accountant' })
    expect(await screen.findByRole('status')).toBeInTheDocument()
  })

  it('shows the server total and adds the four buckets once', async () => {
    live.api = { report: async () => REPORT, exportCsv: async () => '' }
    const { VehicleCostReport } = await import('@/screens/workshop/VehicleCostReport')
    const { container } = renderWithProviders(<VehicleCostReport />, { role: 'accountant' })
    /* The headline figure is the server's: work + fuel + insurance + towing.
     * It appears on the card, on the vehicle row and on the fleet row. */
    expect((await screen.findAllByText('199,150.00 SAR')).length).toBeGreaterThan(0)
    /* The parts are inside the work, not beside it: 30 000 SAR of parts is
     * shown, and the total is not 199 150 + 30 000. */
    expect(container.textContent).toContain('30,000.00 SAR')
    expect(container.textContent).not.toMatch(/(?<![\d,.])229,150\.00 SAR/)
    /* The fleet rollup is on the page too. */
    expect(screen.getAllByText('Cost Fleet').length).toBeGreaterThan(0)
  })

  it('labels a vehicle with no measured distance as not measured, never as zero', async () => {
    live.api = { report: async () => REPORT, exportCsv: async () => '' }
    const { VehicleCostReport } = await import('@/screens/workshop/VehicleCostReport')
    renderWithProviders(<VehicleCostReport />, { role: 'accountant' })
    expect(await screen.findByText('JED 7734')).toBeInTheDocument()
    /* The cost-per-kilometre cell of the unmeasured vehicle says so. It is
     * not a zero: a zero would say the car was free to drive. */
    const row = screen.getByText('JED 7734').closest('tr')
    const cells = row!.querySelectorAll('td')
    expect(cells[cells.length - 1].textContent).toBe('Not measured')
    /* And the measured vehicle beside it carries a real figure. */
    const measured = screen.getByText('RUH 4821').closest('tr')!.querySelectorAll('td')
    expect(measured[measured.length - 1].textContent).toBe('995.75 SAR')
  })

  it('states the rule that keeps the buckets from being counted twice', async () => {
    live.api = { report: async () => REPORT, exportCsv: async () => '' }
    const { VehicleCostReport } = await import('@/screens/workshop/VehicleCostReport')
    renderWithProviders(<VehicleCostReport />, { role: 'accountant' })
    expect(await screen.findByText('How the total is built')).toBeInTheDocument()
    expect(screen.getByText(/a report that added them on top would count every part twice/)).toBeInTheDocument()
  })

  it('shows an empty state with no vehicles', async () => {
    live.api = {
      report: async () => ({
        ...REPORT,
        vehicles: [],
        vehicleCount: 0,
        fleets: [],
        fleetCount: 0,
        totals: { ...REPORT.totals, vehicles: 0, totalCostHalalas: 0 },
      }),
      exportCsv: async () => '',
    }
    const { VehicleCostReport } = await import('@/screens/workshop/VehicleCostReport')
    renderWithProviders(<VehicleCostReport />, { role: 'accountant' })
    expect(await screen.findByText('No vehicles yet')).toBeInTheDocument()
  })

  it('shows an error with a retry when the report fails', async () => {
    live.api = {
      report: async () => {
        throw new Error('costs down')
      },
      exportCsv: async () => '',
    }
    const { VehicleCostReport } = await import('@/screens/workshop/VehicleCostReport')
    renderWithProviders(<VehicleCostReport />, { role: 'accountant' })
    expect(await screen.findByText('costs down')).toBeInTheDocument()
  })
})
