import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { CustomerPortalBooking } from '@/screens/portals/CustomerPortalBooking'
import { VEHICLES } from '@/data/generated/tables'
import { renderWithProviders } from '../helpers/render'
import { server } from '../msw/server'
import { bookedAppointment } from '../msw/handlers'

/** Portal booking against a real (mocked-network) API.
 *
 *  Unlike `tests/portal-booking-live.test.tsx`, which stubs the repository's
 *  `appointments.create` function directly, this file drives the real
 *  `createHttpRepository` — the request goes out through `fetch`, and MSW
 *  intercepts it at the network boundary. `onUnhandledRequest: 'error'` means
 *  any endpoint this screen reaches that isn't declared in
 *  `tests/msw/handlers.ts` fails the test loudly. */

const API = 'https://api.test'

vi.stubEnv('VITE_API_URL', API)
vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    API_URL: 'https://api.test',
    isLive: true,
    repository: actual.createHttpRepository('https://api.test'),
  }
})

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

async function fillAndSubmit() {
  const user = userEvent.setup()
  renderWithProviders(<CustomerPortalBooking />, {
    route: '/customer-portal/booking',
    role: 'customer',
  })
  await user.click(await screen.findByRole('radio', { name: new RegExp(VEHICLES[0].plate) }))
  await user.click(screen.getByRole('radio', { name: 'Maintenance' }))
  await user.click(screen.getByRole('radio', { name: '8:00 AM' }))
  await user.click(screen.getByRole('button', { name: /Confirm Booking/ }))
  return user
}

describe('CustomerPortalBooking against a real MSW-backed API', () => {
  it('POSTs the booking and shows the row the server returned', async () => {
    await fillAndSubmit()

    expect(await screen.findByText('Booking confirmed')).toBeInTheDocument()
    expect(screen.getByText('2026-08-12 · 8:00 AM')).toBeInTheDocument()
    expect(screen.getByText(bookedAppointment.veh)).toBeInTheDocument()
  })

  it('surfaces a server error without pretending the booking was confirmed', async () => {
    server.use(
      http.post(`${API}/appointments`, () =>
        HttpResponse.json(
          { error: { code: 'internal', message: 'The booking service is unavailable.' } },
          { status: 500 },
        ),
      ),
    )

    await fillAndSubmit()

    expect(
      await screen.findByText('The booking service is unavailable.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Booking confirmed')).toBeNull()
  })
})
