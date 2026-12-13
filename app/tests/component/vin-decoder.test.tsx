import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { VinDecoder } from '@/screens/workshop/VinDecoder'

/** VIN Decoder (BLK-013). Graduated from a zero-stat feature-map page onto the
 *  `vinDecodes` log, `POST /vin/decode` (the offline decoder in
 *  `@salis/contract`, run by the server) and `GET /vin/decodes/summary`.
 *
 *  Pinned: the fixture build explains the missing decoder instead of faking a
 *  decode; the live KPIs are the server's; a decode shows the raw VDS and never
 *  a model name; a failing summary shows an error with a retry. */

const live = vi.hoisted(() => ({ api: null as Record<string, unknown> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get vinApi() {
      return live.api
    },
  }
})

/** Rows are arranged through the test-only `seedFixtureRows` side door — the
 *  fixture collections refuse every write, and this partial mock spreads the
 *  original module through, so the side door still reaches the real store. */
function seed(patch: Record<string, unknown>) {
  seedFixtureRows(
    (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).vinDecodes,
    [patch],
  )
}

const SUMMARY = { total: 58, today: 7, matched: 31, unmatched: 27, invalid: 4, saved: 12 }

const ACURA = {
  vin: 'JH4KA7561PC008269',
  valid: true,
  problems: [],
  wmi: 'JH4',
  vds: 'KA7561',
  vis: 'PC008269',
  region: 'Asia',
  country: 'Japan',
  manufacturer: 'Honda Motor Co.',
  make: 'Acura',
  matched: true,
  checkDigit: { required: false, status: 'not_applicable', expected: '1', actual: '1' },
  modelYear: 2023,
  modelYearCandidates: [1993, 2023],
  modelYearBasis: 'latest_plausible',
  plantCode: 'C',
  serial: '008269',
}

beforeEach(() => {
  live.api = null
})

