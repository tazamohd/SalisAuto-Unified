import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import {
  repository,
  seedFixtureRows,
  type Collection,
  type CollectionKey,
} from '@/data/repository'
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
