import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import type { VehicleHistoryPublicView } from '@contract'
import { RepositoryError } from '@/data/repository'
import { setAccessTokenProvider } from '@/data/repository/http'
import { arabic, renderWithProviders } from '../helpers/render'

/** The shared vehicle-history page (Brief 4) — what a buyer sees after an
 *  owner forwards a link.
 *
 *  The server decides everything that matters — whether the token is live, and
 *  what the owner chose to include — and `server/tests/vehicle-history-share
 *  .test.ts` proves it against PostgreSQL. What the page adds, and these tests
 *  pin:
 *
 *  - it renders the vehicle and its visits from the response, prices only when
 *    the response carries them, and the garage only when it is named;
 *  - a 404 (unknown, expired or revoked — the server does not say which) is
 *    one honest message, not an error to retry;
 *  - a 429 says to wait, a network failure says to check the connection, and
 *    neither is retried behind the reader's back;
 *  - with no API configured it says so and shows no history at all;
 *  - the read goes out with no bearer token and no cookies, even when a staff
 *    session exists on the same browser. */

const live = vi.hoisted(() => ({ api: null as { read: (token: string) => Promise<unknown> } | null }))

vi.mock('@/data/repository/apis-vehicle-history', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository/apis-vehicle-history')>()
  return {
    ...mod,
    get sharedVehicleHistoryApi() {
      return live.api
    },
  }
})

beforeEach(() => {
  live.api = null
})

const TOKEN = 'tok-0123456789abcdef0123456789abcdef'

const VIEW: VehicleHistoryPublicView = {
  vehicle: { plate: 'RUH 4821', make: 'Toyota', series: 'Camry', model: 'GLE', year: 2021, odometerKm: 84250 },
  garage: null,
  records: [
    { code: 'A3F8B2C1', date: '2026-09-14T08:00:00.000Z', service: 'oil_change', status: 'delivered', odometerKm: 84100 },
    { code: 'D8C1B6F4', date: '2026-03-02T08:00:00.000Z', service: 'inspection', status: 'completed', odometerKm: null },
  ],
  prices: null,
  expiresAt: '2026-11-30T00:00:00.000Z',
  generatedAt: '2026-10-30T09:00:00.000Z',
}

async function mount(route = `/shared-vehicle-history?token=${TOKEN}`, language: 'en' | 'ar' = 'en') {
  const { SharedVehicleHistory } = await import('@/screens/public/SharedVehicleHistory')
  return renderWithProviders(<SharedVehicleHistory />, { route, language })
}

describe('SharedVehicleHistory — loaded', () => {
  it('shows the vehicle, its visits and the expiry, and no prices when the share withholds them', async () => {
    const read = vi.fn().mockResolvedValue(VIEW)
    live.api = { read }
    const { container } = await mount()

    expect(await screen.findByRole('heading', { name: 'Vehicle service history' })).toBeTruthy()
    expect(read).toHaveBeenCalledWith(TOKEN)
    expect(screen.getByText('Toyota Camry GLE')).toBeTruthy()
    expect(screen.getByText('RUH 4821')).toBeTruthy()
    expect(screen.getByText('84,250')).toBeTruthy()

    const visits = screen.getByRole('region', { name: 'Service visits' })
    expect(within(visits).getByText('A3F8B2C1')).toBeTruthy()
    expect(within(visits).getByText('D8C1B6F4')).toBeTruthy()
    expect(within(visits).getByText('84,100')).toBeTruthy()
    // The job card form's own words for the contract's service keys.
    expect(within(visits).getByText('Oil Change')).toBeTruthy()
    expect(within(visits).getByText('Inspection')).toBeTruthy()

    // The link's own window, so the buyer knows when it stops working.
    expect(screen.getByText('Link expires')).toBeTruthy()
    expect(screen.getByText('Nov 30, 2026')).toBeTruthy()

    // Prices off: an honest line, and no amount anywhere on the page.
    const invoices = screen.getByRole('region', { name: 'Invoice totals' })
    expect(within(invoices).getByText('The owner chose not to include prices.')).toBeTruthy()
    expect(container.textContent).not.toContain('SAR')

    // Garage withheld: no name invented in its place.
    expect(screen.getByText('Not named by the owner')).toBeTruthy()
  })

  it('shows invoice totals in SAR from halalas, and the garage, when the share includes them', async () => {
    live.api = {
      read: vi.fn().mockResolvedValue({
        ...VIEW,
        garage: { nameEn: 'Al Noor Auto Care', nameAr: 'النور لصيانة السيارات' },
        prices: [
          { date: '2026-09-14T10:00:00.000Z', totalHalalas: 184050 },
          { date: '2026-03-02T10:00:00.000Z', totalHalalas: 1840 },
        ],
      }),
    }
    await mount()

    const invoices = await screen.findByRole('region', { name: 'Invoice totals' })
    expect(within(invoices).getByText('SAR 1,840.50')).toBeTruthy()
    expect(within(invoices).getByText('SAR 18.40')).toBeTruthy()
    expect(within(invoices).queryByText('The owner chose not to include prices.')).toBeNull()
    expect(screen.getByText('Al Noor Auto Care')).toBeTruthy()
  })

  it('says so when the share includes prices but the vehicle has no invoices', async () => {
    live.api = { read: vi.fn().mockResolvedValue({ ...VIEW, prices: [] }) }
    await mount()
    expect(await screen.findByText('No invoices are recorded for this vehicle.')).toBeTruthy()
  })

  it('renders in Arabic, with the garage’s Arabic name', async () => {
    live.api = {
      read: vi.fn().mockResolvedValue({ ...VIEW, garage: { nameEn: 'Al Noor Auto Care', nameAr: 'النور لصيانة السيارات' } }),
    }
    await mount(undefined, 'ar')
    expect(await screen.findByRole('heading', { name: arabic('Vehicle service history') })).toBeTruthy()
    expect(arabic('Vehicle service history')).not.toBe('Vehicle service history')
    expect(screen.getByText('النور لصيانة السيارات')).toBeTruthy()
    expect(screen.getByText(arabic('Oil Change'))).toBeTruthy()
    expect(arabic('Oil Change')).not.toBe('Oil Change')
    expect(screen.queryByText('Al Noor Auto Care')).toBeNull()
  })
})