describe('VinDecoder', () => {
  it('fixture build: names the missing decoder rather than decoding anything locally', async () => {
    const { VinDecoder } = await import('@/screens/workshop/VinDecoder')
    const { container } = renderWithProviders(<VinDecoder />, { role: 'advisor' })
    expect(await screen.findByText('VIN decoding runs on the server')).toBeInTheDocument()
    expect(screen.getByText('POST /vin/decode')).toBeInTheDocument()
    expect(screen.queryByLabelText('Vehicle identification number')).not.toBeInTheDocument()
    expect(container.textContent).not.toContain('Decoded Today')
  })

  it('shows an empty log honestly', async () => {
    live.api = { summary: async () => ({ ...SUMMARY, total: 0, today: 0, matched: 0, unmatched: 0 }) }
    const { VinDecoder } = await import('@/screens/workshop/VinDecoder')
    renderWithProviders(<VinDecoder />, { role: 'advisor' })
    expect(await screen.findByText('No VINs decoded yet')).toBeInTheDocument()
  })

  it('live build: shows the server totals, not a count of the rows on the page', async () => {
    seed({ vin: '1HGCM82633A004352', make: 'Honda', modelYear: 2003, checkDigit: 'valid', matched: true, valid: true, vehicleId: null, decodedAt: '2026-09-20T10:00:00Z' })
    live.api = { summary: async () => SUMMARY }
    const { VinDecoder } = await import('@/screens/workshop/VinDecoder')
    renderWithProviders(<VinDecoder />, { role: 'advisor' })
    expect(await screen.findByText('31')).toBeInTheDocument()
    expect(screen.getByText('27')).toBeInTheDocument()
    expect(screen.getByText('12')).toBeInTheDocument()
    expect(screen.getAllByText('1HGCM82633A004352').length).toBeGreaterThan(0)
  })

  it('decodes through the server and shows the VDS raw, never a model name', async () => {
    const decode = vi.fn(async () => ({ log: { _id: '01JLOG0000000000000000000A', vin: ACURA.vin }, decode: ACURA }))
    live.api = { summary: async () => SUMMARY, decode, saveToVehicle: vi.fn() }
    const { VinDecoder } = await import('@/screens/workshop/VinDecoder')
    const { container } = renderWithProviders(<VinDecoder />, { role: 'advisor' })

    const input = await screen.findByLabelText('Vehicle identification number')
    fireEvent.change(input, { target: { value: 'jh4ka7561pc008269' } })
    fireEvent.click(screen.getByRole('button', { name: /Decode VIN/ }))

    expect(await screen.findByText('Acura')).toBeInTheDocument()
    expect(decode).toHaveBeenCalledWith('jh4ka7561pc008269')
    expect(screen.getByText('KA7561')).toBeInTheDocument()
    expect(screen.getByText('Check digit not applicable')).toBeInTheDocument()
    /* An inferred model year is marked as such, with both candidates. */
    expect(container.textContent).toContain('1993 / 2023')
    expect(container.textContent).not.toContain('Legend')
  })

  /** Decodes ACURA with `service` on the response and returns the container. */
  async function decodeWithService(service: unknown) {
    live.api = {
      summary: async () => SUMMARY,
      decode: async () => ({ log: { _id: '01JLOG0000000000000000000A', vin: ACURA.vin }, decode: ACURA, service }),
      saveToVehicle: vi.fn(),
    }
    const { VinDecoder } = await import('@/screens/workshop/VinDecoder')
    const { container } = renderWithProviders(<VinDecoder />, { role: 'advisor' })
    fireEvent.change(await screen.findByLabelText('Vehicle identification number'), { target: { value: ACURA.vin } })
    fireEvent.click(screen.getByRole('button', { name: /Decode VIN/ }))
    await screen.findByText('KA7561')
    return container
  }

  const DETAILS = {
    make: 'ACURA',
    model: 'Legend',
    series: null,
    trim: 'L',
    modelYear: 1993,
    bodyClass: 'Sedan/Saloon',
    vehicleType: 'PASSENGER CAR',
    doors: 4,
    engineModel: null,
    engineCylinders: 6,
    displacementLitres: 3.2,
    fuelType: 'Gasoline',
    driveType: null,
    transmission: null,
    plantCountry: 'JAPAN',
  }

  it('shows the VIN service’s details under its own name, and no row for what it does not hold', async () => {
    const container = await decodeWithService({
      state: 'answered',
      source: 'nhtsa_vpic',
      mock: false,
      fetchedAt: '2026-11-30T06:00:00.000Z',
      clean: true,
      note: null,
      details: DETAILS,
    })
    const section = screen.getByRole('region', { name: 'Vehicle details from the VIN service' })
    expect(section).toHaveTextContent('NHTSA vPIC')
    expect(section).toHaveTextContent('Legend')
    expect(section).toHaveTextContent('3.2 L')
    /* Null fields have no row, rather than a dash that reads like an answer. */
    expect(section).not.toHaveTextContent('Transmission')
    expect(section).not.toHaveTextContent('Drivetrain')
    /* The offline VDS is still shown raw beside it. */
    expect(container.textContent).toContain('KA7561')
    expect(container.textContent).not.toContain('The service flagged this decode')
  })

  it('warns, in the service’s own words, when the service flagged the decode', async () => {
    await decodeWithService({
      state: 'answered',
      source: 'nhtsa_vpic',
      mock: false,
      fetchedAt: '2026-11-30T06:00:00.000Z',
      clean: false,
      note: '14 - Unable to provide information for some of the characters in the VIN.',
      details: { ...DETAILS, model: 'Legend', engineCylinders: null, displacementLitres: null },
    })
    expect(screen.getByText(/The service flagged this decode/)).toBeInTheDocument()
    expect(screen.getByText(/Unable to provide information for some of the characters/)).toBeInTheDocument()
    expect(screen.getByText('Legend')).toBeInTheDocument()
  })

  it('says so when the service could not be reached, and shows no details section', async () => {
    const down = await decodeWithService({ state: 'unavailable' })
    expect(down.textContent).toContain('The VIN service could not be reached')
    expect(screen.queryByRole('region', { name: 'Vehicle details from the VIN service' })).not.toBeInTheDocument()
  })

  it('says no VIN service is set up when the deployment has none', async () => {
    const container = await decodeWithService({ state: 'unconfigured' })
    expect(container.textContent).toContain('No external VIN service is set up for this deployment')
  })

  it('does not present a mock or an empty answer as vehicle details', async () => {
    const container = await decodeWithService({
      state: 'answered',
      source: 'mock',
      mock: true,
      fetchedAt: '2026-11-30T06:00:00.000Z',
      clean: true,
      note: null,
      details: null,
    })
    expect(container.textContent).toContain('Mock VIN service: nothing was looked up')
    expect(screen.queryByRole('region', { name: 'Vehicle details from the VIN service' })).not.toBeInTheDocument()
  })

  it('shows an error with a retry when the summary fails', async () => {
    live.api = {
      summary: async () => {
        throw new Error('summary down')
      },
    }
    const { VinDecoder } = await import('@/screens/workshop/VinDecoder')
    renderWithProviders(<VinDecoder />, { role: 'advisor' })
    expect(await screen.findByText('summary down')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Retry/ })).toBeInTheDocument()
  })

  it('offers no decode control to a role without vehicles:c', async () => {
    live.api = { summary: async () => SUMMARY }
    const { VinDecoder } = await import('@/screens/workshop/VinDecoder')
    renderWithProviders(<VinDecoder />, { role: 'technician' })
    expect(await screen.findByText('31')).toBeInTheDocument()
    expect(screen.queryByLabelText('Vehicle identification number')).not.toBeInTheDocument()
  })
})