describe('SharedVehicleHistory — the states without a history', () => {
  it('reads a 404 as one message for unknown, expired and revoked alike, without retrying', async () => {
    const read = vi.fn().mockRejectedValue(new RepositoryError('not_found', 'No such vehicle history link.', { status: 404 }))
    live.api = { read }
    await mount()
    expect(await screen.findByText('This history link is not available')).toBeTruthy()
    expect(screen.getByText(/Ask the vehicle’s owner for a new link/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /try again|retry/i })).toBeNull()
    expect(read).toHaveBeenCalledTimes(1)
  })

  it('reads a 429 as "wait, then try again", and retries only when asked', async () => {
    const read = vi
      .fn()
      .mockRejectedValueOnce(new RepositoryError('rate_limited', 'Rate limit exceeded', { status: 429 }))
      .mockResolvedValueOnce(VIEW)
    live.api = { read }
    await mount()
    expect(await screen.findByText('Too many requests')).toBeTruthy()
    expect(screen.getByText(/Wait a minute, then try again/)).toBeTruthy()
    expect(read).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /try again|retry/i }))
    expect(await screen.findByText('RUH 4821')).toBeTruthy()
    expect(read).toHaveBeenCalledTimes(2)
  })

  it('reads a network failure as "check your connection"', async () => {
    live.api = { read: vi.fn().mockRejectedValue(new RepositoryError('network', 'The server could not be reached.', { status: 0 })) }
    await mount()
    expect(await screen.findByText('Could not reach the server')).toBeTruthy()
    expect(screen.getByText('Check your connection, then try again.')).toBeTruthy()
  })

  it('says the page is not available when no API is configured, and shows no history', async () => {
    live.api = null
    const { container } = await mount()
    expect(await screen.findByText('Shared vehicle history is not available here')).toBeTruthy()
    expect(container.textContent).not.toContain('Service visits')
    expect(container.textContent).not.toContain('SAR')
  })

  it('asks for a link when the URL carries none, without calling the server', async () => {
    const read = vi.fn()
    live.api = { read }
    await mount('/shared-vehicle-history')
    expect(await screen.findByText('No history link')).toBeTruthy()
    expect(read).not.toHaveBeenCalled()
  })
})

describe('createSharedVehicleHistoryApi', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
    // A staff member signed in on the same browser: their token must not travel.
    setAccessTokenProvider(() => 'staff-session-token')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    setAccessTokenProvider(() => null)
  })

  it('reads the public endpoint with no bearer token and no cookies', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify(VIEW), { status: 200 }))
    const { createSharedVehicleHistoryApi } = await vi.importActual<typeof import('@/data/repository/apis-vehicle-history')>(
      '@/data/repository/apis-vehicle-history',
    )
    const view = await createSharedVehicleHistoryApi('https://api.example.test/api/v1/').read('a/b+c')

    expect(view.vehicle.plate).toBe('RUH 4821')
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://api.example.test/api/v1/public/vehicle-history/a%2Fb%2Bc')
    expect(init.credentials).toBe('omit')
    expect(new Headers(init.headers).has('authorization')).toBe(false)
  })

  it('surfaces the server’s 404 and 429 as statuses the page can tell apart', async () => {
    const { createSharedVehicleHistoryApi } = await vi.importActual<typeof import('@/data/repository/apis-vehicle-history')>(
      '@/data/repository/apis-vehicle-history',
    )
    const api = createSharedVehicleHistoryApi('https://api.example.test/api/v1')
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { code: 'not_found', message: 'No such vehicle history link.' } }), { status: 404 }),
    )
    await expect(api.read(TOKEN)).rejects.toMatchObject({ status: 404 })
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ statusCode: 429, message: 'Rate limit exceeded' }), { status: 429 }))
    await expect(api.read(TOKEN)).rejects.toMatchObject({ status: 429 })
  })
})
